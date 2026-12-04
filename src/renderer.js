import { BOARD_TILES, COLOR_GROUPS, MONSTER_ZONES, PALETTE } from './config.js';
import {
  gameState,
  getActiveLunarEvent,
  getActivePlayer,
  getTileCurrentToll,
  getTileShortName,
  hasCompleteColorSet,
  t,
} from './state.js';

export const BOARD_SIZE = 880;
const CORNER = 112;
const INNER_SPAN = BOARD_SIZE - CORNER * 2; // 656
const TILE_COUNT_PER_SIDE = 9;
const TILE_STEP = INNER_SPAN / TILE_COUNT_PER_SIDE;

// 8x8 pixel-art bitmaps (1 = primary color, 2 = secondary/highlight, 3 = dark detail)
const PIXEL_SPRITES = {
  skull: [
    '..1111..',
    '.111111.',
    '11311311',
    '11311311',
    '11122111',
    '.111111.',
    '..1313..',
    '..1313..',
  ],
  crown: [
    '........',
    '1..22..1',
    '11.11.11',
    '12111121',
    '11122111',
    '11111111',
    '22222222',
    '........',
  ],
  sword: [
    '......21',
    '.....212',
    '....212.',
    '.2.212..',
    '..212...',
    '..13....',
    '.1..2...',
    '3.......',
  ],
  bars: [
    '22222222',
    '1.1..1.1',
    '1.1..1.1',
    '1.2222.1',
    '1.1..1.1',
    '1.1..1.1',
    '1.1..1.1',
    '22222222',
  ],
  flame: [
    '...2....',
    '..212...',
    '..1212..',
    '.121121.',
    '.112211.',
    '.111111.',
    '..3333..',
    '.333333.',
  ],
  portal: [
    '..2222..',
    '.211112.',
    '21322312',
    '21233212',
    '21233212',
    '21322312',
    '.211112.',
    '..2222..',
  ],
  book: [
    '.222222.',
    '21111112',
    '21222112',
    '21232112',
    '21222112',
    '21111112',
    '23333332',
    '.222222.',
  ],
  omen_moon: [
    '..1111..',
    '.122111.',
    '122..311',
    '12..2.11',
    '12..2.11',
    '122..311',
    '.122111.',
    '..1111..',
  ],
  coin: [
    '..2222..',
    '.211112.',
    '21122112',
    '21211212',
    '21211212',
    '21122112',
    '.211112.',
    '..2222..',
  ],
  altar: [
    '...11...',
    '..1221..',
    '.211112.',
    '..2112..',
    '...22...',
    '..2332..',
    '.223322.',
    '22222222',
  ],
  dice_pit: [
    '.222222.',
    '21111112',
    '21211212',
    '21133112',
    '21133112',
    '21211212',
    '21111112',
    '.222222.',
  ],
  potion: [
    '...22...',
    '...11...',
    '..2112..',
    '.211112.',
    '21122112',
    '21111112',
    '21111112',
    '.222222.',
  ],
  arch: [
    '..2222..',
    '.211112.',
    '21333312',
    '21322312',
    '21322312',
    '21333312',
    '21333312',
    '22....22',
  ],
  knight: [
    '..1111..',
    '.122221.',
    '.131131.',
    '.111111.',
    '..1221..',
    '.111111.',
    '.1.11.1.',
    '.2....2.',
  ],
  lord_0: [
    '2......2',
    '21....12',
    '.112211.',
    '.131131.',
    '.111111.',
    '..1221..',
    '.111111.',
    '.2....2.',
  ],
  lord_1: [
    '..1111..',
    '.112211.',
    '11333311',
    '11233211',
    '11333311',
    '.112211.',
    '.131131.',
    '1......1',
  ],
  lord_2: [
    '..1111..',
    '.111111.',
    '11233211',
    '11222221',
    '.1133222',
    '..1111..',
    '.112211.',
    '.1....1.',
  ],
  lord_3: [
    '2..22..2',
    '12.11.21',
    '11122111',
    '.131131.',
    '.112211.',
    '..1111..',
    '.121121.',
    '2......2',
  ],
  // Abyssal Witch (pointed hat + glowing eyes)
  lord_4: [
    '...11...',
    '..1111..',
    '.112211.',
    '11111111',
    '.123321.',
    '..1111..',
    '.112211.',
    '1......1',
  ],
  // Ember Demon (curved horns + fiery maw)
  lord_5: [
    '22....22',
    '211..112',
    '.111111.',
    '11211211',
    '11133111',
    '.123321.',
    '.111111.',
    '2..11..2',
  ],
  // Frost Wraith (spectral crown + floating shroud)
  lord_6: [
    '.2.22.2.',
    '..1221..',
    '.111111.',
    '.132231.',
    '.111111.',
    '11211211',
    '1.1111.1',
    '..1..1..',
  ],
  // Rose Vampire (high noble collar + fangs)
  lord_7: [
    '1..11..1',
    '11122111',
    '11311311',
    '11111111',
    '.121121.',
    '.112211.',
    '..1111..',
    '.2.11.2.',
  ],
  monster_z1: [
    '..1111..',
    '.111111.',
    '11311311',
    '11211211',
    '.111111.',
    '.131313.',
    '..1313..',
    '..2..2..',
  ],
  monster_z2: [
    '2......2',
    '21111112',
    '11211211',
    '11311311',
    '11122111',
    '.133331.',
    '.121121.',
    '3......3',
  ],
  monster_z3: [
    '2.1111.2',
    '21122112',
    '11311311',
    '1.1111.1',
    '..1221..',
    '.111111.',
    '3.1..1.3',
    '..2..2..',
  ],
  monster_z4: [
    '2.2222.2',
    '22111122',
    '.111111.',
    '11233211',
    '11311311',
    '.112211.',
    '.313313.',
    '3......3',
  ],
  shrine: [
    '...22...',
    '..2112..',
    '..1221..',
    '.111111.',
    '.132231.',
    '.113311.',
    '21133112',
    '22222222',
  ],
  citadel: [
    '2.2..2.2',
    '12122121',
    '11111111',
    '13122131',
    '11111111',
    '12333321',
    '11322311',
    '22222222',
  ],
};

const spriteUriCache = new Map();

// 16x16 true pixel-art cracked obsidian stone die base
// '.' = transparent, 'O' = outer black outline, 'H' = top-left highlight,
// 'B' = main dark stone, 'S' = shaded stone, 'C' = stone crack, 'D' = deep bevel
const PIXEL_DIE_BASE = [
  '..OOOOOOOOOOOO..',
  '.OHHHHHHHHHHHSO.',
  'OHBBBBBBBBBBBSDO',
  'OHBCBBBBBBBBBSDO',
  'OHBBCCBBBBBBBSDO',
  'OHBBBBBBBBBBBSDO',
  'OHBBBBBBBBBBBSDO',
  'OHBBBBBBBBBBBSDO',
  'OHBBBBBBBBCCBSDO',
  'OHBBBBBBBBBCBSDO',
  'OHBBBBBBBBBBBSDO',
  'OHBBBBBBBBBBBSDO',
  'OSBBBBBBBBBBBSDO',
  'ODSSSSSSSSSSSSDO',
  '.ODDDDDDDDDDDDO.',
  '..OOOOOOOOOOOO..',
];

const PIXEL_DIE_THEMES = {
  arcane: {
    stone: {
      O: '#050408',
      H: '#443b57',
      B: '#252031',
      S: '#171321',
      C: '#0e0b14',
      D: '#0d0a13',
    },
    pipHalo: '#5e1d8c',
    pipCore: '#d866ff',
    pipHot: '#fde6ff',
    idleDark: '#73389e',
    idleLight: '#b45ef0',
  },
  crimson: {
    stone: {
      O: '#080305',
      H: '#5c333f',
      B: '#2b161d',
      S: '#1c0d12',
      C: '#11070a',
      D: '#0f0609',
    },
    pipHalo: '#8a1226',
    pipCore: '#ff3b57',
    pipHot: '#ffe3e8',
    idleDark: '#8f2235',
    idleLight: '#eb4d65',
  },
};

// 3x3 pip anchor coordinates (top-left of 2x2 pip cluster inside 16x16 grid)
const DIE_PIP_COORDS = [
  [3, 3],
  [7, 3],
  [11, 3],
  [3, 7],
  [7, 7],
  [11, 7],
  [3, 11],
  [7, 11],
  [11, 11],
];

const DIE_PIP_MAP = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
  7: [0, 2, 3, 4, 5, 6, 8],
  8: [0, 1, 2, 3, 5, 6, 7, 8],
  9: [0, 1, 2, 3, 4, 5, 6, 7, 8],
};

export function getPixelDieDataUri(val, scale = 4, themeKey = 'arcane') {
  if (typeof document === 'undefined') return '';
  const theme = PIXEL_DIE_THEMES[themeKey] || PIXEL_DIE_THEMES.arcane;
  const key = `pixel_die_${themeKey}_${val === null || val === undefined ? 'idle' : val}_${scale}`;
  if (spriteUriCache.has(key)) return spriteUriCache.get(key);

  const size = 16;
  const off = document.createElement('canvas');
  off.width = size * scale;
  off.height = size * scale;
  const ctx = off.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Draw cracked obsidian stone body
  for (let y = 0; y < size; y++) {
    const row = PIXEL_DIE_BASE[y];
    for (let x = 0; x < size; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      ctx.fillStyle = theme.stone[ch] || theme.stone.B;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }

  const num = Number(val);
  const pips = DIE_PIP_MAP[num];
  if (pips) {
    // Draw glowing pixel pips (2x2 core with subtle 1px halo)
    for (const idx of pips) {
      const [px, py] = DIE_PIP_COORDS[idx];
      ctx.fillStyle = theme.pipHalo;
      ctx.fillRect(px * scale, (py - 1) * scale, 2 * scale, scale);
      ctx.fillRect(px * scale, (py + 2) * scale, 2 * scale, scale);
      ctx.fillRect((px - 1) * scale, py * scale, scale, 2 * scale);
      ctx.fillRect((px + 2) * scale, py * scale, scale, 2 * scale);
      ctx.fillStyle = theme.pipCore;
      ctx.fillRect(px * scale, py * scale, 2 * scale, 2 * scale);
      ctx.fillStyle = theme.pipHot;
      ctx.fillRect(px * scale, py * scale, scale, scale);
    }
  } else {
    // Idle rune mark
    ctx.fillStyle = theme.idleDark;
    ctx.fillRect(5 * scale, 7 * scale, 6 * scale, 2 * scale);
    ctx.fillStyle = theme.idleLight;
    ctx.fillRect(6 * scale, 7 * scale, 4 * scale, scale);
  }

  const uri = off.toDataURL('image/png');
  spriteUriCache.set(key, uri);
  return uri;
}

export function getPlayerSpriteKey(playerIndex) {
  if (typeof playerIndex === 'string' && PIXEL_SPRITES[playerIndex]) {
    return playerIndex;
  }
  const idx = Number(playerIndex);
  if (!Number.isInteger(idx) || idx < 0) return 'knight';
  const key = `lord_${idx % 8}`;
  return PIXEL_SPRITES[key] ? key : 'knight';
}

export function getMonsterSpriteKey(zone) {
  const z = Number(zone) || 1;
  const key = `monster_z${z}`;
  return PIXEL_SPRITES[key] ? key : 'skull';
}

export function getPlayerSpriteConfig(player) {
  const spriteKey =
    player && player.avatarId && PIXEL_SPRITES[player.avatarId]
      ? player.avatarId
      : getPlayerSpriteKey(player ? player.id : 0);
  return {
    spriteKey,
    colors: {
      '1': (player && player.color) || PALETTE.crimson,
      '2': (player && player.accent) || PALETTE.bone,
      '3': PALETTE.obsidian,
    },
  };
}

export function getMonsterSpriteConfig(zone) {
  const z = Number(zone) || 1;
  const zoneInfo = MONSTER_ZONES[z];
  return {
    spriteKey: getMonsterSpriteKey(z),
    colors: {
      '1': PALETTE.bone,
      '2': zoneInfo ? zoneInfo.color : PALETTE.crimson,
      '3': PALETTE.obsidian,
    },
  };
}

export function getOmenSpriteConfig(tile) {
  const isGrimoire = Boolean(tile && tile.name && tile.name.includes('Grimoire'));
  if (isGrimoire) {
    return {
      spriteKey: 'book',
      colors: {
        '1': PALETTE.soulCyan,
        '2': PALETTE.gold,
        '3': PALETTE.obsidian,
      },
    };
  }
  return {
    spriteKey: 'omen_moon',
    colors: {
      '1': PALETTE.crimson,
      '2': '#ffb3c1',
      '3': '#7b2cbf',
    },
  };
}

export function getSpecialTileSpriteConfig(tile) {
  if (tile && tile.type === 'altar') {
    return {
      spriteKey: 'altar',
      colors: {
        '1': PALETTE.crimson,
        '2': PALETTE.gold,
        '3': PALETTE.obsidian,
      },
    };
  }
  if (tile && tile.type === 'pit') {
    return {
      spriteKey: 'dice_pit',
      colors: {
        '1': '#7b2cbf',
        '2': PALETTE.soulCyan,
        '3': PALETTE.gold,
      },
    };
  }
  return null;
}

export function getSpriteDataUri(spriteKey, colors, pixelSize = 3) {
  if (typeof document === 'undefined' || !PIXEL_SPRITES[spriteKey]) return '';
  const safeColors = colors || {};
  const cacheKey = `${spriteKey}|${pixelSize}|${safeColors['1'] || ''}|${safeColors['2'] || ''}|${safeColors['3'] || ''}`;
  if (spriteUriCache.has(cacheKey)) {
    return spriteUriCache.get(cacheKey);
  }

  const size = 8 * pixelSize;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;
  drawSprite(ctx, spriteKey, 0, 0, pixelSize, safeColors);
  const uri = canvas.toDataURL('image/png');
  spriteUriCache.set(cacheKey, uri);
  return uri;
}

function drawSprite(ctx, spriteKey, x, y, pixelSize, colors) {
  const rows = PIXEL_SPRITES[spriteKey];
  if (!rows) return;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.') continue;
      ctx.fillStyle = colors[ch] || PALETTE.bone;
      ctx.fillRect(
        Math.round(x + c * pixelSize),
        Math.round(y + r * pixelSize),
        pixelSize,
        pixelSize
      );
    }
  }
}

export function getTileRect(index) {
  if (index === 0) {
    return { id: 0, x: BOARD_SIZE - CORNER, y: BOARD_SIZE - CORNER, w: CORNER, h: CORNER, side: 'corner' };
  }
  if (index >= 1 && index <= 9) {
    const x1 = Math.round(BOARD_SIZE - CORNER - index * TILE_STEP);
    const x2 = Math.round(BOARD_SIZE - CORNER - (index - 1) * TILE_STEP);
    return { id: index, x: x1, y: BOARD_SIZE - CORNER, w: x2 - x1, h: CORNER, side: 'bottom' };
  }
  if (index === 10) {
    return { id: 10, x: 0, y: BOARD_SIZE - CORNER, w: CORNER, h: CORNER, side: 'corner' };
  }
  if (index >= 11 && index <= 19) {
    const offset = index - 10;
    const y1 = Math.round(BOARD_SIZE - CORNER - offset * TILE_STEP);
    const y2 = Math.round(BOARD_SIZE - CORNER - (offset - 1) * TILE_STEP);
    return { id: index, x: 0, y: y1, w: CORNER, h: y2 - y1, side: 'left' };
  }
  if (index === 20) {
    return { id: 20, x: 0, y: 0, w: CORNER, h: CORNER, side: 'corner' };
  }
  if (index >= 21 && index <= 29) {
    const offset = index - 21;
    const x1 = Math.round(CORNER + offset * TILE_STEP);
    const x2 = Math.round(CORNER + (offset + 1) * TILE_STEP);
    return { id: index, x: x1, y: 0, w: x2 - x1, h: CORNER, side: 'top' };
  }
  if (index === 30) {
    return { id: 30, x: BOARD_SIZE - CORNER, y: 0, w: CORNER, h: CORNER, side: 'corner' };
  }
  // 31..39
  const offset = index - 31;
  const y1 = Math.round(CORNER + offset * TILE_STEP);
  const y2 = Math.round(CORNER + (offset + 1) * TILE_STEP);
  return { id: index, x: BOARD_SIZE - CORNER, y: y1, w: CORNER, h: y2 - y1, side: 'right' };
}

export function getTileAtCanvasPos(canvasX, canvasY) {
  for (let i = 0; i < BOARD_TILES.length; i++) {
    const r = getTileRect(i);
    if (canvasX >= r.x && canvasX <= r.x + r.w && canvasY >= r.y && canvasY <= r.y + r.h) {
      return i;
    }
  }
  return null;
}

const TILE_LABEL_FONT = '700 10.5px ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const TILE_CORNER_FONT = '700 11px ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const TILE_META_FONT = '700 9.5px ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

function drawOutlinedText(ctx, text, x, y, maxWidth = undefined) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.strokeStyle = 'rgba(6, 4, 10, 0.94)';
  ctx.lineWidth = 2.8;
  if (maxWidth !== undefined) {
    ctx.strokeText(text, x, y, maxWidth);
    ctx.fillText(text, x, y, maxWidth);
  } else {
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
  }
  ctx.restore();
}

function drawWrappedText(ctx, text, cx, startY, maxWidth, lineHeight) {
  const words = text.split(' ');
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  const visible = lines.slice(0, 2);
  visible.forEach((line, idx) => {
    drawOutlinedText(ctx, line, cx, startY + idx * lineHeight, maxWidth);
  });
}

function drawTileBuildings(ctx, rect, level) {
  if (level === 5) {
    const citadelColors = { '1': PALETTE.crimson, '2': PALETTE.gold, '3': PALETTE.obsidian };
    const crownColors = { '1': PALETTE.gold, '2': '#fff3b0', '3': PALETTE.obsidian };
    let cx = rect.x + Math.round(rect.w / 2) - 8;
    let cy = rect.y + 1;
    let crownX = cx + 18;
    let crownY = cy + 4;

    if (rect.side === 'top') {
      cy = rect.y + rect.h - 17;
      crownY = cy + 4;
    } else if (rect.side === 'left') {
      cx = rect.x + rect.w - 17;
      cy = rect.y + Math.round(rect.h / 2) - 8;
      crownX = cx + 4;
      crownY = cy - 10;
    } else if (rect.side === 'right') {
      cx = rect.x + 1;
      cy = rect.y + Math.round(rect.h / 2) - 8;
      crownX = cx + 4;
      crownY = cy - 10;
    }

    drawSprite(ctx, 'citadel', cx, cy, 2, citadelColors);
    drawSprite(ctx, 'crown', crownX, crownY, 1, crownColors);
    return;
  }

  const shrineColors = { '1': PALETTE.gold, '2': '#fff3b0', '3': PALETTE.obsidian };
  for (let p = 0; p < level; p++) {
    let px = rect.x + 10 + p * 12;
    let py = rect.y + 5;
    if (rect.side === 'top') {
      py = rect.y + rect.h - 13;
    } else if (rect.side === 'left') {
      px = rect.x + rect.w - 13;
      py = rect.y + 10 + p * 12;
    } else if (rect.side === 'right') {
      px = rect.x + 5;
      py = rect.y + 10 + p * 12;
    }
    drawSprite(ctx, 'shrine', px, py, 1, shrineColors);
  }
}

function drawTile(ctx, tile, runtime, rect, isSelected, isTargetPreview = false) {
  const isCorner = rect.side === 'corner';
  const groupInfo = tile.group ? COLOR_GROUPS[tile.group] : null;
  const owner = runtime && runtime.ownerId !== null ? gameState.players[runtime.ownerId] : null;

  // Base tile fill
  ctx.fillStyle = isCorner ? '#1b1426' : '#14101d';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

  // Subtle inner pixel bevel
  ctx.fillStyle = '#201830';
  ctx.fillRect(rect.x + 2, rect.y + 2, rect.w - 4, 2);
  ctx.fillRect(rect.x + 2, rect.y + 2, 2, rect.h - 4);

  // Color group strip (facing inner board)
  const stripSize = 14;
  if (groupInfo) {
    ctx.fillStyle = groupInfo.color;
    if (rect.side === 'bottom') {
      ctx.fillRect(rect.x + 2, rect.y + 2, rect.w - 4, stripSize);
    } else if (rect.side === 'top') {
      ctx.fillRect(rect.x + 2, rect.y + rect.h - stripSize - 2, rect.w - 4, stripSize);
    } else if (rect.side === 'left') {
      ctx.fillRect(rect.x + rect.w - stripSize - 2, rect.y + 2, stripSize, rect.h - 4);
    } else if (rect.side === 'right') {
      ctx.fillRect(rect.x + 2, rect.y + 2, stripSize, rect.h - 4);
    }
  } else if (tile.type === 'gate') {
    ctx.fillStyle = '#33415c';
    if (rect.side === 'bottom') ctx.fillRect(rect.x + 2, rect.y + 2, rect.w - 4, 10);
    if (rect.side === 'top') ctx.fillRect(rect.x + 2, rect.y + rect.h - 12, rect.w - 4, 10);
    if (rect.side === 'left') ctx.fillRect(rect.x + rect.w - 12, rect.y + 2, 10, rect.h - 4);
    if (rect.side === 'right') ctx.fillRect(rect.x + 2, rect.y + 2, 10, rect.h - 4);
  }

  // Owner indicator bar / frame
  if (owner) {
    ctx.strokeStyle = owner.color;
    ctx.lineWidth = 3;
    ctx.strokeRect(rect.x + 3, rect.y + 3, rect.w - 6, rect.h - 6);
  }

  // Monster zone sprite badge or pixel building sprites for realms/gates
  if (tile.type === 'realm' || tile.type === 'gate') {
    if (!owner && (!runtime || !runtime.monsterDefeated)) {
      const badgeX =
        rect.side === 'left'
          ? rect.x + 6
          : rect.side === 'right'
            ? rect.x + rect.w - 22
            : rect.x + rect.w - 20;
      const badgeY =
        rect.side === 'top'
          ? rect.y + 6
          : rect.side === 'bottom'
            ? rect.y + 20
            : rect.y + 6;
      const monsterSprite = getMonsterSpriteConfig(tile.zone || 1);
      drawSprite(ctx, monsterSprite.spriteKey, badgeX, badgeY, 2, monsterSprite.colors);
    } else if (runtime && runtime.level > 0) {
      drawTileBuildings(ctx, rect, runtime.level);
    }
  }

  // Tile icon for special/corner tiles
  const iconColors = {
    '1': PALETTE.gold,
    '2': PALETTE.bone,
    '3': PALETTE.obsidian,
  };
  if (tile.type === 'start') {
    drawSprite(ctx, 'crown', rect.x + rect.w / 2 - 12, rect.y + 18, 3, {
      '1': PALETTE.gold,
      '2': PALETTE.soulCyan,
      '3': PALETTE.obsidian,
    });
  } else if (tile.type === 'dungeon') {
    drawSprite(ctx, 'bars', rect.x + rect.w / 2 - 12, rect.y + 18, 3, {
      '1': '#7f8c99',
      '2': '#b8c4cf',
      '3': PALETTE.obsidian,
    });
  } else if (tile.type === 'sanctuary') {
    drawSprite(ctx, 'flame', rect.x + rect.w / 2 - 12, rect.y + 18, 3, {
      '1': '#e85d04',
      '2': '#ffba08',
      '3': '#6a3e23',
    });
  } else if (tile.type === 'goto_dungeon') {
    drawSprite(ctx, 'portal', rect.x + rect.w / 2 - 12, rect.y + 18, 3, {
      '1': '#9d4edd',
      '2': '#e0aaff',
      '3': '#240046',
    });
  } else if (tile.type === 'market') {
    const ix = rect.side === 'left' ? rect.x + 30 : rect.side === 'right' ? rect.x + 42 : rect.x + rect.w / 2 - 8;
    const iy = rect.side === 'top' || rect.side === 'bottom' ? rect.y + 18 : rect.y + 14;
    drawSprite(ctx, 'potion', ix, iy, 2, {
      '1': PALETTE.crimson,
      '2': PALETTE.gold,
      '3': PALETTE.obsidian,
    });
  } else if (tile.type === 'omen') {
    const ix = rect.side === 'left' ? rect.x + 30 : rect.side === 'right' ? rect.x + 42 : rect.x + rect.w / 2 - 8;
    const iy = rect.side === 'top' || rect.side === 'bottom' ? rect.y + 18 : rect.y + 14;
    const omenSprite = getOmenSpriteConfig(tile);
    drawSprite(ctx, omenSprite.spriteKey, ix, iy, 2, omenSprite.colors);
  } else if (tile.type === 'tax') {
    const ix = rect.side === 'left' ? rect.x + 30 : rect.side === 'right' ? rect.x + 42 : rect.x + rect.w / 2 - 8;
    const iy = rect.side === 'top' || rect.side === 'bottom' ? rect.y + 18 : rect.y + 14;
    drawSprite(ctx, 'coin', ix, iy, 2, iconColors);
  } else if (tile.type === 'altar' || tile.type === 'pit') {
    const ix = rect.side === 'left' ? rect.x + 30 : rect.side === 'right' ? rect.x + 42 : rect.x + rect.w / 2 - 8;
    const iy = rect.side === 'top' || rect.side === 'bottom' ? rect.y + 18 : rect.y + 14;
    const spCfg = getSpecialTileSpriteConfig(tile);
    if (spCfg) drawSprite(ctx, spCfg.spriteKey, ix, iy, 2, spCfg.colors);
  } else if (tile.type === 'gate') {
    const ix = rect.side === 'left' ? rect.x + 30 : rect.side === 'right' ? rect.x + 42 : rect.x + rect.w / 2 - 8;
    const iy = rect.side === 'top' ? rect.y + 16 : rect.side === 'bottom' ? rect.y + 20 : rect.y + 14;
    drawSprite(ctx, 'arch', ix, iy, 2, {
      '1': '#7289da',
      '2': PALETTE.soulCyan,
      '3': PALETTE.obsidian,
    });
  }

  // Tile text label & price/zone
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = TILE_LABEL_FONT;
  const tileShortLabel = getTileShortName(tile);

  if (isCorner) {
    ctx.font = TILE_CORNER_FONT;
    ctx.fillStyle = '#f5d47a';
    drawWrappedText(ctx, tileShortLabel, rect.x + rect.w / 2, rect.y + 49, rect.w - 10, 12);
    ctx.font = TILE_META_FONT;
    ctx.fillStyle = '#cfc3dc';
    const sub =
      tile.type === 'start'
        ? t('+200 🪙 PASS', 'ผ่าน +200 🪙')
        : tile.type === 'sanctuary'
          ? t('+4 ❤️ CAMP', 'พัก +4 ❤️')
          : tile.type === 'goto_dungeon'
            ? t('JAIL (-2 ❤️)', 'คุก (-2 ❤️)')
            : t('JUST VISITING', 'เยี่ยมชม');
    drawOutlinedText(ctx, sub, rect.x + rect.w / 2, rect.y + 84, rect.w - 10);
  } else if (rect.side === 'bottom' || rect.side === 'top') {
    const topOffset = rect.side === 'bottom' ? 23 : 11;
    const hasIcon = tile.type !== 'realm';
    const textY = hasIcon ? rect.y + topOffset + 22 : rect.y + topOffset + 6;
    ctx.fillStyle = '#f7f1e6';
    drawWrappedText(ctx, tileShortLabel, rect.x + rect.w / 2, textY, rect.w - 6, 11);

    ctx.font = TILE_META_FONT;
    const maxSubW = rect.w - 6;
    if (tile.price) {
      const priceY = rect.side === 'bottom' ? rect.y + rect.h - 18 : rect.y + rect.h - 30;
      if (owner) {
        const setStar = tile.type === 'realm' && hasCompleteColorSet(tile.id, owner.id) ? '★' : '';
        ctx.fillStyle = '#f5d47a';
        drawOutlinedText(ctx, `${t('TOLL', 'ส่วย')} ${getTileCurrentToll(tile.id)}${setStar}`, rect.x + rect.w / 2, priceY, maxSubW);
      } else if (runtime && runtime.monsterDefeated) {
        ctx.fillStyle = '#6fe39c';
        drawOutlinedText(ctx, t('FREE', 'ยึดฟรี'), rect.x + rect.w / 2, priceY, maxSubW);
      } else {
        const zInfo = MONSTER_ZONES[tile.zone || 1];
        ctx.fillStyle = '#ff9ea7';
        drawOutlinedText(ctx, `⚔ ${zInfo ? zInfo.diceLabel : '1–3'}`, rect.x + rect.w / 2, priceY, maxSubW);
      }
    } else if (tile.amount) {
      ctx.fillStyle = '#ff8a93';
      const amtY = rect.side === 'bottom' ? rect.y + rect.h - 18 : rect.y + rect.h - 30;
      drawOutlinedText(ctx, `-${tile.amount}`, rect.x + rect.w / 2, amtY, maxSubW);
    } else if (tile.type === 'market') {
      ctx.fillStyle = '#f5d47a';
      const mY = rect.side === 'bottom' ? rect.y + rect.h - 18 : rect.y + rect.h - 30;
      drawOutlinedText(ctx, `${t('TIER', 'ระดับ')} ${tile.marketTier || 1}`, rect.x + rect.w / 2, mY, maxSubW);
    } else if (tile.type === 'altar') {
      ctx.fillStyle = '#ff9ea7';
      const aY = rect.side === 'bottom' ? rect.y + rect.h - 18 : rect.y + rect.h - 30;
      drawOutlinedText(ctx, 'HP↔🪙', rect.x + rect.w / 2, aY, maxSubW);
    } else if (tile.type === 'pit') {
      ctx.fillStyle = '#f5d47a';
      const pY = rect.side === 'bottom' ? rect.y + rect.h - 18 : rect.y + rect.h - 30;
      drawOutlinedText(ctx, t('🎲 BET', '🎲 พนัน'), rect.x + rect.w / 2, pY, maxSubW);
    }
  } else {
    // left / right side tiles (112w x 72.8h)
    const contentCx = rect.side === 'left' ? rect.x + (rect.w - stripSize) / 2 : rect.x + stripSize + (rect.w - stripSize) / 2;
    const maxTextW = rect.w - stripSize - 8;
    const hasIcon = tile.type !== 'realm';
    ctx.fillStyle = '#f7f1e6';
    drawWrappedText(
      ctx,
      tileShortLabel,
      contentCx,
      hasIcon ? rect.y + 32 : rect.y + 15,
      maxTextW,
      11
    );

    ctx.font = TILE_META_FONT;
    if (tile.price) {
      if (owner) {
        const setStar = tile.type === 'realm' && hasCompleteColorSet(tile.id, owner.id) ? '★' : '';
        ctx.fillStyle = '#f5d47a';
        drawOutlinedText(ctx, `${t('TOLL', 'ส่วย')} ${getTileCurrentToll(tile.id)}${setStar}🪙`, contentCx, rect.y + rect.h - 16, maxTextW);
      } else if (runtime && runtime.monsterDefeated) {
        ctx.fillStyle = '#6fe39c';
        drawOutlinedText(ctx, t('FREE CLAIM', 'ยึดฟรี'), contentCx, rect.y + rect.h - 16, maxTextW);
      } else {
        const zInfo = MONSTER_ZONES[tile.zone || 1];
        ctx.fillStyle = '#ff9ea7';
        drawOutlinedText(ctx, `⚔ ${zInfo ? zInfo.diceLabel : '1–3'}`, contentCx, rect.y + rect.h - 16, maxTextW);
      }
    } else if (tile.amount) {
      ctx.fillStyle = '#ff8a93';
      drawOutlinedText(ctx, `-${tile.amount} 🪙`, contentCx, rect.y + rect.h - 16, maxTextW);
    } else if (tile.type === 'market') {
      ctx.fillStyle = '#f5d47a';
      drawOutlinedText(ctx, `${t('TIER', 'ระดับ')} ${tile.marketTier || 1}`, contentCx, rect.y + rect.h - 16, maxTextW);
    } else if (tile.type === 'altar') {
      ctx.fillStyle = '#ff9ea7';
      drawOutlinedText(ctx, 'HP↔🪙', contentCx, rect.y + rect.h - 16, maxTextW);
    } else if (tile.type === 'pit') {
      ctx.fillStyle = '#f5d47a';
      drawOutlinedText(ctx, t('🎲 BET', '🎲 พนัน'), contentCx, rect.y + rect.h - 16, maxTextW);
    }
  }

  // Tile index tag in muted corner
  ctx.font = '700 8.5px monospace';
  ctx.fillStyle = '#8b78a6';
  ctx.textAlign = 'left';
  ctx.fillText(String(tile.id), rect.x + 5, rect.y + 4);

  // Step target preview highlight when in ACTION phase prior to March
  if (isTargetPreview) {
    ctx.fillStyle = 'rgba(72, 202, 228, 0.14)';
    ctx.fillRect(rect.x + 3, rect.y + 3, rect.w - 6, rect.h - 6);
    ctx.save();
    ctx.strokeStyle = PALETTE.soulCyan;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    ctx.strokeRect(rect.x + 4, rect.y + 4, rect.w - 8, rect.h - 8);
    ctx.restore();
    ctx.fillStyle = PALETTE.soulCyan;
    ctx.fillRect(rect.x + rect.w - 10, rect.y + 4, 6, 6);
  }

  // Tile border
  ctx.strokeStyle = isSelected ? PALETTE.gold : PALETTE.border;
  ctx.lineWidth = isSelected ? 3 : 1;
  ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);
}

function drawPlayerTokens(ctx) {
  // Group alive players by tile position
  const byTile = new Map();
  for (const p of gameState.players) {
    if (!p.alive) continue;
    if (!byTile.has(p.position)) byTile.set(p.position, []);
    byTile.get(p.position).push(p);
  }

  const activePlayer = getActivePlayer();

  for (const [tileId, list] of byTile.entries()) {
    const rect = getTileRect(tileId);
    const cols = list.length > 1 ? 2 : 1;
    const spacing = 22;
    const baseCx = rect.x + rect.w / 2;
    const baseCy = rect.y + rect.h / 2 + 6;

    list.forEach((player, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const offsetX = list.length === 1 ? -8 : (col - 0.5) * spacing - 8;
      const offsetY = list.length <= 2 ? -8 : (row - 0.5) * spacing - 8;
      const tx = Math.round(baseCx + offsetX);
      const ty = Math.round(baseCy + offsetY);

      // Active highlight ring (blinking/pulsing so active player is easy to spot on the board)
      if (activePlayer && activePlayer.id === player.id) {
        const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 190);
        const expand = Math.round(pulse * 2);
        ctx.save();
        ctx.globalAlpha = 0.35 + pulse * 0.65;
        ctx.strokeStyle = pulse > 0.55 ? '#fff3b0' : PALETTE.gold;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(tx - 3 - expand, ty - 3 - expand, 22 + expand * 2, 22 + expand * 2);
        // Tiny bouncing pointer arrow above the active token
        const arrowY = ty - 7 - Math.round(pulse * 3);
        ctx.fillStyle = pulse > 0.55 ? '#fff3b0' : PALETTE.gold;
        ctx.beginPath();
        ctx.moveTo(tx + 8, arrowY + 4);
        ctx.lineTo(tx + 4, arrowY);
        ctx.lineTo(tx + 12, arrowY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Dark backing box
      ctx.fillStyle = 'rgba(12, 10, 16, 0.85)';
      ctx.fillRect(tx - 1, ty - 1, 18, 18);

      const spriteCfg = getPlayerSpriteConfig(player);
      drawSprite(ctx, spriteCfg.spriteKey, tx, ty, 2, spriteCfg.colors);

      // Player index badge (1-4)
      ctx.fillStyle = '#0c0a10';
      ctx.fillRect(tx + 10, ty + 10, 9, 9);
      ctx.strokeStyle = player.color;
      ctx.lineWidth = 1;
      ctx.strokeRect(tx + 10.5, ty + 10.5, 8, 8);
      ctx.fillStyle = player.accent || PALETTE.bone;
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.id + 1), tx + 15, ty + 15);
    });
  }
}

function getBoardMapImage() {
  if (typeof document === 'undefined') return null;
  const img = document.getElementById('board-map-asset');
  if (img && img.complete && img.naturalWidth > 0) {
    return img;
  }
  return null;
}

function drawCenterCourt(ctx) {
  const cx = CORNER;
  const cy = CORNER;
  const cw = INNER_SPAN;
  const ch = INNER_SPAN;

  // Center background: aged dark fantasy map (matching logo.jpeg) or obsidian fallback
  const mapImg = getBoardMapImage();
  if (mapImg) {
    ctx.drawImage(mapImg, cx, cy, cw, ch);
    // Very light veil so the aged map, chains & compass rose shine through cleanly
    ctx.fillStyle = 'rgba(10, 8, 16, 0.12)';
    ctx.fillRect(cx, cy, cw, ch);
  } else {
    ctx.fillStyle = PALETTE.obsidian;
    ctx.fillRect(cx, cy, cw, ch);

    ctx.fillStyle = '#140f1d';
    for (let gx = cx + 16; gx < cx + cw - 16; gx += 32) {
      for (let gy = cy + 16; gy < cy + ch - 16; gy += 32) {
        ctx.fillRect(gx, gy, 2, 2);
      }
    }
  }

  // Inner ornamental double frame around the center HUD area (tinted when Lunar Cycle is active)
  const lunarEv = getActiveLunarEvent();
  if (lunarEv) {
    ctx.strokeStyle = lunarEv.color;
    ctx.lineWidth = 3;
    ctx.strokeRect(cx + 8, cy + 8, cw - 16, ch - 16);
    ctx.strokeStyle = `${lunarEv.color}66`;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx + 12, cy + 12, cw - 24, ch - 24);
  } else if (!mapImg) {
    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx + 10, cy + 10, cw - 20, ch - 20);
    ctx.strokeStyle = '#2d2240';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx + 14, cy + 14, cw - 28, ch - 28);
  }
}

export function renderBoard(canvas) {
  if (!canvas) return;
  const dpr =
    typeof window !== 'undefined'
      ? Math.max(2, Math.min(3, Math.ceil(window.devicePixelRatio || 2)))
      : 2;
  const targetPx = BOARD_SIZE * dpr;
  if (canvas.width !== targetPx || canvas.height !== targetPx) {
    canvas.width = targetPx;
    canvas.height = targetPx;
  }

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = PALETTE.obsidian;
  ctx.fillRect(0, 0, BOARD_SIZE, BOARD_SIZE);

  drawCenterCourt(ctx);

  const active = getActivePlayer();
  let targetTileId = null;
  if (
    gameState.phase === 'ACTION' &&
    active &&
    active.alive &&
    !active.hasMovedThisTurn &&
    !active.inDungeon &&
    active.stepRoll !== null
  ) {
    targetTileId = (active.position + active.stepRoll) % BOARD_TILES.length;
  }

  for (let i = 0; i < BOARD_TILES.length; i++) {
    const tile = BOARD_TILES[i];
    const runtime = gameState.tiles[i];
    const rect = getTileRect(i);
    const isSelected = gameState.selectedTileId === i;
    drawTile(ctx, tile, runtime, rect, isSelected, i === targetTileId);
  }

  drawPlayerTokens(ctx);
}
