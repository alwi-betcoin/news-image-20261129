'use strict';
/*
 * The Sunday Meridian — front page for Sunday 29 November 2026.
 * Node stdlib only. Renders 43 stories onto a 1024x1024 sheet and
 * writes entry.png next to this file. Fully deterministic: two runs
 * produce byte-identical output.
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

/* ------------------------------------------------------------------ */
/* Canvas: a plain RGB byte buffer plus a handful of paint helpers.   */
/* ------------------------------------------------------------------ */
const SHEET_W = 1024;
const SHEET_H = 1024;
const canvas = Buffer.alloc(SHEET_W * SHEET_H * 3);

const PAPER = [248, 243, 232];
const INK = [24, 24, 30];
const RED = [178, 34, 34];
const BLUE = [31, 68, 120];
const TEAL = [18, 110, 105];
const GOLD = [196, 148, 44];
const SKY = [178, 214, 232];
const SAND = [232, 214, 170];
const LEAF = [74, 128, 66];
const SEA = [196, 224, 232];
const LAND = [206, 196, 150];

function paintPixel(px, py, rgb) {
  if (px < 0 || py < 0 || px >= SHEET_W || py >= SHEET_H) return;
  const off = (py * SHEET_W + px) * 3;
  canvas[off] = rgb[0];
  canvas[off + 1] = rgb[1];
  canvas[off + 2] = rgb[2];
}

function paintBox(bx, by, bw, bh, rgb) {
  const x0 = Math.max(0, bx), y0 = Math.max(0, by);
  const x1 = Math.min(SHEET_W, bx + bw), y1 = Math.min(SHEET_H, by + bh);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) paintPixel(xx, yy, rgb);
  }
}

function paintDisc(cx, cy, r, rgb) {
  for (let yy = -r; yy <= r; yy++) {
    for (let xx = -r; xx <= r; xx++) {
      if (xx * xx + yy * yy <= r * r) paintPixel(cx + xx, cy + yy, rgb);
    }
  }
}

function paintRing(cx, cy, r, rgb) {
  for (let deg = 0; deg < 360; deg += 2) {
    const a = (deg * Math.PI) / 180;
    paintPixel(Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a)), rgb);
  }
}

/* Isosceles triangle: apex at (ax, ay), base spanning bw at ay + bh. */
function paintTri(ax, ay, bw, bh, rgb) {
  for (let row = 0; row < bh; row++) {
    const half = ((bw / 2) * row) / bh;
    const y = ay + row;
    for (let xx = Math.round(ax - half); xx <= Math.round(ax + half); xx++) {
      paintPixel(xx, y, rgb);
    }
  }
}

/* Bresenham segment. */
function paintStroke(x0, y0, x1, y1, rgb) {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, cx = x0, cy = y0;
  for (;;) {
    paintPixel(cx, cy, rgb);
    if (cx === x1 && cy === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; cx += sx; }
    if (e2 <= dx) { err += dx; cy += sy; }
  }
}

function paintFrame(bx, by, bw, bh, rgb, thick) {
  paintBox(bx, by, bw, thick, rgb);
  paintBox(bx, by + bh - thick, bw, thick, rgb);
  paintBox(bx, by, thick, bh, rgb);
  paintBox(bx + bw - thick, by, thick, bh, rgb);
}

/* ------------------------------------------------------------------ */
/* Bitmap type. Every glyph is seven rows of '#' (ink) and ' ' (gap). */
/* Text is upper-cased at draw time, so only capitals are defined.    */
/* ------------------------------------------------------------------ */
const GLYPHS = {
  A: [' ### ', '#   #', '#   #', '#####', '#   #', '#   #', '#   #'],
  B: ['#### ', '#   #', '#   #', '#### ', '#   #', '#   #', '#### '],
  C: [' ### ', '#   #', '#    ', '#    ', '#    ', '#   #', ' ### '],
  D: ['#### ', '#   #', '#   #', '#   #', '#   #', '#   #', '#### '],
  E: ['#####', '#    ', '#    ', '#### ', '#    ', '#    ', '#####'],
  F: ['#####', '#    ', '#    ', '#### ', '#    ', '#    ', '#    '],
  G: [' ### ', '#   #', '#    ', '#  ##', '#   #', '#   #', ' ### '],
  H: ['#   #', '#   #', '#   #', '#####', '#   #', '#   #', '#   #'],
  I: [' ### ', '  #  ', '  #  ', '  #  ', '  #  ', '  #  ', ' ### '],
  J: ['  ###', '   # ', '   # ', '   # ', '   # ', '#  # ', ' ##  '],
  K: ['#   #', '#  # ', '# #  ', '##   ', '# #  ', '#  # ', '#   #'],
  L: ['#    ', '#    ', '#    ', '#    ', '#    ', '#    ', '#####'],
  M: ['#   #', '## ##', '# # #', '# # #', '#   #', '#   #', '#   #'],
  N: ['#   #', '##  #', '# # #', '#  ##', '#   #', '#   #', '#   #'],
  O: [' ### ', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '],
  P: ['#### ', '#   #', '#   #', '#### ', '#    ', '#    ', '#    '],
  Q: [' ### ', '#   #', '#   #', '#   #', '# # #', '#  # ', '  ## '],
  R: ['#### ', '#   #', '#   #', '#### ', '# #  ', '#  # ', '#   #'],
  S: [' ####', '#    ', '#    ', ' ### ', '    #', '    #', '#### '],
  T: ['#####', '  #  ', '  #  ', '  #  ', '  #  ', '  #  ', '  #  '],
  U: ['#   #', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '],
  V: ['#   #', '#   #', '#   #', '#   #', '#   #', ' # # ', '  #  '],
  W: ['#   #', '#   #', '#   #', '# # #', '# # #', '## ##', '#   #'],
  X: ['#   #', '#   #', ' # # ', '  #  ', ' # # ', '#   #', '#   #'],
  Y: ['#   #', '#   #', ' # # ', '  #  ', '  #  ', '  #  ', '  #  '],
  Z: ['#####', '    #', '   # ', '  #  ', ' #   ', '#    ', '#####'],
  '0': [' ### ', '#  ##', '# # #', '##  #', '#   #', '#   #', ' ### '],
  '1': ['  #  ', ' ##  ', '  #  ', '  #  ', '  #  ', '  #  ', ' ### '],
  '2': [' ### ', '#   #', '    #', '   # ', '  #  ', ' #   ', '#####'],
  '3': ['#### ', '    #', '    #', ' ### ', '    #', '    #', '#### '],
  '4': ['   # ', '  ## ', ' # # ', '#  # ', '#####', '   # ', '   # '],
  '5': ['#####', '#    ', '#### ', '    #', '    #', '#   #', ' ### '],
  '6': [' ### ', '#    ', '#    ', '#### ', '#   #', '#   #', ' ### '],
  '7': ['#####', '    #', '   # ', '   # ', '  #  ', '  #  ', '  #  '],
  '8': [' ### ', '#   #', '#   #', ' ### ', '#   #', '#   #', ' ### '],
  '9': [' ### ', '#   #', '#   #', ' ####', '    #', '    #', ' ### '],
  ' ': ['     ', '     ', '     ', '     ', '     ', '     ', '     '],
  '.': ['     ', '     ', '     ', '     ', '     ', ' ##  ', ' ##  '],
  ',': ['     ', '     ', '     ', '     ', '  #  ', '  #  ', ' #   '],
  ':': ['     ', '  #  ', '  #  ', '     ', '  #  ', '  #  ', '     '],
  ';': ['     ', '  #  ', '  #  ', '     ', '  #  ', '  #  ', ' #   '],
  '!': ['  #  ', '  #  ', '  #  ', '  #  ', '  #  ', '     ', '  #  '],
  '?': [' ### ', '#   #', '    #', '   # ', '  #  ', '     ', '  #  '],
  '-': ['     ', '     ', '     ', '#####', '     ', '     ', '     '],
  '/': ['    #', '    #', '   # ', '  #  ', '  #  ', ' #   ', '#    '],
  '(': ['   # ', '  #  ', ' #   ', ' #   ', ' #   ', '  #  ', '   # '],
  ')': [' #   ', '  #  ', '   # ', '   # ', '   # ', '  #  ', ' #   '],
  '%': ['#   #', '#  # ', '   # ', '  #  ', ' #   ', '#  # ', '#   #'],
  $: ['  #  ', ' ####', '# #  ', ' ### ', '  # #', '#### ', '  #  '],
  '&': [' ### ', '#   #', '# #  ', ' #   ', '# # #', '#  # ', ' ## #'],
  '+': ['     ', '  #  ', '  #  ', '#####', '  #  ', '  #  ', '     '],
  '=': ['     ', '     ', '#####', '     ', '#####', '     ', '     '],
  '"': [' # # ', ' # # ', '     ', '     ', '     ', '     ', '     '],
  "'": ['  #  ', '  #  ', ' #   ', '     ', '     ', '     ', '     '],
  '*': ['     ', '# # #', ' ### ', '#####', ' ### ', '# # #', '     '],
  '#': [' # # ', ' # # ', '#####', ' # # ', '#####', ' # # ', ' # # '],
  '•': ['     ', '     ', ' ### ', ' ### ', ' ### ', '     ', '     '],
};

function glyphFor(ch) {
  return GLYPHS[ch] || GLYPHS['?'];
}

function drawGlyph(ch, gx, gy, scale, rgb) {
  const rows = glyphFor(ch);
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 5; c++) {
      if (rows[r][c] === '#') {
        paintBox(gx + c * scale, gy + r * scale, scale, scale, rgb);
      }
    }
  }
}

function measure(str, scale) {
  return str.length * 6 * scale - scale;
}

function drawText(raw, tx, ty, scale, rgb, align) {
  const str = String(raw).toUpperCase();
  let start = tx;
  if (align === 'c') start = tx - Math.floor(measure(str, scale) / 2);
  if (align === 'r') start = tx - measure(str, scale);
  for (let i = 0; i < str.length; i++) {
    drawGlyph(str[i], start + i * 6 * scale, ty, scale, rgb);
  }
  return start + measure(str, scale);
}

/* Greedy word wrap; returns at most maxLines lines, last one ellipsised. */
function wrapWords(raw, scale, maxWidth, maxLines) {
  const words = String(raw).toUpperCase().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const trial = cur ? cur + ' ' + w : w;
    if (measure(trial, scale) <= maxWidth || !cur) {
      cur = trial;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const cut = lines.slice(0, maxLines);
    let last = cut[cut.length - 1];
    while (measure(last + '...', scale) > maxWidth && last.length > 1) {
      last = last.slice(0, -1);
    }
    cut[cut.length - 1] = last + '...';
    return cut;
  }
  return lines;
}

function clipChars(raw, scale, maxWidth) {
  let str = String(raw).toUpperCase();
  while (measure(str, scale) > maxWidth && str.length > 1) str = str.slice(0, -1);
  return str;
}

/* ------------------------------------------------------------------ */
/* Scenes. One generic painter: a spec is a sky colour plus a list of  */
/* shapes in 0..100 relative coordinates, so every picture is data.    */
/* Shape kinds: box, disc, tri, stroke, sun, bars, check, wave.       */
/* ------------------------------------------------------------------ */
function paintScene(sx, sy, sw, sh, spec) {
  paintBox(sx, sy, sw, sh, spec.sky);
  const X = (v) => sx + Math.round((v * sw) / 100);
  const Y = (v) => sy + Math.round((v * sh) / 100);
  const Wd = (v) => Math.round((v * sw) / 100);
  const Ht = (v) => Math.round((v * sh) / 100);
  for (const it of spec.items) {
    if (it.k === 'box') paintBox(X(it.x), Y(it.y), Wd(it.w), Ht(it.h), it.c);
    else if (it.k === 'disc') paintDisc(X(it.cx), Y(it.cy), Math.round((it.r * sw) / 100), it.c);
    else if (it.k === 'tri') paintTri(X(it.cx), Y(it.y), Wd(it.w), Ht(it.h), it.c);
    else if (it.k === 'stroke') paintStroke(X(it.x0), Y(it.y0), X(it.x1), Y(it.y1), it.c);
    else if (it.k === 'sun') {
      paintDisc(X(it.cx), Y(it.cy), Math.round((it.r * sw) / 100), it.c);
      for (let a = 0; a < 8; a++) {
        const ang = (a * Math.PI) / 4;
        paintStroke(
          X(it.cx) + Math.round(Math.cos(ang) * it.r * sw / 100 * 1.4),
          Y(it.cy) + Math.round(Math.sin(ang) * it.r * sw / 100 * 1.4),
          X(it.cx) + Math.round(Math.cos(ang) * it.r * sw / 100 * 2.1),
          Y(it.cy) + Math.round(Math.sin(ang) * it.r * sw / 100 * 2.1),
          it.c
        );
      }
    } else if (it.k === 'bars') {
      const step = it.w / it.n;
      for (let i = 0; i < it.n; i++) {
        paintBox(X(it.x + i * step), Y(it.y), Math.max(1, Wd(step) - 2), Ht(it.h), it.c);
      }
    } else if (it.k === 'check') {
      const cw = it.w / it.n, ch = it.h / it.n;
      for (let r = 0; r < it.n; r++) {
        for (let c = 0; c < it.n; c++) {
          if ((r + c) % 2 === 0) paintBox(X(it.x + c * cw), Y(it.y + r * ch), Wd(cw) + 1, Ht(ch) + 1, it.c);
        }
      }
    } else if (it.k === 'wave') {
      for (let px = 0; px <= it.w; px += 2) {
        const yy = it.y + Math.round(Math.sin((px / it.w) * Math.PI * 2) * it.amp);
        paintBox(X(it.x + px), Y(yy), 2, 3, it.c);
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* The day's stories, straight from the research notes.                */
/* ------------------------------------------------------------------ */
const HEROES = [
  {
    place: 'MADRID - EUROPE',
    head: 'SPAIN VOTES TODAY',
    sub: '38.7M ELIGIBLE - 350 SEATS - 176 FOR A MAJORITY',
    scene: {
      sky: [216, 232, 244],
      items: [
        { k: 'sun', cx: 78, cy: 20, r: 9, c: GOLD },
        { k: 'box', x: 4, y: 62, w: 92, h: 38, c: [122, 96, 66] },
        { k: 'box', x: 4, y: 62, w: 92, h: 6, c: [90, 70, 46] },
        { k: 'box', x: 30, y: 34, w: 40, h: 30, c: [178, 34, 34] },
        { k: 'box', x: 30, y: 44, w: 40, h: 10, c: [240, 196, 60] },
        { k: 'box', x: 30, y: 54, w: 40, h: 10, c: [178, 34, 34] },
        { k: 'box', x: 46, y: 26, w: 8, h: 10, c: INK },
        { k: 'box', x: 38, y: 66, w: 24, h: 8, c: PAPER },
        { k: 'stroke', x0: 8, y0: 88, x1: 22, y1: 70, c: LEAF },
        { k: 'stroke', x0: 22, y0: 70, x1: 36, y1: 86, c: LEAF },
      ],
    },
  },
  {
    place: 'ANCHORAGE - AMERICAS',
    head: 'TRUMP MEETS PUTIN TODAY',
    sub: 'SUMMIT 11:30 LOCAL - UKRAINE CEASEFIRE ON THE TABLE',
    scene: {
      sky: [188, 216, 228],
      items: [
        { k: 'sun', cx: 84, cy: 18, r: 8, c: GOLD },
        { k: 'tri', cx: 18, y: 30, w: 44, h: 62, c: [96, 116, 140] },
        { k: 'tri', cx: 48, y: 18, w: 52, h: 74, c: [70, 90, 116] },
        { k: 'tri', cx: 80, y: 38, w: 40, h: 54, c: [110, 128, 150] },
        { k: 'box', x: 44, y: 12, w: 10, h: 8, c: PAPER },
        { k: 'box', x: 0, y: 92, w: 100, h: 8, c: [214, 226, 232] },
        { k: 'box', x: 30, y: 74, w: 40, h: 18, c: [120, 84, 52] },
        { k: 'box', x: 34, y: 60, w: 6, h: 14, c: INK },
        { k: 'box', x: 60, y: 60, w: 6, h: 14, c: INK },
        { k: 'box', x: 34, y: 46, w: 14, h: 14, c: [178, 34, 34] },
        { k: 'box', x: 52, y: 46, w: 14, h: 14, c: [31, 68, 120] },
      ],
    },
  },
  {
    place: 'VIENNA - WORLD',
    head: 'OPEC+ MEETS ON 2027 QUOTAS',
    sub: 'BRENT $96.57 - ROLLOVER EXPECTED THROUGH Q1 2027',
    scene: {
      sky: [226, 214, 178],
      items: [
        { k: 'sun', cx: 16, cy: 18, r: 8, c: GOLD },
        { k: 'box', x: 6, y: 58, w: 88, h: 42, c: [140, 118, 84] },
        { k: 'box', x: 10, y: 44, w: 12, h: 16, c: [96, 80, 56] },
        { k: 'box', x: 26, y: 36, w: 12, h: 24, c: [96, 80, 56] },
        { k: 'box', x: 42, y: 48, w: 12, h: 12, c: [96, 80, 56] },
        { k: 'stroke', x0: 66, y0: 92, x1: 78, y1: 30, c: INK },
        { k: 'stroke', x0: 90, y0: 92, x1: 78, y1: 30, c: INK },
        { k: 'stroke', x0: 70, y0: 66, x1: 86, y1: 66, c: INK },
        { k: 'stroke', x0: 72, y0: 52, x1: 84, y1: 52, c: INK },
        { k: 'disc', cx: 62, cy: 86, r: 5, c: [40, 40, 44] },
        { k: 'disc', cx: 80, cy: 89, r: 4, c: [40, 40, 44] },
        { k: 'wave', x: 0, y: 78, w: 60, amp: 3, c: [31, 68, 120] },
      ],
    },
  },
];

const GRID = [
  { city: 'JERUSALEM', head: 'UNITY TALKS DUE TODAY', sub: 'NETANYAHU OFFERS EISENKOT PM-FIRST ROTATION', scene: { sky: [232, 220, 190], items: [{ k: 'box', x: 10, y: 55, w: 80, h: 45, c: [190, 168, 128] }, { k: 'box', x: 38, y: 30, w: 24, h: 28, c: [150, 128, 92] }, { k: 'disc', cx: 50, cy: 30, r: 12, c: [150, 128, 92] }, { k: 'bars', x: 14, y: 62, w: 72, h: 30, n: 6, c: [120, 100, 70] }] } },
  { city: 'NEW DELHI', head: 'DELIMITATION SPLIT', sub: 'DMK BACKS BILL; TAMIL NADU 39 TO 59 SEATS', scene: { sky: [240, 214, 170], items: [{ k: 'box', x: 8, y: 60, w: 84, h: 40, c: [178, 120, 70] }, { k: 'disc', cx: 50, cy: 52, r: 18, c: [200, 150, 90] }, { k: 'box', x: 46, y: 22, w: 8, h: 16, c: [178, 120, 70] }, { k: 'bars', x: 14, y: 68, w: 72, h: 24, n: 5, c: [140, 92, 52] }] } },
  { city: 'GENEVA', head: 'CHESS STAYS LEVEL AT 2-2', sub: 'GAME 4 DRAWN IN 34 MOVES; GAME 5 TODAY', scene: { sky: [214, 226, 232], items: [{ k: 'check', x: 12, y: 14, w: 76, h: 72, n: 8, c1: INK, c: PAPER }, { k: 'disc', cx: 32, cy: 34, r: 8, c: RED }, { k: 'disc', cx: 66, cy: 66, r: 8, c: BLUE }] } },
  { city: 'BOLOGNA', head: 'DAVIS CUP FINAL TODAY', sub: 'ITALY V SPAIN 15:00 CET; SPAIN BEAT BRITAIN 2-0', scene: { sky: [196, 226, 190], items: [{ k: 'box', x: 6, y: 70, w: 88, h: 8, c: [120, 140, 110] }, { k: 'stroke', x0: 6, y0: 78, x1: 94, y1: 78, c: PAPER }, { k: 'disc', cx: 30, cy: 40, r: 12, c: [220, 200, 60] }, { k: 'disc', cx: 70, cy: 30, r: 9, c: [220, 200, 60] }, { k: 'stroke', x0: 50, y0: 20, x1: 50, y1: 80, c: INK }] } },
  { city: 'LUSAIL', head: 'RUSSELL ON POLE IN QATAR', sub: '1:21.695 BEATS ANTONELLI BY 0.128S; RACE TODAY', scene: { sky: [40, 44, 60], items: [{ k: 'box', x: 0, y: 72, w: 100, h: 10, c: [90, 90, 100] }, { k: 'box', x: 14, y: 52, w: 56, h: 16, c: [210, 210, 220] }, { k: 'box', x: 30, y: 40, w: 28, h: 14, c: [180, 40, 40] }, { k: 'disc', cx: 26, cy: 70, r: 8, c: INK }, { k: 'disc', cx: 66, cy: 70, r: 8, c: INK }, { k: 'sun', cx: 84, cy: 20, r: 7, c: GOLD }] } },
  { city: 'WASHINGTON', head: 'USAF CLOUD BREACHED', sub: 'HACKERS HIT CLOUD ONE; MISSION SYSTEMS NOT HIT', scene: { sky: [200, 214, 228], items: [{ k: 'disc', cx: 34, cy: 40, r: 14, c: PAPER }, { k: 'disc', cx: 54, cy: 34, r: 16, c: PAPER }, { k: 'disc', cx: 66, cy: 44, r: 12, c: PAPER }, { k: 'box', x: 20, y: 48, w: 60, h: 10, c: PAPER }, { k: 'box', x: 24, y: 66, w: 52, h: 26, c: [70, 90, 116] }, { k: 'bars', x: 28, y: 70, w: 44, h: 18, n: 4, c: [140, 200, 140] }] } },
  { city: 'ANKARA', head: 'TURKEY FLAGS BRAHMOS SALE', sub: 'RAISES CONCERNS AT UNSC OVER CYPRUS DEAL', scene: { sky: [188, 206, 226], items: [{ k: 'tri', cx: 50, y: 12, w: 22, h: 56, c: [200, 60, 50] }, { k: 'box', x: 42, y: 66, w: 16, h: 10, c: [120, 120, 130] }, { k: 'stroke', x0: 20, y0: 84, x1: 38, y1: 74, c: GOLD }, { k: 'stroke', x0: 80, y0: 84, x1: 62, y1: 74, c: GOLD }, { k: 'disc', cx: 82, cy: 22, r: 8, c: RED }, { k: 'box', x: 74, y: 30, w: 16, h: 4, c: RED }] } },
  { city: 'BRASILIA', head: 'BRAZILIANS DUPED TO FIGHT', sub: 'LURED BY PAY, SOME NOW FIGHT FOR RUSSIA', scene: { sky: [206, 228, 214], items: [{ k: 'box', x: 8, y: 56, w: 84, h: 10, c: [120, 120, 130] }, { k: 'box', x: 20, y: 38, w: 44, h: 20, c: PAPER }, { k: 'tri', cx: 66, y: 40, w: 20, h: 18, c: PAPER }, { k: 'box', x: 66, y: 30, w: 4, h: 28, c: RED }, { k: 'disc', cx: 84, cy: 24, r: 7, c: GOLD }, { k: 'wave', x: 0, y: 84, w: 100, amp: 3, c: TEAL }] } },
  { city: 'PARIS', head: 'VIGILANTES INFLAME UNREST', sub: 'FAR-RIGHT GROUPS FUEL FRANCE UNREST, OFFICIALS SAY', scene: { sky: [232, 200, 170], items: [{ k: 'box', x: 10, y: 66, w: 80, h: 34, c: [150, 130, 110] }, { k: 'tri', cx: 30, cy: 26, w: 16, h: 42, c: [210, 90, 40] }, { k: 'tri', cx: 52, cy: 18, w: 18, h: 50, c: [230, 130, 50] }, { k: 'tri', cx: 74, cy: 30, w: 14, h: 38, c: [210, 90, 40] }, { k: 'box', x: 40, y: 78, w: 20, h: 8, c: GOLD }] } },
  { city: 'CARACAS', head: "VENEZUELA'S CAPITULATION", sub: 'RODRIGUEZ SIBLINGS AND CABELLO YIELD TO US', scene: { sky: [220, 210, 190], items: [{ k: 'box', x: 12, y: 34, w: 30, h: 66, c: [150, 140, 120] }, { k: 'box', x: 48, y: 22, w: 34, h: 78, c: [120, 110, 96] }, { k: 'bars', x: 16, y: 40, w: 22, h: 54, n: 3, c: GOLD }, { k: 'box', x: 52, y: 28, w: 26, h: 6, c: RED }, { k: 'box', x: 52, y: 36, w: 26, h: 6, c: BLUE }, { k: 'box', x: 52, y: 44, w: 26, h: 6, c: RED }] } },
  { city: 'DAMASCUS', head: 'FREED, STILL TRAPPED', sub: 'OUT OF A NOTORIOUS PRISON, STILL IN ITS TERROR', scene: { sky: [120, 120, 128], items: [{ k: 'box', x: 8, y: 20, w: 84, h: 70, c: [70, 70, 78] }, { k: 'bars', x: 12, y: 24, w: 76, h: 62, n: 7, c: [40, 40, 46] }, { k: 'disc', cx: 50, cy: 52, r: 10, c: GOLD }, { k: 'box', x: 0, y: 90, w: 100, h: 10, c: [60, 60, 66] }] } },
  { city: 'MANILA', head: 'DUTERTE HEARING, DAY 46', sub: "VP SARA'S IMPEACHMENT TRIAL CONTINUES TODAY", scene: { sky: [214, 200, 170], items: [{ k: 'box', x: 10, y: 58, w: 80, h: 8, c: [120, 96, 66] }, { k: 'box', x: 44, y: 30, w: 12, h: 28, c: [96, 76, 52] }, { k: 'stroke', x0: 50, y0: 30, x1: 50, y1: 14, c: INK }, { k: 'box', x: 30, y: 12, w: 40, h: 6, c: INK }, { k: 'disc', cx: 32, cy: 22, r: 6, c: GOLD }, { k: 'disc', cx: 68, cy: 22, r: 6, c: GOLD }, { k: 'stroke', x0: 32, y0: 28, x1: 46, y1: 34, c: INK }, { k: 'stroke', x0: 68, y0: 28, x1: 54, y1: 34, c: INK }] } },
];

const ALSO = [
  ['MOGADISHU', 'SOMALIA LAUNCHES DROUGHT PLATFORM'],
  ['WELLINGTON', "NZ NAME TEST SQUAD; O'ROURKE RETURNS"],
  ['CANBERRA', 'LYON AXED FROM AUSSIE SQUAD AFTER 13 YEARS'],
  ['LONDON', 'ARSENAL V MAN CITY TODAY, 16:30 UTC'],
  ['TURIN', 'COMO V JUVENTUS TONIGHT, 20:45 CET'],
  ['LA CORUNA', 'DEPOR V BARCA TODAY, 16:15 CET'],
  ['MADRID', 'REAL MADRID LOSE 1-2 TO ALAVES'],
  ['PARIS', 'PSG WIN 9 IN A ROW; 6 POINTS CLEAR'],
  ['MONTEVIDEO', 'PALMEIRAS WIN LIBERTADORES, 4TH TITLE'],
  ['NEW DELHI', 'PANT TOPS WTC SIXES, PASSES STOKES'],
  ['NEW DELHI', 'KAPIL DEV ON SIRAJ SNUB'],
  ['NEW DELHI', 'AAP: BILL KEEPS BJP 25 YEARS'],
  ['NEW DELHI', 'HARYANA HONEYTRAP PROBE; THAI POLICE'],
  ['NEW DELHI', 'J&K LAW UNIVERSITY NOTIFIED'],
  ['NEW DELHI', 'DENMARK EYES INDIA DEFENCE TIES'],
  ['NEW DELHI', 'INDIA SHIP RECYCLING SURGE'],
  ['NEW DELHI', 'PENSION FUNDS URGED INTO VC'],
  ['QUITO', 'ECUADOR VOTES TODAY AFTER EL NINO FLOODS'],
  ['LONDON', 'CATHERINE FILM AIRS TONIGHT, 18:40 BBC ONE'],
  ['THE HAGUE', 'DUTERTE TRIAL OPENS MONDAY'],
  ['GENEVA', "GUKESH 'ALMOST RECOVERED' AFTER GAME 4"],
  ['WORLD', 'NVIDIA PAUSES SE ASIA SHIPMENTS'],
  ['WORLD', 'DINOSAURS ATE DIFFERENTLY, STUDY SAYS'],
  ['WORLD', 'GTA 6 PC PORT PROGRESSES'],
  ['WORLD', 'HOMEPOD MINI 2 LEAKED BY RETAIL STORE'],
  ['WORLD', 'WORDLE #1989 OUT FOR SUNDAY'],
  ['LUSAIL', 'F1 STANDS BY QATAR FINALE'],
  ['NEW DELHI', 'UP BJP CHIEF ON SECURITY'],
];

const NUMBERS = [
  ['38.7M', 'SPANIARDS VOTE'],
  ['176', 'SEATS FOR MAJORITY'],
  ['2-2', 'CHESS AFTER 4 DRAWS'],
  ['13TH', 'CAREER POLE, RUSSELL'],
  ['$96.57', 'BRENT BEFORE OPEC+'],
  ['850', 'MAX LOK SABHA SEATS'],
];

const REGIONS = [
  ['EUROPE', 13, [31, 68, 120]],
  ['MIDDLE EAST', 4, [178, 120, 40]],
  ['ASIA', 11, [178, 34, 34]],
  ['AFRICA', 1, [74, 128, 66]],
  ['AMERICAS', 6, [18, 110, 105]],
  ['OCEANIA', 2, [120, 90, 160]],
  ['WORLD', 6, [90, 90, 96]],
];

const CLOCK = [
  ['08:00', 'SPAIN POLLS OPEN'],
  ['13:00', 'OPEC+ MEETS IN VIENNA'],
  ['14:00', 'CHESS GAME 5, GENEVA'],
  ['14:00', 'DAVIS CUP FINAL, BOLOGNA'],
  ['16:30', 'ARSENAL V MAN CITY'],
  ['18:40', 'CATHERINE FILM, BBC ONE'],
  ['19:00', 'SPAIN POLLS CLOSE'],
  ['20:30', 'TRUMP MEETS PUTIN'],
  ['21:30', 'SPAIN RESULTS BRIEFING'],
];

/* Map pins: [label, lon, lat, dx, dy] — dx/dy nudge the number tag. */
const PINS = [
  ['1 JERUSALEM', 35.2, 31.8, 10, 10],
  ['2 NEW DELHI', 77.2, 28.6, 8, -14],
  ['3 GENEVA', 6.1, 46.2, -48, -14],
  ['4 BOLOGNA', 11.3, 44.5, 12, -14],
  ['5 LUSAIL', 51.5, 25.5, 10, 10],
  ['6 WASHINGTON', -77.0, 38.9, -72, -12],
  ['7 ANKARA', 32.9, 39.9, 12, 10],
  ['8 BRASILIA', -47.9, -15.8, -72, 6],
  ['9 PARIS', 2.35, 48.9, -42, 12],
  ['10 CARACAS', -66.9, 10.5, 10, -14],
  ['11 DAMASCUS', 36.3, 33.5, -62, 8],
  ['12 MANILA', 121.0, 14.6, -64, -14],
];

/* ------------------------------------------------------------------ */
/* Layout.                                                             */
/* ------------------------------------------------------------------ */
const MARGIN = 8;
const CONTENT_W = SHEET_W - MARGIN * 2;

function sectionLabel(text, y) {
  drawText(text, MARGIN, y, 1, RED);
  paintBox(MARGIN + measure(text, 1) + 8, y + 3, SHEET_W - MARGIN - (MARGIN + measure(text, 1) + 8), 1, [190, 180, 160]);
}

function drawMasthead() {
  paintBox(0, 0, SHEET_W, 4, RED);
  drawText('THE SUNDAY MERIDIAN', SHEET_W / 2, 10, 4, INK, 'c');
  drawText('SUNDAY, 29 NOVEMBER 2026', SHEET_W / 2, 44, 2, RED, 'c');
  drawText('43 STORIES • 6 CONTINENTS • ONE DAY', SHEET_W / 2, 62, 2, INK, 'c');
  paintBox(MARGIN, 80, CONTENT_W, 1, INK);
}

function drawRegionBar(y) {
  const cellW = Math.floor(CONTENT_W / REGIONS.length);
  REGIONS.forEach(([name, count, col], i) => {
    const x = MARGIN + i * cellW;
    const w = i === REGIONS.length - 1 ? SHEET_W - MARGIN - x : cellW;
    paintBox(x, y, w, 20, col);
    drawText(name + ' ' + count, x + w / 2, y + 7, 1, [255, 255, 255], 'c');
  });
}

function drawNumbers(y) {
  const cellW = Math.floor(CONTENT_W / NUMBERS.length);
  NUMBERS.forEach(([big, small], i) => {
    const x = MARGIN + i * cellW;
    const w = i === NUMBERS.length - 1 ? SHEET_W - MARGIN - x : cellW;
    paintBox(x, y, w, 36, [255, 255, 255]);
    paintFrame(x, y, w, 36, [200, 190, 170], 1);
    drawText(big, x + w / 2, y + 5, 2, RED, 'c');
    drawText(small, x + w / 2, y + 24, 1, INK, 'c');
  });
}

function drawHeroes(y) {
  const pw = 330, ph = 182, gap = 9;
  HEROES.forEach((hero, i) => {
    const x = MARGIN + i * (pw + gap);
    paintBox(x, y, pw, ph, [255, 255, 255]);
    paintFrame(x, y, pw, ph, INK, 2);
    paintScene(x + 2, y + 2, pw - 4, 100, hero.scene);
    drawText(hero.place, x + 8, y + 108, 1, RED);
    const lines = wrapWords(hero.head, 2, pw - 16, 2);
    lines.forEach((ln, li) => drawText(ln, x + 8, y + 122 + li * 15, 2, INK));
    drawText(clipChars(hero.sub, 1, pw - 16), x + 8, y + 122 + lines.length * 15 + 2, 1, [90, 90, 96]);
  });
}

function drawGrid(y) {
  const cw = 249, ch = 76, gapX = 4;
  GRID.forEach((g, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = MARGIN + col * (cw + gapX);
    const yy = y + row * ch;
    paintBox(x, yy, cw, ch, [255, 255, 255]);
    paintFrame(x, yy, cw, ch, [200, 190, 170], 1);
    paintScene(x + 5, yy + 6, 62, 64, g.scene);
    const tx = x + 73;
    drawText(g.city + ' - ' + (i + 1), tx, yy + 7, 1, RED);
    const headLines = wrapWords(g.head, 1, cw - 78, 2);
    headLines.forEach((ln, li) => drawText(ln, tx, yy + 18 + li * 9, 1, INK));
    const subLines = wrapWords(g.sub, 1, cw - 78, 2);
    subLines.forEach((ln, li) => drawText(ln, tx, yy + 18 + headLines.length * 9 + li * 9, 1, [90, 90, 96]));
  });
}

function drawMap(y) {
  const mx = MARGIN, my = y, mw = 620, mh = 112;
  paintBox(mx, my, mw, mh, SEA);
  paintFrame(mx, my, mw, mh, INK, 1);
  const land = [
    [2, 8, 26, 40], [22, 52, 12, 40], [47, 8, 10, 22], [47, 34, 11, 34],
    [57, 8, 35, 40], [80, 62, 10, 16], [30, 6, 8, 10], [92, 30, 6, 14],
  ];
  for (const [lx, ly, lw, lh] of land) {
    paintBox(mx + Math.round((lx * mw) / 100), my + Math.round((ly * mh) / 100),
      Math.round((lw * mw) / 100), Math.round((lh * mh) / 100), LAND);
  }
  drawText('PACIFIC', mx + 60, my + 52, 1, [110, 140, 160]);
  drawText('ATLANTIC', mx + 210, my + 52, 1, [110, 140, 160]);
  drawText('INDIAN', mx + 430, my + 78, 1, [110, 140, 160]);
  const projX = (lon) => mx + Math.round(((lon + 180) / 360) * mw);
  const projY = (lat) => my + Math.round(((75 - lat) / 125) * mh);
  for (const [label, lon, lat, dx, dy] of PINS) {
    const px = projX(lon), py = projY(lat);
    paintDisc(px, py, 4, RED);
    paintRing(px, py, 6, [255, 255, 255]);
    const num = label.split(' ')[0];
    const tagW = measure(num, 1) + 4;
    paintBox(px + dx, py + dy, tagW, 9, [255, 255, 255]);
    paintFrame(px + dx, py + dy, tagW, 9, RED, 1);
    drawText(num, px + dx + 2, py + dy + 1, 1, RED);
  }
  /* Key on the right. */
  const kx = mx + mw + 12, kw = SHEET_W - MARGIN - kx;
  paintBox(kx, my, kw, mh, [255, 255, 255]);
  paintFrame(kx, my, kw, mh, [200, 190, 170], 1);
  PINS.forEach(([label], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    drawText(label, kx + 8 + col * Math.floor(kw / 2), my + 8 + row * 17, 1, INK);
  });
}

function drawClock(y) {
  const cw = Math.floor(CONTENT_W / 3);
  CLOCK.forEach(([time, what], i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = MARGIN + col * cw;
    const yy = y + row * 18;
    drawText(time, x, yy, 1, RED);
    drawText(what, x + 42, yy, 1, INK);
    paintDisc(x + 34, yy + 3, 2, RED);
  });
}

function drawAlso(y) {
  const colW = 500;
  ALSO.forEach(([city, head], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = MARGIN + col * (colW + 8);
    const yy = y + row * 10;
    const line = (i + 1) + '. ' + city + ' - ' + head;
    drawText(clipChars(line, 1, colW), x, yy, 1, i % 2 === 0 ? INK : [60, 60, 66]);
  });
}

function drawFooter(y) {
  paintBox(MARGIN, y, CONTENT_W, 1, INK);
  drawText('SOURCES: REUTERS, AP, AFP, BBC, AL JAZEERA, BLOOMBERG, NYT, CHESS.COM, ATP, PREMIER LEAGUE, BBC ONE', SHEET_W / 2, y + 6, 1, [90, 90, 96], 'c');
  drawText('DATE CHECK: EVERY STORY HAPPENED OR WAS FIRST REPORTED ON SUNDAY 29 NOVEMBER 2026. ITEMS DATED 28 NOV UTC CARRY A 29 NOV IST FIRST-REPORT TIME.', SHEET_W / 2, y + 16, 1, [90, 90, 96], 'c');
  drawText("LEFT OUT ON PURPOSE: THE LA 5.0 QUAKE, THE KUNAR BLAST, TAIWAN'S VOTE AND THE EL NINO FLOODS ALL BELONG TO 28 NOV.", SHEET_W / 2, y + 26, 1, [90, 90, 96], 'c');
  paintBox(0, SHEET_H - 4, SHEET_W, 4, RED);
}

/* ------------------------------------------------------------------ */
/* PNG writer: filter-0 scanlines, zlib via stdlib, CRC32 by table.    */
/* ------------------------------------------------------------------ */
function buildCrcTable() {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
}
const CRC_TABLE = buildCrcTable();

function crc32Of(data) {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(kind, payload) {
  const out = Buffer.alloc(12 + payload.length);
  out.writeUInt32BE(payload.length, 0);
  out.write(kind, 4, 'ascii');
  payload.copy(out, 8);
  const crcIn = Buffer.concat([Buffer.from(kind, 'ascii'), payload]);
  out.writeUInt32BE(crc32Of(crcIn), 8 + payload.length);
  return out;
}

function encodePng() {
  const stride = SHEET_W * 3;
  const raw = Buffer.alloc(SHEET_H * (stride + 1));
  for (let row = 0; row < SHEET_H; row++) {
    raw[row * (stride + 1)] = 0;
    canvas.copy(raw, row * (stride + 1) + 1, row * stride, (row + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(SHEET_W, 0);
  ihdr.writeUInt32BE(SHEET_H, 4);
  ihdr[8] = 8;   /* bit depth */
  ihdr[9] = 2;   /* colour type: truecolour */
  ihdr[10] = 0;  /* compression */
  ihdr[11] = 0;  /* filter */
  ihdr[12] = 0;  /* interlace */
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ------------------------------------------------------------------ */
/* Compose the sheet, top to bottom.                                   */
/* ------------------------------------------------------------------ */
function render() {
  paintBox(0, 0, SHEET_W, SHEET_H, PAPER);
  drawMasthead();
  drawRegionBar(84);
  drawText('THE DAY IN NUMBERS', MARGIN, 110, 1, RED);
  drawNumbers(122);
  drawHeroes(164);
  sectionLabel('THE WORLD IN TWELVE FRAMES', 356);
  drawGrid(370);
  sectionLabel('WHERE IT HAPPENED', 606);
  drawMap(620);
  sectionLabel('BY THE CLOCK - UTC', 744);
  drawClock(758);
  sectionLabel('ALSO ON SUNDAY', 818);
  drawAlso(830);
  drawFooter(976);
}

render();
const png = encodePng();
const target = path.join(__dirname, 'entry.png');
fs.writeFileSync(target, png);
console.log('wrote ' + target + ' (' + png.length + ' bytes)');
