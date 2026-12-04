import {
  BOARD_TILES,
  COLOR_GROUPS,
  GAME_RULES,
  LUNAR_CYCLES,
  getLordAvatarById,
} from './config.js';
import { playSfx } from './audio.js';

export const gameState = {
  lang: 'en', // 'en' | 'th'
  options: {
    enableLordTraits: true,
    enableLunarEvents: true,
  },
  players: [],
  tiles: [],
  turnIndex: 0,
  round: 1,
  phase: 'SETUP', // 'SETUP' | 'PRE_ROLL' | 'ACTION' | 'GAME_OVER'
  selectedTileId: 0,
  isAnimating: false,
  stepPreview: null,
  apPreview: null,
  combat: null,
  activeEvent: null,
  claimPromptTileId: null,
  marketOpen: false,
  marketStock: null,
  bagOpen: false,
  specialTile: null,
  takeoverPrompt: null,
  lunarCycle: {
    activeEventId: null,
    nextEventId: null,
    roundsUntilEvent: 2,
    queuedDuels: [],
  },
  winnerId: null,
  winReason: null,
  logs: [],
};

export function addLog(message, kind = 'info') {
  let matchedPlayer = null;
  let earliestIdx = Infinity;

  for (const p of gameState.players) {
    if (!p.name) continue;
    const idx = message.indexOf(p.name);
    if (
      idx !== -1 &&
      (idx < earliestIdx || (idx === earliestIdx && matchedPlayer && p.name.length > matchedPlayer.name.length))
    ) {
      earliestIdx = idx;
      matchedPlayer = p;
    }
  }

  const active = getActivePlayer();
  const color = matchedPlayer
    ? matchedPlayer.color
    : active
      ? active.color
      : '#e5dccb';

  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    round: gameState.round,
    message,
    kind,
    color,
  };
  gameState.logs.unshift(entry);
  if (gameState.logs.length > 80) {
    gameState.logs.length = 80;
  }
}

export function initGameState(playerSetupList, options = {}) {
  const enableLordTraits =
    options.enableLordTraits !== undefined
      ? Boolean(options.enableLordTraits)
      : Boolean(gameState.options?.enableLordTraits ?? true);
  const enableLunarEvents =
    options.enableLunarEvents !== undefined
      ? Boolean(options.enableLunarEvents)
      : Boolean(gameState.options?.enableLunarEvents ?? true);

  gameState.options = {
    enableLordTraits,
    enableLunarEvents,
  };

  gameState.players = playerSetupList.map((cfg, idx) => {
    const avatarId = cfg.avatarId || `lord_${idx % 8}`;
    const avatarMeta = getLordAvatarById(avatarId);
    const trait = enableLordTraits && avatarMeta?.trait ? avatarMeta.trait : null;

    const maxHp = trait?.maxHp || GAME_RULES.MAX_HP;
    const baseApDie = trait?.baseApDie ? [...trait.baseApDie] : [...GAME_RULES.INITIAL_AP_DIE];
    const stepDieFaces = trait?.stepDieFaces
      ? [...trait.stepDieFaces]
      : [...GAME_RULES.STEP_DIE_FACES];
    const startRelics = {
      weapon: trait?.startRelics?.weapon || null,
      armor: trait?.startRelics?.armor || null,
      talisman: trait?.startRelics?.talisman || null,
    };
    const startItems = Array.isArray(trait?.startItems) ? [...trait.startItems] : [];

    const player = {
      id: idx,
      name: cfg.name.trim() || `Dark Lord ${idx + 1}`,
      isAI: Boolean(cfg.isAI),
      avatarId,
      color: cfg.color,
      accent: cfg.accent || cfg.color,
      hp: maxHp,
      maxHp,
      shards: trait?.startShards ?? GAME_RULES.START_SHARDS,
      position: 0,
      stepDieFaces,
      baseApDie,
      apDie: [...baseApDie],
      currentAp: 0,
      stepRoll: null,
      apRoll: null,
      hasMovedThisTurn: false,
      items: startItems,
      maxBagItems: trait?.maxBagItems || GAME_RULES.MAX_BAG_ITEMS,
      lockedSlots: Array.isArray(trait?.lockedSlots) ? [...trait.lockedSlots] : [],
      marketPriceMult: trait?.marketPriceMult || 1,
      upgradeCostMult: trait?.upgradeCostMult || 1,
      duelWinBonusShards: trait?.duelWinBonusShards || 0,
      passStartHpBonus: trait?.passStartHpBonus || 0,
      passStartShardsDelta: trait?.passStartShardsDelta || 0,
      relics: startRelics,
      equipment: [],
      armorReduction: 0,
      combatRollBonus: 0,
      bonusApPerTurn: 0,
      tollPayDiscount: 0,
      tollEarnBonus: 0,
      upgradeDiscount: 0,
      takeoverDiscount: 0,
      passStartBonus: 0,
      usedStriderThisTurn: false,
      tollWardActive: false,
      angelWardActive: false,
      hexDebuffNextEnemy: 0,
      inDungeon: false,
      dungeonTurns: 0,
      alive: true,
      eliminatedRound: null,
      eliminatedOrder: null,
      eliminatedReason: '',
    };

    recomputePlayerRelicStats(player);
    return player;
  });

  gameState.tiles = BOARD_TILES.map((tile) => ({
    id: tile.id,
    ownerId: null,
    level: 0, // 0=base, 1..4=Shrines, 5=Citadel
    monsterDefeated: false,
  }));

  gameState.turnIndex = 0;
  gameState.round = 1;
  gameState.phase = 'PRE_ROLL';
  gameState.selectedTileId = 0;
  gameState.isAnimating = false;
  gameState.stepPreview = null;
  gameState.apPreview = null;
  gameState.combat = null;
  gameState.activeEvent = null;
  gameState.claimPromptTileId = null;
  gameState.marketOpen = false;
  gameState.marketStock = null;
  gameState.bagOpen = false;
  gameState.specialTile = null;
  gameState.takeoverPrompt = null;
  gameState.lunarCycle = enableLunarEvents
    ? {
        activeEventId: null,
        nextEventId: pickNextLunarEventId(null),
        roundsUntilEvent: rollNextLunarInterval(),
        queuedDuels: [],
      }
    : {
        activeEventId: null,
        nextEventId: null,
        roundsUntilEvent: 0,
        queuedDuels: [],
      };
  gameState.winnerId = null;
  gameState.winReason = null;
  gameState.logs = [];

  addLog(`The Dark Ritual begins with ${gameState.players.length} contenders!`, 'system');
  const firstPlayer = getActivePlayer();
  if (firstPlayer) {
    addLog(`Round 1 — ${firstPlayer.name}'s turn. Roll Step & AP dice.`, 'turn');
  }
}

export function getActivePlayer() {
  return gameState.players[gameState.turnIndex] || null;
}

export function getLunarEventById(eventId) {
  if (!eventId) return null;
  return LUNAR_CYCLES.find((e) => e.id === eventId) || null;
}

export function getActiveLunarEvent() {
  return getLunarEventById(gameState.lunarCycle?.activeEventId);
}

export function getNextLunarEvent() {
  return getLunarEventById(gameState.lunarCycle?.nextEventId);
}

export function isLunarEventActive(eventId) {
  return Boolean(eventId && gameState.lunarCycle?.activeEventId === eventId);
}

export function rollNextLunarInterval() {
  const min = GAME_RULES.LUNAR_CYCLE_MIN_INTERVAL || 4;
  const max = GAME_RULES.LUNAR_CYCLE_MAX_INTERVAL || 6;
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function pickNextLunarEventId(excludeId = null) {
  const pool = LUNAR_CYCLES.filter((e) => e.id !== excludeId);
  const source = pool.length > 0 ? pool : LUNAR_CYCLES;
  if (source.length === 0) return null;
  return source[Math.floor(Math.random() * source.length)].id;
}

export function setLanguage(lang) {
  gameState.lang = lang === 'th' ? 'th' : 'en';
  return gameState.lang;
}

export function t(enText, thText) {
  return gameState.lang === 'th' ? thText : enText;
}

export function getTileName(tile) {
  if (!tile) return '';
  return gameState.lang === 'th' ? tile.nameTh || tile.name : tile.name;
}

export function getTileShortName(tile) {
  if (!tile) return '';
  return gameState.lang === 'th' ? tile.shortNameTh || tile.nameTh || tile.shortName : tile.shortName;
}

export function getItemName(item) {
  if (!item) return '';
  return gameState.lang === 'th' ? item.nameTh || item.name : item.name;
}

export function getMonsterName(zoneInfo) {
  if (!zoneInfo) return '';
  return gameState.lang === 'th' ? zoneInfo.monsterNameTh || zoneInfo.monsterName : zoneInfo.monsterName;
}

export function getColorGroupName(groupKey) {
  const g = COLOR_GROUPS[groupKey];
  if (!g) return groupKey || '';
  return gameState.lang === 'th' ? g.nameTh || g.name : g.name;
}

export function setSelectedTile(tileId) {
  if (tileId >= 0 && tileId < BOARD_TILES.length) {
    gameState.selectedTileId = tileId;
  }
}

export function getColorGroupStatus(groupKey, ownerId) {
  let total = 0;
  let owned = 0;
  if (!groupKey) return { total: 0, owned: 0, isComplete: false };

  for (let i = 0; i < BOARD_TILES.length; i++) {
    const tile = BOARD_TILES[i];
    if (tile.type === 'realm' && tile.group === groupKey) {
      total++;
      if (ownerId !== null && ownerId !== undefined && gameState.tiles[i]?.ownerId === ownerId) {
        owned++;
      }
    }
  }

  return {
    total,
    owned,
    isComplete: ownerId !== null && ownerId !== undefined && total > 0 && owned === total,
  };
}

export function hasCompleteColorSet(tileId, ownerId = null) {
  const tile = BOARD_TILES[tileId];
  if (!tile || tile.type !== 'realm' || !tile.group) return false;
  const resolvedOwner =
    ownerId !== null && ownerId !== undefined
      ? ownerId
      : gameState.tiles[tileId]?.ownerId ?? null;
  if (resolvedOwner === null) return false;
  return getColorGroupStatus(tile.group, resolvedOwner).isComplete;
}

export function recomputePlayerRelicStats(player) {
  if (!player) return;
  const relics = player.relics || { weapon: null, armor: null, talisman: null };
  player.relics = relics;
  player.equipment = Object.values(relics).filter(Boolean);

  // Recompute AP die cleanly from baseApDie so overwriting a Weapon never leaks old buffs
  const die = [...(player.baseApDie || GAME_RULES.INITIAL_AP_DIE)].sort((a, b) => a - b);
  if (relics.weapon === 'bone_dagger') {
    die[0] += 1;
    die.sort((a, b) => a - b);
  } else if (relics.weapon === 'cursed_broadsword') {
    die[die.length - 1] += 1;
    die.sort((a, b) => a - b);
  }
  player.apDie = die;

  player.combatRollBonus = relics.weapon === 'abyssal_greatsword' ? 1 : 0;
  player.takeoverDiscount = relics.weapon === 'usurpers_blade' ? 0.25 : 0;

  player.armorReduction =
    relics.armor === 'obsidian_plate' ? 2 : relics.armor === 'iron_buckler' ? 1 : 0;
  player.tollPayDiscount =
    relics.armor === 'ward_aegis' ? 0.25 : relics.armor === 'toll_cloak' ? 0.15 : 0;

  player.bonusApPerTurn =
    relics.talisman === 'crown_of_haste' ? 2 : relics.talisman === 'hourglass_charm' ? 1 : 0;
  player.upgradeDiscount = relics.talisman === 'builders_seal' ? 0.25 : 0;
  player.passStartBonus = relics.talisman === 'golden_chalice' ? 100 : 0;
  player.tollEarnBonus = relics.talisman === 'lords_signet' ? 0.25 : 0;
}

export function getUpgradeCostForPlayer(player, tileId) {
  const tile = BOARD_TILES[tileId];
  if (!tile || !tile.buildCost) return 0;
  const disc = player && player.upgradeDiscount ? player.upgradeDiscount : 0;
  const mult = player && player.upgradeCostMult ? player.upgradeCostMult : 1;
  let cost = Math.max(1, Math.round(tile.buildCost * mult * (1 - disc)));
  if (isLunarEventActive('dark_forge')) {
    cost = Math.max(1, Math.round(cost * (1 - GAME_RULES.DARK_FORGE_DISCOUNT)));
  }
  return cost;
}

export function getMarketPriceForPlayer(player, basePrice) {
  const mult = player && player.marketPriceMult ? player.marketPriceMult : 1;
  if (mult === 1) return basePrice;
  return Math.max(5, Math.round((basePrice * mult) / 5) * 5);
}

export function isRelicSlotLocked(player, slotKey) {
  return Boolean(player && Array.isArray(player.lockedSlots) && player.lockedSlots.includes(slotKey));
}

export function getPlayerMaxBagItems(player) {
  return (player && player.maxBagItems) || GAME_RULES.MAX_BAG_ITEMS;
}

export function getPlayerStepFaces(player) {
  return player && Array.isArray(player.stepDieFaces) && player.stepDieFaces.length > 0
    ? player.stepDieFaces
    : GAME_RULES.STEP_DIE_FACES;
}

export function getTileCurrentToll(tileId, payerPlayer = null) {
  const tile = BOARD_TILES[tileId];
  const runtime = gameState.tiles[tileId];
  if (!tile) return 0;

  let toll = 0;
  if (tile.type === 'realm') {
    const level = runtime ? runtime.level : 0;
    const baseToll = tile.tolls[level] ?? tile.tolls[0];
    toll =
      runtime && runtime.ownerId !== null && hasCompleteColorSet(tileId, runtime.ownerId)
        ? Math.round(baseToll * GAME_RULES.COLOR_SET_TOLL_MULTIPLIER)
        : baseToll;
  } else if (tile.type === 'gate') {
    if (!runtime || runtime.ownerId === null) {
      toll = tile.tolls[0];
    } else {
      let ownedCount = 0;
      for (let i = 0; i < BOARD_TILES.length; i++) {
        if (BOARD_TILES[i].type === 'gate' && gameState.tiles[i]?.ownerId === runtime.ownerId) {
          ownedCount++;
        }
      }
      const idx = Math.max(0, Math.min(tile.tolls.length - 1, ownedCount - 1));
      toll = tile.tolls[idx];
    }
  } else {
    return 0;
  }

  // Owner's Lord's Signet (+25% toll collected)
  if (runtime && runtime.ownerId !== null) {
    const owner = gameState.players[runtime.ownerId];
    if (owner && owner.tollEarnBonus > 0) {
      toll = Math.round(toll * (1 + owner.tollEarnBonus));
    }
  }

  // Blood Moon Lunar Cycle (×1.5 toll across the board)
  if (isLunarEventActive('blood_moon')) {
    toll = Math.round(toll * GAME_RULES.BLOOD_MOON_TOLL_MULTIPLIER);
  }

  // Payer's discounts & consumable wards
  if (payerPlayer) {
    if (payerPlayer.angelWardActive) return 0;
    if (payerPlayer.tollPayDiscount > 0) {
      toll = Math.round(toll * (1 - payerPlayer.tollPayDiscount));
    }
    if (payerPlayer.tollWardActive) {
      toll = Math.round(toll * 0.5);
    }
  }

  return Math.max(0, toll);
}

export function getPlayerMonopolyProgress(playerId) {
  let completedSets = 0;
  for (const groupKey of Object.keys(COLOR_GROUPS)) {
    if (getColorGroupStatus(groupKey, playerId).isComplete) {
      completedSets++;
    }
  }

  let ownedGates = 0;
  for (let i = 0; i < BOARD_TILES.length; i++) {
    if (BOARD_TILES[i].type === 'gate' && gameState.tiles[i]?.ownerId === playerId) {
      ownedGates++;
    }
  }

  return {
    completedSets,
    targetSets: GAME_RULES.WIN_COLOR_SETS,
    ownedGates,
    targetGates: GAME_RULES.WIN_GATES,
  };
}

export function getTakeoverCost(tileId, buyerPlayer = null) {
  const tile = BOARD_TILES[tileId];
  const runtime = gameState.tiles[tileId];
  if (!tile || !runtime || runtime.ownerId === null) return null;
  if (tile.type !== 'realm' && tile.type !== 'gate') return null;
  // Citadel Lv.5 is a permanent Landmark immune to Takeover
  if (tile.type === 'realm' && runtime.level >= 5) return null;

  const baseValue = (tile.price || 100) + (runtime.level || 0) * (tile.buildCost || 0);
  let cost = Math.round(baseValue * GAME_RULES.TAKEOVER_COST_MULTIPLIER);
  if (buyerPlayer && buyerPlayer.takeoverDiscount > 0) {
    cost = Math.max(1, Math.round(cost * (1 - buyerPlayer.takeoverDiscount)));
  }
  return cost;
}

export function checkMonopolyVictory(playerId) {
  if (gameState.phase === 'GAME_OVER') return false;
  const player = gameState.players[playerId];
  if (!player || !player.alive) return false;

  const progress = getPlayerMonopolyProgress(playerId);
  let reason = null;

  if (progress.completedSets >= GAME_RULES.WIN_COLOR_SETS) {
    reason = {
      type: 'color_sets',
      titleEn: '👑 TRIPLE COLOR MONOPOLY!',
      titleTh: '👑 ชนะด้วยครองครบ 3 กลุ่มสี!',
      descEn: `${player.name} conquered ${progress.completedSets} complete Color Sets and claimed the Cursed Crown!`,
      descTh: `${player.name} ครอบครองครบ ${progress.completedSets} กลุ่มสี และคว้ามงกุฎต้องสาปไปครองทันที!`,
    };
  }

  if (!reason) return false;

  gameState.phase = 'GAME_OVER';
  gameState.winnerId = player.id;
  gameState.winReason = reason;
  gameState.combat = null;
  gameState.activeEvent = null;
  gameState.claimPromptTileId = null;
  gameState.marketOpen = false;
  gameState.marketStock = null;
  gameState.bagOpen = false;
  gameState.specialTile = null;
  gameState.takeoverPrompt = null;
  if (gameState.lunarCycle) gameState.lunarCycle.queuedDuels = [];
  addLog(`👑 ${reason.descEn}`, 'system');
  playSfx('victory');
  return true;
}

export function clampHp(player, delta) {
  if (!player || !player.alive) return 0;
  const before = player.hp;
  player.hp = Math.max(0, Math.min(player.maxHp, player.hp + delta));
  return player.hp - before;
}

export function eliminatePlayer(player, reason) {
  if (!player || !player.alive) return;

  player.alive = false;
  player.hp = 0;
  player.shards = Math.max(0, player.shards);
  player.currentAp = 0;
  player.inDungeon = false;
  player.dungeonTurns = 0;
  player.hasMovedThisTurn = false;
  player.stepRoll = null;
  player.apRoll = null;
  player.eliminatedRound = gameState.round;
  player.eliminatedOrder = gameState.players.filter((p) => !p.alive).length;
  player.eliminatedReason = reason || '';

  // Release all owned tiles back to unowned (cleared monsters stay defeated)
  for (let i = 0; i < gameState.tiles.length; i++) {
    const rt = gameState.tiles[i];
    if (rt.ownerId === player.id) {
      rt.ownerId = null;
      rt.level = 0;
      rt.monsterDefeated = true;
    }
  }

  addLog(`☠️ ${player.name} fell (${reason})! Realms become unclaimed.`, 'system');
  playSfx('eliminate');

  const survivors = gameState.players.filter((p) => p.alive);
  if (survivors.length === 1) {
    gameState.phase = 'GAME_OVER';
    gameState.winnerId = survivors[0].id;
    gameState.winReason = {
      type: 'survivor',
      titleEn: '👑 VICTORY — LAST DARK LORD STANDING',
      titleTh: '👑 ชัยชนะ — ผู้เหลือรอดคนสุดท้าย',
      descEn: `${survivors[0].name} survived Round ${gameState.round} with ${survivors[0].hp} HP and ${survivors[0].shards.toLocaleString()} 🪙!`,
      descTh: `${survivors[0].name} รอดชีวิตถึงรอบที่ ${gameState.round} พร้อม ${survivors[0].hp} HP และ ${survivors[0].shards.toLocaleString()} 🪙!`,
    };
    gameState.combat = null;
    gameState.activeEvent = null;
    gameState.claimPromptTileId = null;
    gameState.marketOpen = false;
    gameState.bagOpen = false;
    gameState.specialTile = null;
    gameState.takeoverPrompt = null;
    if (gameState.lunarCycle) gameState.lunarCycle.queuedDuels = [];
    addLog(`👑 ${survivors[0].name} claims the Cursed Crown as the last survivor!`, 'system');
    playSfx('victory');
  } else if (survivors.length === 0) {
    gameState.phase = 'GAME_OVER';
    gameState.winnerId = null;
    gameState.winReason = null;
    gameState.combat = null;
    gameState.activeEvent = null;
    gameState.claimPromptTileId = null;
    gameState.marketOpen = false;
    gameState.bagOpen = false;
    gameState.specialTile = null;
    gameState.takeoverPrompt = null;
    if (gameState.lunarCycle) gameState.lunarCycle.queuedDuels = [];
    addLog(`💀 All contenders perished. The Abyss claims the Crown.`, 'system');
  }
}
