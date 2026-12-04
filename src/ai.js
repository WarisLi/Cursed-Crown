import { BOARD_TILES, GAME_RULES, MARKET_CATALOG } from './config.js';
import {
  gameState,
  getActivePlayer,
  getColorGroupStatus,
  getMarketPriceForPlayer,
  getPlayerMaxBagItems,
  isRelicSlotLocked,
} from './state.js';
import { getCombatRematchApCost, prepareCombatTieRematch } from './combat.js';
import {
  advanceTurnIfActiveEliminated,
  buyCurrentTileAfterCombat,
  buyMarketConsumable,
  buyMarketEquipment,
  canMarch,
  canMend,
  canUpgradeCurrentTile,
  canUseItem,
  claimClearedTile,
  closeCombatModal,
  closeMarketModal,
  closeSpecialTileModal,
  dismissActiveEvent,
  dismissClaimPrompt,
  dismissTakeoverPrompt,
  endTurn,
  getUpgradeTargetTileId,
  performAltarBloodSacrifice,
  performAltarSoulOffering,
  performMarchAnimated,
  performMend,
  performTakeover,
  performUpgrade,
  rollAbyssalPitAnimated,
  rollCombatSideAnimated,
  rollTurnDiceAnimated,
  useConsumableItem,
} from './engine.js';

const AI_STEP_DELAY_1X_MS = 1100;
const AI_STEP_DELAY_2X_MS = 420;
let aiSpeedMultiplier = 1;
let aiTimerId = null;

export function getAISpeedMultiplier() {
  return aiSpeedMultiplier;
}

export function toggleAISpeedMultiplier() {
  aiSpeedMultiplier = aiSpeedMultiplier === 1 ? 2 : 1;
  return aiSpeedMultiplier;
}

export function clearAITimer() {
  if (aiTimerId !== null) {
    clearTimeout(aiTimerId);
    aiTimerId = null;
  }
}

function needsCombatAction() {
  const combat = gameState.combat;
  if (!combat || combat.playerRolling || combat.enemyRolling) return false;

  const attacker = gameState.players[combat.attackerId];
  const defender = combat.defenderId !== null ? gameState.players[combat.defenderId] : null;

  if (combat.status === 'READY') {
    if (combat.type === 'monster') {
      if (attacker && attacker.isAI && combat.playerRoll === null) return true;
      if (combat.playerRoll !== null && combat.enemyRoll === null) return true;
      return false;
    }
    if (combat.type === 'duel') {
      if (attacker && attacker.isAI && combat.playerRoll === null) return true;
      if (defender && defender.isAI && combat.enemyRoll === null) return true;
      return false;
    }
  }

  return Boolean(attacker && attacker.isAI);
}

export function scheduleAITurnIfNeeded(onStepDone, isModalBlockedFn = () => false) {
  clearAITimer();

  if (isModalBlockedFn()) return;
  if (gameState.isAnimating) return;
  if (gameState.phase === 'SETUP' || gameState.phase === 'GAME_OVER') return;

  const active = getActivePlayer();
  const combatPending = needsCombatAction();
  const activeDeadNeedsAdvance = Boolean(
    !gameState.combat &&
      active &&
      !active.alive &&
      (!gameState.activeEvent || active.isAI)
  );
  const activeTurnAI = Boolean(!gameState.combat && active && active.alive && active.isAI);

  if (!combatPending && !activeTurnAI && !activeDeadNeedsAdvance) return;

  const stepDelay = aiSpeedMultiplier === 2 ? AI_STEP_DELAY_2X_MS : AI_STEP_DELAY_1X_MS;
  aiTimerId = setTimeout(() => {
    aiTimerId = null;
    if (isModalBlockedFn() || gameState.isAnimating) return;
    if (gameState.phase === 'SETUP' || gameState.phase === 'GAME_OVER') return;

    executeSingleAIStep(onStepDone);
  }, stepDelay);
}

function executeSingleAIStep(onRefresh) {
  const refresh = typeof onRefresh === 'function' ? onRefresh : () => {};

  if (gameState.combat) {
    const combat = gameState.combat;
    const attacker = gameState.players[combat.attackerId];
    const defender = combat.defenderId !== null ? gameState.players[combat.defenderId] : null;
    const tile = BOARD_TILES[combat.tileId];

    if (combat.status === 'READY') {
      if (combat.type === 'monster') {
        if (attacker && attacker.isAI && combat.playerRoll === null) {
          const shouldFight = attacker.hp >= 6;
          if (shouldFight) {
            rollCombatSideAnimated('attacker', refresh, refresh);
          } else {
            closeCombatModal();
            refresh();
          }
          return;
        }
        if (combat.playerRoll !== null && combat.enemyRoll === null) {
          rollCombatSideAnimated('defender', refresh, refresh);
          return;
        }
      } else if (combat.type === 'duel') {
        if (attacker && attacker.isAI && combat.playerRoll === null) {
          rollCombatSideAnimated('attacker', refresh, refresh);
          return;
        }
        if (defender && defender.isAI && combat.enemyRoll === null) {
          rollCombatSideAnimated('defender', refresh, refresh);
          return;
        }
      }
      return;
    }

    if (!attacker || !attacker.isAI) return;

    if (combat.status === 'TIE') {
      const rematchCost = getCombatRematchApCost(combat);
      if (attacker.hp >= 6 && (attacker.currentAp || 0) >= rematchCost && prepareCombatTieRematch()) {
        // Rematch prepared (-rematchCost AP)
      } else {
        closeCombatModal();
      }
      refresh();
      return;
    }

    closeCombatModal();
    refresh();
    return;
  }

  const player = getActivePlayer();
  if (!player) return;

  if (!player.alive) {
    if (gameState.activeEvent && player.isAI) {
      dismissActiveEvent();
      refresh();
      return;
    }
    if (advanceTurnIfActiveEliminated()) {
      refresh();
    }
    return;
  }

  if (!player.isAI) return;

  if (gameState.takeoverPrompt) {
    const tp = gameState.takeoverPrompt;
    const tile = BOARD_TILES[tp.tileId];
    const groupKey = tile && tile.group ? tile.group : null;
    const mySet = groupKey ? getColorGroupStatus(groupKey, player.id) : null;
    const enemySet = groupKey ? getColorGroupStatus(groupKey, tp.ownerId) : null;
    const completesMySet = Boolean(mySet && mySet.owned + 1 >= mySet.total);
    const breaksEnemySet = Boolean(enemySet && enemySet.isComplete);
    const isGate = Boolean(tile && tile.type === 'gate');

    const shouldTakeover =
      player.shards >= tp.buyoutCost + 80 &&
      (completesMySet || breaksEnemySet || isGate || player.shards >= tp.buyoutCost + 260);

    if (shouldTakeover) {
      performTakeover();
    } else {
      dismissTakeoverPrompt();
    }
    refresh();
    return;
  }

  if (gameState.activeEvent) {
    dismissActiveEvent();
    refresh();
    return;
  }

  if (gameState.claimPromptTileId !== null) {
    const tile = BOARD_TILES[gameState.claimPromptTileId];
    if (tile && player.shards >= tile.price) {
      claimClearedTile();
    } else {
      dismissClaimPrompt();
    }
    refresh();
    return;
  }

  if (gameState.specialTile) {
    const sp = gameState.specialTile;
    if (sp.type === 'altar') {
      if (player.hp <= 12 && player.shards >= GAME_RULES.ALTAR_SOUL_SHARD_COST && player.hp < player.maxHp) {
        performAltarSoulOffering();
      } else if (player.hp >= 15 && player.shards < 400 && player.hp > GAME_RULES.ALTAR_BLOOD_HP_COST) {
        performAltarBloodSacrifice();
      } else {
        closeSpecialTileModal();
      }
      refresh();
      return;
    }

    if (sp.type === 'pit') {
      if (sp.roll === null && !sp.rolling) {
        const winFaces = player.apDie.filter((v) => v >= GAME_RULES.PIT_MIN_ROLL).length;
        const winProb = winFaces / player.apDie.length;
        const shouldBet =
          player.shards >= GAME_RULES.PIT_LOSE_SHARDS &&
          ((player.shards >= 300 && winProb >= 0.45) || player.shards >= 500);
        if (shouldBet) {
          rollAbyssalPitAnimated(refresh, refresh);
        } else {
          closeSpecialTileModal();
          refresh();
        }
        return;
      }
      closeSpecialTileModal();
      refresh();
      return;
    }
  }

  if (gameState.marketOpen) {
    const stockEquip = gameState.marketStock
      ? MARKET_CATALOG.equipment.filter((e) => gameState.marketStock.equipmentIds.includes(e.id))
      : MARKET_CATALOG.equipment;
    const stockCons = gameState.marketStock
      ? MARKET_CATALOG.consumables.filter((c) => gameState.marketStock.consumableIds.includes(c.id))
      : MARKET_CATALOG.consumables;

    const equipChoice = stockEquip.find((eq) => {
      if (isRelicSlotLocked(player, eq.slot)) return false;
      const currentId = player.relics ? player.relics[eq.slot] : null;
      const currentMeta = currentId ? MARKET_CATALOG.equipment.find((e) => e.id === currentId) : null;
      const isUpgrade = !currentMeta || eq.tier > currentMeta.tier;
      const price = getMarketPriceForPlayer(player, eq.price);
      return isUpgrade && player.shards >= price + 160;
    });
    if (equipChoice && buyMarketEquipment(equipChoice.id)) {
      refresh();
      return;
    }

    if (player.items.length < getPlayerMaxBagItems(player)) {
      const itemChoice = stockCons.find((c) => player.shards >= getMarketPriceForPlayer(player, c.price) + 200);
      if (itemChoice && buyMarketConsumable(itemChoice.id)) {
        refresh();
        return;
      }
    }

    closeMarketModal();
    refresh();
    return;
  }

  if (gameState.phase === 'PRE_ROLL') {
    rollTurnDiceAnimated(refresh, refresh);
    return;
  }

  if (gameState.phase === 'ACTION') {
    if (canUseItem(player)) {
      if (player.hp <= 14) {
        const vialIdx = player.items.indexOf('blood_vial');
        if (vialIdx !== -1 && useConsumableItem(vialIdx)) {
          refresh();
          return;
        }
      }
      if (!player.hasMovedThisTurn && player.hexDebuffNextEnemy === 0) {
        const hexIdx = player.items.indexOf('hex_scroll');
        if (hexIdx !== -1 && useConsumableItem(hexIdx)) {
          refresh();
          return;
        }
      }
    }

    if (!player.hasMovedThisTurn) {
      if (player.hp <= 10 && canMend(player)) {
        performMend();
        refresh();
        return;
      }
      if (canMarch(player)) {
        performMarchAnimated(refresh, refresh);
        return;
      }
      endTurn();
      refresh();
      return;
    }

    const upgId = getUpgradeTargetTileId(player);
    const upgTile = upgId !== null ? BOARD_TILES[upgId] : null;
    if (upgId !== null && upgTile && player.shards >= upgTile.buildCost + 100) {
      performUpgrade(upgId);
      refresh();
      return;
    }

    if (canMend(player)) {
      performMend();
      refresh();
      return;
    }

    endTurn();
    refresh();
  }
}
