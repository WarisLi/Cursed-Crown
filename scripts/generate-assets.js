import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePngRGBA(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type 0
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function hexToRgba(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
    255,
  ];
}

class PixelSurface {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.rgba = Buffer.alloc(width * height * 4);
  }

  setPixel(x, y, color) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return;
    const idx = (iy * this.width + ix) * 4;
    this.rgba[idx] = color[0];
    this.rgba[idx + 1] = color[1];
    this.rgba[idx + 2] = color[2];
    this.rgba[idx + 3] = color[3];
  }

  fillRect(x, y, w, h, color) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.setPixel(x + dx, y + dy, color);
      }
    }
  }

  drawBitmap(rows, ox, oy, paletteMap) {
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = paletteMap[ch];
        if (col) this.setPixel(ox + x, oy + y, col);
      }
    }
  }

  scaleToPng(scale) {
    const sw = this.width * scale;
    const sh = this.height * scale;
    const out = Buffer.alloc(sw * sh * 4);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const srcIdx = (y * this.width + x) * 4;
        const r = this.rgba[srcIdx];
        const g = this.rgba[srcIdx + 1];
        const b = this.rgba[srcIdx + 2];
        const a = this.rgba[srcIdx + 3];
        for (let sy = 0; sy < scale; sy++) {
          for (let sx = 0; sx < scale; sx++) {
            const dstIdx = ((y * scale + sy) * sw + (x * scale + sx)) * 4;
            out[dstIdx] = r;
            out[dstIdx + 1] = g;
            out[dstIdx + 2] = b;
            out[dstIdx + 3] = a;
          }
        }
      }
    }
    return encodePngRGBA(sw, sh, out);
  }
}

const COLORS = {
  O: hexToRgba('#09070d'), // deep outline
  B: hexToRgba('#161021'), // obsidian slate
  P: hexToRgba('#231934'), // dark purple stone
  D: hexToRgba('#4a3860'), // bevel purple
  V: hexToRgba('#725794'), // bright purple bevel
  G: hexToRgba('#d4a843'), // metallic gold
  H: hexToRgba('#fff1b8'), // bright gold highlight
  S: hexToRgba('#8f6f26'), // bronze shadow
  R: hexToRgba('#c92a35'), // crimson blood
  L: hexToRgba('#ff7582'), // ruby highlight
  K: hexToRgba('#6e111a'), // dark blood
  C: hexToRgba('#48cae4'), // soul cyan
  A: hexToRgba('#b8f2ff'), // cyan glint
  W: hexToRgba('#e5dccb'), // bone white
  M: hexToRgba('#9b8ea8'), // stone grey
};

function buildFaviconPng() {
  const surf = new PixelSurface(32, 32);

  // Gothic shield silhouette (32x32)
  for (let y = 2; y <= 29; y++) {
    let margin = 3;
    if (y === 2 || y === 3) margin = 4;
    else if (y > 20) margin = 3 + Math.floor((y - 20) * 1.15);
    const x0 = margin;
    const x1 = 31 - margin;
    for (let x = x0; x <= x1; x++) {
      const isEdge = y === 2 || y === 29 || x === x0 || x === x1;
      const isRim = y === 3 || y === 28 || x === x0 + 1 || x === x1 - 1;
      if (isEdge) surf.setPixel(x, y, COLORS.O);
      else if (isRim) surf.setPixel(x, y, y < 14 ? COLORS.G : COLORS.S);
      else surf.setPixel(x, y, y < 18 ? COLORS.P : COLORS.B);
    }
  }

  // Subtle corner highlights on shield rim
  surf.setPixel(4, 3, COLORS.H);
  surf.setPixel(27, 3, COLORS.H);
  surf.setPixel(5, 4, COLORS.D);
  surf.setPixel(26, 4, COLORS.D);

  // 5-Spire Cursed Crown centered inside shield (20x15)
  const crownBitmap = [
    '.........OO.........',
    '........OHHO........',
    '..OO....OLRO....OO..',
    '.OHHO...ORRO...OHHO.',
    '.OCGO...OGGO...OGCO.',
    '.OGGO..OOGGOO..OGGO.',
    '.OGGGOOGGHHGGOOGGGO.',
    '.OGGGHHGGGGGGHHGGGO.',
    '.OHGGGRRGGGGGRRGGHO.',
    '.OGGGGRRGGGGGRRGGGO.',
    '.OGGGGGGGGGGGGGGGGO.',
    '.OSSSSSSSSSSSSSSSSO.',
    '.OOHHHHHHHHHHHHHHOO.',
    '..ORRK..ORRO..KRRO..',
    '...OK....OO....KO...',
  ];
  surf.drawBitmap(crownBitmap, 6, 8, COLORS);

  // Arcane cyan sparks near top of crown
  surf.setPixel(6, 7, COLORS.C);
  surf.setPixel(25, 7, COLORS.C);
  surf.setPixel(15, 6, COLORS.A);

  return surf.scaleToPng(2); // 64x64
}

// 9x12 bold 16-bit fantasy pixel glyphs
const GLYPHS_9X12 = {
  C: [
    '..111111.',
    '.11111111',
    '111....11',
    '111......',
    '111......',
    '111......',
    '111......',
    '111......',
    '111......',
    '111....11',
    '.11111111',
    '..111111.',
  ],
  U: [
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '.1111111.',
    '..11111..',
  ],
  R: [
    '1111111..',
    '11111111.',
    '111...111',
    '111...111',
    '111...111',
    '11111111.',
    '1111111..',
    '111..111.',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
  ],
  S: [
    '..111111.',
    '.11111111',
    '111....11',
    '111......',
    '.11111...',
    '..111111.',
    '.....1111',
    '......111',
    '......111',
    '11....111',
    '11111111.',
    '.111111..',
  ],
  E: [
    '111111111',
    '111111111',
    '111......',
    '111......',
    '1111111..',
    '1111111..',
    '111......',
    '111......',
    '111......',
    '111......',
    '111111111',
    '111111111',
  ],
  D: [
    '1111111..',
    '11111111.',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '11111111.',
    '1111111..',
  ],
  O: [
    '..11111..',
    '.1111111.',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '.1111111.',
    '..11111..',
  ],
  W: [
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '111.1.111',
    '111.1.111',
    '111111111',
    '111111111',
    '1111.1111',
    '111...111',
    '11.....11',
    '11.....11',
  ],
  N: [
    '111...111',
    '1111..111',
    '11111.111',
    '11111.111',
    '111.11111',
    '111.11111',
    '111..1111',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
    '111...111',
  ],
};

function drawOutlinedGradientText(surf, text, startX, startY) {
  const rowGradient = [
    COLORS.H, // 0
    COLORS.H, // 1
    COLORS.G, // 2
    COLORS.G, // 3
    COLORS.G, // 4
    COLORS.S, // 5
    COLORS.R, // 6
    COLORS.R, // 7
    COLORS.R, // 8
    COLORS.K, // 9
    COLORS.K, // 10
    COLORS.K, // 11
  ];

  const coords = [];
  let cursorX = startX;
  for (const ch of text) {
    if (ch === ' ') {
      cursorX += 8;
      continue;
    }
    const glyph = GLYPHS_9X12[ch];
    if (!glyph) continue;
    for (let y = 0; y < glyph.length; y++) {
      for (let x = 0; x < glyph[y].length; x++) {
        if (glyph[y][x] === '1') {
          coords.push({ x: cursorX + x, y: startY + y, row: y });
        }
      }
    }
    cursorX += 11;
  }

  // 1. Deep drop shadow
  for (const pt of coords) {
    surf.setPixel(pt.x + 2, pt.y + 2, COLORS.O);
  }
  // 2. 1px dark outline
  for (const pt of coords) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        surf.setPixel(pt.x + dx, pt.y + dy, COLORS.O);
      }
    }
  }
  // 3. Metallic gold-to-crimson gradient fill
  for (const pt of coords) {
    surf.setPixel(pt.x, pt.y, rowGradient[pt.row] || COLORS.G);
  }
  // 4. Inner highlight glint on top-left corner of strokes
  for (const pt of coords) {
    if (pt.row === 0 || pt.row === 1) {
      surf.setPixel(pt.x, pt.y, COLORS.H);
    }
  }
}

function buildLogoPng() {
  const W = 192;
  const H = 68;
  const surf = new PixelSurface(W, H);

  // Gothic stepped banner frame
  surf.fillRect(3, 3, W - 6, H - 6, COLORS.B);
  // Subtle brick/stone pixel texture inside banner
  for (let y = 6; y < H - 6; y += 6) {
    for (let x = 6; x < W - 6; x += 12) {
      const shift = (y / 6) % 2 === 0 ? 0 : 6;
      surf.setPixel(x + shift, y, COLORS.P);
      surf.setPixel(x + shift + 1, y, COLORS.P);
    }
  }

  // Outer obsidian & purple-gold frame
  for (let x = 3; x < W - 3; x++) {
    surf.setPixel(x, 2, COLORS.O);
    surf.setPixel(x, 3, COLORS.G);
    surf.setPixel(x, 4, COLORS.D);
    surf.setPixel(x, H - 5, COLORS.D);
    surf.setPixel(x, H - 4, COLORS.S);
    surf.setPixel(x, H - 3, COLORS.O);
  }
  for (let y = 3; y < H - 3; y++) {
    surf.setPixel(2, y, COLORS.O);
    surf.setPixel(3, y, COLORS.G);
    surf.setPixel(4, y, COLORS.D);
    surf.setPixel(W - 5, y, COLORS.D);
    surf.setPixel(W - 4, y, COLORS.S);
    surf.setPixel(W - 3, y, COLORS.O);
  }

  // Corner gold rivets
  const rivets = [
    [4, 4],
    [W - 6, 4],
    [4, H - 6],
    [W - 6, H - 6],
  ];
  for (const [rx, ry] of rivets) {
    surf.fillRect(rx, ry, 2, 2, COLORS.H);
  }

  // Winged Skull & Cursed Crown Crest centered at top (42x18)
  const crestBitmap = [
    '.................OOOOOO...................',
    '................OOHHHHOO..................',
    '............OO..OORLLROO..OO..............',
    '...........OHHO.OORRRROO.OHHO.............',
    '...........OGGOOOGGGGGGOOOGGO.............',
    '.....OOO...OGGGGGHHHHHHGGGGGO...OOO.......',
    '...OOVVVO..OHGGRRGGGGGGRRGGHO..OVVVOO.....',
    '..OVPPPPVO.OGGGGGGGGGGGGGGGGO.OVPPPPVO....',
    '..ODPPPPDVO.SSSSSSSSSSSSSSSS.OVDPPPPDO....',
    '...ODPPPDVOWWWWWWWWWWWWWWWWWWWOVDPPPDO....',
    '....ODPPDVOWWWWWWWWWWWWWWWWWWWOVDPPPDO....',
    '.....ODDDVOWWOOOWWWWOOOWWWWOOOWOVDDDO.....',
    '......OOOVOWWOOOWWWWOOOWWWWOOOWOVOOO......',
    '..........OWWWWWWWWO..OWWWWWWWWO..........',
    '...........OWWWWWWWOOOOWWWWWWWO...........',
    '............OWWWOWOWOWOWOWWWWO............',
    '.............OOOWOWOWOWOWOWOO.............',
    '................OOOOOOOOOOO...............',
  ];
  surf.drawBitmap(crestBitmap, Math.floor((W - 42) / 2), 6, COLORS);

  // Arcane flanking cyan & crimson runes
  const sparkles = [
    [52, 11, COLORS.C],
    [52, 12, COLORS.A],
    [51, 12, COLORS.C],
    [53, 12, COLORS.C],
    [52, 13, COLORS.C],
    [139, 11, COLORS.C],
    [139, 12, COLORS.A],
    [138, 12, COLORS.C],
    [140, 12, COLORS.C],
    [139, 13, COLORS.C],
    [36, 16, COLORS.R],
    [155, 16, COLORS.R],
  ];
  for (const [sx, sy, col] of sparkles) {
    surf.setPixel(sx, sy, col);
  }

  // Title: "CURSED CROWN" -> 11 letters * 11 + 8 space - 2 = 127 px wide
  const textStartX = Math.floor((W - 127) / 2);
  drawOutlinedGradientText(surf, 'CURSED CROWN', textStartX, 30);

  // Bottom gothic divider sword centered beneath title (y = 54..60)
  const swordY = 56;
  // Blade (left and right of center crossguard)
  surf.fillRect(28, swordY, W - 56, 2, COLORS.W);
  surf.fillRect(28, swordY + 1, W - 56, 1, COLORS.M);
  surf.fillRect(26, swordY, 2, 2, COLORS.A);
  surf.fillRect(W - 28, swordY, 2, 2, COLORS.A);
  // Center crossguard & crimson gem
  surf.fillRect(W / 2 - 7, swordY - 2, 14, 6, COLORS.O);
  surf.fillRect(W / 2 - 6, swordY - 1, 12, 4, COLORS.G);
  surf.fillRect(W / 2 - 2, swordY - 1, 4, 4, COLORS.R);
  surf.setPixel(W / 2 - 1, swordY, COLORS.L);
  // Flanking skull/blood pips along blade
  surf.setPixel(46, swordY - 2, COLORS.C);
  surf.setPixel(W - 47, swordY - 2, COLORS.C);

  return surf.scaleToPng(2); // 384x136
}

export function generateAssets(assetsDir) {
  if (!fs.existsSync(assetsDir)) {
    fs.mkdirSync(assetsDir, { recursive: true });
  }

  const faviconPath = path.join(assetsDir, 'favicon.png');
  const logoPath = path.join(assetsDir, 'logo.png');

  fs.writeFileSync(faviconPath, buildFaviconPng());
  fs.writeFileSync(logoPath, buildLogoPng());

  return { faviconPath, logoPath };
}

if (process.argv[1] && path.basename(process.argv[1]) === 'generate-assets.js') {
  const outDir = path.resolve(path.dirname(process.argv[1]), '../assets');
  const res = generateAssets(outDir);
  console.log('Generated assets:', res);
}
