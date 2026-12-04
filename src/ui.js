import {
  BOARD_TILES,
  COLOR_GROUPS,
  GAME_RULES,
  LORD_AVATARS,
  MARKET_CATALOG,
  MONSTER_ZONES,
  PLAYER_PRESETS,
  RELIC_SLOTS,
  VERSION,
  getEventArtSrc,
  getLordAvatarById,
} from './config.js';
import {
  gameState,
  getActiveLunarEvent,
  getActivePlayer,
  getColorGroupName,
  getColorGroupStatus,
  getItemName,
  getMarketPriceForPlayer,
  getMonsterName,
  getNextLunarEvent,
  getPlayerMaxBagItems,
  getPlayerMonopolyProgress,
  getPlayerStepFaces,
  getTakeoverCost,
  getTileCurrentToll,
  getTileName,
  getTileShortName,
  getUpgradeCostForPlayer,
  hasCompleteColorSet,
  initGameState,
  isLunarEventActive,
  isRelicSlotLocked,
  setLanguage,
  setSelectedTile,
  t,
} from './state.js';
import { getCombatRematchApCost, prepareCombatTieRematch } from './combat.js';
import {
  buyCurrentTileAfterCombat,
  buyMarketConsumable,
  buyMarketEquipment,
  canEndTurn,
  canMarch,
  canMend,
  canUseItem,
  canUseStriderBoots,
  claimClearedTile,
  clearAnimationTimers,
  closeBagModal,
  closeCombatModal,
  closeMarketModal,
  closeSpecialTileModal,
  dismissActiveEvent,
  dismissClaimPrompt,
  dismissTakeoverPrompt,
  endTurn,
  getUpgradeTargetTileId,
  openBagModal,
  performAltarBloodSacrifice,
  performAltarSoulOffering,
  performMarchAnimated,
  performMend,
  performStriderStep,
  performTakeover,
  performUpgrade,
  rollAbyssalPitAnimated,
  rollCombatSideAnimated,
  rollTurnDiceAnimated,
  sellTileOrUpgrade,
  useConsumableItem,
} from './engine.js';
import {
  clearAITimer,
  getAISpeedMultiplier,
  scheduleAITurnIfNeeded,
  toggleAISpeedMultiplier,
} from './ai.js';
import { isAudioMuted, playSfx, startBgm, toggleAudioMuted } from './audio.js';
import {
  BOARD_SIZE,
  getMonsterSpriteConfig,
  getOmenSpriteConfig,
  getPixelDieDataUri,
  getPlayerSpriteConfig,
  getSpecialTileSpriteConfig,
  getSpriteDataUri,
  getTileAtCanvasPos,
  renderBoard,
} from './renderer.js';

let dom = {};
let isLogExpanded = false;
let lastCombatAnimKey = '';

export function initUI() {
  dom = {
    canvas: document.getElementById('board-canvas'),
    rosterList: document.getElementById('roster-list'),
    turnActiveBadge: document.getElementById('turn-active-badge'),
    lunarCycleBanner: document.getElementById('lunar-cycle-banner'),
    monopolyAlertBanner: document.getElementById('monopoly-alert-banner'),
    btnAiSpeed: document.getElementById('btn-ai-speed'),
    btnOpenRules: document.getElementById('btn-open-rules'),
    rulesModal: document.getElementById('rules-modal'),
    rulesModalTitle: document.getElementById('rules-modal-title'),
    rulesModalSubtitle: document.getElementById('rules-modal-subtitle'),
    rulesModalBody: document.getElementById('rules-modal-body'),
    btnCloseRules: document.getElementById('btn-close-rules'),
    diceTray: document.getElementById('dice-tray'),
    stepDieWrap: document.getElementById('step-die-wrap'),
    apDieWrap: document.getElementById('ap-die-wrap'),
    stepDieValue: document.getElementById('step-die-value'),
    apDieValue: document.getElementById('ap-die-value'),
    turnPhaseValue: document.getElementById('turn-phase-value'),
    apPoolValue: document.getElementById('ap-pool-value'),
    btnRollDice: document.getElementById('btn-roll-dice'),
    btnTurnStep: document.getElementById('btn-turn-step'),
    btnUpgrade: document.getElementById('btn-upgrade'),
    btnMend: document.getElementById('btn-mend'),
    btnUseItem: document.getElementById('btn-use-item'),
    striderBar: document.getElementById('strider-bar'),
    lblStrider: document.getElementById('lbl-strider'),
    btnStriderMinus: document.getElementById('btn-strider-minus'),
    btnStriderPlus: document.getElementById('btn-strider-plus'),
    btnToggleLang: document.getElementById('btn-toggle-lang'),
    btnToggleAudio: document.getElementById('btn-toggle-audio'),
    btnTitleAudio: document.getElementById('btn-title-audio'),
    btnOpenSetup: document.getElementById('btn-open-setup'),
    inspectorContent: document.getElementById('tile-inspector-content'),
    courtOverlay: document.getElementById('court-overlay'),
    btnToggleLog: document.getElementById('btn-toggle-log'),
    logDrawerBody: document.getElementById('log-drawer-body'),
    chronicleLog: document.getElementById('chronicle-log'),
    setupModal: document.getElementById('setup-modal'),
    confirmRestartModal: document.getElementById('confirm-restart-modal'),
    confirmRestartTitle: document.getElementById('confirm-restart-title'),
    confirmRestartDesc: document.getElementById('confirm-restart-desc'),
    btnCancelRestart: document.getElementById('btn-cancel-restart'),
    btnConfirmRestart: document.getElementById('btn-confirm-restart'),
    titleScreen: document.getElementById('title-screen'),
    btnEnterSetup: document.getElementById('btn-enter-setup'),
    btnBackTitle: document.getElementById('btn-back-title'),
    setupOptionsBar: document.getElementById('setup-options-bar'),
    setupSlots: document.getElementById('setup-slots'),
    setupStageBody: document.getElementById('setup-stage-body'),
    setupError: document.getElementById('setup-error'),
    btnStartMatch: document.getElementById('btn-start-match'),
    versionLabel: document.getElementById('version-badge'),
    lblDarkLords: document.getElementById('lbl-dark-lords'),
    lblPlayersCount: document.getElementById('lbl-players-count'),
    lblTurnHeader: document.getElementById('lbl-turn-header'),
    lblStepDice: document.getElementById('lbl-step-dice'),
    lblApDice: document.getElementById('lbl-ap-dice'),
    lblPhase: document.getElementById('lbl-phase'),
    lblInspectorTitle: document.getElementById('lbl-inspector-title'),
    lblInspectorHint: document.getElementById('lbl-inspector-hint'),
    setupTitle: document.getElementById('setup-title'),
    setupSubtitle: document.getElementById('setup-subtitle'),
    langBtns: Array.from(document.querySelectorAll('.lang-btn[data-lang]')),
  };

  if (dom.versionLabel) {
    dom.versionLabel.textContent = `Cursed Crown ${VERSION}`;
  }

  const boardMapAsset = document.getElementById('board-map-asset');
  if (boardMapAsset) {
    boardMapAsset.addEventListener('load', () => {
      renderBoard(dom.canvas);
    });
  }

  let tooltipEl = document.getElementById('ui-tooltip');
  if (!tooltipEl) {
    tooltipEl = document.createElement('div');
    tooltipEl.id = 'ui-tooltip';
    tooltipEl.className = 'ui-tooltip is-hidden';
    tooltipEl.setAttribute('role', 'tooltip');
    document.body.appendChild(tooltipEl);
  }
  dom.tooltip = tooltipEl;

  buildSetupOptionsBar();
  buildSetupSlots();
  bindEvents();

  initGameState(getDemoInitConfiguration(), setupMatchOptions);
  showTitleScreen();
  startBgm();
  refreshUI();

  // Lightweight pulse redraw loop for blinking active player highlight on canvas
  setInterval(() => {
    if (
      dom.canvas &&
      gameState.phase !== 'SETUP' &&
      gameState.phase !== 'GAME_OVER' &&
      !isSetupModalOpen()
    ) {
      renderBoard(dom.canvas);
    }
  }, 110);
}

function isSetupModalOpen() {
  const titleOpen = Boolean(dom.titleScreen && !dom.titleScreen.classList.contains('is-hidden'));
  const setupOpen = Boolean(dom.setupModal && !dom.setupModal.classList.contains('is-hidden'));
  const confirmOpen = Boolean(
    dom.confirmRestartModal && !dom.confirmRestartModal.classList.contains('is-hidden')
  );
  const rulesOpen = Boolean(dom.rulesModal && !dom.rulesModal.classList.contains('is-hidden'));
  return titleOpen || setupOpen || confirmOpen || rulesOpen;
}

function renderRulesModalContent() {
  if (!dom.rulesModalBody) return;
  if (dom.rulesModalTitle) {
    dom.rulesModalTitle.textContent = t('📖 HOW TO PLAY', '📖 วิธีเล่น มงกุฎต้องสาป');
  }
  if (dom.rulesModalSubtitle) {
    dom.rulesModalSubtitle.textContent = t(
      '16-Bit Dark Fantasy Monopoly — Quick Guide',
      'สรุปกติกาเกมเศรษฐีดาร์กแฟนตาซีฉบับย่อ'
    );
  }
  if (dom.btnCloseRules) {
    dom.btnCloseRules.textContent = t('✔ Got It', '✔ เข้าใจแล้ว');
  }

  const rules = [
    {
      icon: '👑',
      title: t('Win Conditions', 'เงื่อนไขชนะเกม'),
      body: t(
        'Complete 3 Color Sets for instant Triple Color Monopoly victory, OR be the Last Dark Lord Standing.',
        'ครอบครองดินแดนครบ 3 กลุ่มสีเพื่อชนะทันที หรือเป็นผู้อยู่รอดคนสุดท้าย!'
      ),
    },
    {
      icon: '🎲',
      title: t('Asymmetric Step & AP Dice', 'ระบบเต๋าคู่ (เต๋าเดิน & เต๋า AP)'),
      body: t(
        'Purple Die = Steps (1–8). Crimson Die = Action Points (AP) & Combat power. Spend AP to Upgrade (1 AP), Mend HP (2 AP), or Use Items (1 AP).',
        'เต๋าม่วง = ระยะเดิน (1–8 ช่อง) • เต๋าแดง = แต้ม AP และพลังต่อสู้ ใช้ AP เพื่ออัปเกรด (1 AP), ฟื้นเลือด (2 AP), หรือใช้ไอเทม (1 AP)'
      ),
    },
    {
      icon: '🏰',
      title: t('Conquest, Domain Curse & Takeover', 'ยึดดินแดน, คำสาปปราสาท & ซื้อต่อพื้นที่'),
      body: t(
        'Defeat guarding monsters to claim tiles for free! Rival Shrines Lv.3–4 drain -1 HP and Citadels Lv.5 drain -2 HP when stepped on. Complete a Color Set for ×1.5 Toll & Citadel Lv.5 (immune to Takeover).',
        'ปราบมอนสเตอร์เฝ้าช่องเพื่อยึดฟรี! ตกช่องศัตรูระดับศาลเจ้าขั้น 3–4 เสีย -1 HP และปราสาทขั้น 5 เสีย -2 HP • ครองครบกลุ่มสีรับค่าผ่านทาง ×1.5 และอัปเป็นปราสาทขั้น 5 (กันโดนซื้อต่อ)'
      ),
    },
    {
      icon: '⚗️',
      title: t('Tiered Dark Market & 3 Relic Slots', 'ตลาดมืด 3 ระดับ & ช่องอุปกรณ์ 3 ช่อง'),
      body: t(
        'Markets (#12, #28, #36) stock random Tier 1–3 Relics (Weapon / Armor / Talisman — buying a new one overwrites the slot) & Consumables.',
        'ตลาดมืดทั้ง 3 โซน (#12, #28, #36) สุ่มขายอุปกรณ์ระดับ 1–3 แยก 3 ช่อง (อาวุธ/เกราะ/เครื่องราง — ซื้อใหม่ทับของเก่าทันที) และไอเทมกดใช้'
      ),
    },
    {
      icon: '🌙',
      title: t('Lunar Cycle (Every 4–6 Rounds)', 'วัฏจักรจันทรา (ทุก 4–6 รอบ)'),
      body: t(
        'Check the top Forecast banner! Events include Crimson Hunt (forced 200 🪙 duels), Abyssal Frenzy (+1 monster roll, free Lv.1 Shrine on win), Blood Moon (×1.5 tolls), Dark Forge (-40% upgrades), and Astral Surge (+1 free AP).',
        'ดูแถบพยากรณ์ด้านบนกระดาน! มี 5 อีเวนต์สุ่มไม่ซ้ำ: ล่าโลหิต (บังคับดวล 200 🪙), มอนคลั่ง (+1 แต้มมอน แต่ชนะอัปเกรด Lv.1 ฟรี), จันทร์สีเลือด (ค่าผ่านทาง ×1.5), เตาหลอมทมิฬ (อัปเกรดลด 40%), และกระแสดารา (+1 AP ฟรี)'
      ),
    },
  ];

  dom.rulesModalBody.innerHTML = rules
    .map(
      (r) => `
      <div class="rules-item">
        <div class="rules-item-title">${r.icon} ${escapeHtml(r.title)}</div>
        <div class="rules-item-desc">${escapeHtml(r.body)}</div>
      </div>`
    )
    .join('');
}

function openRulesModal() {
  clearAITimer();
  renderRulesModalContent();
  if (dom.rulesModal) dom.rulesModal.classList.remove('is-hidden');
}

function closeRulesModal() {
  if (dom.rulesModal) dom.rulesModal.classList.add('is-hidden');
}

function openConfirmRestartModal() {
  clearAITimer();
  if (dom.confirmRestartModal) dom.confirmRestartModal.classList.remove('is-hidden');
}

function closeConfirmRestartModal() {
  if (dom.confirmRestartModal) dom.confirmRestartModal.classList.add('is-hidden');
}

function showTitleScreen() {
  clearAITimer();
  clearAnimationTimers();
  if (dom.setupModal) dom.setupModal.classList.add('is-hidden');
  if (dom.titleScreen) dom.titleScreen.classList.remove('is-hidden');
}

function hideTitleScreen() {
  if (dom.titleScreen) dom.titleScreen.classList.add('is-hidden');
}

const setupMatchOptions = {
  enableLordTraits: true,
  enableLunarEvents: true,
};

let setupStage = 'ROSTER'; // 'ROSTER' | 'SHUFFLE' | 'DRAFT'
let setupRoster = PLAYER_PRESETS.map((preset, idx) => ({
  name: '',
  mode: preset.defaultMode,
  slotIdx: idx,
}));
let setupDraftOrder = []; // Shuffled turn order: [{ name, isAI, avatarId }]
let setupShuffleDisplay = [];
let setupShuffleAnimating = false;
let setupDraftPickIdx = -1; // Counts down from setupDraftOrder.length - 1 -> 0 -> -1
let setupDraftPreviewId = null; // Currently previewed Lord before clicking Confirm
let setupFlowTimer = null;

function clearSetupFlowTimer() {
  if (setupFlowTimer !== null) {
    clearTimeout(setupFlowTimer);
    setupFlowTimer = null;
  }
}

function getDefaultContenderName(idx) {
  return t(`Player ${idx + 1}`, `ผู้เล่น ${idx + 1}`);
}

function getDemoInitConfiguration() {
  return PLAYER_PRESETS.map((preset, idx) => {
    const av = getLordAvatarById(preset.defaultAvatarId || `lord_${idx}`);
    return {
      name: t(av.nameEn, av.nameTh),
      isAI: idx > 0,
      avatarId: av.id,
      color: av.color,
      accent: av.accent,
    };
  });
}

function buildSetupOptionsBar() {
  if (!dom.setupOptionsBar) return;
  const traitsOn = setupMatchOptions.enableLordTraits;
  const lunarOn = setupMatchOptions.enableLunarEvents;

  dom.setupOptionsBar.innerHTML = `
    <button type="button" id="btn-opt-traits" class="setup-opt-toggle ${traitsOn ? 'is-on' : 'is-off'}">
      <span class="setup-opt-label">⚔️ ${t('Lord Traits', 'เอฟเฟกต์ตัวละคร')}</span>
      <span class="setup-opt-pill">${traitsOn ? t('ON', 'เปิด') : t('OFF', 'ปิด')}</span>
    </button>
    <button type="button" id="btn-opt-lunar" class="setup-opt-toggle ${lunarOn ? 'is-on' : 'is-off'}">
      <span class="setup-opt-label">🌙 ${t('Lunar Events', 'วัฏจักรจันทรา')}</span>
      <span class="setup-opt-pill">${lunarOn ? t('ON', 'เปิด') : t('OFF', 'ปิด')}</span>
    </button>
  `;

  const btnTraits = document.getElementById('btn-opt-traits');
  const btnLunar = document.getElementById('btn-opt-lunar');
  if (btnTraits) {
    btnTraits.addEventListener('click', () => {
      playSfx('click');
      setupMatchOptions.enableLordTraits = !setupMatchOptions.enableLordTraits;
      buildSetupOptionsBar();
    });
  }
  if (btnLunar) {
    btnLunar.addEventListener('click', () => {
      playSfx('click');
      setupMatchOptions.enableLunarEvents = !setupMatchOptions.enableLunarEvents;
      buildSetupOptionsBar();
    });
  }
}

function syncRosterInputsFromDom() {
  if (!dom.setupSlots) return;
  const slotEls = Array.from(dom.setupSlots.querySelectorAll('.setup-slot'));
  if (slotEls.length !== PLAYER_PRESETS.length) return;
  slotEls.forEach((slotEl, idx) => {
    const nameEl = slotEl.querySelector('.slot-name-input');
    if (nameEl) {
      const val = nameEl.value.trim();
      const isAutoDefault =
        val === `Player ${idx + 1}` || val === `ผู้เล่น ${idx + 1}` || val === '';
      setupRoster[idx].name = isAutoDefault ? '' : nameEl.value;
    }
  });
}

function buildSetupSlots() {
  if (!dom.setupSlots) return;
  syncRosterInputsFromDom();
  dom.setupSlots.innerHTML = '';

  PLAYER_PRESETS.forEach((preset, idx) => {
    const entry = setupRoster[idx];
    const slotEl = document.createElement('div');
    slotEl.className = `setup-slot ${entry.mode === 'off' ? 'is-slot-off' : ''}`;
    slotEl.dataset.slotIndex = String(idx);

    const canDisable = idx >= 2;
    const modes = canDisable ? ['human', 'ai', 'off'] : ['human', 'ai'];
    const displayName = entry.name || getDefaultContenderName(idx);

    const modeIcon = entry.mode === 'human' ? '👤' : entry.mode === 'ai' ? '🤖' : '✖';
    slotEl.innerHTML = `
      <div class="slot-header">
        <span class="slot-label">${modeIcon} ${t('Contender', 'ผู้ท้าชิง')}</span>
      </div>
      <input
        type="text"
        class="slot-name-input"
        maxlength="18"
        value="${escapeHtml(displayName)}"
        placeholder="${escapeHtml(getDefaultContenderName(idx))}"
        aria-label="Player ${idx + 1} Name"
        ${entry.mode === 'off' ? 'disabled' : ''}
      />
      <div class="slot-mode-group" role="group" aria-label="Player ${idx + 1} Type">
        ${modes
          .map((mode) => {
            const label =
              mode === 'human'
                ? t('👤 Human', '👤 คน')
                : mode === 'ai'
                  ? t('🤖 AI Bot', '🤖 บอท')
                  : t('✖ Off', '✖ ปิด');
            return `
          <button
            type="button"
            class="mode-btn ${entry.mode === mode ? 'is-active' : ''}"
            data-mode="${mode}"
          >${label}</button>`;
          })
          .join('')}
      </div>
    `;

    const inputEl = slotEl.querySelector('.slot-name-input');
    if (inputEl) {
      inputEl.addEventListener('input', () => {
        const val = inputEl.value.trim();
        const isAutoDefault =
          val === `Player ${idx + 1}` || val === `ผู้เล่น ${idx + 1}` || val === '';
        setupRoster[idx].name = isAutoDefault ? '' : inputEl.value;
      });
    }

    slotEl.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        playSfx('click');
        setupRoster[idx].mode = btn.dataset.mode;
        buildSetupSlots();
        updateSetupFooterAndHeader();
      });
    });

    dom.setupSlots.appendChild(slotEl);
  });
}

function getActiveRosterEntries() {
  syncRosterInputsFromDom();
  const out = [];
  setupRoster.forEach((entry, idx) => {
    if (entry.mode === 'off') return;
    out.push({
      name: (entry.name || '').trim() || getDefaultContenderName(idx),
      isAI: entry.mode === 'ai',
      avatarId: null,
    });
  });
  return out;
}

function shuffleCopy(list) {
  const arr = list.map((item) => ({ ...item }));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function startTurnOrderShuffle() {
  const activeList = getActiveRosterEntries();
  if (activeList.length < 2) return;

  clearSetupFlowTimer();
  setupStage = 'SHUFFLE';
  setupShuffleAnimating = true;
  setupDraftOrder = shuffleCopy(activeList);
  setupShuffleDisplay = shuffleCopy(activeList);
  renderSetupStage();

  let ticks = 0;
  const maxTicks = 14;
  const runTick = () => {
    ticks += 1;
    if (ticks < maxTicks) {
      setupShuffleDisplay = shuffleCopy(activeList);
      playSfx('diceTick');
      renderSetupStage();
      setupFlowTimer = setTimeout(runTick, 75);
    } else {
      setupFlowTimer = null;
      setupShuffleAnimating = false;
      setupShuffleDisplay = setupDraftOrder;
      playSfx('upgrade');
      renderSetupStage();
    }
  };

  setupFlowTimer = setTimeout(runTick, 75);
}

function enterCharacterDraft() {
  clearSetupFlowTimer();
  setupStage = 'DRAFT';
  setupDraftPreviewId = null;
  setupDraftOrder.forEach((p) => {
    p.avatarId = null;
  });
  // Reverse-order draft: LAST player picks first, #1 picks last!
  setupDraftPickIdx = setupDraftOrder.length - 1;
  renderSetupStage();
  scheduleBotDraftPickIfNeeded();
}

function selectDraftPreview(avatarId) {
  if (setupStage !== 'DRAFT' || setupDraftPickIdx < 0) return false;
  const current = setupDraftOrder[setupDraftPickIdx];
  if (!current || current.isAI) return false;
  const taken = new Set(setupDraftOrder.map((p) => p.avatarId).filter(Boolean));
  if (taken.has(avatarId)) return false;

  setupDraftPreviewId = avatarId;
  playSfx('click');
  renderSetupStage();
  return true;
}

function pickAvatarForCurrentDrafter(avatarId) {
  if (setupStage !== 'DRAFT' || setupDraftPickIdx < 0) return false;
  const taken = new Set(setupDraftOrder.map((p) => p.avatarId).filter(Boolean));
  if (taken.has(avatarId)) return false;

  setupDraftOrder[setupDraftPickIdx].avatarId = avatarId;
  setupDraftPreviewId = null;
  playSfx('buy');
  setupDraftPickIdx -= 1;
  renderSetupStage();
  scheduleBotDraftPickIfNeeded();
  return true;
}

function scheduleBotDraftPickIfNeeded() {
  clearSetupFlowTimer();
  if (setupStage !== 'DRAFT' || setupDraftPickIdx < 0) return;
  const current = setupDraftOrder[setupDraftPickIdx];
  if (!current || !current.isAI) return;

  setupFlowTimer = setTimeout(() => {
    setupFlowTimer = null;
    if (setupStage !== 'DRAFT' || setupDraftPickIdx < 0) return;
    const taken = new Set(setupDraftOrder.map((p) => p.avatarId).filter(Boolean));
    const available = LORD_AVATARS.filter((a) => !taken.has(a.id));
    if (available.length === 0) return;
    const chosen = available[Math.floor(Math.random() * available.length)];
    pickAvatarForCurrentDrafter(chosen.id);
  }, 620);
}

function renderShuffleStageHtml() {
  const list = setupShuffleDisplay;
  const lastIdx = list.length - 1;
  const rowsHtml = list
    .map((p, idx) => {
      return `
        <div class="order-roll-row ${setupShuffleAnimating ? 'is-rolling' : 'is-locked'} ${idx === lastIdx && !setupShuffleAnimating ? 'is-first-pick' : ''}">
          <span class="order-rank-pill">#${idx + 1}</span>
          <span class="order-player-name">${escapeHtml(p.name)}</span>
          <span class="player-type-tag ${p.isAI ? 'is-ai' : 'is-human'}">${p.isAI ? t('AI', 'บอท') : t('HUMAN', 'คน')}</span>
        </div>`;
    })
    .join('');

  const noteHtml = setupShuffleAnimating
    ? `<div class="draft-status-banner is-rolling">🎲 ${t('Rolling random turn order...', 'กำลังสุ่มลำดับการเล่น...')}</div>`
    : `<div class="draft-status-banner is-ready">✨ ${t(
        'Order locked! For balance, the LAST player picks their Dark Lord FIRST, down to #1 picking last.',
        'สุ่มลำดับเสร็จแล้ว! เพื่อความสมดุล ผู้เล่นลำดับสุดท้ายจะได้เลือกตัวละครก่อน ไล่ไปจนถึงลำดับที่ 1 เลือกเป็นคนสุดท้าย'
      )}</div>`;

  return `${noteHtml}<div class="order-roll-list">${rowsHtml}</div>`;
}

function renderDraftStageHtml() {
  const takenMap = new Map();
  setupDraftOrder.forEach((p, idx) => {
    if (p.avatarId) takenMap.set(p.avatarId, { player: p, orderNum: idx + 1 });
  });

  const currentDrafter = setupDraftPickIdx >= 0 ? setupDraftOrder[setupDraftPickIdx] : null;
  const isHumanPicking = Boolean(currentDrafter && !currentDrafter.isAI);

  const bannerHtml = currentDrafter
    ? currentDrafter.isAI
      ? `<div class="draft-status-banner is-rolling">🤖 ${escapeHtml(
          t(
            `Turn #${setupDraftPickIdx + 1} ${currentDrafter.name} (AI) is choosing a Dark Lord...`,
            `คิวลำดับที่ ${setupDraftPickIdx + 1} • บอท ${currentDrafter.name} กำลังสุ่มเลือกตัวละคร...`
          )
        )}</div>`
      : `<div class="draft-status-banner is-human-turn">⚔️ ${escapeHtml(
          t(
            `Turn #${setupDraftPickIdx + 1} ${currentDrafter.name}'s Pick! Choose any available Dark Lord below:`,
            `คิวลำดับที่ ${setupDraftPickIdx + 1} • ตาของ ${currentDrafter.name} เลือกตัวละครที่ต้องการ:`
          )
        )}</div>`
    : `<div class="draft-status-banner is-ready">👑 ${escapeHtml(
        t(
          'All contenders have chosen! Ready to begin in Turn Order (#1 → #' + setupDraftOrder.length + ').',
          'เลือกตัวละครครบทุกคนแล้ว! พร้อมเริ่มเกมตามลำดับ #1 → #' + setupDraftOrder.length
        )
      )}</div>`;

  const orderStripHtml = `
    <div class="draft-order-strip">
      ${setupDraftOrder
        .map((p, idx) => {
          const isCurrent = idx === setupDraftPickIdx;
          const av = p.avatarId ? getLordAvatarById(p.avatarId) : null;
          const spriteCfg = av ? getPlayerSpriteConfig({ avatarId: av.id, color: av.color, accent: av.accent }) : null;
          const uri = spriteCfg ? getSpriteDataUri(spriteCfg.spriteKey, spriteCfg.colors, 2) : '';
          return `
            <div class="draft-order-chip ${isCurrent ? 'is-picking' : ''} ${av ? 'is-picked' : ''}" ${av ? `style="border-color:${av.color}"` : ''}>
              <div class="draft-chip-top">
                <span class="order-rank-pill">#${idx + 1}</span>
                <span class="draft-chip-name">${escapeHtml(p.name)}</span>
              </div>
              <div class="draft-chip-lord">
                ${
                  av
                    ? `${uri ? `<img src="${uri}" alt="" width="18" height="18" class="avatar-pick-img" />` : ''}<span style="color:${av.color}">${escapeHtml(t(av.nameEn, av.nameTh))}</span>`
                    : isCurrent
                      ? `<span class="draft-picking-tag">▶ ${t('Picking...', 'กำลังเลือก...')}</span>`
                      : `<span class="draft-wait-tag">⏳ ${t('Waiting', 'รอเลือก')}</span>`
                }
              </div>
            </div>`;
        })
        .join('')}
    </div>`;

  const lordsGridHtml = `
    <div class="draft-lords-grid">
      ${LORD_AVATARS.map((av) => {
        const cfg = getPlayerSpriteConfig({ avatarId: av.id, color: av.color, accent: av.accent });
        const uri = getSpriteDataUri(cfg.spriteKey, cfg.colors, 3);
        const takenInfo = takenMap.get(av.id);
        const isPreview = isHumanPicking && setupDraftPreviewId === av.id;
        const disabled = Boolean(takenInfo) || !isHumanPicking;

        return `
          <button
            type="button"
            class="draft-lord-card ${takenInfo ? 'is-taken' : ''} ${isPreview ? 'is-previewing' : ''} ${!disabled ? 'is-selectable' : ''}"
            data-draft-avatar="${av.id}"
            style="--lord-color:${av.color}"
            ${disabled ? 'disabled' : ''}
          >
            <div class="draft-lord-head">
              ${uri ? `<img src="${uri}" alt="" width="30" height="30" class="pixel-avatar" />` : ''}
              <span class="draft-lord-name" style="color:${av.color}">${escapeHtml(t(av.nameEn, av.nameTh))}</span>
            </div>
            ${
              takenInfo
                ? `<div class="draft-taken-badge">🔒 #${takenInfo.orderNum} ${escapeHtml(takenInfo.player.name)}</div>`
                : isPreview
                  ? `<div class="draft-preview-badge">▶ ${t('Selected', 'กำลังดู')}</div>`
                  : ''
            }
          </button>`;
      }).join('')}
    </div>`;

  let previewPanelHtml = '';
  if (isHumanPicking) {
    const previewAv = setupDraftPreviewId ? getLordAvatarById(setupDraftPreviewId) : null;
    if (!previewAv) {
      previewPanelHtml = `
        <div class="draft-preview-card is-empty">
          <span>👆 ${escapeHtml(
            setupMatchOptions.enableLordTraits
              ? t(
                  'Click any available Dark Lord above to inspect full stats, dice, relics, and traits before confirming.',
                  'คลิกเลือกตัวละครด้านบนเพื่อดูรายละเอียดค่าสถานะ เต๋า อุปกรณ์ และสกิลทั้งหมดก่อนกดยืนยัน'
                )
              : t(
                  'Click any available Dark Lord above, then confirm your selection.',
                  'คลิกเลือกตัวละครด้านบน แล้วกดยืนยันเพื่อเลือก'
                )
          )}</span>
        </div>`;
    } else if (!setupMatchOptions.enableLordTraits) {
      const cfg = getPlayerSpriteConfig({
        avatarId: previewAv.id,
        color: previewAv.color,
        accent: previewAv.accent,
      });
      const bigUri = getSpriteDataUri(cfg.spriteKey, cfg.colors, 5);
      previewPanelHtml = `
        <div class="draft-preview-card" style="border-color:${previewAv.color};--player-color:${previewAv.color}">
          <div class="draft-preview-top">
            <div class="draft-preview-identity">
              ${bigUri ? `<img src="${bigUri}" alt="" width="44" height="44" class="pixel-avatar" />` : ''}
              <div class="draft-preview-title" style="color:${previewAv.color}">${escapeHtml(t(previewAv.nameEn, previewAv.nameTh))}</div>
            </div>
            <button type="button" id="btn-confirm-draft-pick" class="pixel-btn gold draft-confirm-btn">
              ✔ ${escapeHtml(t(`Confirm ${previewAv.nameEn}`, `ยืนยันเลือก ${previewAv.nameTh}`))}
            </button>
          </div>
        </div>`;
    } else {
      const traitsOn = setupMatchOptions.enableLordTraits;
      const tr = traitsOn && previewAv.trait ? previewAv.trait : null;
      const maxHp = tr?.maxHp || GAME_RULES.MAX_HP;
      const shards = tr?.startShards ?? GAME_RULES.START_SHARDS;
      const stepFaces = tr?.stepDieFaces || GAME_RULES.STEP_DIE_FACES;
      const stepRange = `${stepFaces[0]}–${stepFaces[stepFaces.length - 1]}`;
      const baseAp = tr?.baseApDie ? [...tr.baseApDie] : [...GAME_RULES.INITIAL_AP_DIE];
      const apDie = [...baseAp].sort((a, b) => a - b);
      if (tr?.startRelics?.weapon === 'bone_dagger') {
        apDie[0] += 1;
        apDie.sort((a, b) => a - b);
      }
      const maxBag = tr?.maxBagItems || GAME_RULES.MAX_BAG_ITEMS;
      const startItems = Array.isArray(tr?.startItems) ? tr.startItems : [];
      const lockedSlots = Array.isArray(tr?.lockedSlots) ? tr.lockedSlots : [];

      const cfg = getPlayerSpriteConfig({
        avatarId: previewAv.id,
        color: previewAv.color,
        accent: previewAv.accent,
      });
      const bigUri = getSpriteDataUri(cfg.spriteKey, cfg.colors, 5);
      const apFacesHtml = apDie
        .map((val) => {
          const dieUri = getPixelDieDataUri(val, 2, 'crimson');
          return dieUri
            ? `<span class="die-face-chip is-pixel" title="${val}"><img src="${dieUri}" alt="${val}" width="20" height="20" class="roster-die-img" /></span>`
            : `<span class="die-face-chip">${val}</span>`;
        })
        .join('');

      const slotOrder = ['weapon', 'armor', 'talisman'];
      const relicHtml = slotOrder
        .map((slotKey) => {
          const sm = RELIC_SLOTS[slotKey];
          if (lockedSlots.includes(slotKey)) {
            return `<span class="relic-slot-pill is-locked">🔒 ${escapeHtml(t(sm.labelEn, sm.labelTh))}: ${t('Locked', 'ถูกล็อก')}</span>`;
          }
          const eqId = tr?.startRelics?.[slotKey] || null;
          const eq = eqId ? MARKET_CATALOG.equipment.find((e) => e.id === eqId) : null;
          return `<span class="relic-slot-pill ${eq ? 'is-filled' : ''}">${sm.icon} ${eq ? `${escapeHtml(getItemName(eq))} (${escapeHtml(t(eq.effect, eq.effectTh || eq.effect))})` : `${escapeHtml(t(sm.labelEn, sm.labelTh))}: —`}</span>`;
        })
        .join('');

      const bagItemsHtml = startItems
        .map((itemId) => {
          const meta = MARKET_CATALOG.consumables.find((c) => c.id === itemId);
          return `<span class="gear-chip is-item">🎒 ${escapeHtml(meta ? getItemName(meta) : itemId)}</span>`;
        })
        .join('');

      const bonusNotes = [];
      if (tr?.duelWinBonusShards) {
        bonusNotes.push(t(`⚔️ Duel Win Bonus: +${tr.duelWinBonusShards} 🪙`, `⚔️ ชนะดวลรับเพิ่ม +${tr.duelWinBonusShards} 🪙`));
      }
      if (tr?.passStartHpBonus) {
        bonusNotes.push(t(`🩸 Pass Start: +${tr.passStartHpBonus} HP`, `🩸 ผ่านจุดเริ่มต้น: ฟื้น +${tr.passStartHpBonus} HP`));
      }
      if (tr?.passStartShardsDelta) {
        const netPass = GAME_RULES.PASS_START_SHARDS + tr.passStartShardsDelta;
        bonusNotes.push(t(`🪙 Pass Start: +${netPass} 🪙 (normal 200)`, `🪙 ผ่านจุดเริ่มต้น: รับ +${netPass} 🪙 (ปกติ 200)`));
      }
      if (tr?.marketPriceMult && tr.marketPriceMult > 1) {
        bonusNotes.push(t(`⚗️ Dark Market: +${Math.round((tr.marketPriceMult - 1) * 100)}% price`, `⚗️ ตลาดมืด: ราคาแพงขึ้น +${Math.round((tr.marketPriceMult - 1) * 100)}%`));
      }
      if (tr?.upgradeCostMult && tr.upgradeCostMult > 1) {
        bonusNotes.push(t(`🏰 Upgrade Cost: +${Math.round((tr.upgradeCostMult - 1) * 100)}%`, `🏰 อัปเกรดพื้นที่: แพงขึ้น +${Math.round((tr.upgradeCostMult - 1) * 100)}%`));
      }

      previewPanelHtml = `
        <div class="draft-preview-card" style="border-color:${previewAv.color};--player-color:${previewAv.color}">
          <div class="draft-preview-top">
            <div class="draft-preview-identity">
              ${bigUri ? `<img src="${bigUri}" alt="" width="44" height="44" class="pixel-avatar" />` : ''}
              <div>
                <div class="draft-preview-title" style="color:${previewAv.color}">${escapeHtml(t(previewAv.nameEn, previewAv.nameTh))}</div>
                ${
                  tr
                    ? `<div class="draft-preview-traits">
                         <span class="slot-trait-buff">✦ ${escapeHtml(t(tr.buffEn, tr.buffTh))}</span>
                         <span class="slot-trait-debuff">✖ ${escapeHtml(t(tr.debuffEn, tr.debuffTh))}</span>
                       </div>`
                    : `<div class="slot-trait-muted">${t('Standard Stats (Traits Disabled)', 'ค่าสถานะมาตรฐาน (ปิดเอฟเฟกต์ตัวละคร)')}</div>`
                }
              </div>
            </div>
            <button type="button" id="btn-confirm-draft-pick" class="pixel-btn gold draft-confirm-btn">
              ✔ ${escapeHtml(t(`Confirm ${previewAv.nameEn}`, `ยืนยันเลือก ${previewAv.nameTh}`))}
            </button>
          </div>

          <div class="draft-preview-stats-grid">
            <div class="draft-stat-box">
              <span class="draft-stat-lbl">❤️ ${t('Max HP', 'พลังชีวิต')}</span>
              <div class="hp-bar-track"><div class="hp-bar-fill" style="width:100%"></div></div>
              <strong>${maxHp} / ${maxHp} HP</strong>
            </div>
            <div class="draft-stat-box">
              <span class="draft-stat-lbl">🪙 ${t('Start Coins', 'เงินเริ่มต้น')}</span>
              <strong class="stat-shards">${shards.toLocaleString()} 🪙</strong>
            </div>
            <div class="draft-stat-box">
              <span class="draft-stat-lbl">🦶 ${t('Step Dice', 'เต๋าเดิน')}</span>
              <strong>${stepRange} ${t('steps', 'ช่อง')}</strong>
            </div>
            <div class="draft-stat-box">
              <span class="draft-stat-lbl">🎒 ${t('Bag Capacity', 'ช่องกระเป๋า')}</span>
              <strong>${startItems.length} / ${maxBag} ${t('items', 'ชิ้น')}</strong>
            </div>
          </div>

          <div class="draft-preview-dice-row">
            <span class="ap-die-label">${t('AP Dice:', 'เต๋า AP:')}</span>
            <div class="ap-die-faces">${apFacesHtml}</div>
            ${bagItemsHtml}
          </div>

          <div class="draft-preview-relics">${relicHtml}</div>
          ${
            bonusNotes.length
              ? `<div class="draft-preview-notes">${bonusNotes.map((n) => `<span class="draft-note-pill">${escapeHtml(n)}</span>`).join('')}</div>`
              : ''
          }
        </div>`;
    }
  }

  return `${bannerHtml}${orderStripHtml}${lordsGridHtml}${previewPanelHtml}`;
}

function updateSetupFooterAndHeader() {
  if (!dom.btnStartMatch || !dom.btnBackTitle) return;

  if (setupStage === 'ROSTER') {
    const active = getActiveRosterEntries();
    const valid = active.length >= 2 && active.length <= 4;
    if (dom.setupTitle) dom.setupTitle.textContent = t('SELECT CONTENDERS', 'ตั้งค่าผู้เล่น');
    if (dom.setupSubtitle) {
      dom.setupSubtitle.textContent = t(
        'Step 1/3: Set Names & Human/AI, then roll random Turn Order',
        'ขั้นที่ 1/3: ตั้งชื่อและเลือกว่าเป็นคนหรือบอท แล้วกดสุ่มลำดับการเล่น'
      );
    }
    dom.btnBackTitle.textContent = t('⬅ Title', '⬅ หน้าแรก');
    dom.btnStartMatch.textContent = t('🎲 Confirm & Roll Order', '🎲 ตกลง & สุ่มลำดับ');
    dom.btnStartMatch.className = 'pixel-btn primary';
    dom.btnStartMatch.disabled = !valid;
    if (dom.setupError) {
      dom.setupError.textContent = valid
        ? ''
        : t('Select at least 2 active contenders to begin.', 'กรุณาเลือกผู้เล่นอย่างน้อย 2 คนเพื่อเริ่มเกม');
    }
  } else if (setupStage === 'SHUFFLE') {
    if (dom.setupTitle) dom.setupTitle.textContent = t('🎲 TURN ORDER ROLL', '🎲 สุ่มลำดับการเล่น');
    if (dom.setupSubtitle) {
      dom.setupSubtitle.textContent = t(
        'Step 2/3: Determining who moves 1st through last',
        'ขั้นที่ 2/3: สุ่มลำดับว่าใครจะได้เล่นเป็นลำดับที่ 1 ถึงคนสุดท้าย'
      );
    }
    dom.btnBackTitle.textContent = t('⬅ Title', '⬅ หน้าแรก');
    dom.btnStartMatch.textContent = setupShuffleAnimating
      ? t('🎲 Rolling...', '🎲 กำลังสุ่ม...')
      : t('⚔️ Start Character Draft', '⚔️ เริ่มเลือกตัวละคร');
    dom.btnStartMatch.className = 'pixel-btn gold';
    dom.btnStartMatch.disabled = setupShuffleAnimating;
    if (dom.setupError) dom.setupError.textContent = '';
  } else if (setupStage === 'DRAFT') {
    const allPicked =
      setupDraftOrder.length >= 2 && setupDraftOrder.every((p) => Boolean(p.avatarId));
    if (dom.setupTitle) dom.setupTitle.textContent = t('⚔️ DRAFT DARK LORDS', '⚔️ เลือกตัวละคร (ย้อนลำดับ)');
    if (dom.setupSubtitle) {
      dom.setupSubtitle.textContent = t(
        'Step 3/3: Last player picks first → #1 picks last (AI picks automatically)',
        'ขั้นที่ 3/3: ลำดับสุดท้ายเลือกก่อน → ไล่มาลำดับที่ 1 เลือกคนสุดท้าย (บอทสุ่มเลือกเอง)'
      );
    }
    dom.btnBackTitle.textContent = t('⬅ Title', '⬅ หน้าแรก');
    dom.btnStartMatch.textContent = t('⚔️ Begin Dark Ritual', '⚔️ เริ่มเกม');
    dom.btnStartMatch.className = 'pixel-btn primary';
    dom.btnStartMatch.disabled = !allPicked;
    if (dom.setupError) dom.setupError.textContent = '';
  }
}

function renderSetupStage() {
  const isRoster = setupStage === 'ROSTER';
  if (dom.setupOptionsBar) dom.setupOptionsBar.classList.toggle('is-hidden', !isRoster);
  if (dom.setupSlots) dom.setupSlots.classList.toggle('is-hidden', !isRoster);
  if (dom.setupStageBody) {
    dom.setupStageBody.classList.toggle('is-hidden', isRoster);
    if (setupStage === 'SHUFFLE') {
      dom.setupStageBody.innerHTML = renderShuffleStageHtml();
    } else if (setupStage === 'DRAFT') {
      dom.setupStageBody.innerHTML = renderDraftStageHtml();
      dom.setupStageBody.querySelectorAll('[data-draft-avatar]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.disabled) return;
          selectDraftPreview(btn.dataset.draftAvatar);
        });
      });
      const confirmPickBtn = document.getElementById('btn-confirm-draft-pick');
      if (confirmPickBtn) {
        confirmPickBtn.addEventListener('click', () => {
          if (setupDraftPreviewId) {
            pickAvatarForCurrentDrafter(setupDraftPreviewId);
          }
        });
      }
    } else {
      dom.setupStageBody.innerHTML = '';
    }
  }
  updateSetupFooterAndHeader();
}

function getFinalDraftConfiguration() {
  return setupDraftOrder.map((p, idx) => {
    const av = getLordAvatarById(p.avatarId || `lord_${idx}`);
    return {
      name: p.name,
      isAI: p.isAI,
      avatarId: av.id,
      color: av.color,
      accent: av.accent,
    };
  });
}

function validateSetupSelection() {
  updateSetupFooterAndHeader();
  if (setupStage === 'ROSTER') {
    const active = getActiveRosterEntries();
    return active.length >= 2 && active.length <= 4;
  }
  if (setupStage === 'SHUFFLE') {
    return !setupShuffleAnimating && setupDraftOrder.length >= 2;
  }
  return setupDraftOrder.length >= 2 && setupDraftOrder.every((p) => Boolean(p.avatarId));
}

function openSetupModal() {
  clearAITimer();
  clearAnimationTimers();
  clearSetupFlowTimer();
  setupStage = 'ROSTER';
  buildSetupOptionsBar();
  buildSetupSlots();
  renderSetupStage();
  dom.setupModal.classList.remove('is-hidden');
}

function closeSetupModal() {
  clearSetupFlowTimer();
  dom.setupModal.classList.add('is-hidden');
}

function isHumanControllingActiveTurn() {
  const active = getActivePlayer();
  return Boolean(
    active &&
      active.alive &&
      !active.isAI &&
      !gameState.isAnimating &&
      gameState.phase !== 'GAME_OVER'
  );
}

function applyLanguageChange(nextLang) {
  const lang = setLanguage(nextLang);
  dom.langBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.lang === lang));
  buildSetupOptionsBar();
  if (setupStage === 'ROSTER') {
    buildSetupSlots();
  }
  renderSetupStage();
  refreshUI();
}

function bindEvents() {
  dom.langBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      playSfx('click');
      applyLanguageChange(btn.dataset.lang);
    });
  });

  if (dom.btnToggleLang) {
    dom.btnToggleLang.addEventListener('click', () => {
      playSfx('click');
      applyLanguageChange(gameState.lang === 'en' ? 'th' : 'en');
    });
  }

  if (dom.btnAiSpeed) {
    dom.btnAiSpeed.addEventListener('click', () => {
      playSfx('click');
      toggleAISpeedMultiplier();
      refreshUI();
    });
  }

  if (dom.btnOpenRules) {
    dom.btnOpenRules.addEventListener('click', () => {
      playSfx('click');
      openRulesModal();
    });
  }

  if (dom.btnCloseRules) {
    dom.btnCloseRules.addEventListener('click', () => {
      playSfx('click');
      closeRulesModal();
      refreshUI();
    });
  }

  [dom.btnToggleAudio, dom.btnTitleAudio].forEach((btn) => {
    if (!btn) return;
    btn.addEventListener('click', () => {
      toggleAudioMuted();
      updateAudioButtonLabel();
    });
  });

  dom.canvas.addEventListener('click', (evt) => {
    const rect = dom.canvas.getBoundingClientRect();
    const scaleX = BOARD_SIZE / rect.width;
    const scaleY = BOARD_SIZE / rect.height;
    const x = (evt.clientX - rect.left) * scaleX;
    const y = (evt.clientY - rect.top) * scaleY;

    const tileId = getTileAtCanvasPos(x, y);
    if (tileId !== null) {
      playSfx('click');
      setSelectedTile(tileId);
      refreshUI();
    }
  });

  if (dom.diceTray) {
    dom.diceTray.addEventListener('click', () => {
      if (!isHumanControllingActiveTurn() || gameState.phase !== 'PRE_ROLL') return;
      if (dom.btnTurnStep.disabled) return;
      startBgm();
      rollTurnDiceAnimated(refreshUI, refreshUI);
    });
  }

  dom.btnTurnStep.addEventListener('click', () => {
    if (!isHumanControllingActiveTurn()) return;
    const active = getActivePlayer();
    if (!active) return;

    if (gameState.phase === 'PRE_ROLL') {
      startBgm();
      rollTurnDiceAnimated(refreshUI, refreshUI);
    } else if (!active.hasMovedThisTurn) {
      performMarchAnimated(refreshUI, refreshUI);
    } else if (endTurn()) {
      playSfx('click');
      refreshUI();
    }
  });

  dom.btnUpgrade.addEventListener('click', () => {
    if (!isHumanControllingActiveTurn()) return;
    if (performUpgrade()) refreshUI();
  });

  dom.btnMend.addEventListener('click', () => {
    if (!isHumanControllingActiveTurn()) return;
    if (performMend()) refreshUI();
  });

  dom.btnUseItem.addEventListener('click', () => {
    if (!isHumanControllingActiveTurn()) return;
    if (openBagModal()) {
      playSfx('click');
      refreshUI();
    }
  });

  if (dom.btnStriderMinus) {
    dom.btnStriderMinus.addEventListener('click', () => {
      if (!isHumanControllingActiveTurn()) return;
      if (performStriderStep(-1)) refreshUI();
    });
  }
  if (dom.btnStriderPlus) {
    dom.btnStriderPlus.addEventListener('click', () => {
      if (!isHumanControllingActiveTurn()) return;
      if (performStriderStep(1)) refreshUI();
    });
  }

  dom.btnOpenSetup.addEventListener('click', () => {
    playSfx('click');
    if (gameState.phase === 'GAME_OVER' || gameState.phase === 'SETUP') {
      openSetupModal();
    } else {
      openConfirmRestartModal();
    }
  });

  if (dom.btnCancelRestart) {
    dom.btnCancelRestart.addEventListener('click', () => {
      playSfx('click');
      closeConfirmRestartModal();
      refreshUI();
    });
  }

  if (dom.btnConfirmRestart) {
    dom.btnConfirmRestart.addEventListener('click', () => {
      playSfx('click');
      closeConfirmRestartModal();
      openSetupModal();
    });
  }

  if (dom.tooltip) {
    let activeTipTarget = null;

    const positionTooltip = (evt) => {
      if (!dom.tooltip || dom.tooltip.classList.contains('is-hidden')) return;
      const pad = 12;
      const rect = dom.tooltip.getBoundingClientRect();
      let left = evt.clientX + 14;
      let top = evt.clientY - rect.height - 10;
      if (left + rect.width + pad > window.innerWidth) {
        left = Math.max(pad, window.innerWidth - rect.width - pad);
      }
      if (top < pad) {
        top = Math.min(window.innerHeight - rect.height - pad, evt.clientY + 16);
      }
      dom.tooltip.style.left = `${Math.round(left)}px`;
      dom.tooltip.style.top = `${Math.round(top)}px`;
    };

    const findTruncatedTarget = (node) => {
      let el = node instanceof Element ? node : null;
      for (let depth = 0; depth < 3 && el && el !== document.body; depth++, el = el.parentElement) {
        if (el.scrollWidth > el.clientWidth + 1) {
          const style = window.getComputedStyle(el);
          if (style.textOverflow === 'ellipsis' && style.overflow !== 'visible') {
            const text = (el.textContent || '').trim();
            if (text) return el;
          }
        }
      }
      return null;
    };

    document.body.addEventListener('mouseover', (evt) => {
      if (!dom.tooltip) return;
      const richTarget = evt.target instanceof Element ? evt.target.closest('[data-tip-title]') : null;
      if (richTarget) {
        activeTipTarget = richTarget;
        const tipTitle = richTarget.dataset.tipTitle || '';
        const tipBody = richTarget.dataset.tipBody || '';
        const tipMeta = richTarget.dataset.tipMeta || '';
        dom.tooltip.innerHTML = `
          <div class="ui-tooltip-title">${escapeHtml(tipTitle)}${tipMeta ? ` <span class="ui-tooltip-meta">${escapeHtml(tipMeta)}</span>` : ''}</div>
          ${tipBody ? `<div class="ui-tooltip-body">${escapeHtml(tipBody)}</div>` : ''}
        `;
        dom.tooltip.classList.remove('is-hidden');
        positionTooltip(evt);
        return;
      }

      const truncTarget = findTruncatedTarget(evt.target);
      if (truncTarget) {
        activeTipTarget = truncTarget;
        const fullText = (truncTarget.textContent || '').trim();
        dom.tooltip.innerHTML = `<div class="ui-tooltip-body">${escapeHtml(fullText)}</div>`;
        dom.tooltip.classList.remove('is-hidden');
        positionTooltip(evt);
      }
    });

    document.body.addEventListener('mousemove', positionTooltip);

    document.body.addEventListener('mouseout', (evt) => {
      if (!activeTipTarget || !dom.tooltip) return;
      const nextEl = evt.relatedTarget instanceof Element ? evt.relatedTarget : null;
      if (nextEl && activeTipTarget.contains(nextEl)) return;
      activeTipTarget = null;
      dom.tooltip.classList.add('is-hidden');
    });
  }

  dom.btnToggleLog.addEventListener('click', () => {
    playSfx('click');
    isLogExpanded = !isLogExpanded;
    dom.logDrawerBody.classList.toggle('is-hidden', !isLogExpanded);
    dom.btnToggleLog.setAttribute('aria-expanded', String(isLogExpanded));
    updateLogToggleLabel();
  });

  dom.btnEnterSetup.addEventListener('click', () => {
    playSfx('click');
    startBgm();
    hideTitleScreen();
    openSetupModal();
  });

  dom.btnBackTitle.addEventListener('click', () => {
    playSfx('click');
    clearSetupFlowTimer();
    setupStage = 'ROSTER';
    setupShuffleAnimating = false;
    closeSetupModal();
    showTitleScreen();
  });

  dom.btnStartMatch.addEventListener('click', () => {
    if (!validateSetupSelection()) return;

    if (setupStage === 'ROSTER') {
      playSfx('click');
      startTurnOrderShuffle();
      return;
    }

    if (setupStage === 'SHUFFLE') {
      if (setupShuffleAnimating) return;
      playSfx('click');
      enterCharacterDraft();
      return;
    }

    if (setupStage === 'DRAFT') {
      playSfx('upgrade');
      startBgm();
      clearAITimer();
      clearAnimationTimers();
      clearSetupFlowTimer();
      const finalPlayers = getFinalDraftConfiguration();
      initGameState(finalPlayers, setupMatchOptions);
      hideTitleScreen();
      closeSetupModal();
      refreshUI();
    }
  });
}

function updateAudioButtonLabel() {
  const muted = isAudioMuted();
  const label = muted ? t('🔇 Mute', '🔇 ปิดเสียง') : t('🎵 Audio', '🎵 เสียง');
  [dom.btnToggleAudio, dom.btnTitleAudio].forEach((btn) => {
    if (!btn) return;
    btn.textContent = label;
    btn.classList.toggle('is-muted', muted);
  });
}

function applyStaticTranslations() {
  updateAudioButtonLabel();
  if (dom.btnToggleLang) {
    dom.btnToggleLang.textContent = gameState.lang === 'th' ? '🇹🇭 ไทย' : '🇬🇧 EN';
  }
  if (dom.btnAiSpeed) {
    const spd = getAISpeedMultiplier();
    dom.btnAiSpeed.textContent = spd === 2 ? '⏩ 2×' : '⏩ 1×';
    dom.btnAiSpeed.classList.toggle('gold', spd === 2);
    dom.btnAiSpeed.classList.toggle('secondary', spd !== 2);
    dom.btnAiSpeed.title = t('Toggle AI Turn Speed (1× / 2×)', 'สลับความเร็วบอท (1× / 2×)');
  }
  if (dom.btnOpenRules) {
    dom.btnOpenRules.title = t('How to Play / Rules', 'วิธีเล่น / สรุปกติกา');
  }
  if (dom.rulesModal && !dom.rulesModal.classList.contains('is-hidden')) {
    renderRulesModalContent();
  }
  if (dom.lblDarkLords) dom.lblDarkLords.textContent = t('Dark Lords', 'ผู้เล่น');
  if (dom.lblPlayersCount) dom.lblPlayersCount.textContent = t('2–4 Players', '2–4 คน');
  if (dom.lblTurnHeader) dom.lblTurnHeader.textContent = t('Turn & Asymmetric Dice', 'เทิร์น & เต๋าคู่');
  if (dom.lblStepDice) dom.lblStepDice.textContent = t('Step Dice (1–8)', 'เต๋าเดิน (1–8)');
  if (dom.lblApDice) dom.lblApDice.textContent = t('AP Dice', 'เต๋า AP');
  if (dom.lblPhase) dom.lblPhase.textContent = t('Phase', 'ช่วง');
  if (dom.lblInspectorTitle) dom.lblInspectorTitle.textContent = t('Tile Inspector', 'ข้อมูลช่อง');
  if (dom.lblInspectorHint) dom.lblInspectorHint.textContent = t('Click Any Tile', 'คลิกดูได้ทุกช่อง');

  if (dom.btnOpenSetup) dom.btnOpenSetup.textContent = t('🔄 New Game', '🔄 เริ่มใหม่');
  if (dom.confirmRestartTitle) {
    dom.confirmRestartTitle.textContent = t('🔄 START NEW MATCH?', '🔄 เริ่มเกมใหม่หรือไม่?');
  }
  if (dom.confirmRestartDesc) {
    dom.confirmRestartDesc.textContent = t(
      'Your current match progress will be lost. Return to match setup?',
      'ความคืบหน้าของเกมปัจจุบันจะหายไปทั้งหมด ต้องการกลับไปตั้งค่าเพื่อเริ่มเกมใหม่หรือไม่?'
    );
  }
  if (dom.btnCancelRestart) dom.btnCancelRestart.textContent = t('✖️ Cancel', '✖️ ยกเลิก');
  if (dom.btnConfirmRestart) {
    dom.btnConfirmRestart.textContent = t('🔄 Yes, New Game', '🔄 ใช่, เริ่มใหม่');
  }
  if (dom.btnRollDice) dom.btnRollDice.textContent = t('🎲 Roll Dice', '🎲 ทอยเต๋า');
  if (dom.btnMend) dom.btnMend.textContent = t('🩸 Mend (2 AP→+1 HP)', '🩸 ฟื้นเลือด (2 AP→+1 HP)');

  if (dom.btnEnterSetup) dom.btnEnterSetup.textContent = t('⚔️ Play Game', '⚔️ เล่นเกม');
  updateSetupFooterAndHeader();
}

function updateLogToggleLabel() {
  const arrow = isLogExpanded ? '▴' : '▾';
  dom.btnToggleLog.textContent = t(
    `📜 Chronicle Log (${gameState.logs.length}) ${arrow}`,
    `📜 บันทึกเหตุการณ์ (${gameState.logs.length}) ${arrow}`
  );
}

function renderRoster() {
  const active = getActivePlayer();
  dom.rosterList.innerHTML = '';

  gameState.players.forEach((player) => {
    const isActive = active && active.id === player.id && gameState.phase !== 'GAME_OVER';
    const hpPct = Math.max(0, Math.min(100, Math.round((player.hp / player.maxHp) * 100)));
    const tile = BOARD_TILES[player.position];

    const card = document.createElement('div');
    card.className = `player-card ${isActive ? 'is-active' : ''} ${!player.alive ? 'is-dead' : ''}`;
    card.style.setProperty('--player-color', player.color);

    const facesHtml = player.apDie
      .map((val) => {
        const dieUri = getPixelDieDataUri(val, 2, 'crimson');
        return dieUri
          ? `<span class="die-face-chip is-pixel" title="${val}"><img src="${dieUri}" alt="${val}" width="20" height="20" class="roster-die-img" /></span>`
          : `<span class="die-face-chip">${val}</span>`;
      })
      .join('');

    let statusPill = '';
    if (!player.alive) {
      statusPill = `<span class="player-status-pill">${t('DEAD', 'ตาย')}</span>`;
    } else if (player.inDungeon) {
      statusPill = `<span class="player-status-pill">${t('JAIL', 'คุก')}</span>`;
    } else if (isActive) {
      statusPill = `<span class="player-turn-pill">▶ ${t('TURN', 'ตานี้')}</span>`;
    }

    const slotOrder = ['weapon', 'armor', 'talisman'];
    const relicSlotsHtml = `
      <div class="relic-slots-row">
        ${slotOrder
        .map((slotKey) => {
          const slotMeta = RELIC_SLOTS[slotKey];
          const locked = isRelicSlotLocked(player, slotKey);
          if (locked) {
            const tipTitle = `🔒 ${t(slotMeta.labelEn, slotMeta.labelTh)} (${t('Locked', 'ถูกล็อก')})`;
            const tipBody = t(
              'This relic slot is permanently sealed by this Lord\'s trait.',
              'ช่องอุปกรณ์นี้ถูกล็อกตามข้อเสียเฉพาะตัวของตัวละครนี้'
            );
            return `<span class="relic-slot-pill is-locked" data-tip-title="${escapeHtml(tipTitle)}" data-tip-body="${escapeHtml(tipBody)}">🔒 ${t('Locked', 'ล็อก')}</span>`;
          }
          const eqId = player.relics ? player.relics[slotKey] : null;
          const eq = eqId ? MARKET_CATALOG.equipment.find((e) => e.id === eqId) : null;
          const eqDisplayName = eq ? getItemName(eq) : '—';
          const tipTitle = eq
            ? `${slotMeta.icon} ${eqDisplayName}`
            : `${slotMeta.icon} ${t(slotMeta.labelEn, slotMeta.labelTh)}`;
          const tipMeta = eq
            ? `${t(`T${eq.tier || 1}`, `ระดับ ${eq.tier || 1}`)} • ${t(slotMeta.labelEn, slotMeta.labelTh)}`
            : t('Empty', 'ว่าง');
          const tipBody = eq
            ? t(eq.effect, eq.effectTh || eq.effect)
            : t('No relic equipped in this slot.', 'ยังไม่ได้สวมใส่ไอเทมในช่องนี้');
          return `<span class="relic-slot-pill ${eq ? 'is-filled' : ''}" data-tip-title="${escapeHtml(tipTitle)}" data-tip-meta="${escapeHtml(tipMeta)}" data-tip-body="${escapeHtml(tipBody)}">${slotMeta.icon} ${escapeHtml(eqDisplayName)}</span>`;
        })
        .join('')}
      </div>`;

    const itemChips = player.items
      .map((itemId) => {
        const it = MARKET_CATALOG.consumables.find((c) => c.id === itemId);
        const itName = it ? getItemName(it) : itemId;
        const tipTitle = `🎒 ${itName}`;
        const tipMeta = it ? `T${it.tier || 1} • ${it.apCost} AP` : '';
        const tipBody = it ? t(it.effect, it.effectTh || it.effect) : '';
        return `<span class="gear-chip is-item" data-tip-title="${escapeHtml(tipTitle)}" data-tip-meta="${escapeHtml(tipMeta)}" data-tip-body="${escapeHtml(tipBody)}">🎒 ${escapeHtml(itName)}</span>`;
      })
      .join('');
    const hexChip =
      player.hexDebuffNextEnemy > 0
        ? `<span class="gear-chip is-hex" data-tip-title="${escapeHtml(t('📜 Hex Scroll', '📜 ม้วนคำสาป'))}" data-tip-body="${escapeHtml(t(`Next enemy combat roll -${player.hexDebuffNextEnemy} this turn`, `ลดแต้มเต๋าศัตรู -${player.hexDebuffNextEnemy} ในเทิร์นนี้`))}">${t(`📜 Hex -${player.hexDebuffNextEnemy}`, `📜 คำสาป -${player.hexDebuffNextEnemy}`)}</span>`
        : '';
    const tollWardChip = player.tollWardActive
      ? `<span class="gear-chip is-equip" data-tip-title="${escapeHtml(t('🛡️ Toll Ward', '🛡️ ยันต์ลดส่วย'))}" data-tip-body="${escapeHtml(t('Next enemy toll paid -50% this turn', 'ลดค่าผ่านทางที่ต้องจ่ายให้ศัตรู 50% ในเทิร์นนี้'))}">${t('🛡️ Toll -50%', '🛡️ ลดส่วย 50%')}</span>`
      : '';
    const angelChip = player.angelWardActive
      ? `<span class="gear-chip is-equip" data-tip-title="${escapeHtml(t('🪽 Angel Ward', '🪽 การ์ดนางฟ้า'))}" data-tip-body="${escapeHtml(t('Negate 100% of next enemy toll this turn', 'ยกเว้นค่าผ่านทางศัตรู 100% (1 ครั้งในเทิร์นนี้)'))}">${t('🪽 Angel Ward', '🪽 การ์ดนางฟ้า')}</span>`
      : '';
    const gearRowHtml =
      itemChips || hexChip || tollWardChip || angelChip
        ? `<div class="player-gear-row">${itemChips}${hexChip}${tollWardChip}${angelChip}</div>`
        : '';

    const lordCfg = getPlayerSpriteConfig(player);
    const lordAvatarUri = getSpriteDataUri(lordCfg.spriteKey, lordCfg.colors, 3);
    const lordAvatarHtml = lordAvatarUri
      ? `<img class="pixel-avatar" src="${lordAvatarUri}" alt="" width="24" height="24" />`
      : `<span class="player-dot" style="background:${player.color}"></span>`;

    const mono = getPlayerMonopolyProgress(player.id);
    const avatarMeta = getLordAvatarById(player.avatarId);
    const traitMeta = gameState.options?.enableLordTraits ? avatarMeta?.trait : null;
    const traitPillHtml = traitMeta
      ? `<span class="monopoly-pill is-trait" data-tip-title="✦ ${escapeHtml(t(avatarMeta.nameEn, avatarMeta.nameTh))}" data-tip-body="${escapeHtml(`✦ ${t(traitMeta.buffEn, traitMeta.buffTh)} • ✖ ${t(traitMeta.debuffEn, traitMeta.debuffTh)}`)}">✦ ${escapeHtml(t('Trait', 'สกิล'))}</span>`
      : '';
    const monoRowHtml = `
      <div class="monopoly-progress-row">
        <span class="monopoly-pill ${mono.completedSets >= mono.targetSets - 1 ? 'is-hot' : ''}" data-tip-title="🎨 ${t('Triple Color Monopoly', 'ชนะด้วยครองครบ 3 กลุ่มสี')}" data-tip-body="${escapeHtml(t('Complete 3 Color Sets to win the match immediately!', 'ครอบครองดินแดนครบ 3 กลุ่มสีเพื่อชนะเกมทันที!'))}">🎨 ${t('Sets', 'สีครบ')}: ${mono.completedSets}/${mono.targetSets}</span>
        ${traitPillHtml}
      </div>`;

    card.innerHTML = `
      <div class="player-card-head">
        <div class="player-name-wrap">
          ${lordAvatarHtml}
          <span class="player-name">${escapeHtml(player.name)}</span>
          ${statusPill}
        </div>
        <span class="player-type-tag ${player.isAI ? 'is-ai' : 'is-human'}">
          ${player.isAI ? t('AI', 'บอท') : t('HUMAN', 'คน')}
        </span>
      </div>
      <div class="hp-bar-wrap">
        <div class="hp-bar-label">
          <span>❤️ HP</span>
          <span>${player.hp} / ${player.maxHp}</span>
        </div>
        <div class="hp-bar-track">
          <div class="hp-bar-fill" style="width:${hpPct}%"></div>
        </div>
      </div>
      <div class="player-stats-row">
        <span class="stat-shards">🪙 ${player.shards.toLocaleString()}</span>
        <span class="stat-pos">📍 #${player.position} ${escapeHtml(getTileShortName(tile))}</span>
      </div>
      <div class="ap-die-strip">
        <span class="ap-die-label">${t('AP Dice:', 'เต๋า AP:')}</span>
        <div class="ap-die-faces">${facesHtml}</div>
      </div>
      ${monoRowHtml}
      ${relicSlotsHtml}
      ${gearRowHtml}
    `;

    dom.rosterList.appendChild(card);
  });
}

function renderDiePipsHtml(rawVal, themeKey = 'arcane') {
  const num = rawVal === null || rawVal === undefined || rawVal === '–' || rawVal === '?' ? null : Number(rawVal);
  const uri = getPixelDieDataUri(num, 4, themeKey);
  if (uri) {
    const label = num !== null ? String(num) : '–';
    return `<img src="${uri}" alt="${escapeHtml(label)}" width="64" height="64" class="pixel-die-img" />`;
  }
  return '<span class="die-idle-mark">–</span>';
}

function renderCombatPixelDieHtml(rawVal, isRolling, themeKey = 'crimson', sideVariant = 'die-ap') {
  const num =
    rawVal === null || rawVal === undefined || rawVal === '–' || rawVal === '?'
      ? null
      : Number(rawVal);
  const badge =
    num !== null && !isRolling
      ? `<span class="combat-die-badge is-${themeKey}">${num}</span>`
      : '';
  return `
    <div class="combat-die-stage die-token-wrap ${isRolling ? 'is-rolling' : ''} ${num !== null && !isRolling ? 'is-rolled' : ''}">
      <div class="stone-die-cube ${sideVariant}">
        ${renderDiePipsHtml(num, themeKey)}
      </div>
      <div class="stone-die-shadow"></div>
      ${badge}
    </div>`;
}

function renderTurnPanel() {
  const active = getActivePlayer();
  if (!active) return;

  if (gameState.phase === 'GAME_OVER') {
    const winner = gameState.winnerId !== null ? gameState.players[gameState.winnerId] : null;
    const winColor = winner ? winner.color : '#c92a35';
    dom.turnActiveBadge.style.setProperty('--turn-color', winColor);
    dom.turnActiveBadge.innerHTML = winner
      ? `<span class="turn-badge-name">👑 ${escapeHtml(winner.name)} ${t('Wins!', 'ชนะ!')}</span>`
      : `<span class="turn-badge-name">💀 ${t('Match Ended', 'จบเกม')}</span>`;
  } else {
    const roleTag = active.isAI ? t('AI', 'บอท') : t('YOU', 'คุณ');
    const avCfg = getPlayerSpriteConfig(active);
    const avUri = getSpriteDataUri(avCfg.spriteKey, avCfg.colors, 2);
    const avHtml = avUri
      ? `<img src="${avUri}" alt="" width="18" height="18" class="turn-badge-avatar" />`
      : '';
    dom.turnActiveBadge.style.setProperty('--turn-color', active.color);
    dom.turnActiveBadge.innerHTML = `
      <span class="turn-badge-round">${t(`R${gameState.round}`, `รอบ ${gameState.round}`)}</span>
      ${avHtml}
      <span class="turn-badge-name">${escapeHtml(active.name)}</span>
      <span class="turn-badge-role">${roleTag}</span>
    `;
  }

  const isDiceRolling = gameState.stepPreview !== null || gameState.apPreview !== null;
  const stepVal = isDiceRolling
    ? gameState.stepPreview
    : active.stepRoll !== null
      ? active.stepRoll
      : null;
  const apVal = isDiceRolling
    ? gameState.apPreview
    : active.apRoll !== null
      ? active.apRoll
      : null;

  dom.stepDieValue.innerHTML = renderDiePipsHtml(stepVal, 'arcane');
  dom.apDieValue.innerHTML = renderDiePipsHtml(apVal, 'crimson');

  if (dom.lblStepDice) {
    const stepFaces = getPlayerStepFaces(active);
    const stepRange = `${stepFaces[0]}–${stepFaces[stepFaces.length - 1]}`;
    dom.lblStepDice.textContent =
      stepVal !== null
        ? t(`Step • ${stepVal}`, `เดิน • ${stepVal}`)
        : t(`Step (${stepRange})`, `เต๋าเดิน (${stepRange})`);
  }
  if (dom.lblApDice) {
    dom.lblApDice.textContent =
      apVal !== null ? `AP • ${apVal}` : t('AP Dice', 'เต๋า AP');
  }

  dom.stepDieValue.classList.toggle('is-rolling', isDiceRolling);
  dom.apDieValue.classList.toggle('is-rolling', isDiceRolling);
  if (dom.stepDieWrap) {
    dom.stepDieWrap.classList.toggle('is-rolling', isDiceRolling);
    dom.stepDieWrap.classList.toggle('is-rolled', !isDiceRolling && active.stepRoll !== null);
  }
  if (dom.apDieWrap) {
    dom.apDieWrap.classList.toggle('is-rolling', isDiceRolling);
    dom.apDieWrap.classList.toggle('is-rolled', !isDiceRolling && active.apRoll !== null);
  }

  if (dom.turnPhaseValue) dom.turnPhaseValue.textContent = gameState.phase;
  if (dom.apPoolValue) {
    const apNow = Math.max(0, active.currentAp || 0);
    const rolledTotal =
      active.apRoll !== null
        ? active.apRoll + (active.bonusApPerTurn || 0) + (isLunarEventActive('astral_surge') ? 1 : 0)
        : 0;
    const totalGems = Math.min(8, Math.max(apNow, rolledTotal, 4));
    const litCount = Math.min(totalGems, apNow);
    let gemsHtml = '';
    for (let i = 0; i < totalGems; i++) {
      gemsHtml += `<span class="ap-gem ${i < litCount ? 'is-lit' : 'is-spent'}"></span>`;
    }
    const extraTag = apNow > totalGems ? `<span class="ap-gem-plus">+${apNow - totalGems}</span>` : '';
    dom.apPoolValue.innerHTML = `<span class="ap-pips-row">${gemsHtml}${extraTag}</span><span class="ap-count-text">${apNow} AP</span>`;
    dom.apPoolValue.classList.toggle('has-ap', apNow > 0);
  }

  const humanTurn =
    isHumanControllingActiveTurn() &&
    !gameState.combat &&
    !gameState.activeEvent &&
    gameState.claimPromptTileId === null &&
    !gameState.marketOpen &&
    !gameState.bagOpen &&
    !gameState.specialTile &&
    !gameState.takeoverPrompt;

  const canRollNow = humanTurn && gameState.phase === 'PRE_ROLL';
  if (dom.diceTray) {
    dom.diceTray.classList.toggle('can-roll', canRollNow);
  }

  if (gameState.phase === 'PRE_ROLL') {
    dom.btnTurnStep.textContent = t('🎲 Roll Dice', '🎲 ทอยเต๋า');
    dom.btnTurnStep.className = 'pixel-btn primary';
    dom.btnTurnStep.disabled = !canRollNow;
  } else if (!active.hasMovedThisTurn) {
    const stepLabel = active.stepRoll !== null ? ` (${active.stepRoll})` : '';
    dom.btnTurnStep.textContent = t(`🦶 March${stepLabel}`, `🦶 เดิน${stepLabel}`);
    dom.btnTurnStep.className = 'pixel-btn gold';
    dom.btnTurnStep.disabled = !(humanTurn && canMarch(active));
  } else {
    dom.btnTurnStep.textContent = t('⏭️ End Turn', '⏭️ จบเทิร์น');
    dom.btnTurnStep.className = 'pixel-btn secondary';
    dom.btnTurnStep.disabled = !(humanTurn && canEndTurn(active));
  }

  const upgTileId = getUpgradeTargetTileId(active);
  const upgTile = upgTileId !== null ? BOARD_TILES[upgTileId] : null;
  dom.btnUpgrade.disabled = !(humanTurn && upgTileId !== null);
  dom.btnMend.disabled = !(humanTurn && canMend(active));
  dom.btnUseItem.disabled = !(humanTurn && canUseItem(active));
  dom.btnUseItem.textContent = t(
    `🎒 Use Item (${active.items.length})`,
    `🎒 ใช้ไอเทม (${active.items.length})`
  );

  if (humanTurn && upgTile) {
    const upgCost = getUpgradeCostForPlayer(active, upgTileId);
    const upgLabel = getTileShortName(upgTile);
    dom.btnUpgrade.textContent =
      active.position === 0
        ? t(`🏰 Upgrade ${upgLabel} (${upgCost}🪙)`, `🏰 อัปเกรด ${upgLabel} (${upgCost}🪙)`)
        : t(`🏰 Upgrade (${upgCost}🪙)`, `🏰 อัปเกรด (${upgCost}🪙)`);
  } else {
    dom.btnUpgrade.textContent = t('🏰 Upgrade (1 AP)', '🏰 อัปเกรด (1 AP)');
  }

  if (dom.striderBar) {
    const showStrider = humanTurn && canUseStriderBoots(active);
    dom.striderBar.classList.toggle('is-hidden', !showStrider);
    if (dom.lblStrider) {
      dom.lblStrider.textContent = t('👢 Strider Boots (Free ±1):', '👢 รองเท้าก้าวย่าง (ปรับเดินฟรี ±1):');
    }
  }
}

function renderTileInspector() {
  const tile = BOARD_TILES[gameState.selectedTileId];
  const runtime = gameState.tiles[gameState.selectedTileId];
  if (!tile) return;

  const groupInfo = tile.group ? COLOR_GROUPS[tile.group] : null;
  const zoneInfo = tile.zone ? MONSTER_ZONES[tile.zone] : null;
  const owner = runtime && runtime.ownerId !== null ? gameState.players[runtime.ownerId] : null;
  let ownerDisplay = '';
  if (owner) {
    ownerDisplay = escapeHtml(owner.name);
  } else if (runtime && runtime.monsterDefeated) {
    ownerDisplay = t('Unclaimed (Cleared)', 'ว่าง (มอนถูกปราบแล้ว)');
  } else {
    const monsterCfg = getMonsterSpriteConfig(tile.zone || 1);
    const monsterUri = getSpriteDataUri(monsterCfg.spriteKey, monsterCfg.colors, 2);
    const monsterAvatar = monsterUri
      ? `<img class="pixel-avatar" src="${monsterUri}" alt="" width="18" height="18" />`
      : '👹';
    ownerDisplay = `<span class="inspector-owner-inline">${monsterAvatar}<span>${escapeHtml(zoneInfo ? getMonsterName(zoneInfo) : t('Monster', 'มอนสเตอร์'))}</span></span>`;
  }

  const headerColor = groupInfo
    ? groupInfo.color
    : tile.type === 'omen'
      ? tile.name.includes('Grimoire')
        ? '#48cae4'
        : '#c92a35'
      : tile.type === 'altar'
        ? '#c92a35'
        : tile.type === 'pit'
          ? '#9d4edd'
          : '#4a3860';
  let bodyHtml = '';

  if (tile.type === 'realm') {
    const currentToll = getTileCurrentToll(tile.id);
    const setStatus = getColorGroupStatus(tile.group, owner ? owner.id : null);
    const mult = GAME_RULES.COLOR_SET_TOLL_MULTIPLIER;
    const tollLabels = [
      t('Lv.0 Base (Unbuilt)', 'ขั้น 0 (ยังไม่สร้าง)'),
      t('Lv.1 (1 Shrine)', 'ขั้น 1 (ศาลเจ้า 1)'),
      t('Lv.2 (2 Shrines)', 'ขั้น 2 (ศาลเจ้า 2)'),
      t('Lv.3 (3 Shrines • -1 HP)', 'ขั้น 3 (ศาลเจ้า 3 • -1 HP)'),
      t('Lv.4 (4 Shrines • -1 HP)', 'ขั้น 4 (ศาลเจ้า 4 • -1 HP)'),
      setStatus.isComplete
        ? t('Lv.5 MAX Citadel (-2 HP)', 'ขั้น 5 ปราสาทสูงสุด (-2 HP)')
        : t('Lv.5 Citadel 🔒 (Set)', 'ขั้น 5 ปราสาท 🔒 (ครบสี)'),
    ];
    const tollRows = tile.tolls
      .map((val, i) => {
        const shownVal = setStatus.isComplete ? Math.round(val * mult) : val;
        return `
      <div class="toll-row ${runtime && runtime.level === i && owner ? 'is-current' : ''}">
        <span>${tollLabels[i]}</span>
        <span>+${shownVal}${setStatus.isComplete ? '★' : ''} 🪙</span>
      </div>`;
      })
      .join('');

    const buyoutCost = owner ? getTakeoverCost(tile.id) : null;
    const claimRuleDisplay = owner
      ? buyoutCost === null
        ? t('🛡️ Landmark (Safe)', '🛡️ แลนด์มาร์ก (ห้ามซื้อต่อ)')
        : t(`🏰 Takeover: ${buyoutCost} 🪙`, `🏰 ซื้อต่อ: ${buyoutCost} 🪙`)
      : runtime && runtime.monsterDefeated
        ? t('🏴 Free (Cleared)', '🏴 ยึดฟรี (ช่องว่าง)')
        : t(
          `⚔️ Win Fight (${zoneInfo ? zoneInfo.diceLabel : '1–3'})`,
          `⚔️ ชนะมอน (${zoneInfo ? zoneInfo.diceLabel : '1–3'})`
        );

    const groupLabel = getColorGroupName(tile.group);
    const setBannerText = setStatus.isComplete
      ? t(
        `✨ Color Set Complete (${setStatus.owned}/${setStatus.total}): Toll ×${mult} & Citadel Lv.5 Unlocked!`,
        `✨ ครบเซตสี (${setStatus.owned}/${setStatus.total}): ค่าผ่านทาง ×${mult} & ปลดล็อกปราสาท Lv.5!`
      )
      : t(
        `🎨 Color Set (${groupLabel}): ${setStatus.owned}/${setStatus.total} — Complete for ×${mult} Toll & Citadel Lv.5`,
        `🎨 เซตสี (${groupLabel}): ${setStatus.owned}/${setStatus.total} — ครบสีรับค่าผ่านทาง ×${mult} & ปลดล็อกปราสาท Lv.5`
      );

    bodyHtml = `
      <div class="inspector-meta">
        <div><span>${t('Claim Rule', 'การยึดช่อง')}</span><strong class="val-buy">${claimRuleDisplay}</strong></div>
        <div><span>${t('Upgrade Cost', 'ค่าอัปเกรด/ขั้น')}</span><strong class="val-upgrade">${tile.buildCost} 🪙 + 1 AP / ${t('Lv', 'ขั้น')}</strong></div>
        <div class="highlight-toll"><span>${t('Current Toll', 'ค่าผ่านทางปัจจุบัน')}</span><strong>${owner ? `${currentToll}${setStatus.isComplete ? '★' : ''} 🪙` : t('None (—)', 'ยังไม่มี (—)')}</strong></div>
        <div><span>${t('Owner', 'เจ้าของ')}</span><strong>${ownerDisplay}</strong></div>
      </div>
      <div class="color-set-banner ${setStatus.isComplete ? 'is-complete' : ''}">${escapeHtml(setBannerText)}</div>
      <div class="toll-section-title">${t('💰 Toll Earned When Enemy Lands (By Upgrade Level):', '💰 เงินที่ได้เมื่อคนอื่นมาตก (ตามขั้นอัปเกรด):')}</div>
      <div class="toll-grid">${tollRows}</div>
    `;
  } else if (tile.type === 'gate') {
    let ownedGateCount = 0;
    if (owner) {
      for (let i = 0; i < BOARD_TILES.length; i++) {
        if (BOARD_TILES[i].type === 'gate' && gameState.tiles[i]?.ownerId === owner.id) {
          ownedGateCount++;
        }
      }
    }

    const gateRows = tile.tolls
      .map(
        (val, i) => `
      <div class="toll-row ${owner && ownedGateCount === i + 1 ? 'is-current' : ''}">
        <span>${t(`${i + 1} Gate${i > 0 ? 's' : ''} Owned`, `ถือครอง ${i + 1} ประตู`)}</span>
        <span>+${val} 🪙</span>
      </div>`
      )
      .join('');

    const gateBuyout = owner ? getTakeoverCost(tile.id) : null;
    const gateClaimDisplay = owner
      ? t(`🏰 Takeover: ${gateBuyout} 🪙`, `🏰 ซื้อต่อ: ${gateBuyout} 🪙`)
      : runtime && runtime.monsterDefeated
        ? t('🏴 Free (Cleared)', '🏴 ยึดฟรี (ช่องว่าง)')
        : t(
          `⚔️ Win Fight (${zoneInfo ? zoneInfo.diceLabel : '1–3'})`,
          `⚔️ ชนะมอน (${zoneInfo ? zoneInfo.diceLabel : '1–3'})`
        );

    bodyHtml = `
      <div class="inspector-meta">
        <div><span>${t('Claim Rule', 'การยึดช่อง')}</span><strong class="val-buy">${gateClaimDisplay}</strong></div>
        <div><span>${t('Upgrade Rule', 'กติกาอัปเกรด')}</span><strong>${t('Scales by Gates (1–4)', 'เพิ่มตามจำนวนประตู (1–4)')}</strong></div>
        <div class="highlight-toll"><span>${t('Current Toll', 'ค่าผ่านทางปัจจุบัน')}</span><strong>${owner ? `${getTileCurrentToll(tile.id)} 🪙` : t('None (—)', 'ยังไม่มี (—)')}</strong></div>
        <div><span>${t('Owner', 'เจ้าของ')}</span><strong>${ownerDisplay}</strong></div>
      </div>
      <div class="toll-section-title">${t('💰 Toll Earned When Enemy Lands (By Gates Owned):', '💰 เงินที่ได้เมื่อคนอื่นมาตก (ตามจำนวนประตู):')}</div>
      <div class="toll-grid">${gateRows}</div>
    `;
  } else {
    const typeLabelsTh = {
      start: 'จุดเริ่มต้น',
      dungeon: 'คุกใต้ดิน',
      sanctuary: 'ค่ายพักฟื้น',
      tax: 'ภาษี',
      goto_dungeon: 'ประตูมิตินรก',
      market: 'ตลาดมืด',
    };
    let categoryDisplay = t(tile.type.toUpperCase(), typeLabelsTh[tile.type] || tile.type.toUpperCase());
    if (tile.type === 'omen') {
      const omenCfg = getOmenSpriteConfig(tile);
      const omenUri = getSpriteDataUri(omenCfg.spriteKey, omenCfg.colors, 2);
      const isGrimoire = tile.name.includes('Grimoire');
      const omenLabel = isGrimoire ? t('GRIMOIRE', 'คัมภีร์พร') : t('DARK OMEN', 'ลางร้าย');
      const omenImg = omenUri
        ? `<img class="pixel-avatar" src="${omenUri}" alt="" width="18" height="18" />`
        : isGrimoire
          ? '📘'
          : '🌑';
      categoryDisplay = `<span class="inspector-owner-inline">${omenImg}<span>${omenLabel}</span></span>`;
    } else if (tile.type === 'altar' || tile.type === 'pit') {
      const spCfg = getSpecialTileSpriteConfig(tile);
      const spUri = spCfg ? getSpriteDataUri(spCfg.spriteKey, spCfg.colors, 2) : '';
      const spLabel = tile.type === 'altar' ? t('BLOOD ALTAR', 'แท่นบูชายัญ') : t('ABYSSAL PIT', 'ลานพนันเต๋า');
      const spImg = spUri
        ? `<img class="pixel-avatar" src="${spUri}" alt="" width="18" height="18" />`
        : tile.type === 'altar'
          ? '🩸'
          : '🎲';
      categoryDisplay = `<span class="inspector-owner-inline">${spImg}<span>${spLabel}</span></span>`;
    }
    bodyHtml = `
      <p class="inspector-desc">${escapeHtml(t(tile.description || 'Special Board Tile', tile.descriptionTh || tile.description || 'ช่องพิเศษ'))}</p>
      <div class="inspector-meta">
        <div><span>${t('Category', 'ประเภท')}</span><strong>${categoryDisplay}</strong></div>
        ${tile.amount
        ? `<div><span>${t('Penalty', 'ค่าปรับ')}</span><strong>-${tile.amount} 🪙</strong></div>`
        : `<div><span>${t('Tile', 'ช่องที่')}</span><strong>#${tile.id}</strong></div>`
      }
      </div>
    `;
  }

  const active = getActivePlayer();
  const isActionOverlayFree = Boolean(
    active &&
    !active.isAI &&
    gameState.phase === 'ACTION' &&
    !gameState.isAnimating &&
    !gameState.combat &&
    !gameState.activeEvent &&
    gameState.claimPromptTileId === null &&
    !gameState.marketOpen &&
    !gameState.bagOpen &&
    !gameState.specialTile &&
    !gameState.takeoverPrompt
  );

  let remoteUpgradeHtml = '';
  if (
    isActionOverlayFree &&
    active.position === 0 &&
    active.hasMovedThisTurn &&
    active.currentAp >= 1 &&
    tile.type === 'realm' &&
    owner &&
    owner.id === active.id &&
    runtime &&
    runtime.level < 5 &&
    !(runtime.level === 4 && !hasCompleteColorSet(tile.id, active.id)) &&
    active.shards >= tile.buildCost
  ) {
    remoteUpgradeHtml = `<button type="button" id="btn-upgrade-selected" class="pixel-btn gold inspector-action-btn">${t(`🏰 Upgrade This Realm (-${tile.buildCost} 🪙, -1 AP)`, `🏰 อัปเกรดช่องนี้ (-${tile.buildCost} 🪙, -1 AP)`)}</button>`;
  }

  let bloodPactHtml = '';
  if (isActionOverlayFree && owner && owner.id === active.id && (tile.type === 'realm' || tile.type === 'gate')) {
    const isShrineSale = runtime && runtime.level > 0 && tile.buildCost;
    const refund = isShrineSale ? Math.floor(tile.buildCost / 2) : Math.floor(tile.price / 2);
    const label = isShrineSale
      ? t('Sell Shrine (-1 Lv)', 'ขายสิ่งก่อสร้าง (-1 ขั้น)')
      : t('Surrender Tile', 'ขายคืนช่องนี้');
    bloodPactHtml = `<button type="button" id="btn-sell-tile" class="pixel-btn blood-pact-btn">🩸 ${t('Blood Pact', 'ขายด่วน')}: ${label} (+${refund} 🪙)</button>`;
  }

  dom.inspectorContent.innerHTML = `
    <div class="inspector-header" style="border-left-color:${headerColor}">
      <span class="inspector-id">#${tile.id}</span>
      <h3 class="inspector-title">${escapeHtml(getTileName(tile))}</h3>
    </div>
    ${bodyHtml}
    ${remoteUpgradeHtml}
    ${bloodPactHtml}
  `;

  const upgSelectedBtn = document.getElementById('btn-upgrade-selected');
  if (upgSelectedBtn) {
    upgSelectedBtn.addEventListener('click', () => {
      if (performUpgrade(tile.id)) refreshUI();
    });
  }

  const sellBtn = document.getElementById('btn-sell-tile');
  if (sellBtn) {
    sellBtn.addEventListener('click', () => {
      if (sellTileOrUpgrade(tile.id)) refreshUI();
    });
  }
}

function renderOverlay() {
  if (gameState.phase === 'GAME_OVER') {
    const winner = gameState.winnerId !== null ? gameState.players[gameState.winnerId] : null;
    const reason = gameState.winReason;
    const winTitle = reason
      ? t(reason.titleEn, reason.titleTh)
      : winner
        ? t('👑 VICTORY — CURSED CROWN CLAIMED', '👑 ชัยชนะ — ผู้ครองมงกุฎต้องสาป')
        : t('💀 MUTUAL ANNIHILATION', '💀 พินาศทั้งหมด');
    const winSummary = reason
      ? t(reason.descEn, reason.descTh)
      : winner
        ? t(
          `${winner.name} survived Round ${gameState.round} with ${winner.hp} HP and ${winner.shards.toLocaleString()} 🪙!`,
          `${winner.name} รอดชีวิตถึงรอบที่ ${gameState.round} พร้อม ${winner.hp} HP และ ${winner.shards.toLocaleString()} 🪙!`
        )
        : t(`No contender survived Round ${gameState.round}.`, `ไม่มีผู้รอดชีวิตในรอบที่ ${gameState.round}`);

    const countOwnedTiles = (pid) =>
      gameState.tiles.filter((rt) => rt && rt.ownerId === pid).length;

    let heroStageHtml = '';
    let statsGridHtml = '';
    let relicsRowHtml = '';

    if (winner) {
      const winCfg = getPlayerSpriteConfig(winner);
      const winUri = getSpriteDataUri(winCfg.spriteKey, winCfg.colors, 6);
      const winAvatarMeta = getLordAvatarById(winner.avatarId);
      const winMono = getPlayerMonopolyProgress(winner.id);
      const winTiles = countOwnedTiles(winner.id);

      heroStageHtml = `
        <div class="victory-stage" style="--win-color:${winner.color}">
          <div class="victory-rays" aria-hidden="true"></div>
          <span class="victory-spark s1" aria-hidden="true">✦</span>
          <span class="victory-spark s2" aria-hidden="true">✦</span>
          <span class="victory-spark s3" aria-hidden="true">✦</span>
          <span class="victory-spark s4" aria-hidden="true">✦</span>
          <div class="victory-hero-wrap">
            <div class="victory-crown" aria-hidden="true">👑</div>
            ${winUri ? `<img class="victory-hero-sprite" src="${winUri}" alt="" width="64" height="64" />` : ''}
            <div class="victory-pedestal" aria-hidden="true"></div>
          </div>
          <div class="victory-hero-name" style="color:${winner.color}">${escapeHtml(winner.name)}</div>
          <div class="victory-hero-class">${escapeHtml(t(winAvatarMeta.nameEn, winAvatarMeta.nameTh))}</div>
        </div>`;

      statsGridHtml = `
        <div class="victory-stats-grid">
          <div class="victory-stat-box">
            <span>🗓️ ${t('Rounds', 'จำนวนรอบ')}</span>
            <strong>${t(`Round ${gameState.round}`, `รอบที่ ${gameState.round}`)}</strong>
          </div>
          <div class="victory-stat-box">
            <span>❤️ ${t('Final HP', 'พลังชีวิต')}</span>
            <strong>${winner.hp} / ${winner.maxHp}</strong>
          </div>
          <div class="victory-stat-box">
            <span>🪙 ${t('Treasury', 'เหรียญคงเหลือ')}</span>
            <strong class="stat-shards">${winner.shards.toLocaleString()} 🪙</strong>
          </div>
          <div class="victory-stat-box">
            <span>🏰 ${t('Dominion', 'อาณาเขต')}</span>
            <strong>${winTiles} ${t('tiles', 'ช่อง')} • ${winMono.completedSets}/3 ${t('sets', 'สี')}</strong>
          </div>
        </div>`;

      const eqNames = ['weapon', 'armor', 'talisman']
        .map((sk) => {
          const id = winner.relics?.[sk];
          if (!id) return null;
          const eq = MARKET_CATALOG.equipment.find((e) => e.id === id);
          return eq ? `${RELIC_SLOTS[sk].icon} ${getItemName(eq)}` : null;
        })
        .filter(Boolean);
      if (eqNames.length > 0) {
        relicsRowHtml = `
          <div class="victory-relics-row">
            ${eqNames.map((label) => `<span class="victory-relic-pill">${escapeHtml(label)}</span>`).join('')}
          </div>`;
      }
    }

    const sortedPlayers = [...gameState.players].sort((a, b) => {
      if (winner && a.id === winner.id) return -1;
      if (winner && b.id === winner.id) return 1;
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (!a.alive && !b.alive) {
        return (b.eliminatedOrder || 0) - (a.eliminatedOrder || 0);
      }
      const aSets = getPlayerMonopolyProgress(a.id).completedSets;
      const bSets = getPlayerMonopolyProgress(b.id).completedSets;
      if (bSets !== aSets) return bSets - aSets;
      return b.shards - a.shards;
    });

    const medals = ['🥇', '🥈', '🥉', '#4'];
    const standingsRowsHtml = sortedPlayers
      .map((p, idx) => {
        const pCfg = getPlayerSpriteConfig(p);
        const pUri = getSpriteDataUri(pCfg.spriteKey, pCfg.colors, 2);
        const isWin = winner && p.id === winner.id;
        const pTiles = countOwnedTiles(p.id);
        const statusText = isWin
          ? t('👑 Champion', '👑 ผู้ชนะ')
          : p.alive
            ? t(`Alive (${p.hp} HP)`, `รอดชีวิต (${p.hp} HP)`)
            : t(
                `☠️ Fell R${p.eliminatedRound || gameState.round}`,
                `☠️ พ่ายแพ้รอบ ${p.eliminatedRound || gameState.round}`
              );
        return `
          <div class="victory-standing-row ${isWin ? 'is-champion' : ''} ${!p.alive ? 'is-fallen' : ''}">
            <span class="victory-rank">${medals[idx] || `#${idx + 1}`}</span>
            ${pUri ? `<img class="pixel-avatar" src="${pUri}" alt="" width="20" height="20" />` : ''}
            <span class="victory-standing-name" style="color:${p.color}">${escapeHtml(p.name)}</span>
            <span class="victory-standing-status">${escapeHtml(statusText)}</span>
            <span class="victory-standing-meta">${p.alive ? `${p.shards.toLocaleString()} 🪙 • ${pTiles} 🏰` : '—'}</span>
          </div>`;
      })
      .join('');

    dom.courtOverlay.classList.remove('is-hidden');
    dom.courtOverlay.innerHTML = `
      <div class="overlay-card victory-card">
        <div class="overlay-title">${escapeHtml(winTitle)}</div>
        ${heroStageHtml}
        <p class="overlay-summary">${escapeHtml(winSummary)}</p>
        ${statsGridHtml}
        ${relicsRowHtml}
        <div class="victory-standings">
          <div class="victory-standings-title">${t('🏆 Final Standings', '🏆 สรุปอันดับผู้เล่น')}</div>
          ${standingsRowsHtml}
        </div>
        <div class="overlay-actions">
          <button type="button" id="btn-overlay-newmatch" class="pixel-btn gold">
            ${t('🔄 New Match', '🔄 เล่นเกมใหม่')}
          </button>
        </div>
      </div>
    `;
    document.getElementById('btn-overlay-newmatch').addEventListener('click', () => {
      playSfx('click');
      openSetupModal();
    });
    return;
  }

  if (gameState.combat) {
    const combat = gameState.combat;
    const attacker = gameState.players[combat.attackerId];
    const defender = combat.defenderId !== null ? gameState.players[combat.defenderId] : null;
    const tile = BOARD_TILES[combat.tileId];
    const isAttackerHuman = Boolean(attacker && !attacker.isAI);
    const isDefenderHuman = Boolean(combat.type === 'duel' && defender && !defender.isAI);

    const attackerVal = combat.playerRolling
      ? combat.playerPreview
      : combat.playerRoll !== null
        ? combat.playerRoll
        : '?';
    const enemyVal = combat.enemyRolling
      ? combat.enemyPreview
      : combat.enemyRoll !== null
        ? combat.enemyRoll
        : '?';

    const attackerCfg = getPlayerSpriteConfig(attacker);
    const attackerUri = getSpriteDataUri(attackerCfg.spriteKey, attackerCfg.colors, 4);
    const attackerAvatarHtml = attackerUri
      ? `<div class="combat-avatar-wrap"><img class="combat-avatar" src="${attackerUri}" alt="" width="32" height="32" /></div>`
      : '';

    const enemyCfg =
      combat.type === 'duel' && defender
        ? getPlayerSpriteConfig(defender)
        : getMonsterSpriteConfig(combat.zone || 1);
    const enemyUri = getSpriteDataUri(enemyCfg.spriteKey, enemyCfg.colors, 4);
    const enemyAvatarHtml = enemyUri
      ? `<div class="combat-avatar-wrap"><img class="combat-avatar" src="${enemyUri}" alt="" width="32" height="32" /></div>`
      : '';

    const attackerStateClass =
      combat.status === 'VICTORY'
        ? 'is-winner'
        : combat.status === 'DEFEAT'
          ? 'is-damaged'
          : combat.status === 'TIE'
            ? 'is-clash'
            : '';
    const enemyStateClass =
      combat.status === 'VICTORY'
        ? 'is-damaged'
        : combat.status === 'DEFEAT'
          ? 'is-winner'
          : combat.status === 'TIE'
            ? 'is-clash'
            : '';

    let attackerSideFooter = '';
    let enemySideFooter = '';

    if (combat.status === 'READY') {
      if (combat.playerRoll === null) {
        attackerSideFooter = isAttackerHuman
          ? `<button type="button" id="btn-roll-attacker" class="pixel-btn primary combat-side-btn" ${gameState.isAnimating ? 'disabled' : ''}>🎲 ${t('Roll', 'ทอย')} (${escapeHtml(attacker.name)})</button>`
          : `<div class="combat-wait-label">${combat.playerRolling ? t('🎲 Rolling...', '🎲 กำลังทอย...') : t('🤖 AI Rolling...', '🤖 บอทกำลังทอย...')}</div>`;
      } else {
        attackerSideFooter = `<div class="combat-wait-label">✔ ${t('Rolled', 'ทอยได้')} [${combat.playerRoll}]</div>`;
      }

      if (combat.enemyRoll === null) {
        if (isDefenderHuman) {
          enemySideFooter = `<button type="button" id="btn-roll-defender" class="pixel-btn primary combat-side-btn" ${gameState.isAnimating ? 'disabled' : ''}>🎲 ${t('Roll', 'ทอย')} (${escapeHtml(defender.name)})</button>`;
        } else if (combat.type === 'monster') {
          enemySideFooter = `<div class="combat-wait-label">${combat.enemyRolling ? t('🎲 Rolling...', '🎲 กำลังทอย...') : combat.playerRoll !== null ? t('⏳ Monster Rolling...', '⏳ มอนกำลังทอย...') : t('⏳ Waiting', '⏳ รอทอย')}</div>`;
        } else {
          enemySideFooter = `<div class="combat-wait-label">${combat.enemyRolling ? t('🎲 Rolling...', '🎲 กำลังทอย...') : t('🤖 AI Rolling...', '🤖 บอทกำลังทอย...')}</div>`;
        }
      } else {
        enemySideFooter = `<div class="combat-wait-label">✔ ${t('Rolled', 'ทอยได้')} [${combat.enemyRoll}]</div>`;
      }
    }

    let actionsHtml = '';
    if (combat.status === 'READY') {
      if (
        combat.type === 'monster' &&
        combat.playerRoll === null &&
        !combat.playerRolling &&
        isAttackerHuman
      ) {
        actionsHtml = `<button type="button" id="btn-combat-close" class="pixel-btn secondary" ${gameState.isAnimating ? 'disabled' : ''}>${t('🏃 Avoid', '🏃 หลีกเลี่ยง')}</button>`;
      }
    } else if (combat.status === 'TIE') {
      const rematchCost = getCombatRematchApCost(combat);
      const canAffordRematch = (attacker.currentAp || 0) >= rematchCost;
      const rematchLabel =
        rematchCost > 0
          ? canAffordRematch
            ? t(`⚔️ Fight Again (-${rematchCost} AP)`, `⚔️ สู้ต่อ (-${rematchCost} AP)`)
            : t(`⚔️ Need ${rematchCost} AP`, `⚔️ AP ไม่พอ (${rematchCost} AP)`)
          : t('⚔️ Fight Again', '⚔️ สู้ต่อ');
      actionsHtml = isAttackerHuman
        ? `<button type="button" id="btn-combat-rematch" class="pixel-btn ${canAffordRematch ? 'primary' : 'secondary'}" ${canAffordRematch ? '' : 'disabled'}>${rematchLabel}</button>
           <button type="button" id="btn-combat-close" class="pixel-btn secondary">${t('🏃 Retreat', '🏃 ถอย')}</button>`
        : `<div class="overlay-summary">🤖 ${escapeHtml(attacker.name)} ${t('is deciding rematch...', 'กำลังตัดสินใจ...')}</div>`;
    } else if (combat.status === 'VICTORY' && combat.type === 'monster' && combat.canBuyTile) {
      actionsHtml = isAttackerHuman
        ? `<button type="button" id="btn-combat-buy" class="pixel-btn gold">${t('🪙 Claim', '🪙 ซื้อ')} ${escapeHtml(getTileShortName(tile))} (${tile.price} 🪙)</button>
           <button type="button" id="btn-combat-close" class="pixel-btn secondary">${t('Leave Unclaimed', 'ยังไม่ซื้อ')}</button>`
        : `<div class="overlay-summary">🤖 ${escapeHtml(attacker.name)} ${t('is resolving claim...', 'กำลังตัดสินใจซื้อ...')}</div>`;
    } else {
      actionsHtml = isAttackerHuman
        ? `<button type="button" id="btn-combat-close" class="pixel-btn secondary">${t('Continue', 'ตกลง')}</button>`
        : `<div class="overlay-summary">🤖 ${escapeHtml(attacker.name)} ${t('is finishing combat...', 'กำลังจบการต่อสู้...')}</div>`;
    }

    const localizedTileName = getTileName(tile);
    const enemyDisplayName =
      combat.type === 'monster'
        ? getMonsterName(MONSTER_ZONES[combat.zone]) || combat.monsterName
        : combat.monsterName;
    const combatTitle =
      combat.type === 'monster'
        ? `👹 ${t('MONSTER GUARD', 'มอนสเตอร์เฝ้าช่อง')} — ${escapeHtml(localizedTileName)}`
        : combat.isCrimsonHunt
          ? `⚔️ ${t('CRIMSON HUNT DUEL', 'ดวลล่าโลหิต')} (${combat.shardStake} 🪙)`
          : `⚔️ ${t('PLAYER DUEL', 'ดวลผู้เล่น')} — ${escapeHtml(localizedTileName)}`;
    const monsterFrenzyTag =
      combat.type === 'monster' && isLunarEventActive('abyssal_frenzy')
        ? t(' (+1 Frenzy)', ' (+1 มอนคลั่ง)')
        : '';

    const enemyDieTheme = combat.type === 'monster' ? 'arcane' : 'crimson';

    const animKey = combat.animType
      ? `${combat.tileId}_${combat.attackerId}_${combat.defenderId}_${combat.animSeq}`
      : '';
    const playImpactNow = Boolean(combat.animType && animKey !== lastCombatAnimKey);
    if (animKey) lastCombatAnimKey = animKey;
    else lastCombatAnimKey = '';

    const stageAttackerUri = getSpriteDataUri(attackerCfg.spriteKey, attackerCfg.colors, 5);
    const stageEnemyUri = getSpriteDataUri(enemyCfg.spriteKey, enemyCfg.colors, 5);

    const attackerHpPct = Math.max(0, Math.min(100, Math.round((attacker.hp / attacker.maxHp) * 100)));
    const defenderHpPct = defender
      ? Math.max(0, Math.min(100, Math.round((defender.hp / defender.maxHp) * 100)))
      : combat.status === 'VICTORY'
        ? 0
        : 100;

    const leftActionClass = !combat.animType
      ? 'is-idle'
      : playImpactNow
        ? combat.animType === 'attacker_win'
          ? 'is-lunge-right'
          : combat.animType === 'defender_win'
            ? 'is-hit-left'
            : 'is-clash-right'
        : '';
    const rightActionClass = !combat.animType
      ? 'is-idle'
      : playImpactNow
        ? combat.animType === 'defender_win'
          ? 'is-lunge-left'
          : combat.animType === 'attacker_win'
            ? 'is-hit-right'
            : 'is-clash-left'
        : '';

    const leftKoClass = !attacker.alive ? 'is-ko' : '';
    const rightKoClass =
      (combat.type === 'monster' && combat.status === 'VICTORY') || (defender && !defender.alive)
        ? 'is-ko'
        : '';

    const hasHexAura = Boolean(attacker.hexDebuffNextEnemy > 0 || combat.hexTriggered);
    const hasFrenzyAura = Boolean(
      combat.type === 'monster' && isLunarEventActive('abyssal_frenzy')
    );

    const leftPopups = [];
    const rightPopups = [];
    if (combat.animType && playImpactNow) {
      if (combat.playerDamage > 0) {
        leftPopups.push(`<span class="battle-popup is-dmg">-${combat.playerDamage} HP</span>`);
      }
      if (combat.attackerHeal > 0) {
        leftPopups.push(`<span class="battle-popup is-heal">+${combat.attackerHeal} HP</span>`);
      }
      if (combat.shardDeltaAttacker > 0) {
        leftPopups.push(`<span class="battle-popup is-gold">+${combat.shardDeltaAttacker} 🪙</span>`);
      } else if (combat.shardDeltaAttacker < 0) {
        leftPopups.push(`<span class="battle-popup is-dmg">${combat.shardDeltaAttacker} 🪙</span>`);
      }

      if (combat.type === 'duel') {
        if (combat.enemyDamage > 0) {
          rightPopups.push(`<span class="battle-popup is-dmg">-${combat.enemyDamage} HP</span>`);
        }
        if (combat.defenderHeal > 0) {
          rightPopups.push(`<span class="battle-popup is-heal">+${combat.defenderHeal} HP</span>`);
        }
        if (combat.shardDeltaDefender > 0) {
          rightPopups.push(`<span class="battle-popup is-gold">+${combat.shardDeltaDefender} 🪙</span>`);
        } else if (combat.shardDeltaDefender < 0) {
          rightPopups.push(`<span class="battle-popup is-dmg">${combat.shardDeltaDefender} 🪙</span>`);
        }
      } else if (combat.status === 'VICTORY') {
        rightPopups.push(`<span class="battle-popup is-dmg">💥 ${t('SLAIN!', 'พ่ายแล้ว!')}</span>`);
      }
    }

    let impactFxHtml = '';
    if (playImpactNow && combat.animType === 'attacker_win') {
      impactFxHtml = `
        <div class="battle-fx is-slash-right" aria-hidden="true">
          <svg viewBox="0 0 64 64" width="56" height="56">
            <path d="M10 54 L26 30 L54 10 L38 36 Z" fill="#fff5d6"/>
            <path d="M14 52 L30 32 L52 12 L34 34 Z" fill="#e63946"/>
          </svg>
        </div>`;
    } else if (playImpactNow && combat.animType === 'defender_win') {
      impactFxHtml = `
        <div class="battle-fx is-slash-left" aria-hidden="true">
          <svg viewBox="0 0 64 64" width="56" height="56">
            <path d="M54 54 L38 30 L10 10 L26 36 Z" fill="#fff5d6"/>
            <path d="M50 52 L34 32 L12 12 L30 34 Z" fill="#e63946"/>
          </svg>
        </div>`;
    } else if (playImpactNow && combat.animType === 'tie') {
      impactFxHtml = `
        <div class="battle-fx is-clash-burst" aria-hidden="true">
          <svg viewBox="0 0 64 64" width="60" height="60">
            <polygon points="32,4 37,24 58,18 42,32 58,46 37,40 32,60 27,40 6,46 22,32 6,18 27,24" fill="#ffd166"/>
            <polygon points="32,14 35,27 48,24 38,32 48,40 35,37 32,50 29,37 16,40 26,32 16,24 29,27" fill="#ffffff"/>
          </svg>
        </div>`;
    }

    const battleStageHtml = `
      <div class="battle-stage ${playImpactNow ? 'is-impact' : ''} ${getAISpeedMultiplier() === 2 ? 'is-fast' : ''}">
        <div class="battle-stage-moon" aria-hidden="true"></div>
        <div class="battle-stage-floor" aria-hidden="true"></div>
        <div class="battle-fighter is-left ${leftActionClass} ${leftKoClass}">
          ${leftPopups.length ? `<div class="battle-popup-stack">${leftPopups.join('')}</div>` : ''}
          <div class="battle-sprite-wrap">
            ${stageAttackerUri ? `<img class="battle-sprite" src="${stageAttackerUri}" alt="" width="44" height="44" />` : ''}
          </div>
          <div class="battle-hp-wrap">
            <div class="battle-hp-track"><div class="battle-hp-fill" style="width:${attackerHpPct}%"></div></div>
            <span class="battle-hp-text">❤️ ${attacker.hp}/${attacker.maxHp}</span>
          </div>
        </div>
        ${impactFxHtml}
        <div class="battle-fighter is-right ${rightActionClass} ${rightKoClass} ${hasHexAura ? 'has-hex-aura' : ''} ${hasFrenzyAura ? 'has-frenzy-aura' : ''}">
          ${rightPopups.length ? `<div class="battle-popup-stack">${rightPopups.join('')}</div>` : ''}
          <div class="battle-sprite-wrap is-flipped">
            ${stageEnemyUri ? `<img class="battle-sprite" src="${stageEnemyUri}" alt="" width="44" height="44" />` : ''}
          </div>
          <div class="battle-hp-wrap">
            <div class="battle-hp-track"><div class="battle-hp-fill ${defender ? '' : 'is-monster'}" style="width:${defenderHpPct}%"></div></div>
            <span class="battle-hp-text">${defender ? `❤️ ${defender.hp}/${defender.maxHp}` : combat.status === 'VICTORY' ? `💀 ${t('DEFEATED', 'พ่ายแล้ว')}` : `👹 ${t(`Zone ${combat.zone}`, `โซน ${combat.zone}`)}`}</span>
          </div>
        </div>
      </div>`;

    dom.courtOverlay.classList.remove('is-hidden');
    dom.courtOverlay.innerHTML = `
      <div class="overlay-card ${playImpactNow ? 'is-impact-shake' : ''}">
        <div class="overlay-title">${combatTitle}</div>
        ${battleStageHtml}
        <div class="combat-vs-grid">
          <div class="combat-side ${attackerStateClass}">
            <div class="combat-side-name" style="color:${attacker.color}">${escapeHtml(attacker.name)}</div>
            <div class="combat-side-dice">${t('AP Dice', 'เต๋า AP')} [${attacker.apDie.join('][')}]</div>
            ${renderCombatPixelDieHtml(attackerVal, combat.playerRolling, 'crimson', 'die-ap')}
            ${attackerSideFooter}
          </div>
          <div class="combat-vs-divider">VS</div>
          <div class="combat-side ${enemyStateClass}">
            <div class="combat-side-name" ${defender ? `style="color:${defender.color}"` : ''}>${escapeHtml(enemyDisplayName)}</div>
            <div class="combat-side-dice">${combat.type === 'monster' ? `${t('Enemy', 'ศัตรู')} (${combat.enemyDiceLabel})${monsterFrenzyTag}` : `${t('AP Dice', 'เต๋า AP')} ${combat.enemyDiceLabel}`}</div>
            ${renderCombatPixelDieHtml(enemyVal, combat.enemyRolling, enemyDieTheme, 'die-step')}
            ${enemySideFooter}
          </div>
        </div>
        <p class="overlay-summary">${escapeHtml(combat.summary)}</p>
        ${actionsHtml ? `<div class="overlay-actions">${actionsHtml}</div>` : ''}
      </div>
    `;

    const rollAttackerBtn = document.getElementById('btn-roll-attacker');
    const rollDefenderBtn = document.getElementById('btn-roll-defender');
    const rematchBtn = document.getElementById('btn-combat-rematch');
    const buyBtn = document.getElementById('btn-combat-buy');
    const closeBtn = document.getElementById('btn-combat-close');

    if (rollAttackerBtn) {
      rollAttackerBtn.addEventListener('click', () => {
        rollCombatSideAnimated('attacker', refreshUI, refreshUI);
      });
    }
    if (rollDefenderBtn) {
      rollDefenderBtn.addEventListener('click', () => {
        rollCombatSideAnimated('defender', refreshUI, refreshUI);
      });
    }
    if (rematchBtn) {
      rematchBtn.addEventListener('click', () => {
        playSfx('click');
        prepareCombatTieRematch();
        refreshUI();
      });
    }
    if (buyBtn) {
      buyBtn.addEventListener('click', () => {
        buyCurrentTileAfterCombat();
        refreshUI();
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        playSfx('click');
        closeCombatModal();
        refreshUI();
      });
    }
    return;
  }

  if (gameState.specialTile) {
    const sp = gameState.specialTile;
    const active = getActivePlayer();
    const isHuman = Boolean(active && !active.isAI);
    const tile = BOARD_TILES[sp.tileId];
    const spCfg = getSpecialTileSpriteConfig(tile);
    const spUri = spCfg ? getSpriteDataUri(spCfg.spriteKey, spCfg.colors, 4) : '';
    const spAvatarHtml = spUri
      ? `<div class="combat-avatar-wrap"><img class="combat-avatar" src="${spUri}" alt="" width="32" height="32" /></div>`
      : '';

    if (sp.type === 'altar') {
      const canBlood = isHuman && active.hp > GAME_RULES.ALTAR_BLOOD_HP_COST;
      const canSoul =
        isHuman && active.shards >= GAME_RULES.ALTAR_SOUL_SHARD_COST && active.hp < active.maxHp;

      dom.courtOverlay.classList.remove('is-hidden');
      dom.courtOverlay.innerHTML = `
        <div class="overlay-card">
          <div class="overlay-title">${t('🩸 BLOOD ALTAR', '🩸 แท่นบูชายัญ')}</div>
          ${spAvatarHtml}
          <p class="overlay-summary">
            ${t(
        'Choose an offering to the Crimson Altar, or walk away unharmed.',
        'เลือกการสังเวยต่อแท่นบูชายัญ หรือเลือกเดินผ่านโดยไม่เสียอะไร'
      )}
          </p>
          <div class="market-header-meta">
            <span>❤️ ${active.hp}/${active.maxHp} HP</span>
            <span>🪙 ${active.shards.toLocaleString()}</span>
          </div>
          <div class="market-list">
            <div class="market-item-row">
              <div class="market-item-info">
                <span class="market-item-name">🩸 ${t('Blood Sacrifice', 'กรีดเลือดแลกเงิน')}</span>
                <span class="market-item-effect">${t(`-${GAME_RULES.ALTAR_BLOOD_HP_COST} HP → +${GAME_RULES.ALTAR_BLOOD_SHARD_GAIN} 🪙`, `เสีย -${GAME_RULES.ALTAR_BLOOD_HP_COST} HP → รับ +${GAME_RULES.ALTAR_BLOOD_SHARD_GAIN} 🪙`)}</span>
              </div>
              <div class="market-item-actions">
                <button type="button" id="btn-altar-blood" class="pixel-btn compact ${canBlood ? 'primary' : 'secondary'}" ${canBlood ? '' : 'disabled'}>
                  ${active.hp <= GAME_RULES.ALTAR_BLOOD_HP_COST ? t('Low HP', 'เลือดไม่พอ') : t('Offer HP', 'สังเวยเลือด')}
                </button>
              </div>
            </div>
            <div class="market-item-row">
              <div class="market-item-info">
                <span class="market-item-name">🪙 ${t('Soul Offering', 'ถวายเงินฟื้นเลือด')}</span>
                <span class="market-item-effect">${t(`-${GAME_RULES.ALTAR_SOUL_SHARD_COST} 🪙 → +${GAME_RULES.ALTAR_SOUL_HP_GAIN} HP`, `จ่าย -${GAME_RULES.ALTAR_SOUL_SHARD_COST} 🪙 → ฟื้น +${GAME_RULES.ALTAR_SOUL_HP_GAIN} HP`)}</span>
              </div>
              <div class="market-item-actions">
                <button type="button" id="btn-altar-soul" class="pixel-btn compact ${canSoul ? 'gold' : 'secondary'}" ${canSoul ? '' : 'disabled'}>
                  ${active.hp >= active.maxHp ? t('Full HP', 'เลือดเต็ม') : active.shards < GAME_RULES.ALTAR_SOUL_SHARD_COST ? t('Need 200🪙', 'เงินไม่พอ') : t('Offer 🪙', 'ถวายเงิน')}
                </button>
              </div>
            </div>
          </div>
          <div class="overlay-actions">
            ${isHuman
          ? `<button type="button" id="btn-special-close" class="pixel-btn secondary">${t('🚶 Leave Altar', '🚶 เดินผ่าน')}</button>`
          : `<div class="overlay-summary">🤖 ${escapeHtml(active.name)} ${t('is choosing an offering...', 'กำลังตัดสินใจที่แท่นบูชา...')}</div>`
        }
          </div>
        </div>
      `;

      const bloodBtn = document.getElementById('btn-altar-blood');
      const soulBtn = document.getElementById('btn-altar-soul');
      const closeBtn = document.getElementById('btn-special-close');
      if (bloodBtn) {
        bloodBtn.addEventListener('click', () => {
          if (performAltarBloodSacrifice()) refreshUI();
        });
      }
      if (soulBtn) {
        soulBtn.addEventListener('click', () => {
          if (performAltarSoulOffering()) refreshUI();
        });
      }
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          playSfx('click');
          closeSpecialTileModal();
          refreshUI();
        });
      }
      return;
    }

    if (sp.type === 'pit') {
      const canBet =
        isHuman &&
        sp.roll === null &&
        !sp.rolling &&
        !gameState.isAnimating &&
        active.shards >= GAME_RULES.PIT_LOSE_SHARDS;
      const rollDisplay = sp.rolling ? sp.preview : sp.roll !== null ? sp.roll : '?';
      const pitStateClass =
        sp.outcome === 'WIN' ? 'is-winner' : sp.outcome === 'LOSE' ? 'is-damaged' : '';
      const resultText =
        sp.outcome === 'WIN'
          ? t(
            `🎉 Rolled [${sp.roll}] (≥ ${GAME_RULES.PIT_MIN_ROLL})! You won +${GAME_RULES.PIT_WIN_SHARDS} 🪙!`,
            `🎉 ทอยได้ [${sp.roll}] (≥ ${GAME_RULES.PIT_MIN_ROLL})! ชนะเดิมพันรับ +${GAME_RULES.PIT_WIN_SHARDS} 🪙!`
          )
          : sp.outcome === 'LOSE'
            ? t(
              `💀 Rolled [${sp.roll}] (< ${GAME_RULES.PIT_MIN_ROLL})! You lost -${GAME_RULES.PIT_LOSE_SHARDS} 🪙.`,
              `💀 ทอยได้ [${sp.roll}] (< ${GAME_RULES.PIT_MIN_ROLL})! แพ้เดิมพันเสีย -${GAME_RULES.PIT_LOSE_SHARDS} 🪙`
            )
            : t(
              `Wager ${GAME_RULES.PIT_LOSE_SHARDS} 🪙 and roll your AP Dice! Roll ≥ ${GAME_RULES.PIT_MIN_ROLL} to win +${GAME_RULES.PIT_WIN_SHARDS} 🪙.`,
              `เดิมพัน ${GAME_RULES.PIT_LOSE_SHARDS} 🪙 ทอยเต๋า AP ของตน! ออก ≥ ${GAME_RULES.PIT_MIN_ROLL} รับ +${GAME_RULES.PIT_WIN_SHARDS} 🪙`
            );

      dom.courtOverlay.classList.remove('is-hidden');
      dom.courtOverlay.innerHTML = `
        <div class="overlay-card">
          <div class="overlay-title">${t('🎲 ABYSSAL PIT', '🎲 ลานพนันเต๋า')}</div>
          ${spAvatarHtml}
          <div class="combat-side ${pitStateClass}" style="max-width:220px;width:100%;align-self:center;">
            <div class="combat-side-name" style="color:${active.color}">${escapeHtml(active.name)}</div>
            <div class="combat-side-dice">${t('AP Dice', 'เต๋า AP')} [${active.apDie.join('][')}]</div>
            ${renderCombatPixelDieHtml(rollDisplay, sp.rolling, 'crimson', 'die-ap')}
          </div>
          <p class="overlay-summary">${escapeHtml(resultText)}</p>
          <div class="overlay-actions">
            ${sp.roll === null
          ? isHuman
            ? `<button type="button" id="btn-pit-roll" class="pixel-btn gold" ${canBet ? '' : 'disabled'}>
                       ${active.shards < GAME_RULES.PIT_LOSE_SHARDS ? t(`Need ${GAME_RULES.PIT_LOSE_SHARDS} 🪙`, `ต้องมี ${GAME_RULES.PIT_LOSE_SHARDS} 🪙`) : t('🎲 Wager & Roll', '🎲 เดิมพัน & ทอย')}
                     </button>
                     <button type="button" id="btn-special-close" class="pixel-btn secondary" ${sp.rolling ? 'disabled' : ''}>${t('🚶 Walk Away', '🚶 เดินผ่าน')}</button>`
            : `<div class="overlay-summary">🤖 ${escapeHtml(active.name)} ${sp.rolling ? t('is rolling...', 'กำลังทอยเต๋า...') : t('is deciding whether to wager...', 'กำลังตัดสินใจเดิมพัน...')}</div>`
          : isHuman
            ? `<button type="button" id="btn-special-close" class="pixel-btn gold">${t('Continue', 'ตกลง')}</button>`
            : `<div class="overlay-summary">🤖 ${escapeHtml(active.name)} ${t('continues...', 'กำลังดำเนินการต่อ...')}</div>`
        }
          </div>
        </div>
      `;

      const rollBtn = document.getElementById('btn-pit-roll');
      const closeBtn = document.getElementById('btn-special-close');
      if (rollBtn) {
        rollBtn.addEventListener('click', () => {
          rollAbyssalPitAnimated(refreshUI, refreshUI);
        });
      }
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          playSfx('click');
          closeSpecialTileModal();
          refreshUI();
        });
      }
      return;
    }
  }

  if (gameState.marketOpen) {
    const active = getActivePlayer();
    const isHuman = Boolean(active && !active.isAI);
    const maxBag = getPlayerMaxBagItems(active);
    const bagFull = active.items.length >= maxBag;
    const stock = gameState.marketStock;
    const marketTier = stock ? stock.tier : 1;
    const equipList = stock
      ? MARKET_CATALOG.equipment.filter((e) => stock.equipmentIds.includes(e.id))
      : MARKET_CATALOG.equipment.slice(0, 2);
    const consList = stock
      ? MARKET_CATALOG.consumables.filter((c) => stock.consumableIds.includes(c.id))
      : MARKET_CATALOG.consumables.slice(0, 2);

    const equipRows = equipList
      .map((eq) => {
        const slotMeta = RELIC_SLOTS[eq.slot] || { icon: '⚔️', labelEn: eq.slot, labelTh: eq.slot };
        const slotLocked = isRelicSlotLocked(active, eq.slot);
        const currentInSlot = active.relics ? active.relics[eq.slot] : null;
        const owned = currentInSlot === eq.id;
        const replacingMeta =
          currentInSlot && !owned
            ? MARKET_CATALOG.equipment.find((e) => e.id === currentInSlot)
            : null;
        const price = getMarketPriceForPlayer(active, eq.price);
        const canBuy = isHuman && !slotLocked && !owned && active.shards >= price;
        const eqName = getItemName(eq);
        const replacingName = replacingMeta ? getItemName(replacingMeta) : '';
        const btnLabel = slotLocked
          ? t('🔒 Locked', '🔒 ถูกล็อก')
          : owned
            ? t('Equipped', 'ใส่อยู่แล้ว')
            : replacingMeta
              ? `${t('Replace', 'ใส่ทับ')} ${price}🪙`
              : `${t('Buy', 'ซื้อ')} ${price}🪙`;
        const replaceNote = slotLocked
          ? ` • ${t('Slot sealed by Lord Trait', 'ช่องนี้ถูกล็อกตามสกิลตัวละคร')}`
          : replacingMeta
            ? ` • ${t(`Replaces ${replacingName} (no refund)`, `ทับ ${replacingName} (ไม่ได้เงินคืน)`)}`
            : '';
        return `
          <div class="market-item-row ${slotLocked ? 'is-locked-row' : ''}">
            <div class="market-item-info">
              <span class="market-item-name">${slotMeta.icon} ${escapeHtml(eqName)}<span class="tier-tag t${eq.tier}">T${eq.tier}</span></span>
              <span class="market-item-effect">${escapeHtml(t(eq.effect, eq.effectTh || eq.effect))}${escapeHtml(replaceNote)}</span>
            </div>
            <div class="market-item-actions">
              <button type="button" class="pixel-btn compact ${canBuy ? 'gold' : 'secondary'}" data-buy-equip="${eq.id}" ${canBuy ? '' : 'disabled'}>${btnLabel}</button>
            </div>
          </div>`;
      })
      .join('');

    const itemRows = consList
      .map((it) => {
        const price = getMarketPriceForPlayer(active, it.price);
        const canBuy = isHuman && !bagFull && active.shards >= price;
        const btnLabel = bagFull ? t('Bag Full', 'กระเป๋าเต็ม') : `${t('Buy', 'ซื้อ')} ${price}🪙`;
        return `
          <div class="market-item-row">
            <div class="market-item-info">
              <span class="market-item-name">🧪 ${escapeHtml(getItemName(it))} (1 AP)<span class="tier-tag t${it.tier}">T${it.tier}</span></span>
              <span class="market-item-effect">${escapeHtml(t(it.effect, it.effectTh || it.effect))}</span>
            </div>
            <div class="market-item-actions">
              <button type="button" class="pixel-btn compact ${canBuy ? 'primary' : 'secondary'}" data-buy-item="${it.id}" ${canBuy ? '' : 'disabled'}>${btnLabel}</button>
            </div>
          </div>`;
      })
      .join('');

    const marketDiceHtml = active.apDie
      .map((val) => {
        const dieUri = getPixelDieDataUri(val, 2, 'crimson');
        return dieUri
          ? `<img src="${dieUri}" alt="${val}" title="${val}" width="18" height="18" class="roster-die-img" />`
          : `<span class="die-face-chip">${val}</span>`;
      })
      .join('');
    const markupTag =
      active.marketPriceMult && active.marketPriceMult > 1
        ? ` <span class="market-markup-tag">+${Math.round((active.marketPriceMult - 1) * 100)}%</span>`
        : '';

    dom.courtOverlay.classList.remove('is-hidden');
    dom.courtOverlay.innerHTML = `
      <div class="overlay-card market-card">
        <div class="overlay-title">${t(`⚗️ DARK MARKET (TIER ${marketTier})`, `⚗️ ตลาดมืด (ระดับ ${marketTier})`)}${markupTag}</div>
        <div class="market-header-meta">
          <span class="market-coin-stat">🪙 ${active.shards.toLocaleString()}</span>
          <span class="market-ap-dice-row" title="AP Dice">${marketDiceHtml}</span>
          <span>🎒 ${active.items.length}/${maxBag}</span>
        </div>
        <div class="market-section-title">${t('Relics (3 Slots: Weapon / Armor / Talisman — Overwrites Slot)', 'อุปกรณ์ถาวร (ใส่ได้ช่องละ 1 ชิ้น: อาวุธ / เกราะ / เครื่องราง)')}</div>
        <div class="market-list">${equipRows}</div>
        <div class="market-section-title">${t('Consumables (Use for 1 AP)', 'ไอเทมกดใช้ (ใช้ 1 AP)')}</div>
        <div class="market-list">${itemRows}</div>
        <div class="overlay-actions">
          ${isHuman
        ? `<button type="button" id="btn-market-close" class="pixel-btn secondary">${t('Leave Market', 'ออกจากร้าน')}</button>`
        : `<div class="overlay-summary">🤖 ${escapeHtml(active.name)} ${t('is browsing Dark Market...', 'กำลังเลือกซื้อของ...')}</div>`
      }
        </div>
      </div>
    `;

    dom.courtOverlay.querySelectorAll('[data-buy-equip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (buyMarketEquipment(btn.dataset.buyEquip)) refreshUI();
      });
    });
    dom.courtOverlay.querySelectorAll('[data-buy-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (buyMarketConsumable(btn.dataset.buyItem)) refreshUI();
      });
    });
    const closeMarketBtn = document.getElementById('btn-market-close');
    if (closeMarketBtn) {
      closeMarketBtn.addEventListener('click', () => {
        playSfx('click');
        closeMarketModal();
        refreshUI();
      });
    }
    return;
  }

  if (gameState.bagOpen) {
    const active = getActivePlayer();
    const bagRows = active.items
      .map((itemId, idx) => {
        const meta = MARKET_CATALOG.consumables.find((c) => c.id === itemId);
        let actionControls = '';
        if (itemId === 'blood_vial') {
          const disabled = active.hp >= active.maxHp || active.currentAp < 1;
          actionControls = `<button type="button" class="pixel-btn compact primary" data-use-idx="${idx}" ${disabled ? 'disabled' : ''}>${active.hp >= active.maxHp ? t('Full HP', 'เลือดเต็ม') : t('Heal +5 HP', 'ฮีล +5 HP')}</button>`;
        } else if (itemId === 'shadow_step') {
          const disabled = active.hasMovedThisTurn || active.currentAp < 1;
          actionControls = disabled
            ? `<button type="button" class="pixel-btn compact secondary" disabled>${t('Before March', 'ใช้ก่อนเดินเท่านั้น')}</button>`
            : `<button type="button" class="pixel-btn compact gold" data-use-idx="${idx}" data-use-opt="minus">${t('-2 Steps', '-2 ช่อง')}</button>
               <button type="button" class="pixel-btn compact gold" data-use-idx="${idx}" data-use-opt="plus">${t('+2 Steps', '+2 ช่อง')}</button>`;
        } else if (itemId === 'hex_scroll') {
          const alreadyActive = active.hexDebuffNextEnemy > 0;
          const disabled = alreadyActive || active.currentAp < 1;
          actionControls = `<button type="button" class="pixel-btn compact ${alreadyActive ? 'secondary' : 'primary'}" data-use-idx="${idx}" ${disabled ? 'disabled' : ''}>${alreadyActive ? t('Active (-2)', 'ใช้ไปแล้ว (-2)') : t('Cast (-2 Enemy)', 'ร่ายคำสาป (-2 ศัตรู)')}</button>`;
        } else if (itemId === 'toll_ward') {
          const alreadyActive = Boolean(active.tollWardActive);
          const disabled = alreadyActive || active.currentAp < 1;
          actionControls = `<button type="button" class="pixel-btn compact ${alreadyActive ? 'secondary' : 'gold'}" data-use-idx="${idx}" ${disabled ? 'disabled' : ''}>${alreadyActive ? t('Active (-50%)', 'เปิดใช้งานอยู่') : t('Cast (-50% Toll)', 'ลดค่าผ่านทาง 50%')}</button>`;
        } else if (itemId === 'angel_ward') {
          const alreadyActive = Boolean(active.angelWardActive);
          const disabled = alreadyActive || active.currentAp < 1;
          actionControls = `<button type="button" class="pixel-btn compact ${alreadyActive ? 'secondary' : 'gold'}" data-use-idx="${idx}" ${disabled ? 'disabled' : ''}>${alreadyActive ? t('Active (0 Toll)', 'เปิดใช้งานอยู่') : t('Cast (0 Toll)', 'ยกเว้นค่าผ่านทาง')}</button>`;
        } else if (itemId === 'rift_scroll') {
          const disabled = active.currentAp < 1;
          actionControls = `<button type="button" class="pixel-btn compact gold" data-use-idx="${idx}" ${disabled ? 'disabled' : ''}>${t('Warp to #0', 'วาร์ปไปช่องเริ่มต้น')}</button>`;
        }
        return `
          <div class="market-item-row">
            <div class="market-item-info">
              <span class="market-item-name">🎒 ${escapeHtml(meta ? getItemName(meta) : itemId)} (1 AP)</span>
              <span class="market-item-effect">${escapeHtml(meta ? t(meta.effect, meta.effectTh || meta.effect) : '')}</span>
            </div>
            <div class="market-item-actions">${actionControls}</div>
          </div>`;
      })
      .join('');

    dom.courtOverlay.classList.remove('is-hidden');
    dom.courtOverlay.innerHTML = `
      <div class="overlay-card market-card">
        <div class="overlay-title">${t(`🎒 RELIC BAG (${active.currentAp} AP Ready)`, `🎒 กระเป๋าไอเทม (เหลือ ${active.currentAp} AP)`)}</div>
        <div class="market-list">${bagRows || `<div class="overlay-summary">${t('Your bag is empty.', 'กระเป๋าว่างเปล่า')}</div>`}</div>
        <div class="overlay-actions">
          <button type="button" id="btn-bag-close" class="pixel-btn secondary">${t('Close Bag', 'ปิดกระเป๋า')}</button>
        </div>
      </div>
    `;

    dom.courtOverlay.querySelectorAll('[data-use-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.useIdx);
        const opt = btn.dataset.useOpt || null;
        if (useConsumableItem(idx, opt)) refreshUI();
      });
    });
    document.getElementById('btn-bag-close').addEventListener('click', () => {
      closeBagModal();
      refreshUI();
    });
    return;
  }

  if (gameState.claimPromptTileId !== null) {
    const tile = BOARD_TILES[gameState.claimPromptTileId];
    const active = getActivePlayer();
    const isHuman = Boolean(active && !active.isAI);
    const canAfford = Boolean(active && tile && active.shards >= tile.price);

    const claimTileName = getTileName(tile);
    const claimTileShort = getTileShortName(tile);
    dom.courtOverlay.classList.remove('is-hidden');
    dom.courtOverlay.innerHTML = `
      <div class="overlay-card">
        <div class="overlay-title">🏴 ${t('UNCLAIMED DOMAIN', 'พื้นที่ว่าง (ปราบมอนแล้ว)')} — ${escapeHtml(claimTileName)}</div>
        <p class="overlay-summary">
          ${t('The monster guard has already been slain.', 'มอนสเตอร์ช่องนี้ถูกปราบไปแล้ว')} ${canAfford
        ? t(`Claim ${escapeHtml(claimTileName)} for ${tile.price} 🪙?`, `ต้องการซื้อ ${escapeHtml(claimTileName)} ราคา ${tile.price} 🪙 ไหม?`)
        : t(
          `You need ${tile.price} 🪙 to claim this domain (you have ${active ? active.shards : 0} 🪙).`,
          `ต้องใช้ ${tile.price} 🪙 เพื่อซื้อ (คุณมี ${active ? active.shards : 0} 🪙)`
        )
      }
        </p>
        <div class="overlay-effect-badge">${t(`Price: ${tile.price} 🪙 • No Monster Guard`, `ราคา ${tile.price} 🪙 • ไม่มีมอนสเตอร์เฝ้า`)}</div>
        <div class="overlay-actions">
          ${isHuman
        ? `${canAfford
          ? `<button type="button" id="btn-claim-cleared" class="pixel-btn gold">${t('🪙 Claim', '🪙 ซื้อ')} ${escapeHtml(claimTileShort)} (${tile.price} 🪙)</button>`
          : ''
        }
                 <button type="button" id="btn-claim-skip" class="pixel-btn secondary">${canAfford ? t('Leave Unclaimed', 'ยังไม่ซื้อ') : t('Continue', 'ตกลง')}</button>`
        : `<div class="overlay-summary">🤖 ${escapeHtml(active.name)} ${t('is deciding whether to claim...', 'กำลังตัดสินใจซื้อ...')}</div>`
      }
        </div>
      </div>
    `;
    const claimBtn = document.getElementById('btn-claim-cleared');
    const skipBtn = document.getElementById('btn-claim-skip');
    if (claimBtn) {
      claimBtn.addEventListener('click', () => {
        if (claimClearedTile()) refreshUI();
      });
    }
    if (skipBtn) {
      skipBtn.addEventListener('click', () => {
        dismissClaimPrompt();
        refreshUI();
      });
    }
    return;
  }

  if (gameState.takeoverPrompt) {
    const tp = gameState.takeoverPrompt;
    const tile = BOARD_TILES[tp.tileId];
    const active = getActivePlayer();
    const owner = gameState.players[tp.ownerId];
    const ownerName = owner ? owner.name : 'Owner';
    const isHuman = Boolean(active && !active.isAI);
    const canAfford = Boolean(active && active.shards >= tp.buyoutCost);

    const groupKey = tile && tile.group ? tile.group : null;
    const mySet = groupKey && active ? getColorGroupStatus(groupKey, active.id) : null;
    const enemySet = groupKey ? getColorGroupStatus(groupKey, tp.ownerId) : null;
    let tacticalHint = '';
    if (mySet && mySet.owned + 1 >= mySet.total) {
      tacticalHint = t(
        '✨ Buying this tile completes your Color Set!',
        '✨ ซื้อต่อช่องนี้จะทำให้คุณครบเซตสีทันที!'
      );
    } else if (enemySet && enemySet.isComplete) {
      tacticalHint = t(
        `💥 Buying this tile breaks ${ownerName}'s Color Set!`,
        `💥 ซื้อต่อช่องนี้จะตัดเซตสีของ ${ownerName} ทันที!`
      );
    }

    const soldReportHtml = renderSoldItemsReportHtml(tp.soldItems);

    dom.courtOverlay.classList.remove('is-hidden');
    dom.courtOverlay.innerHTML = `
      <div class="overlay-card">
        <div class="overlay-title">🏰 ${t('TOLL PAID & TAKEOVER', 'จ่ายค่าผ่านทาง & ซื้อต่อพื้นที่')} — ${escapeHtml(getTileName(tile))}</div>
        <p class="overlay-summary">
          ${t(
      `Paid ${tp.tollPaid} 🪙 toll to ${ownerName}. Buy out this domain for ${tp.buyoutCost} 🪙 (paid to ${ownerName})?`,
      `จ่ายค่าผ่านทาง ${tp.tollPaid} 🪙 ให้ ${ownerName} แล้ว ต้องการซื้อต่อช่องนี้ในราคา ${tp.buyoutCost} 🪙 (จ่ายให้ ${ownerName}) ไหม?`
    )}
        </p>
        ${soldReportHtml}
        <div class="overlay-effect-badge">
          ${t(
      `Toll: -${tp.tollPaid} 🪙${tp.curseDmg > 0 ? ` • 🩸 -${tp.curseDmg} HP` : ''} • Takeover: ${tp.buyoutCost} 🪙`,
      `ค่าผ่านทาง: -${tp.tollPaid} 🪙${tp.curseDmg > 0 ? ` • 🩸 -${tp.curseDmg} HP` : ''} • ราคาซื้อต่อ: ${tp.buyoutCost} 🪙`
    )}
        </div>
        ${tacticalHint ? `<p class="overlay-summary" style="color:var(--gold);font-weight:700;">${escapeHtml(tacticalHint)}</p>` : ''}
        <div class="overlay-actions">
          ${isHuman
        ? `<button type="button" id="btn-takeover-confirm" class="pixel-btn gold" ${canAfford ? '' : 'disabled'}>${t(`🏰 Takeover (-${tp.buyoutCost} 🪙)`, `🏰 ซื้อต่อ (-${tp.buyoutCost} 🪙)`)}</button>
                 <button type="button" id="btn-takeover-skip" class="pixel-btn secondary">${t('Continue', 'ไม่ซื้อต่อ')}</button>`
        : `<div class="overlay-summary">🤖 ${escapeHtml(active.name)} ${t('is considering a takeover...', 'กำลังตัดสินใจซื้อต่อ...')}</div>`
      }
        </div>
      </div>
    `;

    const takeoverBtn = document.getElementById('btn-takeover-confirm');
    const skipBtn = document.getElementById('btn-takeover-skip');
    if (takeoverBtn) {
      takeoverBtn.addEventListener('click', () => {
        if (performTakeover()) refreshUI();
      });
    }
    if (skipBtn) {
      skipBtn.addEventListener('click', () => {
        playSfx('click');
        dismissTakeoverPrompt();
        refreshUI();
      });
    }
    return;
  }

  if (gameState.activeEvent) {
    const ev = gameState.activeEvent;
    const active = getActivePlayer();
    const isHuman = active && !active.isAI;
    const evTitle = t(ev.titleEn || ev.title, ev.titleTh || ev.title);
    const evText = t(ev.textEn || ev.text, ev.textTh || ev.text);
    const evEffect = t(ev.effectTextEn || ev.effectText, ev.effectTextTh || ev.effectText);
    const soldReportHtml = renderSoldItemsReportHtml(ev.soldItems);
    const themeClass = ev.theme ? `card-theme-${ev.theme}` : '';
    const deckRibbon =
      ev.theme === 'omen'
        ? `<div class="event-deck-ribbon is-omen">🌑 ${t('DARK OMEN', 'ลางร้าย')}</div>`
        : ev.theme === 'grimoire'
          ? `<div class="event-deck-ribbon is-grimoire">📘 ${t('GRIMOIRE SHRINE', 'คัมภีร์พร')}</div>`
          : ev.theme === 'lunar'
            ? `<div class="event-deck-ribbon is-lunar">☾ ✦ ${t('LUNAR CYCLE', 'อีเวนต์ประจำรอบ')} ✦ ☽</div>`
            : '';
    const artSrc = ev.cardId ? getEventArtSrc(ev.cardId) : '';
    const isFullArt = Boolean(artSrc);
    const accentStyle = ev.accentColor ? `style="--lunar-accent:${escapeHtml(ev.accentColor)}"` : '';

    dom.courtOverlay.classList.remove('is-hidden');
    if (isFullArt) {
      dom.courtOverlay.innerHTML = `
        <div class="overlay-card is-full-art ${themeClass}" ${accentStyle}>
          <img src="${artSrc}" alt="" class="event-full-art-bg" />
          <div class="event-full-art-scrim"></div>
          <div class="event-full-art-top">
            ${deckRibbon}
            <div class="event-full-art-title">${escapeHtml(evTitle)}</div>
          </div>
          <div class="event-full-art-bottom">
            <p class="event-full-art-desc">${escapeHtml(evText)}</p>
            ${soldReportHtml}
            <div class="event-full-art-effect">${escapeHtml(evEffect)}</div>
            <div class="overlay-actions">
              ${isHuman
          ? `<button type="button" id="btn-event-close" class="pixel-btn ${ev.theme === 'omen' ? 'primary' : 'gold'}">${t('Continue', 'ตกลง')}</button>`
          : `<div class="event-full-art-desc">🤖 ${escapeHtml(active.name)} ${t('continues...', 'กำลังดำเนินการต่อ...')}</div>`
        }
            </div>
          </div>
        </div>
      `;
    } else {
      dom.courtOverlay.innerHTML = `
        <div class="overlay-card ${themeClass}" ${accentStyle}>
          ${deckRibbon}
          <div class="overlay-title">${escapeHtml(evTitle)}</div>
          <p class="overlay-summary">${escapeHtml(evText)}</p>
          ${soldReportHtml}
          <div class="overlay-effect-badge">${escapeHtml(evEffect)}</div>
          <div class="overlay-actions">
            ${isHuman
          ? `<button type="button" id="btn-event-close" class="pixel-btn ${ev.theme === 'omen' ? 'primary' : 'gold'}">${t('Continue', 'ตกลง')}</button>`
          : `<div class="overlay-summary">🤖 ${escapeHtml(active.name)} ${t('continues...', 'กำลังดำเนินการต่อ...')}</div>`
        }
          </div>
        </div>
      `;
    }
    const evBtn = document.getElementById('btn-event-close');
    if (evBtn) {
      evBtn.addEventListener('click', () => {
        dismissActiveEvent();
        refreshUI();
      });
    }
    return;
  }

  dom.courtOverlay.classList.add('is-hidden');
  dom.courtOverlay.innerHTML = '';
}

function renderChronicleLog() {
  updateLogToggleLabel();
  dom.chronicleLog.innerHTML = gameState.logs
    .map(
      (entry) => `
    <div class="log-entry" style="color:${entry.color};border-left-color:${entry.color}">
      <span class="log-round">[R${entry.round}]</span>
      <span>${escapeHtml(entry.message)}</span>
    </div>`
    )
    .join('');
}

function renderLunarCycleBanner() {
  if (!dom.lunarCycleBanner) return;
  if (!gameState.options?.enableLunarEvents) {
    dom.lunarCycleBanner.classList.remove('is-active');
    dom.lunarCycleBanner.classList.add('is-hidden');
    dom.lunarCycleBanner.innerHTML = '';
    return;
  }
  dom.lunarCycleBanner.classList.remove('is-hidden');
  const activeEv = getActiveLunarEvent();
  const nextEv = getNextLunarEvent();
  const roundsLeft = gameState.lunarCycle ? gameState.lunarCycle.roundsUntilEvent : 0;

  if (activeEv) {
    dom.lunarCycleBanner.classList.add('is-active');
    dom.lunarCycleBanner.style.setProperty('--lunar-accent', activeEv.color);
    dom.lunarCycleBanner.innerHTML = `
      <div class="lunar-banner-main">
        <span class="lunar-banner-tag">${t('ACTIVE', 'กำลังทำงาน')}</span>
        <span>${activeEv.icon} ${escapeHtml(t(activeEv.nameEn, activeEv.nameTh))}</span>
      </div>
      <span class="lunar-banner-desc">${escapeHtml(t(activeEv.shortEn, activeEv.shortTh))}</span>
    `;
  } else if (nextEv) {
    dom.lunarCycleBanner.classList.remove('is-active');
    dom.lunarCycleBanner.style.setProperty('--lunar-accent', nextEv.color);
    const inText =
      roundsLeft === 1
        ? t('Next Round', 'รอบหน้า')
        : t(`In ${roundsLeft}R`, `อีก ${roundsLeft} รอบ`);
    dom.lunarCycleBanner.innerHTML = `
      <div class="lunar-banner-main">
        <span class="lunar-banner-tag">🌙 ${inText}</span>
        <span>${nextEv.icon} ${escapeHtml(t(nextEv.nameEn, nextEv.nameTh))}</span>
      </div>
      <span class="lunar-banner-desc">${escapeHtml(t(nextEv.shortEn, nextEv.shortTh))}</span>
    `;
  } else {
    dom.lunarCycleBanner.classList.remove('is-active');
    dom.lunarCycleBanner.innerHTML = '';
  }
}

function renderMonopolyAlertBanner() {
  if (!dom.monopolyAlertBanner) return;
  if (gameState.phase === 'GAME_OVER' || gameState.phase === 'SETUP') {
    dom.monopolyAlertBanner.classList.add('is-hidden');
    return;
  }

  const nearWinners = gameState.players.filter((p) => {
    if (!p.alive) return false;
    const prog = getPlayerMonopolyProgress(p.id);
    return prog.completedSets >= GAME_RULES.WIN_COLOR_SETS - 1;
  });

  if (nearWinners.length === 0) {
    dom.monopolyAlertBanner.classList.add('is-hidden');
    return;
  }

  const names = nearWinners.map((p) => p.name).join(', ');
  const leadColor = nearWinners[0].color || '#d4a843';
  dom.monopolyAlertBanner.style.setProperty('--alert-color', leadColor);
  dom.monopolyAlertBanner.innerHTML = `
    <span class="monopoly-alert-tag">⚠️ ${t('MATCH POINT', 'ใกล้ชนะ!')}</span>
    <span class="monopoly-alert-text">${escapeHtml(
    t(
      `${names} reached 2/3 Color Sets — 1 more set to WIN!`,
      `${names} ครองครบ 2/3 กลุ่มสีแล้ว — อีกสีเดียวชนะเกม!`
    )
  )}</span>
  `;
  dom.monopolyAlertBanner.classList.remove('is-hidden');
}

export function refreshUI() {
  applyStaticTranslations();
  renderBoard(dom.canvas);
  renderRoster();
  renderTurnPanel();
  renderLunarCycleBanner();
  renderMonopolyAlertBanner();
  renderTileInspector();
  renderOverlay();
  renderChronicleLog();
  scheduleAITurnIfNeeded(refreshUI, isSetupModalOpen);
}

function renderSoldItemsReportHtml(soldItems) {
  if (!Array.isArray(soldItems) || soldItems.length === 0) return '';
  const total = soldItems.reduce((sum, it) => sum + (it.refund || 0), 0);
  const rows = soldItems
    .map((it) => {
      const tileLabel = t(it.tileName, it.tileNameTh || it.tileName);
      const label =
        it.kind === 'citadel'
          ? t(`Citadel on ${tileLabel}`, `ปราสาทที่ ${tileLabel}`)
          : it.kind === 'shrine'
            ? t(`Shrine on ${tileLabel}`, `ศาลเจ้าที่ ${tileLabel}`)
            : t(`Realm: ${tileLabel}`, `พื้นที่: ${tileLabel}`);
      return `<div class="blood-pact-item"><span>• ${escapeHtml(label)}</span><strong>+${it.refund} 🪙</strong></div>`;
    })
    .join('');
  return `
    <div class="blood-pact-report">
      <div class="blood-pact-report-head">
        <span>🩸 ${t('Auto-Sold Assets (Blood Pact)', 'ขายทรัพย์สินอัตโนมัติ (ไม่พอจ่าย)')}</span>
        <strong>+${total} 🪙</strong>
      </div>
      <div class="blood-pact-report-list">${rows}</div>
    </div>`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
