# 👑 Cursed Crown (`v1.21.0`)

A 100% offline, zero-dependency **16-Bit Dark Fantasy Monopoly** HTML5 browser game built with Modular Vanilla JavaScript, HTML5 Canvas, procedural Web Audio 16-bit soundtrack/SFX, and a single-file release bundler.

Full bilingual support: **English (`🇬🇧 EN`)** and **Thai (`🇹🇭 ไทย`)** — including all 40 board tiles, 8 color groups, 4 monster zones, 17 relics, 6 consumables, 28 event cards, 5 Lunar Cycle events, and 8 Dark Lords.

---

## ✨ Key Features

- **40-Tile Gothic Board (`880×880` HiDPI Canvas):** Hand-painted 16-bit parchment map backdrop, blinking active-player token spotlight, and clickable **Tile Inspector** (1-line-per-level toll breakdown).
- **3-Step Match Setup & Reverse-Order Draft:**
  1. Toggle **⚔️ Lord Traits (ON/OFF)** and **🌙 Lunar Events (ON/OFF)**, configure 2–4 contenders (Human / AI Bot / Off) with custom names.
  2. Animated **Turn Order Shuffle** (`#1 → #N`).
  3. **Reverse-Order Character Draft** (Last player picks first → `#1` picks last; AI bots auto-draft) with full stat/dice/relic preview & confirmation.
- **8 Selectable Dark Fantasy Lords (Asymmetric Playstyles when Lord Traits = ON):**
  1. **Crimson Knight (`lord_0`):** `26/26 HP` (+6) • ✖ Bag holds only 1 item
  2. **Necro Sovereign (`lord_1`):** AP Dice `[2,2,3,3,4,4]` • ✖ Fragile `13/13 HP` (-7)
  3. **Plague Weaver (`lord_2`):** Starts with Iron Buckler & Blood Vial • ✖ Weapon slot locked
  4. **Shadow Monarch (`lord_3`):** Starts with `1,500 🪙` (+500) • ✖ Dark Market +30% prices
  5. **Abyssal Witch (`lord_4`):** Starts with Hourglass Charm (+1 AP/turn) • ✖ Armor slot locked
  6. **Ember Demon (`lord_5`):** Starts with Bone Dagger & `+100 🪙` Duel win bonus • ✖ Weapon slot only (Armor & Talisman locked)
  7. **Frost Wraith (`lord_6`):** Swift Step Dice `2–9` • ✖ Realm upgrades cost +25%
  8. **Rose Vampire (`lord_7`):** Pass Start heals `+2 HP` & starts with Shadow Step • ✖ Pass Start grants `120 🪙` (instead of `200 🪙`)
- **Asymmetric Dual Dice & Action Economy:**
  - **Step Die (Purple):** `1–8` (or `2–9` for Frost Wraith).
  - **AP Die (Crimson):** `[1,2,2,3,3,4]` (upgradable via relics) for Combat, Upgrade (`1 AP`), Mend (`2 AP → +1 HP`), Use Item (`1 AP`), and **TIE Combat Rematch (`1 AP`)**.
- **16-Bit SNES RPG Combat Arena:** Animated mini battle stage (idle bob, lunge/slash, hit-flash knockback, tie clash sparks, KO dissolve, live HP bars, floating damage/heal/coin popups, Hex & Frenzy auras, and synced Web Audio `slash`/`clash` SFX).
- **Late-Game HP Tension:** Rival Shrines Lv.3–4 drain `-1 HP`, Citadels Lv.5 drain `-2 HP`, Blood Moon adds `-1 HP` on enemy tiles, and passing Start grants `0 HP` by default.
- **Tiered Dark Market & 3 Relic Slots:** 17 Relics (Weapon / Armor / Talisman) and 6 Consumables across Tier 1 (`#12`), Tier 2 (`#28`), and Tier 3 (`#36`) Markets.
- **33 Dedicated 16-Bit Event Artworks (`assets/events/*.jpeg`):**
  - 14 Dark Omen cards (`14/14`)
  - 14 Grimoire Shrine cards (`14/14`)
  - 5 Lunar Cycle events (`5/5`, triggering every 4–6 rounds)
- **Win Conditions:** Complete **3 Color Sets** (Triple Color Monopoly with `2/3` Match-Point Alert) OR be the **Last Dark Lord Standing**, celebrated with an animated **Royal Coronation Victory Screen** & Final Standings table.
- **Quality of Life:** AI Speed toggle (`⏩ 1× / ⏩ 2×`), 1-page bilingual Rules Guide (`❓`), itemized Blood Pact auto-sell report, and Web Audio Gothic Cathedral BGM + 16-bit SFX.

---

## 🛠️ Development & Build

No `npm install` or external packages required — uses Node.js built-in modules (`fs`, `path`) only.

```bash
# Build all standalone offline HTML release bundles into /dist/
node build.js
```

### Build Outputs (`/dist/`)
| File | Description |
| :--- | :--- |
| `dist/index.html` | Standalone single-file game bundle (double-click to play offline or deploy to Cloudflare Pages / static hosts) |
| `dist/test-events.html` | Interactive tester for all 28 Event Cards & 5 Lunar Cycle Events |
| `dist/test-market.html` | Interactive tester for all 17 Relics, 6 Consumables, and Tier 1–3 Market rolls |

---

## ☁️ Deploying to Cloudflare Pages

1. Push this repository to GitHub / GitLab.
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, select the repository.
3. Configure Build Settings:
   - **Framework preset:** `None`
   - **Build command:** `node build.js`
   - **Build output directory:** `dist`
4. Click **Save and Deploy**. Cloudflare Pages will automatically serve `dist/index.html` at the root URL (`/`), plus `/test-events.html` and `/test-market.html`.

---

## 📁 Project Architecture (For Maintainers & AI Context)

```text
Cursed-Crown/
├── index.html          # Main HTML shell & modals
├── build.js            # Zero-dependency bundler (strips ES6 import/export -> single IIFE)
├── package.json        # Semantic version source (kept in sync with src/config.js VERSION)
├── css/
│   └── styles.css      # Full UI theme, animations, battle stage, victory screen
├── assets/
│   ├── favicon.jpeg    # Embedded as Base64 by build.js
│   ├── logo.jpeg       # Title screen hero art (embedded)
│   ├── board_map.jpeg  # 656x656 parchment center map (embedded)
│   └── events/*.jpeg   # 33x 256x256 16-bit event & lunar artworks (auto-embedded)
└── src/
    ├── config.js       # VERSION, GAME_RULES, BOARD_TILES (40), MONSTER_ZONES (4),
    │                   # COLOR_GROUPS (8), MARKET_CATALOG (17+6), LORD_AVATARS (8),
    │                   # DARK_OMEN_DECK (14), GRIMOIRE_DECK (14), LUNAR_CYCLES (5)
    ├── audio.js        # Procedural Web Audio Gothic BGM & 16-bit SFX (incl. slash/clash)
    ├── state.js        # gameState, initGameState, localization helpers, trait & toll math,
    │                   # elimination permanence & victory checks
    ├── combat.js       # Monster & Duel combat, TIE rematch AP cost (1 AP), anim telemetry
    ├── engine.js       # Turn loop, dice/march animations, Blood Pact, Dark Market, Lunar Cycle
    ├── ai.js           # AI decision engine (respects locked slots, bag caps, AP rematch, 1x/2x)
    ├── renderer.js     # 880x880 HiDPI Canvas board renderer, 16x16 pixel sprites & stone dice
    ├── ui.js           # 3-step Setup/Draft, Roster, HUD, Inspector, Battle Stage, Victory Screen
    └── main.js         # Entry point (initUI)
```

### Important Engineering Rules
- **Single-File Bundler (`build.js`):** Concatenates `src/` modules in `MODULE_ORDER` (`config → audio → state → combat → engine → ai → renderer → ui → main`) by stripping `import`/`export` into one IIFE. **Never declare duplicate top-level identifiers across `src/*.js` files.**
- **Strict Versioning:** Keep `package.json` `"version"` and `src/config.js` `export const VERSION = 'vX.Y.Z'` in sync. Every `/dist/*.html` output starts with `<!-- Version: vX.Y.Z -->` on line 1.
- **Verification:** After any change, run `node build.js` and validate JavaScript syntax inside all `/dist/*.html` files.
- **Current Visual Note:** `v1.21.0` adds a `HYBRID GOTHIC CREST THEME (v1.21.0)` block at the bottom of `css/styles.css` (rounded corners + gold SVG corner filigree). To revert to the earlier sharp 16-bit Obsidian Iron look, simply remove that bottom theme block in `css/styles.css` and rebuild.
