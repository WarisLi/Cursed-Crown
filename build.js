import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DARK_OMEN_DECK,
  EVENT_ART_FALLBACKS,
  GAME_RULES,
  GRIMOIRE_DECK,
  LUNAR_CYCLES,
  MARKET_CATALOG,
  RELIC_SLOTS,
} from './src/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODULE_ORDER = [
  'src/config.js',
  'src/audio.js',
  'src/state.js',
  'src/combat.js',
  'src/engine.js',
  'src/ai.js',
  'src/renderer.js',
  'src/ui.js',
  'src/main.js',
];

function extractVersion(configSource) {
  const match = configSource.match(/export\s+const\s+VERSION\s*=\s*['"]([^'"]+)['"]/);
  if (!match) {
    throw new Error('Could not locate exported VERSION constant in src/config.js');
  }
  return match[1];
}

function stripModuleSyntax(source, fileLabel) {
  let transformed = source.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
  transformed = transformed.replace(/^\s*import\s+['"][^'"]+['"];?\s*$/gm, '');
  transformed = transformed.replace(/^\s*export\s+(?=(?:const|let|var|function|async\s+function|class)\b)/gm, '');
  transformed = transformed.replace(/^\s*export\s*\{[^}]*\};?\s*$/gm, '');

  return `\n  // --- Module: ${fileLabel} ---\n${transformed.trim()}\n`;
}

function loadEventArtMap(assetsDir) {
  const eventsDir = path.join(assetsDir, 'events');
  const artMap = {};
  if (!fs.existsSync(eventsDir)) return artMap;
  for (const file of fs.readdirSync(eventsDir)) {
    if (!/\.(jpe?g|png|webp)$/i.test(file)) continue;
    const id = file.replace(/\.(jpe?g|png|webp)$/i, '');
    const mime = /\.png$/i.test(file)
      ? 'image/png'
      : /\.webp$/i.test(file)
        ? 'image/webp'
        : 'image/jpeg';
    artMap[id] = toDataUri(path.join(eventsDir, file), mime);
  }
  return artMap;
}

function buildEventTestHtml(version, css, faviconDataUri, eventArtMap = {}) {
  const omenJson = JSON.stringify(DARK_OMEN_DECK);
  const grimoireJson = JSON.stringify(GRIMOIRE_DECK);
  const lunarJson = JSON.stringify(LUNAR_CYCLES);
  const artMapJson = JSON.stringify(eventArtMap);
  const fallbacksJson = JSON.stringify(EVENT_ART_FALLBACKS);

  const testCss = `
    .test-shell { max-width: 1120px; margin: 0 auto; padding: 18px 16px 40px; display: flex; flex-direction: column; gap: 16px; }
    .test-header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; }
    .test-title-group h1 { font-size: 20px; color: var(--gold); letter-spacing: 0.08em; }
    .test-title-group p { font-size: 12px; color: var(--muted); }
    .test-stats-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
    .test-stat-pill { background: var(--bg-panel-dark); border: 2px solid var(--border-pixel); padding: 6px 12px; font-weight: 700; font-size: 13px; }
    .test-stat-pill.hp { color: #ff8a93; border-color: var(--crimson); }
    .test-stat-pill.shards { color: var(--cyan); border-color: var(--cyan); }
    .test-controls { display: flex; flex-wrap: wrap; gap: 8px; }
    .test-controls .pixel-btn { width: auto; padding: 8px 12px; font-size: 11px; }
    .deck-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 10px; }
    .event-card { background: var(--bg-panel-dark); border: 2px solid var(--border-pixel); padding: 10px; display: flex; flex-direction: column; justify-content: space-between; gap: 8px; }
    .event-card.is-omen { border-color: #7d1b24; }
    .event-card.is-grimoire { border-color: #7d6229; }
    .event-card-body { display: flex; gap: 10px; align-items: flex-start; }
    .event-card-thumb { width: 58px; height: 58px; flex-shrink: 0; border: 2px solid var(--border-bright); image-rendering: pixelated; object-fit: cover; background: #09060c; }
    .event-card-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 6px; flex-wrap: wrap; }
    .event-card-title { font-size: 13px; font-weight: 700; color: var(--gold); }
    .event-card-badge { background: #1d152a; border: 1px solid var(--cyan); color: var(--cyan); font-size: 10px; font-weight: 700; padding: 2px 6px; white-space: nowrap; }
    .event-card-text { font-size: 11px; color: var(--bone); }
    .event-card .pixel-btn { padding: 7px 10px; font-size: 11px; }
  `;

  const testScript = `(() => {
    'use strict';
    const DARK_OMEN_DECK = ${omenJson};
    const GRIMOIRE_DECK = ${grimoireJson};
    const LUNAR_CYCLES = ${lunarJson};
    const EVENT_ART = ${artMapJson};
    const EVENT_FALLBACKS = ${fallbacksJson};
    const state = { hp: ${GAME_RULES.MAX_HP}, maxHp: ${GAME_RULES.MAX_HP}, shards: ${GAME_RULES.START_SHARDS}, lang: 'en' };

    function getArt(id) {
      if (EVENT_ART[id]) return EVENT_ART[id];
      const fb = EVENT_FALLBACKS[id];
      return fb && EVENT_ART[fb] ? EVENT_ART[fb] : '';
    }

    const hpPill = document.getElementById('test-hp-pill');
    const shardsPill = document.getElementById('test-shards-pill');
    const omenGrid = document.getElementById('dark-omen-grid');
    const grimoireGrid = document.getElementById('grimoire-grid');
    const lunarGrid = document.getElementById('lunar-grid');
    const modal = document.getElementById('event-modal');
    const modalCard = document.getElementById('event-modal-card');
    const langBtns = Array.from(document.querySelectorAll('.lang-btn'));

    function pick(en, th) {
      return state.lang === 'th' ? (th || en) : en;
    }

    function updateStatsUI() {
      hpPill.textContent = '❤️ HP: ' + state.hp + ' / ' + state.maxHp;
      shardsPill.textContent = '🪙 Shards: ' + state.shards.toLocaleString();
    }

    function triggerCard(card, deckKind) {
      state.hp = Math.max(0, Math.min(state.maxHp, state.hp + (card.hpDelta || 0)));
      state.shards = Math.max(0, state.shards + (card.shardsDelta || 0));
      updateStatsUI();

      const isGrim = deckKind === 'grimoire';
      const icon = isGrim ? '📘' : '🌑';
      const ribbon = isGrim
        ? '<div class="event-deck-ribbon is-grimoire">📘 ' + pick('GRIMOIRE SHRINE', 'คัมภีร์พร GRIMOIRE') + '</div>'
        : '<div class="event-deck-ribbon is-omen">🌑 ' + pick('DARK OMEN', 'คำสาป DARK OMEN') + '</div>';
      const artSrc = getArt(card.id);
      const statusNote = state.hp <= 0
        ? pick('☠️ Test Contender HP reached 0 (Eliminated)!', '☠️ เลือดผู้ทดสอบเหลือ 0 (แพ้ทันที)!')
        : state.shards <= 0
          ? pick('💸 Test Contender Shards reached 0!', '💸 เงินผู้ทดสอบเหลือ 0!')
          : '';

      modalCard.className = 'overlay-card is-full-art ' + (isGrim ? 'card-theme-grimoire' : 'card-theme-omen');
      modalCard.style.removeProperty('--lunar-accent');
      modalCard.innerHTML =
        (artSrc ? '<img src="' + artSrc + '" alt="" class="event-full-art-bg" />' : '') +
        '<div class="event-full-art-scrim"></div>' +
        '<div class="event-full-art-top">' +
          ribbon +
          '<div class="event-full-art-title">' + pick(card.title, card.titleTh) + '</div>' +
        '</div>' +
        '<div class="event-full-art-bottom">' +
          '<p class="event-full-art-desc">' + pick(card.text, card.textTh) + '</p>' +
          '<div class="event-full-art-effect">' + pick(card.effectText, card.effectTextTh) + '</div>' +
          (statusNote ? '<p class="event-full-art-desc" style="color:#ff858d;">' + statusNote + '</p>' : '') +
          '<div class="overlay-actions"><button type="button" id="btn-close-modal" class="pixel-btn ' + (isGrim ? 'gold' : 'primary') + '">' + pick('Continue', 'ตกลง') + '</button></div>' +
        '</div>';

      modal.classList.remove('is-hidden');
      document.getElementById('btn-close-modal').addEventListener('click', () => {
        modal.classList.add('is-hidden');
      });
    }

    function renderDeck(container, deck, deckKind) {
      container.innerHTML = '';
      deck.forEach((card) => {
        const el = document.createElement('div');
        el.className = 'event-card ' + (deckKind === 'grimoire' ? 'is-grimoire' : 'is-omen');
        const artSrc = getArt(card.id);
        const thumbHtml = artSrc ? '<img src="' + artSrc + '" alt="" class="event-card-thumb" width="58" height="58" />' : '';
        el.innerHTML =
          '<div class="event-card-body">' +
            thumbHtml +
            '<div style="flex:1;min-width:0;">' +
              '<div class="event-card-top">' +
                '<div class="event-card-title">' + (deckKind === 'grimoire' ? '📘 ' : '🌑 ') + pick(card.title, card.titleTh) + '</div>' +
                '<span class="event-card-badge">' + pick(card.effectText, card.effectTextTh) + '</span>' +
              '</div>' +
              '<p class="event-card-text" style="margin-top:5px;">' + pick(card.text, card.textTh) + '</p>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="pixel-btn ' + (deckKind === 'grimoire' ? 'gold' : 'primary') + '">' + pick('▶ Trigger Event', '▶ ทดสอบอีเว้น') + '</button>';

        el.querySelector('button').addEventListener('click', () => triggerCard(card, deckKind));
        container.appendChild(el);
      });
    }

    function triggerLunar(ev) {
      const artSrc = getArt('lunar_' + ev.id);
      modalCard.className = 'overlay-card is-full-art card-theme-lunar';
      modalCard.style.setProperty('--lunar-accent', ev.color || '#b45ef0');
      modalCard.innerHTML =
        (artSrc ? '<img src="' + artSrc + '" alt="" class="event-full-art-bg" />' : '') +
        '<div class="event-full-art-scrim"></div>' +
        '<div class="event-full-art-top">' +
          '<div class="event-deck-ribbon is-lunar">☾ ✦ ' + pick('LUNAR CYCLE', 'อีเวนต์ประจำรอบ') + ' ✦ ☽</div>' +
          '<div class="event-full-art-title">' + pick(ev.nameEn.toUpperCase(), ev.nameTh) + '</div>' +
        '</div>' +
        '<div class="event-full-art-bottom">' +
          '<p class="event-full-art-desc">' + pick(ev.descEn, ev.descTh) + '</p>' +
          '<div class="event-full-art-effect">' + pick(ev.shortEn, ev.shortTh) + '</div>' +
          '<div class="overlay-actions"><button type="button" id="btn-close-modal" class="pixel-btn gold">' + pick('Continue', 'ตกลง') + '</button></div>' +
        '</div>';

      modal.classList.remove('is-hidden');
      document.getElementById('btn-close-modal').addEventListener('click', () => {
        modal.classList.add('is-hidden');
      });
    }

    function renderLunar() {
      if (!lunarGrid) return;
      lunarGrid.innerHTML = '';
      LUNAR_CYCLES.forEach((ev) => {
        const el = document.createElement('div');
        el.className = 'event-card';
        el.style.borderColor = ev.color;
        const artSrc = getArt('lunar_' + ev.id);
        const thumbHtml = artSrc ? '<img src="' + artSrc + '" alt="" class="event-card-thumb" width="58" height="58" />' : '';
        el.innerHTML =
          '<div class="event-card-body">' +
            thumbHtml +
            '<div style="flex:1;min-width:0;">' +
              '<div class="event-card-top">' +
                '<div class="event-card-title" style="color:' + ev.color + '">' + ev.icon + ' ' + pick(ev.nameEn, ev.nameTh) + '</div>' +
                '<span class="event-card-badge">' + pick(ev.shortEn, ev.shortTh) + '</span>' +
              '</div>' +
              '<p class="event-card-text" style="margin-top:5px;">' + pick(ev.descEn, ev.descTh) + '</p>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="pixel-btn gold">' + pick('🌙 Preview Lunar Event', '🌙 ดูการ์ด Lunar Event') + '</button>';

        el.querySelector('button').addEventListener('click', () => triggerLunar(ev));
        lunarGrid.appendChild(el);
      });
    }

    function renderAll() {
      renderLunar();
      renderDeck(omenGrid, DARK_OMEN_DECK, 'omen');
      renderDeck(grimoireGrid, GRIMOIRE_DECK, 'grimoire');
      updateStatsUI();
    }

    langBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.lang = btn.dataset.lang === 'th' ? 'th' : 'en';
        langBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.lang === state.lang));
        renderAll();
      });
    });

    document.getElementById('btn-rand-omen').addEventListener('click', () => {
      const c = DARK_OMEN_DECK[Math.floor(Math.random() * DARK_OMEN_DECK.length)];
      triggerCard(c, 'omen');
    });
    document.getElementById('btn-rand-grimoire').addEventListener('click', () => {
      const c = GRIMOIRE_DECK[Math.floor(Math.random() * GRIMOIRE_DECK.length)];
      triggerCard(c, 'grimoire');
    });
    document.getElementById('btn-reset-stats').addEventListener('click', () => {
      state.hp = ${GAME_RULES.MAX_HP};
      state.shards = ${GAME_RULES.START_SHARDS};
      updateStatsUI();
    });

    renderAll();
  })();`;

  return `<!-- Version: ${version} -->
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Cursed Crown — Grimoire Shrine &amp; Dark Omen Event Test (${version})</title>
  <link rel="icon" type="image/jpeg" href="${faviconDataUri}" />
  <style>
${css}
${testCss}
  </style>
</head>
<body>
  <main class="test-shell">
    <section class="pixel-panel test-header">
      <div class="test-title-group">
        <h1>CURSED CROWN — EVENT DECK TESTER (${version})</h1>
        <p>Inspect and trigger every Dark Omen &amp; Grimoire Shrine event card directly.</p>
      </div>
      <div class="test-stats-bar">
        <span id="test-hp-pill" class="test-stat-pill hp">❤️ HP: 20 / 20</span>
        <span id="test-shards-pill" class="test-stat-pill shards">🪙 Shards: 1,500</span>
      </div>
      <div class="test-controls">
        <button type="button" class="lang-btn is-active" data-lang="en">🇬🇧 EN</button>
        <button type="button" class="lang-btn" data-lang="th">🇹🇭 ไทย</button>
        <button type="button" id="btn-rand-omen" class="pixel-btn primary">🎲 Random Dark Omen</button>
        <button type="button" id="btn-rand-grimoire" class="pixel-btn gold">📘 Random Grimoire Shrine</button>
        <button type="button" id="btn-reset-stats" class="pixel-btn secondary">🔄 Reset Stats</button>
      </div>
    </section>

    <section class="pixel-panel">
      <div class="panel-title">
        <span>🌙 Lunar Cycle Events (Every 4–6 Rounds)</span>
        <span>${LUNAR_CYCLES.length} Events</span>
      </div>
      <div id="lunar-grid" class="deck-grid"></div>
    </section>

    <section class="pixel-panel">
      <div class="panel-title">
        <span>🌑 Dark Omen Events (Tiles #2, #17, #33)</span>
        <span>${DARK_OMEN_DECK.length} Cards</span>
      </div>
      <div id="dark-omen-grid" class="deck-grid"></div>
    </section>

    <section class="pixel-panel">
      <div class="panel-title">
        <span>📘 Grimoire Shrine Events (Tiles #7, #22)</span>
        <span>${GRIMOIRE_DECK.length} Cards</span>
      </div>
      <div id="grimoire-grid" class="deck-grid"></div>
    </section>
  </main>

  <div id="event-modal" class="modal-backdrop is-hidden" role="dialog" aria-modal="true">
    <div id="event-modal-card" class="overlay-card"></div>
  </div>

  <script>
${testScript}
  </script>
</body>
</html>
`;
}

function buildMarketTestHtml(version, css, faviconDataUri) {
  const catalogJson = JSON.stringify(MARKET_CATALOG);
  const slotsJson = JSON.stringify(RELIC_SLOTS);
  const rulesJson = JSON.stringify({
    INITIAL_AP_DIE: GAME_RULES.INITIAL_AP_DIE,
    MAX_HP: GAME_RULES.MAX_HP,
    START_SHARDS: GAME_RULES.START_SHARDS,
    MAX_BAG_ITEMS: GAME_RULES.MAX_BAG_ITEMS,
  });

  const marketTestCss = `
    .test-shell { max-width: 1180px; margin: 0 auto; padding: 18px 16px 40px; display: flex; flex-direction: column; gap: 14px; }
    .test-header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; }
    .test-title-group h1 { font-size: 20px; color: var(--gold); letter-spacing: 0.08em; }
    .test-title-group p { font-size: 12px; color: var(--muted); }
    .test-controls { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .test-controls .pixel-btn { width: auto; padding: 8px 12px; font-size: 11px; }
    .status-grid { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .test-stat-pill { background: var(--bg-panel-dark); border: 2px solid var(--border-pixel); padding: 6px 10px; font-weight: 700; font-size: 12px; }
    .test-stat-pill.hp { color: #ff8a93; border-color: var(--crimson); }
    .test-stat-pill.shards { color: var(--cyan); border-color: var(--cyan); }
    .test-stat-pill.ap { color: var(--gold); border-color: var(--gold); }
    .test-stat-pill.buff { color: var(--emerald); border-color: var(--emerald); }
    .ap-face-row { display: inline-flex; align-items: center; gap: 4px; margin-left: 6px; vertical-align: middle; }
    .feedback-banner { background: #140f1c; border: 2px solid var(--border-bright); border-left: 4px solid var(--gold); padding: 8px 12px; font-size: 12px; color: var(--bone); }
    .tier-filter-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .catalog-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 10px; }
    .market-card-box { background: var(--bg-panel-dark); border: 2px solid var(--border-pixel); padding: 12px; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; }
    .market-card-box.is-owned { border-color: var(--gold); }
    .market-card-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
    .market-card-title { font-size: 13px; font-weight: 700; color: var(--gold); }
    .market-card-price { background: #1d152a; border: 1px solid var(--cyan); color: var(--cyan); font-size: 11px; font-weight: 700; padding: 2px 7px; white-space: nowrap; }
    .market-card-meta { font-size: 10px; color: var(--muted); margin-top: 2px; }
    .market-card-effect { font-size: 12px; color: var(--bone); margin-top: 6px; }
    .market-card-box .pixel-btn { padding: 7px 10px; font-size: 11px; }
    .bag-actions-row { display: flex; gap: 6px; }
    .bag-empty-note { color: var(--muted); font-size: 12px; padding: 6px 0; }
  `;

  const marketScript = `(() => {
    'use strict';
    const MARKET_CATALOG = ${catalogJson};
    const RELIC_SLOTS = ${slotsJson};
    const GAME_RULES = ${rulesJson};

    function createInitialState(lang) {
      return {
        lang: lang || 'en',
        viewMode: 'all', // 'all' | 't1' | 't2' | 't3'
        stockEquipIds: null,
        stockConsIds: null,
        hp: 15,
        maxHp: GAME_RULES.MAX_HP,
        shards: GAME_RULES.START_SHARDS,
        currentAp: 3,
        stepRoll: 5,
        baseApDie: [...GAME_RULES.INITIAL_AP_DIE],
        apDie: [...GAME_RULES.INITIAL_AP_DIE],
        relics: { weapon: null, armor: null, talisman: null },
        items: [],
        armorReduction: 0,
        combatRollBonus: 0,
        bonusApPerTurn: 0,
        tollPayDiscount: 0,
        tollEarnBonus: 0,
        upgradeDiscount: 0,
        takeoverDiscount: 0,
        hexDebuffNextEnemy: 0,
        tollWardActive: false,
        angelWardActive: false,
        lastApRoll: null,
        feedbackEn: 'Inspect all 17 Relics & 6 Consumables, or simulate entering Tier 1 / 2 / 3 Dark Markets.',
        feedbackTh: 'ดูอุปกรณ์ 17 ชิ้นและไอเทม 6 ชิ้น หรือกดจำลองสุ่มของเข้าร้าน Dark Market ระดับ 1 / 2 / 3',
      };
    }

    let state = createInitialState('en');

    const titleSub = document.getElementById('market-sub');
    const statusGrid = document.getElementById('status-grid');
    const feedbackBanner = document.getElementById('feedback-banner');
    const equipTitle = document.getElementById('lbl-equip-title');
    const equipCount = document.getElementById('lbl-equip-count');
    const equipGrid = document.getElementById('equipment-grid');
    const consTitle = document.getElementById('lbl-cons-title');
    const consCount = document.getElementById('lbl-cons-count');
    const consGrid = document.getElementById('consumables-grid');
    const bagTitle = document.getElementById('lbl-bag-title');
    const bagCount = document.getElementById('lbl-bag-count');
    const bagGrid = document.getElementById('bag-grid');
    const btnAddShards = document.getElementById('btn-add-shards');
    const btnTakeDmg = document.getElementById('btn-take-dmg');
    const btnRollAp = document.getElementById('btn-roll-ap');
    const btnReset = document.getElementById('btn-reset-market');
    const langBtns = Array.from(document.querySelectorAll('.lang-btn[data-lang]'));
    const tierBtns = Array.from(document.querySelectorAll('[data-tier-view]'));

    function pick(en, th) {
      return state.lang === 'th' ? (th || en) : en;
    }

    function setFeedback(en, th) {
      state.feedbackEn = en;
      state.feedbackTh = th;
    }

    function pickRandom(list, count) {
      const pool = [...list];
      const out = [];
      while (pool.length > 0 && out.length < count) {
        out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      }
      return out;
    }

    function recomputeStats() {
      const r = state.relics;
      const die = [...state.baseApDie].sort((a, b) => a - b);
      if (r.weapon === 'bone_dagger') {
        die[0] += 1;
        die.sort((a, b) => a - b);
      } else if (r.weapon === 'cursed_broadsword') {
        die[die.length - 1] += 1;
        die.sort((a, b) => a - b);
      }
      state.apDie = die;
      state.combatRollBonus = r.weapon === 'abyssal_greatsword' ? 1 : 0;
      state.takeoverDiscount = r.weapon === 'usurpers_blade' ? 0.25 : 0;
      state.armorReduction = r.armor === 'obsidian_plate' ? 2 : r.armor === 'iron_buckler' ? 1 : 0;
      state.tollPayDiscount = r.armor === 'ward_aegis' ? 0.25 : r.armor === 'toll_cloak' ? 0.15 : 0;
      state.bonusApPerTurn = r.talisman === 'crown_of_haste' ? 2 : r.talisman === 'hourglass_charm' ? 1 : 0;
      state.upgradeDiscount = r.talisman === 'builders_seal' ? 0.25 : 0;
      state.tollEarnBonus = r.talisman === 'lords_signet' ? 0.25 : 0;
    }

    function setTierView(mode) {
      state.viewMode = mode;
      tierBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.tierView === mode));
      if (mode === 'all') {
        state.stockEquipIds = null;
        state.stockConsIds = null;
      } else {
        const tier = mode === 't1' ? 1 : mode === 't2' ? 2 : 3;
        const allowed = tier === 1 ? [1] : tier === 2 ? [1, 2] : [2, 3];
        state.stockEquipIds = pickRandom(MARKET_CATALOG.equipment.filter((e) => allowed.includes(e.tier)), 2).map((e) => e.id);
        state.stockConsIds = pickRandom(MARKET_CATALOG.consumables.filter((c) => allowed.includes(c.tier)), 2).map((c) => c.id);
        setFeedback(
          '🎲 Simulated entering Dark Market Tier ' + tier + ' (2 random Relics + 2 random Consumables).',
          '🎲 จำลองเข้า Dark Market ระดับ ' + tier + ' (สุ่มอุปกรณ์ 2 ชิ้น + ไอเทม 2 ชิ้น)'
        );
      }
      renderAll();
    }

    function buyEquipment(eqId) {
      const item = MARKET_CATALOG.equipment.find((e) => e.id === eqId);
      if (!item || state.shards < item.price || state.relics[item.slot] === eqId) return;

      const prevId = state.relics[item.slot];
      const prevMeta = prevId ? MARKET_CATALOG.equipment.find((e) => e.id === prevId) : null;
      state.shards -= item.price;
      state.relics[item.slot] = eqId;
      recomputeStats();

      setFeedback(
        '⚔️ Equipped ' + item.name + ' (-' + item.price + ' 🪙' + (prevMeta ? ', replaced ' + prevMeta.name : '') + '): ' + item.effect,
        '⚔️ สวมใส่ ' + (item.nameTh || item.name) + ' (-' + item.price + ' 🪙' + (prevMeta ? ', ใส่ทับ ' + (prevMeta.nameTh || prevMeta.name) : '') + '): ' + (item.effectTh || item.effect)
      );
      renderAll();
    }

    function buyConsumable(itemId) {
      if (state.items.length >= GAME_RULES.MAX_BAG_ITEMS) return;
      const item = MARKET_CATALOG.consumables.find((c) => c.id === itemId);
      if (!item || state.shards < item.price) return;

      state.shards -= item.price;
      state.items.push(itemId);
      setFeedback(
        '🧪 Added ' + item.name + ' to Relic Bag (-' + item.price + ' 🪙).',
        '🧪 ซื้อ ' + (item.nameTh || item.name) + ' ลงกระเป๋าแล้ว (-' + item.price + ' 🪙)'
      );
      renderAll();
    }

    function useBagItem(idx, opt) {
      if (state.currentAp < 1) return;
      const itemId = state.items[idx];
      if (!itemId) return;

      if (itemId === 'blood_vial') {
        if (state.hp >= state.maxHp) return;
        const before = state.hp;
        state.currentAp -= 1;
        state.items.splice(idx, 1);
        state.hp = Math.min(state.maxHp, state.hp + 5);
        setFeedback('🧪 Used Blood Vial (+' + (state.hp - before) + ' HP, -1 AP).', '🧪 ใช้ Blood Vial (+' + (state.hp - before) + ' HP, -1 AP)');
      } else if (itemId === 'shadow_step') {
        const delta = opt === 'minus' ? -2 : 2;
        const before = state.stepRoll;
        state.currentAp -= 1;
        state.items.splice(idx, 1);
        state.stepRoll = Math.max(1, before + delta);
        setFeedback('👤 Used Shadow Step (' + before + ' -> ' + state.stepRoll + ' steps, -1 AP).', '👤 ใช้ Shadow Step (ระยะเดิน ' + before + ' -> ' + state.stepRoll + ' ช่อง, -1 AP)');
      } else if (itemId === 'hex_scroll') {
        if (state.hexDebuffNextEnemy > 0) return;
        state.currentAp -= 1;
        state.items.splice(idx, 1);
        state.hexDebuffNextEnemy = 2;
        setFeedback('📜 Cast Hex Scroll (Enemy combat roll -2 this turn, -1 AP).', '📜 ร่าย Hex Scroll (แต้มเต๋าศัตรู -2 ในเทิร์นนี้, -1 AP)');
      } else if (itemId === 'toll_ward') {
        if (state.tollWardActive) return;
        state.currentAp -= 1;
        state.items.splice(idx, 1);
        state.tollWardActive = true;
        setFeedback('🛡️ Cast Toll Ward (Next enemy toll -50% this turn, -1 AP).', '🛡️ ใช้ Toll Ward (ลดค่าผ่านทาง 50% ในเทิร์นนี้, -1 AP)');
      } else if (itemId === 'angel_ward') {
        if (state.angelWardActive) return;
        state.currentAp -= 1;
        state.items.splice(idx, 1);
        state.angelWardActive = true;
        setFeedback('🪽 Cast Angel Ward (Next enemy toll 0 🪙 this turn, -1 AP).', '🪽 ใช้ Angel Ward (ยกเว้นค่าผ่านทาง 100% ในเทิร์นนี้, -1 AP)');
      } else if (itemId === 'rift_scroll') {
        state.currentAp -= 1;
        state.items.splice(idx, 1);
        setFeedback('🌀 Used Rift Scroll (Warped to #0 Obsidian Gate, -1 AP).', '🌀 ใช้ Rift Scroll (วาร์ปกลับจุดเริ่มต้น #0 Obsidian Gate, -1 AP)');
      }
      renderAll();
    }

    function renderStatus() {
      const facesHtml = state.apDie.map((f) => '<span class="die-face-chip">' + f + '</span>').join('');
      const slotPills = ['weapon', 'armor', 'talisman'].map((sk) => {
        const sm = RELIC_SLOTS[sk];
        const eq = state.relics[sk] ? MARKET_CATALOG.equipment.find((e) => e.id === state.relics[sk]) : null;
        return '<span class="test-stat-pill ' + (eq ? 'ap' : '') + '">' + sm.icon + ' ' + pick(sm.labelEn, sm.labelTh) + ': ' + (eq ? pick(eq.name, eq.nameTh) : '—') + '</span>';
      }).join('');
      statusGrid.innerHTML =
        '<span class="test-stat-pill hp">❤️ HP: ' + state.hp + '/' + state.maxHp + '</span>' +
        '<span class="test-stat-pill shards">🪙 ' + state.shards.toLocaleString() + '</span>' +
        '<span class="test-stat-pill ap">⚡ AP: ' + state.currentAp + (state.bonusApPerTurn > 0 ? ' (+' + state.bonusApPerTurn + '/turn)' : '') + '</span>' +
        '<span class="test-stat-pill">🦶 Step: ' + state.stepRoll + '</span>' +
        '<span class="test-stat-pill buff">🛡️ -' + state.armorReduction + ' DMG • Toll -' + Math.round(state.tollPayDiscount * 100) + '%</span>' +
        '<div class="test-stat-pill ap">🎲 AP Dice:<span class="ap-face-row">' + facesHtml + '</span></div>' +
        slotPills;

      feedbackBanner.textContent = pick(state.feedbackEn, state.feedbackTh);
    }

    function renderEquipment() {
      const list = state.stockEquipIds
        ? MARKET_CATALOG.equipment.filter((e) => state.stockEquipIds.includes(e.id))
        : MARKET_CATALOG.equipment;
      equipTitle.textContent = pick(
        '⚔️ Relics (3 Slots: Weapon / Armor / Talisman — Overwrites Slot)',
        '⚔️ อุปกรณ์ถาวร (ใส่ได้ช่องละ 1 ชิ้น — ซื้อใหม่ใส่ทับของเดิมทันที)'
      );
      equipCount.textContent = list.length + ' / ' + MARKET_CATALOG.equipment.length + ' Relics';
      equipGrid.innerHTML = '';

      list.forEach((eq) => {
        const sm = RELIC_SLOTS[eq.slot];
        const currentInSlot = state.relics[eq.slot];
        const owned = currentInSlot === eq.id;
        const replacing = currentInSlot && !owned ? MARKET_CATALOG.equipment.find((e) => e.id === currentInSlot) : null;
        const canBuy = !owned && state.shards >= eq.price;
        const card = document.createElement('div');
        card.className = 'market-card-box' + (owned ? ' is-owned' : '');
        const btnLabel = owned
          ? pick('✔ Equipped', '✔ ใส่อยู่แล้ว')
          : replacing
            ? pick('Replace', 'ใส่ทับ') + ' ' + pick(replacing.name, replacing.nameTh) + ' (' + eq.price + ' 🪙)'
            : pick('Equip', 'ซื้อใส่') + ' (' + eq.price + ' 🪙)';

        card.innerHTML =
          '<div>' +
            '<div class="market-card-top">' +
              '<div class="market-card-title">' + sm.icon + ' ' + pick(eq.name, eq.nameTh) + '<span class="tier-tag t' + eq.tier + '">T' + eq.tier + '</span></div>' +
              '<span class="market-card-price">' + eq.price + ' 🪙</span>' +
            '</div>' +
            '<div class="market-card-meta">' + pick(sm.labelEn, sm.labelTh) + ' Slot • Tier ' + eq.tier + '</div>' +
            '<p class="market-card-effect">' + pick(eq.effect, eq.effectTh) + '</p>' +
          '</div>' +
          '<button type="button" class="pixel-btn ' + (canBuy ? 'gold' : 'secondary') + '" ' + (canBuy ? '' : 'disabled') + '>' + btnLabel + '</button>';

        card.querySelector('button').addEventListener('click', () => buyEquipment(eq.id));
        equipGrid.appendChild(card);
      });
    }

    function renderConsumables() {
      const list = state.stockConsIds
        ? MARKET_CATALOG.consumables.filter((c) => state.stockConsIds.includes(c.id))
        : MARKET_CATALOG.consumables;
      const bagFull = state.items.length >= GAME_RULES.MAX_BAG_ITEMS;
      consTitle.textContent = pick('🧪 Consumables (Max 3 in Bag • 1 AP)', '🧪 ไอเทมกดใช้ (พกได้สูงสุด 3 ชิ้น • ใช้ 1 AP)');
      consCount.textContent = list.length + ' / ' + MARKET_CATALOG.consumables.length + ' Items';
      consGrid.innerHTML = '';

      list.forEach((it) => {
        const canBuy = !bagFull && state.shards >= it.price;
        const card = document.createElement('div');
        card.className = 'market-card-box';
        const btnLabel = bagFull
          ? pick('🎒 Bag Full (3/3)', '🎒 กระเป๋าเต็ม (3/3)')
          : pick('🧪 Buy to Bag', '🧪 ซื้อลงกระเป๋า') + ' (' + it.price + ' 🪙)';

        card.innerHTML =
          '<div>' +
            '<div class="market-card-top">' +
              '<div class="market-card-title">🧪 ' + pick(it.name, it.nameTh) + '<span class="tier-tag t' + it.tier + '">T' + it.tier + '</span></div>' +
              '<span class="market-card-price">' + it.price + ' 🪙 • 1 AP</span>' +
            '</div>' +
            '<div class="market-card-meta">Tier ' + it.tier + ' Consumable</div>' +
            '<p class="market-card-effect">' + pick(it.effect, it.effectTh) + '</p>' +
          '</div>' +
          '<button type="button" class="pixel-btn ' + (canBuy ? 'primary' : 'secondary') + '" ' + (canBuy ? '' : 'disabled') + '>' + btnLabel + '</button>';

        card.querySelector('button').addEventListener('click', () => buyConsumable(it.id));
        consGrid.appendChild(card);
      });
    }

    function renderBag() {
      bagTitle.textContent = pick('🎒 Relic Bag (Test Using Consumables)', '🎒 กระเป๋าไอเทม (ทดลองกดใช้ไอเทม)');
      bagCount.textContent = state.items.length + ' / ' + GAME_RULES.MAX_BAG_ITEMS;
      bagGrid.innerHTML = '';

      if (state.items.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'bag-empty-note';
        empty.textContent = pick('Your Relic Bag is empty.', 'กระเป๋าว่างเปล่า');
        bagGrid.appendChild(empty);
        return;
      }

      state.items.forEach((itemId, idx) => {
        const meta = MARKET_CATALOG.consumables.find((c) => c.id === itemId);
        const card = document.createElement('div');
        card.className = 'market-card-box';

        let actionsHtml = '';
        if (itemId === 'blood_vial') {
          const disabled = state.currentAp < 1 || state.hp >= state.maxHp;
          actionsHtml = '<button type="button" class="pixel-btn primary" data-opt="" ' + (disabled ? 'disabled' : '') + '>' + pick('Heal +5 HP', 'ฮีล +5 HP') + '</button>';
        } else if (itemId === 'shadow_step') {
          const disabled = state.currentAp < 1;
          actionsHtml = '<div class="bag-actions-row">' +
            '<button type="button" class="pixel-btn gold" data-opt="minus" ' + (disabled ? 'disabled' : '') + '>-2</button>' +
            '<button type="button" class="pixel-btn gold" data-opt="plus" ' + (disabled ? 'disabled' : '') + '>+2</button></div>';
        } else if (itemId === 'hex_scroll') {
          const active = state.hexDebuffNextEnemy > 0;
          actionsHtml = '<button type="button" class="pixel-btn ' + (active ? 'secondary' : 'primary') + '" data-opt="" ' + (active || state.currentAp < 1 ? 'disabled' : '') + '>' + (active ? pick('Active (-2)', 'ใช้ไปแล้ว (-2)') : pick('Cast (-2)', 'ร่าย (-2)')) + '</button>';
        } else if (itemId === 'toll_ward') {
          const active = state.tollWardActive;
          actionsHtml = '<button type="button" class="pixel-btn ' + (active ? 'secondary' : 'gold') + '" data-opt="" ' + (active || state.currentAp < 1 ? 'disabled' : '') + '>' + (active ? pick('Active (-50%)', 'เปิดใช้อยู่') : pick('Cast (-50% Toll)', 'ลดค่าผ่านทาง 50%')) + '</button>';
        } else if (itemId === 'angel_ward') {
          const active = state.angelWardActive;
          actionsHtml = '<button type="button" class="pixel-btn ' + (active ? 'secondary' : 'gold') + '" data-opt="" ' + (active || state.currentAp < 1 ? 'disabled' : '') + '>' + (active ? pick('Active (0 Toll)', 'เปิดใช้อยู่') : pick('Cast (0 Toll)', 'ยกเว้นค่าผ่านทาง')) + '</button>';
        } else if (itemId === 'rift_scroll') {
          actionsHtml = '<button type="button" class="pixel-btn gold" data-opt="" ' + (state.currentAp < 1 ? 'disabled' : '') + '>' + pick('Warp to #0', 'วาร์ปไป #0') + '</button>';
        }

        card.innerHTML =
          '<div><div class="market-card-top"><div class="market-card-title">🎒 ' + (meta ? pick(meta.name, meta.nameTh) : itemId) + '</div></div>' +
          '<p class="market-card-effect">' + (meta ? pick(meta.effect, meta.effectTh) : '') + '</p></div>' + actionsHtml;
        card.querySelectorAll('button[data-opt]').forEach((btn) => {
          btn.addEventListener('click', () => useBagItem(idx, btn.dataset.opt));
        });
        bagGrid.appendChild(card);
      });
    }

    function renderAll() {
      titleSub.textContent = pick(
        'Inspect all 17 Relics & 6 Consumables across Tier 1 (#12), Tier 2 (#28), and Tier 3 (#36) Dark Markets.',
        'ดูอุปกรณ์ 17 ชิ้นและไอเทม 6 ชิ้น พร้อมจำลองสุ่มของเข้าร้าน Dark Market ระดับ 1 (#12), 2 (#28), 3 (#36)'
      );
      renderStatus();
      renderEquipment();
      renderConsumables();
      renderBag();
    }

    langBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.lang = btn.dataset.lang === 'th' ? 'th' : 'en';
        langBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.lang === state.lang));
        renderAll();
      });
    });

    tierBtns.forEach((btn) => {
      btn.addEventListener('click', () => setTierView(btn.dataset.tierView));
    });

    btnAddShards.addEventListener('click', () => { state.shards += 1000; renderAll(); });
    btnTakeDmg.addEventListener('click', () => { state.hp = Math.max(1, state.hp - 5); renderAll(); });
    btnRollAp.addEventListener('click', () => {
      const rolled = state.apDie[Math.floor(Math.random() * state.apDie.length)];
      state.lastApRoll = rolled;
      state.currentAp = rolled + state.bonusApPerTurn;
      setFeedback(
        '🎲 Rolled AP Die [' + state.apDie.join('][') + '] -> ' + rolled + (state.bonusApPerTurn > 0 ? ' +' + state.bonusApPerTurn + ' Talisman' : '') + ' = ' + state.currentAp + ' AP!',
        '🎲 ทอยเต๋า AP [' + state.apDie.join('][') + '] ออก ' + rolled + (state.bonusApPerTurn > 0 ? ' +' + state.bonusApPerTurn + ' เครื่องราง' : '') + ' = ' + state.currentAp + ' AP!'
      );
      renderAll();
    });
    btnReset.addEventListener('click', () => {
      state = createInitialState(state.lang);
      tierBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.tierView === 'all'));
      renderAll();
    });

    renderAll();
  })();`;

  return `<!-- Version: ${version} -->
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Cursed Crown — Tiered Dark Market Tester (${version})</title>
  <link rel="icon" type="image/jpeg" href="${faviconDataUri}" />
  <style>
${css}
${marketTestCss}
  </style>
</head>
<body>
  <main class="test-shell">
    <section class="pixel-panel test-header">
      <div class="test-title-group">
        <h1>CURSED CROWN — TIERED DARK MARKET TESTER (${version})</h1>
        <p id="market-sub">Inspect all 17 Relics &amp; 6 Consumables across Tier 1 (#12), Tier 2 (#28), and Tier 3 (#36) Dark Markets.</p>
      </div>
      <div class="test-controls">
        <button type="button" class="lang-btn is-active" data-lang="en">🇬🇧 EN</button>
        <button type="button" class="lang-btn" data-lang="th">🇹🇭 ไทย</button>
        <button type="button" id="btn-add-shards" class="pixel-btn gold">🪙 +1,000</button>
        <button type="button" id="btn-take-dmg" class="pixel-btn primary">🩸 -5 HP</button>
        <button type="button" id="btn-roll-ap" class="pixel-btn gold">🎲 Roll AP</button>
        <button type="button" id="btn-reset-market" class="pixel-btn secondary">🔄 Reset</button>
      </div>
    </section>

    <section class="pixel-panel" style="display:flex;flex-direction:column;gap:10px;">
      <div class="tier-filter-row">
        <button type="button" class="lang-btn is-active" data-tier-view="all">📦 All Catalog (23)</button>
        <button type="button" class="lang-btn" data-tier-view="t1">🎲 Sim Tier 1 (#12)</button>
        <button type="button" class="lang-btn" data-tier-view="t2">🎲 Sim Tier 2 (#28)</button>
        <button type="button" class="lang-btn" data-tier-view="t3">🎲 Sim Tier 3 (#36)</button>
      </div>
      <div id="status-grid" class="status-grid"></div>
      <div id="feedback-banner" class="feedback-banner"></div>
    </section>

    <section class="pixel-panel">
      <div class="panel-title">
        <span id="lbl-equip-title">⚔️ Relics</span>
        <span id="lbl-equip-count"></span>
      </div>
      <div id="equipment-grid" class="catalog-grid"></div>
    </section>

    <section class="pixel-panel">
      <div class="panel-title">
        <span id="lbl-cons-title">🧪 Consumables</span>
        <span id="lbl-cons-count"></span>
      </div>
      <div id="consumables-grid" class="catalog-grid"></div>
    </section>

    <section class="pixel-panel">
      <div class="panel-title">
        <span id="lbl-bag-title">🎒 Relic Bag</span>
        <span id="lbl-bag-count"></span>
      </div>
      <div id="bag-grid" class="catalog-grid"></div>
    </section>
  </main>

  <script>
${marketScript}
  </script>
</body>
</html>
`;
}

function toDataUri(filePath, mimeType = 'image/png') {
  const b64 = fs.readFileSync(filePath).toString('base64');
  return `data:${mimeType};base64,${b64}`;
}

function build() {
  const assetsDir = path.join(__dirname, 'assets');
  const faviconDataUri = toDataUri(path.join(assetsDir, 'favicon.jpeg'), 'image/jpeg');
  const customLogoDataUri = toDataUri(path.join(assetsDir, 'logo.jpeg'), 'image/jpeg');
  const boardMapDataUri = toDataUri(path.join(assetsDir, 'board_map.jpeg'), 'image/jpeg');
  const eventArtMap = loadEventArtMap(assetsDir);

  const configPath = path.join(__dirname, 'src/config.js');
  const configSource = fs.readFileSync(configPath, 'utf8');
  const version = extractVersion(configSource);

  const bundledModules = MODULE_ORDER.map((relPath) => {
    const absPath = path.join(__dirname, relPath);
    const content = fs.readFileSync(absPath, 'utf8');
    return stripModuleSyntax(content, relPath);
  }).join('\n');

  const eventArtInjection = `  window.__CURSED_CROWN_EVENT_ART__ = ${JSON.stringify(eventArtMap)};\n`;
  const wrappedJs = `(() => {\n  'use strict';\n${eventArtInjection}${bundledModules}\n})();`;

  const indexHtmlPath = path.join(__dirname, 'index.html');
  const cssPath = path.join(__dirname, 'css/styles.css');

  let html = fs.readFileSync(indexHtmlPath, 'utf8');
  const css = fs.readFileSync(cssPath, 'utf8');

  html = html.replace(/assets\/favicon\.jpeg/g, () => faviconDataUri);
  html = html.replace(/assets\/logo\.jpeg/g, () => customLogoDataUri);
  html = html.replace(/assets\/board_map\.jpeg/g, () => boardMapDataUri);

  const linkRegex = /<link\s+rel=["']stylesheet["']\s+href=["']css\/styles\.css["']\s*\/?>/i;
  if (!linkRegex.test(html)) {
    throw new Error('Expected <link rel="stylesheet" href="css/styles.css"> in index.html');
  }
  html = html.replace(linkRegex, () => `<style>\n${css}\n  </style>`);

  const scriptRegex = /<script\s+type=["']module["']\s+src=["']src\/main\.js["']\s*><\/script>/i;
  if (!scriptRegex.test(html)) {
    throw new Error('Expected <script type="module" src="src/main.js"></script> in index.html');
  }
  html = html.replace(scriptRegex, () => `<script>\n${wrappedJs}\n  </script>`);

  const finalHtml = `<!-- Version: ${version} -->\n${html}`;

  const distDir = path.join(__dirname, 'dist');
  if (!fs.existsSync(distDir)) {
    fs.mkdirSync(distDir, { recursive: true });
  }

  const indexOutPath = path.join(distDir, 'index.html');
  fs.writeFileSync(indexOutPath, finalHtml, 'utf8');
  console.log(`Built ${path.relative(__dirname, indexOutPath)} (${version}, ${(Buffer.byteLength(finalHtml, 'utf8') / 1024).toFixed(1)} KB)`);

  const testOutPath = path.join(distDir, 'test-events.html');
  const testHtml = buildEventTestHtml(version, css, faviconDataUri, eventArtMap);
  fs.writeFileSync(testOutPath, testHtml, 'utf8');
  console.log(`Built ${path.relative(__dirname, testOutPath)} (${version}, ${(Buffer.byteLength(testHtml, 'utf8') / 1024).toFixed(1)} KB)`);

  const marketOutPath = path.join(distDir, 'test-market.html');
  const marketHtml = buildMarketTestHtml(version, css, faviconDataUri);
  fs.writeFileSync(marketOutPath, marketHtml, 'utf8');
  console.log(`Built ${path.relative(__dirname, marketOutPath)} (${version}, ${(Buffer.byteLength(marketHtml, 'utf8') / 1024).toFixed(1)} KB)`);
}

build();
