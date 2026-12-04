import {
  BOARD_TILES,
  COLOR_GROUPS,
  DARK_OMEN_DECK,
  GAME_RULES,
  GRIMOIRE_DECK,
  MARKET_CATALOG,
} from './config.js';
import {
  addLog,
  checkMonopolyVictory,
  clampHp,
  eliminatePlayer,
  gameState,
  getActivePlayer,
  getLunarEventById,
  getMarketPriceForPlayer,
  getPlayerMaxBagItems,
  getPlayerStepFaces,
  getTakeoverCost,
  getTileCurrentToll,
  getUpgradeCostForPlayer,
  hasCompleteColorSet,
  isLunarEventActive,
  isRelicSlotLocked,
  pickNextLunarEventId,
  recomputePlayerRelicStats,
  rollNextLunarInterval,
  setSelectedTile,
  t,
} from './state.js';
import {
  rollCombatDieForSide,
  startMonsterCombat,
  startPlayerDuel,
} from './combat.js';
import { playSfx } from './audio.js';

let activeAnimationTimer = null;

export function clearAnimationTimers() {
  if (activeAnimationTimer !== null) {
    clearTimeout(activeAnimationTimer);
    activeAnimationTimer = null;
  }
  gameState.isAnimating = false;
  gameState.stepPreview = null;
  gameState.apPreview = null;
  if (gameState.combat) {
    gameState.combat.playerRolling = false;
    gameState.combat.enemyRolling = false;
    gameState.combat.playerPreview = null;
    gameState.combat.enemyPreview = null;
  }
  if (gameState.specialTile) {
    gameState.specialTile.rolling = false;
    gameState.specialTile.preview = null;
  }
}

export function rollTurnDice() {
  const player = getActivePlayer();
  if (!player || !player.alive || gameState.phase !== 'PRE_ROLL') return null;

  const stepFaces = getPlayerStepFaces(player);
  const stepRoll = stepFaces[Math.floor(Math.random() * stepFaces.length)];
  const apRoll = player.apDie[Math.floor(Math.random() * player.apDie.length)];
  const bonusAp = player.bonusApPerTurn || 0;
  const surgeAp = isLunarEventActive('astral_surge') ? 1 : 0;

  player.stepRoll = stepRoll;
  player.apRoll = apRoll;
  player.currentAp = apRoll + bonusAp + surgeAp;
  player.hasMovedThisTurn = false;
  player.usedStriderThisTurn = false;
  gameState.phase = 'ACTION';

  const extraTags = [];
  if (bonusAp > 0) extraTags.push(`+${bonusAp} Relic`);
  if (surgeAp > 0) extraTags.push(`+${surgeAp} Astral Surge`);
  const extraStr = extraTags.length > 0 ? ` (${extraTags.join(', ')})` : '';

  addLog(
    `${player.name} rolled Step [${stepRoll}] & AP [${apRoll}]${extraStr} (${player.currentAp} AP ready).`,
    'dice'
  );
  playSfx('diceLock');

  return { stepRoll, apRoll };
}

export function rollTurnDiceAnimated(onTick, onDone) {
  const player = getActivePlayer();
  if (!player || !player.alive || gameState.phase !== 'PRE_ROLL' || gameState.isAnimating) {
    return false;
  }

  clearAnimationTimers();
  gameState.isAnimating = true;

  let ticks = 0;
  const maxTicks = 7;
  const stepFaces = getPlayerStepFaces(player);

  const runTick = () => {
    gameState.stepPreview = stepFaces[Math.floor(Math.random() * stepFaces.length)];
    gameState.apPreview = player.apDie[Math.floor(Math.random() * player.apDie.length)];
    ticks += 1;

    if (ticks < maxTicks) {
      playSfx('diceTick');
      if (typeof onTick === 'function') onTick();
      activeAnimationTimer = setTimeout(runTick, 65);
    } else {
      activeAnimationTimer = null;
      gameState.stepPreview = null;
      gameState.apPreview = null;
      gameState.isAnimating = false;
      rollTurnDice();
      if (typeof onDone === 'function') onDone();
    }
  };

  runTick();
  return true;
}

export function rollCombatSideAnimated(side, onTick, onDone) {
  const combat = gameState.combat;
  if (!combat || combat.status !== 'READY' || gameState.isAnimating) return false;
  if (combat.playerRolling || combat.enemyRolling) return false;

  const attacker = gameState.players[combat.attackerId];
  if (!attacker) return false;

  if (side === 'attacker' && combat.playerRoll !== null) return false;
  if (side === 'defender' && combat.enemyRoll !== null) return false;

  const faces = side === 'attacker' ? attacker.apDie : combat.enemyDice;

  clearAnimationTimers();
  gameState.isAnimating = true;
  if (side === 'attacker') combat.playerRolling = true;
  else combat.enemyRolling = true;

  let ticks = 0;
  const maxTicks = 7;

  const runTick = () => {
    const face = faces[Math.floor(Math.random() * faces.length)];
    if (side === 'attacker') combat.playerPreview = face;
    else combat.enemyPreview = face;
    ticks += 1;

    if (ticks < maxTicks) {
      playSfx('diceTick');
      if (typeof onTick === 'function') onTick();
      activeAnimationTimer = setTimeout(runTick, 65);
    } else {
      activeAnimationTimer = null;
      gameState.isAnimating = false;
      rollCombatDieForSide(side);
      if (typeof onDone === 'function') onDone();
    }
  };

  runTick();
  return true;
}

function isOverlayFree() {
  return (
    !gameState.isAnimating &&
    !gameState.combat &&
    !gameState.activeEvent &&
    gameState.claimPromptTileId === null &&
    !gameState.marketOpen &&
    !gameState.bagOpen &&
    !gameState.specialTile &&
    !gameState.takeoverPrompt
  );
}

export function canMarch(player = getActivePlayer()) {
  return Boolean(
    player &&
      player.alive &&
      gameState.phase === 'ACTION' &&
      isOverlayFree() &&
      !player.hasMovedThisTurn
  );
}

function resolveDungeonBeforeMarch(player) {
  if (!player.inDungeon) return true;

  if (player.dungeonTurns >= 2) {
    player.inDungeon = false;
    player.dungeonTurns = 0;
    addLog(`🔓 ${player.name} served 3 turns and escaped The Dungeon!`, 'turn');
    return true;
  }

  if (player.shards >= GAME_RULES.DUNGEON_BAIL_SHARDS) {
    player.shards -= GAME_RULES.DUNGEON_BAIL_SHARDS;
    player.inDungeon = false;
    player.dungeonTurns = 0;
    addLog(
      `🔓 ${player.name} paid ${GAME_RULES.DUNGEON_BAIL_SHARDS} 🪙 bail to exit The Dungeon.`,
      'turn'
    );
    return true;
  }

  const escapeRoll = player.apDie[Math.floor(Math.random() * player.apDie.length)];
  if (escapeRoll >= GAME_RULES.DUNGEON_ESCAPE_MIN_AP) {
    player.inDungeon = false;
    player.dungeonTurns = 0;
    addLog(`🔓 ${player.name} rolled [${escapeRoll}] and broke out of The Dungeon!`, 'turn');
    return true;
  }

  player.dungeonTurns += 1;
  addLog(
    `⛓️ ${player.name} rolled [${escapeRoll}] (< ${GAME_RULES.DUNGEON_ESCAPE_MIN_AP}) and remains trapped in The Dungeon.`,
    'turn'
  );
  return false;
}

export function canUseStriderBoots(player = getActivePlayer()) {
  return Boolean(
    player &&
      player.alive &&
      gameState.phase === 'ACTION' &&
      isOverlayFree() &&
      !player.hasMovedThisTurn &&
      !player.usedStriderThisTurn &&
      player.relics?.talisman === 'strider_boots'
  );
}

export function performStriderStep(delta) {
  const player = getActivePlayer();
  if (!canUseStriderBoots(player)) return false;
  const shift = delta < 0 ? -1 : 1;
  const before = player.stepRoll || 1;
  player.stepRoll = Math.max(1, before + shift);
  player.usedStriderThisTurn = true;
  addLog(`👢 ${player.name} used Strider Boots (${before} -> ${player.stepRoll} steps).`, 'info');
  playSfx('click');
  return true;
}

function applyPassStartBonus(player) {
  const extra = player.passStartBonus || 0;
  const traitDelta = player.passStartShardsDelta || 0;
  const totalShards = Math.max(0, GAME_RULES.PASS_START_SHARDS + traitDelta + extra);
  player.shards += totalShards;
  const hpGain = (GAME_RULES.PASS_START_HP || 0) + (player.passStartHpBonus || 0);
  const healed = hpGain > 0 ? clampHp(player, hpGain) : 0;
  addLog(
    `✨ Passed Obsidian Gate: +${totalShards} 🪙${extra > 0 ? ` (+${extra} Chalice)` : ''}${healed > 0 ? ` & +${healed} HP` : ''}.`,
    'system'
  );
  playSfx('buy');
}

function finishMarchLanding(player, nextPos) {
  const isSafeTile = GAME_RULES.SAFE_DUEL_TILES.includes(nextPos);
  if (!isSafeTile) {
    const rivals = gameState.players.filter(
      (p) => p.alive && p.id !== player.id && p.position === nextPos && !p.inDungeon
    );
    if (rivals.length > 0) {
      startPlayerDuel(player, rivals[0], nextPos, true);
      return;
    }
  }
  resolveLandedTile(player, nextPos);
}

export function performMarch() {
  const player = getActivePlayer();
  if (!canMarch(player)) return false;

  player.hasMovedThisTurn = true;

  if (!resolveDungeonBeforeMarch(player)) return true;

  const steps = player.stepRoll || 1;
  const prevPos = player.position;
  const rawNext = prevPos + steps;
  const nextPos = rawNext % BOARD_TILES.length;

  player.position = nextPos;
  setSelectedTile(nextPos);

  const landedTile = BOARD_TILES[nextPos];
  addLog(`🦶 ${player.name} marched ${steps} steps to #${nextPos} ${landedTile.name}.`, 'turn');

  if (rawNext >= BOARD_TILES.length) {
    applyPassStartBonus(player);
  }

  finishMarchLanding(player, nextPos);
  return true;
}

export function performMarchAnimated(onTick, onDone) {
  const player = getActivePlayer();
  if (!canMarch(player)) return false;

  player.hasMovedThisTurn = true;

  if (!resolveDungeonBeforeMarch(player)) {
    if (typeof onDone === 'function') onDone();
    return true;
  }

  const steps = player.stepRoll || 1;
  let remaining = steps;

  clearAnimationTimers();
  gameState.isAnimating = true;

  const stepOneTile = () => {
    player.position = (player.position + 1) % BOARD_TILES.length;
    setSelectedTile(player.position);
    playSfx('step');

    if (player.position === 0) {
      applyPassStartBonus(player);
    }

    remaining -= 1;

    if (remaining > 0) {
      if (typeof onTick === 'function') onTick();
      activeAnimationTimer = setTimeout(stepOneTile, 220);
    } else {
      activeAnimationTimer = null;
      gameState.isAnimating = false;
      const landedTile = BOARD_TILES[player.position];
      addLog(
        `🦶 ${player.name} marched ${steps} steps to #${player.position} ${landedTile.name}.`,
        'turn'
      );
      finishMarchLanding(player, player.position);
      if (typeof onDone === 'function') onDone();
    }
  };

  activeAnimationTimer = setTimeout(stepOneTile, 160);
  return true;
}

function liquidateSingleAsset(player, tileId, prefix = 'Blood Pact') {
  const tile = BOARD_TILES[tileId];
  const runtime = gameState.tiles[tileId];
  if (!tile || !runtime || runtime.ownerId !== player.id) return null;

  if (runtime.level > 0 && tile.buildCost) {
    const prevLevel = runtime.level;
    runtime.level -= 1;
    const refund = Math.floor(tile.buildCost / 2);
    player.shards += refund;
    addLog(
      `🩸 ${prefix}: ${player.name} sacrificed a Shrine on ${tile.name} (+${refund} 🪙).`,
      'system'
    );
    playSfx('toll');
    return {
      tileName: tile.name,
      tileNameTh: tile.nameTh || tile.name,
      kind: prevLevel === 5 ? 'citadel' : 'shrine',
      refund,
    };
  }

  runtime.ownerId = null;
  runtime.level = 0;
  runtime.monsterDefeated = true;
  const refund = Math.floor(tile.price / 2);
  player.shards += refund;
  addLog(
    `🩸 ${prefix}: ${player.name} surrendered ${tile.name} (+${refund} 🪙).`,
    'system'
  );
  playSfx('toll');
  return {
    tileName: tile.name,
    tileNameTh: tile.nameTh || tile.name,
    kind: 'tile',
    refund,
  };
}

function tryEmergencyBloodPact(player, requiredShards) {
  const soldItems = [];
  let totalRaised = 0;

  while (player.shards < requiredShards) {
    let targetId = null;

    // Prefer sacrificing an upgrade level first
    for (let i = 0; i < gameState.tiles.length; i++) {
      if (gameState.tiles[i].ownerId === player.id && gameState.tiles[i].level > 0) {
        targetId = i;
        break;
      }
    }

    // Otherwise sell the cheapest owned tile
    if (targetId === null) {
      let minPrice = Infinity;
      for (let i = 0; i < gameState.tiles.length; i++) {
        if (gameState.tiles[i].ownerId === player.id) {
          const price = BOARD_TILES[i].price || 0;
          if (price < minPrice) {
            minPrice = price;
            targetId = i;
          }
        }
      }
    }

    if (targetId === null) break;
    const sold = liquidateSingleAsset(player, targetId, 'Emergency Blood Pact');
    if (!sold) break;
    soldItems.push(sold);
    totalRaised += sold.refund;
  }

  return {
    covered: player.shards >= requiredShards,
    soldItems,
    totalRaised,
  };
}

function showEliminationNoticeIfContinuing(player, reasonEn, reasonTh, soldItems = []) {
  if (gameState.phase === 'GAME_OVER') return;
  gameState.activeEvent = makeBilingualEvent(
    `☠️ ${player.name} Eliminated!`,
    `☠️ ${player.name} พ่ายแพ้แล้ว!`,
    `${player.name} fell (${reasonEn}). All remaining realms are released, and the match continues for the remaining contenders!`,
    `${player.name} ถูกคัดออก (${reasonTh}) พื้นที่ทั้งหมดถูกปล่อยว่าง และเกมจะดำเนินต่อเพื่อหาผู้ชนะคนสุดท้าย!`,
    'Eliminated — Match Continues',
    'ถูกคัดออก — เกมดำเนินต่อ',
    { soldItems }
  );
}

function makeBilingualEvent(
  titleEn,
  titleTh,
  textEn,
  textTh,
  effectTextEn,
  effectTextTh = effectTextEn,
  extra = {}
) {
  return {
    title: t(titleEn, titleTh),
    titleEn,
    titleTh,
    text: t(textEn, textTh),
    textEn,
    textTh,
    effectText: t(effectTextEn, effectTextTh),
    effectTextEn,
    effectTextTh,
    ...extra,
  };
}

export function resolveLandedTile(player, tileId) {
  if (!player || !player.alive || gameState.phase === 'GAME_OVER') return;

  const tile = BOARD_TILES[tileId];
  const runtime = gameState.tiles[tileId];
  if (!tile || !runtime) return;
  const tileNameTh = tile.nameTh || tile.name;
  const tileShortTh = tile.shortNameTh || tile.shortName;

  if (tile.type === 'realm' || tile.type === 'gate') {
    if (runtime.ownerId === null) {
      if (!runtime.monsterDefeated) {
        startMonsterCombat(player, tileId);
      } else {
        runtime.ownerId = player.id;
        runtime.level = 0;
        playSfx('buy');
        addLog(`🏴 ${player.name} claimed unoccupied ${tile.name} for free!`, 'system');
        const completedSet = tile.group && hasCompleteColorSet(tile.id, player.id);
        if (completedSet) {
          const gName = COLOR_GROUPS[tile.group]?.name || tile.group;
          addLog(
            `✨ ${player.name} completed the ${gName} Color Set (×${GAME_RULES.COLOR_SET_TOLL_MULTIPLIER} Toll & Citadel Lv.5 unlocked)!`,
            'system'
          );
        }
        if (checkMonopolyVictory(player.id)) return;
        gameState.activeEvent = makeBilingualEvent(
          `🏴 Claimed — ${tile.name}`,
          `🏴 ยึดพื้นที่ฟรี — ${tileNameTh}`,
          completedSet
            ? `${player.name} claimed ${tile.name} for free and completed the Color Set (×${GAME_RULES.COLOR_SET_TOLL_MULTIPLIER} Toll & Citadel Lv.5 unlocked)!`
            : `${player.name} arrived at cleared ${tile.name} and claimed it for free!`,
          completedSet
            ? `${player.name} ยึดพื้นที่ว่าง ${tileNameTh} ฟรี และครบเซตสีแล้ว (ค่าผ่านทาง ×${GAME_RULES.COLOR_SET_TOLL_MULTIPLIER} และปลดล็อกปราสาท Lv.5)!`
            : `${player.name} เดินตกพื้นที่ว่าง ${tileNameTh} (มอนสเตอร์ถูกปราบแล้ว) และยึดครองฟรีทันที!`,
          completedSet
            ? `✨ Color Set Complete • Toll ×${GAME_RULES.COLOR_SET_TOLL_MULTIPLIER}`
            : `Free Claim • ${tile.shortName}`,
          completedSet
            ? `✨ ครบเซตสี • ค่าผ่านทาง ×${GAME_RULES.COLOR_SET_TOLL_MULTIPLIER}`
            : `ยึดฟรี • ${tileShortTh}`
        );
      }
      return;
    }

    if (runtime.ownerId !== player.id) {
      const owner = gameState.players[runtime.ownerId];
      const ownerName = owner ? owner.name : 'Owner';
      const usedAngel = Boolean(player.angelWardActive);
      const usedTollWard = !usedAngel && Boolean(player.tollWardActive);
      const toll = getTileCurrentToll(tileId, player);
      if (usedAngel) player.angelWardActive = false;
      if (usedTollWard) player.tollWardActive = false;

      let usedBloodPact = false;
      let soldItems = [];
      if (player.shards < toll) {
        const res = tryEmergencyBloodPact(player, toll);
        soldItems = res.soldItems;
        usedBloodPact = soldItems.length > 0;
      }
      if (player.shards >= toll) {
        player.shards -= toll;
        if (owner && owner.alive) owner.shards += toll;

        // Cursed Domain HP Drain: Shrine Lv.3–4 (-1 HP), Citadel Lv.5 (-2 HP), Blood Moon (-1 HP)
        let curseDmg = 0;
        if (!usedAngel) {
          if (tile.type === 'realm' && runtime.level >= 5) curseDmg += 2;
          else if (tile.type === 'realm' && runtime.level >= 3) curseDmg += 1;
          if (isLunarEventActive('blood_moon')) curseDmg += 1;
        }
        if (curseDmg > 0) {
          clampHp(player, -curseDmg);
        }

        addLog(
          usedAngel
            ? `🪽 ${player.name}'s Angel Ward negated 100% of ${ownerName}'s toll at ${tile.name}!`
            : `🪙 ${player.name} paid ${toll} 🪙 toll to ${ownerName} at ${tile.name}${usedTollWard ? ' (Toll Ward -50%)' : ''}${curseDmg > 0 ? ` & suffered -${curseDmg} HP Domain Curse!` : ''}.`,
          'info'
        );
        playSfx(usedAngel ? 'heal' : 'toll');

        if (player.hp <= 0) {
          eliminatePlayer(player, `drained by ${ownerName}'s cursed ${tile.name}`);
          showEliminationNoticeIfContinuing(
            player,
            `drained -${curseDmg} HP by ${ownerName}'s cursed ${tile.name}`,
            `ถูกคำสาปเขตแดนของ ${ownerName} ดูดเลือด -${curseDmg} HP ที่ ${tileNameTh}`,
            soldItems
          );
          return;
        }

        const buyoutCost = getTakeoverCost(tileId, player);
        if (buyoutCost !== null && player.shards >= buyoutCost) {
          gameState.takeoverPrompt = {
            tileId,
            ownerId: runtime.ownerId,
            tollPaid: toll,
            buyoutCost,
            usedBloodPact,
            soldItems,
            curseDmg,
          };
        } else {
          const isLandmark = buyoutCost === null && tile.type === 'realm' && runtime.level >= 5;
          const curseNoteEn = curseDmg > 0 ? ` Cursed domain drained -${curseDmg} HP!` : '';
          const curseNoteTh = curseDmg > 0 ? ` โดนคำสาปเขตแดนดูดเลือด -${curseDmg} HP!` : '';
          const badgeEn = usedAngel
            ? '0 🪙 (Negated!)'
            : `-${toll} 🪙 → ${ownerName}${curseDmg > 0 ? ` • -${curseDmg} HP` : ''}`;
          const badgeTh = usedAngel
            ? '0 🪙 (ยกเว้นค่าผ่านทาง!)'
            : `-${toll} 🪙 → ${ownerName}${curseDmg > 0 ? ` • -${curseDmg} HP` : ''}`;
          gameState.activeEvent = makeBilingualEvent(
            usedAngel ? `🪽 Angel Ward — ${tile.name}` : `🏰 Toll Paid — ${tile.name}`,
            usedAngel ? `🪽 การ์ดนางฟ้า — ${tileNameTh}` : `🏰 จ่ายค่าผ่านทาง — ${tileNameTh}`,
            usedAngel
              ? `Angel Ward shielded ${player.name} from paying any toll to ${ownerName}!${isLandmark ? ' (Citadel Landmark — immune to Takeover!)' : ''}`
              : `${player.name} trespassed on ${ownerName}'s domain and paid tribute.${usedTollWard ? ' (Toll Ward -50%!)' : ''}${curseNoteEn}${isLandmark ? ' (Citadel Landmark — immune to Takeover!)' : ''}`,
            usedAngel
              ? `การ์ดนางฟ้าป้องกันค่าผ่านทางของ ${ownerName} ให้ ${player.name} 100%!${isLandmark ? ' (ปราสาทแลนด์มาร์ก — ห้ามซื้อต่อ!)' : ''}`
              : `${player.name} เดินตกเขตแดนของ ${ownerName} และต้องจ่ายส่วย${usedTollWard ? ' (ลดค่าผ่านทาง 50%!)' : ''}${curseNoteTh}${isLandmark ? ' (ปราสาทแลนด์มาร์ก — ห้ามซื้อต่อ!)' : ''}`,
            badgeEn,
            badgeTh,
            { soldItems }
          );
        }
      } else {
        const paid = Math.max(0, player.shards);
        if (owner && owner.alive) owner.shards += paid;
        player.shards = 0;
        addLog(
          `💸 ${player.name} could not pay ${toll} 🪙 toll at ${tile.name} (paid ${paid} 🪙).`,
          'system'
        );
        eliminatePlayer(player, `bankrupted by ${ownerName}`);
        showEliminationNoticeIfContinuing(
          player,
          `could not pay ${toll} 🪙 toll to ${ownerName}`,
          `เงินไม่พอจ่ายค่าผ่านทาง ${toll} 🪙 ให้ ${ownerName}`,
          soldItems
        );
      }
      return;
    }

    addLog(`🏰 ${player.name} arrived at their own ${tile.name}.`, 'info');
    return;
  }

  if (tile.type === 'sanctuary') {
    const healed = clampHp(player, GAME_RULES.SANCTUARY_HEAL);
    gameState.activeEvent = makeBilingualEvent(
      '🔥 Sanctuary Camp',
      '🔥 ค่ายพักฟื้น',
      'Warm embers restore your weary flesh in safety.',
      'เปลวไฟอบอุ่นช่วยฟื้นฟูบาดแผลของคุณอย่างปลอดภัย',
      `+${healed} HP (${player.hp}/${player.maxHp})`
    );
    addLog(`🔥 ${player.name} rested at Sanctuary Camp (+${healed} HP).`, 'system');
    playSfx('heal');
    return;
  }

  if (tile.type === 'tax') {
    const amount = tile.amount || 150;
    let soldItems = [];
    if (player.shards < amount) {
      soldItems = tryEmergencyBloodPact(player, amount).soldItems;
    }
    if (player.shards >= amount) {
      player.shards -= amount;
      gameState.activeEvent = makeBilingualEvent(
        `⚖️ ${tile.name}`,
        `⚖️ ${tileNameTh}`,
        tile.description,
        tile.descriptionTh || tile.description,
        `-${amount} 🪙`,
        `-${amount} 🪙`,
        { soldItems }
      );
      addLog(`⚖️ ${player.name} paid ${amount} 🪙 for ${tile.name}.`, 'info');
      playSfx('toll');
    } else {
      player.shards = 0;
      addLog(`💸 ${player.name} failed to pay ${amount} 🪙 for ${tile.name}!`, 'system');
      eliminatePlayer(player, `bankrupted by ${tile.name}`);
      showEliminationNoticeIfContinuing(
        player,
        `could not pay ${amount} 🪙 for ${tile.name}`,
        `เงินไม่พอจ่ายภาษี ${amount} 🪙 (${tileNameTh})`,
        soldItems
      );
    }
    return;
  }

  if (tile.type === 'goto_dungeon') {
    player.position = 10;
    player.inDungeon = true;
    player.dungeonTurns = 0;
    setSelectedTile(10);
    const dmg = GAME_RULES.GOTO_DUNGEON_DAMAGE;
    clampHp(player, -dmg);

    addLog(`🌀 ${player.name} fell into Abyssal Rift -> banished to The Dungeon (-${dmg} HP)!`, 'combat');

    if (player.hp <= 0) {
      eliminatePlayer(player, 'consumed by Abyssal Rift');
      showEliminationNoticeIfContinuing(
        player,
        'consumed by Abyssal Rift',
        'ถูกประตูมิตินรกกลืนกิน'
      );
    } else {
      playSfx('omen');
      gameState.activeEvent = makeBilingualEvent(
        '🌀 Abyssal Rift!',
        '🌀 ประตูมิตินรก!',
        'Dark tendrils drag you straight into The Dungeon!',
        'พลังมืดกระชากคุณลงสู่คุกใต้ดินทันที!',
        `Jailed at #10 • -${dmg} HP`,
        `ติดคุกช่อง #10 • -${dmg} HP`
      );
    }
    return;
  }

  if (tile.type === 'omen') {
    const isGrimoire = tile.name.includes('Grimoire');
    const deck = isGrimoire ? GRIMOIRE_DECK : DARK_OMEN_DECK;
    const card = deck[Math.floor(Math.random() * deck.length)];
    let effectEn = card.effectText;
    let effectTh = card.effectTextTh || card.effectText;

    if (card.hpDelta) {
      clampHp(player, card.hpDelta);
    }
    if (card.shardsDelta) {
      player.shards += card.shardsDelta;
    }
    if (card.apDelta) {
      player.currentAp = Math.max(0, player.currentAp + card.apDelta);
    }

    if (card.special === 'send_to_dungeon') {
      player.position = 10;
      player.inDungeon = true;
      player.dungeonTurns = 0;
      setSelectedTile(10);
    } else if (card.special === 'realm_upkeep') {
      const ownedCount = gameState.tiles.filter((rt) => rt.ownerId === player.id).length;
      const totalCost = ownedCount * (card.perRealmCost || 40);
      player.shards -= totalCost;
      effectEn = `-${totalCost} 🪙 (${ownedCount} owned tiles)`;
      effectTh = `จ่าย -${totalCost} 🪙 (${ownedCount} ช่องที่ครอบครอง)`;
    } else if (card.special === 'pay_each_rival') {
      const rivals = gameState.players.filter((p) => p.alive && p.id !== player.id);
      const amt = card.amount || 50;
      let totalPaid = 0;
      for (const rival of rivals) {
        player.shards -= amt;
        rival.shards += amt;
        totalPaid += amt;
      }
      effectEn = `Paid ${totalPaid} 🪙 (${amt} 🪙 × ${rivals.length} rivals)`;
      effectTh = `จ่ายรวม ${totalPaid} 🪙 (${amt} 🪙 × ${rivals.length} คู่แข่ง)`;
    } else if (card.special === 'move_relative') {
      const len = BOARD_TILES.length;
      player.position = (player.position + (card.steps || -3) + len) % len;
      setSelectedTile(player.position);
      const dest = BOARD_TILES[player.position];
      effectEn = `Moved to #${dest.id} ${dest.name}`;
      effectTh = `ถูกพัดไปช่อง #${dest.id} ${dest.nameTh || dest.name}`;
    } else if (card.special === 'all_players_hp') {
      const dmg = card.amount || -2;
      for (const p of gameState.players) {
        if (!p.alive) continue;
        clampHp(p, dmg);
        if (p.hp <= 0) {
          eliminatePlayer(p, `slain by ${card.title}`);
        }
      }
    } else if (card.special === 'warp_start') {
      player.position = 0;
      setSelectedTile(0);
    } else if (card.special === 'warp_sanctuary') {
      player.position = 20;
      setSelectedTile(20);
    } else if (card.special === 'free_upgrade') {
      const candidates = [];
      for (let i = 0; i < BOARD_TILES.length; i++) {
        const bt = BOARD_TILES[i];
        const rt = gameState.tiles[i];
        if (bt.type !== 'realm' || rt.ownerId !== player.id) continue;
        const maxLvl = hasCompleteColorSet(i, player.id) ? 5 : 4;
        if (rt.level < maxLvl) {
          candidates.push({ id: i, tile: bt, rt });
        }
      }
      if (candidates.length > 0) {
        candidates.sort((a, b) => a.rt.level - b.rt.level);
        const pick = candidates[0];
        pick.rt.level += 1;
        setSelectedTile(pick.id);
        const lvlStr = pick.rt.level === 5 ? 'Citadel' : `Lv.${pick.rt.level}`;
        const lvlStrTh = pick.rt.level === 5 ? 'ปราสาท Lv.5' : `ขั้น ${pick.rt.level}`;
        effectEn = `${pick.tile.name} → ${lvlStr} (FREE!)`;
        effectTh = `อัปเกรด ${pick.tile.nameTh || pick.tile.name} → ${lvlStrTh} ฟรี!`;
      } else {
        player.shards += 120;
        effectEn = '+120 🪙 (No upgradeable realm)';
        effectTh = '+120 🪙 (ไม่มีช่องให้อัปเกรด)';
      }
    } else if (card.special === 'collect_from_rivals') {
      const rivals = gameState.players.filter((p) => p.alive && p.id !== player.id);
      const amt = card.amount || 60;
      let totalGain = 0;
      for (const rival of rivals) {
        const taken = Math.min(amt, Math.max(0, rival.shards));
        rival.shards -= taken;
        player.shards += taken;
        totalGain += taken;
      }
      effectEn = `Collected +${totalGain} 🪙 from ${rivals.length} rivals`;
      effectTh = `เก็บส่วยรวม +${totalGain} 🪙 จาก ${rivals.length} คู่แข่ง`;
    } else if (card.special === 'grant_consumable') {
      if (player.items.length < getPlayerMaxBagItems(player)) {
        const pool = MARKET_CATALOG.consumables;
        const item = pool[Math.floor(Math.random() * pool.length)];
        player.items.push(item.id);
        effectEn = `Received ${item.name}!`;
        effectTh = `ได้รับไอเทม ${item.nameTh || item.name}!`;
      } else {
        player.shards += 150;
        effectEn = '+150 🪙 (Bag full)';
        effectTh = '+150 🪙 (กระเป๋าเต็ม)';
      }
    } else if (card.special === 'grant_toll_ward') {
      player.tollWardActive = true;
    } else if (card.special === 'realm_dividend') {
      const ownedCount = gameState.tiles.filter((rt) => rt.ownerId === player.id).length;
      const gain = Math.max(90, ownedCount * (card.perRealmGain || 45));
      player.shards += gain;
      effectEn = `+${gain} 🪙 (${ownedCount} owned tiles)`;
      effectTh = `รับ +${gain} 🪙 (${ownedCount} ช่องที่ครอบครอง)`;
    }

    addLog(
      `${isGrimoire ? '📘' : '🌑'} ${player.name} drew ${tile.name}: "${card.title}" (${effectEn}).`,
      'info'
    );

    if (!player.alive || gameState.phase === 'GAME_OVER') {
      if (!player.alive) {
        showEliminationNoticeIfContinuing(player, `slain by ${card.title}`, `พ่ายแพ้จากการ์ด ${card.titleTh || card.title}`);
      }
      return;
    }
    if (player.hp <= 0) {
      eliminatePlayer(player, `slain by ${card.title}`);
      showEliminationNoticeIfContinuing(player, `slain by ${card.title}`, `หมดพลังชีวิตจากการ์ด ${card.titleTh || card.title}`);
      return;
    }
    let soldItems = [];
    if (player.shards < 0) {
      soldItems = tryEmergencyBloodPact(player, 0).soldItems;
    }
    if (player.shards < 0) {
      player.shards = 0;
      eliminatePlayer(player, `bankrupted by ${card.title}`);
      showEliminationNoticeIfContinuing(
        player,
        `bankrupted by ${card.title}`,
        `ล้มละลายจากการ์ด ${card.titleTh || card.title}`,
        soldItems
      );
      return;
    }

    playSfx(isGrimoire ? 'heal' : 'omen');
    gameState.activeEvent = makeBilingualEvent(
      card.title,
      card.titleTh || card.title,
      card.text,
      card.textTh || card.text,
      effectEn,
      effectTh,
      {
        cardId: card.id,
        theme: isGrimoire ? 'grimoire' : 'omen',
        soldItems,
      }
    );
    return;
  }

  if (tile.type === 'altar') {
    gameState.specialTile = { type: 'altar', tileId };
    addLog(`🩸 ${player.name} approached the Blood Altar.`, 'info');
    playSfx('omen');
    return;
  }

  if (tile.type === 'pit') {
    gameState.specialTile = {
      type: 'pit',
      tileId,
      rolling: false,
      preview: null,
      roll: null,
      outcome: null,
    };
    addLog(`🎲 ${player.name} entered the Abyssal Pit.`, 'info');
    playSfx('click');
    return;
  }

  if (tile.type === 'market') {
    const tier = tile.marketTier || 1;
    gameState.marketStock = generateMarketStock(tier, tileId);
    gameState.marketOpen = true;
    addLog(`⚗️ ${player.name} entered ${tile.name} (Tier ${tier}).`, 'info');
    playSfx('click');
    return;
  }

  if (tile.type === 'start') {
    player.shards += GAME_RULES.LAND_START_BONUS_SHARDS;
    let firstOwnedRealmId = null;
    for (let i = 0; i < BOARD_TILES.length; i++) {
      if (BOARD_TILES[i].type === 'realm' && gameState.tiles[i]?.ownerId === player.id) {
        firstOwnedRealmId = i;
        break;
      }
    }
    if (firstOwnedRealmId !== null) {
      setSelectedTile(firstOwnedRealmId);
    }

    addLog(
      `👑 ${player.name} landed on Obsidian Gate (+${GAME_RULES.LAND_START_BONUS_SHARDS} 🪙 bonus & Remote Upgrade unlocked)!`,
      'system'
    );
    playSfx('upgrade');
    gameState.activeEvent = makeBilingualEvent(
      '👑 Obsidian Gate Blessing!',
      '👑 พรแห่งประตูออบซิเดียน!',
      'You landed directly on the Obsidian Gate! Bonus Soul Shards granted, and you may spend AP to upgrade ANY realm you own this turn (click any owned tile on the board).',
      'คุณเดินตกช่องเริ่มต้นพอดี! รับโบนัสเหรียญเพิ่ม และสามารถกดเลือกช่องของตัวเองช่องไหนก็ได้บนกระดานเพื่ออัปเกรดด้วย AP ในเทิร์นนี้',
      `+${GAME_RULES.LAND_START_BONUS_SHARDS} 🪙 Bonus • Remote Upgrade Unlocked`,
      `โบนัส +${GAME_RULES.LAND_START_BONUS_SHARDS} 🪙 • ปลดล็อกอัปเกรดระยะไกล`
    );
  }
}

export function buyCurrentTileAfterCombat() {
  const combat = gameState.combat;
  if (!combat || combat.type !== 'monster' || combat.status !== 'VICTORY') return false;

  const player = gameState.players[combat.attackerId];
  const tile = BOARD_TILES[combat.tileId];
  const runtime = gameState.tiles[combat.tileId];

  if (!player || !player.alive || !tile || !runtime || runtime.ownerId !== null) return false;
  if (player.shards < tile.price) return false;

  player.shards -= tile.price;
  runtime.ownerId = player.id;
  runtime.level = 0;
  runtime.monsterDefeated = true;

  addLog(`🏳️ ${player.name} claimed ${tile.name} for ${tile.price} 🪙!`, 'system');
  playSfx('buy');
  gameState.combat = null;
  return true;
}

export function closeCombatModal() {
  const combat = gameState.combat;
  if (!combat) return;

  const player = gameState.players[combat.attackerId];

  const shouldResolveTile =
    combat.type === 'duel' &&
    combat.pendingTileResolution &&
    player &&
    player.alive &&
    gameState.phase !== 'GAME_OVER';

  const tileId = combat.tileId;
  gameState.combat = null;

  if (shouldResolveTile) {
    resolveLandedTile(player, tileId);
  } else if (
    gameState.phase !== 'GAME_OVER' &&
    gameState.lunarCycle &&
    gameState.lunarCycle.queuedDuels.length > 0
  ) {
    if (!startNextQueuedDuel()) {
      advanceTurnIfActiveEliminated();
    }
  } else {
    advanceTurnIfActiveEliminated();
  }
}

export function startNextQueuedDuel() {
  const lc = gameState.lunarCycle;
  if (!lc || !Array.isArray(lc.queuedDuels) || lc.queuedDuels.length === 0) return false;
  if (gameState.phase === 'GAME_OVER') {
    lc.queuedDuels = [];
    return false;
  }

  while (lc.queuedDuels.length > 0) {
    const [attackerId, defenderId] = lc.queuedDuels.shift();
    const attacker = gameState.players[attackerId];
    const defender = gameState.players[defenderId];
    if (attacker && attacker.alive && defender && defender.alive) {
      startPlayerDuel(attacker, defender, attacker.position, false, {
        shardStake: GAME_RULES.CRIMSON_HUNT_DUEL_STAKE,
        isCrimsonHunt: true,
      });
      return true;
    }
  }
  return false;
}

export function advanceLunarCycleOnNewRound() {
  if (!gameState.options?.enableLunarEvents) return null;
  const lc = gameState.lunarCycle;
  if (!lc) return null;

  // If a Lunar Event was active last round, end it and roll a fresh 4–6 round countdown
  if (lc.activeEventId) {
    lc.activeEventId = null;
    lc.queuedDuels = [];
    lc.roundsUntilEvent = rollNextLunarInterval();
    return null;
  }

  lc.roundsUntilEvent = Math.max(0, (lc.roundsUntilEvent || 1) - 1);

  if (lc.roundsUntilEvent === 0) {
    const activeId = lc.nextEventId || pickNextLunarEventId(null);
    lc.activeEventId = activeId;
    lc.nextEventId = pickNextLunarEventId(activeId);
    lc.queuedDuels = [];

    const ev = getLunarEventById(activeId);
    if (!ev) return null;

    addLog(`🌙 LUNAR CYCLE — ${ev.icon} ${ev.nameEn}: ${ev.shortEn}`, 'system');
    playSfx('omen');

    if (activeId === 'crimson_hunt') {
      const alive = gameState.players.filter((p) => p.alive);
      // Fisher-Yates shuffle for fair random pairing
      for (let i = alive.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = alive[i];
        alive[i] = alive[j];
        alive[j] = tmp;
      }
      for (let i = 0; i + 1 < alive.length; i += 2) {
        lc.queuedDuels.push([alive[i].id, alive[i + 1].id]);
      }
    }

    gameState.activeEvent = makeBilingualEvent(
      ev.nameEn.toUpperCase(),
      ev.nameTh,
      ev.descEn,
      ev.descTh,
      `Round ${gameState.round} Active • ${ev.shortEn}`,
      `ทำงานตลอดรอบที่ ${gameState.round} • ${ev.shortTh}`,
      {
        cardId: `lunar_${ev.id}`,
        theme: 'lunar',
        accentColor: ev.color,
      }
    );
    return ev;
  }

  return null;
}

export function claimClearedTile() {
  const tileId = gameState.claimPromptTileId;
  if (tileId === null) return false;

  const player = getActivePlayer();
  const tile = BOARD_TILES[tileId];
  const runtime = gameState.tiles[tileId];

  if (!player || !player.alive || !tile || !runtime || runtime.ownerId !== null) return false;
  if (player.shards < tile.price) return false;

  player.shards -= tile.price;
  runtime.ownerId = player.id;
  runtime.level = 0;
  runtime.monsterDefeated = true;

  addLog(`🏳️ ${player.name} claimed cleared ${tile.name} for ${tile.price} 🪙!`, 'system');
  playSfx('buy');
  gameState.claimPromptTileId = null;
  return true;
}

export function dismissClaimPrompt() {
  gameState.claimPromptTileId = null;
}

export function dismissActiveEvent() {
  gameState.activeEvent = null;
  if (
    gameState.phase !== 'GAME_OVER' &&
    !gameState.combat &&
    gameState.lunarCycle &&
    gameState.lunarCycle.queuedDuels.length > 0
  ) {
    if (startNextQueuedDuel()) return;
  }
  advanceTurnIfActiveEliminated();
}

export function dismissTakeoverPrompt() {
  gameState.takeoverPrompt = null;
}

export function performTakeover() {
  const tp = gameState.takeoverPrompt;
  if (!tp) return false;

  const player = getActivePlayer();
  const tile = BOARD_TILES[tp.tileId];
  const runtime = gameState.tiles[tp.tileId];
  if (!player || !player.alive || !tile || !runtime) return false;
  if (runtime.ownerId !== tp.ownerId || runtime.ownerId === player.id) return false;

  const buyoutCost = getTakeoverCost(tp.tileId, player);
  if (buyoutCost === null || player.shards < buyoutCost) return false;

  const prevOwner = gameState.players[tp.ownerId];
  player.shards -= buyoutCost;
  if (prevOwner && prevOwner.alive) {
    prevOwner.shards += buyoutCost;
  }

  runtime.ownerId = player.id;
  runtime.monsterDefeated = true;
  gameState.takeoverPrompt = null;

  const prevName = prevOwner ? prevOwner.name : 'Owner';
  addLog(
    `🏰 ${player.name} bought out ${tile.name} from ${prevName} for ${buyoutCost} 🪙!`,
    'system'
  );
  playSfx('upgrade');

  if (tile.group && hasCompleteColorSet(tile.id, player.id)) {
    const gName = COLOR_GROUPS[tile.group]?.name || tile.group;
    addLog(
      `✨ ${player.name} completed the ${gName} Color Set via Takeover (×${GAME_RULES.COLOR_SET_TOLL_MULTIPLIER} Toll & Citadel Lv.5 unlocked)!`,
      'system'
    );
  }

  checkMonopolyVictory(player.id);
  return true;
}

export function closeSpecialTileModal() {
  if (!gameState.specialTile || gameState.isAnimating) return false;
  gameState.specialTile = null;
  return true;
}

export function performAltarBloodSacrifice() {
  const player = getActivePlayer();
  const sp = gameState.specialTile;
  if (!player || !player.alive || !sp || sp.type !== 'altar') return false;
  if (player.hp <= GAME_RULES.ALTAR_BLOOD_HP_COST) return false;

  clampHp(player, -GAME_RULES.ALTAR_BLOOD_HP_COST);
  player.shards += GAME_RULES.ALTAR_BLOOD_SHARD_GAIN;
  addLog(
    `🩸 ${player.name} offered blood at Blood Altar (-${GAME_RULES.ALTAR_BLOOD_HP_COST} HP -> +${GAME_RULES.ALTAR_BLOOD_SHARD_GAIN} 🪙).`,
    'system'
  );
  playSfx('buy');
  gameState.specialTile = null;
  return true;
}

export function performAltarSoulOffering() {
  const player = getActivePlayer();
  const sp = gameState.specialTile;
  if (!player || !player.alive || !sp || sp.type !== 'altar') return false;
  if (player.shards < GAME_RULES.ALTAR_SOUL_SHARD_COST || player.hp >= player.maxHp) return false;

  player.shards -= GAME_RULES.ALTAR_SOUL_SHARD_COST;
  const gained = clampHp(player, GAME_RULES.ALTAR_SOUL_HP_GAIN);
  addLog(
    `🪙 ${player.name} offered shards at Blood Altar (-${GAME_RULES.ALTAR_SOUL_SHARD_COST} 🪙 -> +${gained} HP).`,
    'system'
  );
  playSfx('heal');
  gameState.specialTile = null;
  return true;
}

export function rollAbyssalPit() {
  const player = getActivePlayer();
  const sp = gameState.specialTile;
  if (!player || !player.alive || !sp || sp.type !== 'pit' || sp.roll !== null) return null;
  if (player.shards < GAME_RULES.PIT_LOSE_SHARDS) return null;

  const roll = player.apDie[Math.floor(Math.random() * player.apDie.length)];
  sp.roll = roll;
  sp.rolling = false;
  sp.preview = null;

  if (roll >= GAME_RULES.PIT_MIN_ROLL) {
    player.shards += GAME_RULES.PIT_WIN_SHARDS;
    sp.outcome = 'WIN';
    addLog(
      `🎲 ${player.name} rolled [${roll}] at Abyssal Pit and won +${GAME_RULES.PIT_WIN_SHARDS} 🪙!`,
      'system'
    );
    playSfx('buy');
  } else {
    player.shards -= GAME_RULES.PIT_LOSE_SHARDS;
    sp.outcome = 'LOSE';
    addLog(
      `💀 ${player.name} rolled [${roll}] at Abyssal Pit and lost -${GAME_RULES.PIT_LOSE_SHARDS} 🪙.`,
      'combat'
    );
    playSfx('toll');
  }
  return sp;
}

export function rollAbyssalPitAnimated(onTick, onDone) {
  const player = getActivePlayer();
  const sp = gameState.specialTile;
  if (!player || !player.alive || !sp || sp.type !== 'pit' || sp.roll !== null || gameState.isAnimating) {
    return false;
  }
  if (player.shards < GAME_RULES.PIT_LOSE_SHARDS) return false;

  clearAnimationTimers();
  gameState.isAnimating = true;
  sp.rolling = true;

  let ticks = 0;
  const maxTicks = 7;

  const runTick = () => {
    sp.preview = player.apDie[Math.floor(Math.random() * player.apDie.length)];
    ticks += 1;
    if (ticks < maxTicks) {
      playSfx('diceTick');
      if (typeof onTick === 'function') onTick();
      activeAnimationTimer = setTimeout(runTick, 65);
    } else {
      activeAnimationTimer = null;
      gameState.isAnimating = false;
      rollAbyssalPit();
      if (typeof onDone === 'function') onDone();
    }
  };

  runTick();
  return true;
}

function pickRandomDistinct(list, count) {
  const pool = [...list];
  const out = [];
  while (pool.length > 0 && out.length < count) {
    const idx = Math.floor(Math.random() * pool.length);
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

export function generateMarketStock(tier = 1, tileId = 12) {
  const allowedTiers = tier === 1 ? [1] : tier === 2 ? [1, 2] : [2, 3];
  const equipPool = MARKET_CATALOG.equipment.filter((e) => allowedTiers.includes(e.tier));
  const consPool = MARKET_CATALOG.consumables.filter((c) => allowedTiers.includes(c.tier));
  return {
    tier,
    tileId,
    equipmentIds: pickRandomDistinct(equipPool, 2).map((e) => e.id),
    consumableIds: pickRandomDistinct(consPool, 2).map((c) => c.id),
  };
}

export function buyMarketEquipment(equipId) {
  const player = getActivePlayer();
  if (!player || !player.alive || !gameState.marketOpen) return false;
  if (gameState.marketStock && !gameState.marketStock.equipmentIds.includes(equipId)) return false;

  const item = MARKET_CATALOG.equipment.find((e) => e.id === equipId);
  if (!item) return false;
  if (isRelicSlotLocked(player, item.slot)) return false;
  const price = getMarketPriceForPlayer(player, item.price);
  if (player.shards < price) return false;
  if (player.relics?.[item.slot] === equipId) return false;

  const prevId = player.relics ? player.relics[item.slot] : null;
  player.shards -= price;
  player.relics[item.slot] = equipId;
  recomputePlayerRelicStats(player);

  const prevMeta = prevId ? MARKET_CATALOG.equipment.find((e) => e.id === prevId) : null;
  addLog(
    `⚔️ ${player.name} equipped ${item.name} (-${price} 🪙${prevMeta ? `, replaced ${prevMeta.name}` : ''}): ${item.effect}.`,
    'system'
  );
  playSfx('buy');
  return true;
}

export function buyMarketConsumable(itemId) {
  const player = getActivePlayer();
  if (!player || !player.alive || !gameState.marketOpen) return false;
  if (gameState.marketStock && !gameState.marketStock.consumableIds.includes(itemId)) return false;
  if (player.items.length >= getPlayerMaxBagItems(player)) return false;

  const item = MARKET_CATALOG.consumables.find((c) => c.id === itemId);
  if (!item) return false;
  const price = getMarketPriceForPlayer(player, item.price);
  if (player.shards < price) return false;

  player.shards -= price;
  player.items.push(itemId);

  addLog(`🧪 ${player.name} bought ${item.name} (-${price} 🪙).`, 'info');
  playSfx('buy');
  return true;
}

export function closeMarketModal() {
  gameState.marketOpen = false;
  gameState.marketStock = null;
}

export function canUseItem(player = getActivePlayer()) {
  return Boolean(
    player &&
      player.alive &&
      gameState.phase === 'ACTION' &&
      !gameState.isAnimating &&
      !gameState.combat &&
      !gameState.activeEvent &&
      gameState.claimPromptTileId === null &&
      !gameState.marketOpen &&
      !gameState.specialTile &&
      !gameState.takeoverPrompt &&
      player.currentAp >= 1 &&
      player.items.length > 0
  );
}

export function openBagModal() {
  const player = getActivePlayer();
  if (!canUseItem(player)) return false;
  gameState.bagOpen = true;
  return true;
}

export function closeBagModal() {
  gameState.bagOpen = false;
}

export function useConsumableItem(bagIndex, option = null) {
  const player = getActivePlayer();
  if (!canUseItem(player)) return false;

  const itemId = player.items[bagIndex];
  if (!itemId) return false;

  if (itemId === 'blood_vial') {
    if (player.hp >= player.maxHp) return false;
    player.currentAp -= 1;
    player.items.splice(bagIndex, 1);
    const gained = clampHp(player, 5);
    addLog(`🧪 ${player.name} used Blood Vial (+${gained} HP -> ${player.hp}/${player.maxHp}).`, 'system');
    playSfx('heal');
  } else if (itemId === 'shadow_step') {
    if (player.hasMovedThisTurn) return false;
    const delta = option === 'minus' ? -2 : 2;
    player.currentAp -= 1;
    player.items.splice(bagIndex, 1);
    const before = player.stepRoll || 1;
    player.stepRoll = Math.max(1, before + delta);
    addLog(`👤 ${player.name} used Shadow Step (${before} -> ${player.stepRoll} steps).`, 'info');
    playSfx('click');
  } else if (itemId === 'hex_scroll') {
    if (player.hexDebuffNextEnemy > 0) return false;
    player.currentAp -= 1;
    player.items.splice(bagIndex, 1);
    player.hexDebuffNextEnemy = 2;
    addLog(`📜 ${player.name} activated Hex Scroll (enemy roll -2 this turn)!`, 'combat');
    playSfx('omen');
  } else if (itemId === 'toll_ward') {
    if (player.tollWardActive) return false;
    player.currentAp -= 1;
    player.items.splice(bagIndex, 1);
    player.tollWardActive = true;
    addLog(`🛡️ ${player.name} cast Toll Ward (next enemy toll -50% this turn)!`, 'info');
    playSfx('heal');
  } else if (itemId === 'angel_ward') {
    if (player.angelWardActive) return false;
    player.currentAp -= 1;
    player.items.splice(bagIndex, 1);
    player.angelWardActive = true;
    addLog(`🪽 ${player.name} cast Angel Ward (next enemy toll negated 100% this turn)!`, 'system');
    playSfx('heal');
  } else if (itemId === 'rift_scroll') {
    player.currentAp -= 1;
    player.items.splice(bagIndex, 1);
    gameState.bagOpen = false;
    player.position = 0;
    player.inDungeon = false;
    player.dungeonTurns = 0;
    player.hasMovedThisTurn = true;
    setSelectedTile(0);
    addLog(`🌀 ${player.name} used Rift Scroll and warped straight to Obsidian Gate (#0)!`, 'system');
    applyPassStartBonus(player);
    resolveLandedTile(player, 0);
    return true;
  } else {
    return false;
  }

  if (player.items.length === 0 || player.currentAp < 1) {
    gameState.bagOpen = false;
  }
  return true;
}

export function sellTileOrUpgrade(tileId) {
  const player = getActivePlayer();
  if (!player || !player.alive || gameState.phase !== 'ACTION' || !isOverlayFree()) {
    return false;
  }

  const runtime = gameState.tiles[tileId];
  if (!runtime || runtime.ownerId !== player.id) return false;

  const sold = liquidateSingleAsset(player, tileId, 'Blood Pact');
  return Boolean(sold && sold.refund > 0);
}

function isRealmUpgradeableBy(player, tileId) {
  const tile = BOARD_TILES[tileId];
  const runtime = gameState.tiles[tileId];
  if (!tile || !runtime || tile.type !== 'realm') return false;
  if (runtime.ownerId !== player.id) return false;
  if (runtime.level >= 5) return false;
  if (runtime.level === 4 && !hasCompleteColorSet(tileId, player.id)) return false;
  const cost = getUpgradeCostForPlayer(player, tileId);
  if (player.shards < cost) return false;
  return true;
}

export function getUpgradeTargetTileId(player = getActivePlayer()) {
  if (!player || !player.alive || gameState.phase !== 'ACTION') return null;
  if (!isOverlayFree()) return null;
  if (!player.hasMovedThisTurn || player.currentAp < 1) return null;

  if (player.position === 0) {
    if (isRealmUpgradeableBy(player, gameState.selectedTileId)) {
      return gameState.selectedTileId;
    }
    for (let i = 0; i < BOARD_TILES.length; i++) {
      if (isRealmUpgradeableBy(player, i)) return i;
    }
    return null;
  }

  return isRealmUpgradeableBy(player, player.position) ? player.position : null;
}

export function canUpgradeCurrentTile(player = getActivePlayer()) {
  return getUpgradeTargetTileId(player) !== null;
}

export function performUpgrade(explicitTileId = null) {
  const player = getActivePlayer();
  if (!player || !player.alive || gameState.phase !== 'ACTION') return false;
  if (!isOverlayFree() || !player.hasMovedThisTurn || player.currentAp < 1) return false;

  const targetId =
    explicitTileId !== null && explicitTileId !== undefined
      ? explicitTileId
      : getUpgradeTargetTileId(player);

  if (targetId === null) return false;
  if (player.position !== 0 && targetId !== player.position) return false;
  if (!isRealmUpgradeableBy(player, targetId)) return false;

  const tile = BOARD_TILES[targetId];
  const runtime = gameState.tiles[targetId];
  const cost = getUpgradeCostForPlayer(player, targetId);

  player.currentAp -= 1;
  player.shards -= cost;
  runtime.level += 1;

  const structureLabel = runtime.level === 5 ? 'Citadel (MAX)' : `Shrine Lv.${runtime.level}`;
  addLog(
    `🏰 ${player.name} upgraded ${tile.name} to ${structureLabel} (-${cost} 🪙, -1 AP).`,
    'system'
  );
  playSfx('upgrade');
  return true;
}

export function canMend(player = getActivePlayer()) {
  return Boolean(
    player &&
      player.alive &&
      gameState.phase === 'ACTION' &&
      isOverlayFree() &&
      player.currentAp >= GAME_RULES.MEND_AP_COST &&
      player.hp < player.maxHp
  );
}

export function performMend() {
  const player = getActivePlayer();
  if (!canMend(player)) return false;

  player.currentAp -= GAME_RULES.MEND_AP_COST;
  const gained = clampHp(player, GAME_RULES.MEND_HP_GAIN);
  addLog(
    `🩸 ${player.name} spent ${GAME_RULES.MEND_AP_COST} AP to Mend (+${gained} HP -> ${player.hp}/${player.maxHp}).`,
    'info'
  );
  playSfx('heal');
  return true;
}

export function advanceTurnIfActiveEliminated() {
  if (gameState.phase === 'GAME_OVER' || gameState.phase === 'SETUP') return false;
  if (!isOverlayFree()) return false;
  const active = getActivePlayer();
  if (!active || active.alive) return false;

  active.stepRoll = null;
  active.apRoll = null;
  active.currentAp = 0;
  active.hasMovedThisTurn = false;
  active.usedStriderThisTurn = false;
  active.tollWardActive = false;
  active.angelWardActive = false;
  active.hexDebuffNextEnemy = 0;

  const total = gameState.players.length;
  if (total === 0) return false;

  let nextIdx = gameState.turnIndex;
  let wrapped = false;
  let foundAlive = false;
  for (let step = 0; step < total; step++) {
    nextIdx = (nextIdx + 1) % total;
    if (nextIdx === 0) wrapped = true;
    if (gameState.players[nextIdx].alive) {
      foundAlive = true;
      break;
    }
  }
  if (!foundAlive) return false;

  if (wrapped) {
    gameState.round += 1;
  }

  gameState.turnIndex = nextIdx;
  gameState.phase = 'PRE_ROLL';

  const nextPlayer = getActivePlayer();
  if (nextPlayer && nextPlayer.alive) {
    setSelectedTile(nextPlayer.position);
    addLog(`Round ${gameState.round} — ${nextPlayer.name}'s turn.`, 'turn');
  }

  if (wrapped) {
    advanceLunarCycleOnNewRound();
  }
  return true;
}

export function canEndTurn(player = getActivePlayer()) {
  return Boolean(
    player &&
      player.alive &&
      gameState.phase === 'ACTION' &&
      player.hasMovedThisTurn &&
      isOverlayFree()
  );
}

export function endTurn() {
  if (gameState.phase === 'GAME_OVER' || gameState.phase === 'SETUP') return false;
  if (!isOverlayFree()) return false;

  const prevPlayer = getActivePlayer();
  if (!prevPlayer || !prevPlayer.hasMovedThisTurn) return false;

  if (prevPlayer.alive && prevPlayer.relics?.armor === 'regen_mantle' && prevPlayer.hp < prevPlayer.maxHp) {
    const regen = clampHp(prevPlayer, 1);
    if (regen > 0) {
      addLog(`🛡️ Regen Mantle restored +${regen} HP for ${prevPlayer.name} at turn end.`, 'info');
      playSfx('heal');
    }
  }

  prevPlayer.stepRoll = null;
  prevPlayer.apRoll = null;
  prevPlayer.currentAp = 0;
  prevPlayer.hasMovedThisTurn = false;
  prevPlayer.usedStriderThisTurn = false;
  prevPlayer.tollWardActive = false;
  prevPlayer.angelWardActive = false;
  if (prevPlayer.hexDebuffNextEnemy > 0) {
    prevPlayer.hexDebuffNextEnemy = 0;
    addLog(`📜 ${prevPlayer.name}'s unused Hex Scroll expired at turn end.`, 'info');
  }

  const total = gameState.players.length;
  if (total === 0) return false;

  let nextIdx = gameState.turnIndex;
  let wrapped = false;
  let foundAlive = false;

  for (let step = 0; step < total; step++) {
    nextIdx = (nextIdx + 1) % total;
    if (nextIdx === 0) wrapped = true;
    if (gameState.players[nextIdx].alive) {
      foundAlive = true;
      break;
    }
  }
  if (!foundAlive) return false;

  if (wrapped) {
    gameState.round += 1;
  }

  gameState.turnIndex = nextIdx;
  gameState.phase = 'PRE_ROLL';

  const nextPlayer = getActivePlayer();
  if (nextPlayer) {
    setSelectedTile(nextPlayer.position);
    addLog(`Round ${gameState.round} — ${nextPlayer.name}'s turn.`, 'turn');
  }

  if (wrapped) {
    advanceLunarCycleOnNewRound();
  }
  return true;
}
