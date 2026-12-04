import { BOARD_TILES, COLOR_GROUPS, GAME_RULES, MONSTER_ZONES } from './config.js';
import {
  addLog,
  checkMonopolyVictory,
  clampHp,
  eliminatePlayer,
  gameState,
  hasCompleteColorSet,
  isLunarEventActive,
  t,
} from './state.js';
import { playSfx } from './audio.js';

function rollDieFaces(faces) {
  return faces[Math.floor(Math.random() * faces.length)];
}

export function startMonsterCombat(player, tileId) {
  const tile = BOARD_TILES[tileId];
  const zoneInfo = MONSTER_ZONES[tile.zone || 1];

  const monsterNameTh = zoneInfo.monsterNameTh || zoneInfo.monsterName;
  const tileNameTh = tile.nameTh || tile.name;

  gameState.combat = {
    type: 'monster',
    tileId,
    attackerId: player.id,
    defenderId: null,
    monsterName: zoneInfo.monsterName,
    monsterNameTh,
    zone: zoneInfo.zone,
    enemyDice: [...zoneInfo.dice],
    enemyDiceLabel: zoneInfo.diceLabel,
    playerRoll: null,
    enemyRoll: null,
    playerRolling: false,
    enemyRolling: false,
    playerPreview: null,
    enemyPreview: null,
    playerDamage: 0,
    enemyDamage: 0,
    attackerHeal: 0,
    defenderHeal: 0,
    shardDeltaAttacker: 0,
    shardDeltaDefender: 0,
    hexTriggered: false,
    animSeq: 0,
    animType: null,
    status: 'READY', // 'READY' | 'TIE' | 'VICTORY' | 'DEFEAT'
    canBuyTile: false,
    pendingTileResolution: false,
    summary: t(
      `A ${zoneInfo.monsterName} (Zone ${zoneInfo.zone}: ${zoneInfo.diceLabel}) guards ${tile.name}! Roll your AP Dice or avoid.`,
      `${monsterNameTh} (โซน ${zoneInfo.zone}: ${zoneInfo.diceLabel}) เฝ้าช่อง ${tileNameTh} อยู่! ทอยเต๋า AP เพื่อสู้หรือเลือกหลีกเลี่ยง`
    ),
  };

  addLog(`👹 ${player.name} confronts ${zoneInfo.monsterName} at ${tile.name}.`, 'combat');
  playSfx('combatStart');
}

export function startPlayerDuel(attacker, defender, tileId, pendingTileResolution = true, options = {}) {
  const tile = BOARD_TILES[tileId] || BOARD_TILES[0];
  const shardStake = options.shardStake || GAME_RULES.DUEL_SHARD_STAKE;
  const isCrimsonHunt = Boolean(options.isCrimsonHunt);

  gameState.combat = {
    type: 'duel',
    tileId: tile.id,
    attackerId: attacker.id,
    defenderId: defender.id,
    monsterName: defender.name,
    monsterNameTh: defender.name,
    zone: null,
    enemyDice: [...defender.apDie],
    enemyDiceLabel: `[${defender.apDie.join('][')}]`,
    playerRoll: null,
    enemyRoll: null,
    playerRolling: false,
    enemyRolling: false,
    playerPreview: null,
    enemyPreview: null,
    playerDamage: 0,
    enemyDamage: 0,
    attackerHeal: 0,
    defenderHeal: 0,
    shardDeltaAttacker: 0,
    shardDeltaDefender: 0,
    hexTriggered: false,
    animSeq: 0,
    animType: null,
    status: 'READY',
    canBuyTile: false,
    pendingTileResolution,
    shardStake,
    isCrimsonHunt,
    summary: isCrimsonHunt
      ? t(
          `⚔️ Crimson Hunt! ${attacker.name} and ${defender.name} are forced into a Blood Duel (${shardStake} 🪙 stake)!`,
          `⚔️ ล่าโลหิต! ${attacker.name} และ ${defender.name} ถูกบังคับจับคู่ดวล (เดิมพัน ${shardStake} 🪙)!`
        )
      : t(
          `${attacker.name} crossed paths with ${defender.name} at ${tile.name}! Both contenders must roll their AP Dice.`,
          `${attacker.name} มาพบกับ ${defender.name} ที่ช่อง ${tile.nameTh || tile.name}! ต่างฝ่ายต่างทอยเต๋า AP ของตัวเอง`
        ),
  };

  addLog(
    isCrimsonHunt
      ? `⚔️ Crimson Hunt forced duel: ${attacker.name} vs ${defender.name} (${shardStake} 🪙 stake)!`
      : `⚔️ Duel triggered: ${attacker.name} vs ${defender.name} at ${tile.name}!`,
    'combat'
  );
  playSfx('combatStart');
}

export function getCombatRematchApCost(combat = gameState.combat) {
  if (!combat || combat.isCrimsonHunt) return 0;
  return GAME_RULES.REMATCH_AP_COST || 1;
}

export function prepareCombatTieRematch() {
  const combat = gameState.combat;
  if (!combat || combat.status !== 'TIE') return false;

  const attacker = gameState.players[combat.attackerId];
  if (!attacker || !attacker.alive) return false;

  const apCost = getCombatRematchApCost(combat);
  if (apCost > 0) {
    if ((attacker.currentAp || 0) < apCost) return false;
    attacker.currentAp -= apCost;
    addLog(`⚔️ ${attacker.name} spent ${apCost} AP to continue fighting!`, 'combat');
  }

  combat.playerRoll = null;
  combat.enemyRoll = null;
  combat.playerRolling = false;
  combat.enemyRolling = false;
  combat.playerPreview = null;
  combat.enemyPreview = null;
  combat.playerDamage = 0;
  combat.enemyDamage = 0;
  combat.attackerHeal = 0;
  combat.defenderHeal = 0;
  combat.shardDeltaAttacker = 0;
  combat.shardDeltaDefender = 0;
  combat.hexTriggered = false;
  combat.animType = null;
  combat.status = 'READY';
  combat.summary = t(
    apCost > 0
      ? `Rematch (-${apCost} AP)! Each side must roll their combat dice.`
      : 'Rematch! Each side must roll their combat dice.',
    apCost > 0
      ? `สู้ต่อ (-${apCost} AP)! แต่ละฝ่ายต้องทอยเต๋าต่อสู้ใหม่อีกครั้ง`
      : 'สู้ต่อ! แต่ละฝ่ายต้องทอยเต๋าต่อสู้ใหม่อีกครั้ง'
  );
  return true;
}

export function rollCombatDieForSide(side) {
  const combat = gameState.combat;
  if (!combat || combat.status !== 'READY') return null;

  const attacker = gameState.players[combat.attackerId];
  if (!attacker) return null;

  if (side === 'attacker' && combat.playerRoll === null) {
    const rawRoll = rollDieFaces(attacker.apDie);
    const bonus = attacker.combatRollBonus || 0;
    const roll = rawRoll + bonus;
    combat.playerRoll = roll;
    combat.playerRolling = false;
    combat.playerPreview = null;
    addLog(
      `🎲 ${attacker.name} rolled [${roll}]${bonus > 0 ? ` (${rawRoll}+${bonus} weapon)` : ''} in combat.`,
      'dice'
    );
    playSfx('diceLock');
  } else if (side === 'defender' && combat.enemyRoll === null) {
    const defenderPlayer = combat.type === 'duel' && combat.defenderId !== null
      ? gameState.players[combat.defenderId]
      : null;
    const rawRoll = rollDieFaces(combat.enemyDice);
    const defBonus = defenderPlayer && defenderPlayer.combatRollBonus ? defenderPlayer.combatRollBonus : 0;
    const frenzyBonus = combat.type === 'monster' && isLunarEventActive('abyssal_frenzy') ? 1 : 0;
    let roll = rawRoll + defBonus + frenzyBonus;
    if (attacker.hexDebuffNextEnemy > 0) {
      const beforeHex = roll;
      roll = Math.max(1, roll - attacker.hexDebuffNextEnemy);
      combat.hexTriggered = true;
      addLog(
        `📜 Hex Scroll cursed ${combat.monsterName}: [${beforeHex}] -> [${roll}] (-${attacker.hexDebuffNextEnemy})!`,
        'combat'
      );
      attacker.hexDebuffNextEnemy = 0;
    }
    combat.enemyRoll = roll;
    combat.enemyRolling = false;
    combat.enemyPreview = null;
    addLog(
      `🎲 ${combat.monsterName} rolled [${roll}]${frenzyBonus > 0 ? ` (${rawRoll}+1 Frenzy)` : ''} in combat.`,
      'dice'
    );
    playSfx('diceLock');
  }

  if (combat.playerRoll !== null && combat.enemyRoll !== null) {
    resolveCombatRoundOutcome();
  } else if (combat.playerRoll !== null) {
    const enemyNameTh = combat.monsterNameTh || combat.monsterName;
    combat.summary = t(
      `${attacker.name} rolled [${combat.playerRoll}]. Waiting for ${combat.monsterName} to roll...`,
      `${attacker.name} ทอยได้ [${combat.playerRoll}] กำลังรอ ${enemyNameTh} ทอย...`
    );
  } else if (combat.enemyRoll !== null) {
    const enemyNameTh = combat.monsterNameTh || combat.monsterName;
    combat.summary = t(
      `${combat.monsterName} rolled [${combat.enemyRoll}]. Waiting for ${attacker.name} to roll...`,
      `${enemyNameTh} ทอยได้ [${combat.enemyRoll}] กำลังรอ ${attacker.name} ทอย...`
    );
  }

  return combat;
}

function resolveCombatRoundOutcome() {
  const combat = gameState.combat;
  if (!combat || combat.playerRoll === null || combat.enemyRoll === null) return;

  if (combat.type === 'monster') {
    resolveMonsterOutcome(combat);
  } else if (combat.type === 'duel') {
    resolveDuelOutcome(combat);
  }
}

function resolveMonsterOutcome(combat) {
  const player = gameState.players[combat.attackerId];
  const tile = BOARD_TILES[combat.tileId];
  const runtime = gameState.tiles[combat.tileId];
  if (!player || !tile) return;

  const pRoll = combat.playerRoll;
  const eRoll = combat.enemyRoll;
  const monsterNameTh = combat.monsterNameTh || combat.monsterName;
  const tileNameTh = tile.nameTh || tile.name;

  if (pRoll > eRoll) {
    const dmg = Math.max(0, Math.floor((eRoll - 1) / 2) - player.armorReduction);
    clampHp(player, -dmg);
    combat.playerDamage = dmg;
    combat.attackerHeal = 0;
    combat.shardDeltaAttacker = 0;
    combat.animType = 'attacker_win';
    combat.animSeq = (combat.animSeq || 0) + 1;
    combat.status = 'VICTORY';

    addLog(
      `⚔️ ${player.name} [${pRoll}] defeated ${combat.monsterName} [${eRoll}] (-${dmg} HP).`,
      'combat'
    );
    playSfx('slash');
    playSfx('combatWin');

    if (player.hp <= 0) {
      eliminatePlayer(player, `slain by ${combat.monsterName}`);
      combat.canBuyTile = false;
      combat.summary = t(
        `${player.name} slew the ${combat.monsterName} but fell from lethal wounds!`,
        `${player.name} สังหาร ${monsterNameTh} ได้แต่ทนพิษบาดแผลไม่ไหว!`
      );
    } else {
      const frenzyFreeUpgrade = isLunarEventActive('abyssal_frenzy') && tile.type === 'realm';
      runtime.monsterDefeated = true;
      runtime.ownerId = player.id;
      runtime.level = frenzyFreeUpgrade ? 1 : 0;
      combat.canBuyTile = false;
      playSfx(frenzyFreeUpgrade ? 'upgrade' : 'buy');
      addLog(
        frenzyFreeUpgrade
          ? `👹 Abyssal Frenzy! ${player.name} conquered ${tile.name} & auto-upgraded it to Shrine Lv.1 for free!`
          : `🏳️ ${player.name} conquered and claimed ${tile.name} for free!`,
        'system'
      );
      if (player.relics?.weapon === 'vampiric_blade') {
        const vampHeal = clampHp(player, 2);
        combat.attackerHeal = vampHeal;
        if (vampHeal > 0) addLog(`🩸 Vampiric Blade drained +${vampHeal} HP for ${player.name}!`, 'system');
      }
      if (player.relics?.weapon === 'soul_reaper') {
        player.shards += 120;
        combat.shardDeltaAttacker = 120;
        addLog(`💀 Soul Reaper harvested +120 🪙 bonus for ${player.name}!`, 'system');
      }
      const completedSet = tile.group && hasCompleteColorSet(tile.id, player.id);
      if (completedSet) {
        const gName = COLOR_GROUPS[tile.group]?.name || tile.group;
        addLog(
          `✨ ${player.name} completed the ${gName} Color Set (×${GAME_RULES.COLOR_SET_TOLL_MULTIPLIER} Toll & Citadel Lv.5 unlocked)!`,
          'system'
        );
      }
      const frenzyTagEn = frenzyFreeUpgrade ? ' + Free Shrine Lv.1!' : '';
      const frenzyTagTh = frenzyFreeUpgrade ? ' + อัปเกรดศาลเจ้า Lv.1 ฟรี!' : '';
      combat.summary = completedSet
        ? t(
            `Victory! (-${dmg} HP) Claimed ${tile.name}${frenzyTagEn} & completed the Color Set (×${GAME_RULES.COLOR_SET_TOLL_MULTIPLIER} Toll & Citadel Lv.5 unlocked)!`,
            `ชนะ! (-${dmg} HP) ยึด ${tileNameTh}${frenzyTagTh} และครบเซตสีแล้ว (ค่าผ่านทาง ×${GAME_RULES.COLOR_SET_TOLL_MULTIPLIER} และปลดล็อกปราสาท Lv.5)!`
          )
        : t(
            `Victory! You took ${dmg} HP damage and claimed ${tile.name} for free!${frenzyTagEn}`,
            `ชนะ! คุณเสียเลือด ${dmg} HP และยึดครอง ${tileNameTh} ฟรีทันที!${frenzyTagTh}`
          );
      checkMonopolyVictory(player.id);
    }
  } else if (pRoll < eRoll) {
    const dmg = Math.max(0, eRoll - player.armorReduction);
    clampHp(player, -dmg);
    combat.playerDamage = dmg;
    combat.animType = 'defender_win';
    combat.animSeq = (combat.animSeq || 0) + 1;
    combat.status = 'DEFEAT';
    combat.canBuyTile = false;

    addLog(
      `💀 ${player.name} [${pRoll}] lost to ${combat.monsterName} [${eRoll}] (-${dmg} HP).`,
      'combat'
    );
    playSfx('slash');
    playSfx('combatLose');

    if (player.hp <= 0) {
      eliminatePlayer(player, `slain by ${combat.monsterName}`);
      combat.summary = t(
        `${combat.monsterName} struck for ${dmg} HP — ${player.name} perished!`,
        `${monsterNameTh} โจมตี ${dmg} HP — ${player.name} สิ้นชีพ!`
      );
    } else {
      combat.summary = t(
        `Defeated! ${combat.monsterName} dealt ${dmg} HP damage. ${tile.name} remains guarded.`,
        `แพ้! ${monsterNameTh} ทำดาเมจ ${dmg} HP ช่อง ${tileNameTh} ยังมีมอนสเตอร์เฝ้าอยู่`
      );
    }
  } else {
    const dmg = Math.max(0, Math.floor(eRoll / 2) - player.armorReduction);
    clampHp(player, -dmg);
    combat.playerDamage = dmg;
    combat.animType = 'tie';
    combat.animSeq = (combat.animSeq || 0) + 1;
    combat.canBuyTile = false;

    addLog(
      `⚡ Tie! ${player.name} [${pRoll}] clashed with ${combat.monsterName} [${eRoll}] (-${dmg} HP).`,
      'combat'
    );
    playSfx('clash');
    playSfx('combatTie');

    if (player.hp <= 0) {
      combat.status = 'DEFEAT';
      eliminatePlayer(player, `slain by ${combat.monsterName}`);
      combat.summary = t(
        `Mutual clash dealt ${dmg} HP — ${player.name} perished!`,
        `ปะทะกันจนเสีย ${dmg} HP — ${player.name} สิ้นชีพ!`
      );
    } else {
      combat.status = 'TIE';
      combat.summary = t(
        `Tie [${pRoll} vs ${eRoll}]! You took ${dmg} HP damage. Fight again or retreat?`,
        `เสมอ [${pRoll} กับ ${eRoll}]! คุณเสีย ${dmg} HP จะสู้ต่อหรือถอย?`
      );
    }
  }
}

function resolveDuelOutcome(combat) {
  const attacker = gameState.players[combat.attackerId];
  const defender = gameState.players[combat.defenderId];
  if (!attacker || !defender) return;

  const aRoll = combat.playerRoll;
  const dRoll = combat.enemyRoll;
  const stake = combat.shardStake || GAME_RULES.DUEL_SHARD_STAKE;

  if (aRoll > dRoll) {
    const aDmg = Math.max(0, Math.floor(dRoll / 2) - attacker.armorReduction);
    const dDmg = Math.max(0, aRoll - defender.armorReduction);
    const stolen = Math.min(stake, Math.max(0, defender.shards));

    clampHp(attacker, -aDmg);
    clampHp(defender, -dDmg);
    defender.shards -= stolen;
    const duelBonus = attacker.duelWinBonusShards || 0;
    attacker.shards += stolen + duelBonus;

    combat.playerDamage = aDmg;
    combat.enemyDamage = dDmg;
    combat.attackerHeal = 0;
    combat.defenderHeal = 0;
    combat.shardDeltaAttacker = stolen + duelBonus;
    combat.shardDeltaDefender = -stolen;
    combat.animType = 'attacker_win';
    combat.animSeq = (combat.animSeq || 0) + 1;
    combat.status = 'VICTORY';

    addLog(
      `⚔️ ${attacker.name} [${aRoll}] defeated ${defender.name} [${dRoll}] & stole ${stolen} 🪙! (${attacker.name} -${aDmg} HP, ${defender.name} -${dDmg} HP)`,
      'combat'
    );
    playSfx('slash');
    playSfx('combatWin');

    if (defender.hp <= 0) {
      eliminatePlayer(defender, `slain in duel by ${attacker.name}`);
    }
    if (attacker.hp <= 0) {
      eliminatePlayer(attacker, `fell during duel with ${defender.name}`);
    } else if (attacker.relics?.weapon === 'vampiric_blade') {
      const vh = clampHp(attacker, 2);
      combat.attackerHeal = vh;
      if (vh > 0) addLog(`🩸 Vampiric Blade drained +${vh} HP for ${attacker.name}!`, 'system');
    }

    combat.summary = t(
      `${attacker.name} won the duel! Stole ${stolen} 🪙 (${attacker.name} -${aDmg} HP, ${defender.name} -${dDmg} HP).`,
      `${attacker.name} ชนะดวล! ชิง ${stolen} 🪙 (${attacker.name} -${aDmg} HP, ${defender.name} -${dDmg} HP)`
    );
  } else if (aRoll < dRoll) {
    const aDmg = Math.max(0, dRoll - attacker.armorReduction);
    const dDmg = Math.max(0, Math.floor(aRoll / 2) - defender.armorReduction);
    const stolen = Math.min(stake, Math.max(0, attacker.shards));

    clampHp(attacker, -aDmg);
    clampHp(defender, -dDmg);
    attacker.shards -= stolen;
    const duelBonus = defender.duelWinBonusShards || 0;
    defender.shards += stolen + duelBonus;

    combat.playerDamage = aDmg;
    combat.enemyDamage = dDmg;
    combat.attackerHeal = 0;
    combat.defenderHeal = 0;
    combat.shardDeltaAttacker = -stolen;
    combat.shardDeltaDefender = stolen + duelBonus;
    combat.animType = 'defender_win';
    combat.animSeq = (combat.animSeq || 0) + 1;
    combat.status = 'DEFEAT';

    addLog(
      `💀 ${defender.name} [${dRoll}] defeated ${attacker.name} [${aRoll}] & claimed ${stolen} 🪙! (${attacker.name} -${aDmg} HP, ${defender.name} -${dDmg} HP)`,
      'combat'
    );
    playSfx('slash');
    playSfx('combatLose');

    if (attacker.hp <= 0) {
      eliminatePlayer(attacker, `slain in duel by ${defender.name}`);
    }
    if (defender.hp <= 0) {
      eliminatePlayer(defender, `fell during duel with ${attacker.name}`);
    } else if (defender.relics?.weapon === 'vampiric_blade') {
      const vh = clampHp(defender, 2);
      combat.defenderHeal = vh;
      if (vh > 0) addLog(`🩸 Vampiric Blade drained +${vh} HP for ${defender.name}!`, 'system');
    }

    combat.summary = t(
      `${defender.name} won the duel! Claimed ${stolen} 🪙 (${attacker.name} -${aDmg} HP, ${defender.name} -${dDmg} HP).`,
      `${defender.name} ชนะดวล! ชิงไป ${stolen} 🪙 (${attacker.name} -${aDmg} HP, ${defender.name} -${dDmg} HP)`
    );
  } else {
    const aDmg = Math.max(0, Math.floor(dRoll / 2) - attacker.armorReduction);
    const dDmg = Math.max(0, Math.floor(aRoll / 2) - defender.armorReduction);

    clampHp(attacker, -aDmg);
    clampHp(defender, -dDmg);

    combat.playerDamage = aDmg;
    combat.enemyDamage = dDmg;
    combat.attackerHeal = 0;
    combat.defenderHeal = 0;
    combat.shardDeltaAttacker = 0;
    combat.shardDeltaDefender = 0;
    combat.animType = 'tie';
    combat.animSeq = (combat.animSeq || 0) + 1;

    addLog(
      `⚡ Duel Tie [${aRoll} vs ${dRoll}]! ${attacker.name} -${aDmg} HP, ${defender.name} -${dDmg} HP.`,
      'combat'
    );
    playSfx('clash');
    playSfx('combatTie');

    if (attacker.hp <= 0) {
      eliminatePlayer(attacker, `fell during duel with ${defender.name}`);
    }
    if (defender.hp <= 0) {
      eliminatePlayer(defender, `fell during duel with ${attacker.name}`);
    }

    if (attacker.alive && defender.alive) {
      combat.status = 'TIE';
      combat.summary = t(
        `Tie [${aRoll} vs ${dRoll}]! Both took clash damage (${attacker.name} -${aDmg} HP, ${defender.name} -${dDmg} HP). Fight again?`,
        `เสมอ [${aRoll} กับ ${dRoll}]! เจ็บทั้งคู่ (${attacker.name} -${aDmg} HP, ${defender.name} -${dDmg} HP) จะสู้ต่อไหม?`
      );
    } else {
      combat.status = attacker.alive ? 'VICTORY' : 'DEFEAT';
      combat.summary = t(
        'A lethal duel ended in bloodshed!',
        'การดวลจบลงด้วยการสูญเสีย!'
      );
    }
  }
}

export function rollMonsterCombatRound() {
  rollCombatDieForSide('attacker');
  return rollCombatDieForSide('defender');
}

export function rollPlayerDuelRound() {
  rollCombatDieForSide('attacker');
  return rollCombatDieForSide('defender');
}
