// The Sunday Meridian — one-image summary of Sunday 29 November 2026.
// Deterministic Node stdlib generator: own 5x7 bitmap font, own PNG encoder.
// No network, no packages; two runs produce byte-identical entry.png.
'use strict';
const fs = require('fs');
const zlib = require('zlib');

const W = 1024, H = 1024;
const px = new Uint8Array(W * H * 3);
function setPx(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) setPx(i, j, c); }
function frame(x, y, w, h, c, t) { rect(x, y, w, t, c); rect(x, y + h - t, w, t, c); rect(x, y, t, h, c); rect(x + w - t, y, t, h, c); }
function line(x0, y0, x1, y1, c, t) {
  const dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let s = 0; s <= n; s++) {
    const x = Math.round(x0 + dx * s / n), y = Math.round(y0 + dy * s / n);
    for (let a = 0; a < (t || 1); a++) for (let b = 0; b < (t || 1); b++) setPx(x + a, y + b, c);
  }
}
function disc(cx, cy, r, c) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) setPx(cx + i, cy + j, c); }
function tri(x0, y0, x1, y1, x2, y2, c) {
  const minx = Math.min(x0, x1, x2), maxx = Math.max(x0, x1, x2), miny = Math.min(y0, y1, y2), maxy = Math.max(y0, y1, y2);
  const d = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0); if (!d) return;
  for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
    const a = ((x - x0) * (y2 - y0) - (y - y0) * (x2 - x0)) / d;
    const b = ((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0)) / d;
    if (a >= 0 && b >= 0 && a + b <= 1) setPx(x, y, c);
  }
}

// ---- 5x7 bitmap font ----
const F = {
 'A':[14,17,17,31,17,17,17],'B':[30,17,17,30,17,17,30],'C':[14,17,16,16,16,17,14],'D':[30,17,17,17,17,17,30],
 'E':[31,16,16,30,16,16,31],'F':[31,16,16,30,16,16,16],'G':[14,17,16,23,17,17,15],'H':[17,17,17,31,17,17,17],
 'I':[14,4,4,4,4,4,14],'J':[7,2,2,2,2,18,12],'K':[17,18,20,24,20,18,17],'L':[16,16,16,16,16,16,31],
 'M':[17,27,21,21,17,17,17],'N':[17,25,21,19,17,17,17],'O':[14,17,17,17,17,17,14],'P':[30,17,17,30,16,16,16],
 'Q':[14,17,17,17,21,18,13],'R':[30,17,17,30,20,18,17],'S':[15,16,16,14,1,1,30],'T':[31,4,4,4,4,4,4],
 'U':[17,17,17,17,17,17,14],'V':[17,17,17,17,17,10,4],'W':[17,17,17,21,21,27,17],'X':[17,10,4,4,4,10,17],
 'Y':[17,10,4,4,4,4,4],'Z':[31,1,2,4,8,16,31],
 '0':[14,17,19,21,25,17,14],'1':[4,12,4,4,4,4,14],'2':[14,17,1,2,4,8,31],'3':[31,2,4,2,1,17,14],
 '4':[2,6,10,18,31,2,2],'5':[31,16,30,1,1,17,14],'6':[6,8,16,30,17,17,14],'7':[31,1,2,4,8,8,8],
 '8':[14,17,17,14,17,17,14],'9':[14,17,17,15,1,2,12],
 ' ':[0,0,0,0,0,0,0],'.':[0,0,0,0,0,12,12],',':[0,0,0,0,12,4,8],"'":[4,4,8,0,0,0,0],
 '-':[0,0,0,31,0,0,0],':':[0,12,12,0,12,12,0],'/':[1,1,2,4,8,16,16],'(':[2,4,8,8,8,4,2],
 ')':[8,4,2,2,2,4,8],'$':[4,15,20,14,5,30,4],'%':[24,25,2,4,8,19,3],'+':[0,4,4,31,4,4,0],
 '!':[4,4,4,4,4,0,4],'?':[14,17,1,2,4,0,4],'&':[12,18,20,8,21,18,13],';':[0,12,12,0,12,4,8],
 '*':[0,4,21,14,21,4,0],'=':[0,0,31,0,31,0,0],'#':[10,10,31,10,31,10,10]
};
function textW(s, sc) { return s.length * 6 * sc - sc; }
function drawText(x, y, s, sc, c, bold) {
  s = String(s).toUpperCase();
  for (let k = 0; k < s.length; k++) {
    const g = F[s[k]] || F['?'];
    for (let r = 0; r < 7; r++) for (let b = 0; b < 5; b++) {
      if (g[r] & (16 >> b)) {
        for (let a = 0; a < sc; a++) for (let d = 0; d < sc; d++) setPx(x + k * 6 * sc + b * sc + a, y + r * sc + d, c);
        if (bold) for (let a = 0; a < sc; a++) for (let d = 0; d < sc; d++) setPx(x + k * 6 * sc + b * sc + a + sc, y + r * sc + d, c);
      }
    }
  }
}
function drawTextC(cx, y, s, sc, c, bold) { drawText(Math.round(cx - textW(s, sc) / 2), y, s, sc, c, bold); }
function wrapText(x, y, s, maxChars, sc, c, lh, bold) {
  const words = String(s).split(' '); let cur = '', n = 0;
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars && cur) { drawText(x, y + n * lh, cur, sc, c, bold); n++; cur = w; }
    else cur = (cur + ' ' + w).trim();
  }
  if (cur) { drawText(x, y + n * lh, cur, sc, c, bold); n++; }
  return n;
}

// ---- PNG encoder ----
function crc32(buf) {
  let table = crc32.t;
  if (!table) { table = crc32.t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; } }
  let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG() {
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W * 3 + 1)] = 0;
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

// ---- palette ----
const PAPER = [247, 242, 231], INK = [26, 26, 40], RED = [178, 34, 34], BLUE = [36, 74, 140],
  SKY = [174, 205, 232], SEA = [90, 140, 190], LAND = [203, 186, 145], GREY = [110, 110, 118],
  DARK = [52, 56, 68], GOLD = [196, 150, 40], GREEN = [70, 130, 80], WHITE = [252, 250, 244],
  ORANGE = [220, 120, 40], TEAL = [40, 130, 140], BROWN = [130, 92, 60], SAND = [232, 214, 175];

// ---- scene painters: a recognisable drawn scene inside (x,y,w,h) ----
function scVote(x, y, w, h) { // ballot box under Spanish red-yellow-red stripes
  rect(x, y, w, h, SKY);
  rect(x, y + 4, w, 7, RED); rect(x, y + 11, w, 7, GOLD); rect(x, y + 18, w, 7, RED);
  rect(x + Math.floor(w / 2) - 22, y + h - 32, 44, 24, BLUE); rect(x + Math.floor(w / 2) - 12, y + h - 38, 24, 4, INK);
  tri(x + Math.floor(w / 2) - 5, y + 30, x + Math.floor(w / 2) + 9, y + 30, x + Math.floor(w / 2) + 2, y + h - 38, WHITE);
  disc(x + 14, y + 34, 4, RED); disc(x + w - 14, y + 38, 4, GOLD);
}
function scSummit(x, y, w, h) { // two flags on snowy Alaskan peaks
  rect(x, y, w, h, [196, 210, 232]);
  tri(x, y + h, x + Math.floor(w / 3), y + 10, x + Math.floor(2 * w / 3), y + h, [120, 130, 150]);
  tri(x + Math.floor(w / 3), y + h, x + Math.floor(2 * w / 3), y + 16, x + w, y + h, WHITE);
  rect(x + 10, y + 8, 22, 13, RED); rect(x + 10, y + 14, 22, 3, WHITE); rect(x + 10, y + 17, 22, 4, BLUE);
  rect(x + w - 32, y + 8, 22, 13, WHITE); rect(x + w - 32, y + 8, 22, 4, BLUE); rect(x + w - 32, y + 17, 22, 4, RED);
  line(x + 32, y + 8, x + 32, y + 34, INK, 2); line(x + w - 32, y + 8, x + w - 32, y + 34, INK, 2);
  rect(x + Math.floor(w / 2) - 16, y + h - 16, 32, 8, BROWN);
}
function scOil(x, y, w, h) { // oil derrick, barrels and a rising price line
  rect(x, y, w, h, [226, 214, 170]);
  line(x + 18, y + h - 8, x + 34, y + 8, INK, 3); line(x + 46, y + h - 8, x + 34, y + 8, INK, 3);
  line(x + 24, y + h - 20, x + 40, y + h - 20, INK, 2); line(x + 28, y + h - 32, x + 36, y + h - 32, INK, 2);
  rect(x + w - 30, y + h - 22, 10, 14, RED); rect(x + w - 42, y + h - 22, 10, 14, BLUE);
  line(x + w - 62, y + 26, x + w - 46, y + 18, GREEN, 3); line(x + w - 46, y + 18, x + w - 28, y + 10, GREEN, 3);
  disc(x + w - 28, y + 10, 3, GREEN);
}
function scPodium(x, y, w, h) { // two podiums, a rotating premiership
  rect(x, y, w, h, [210, 220, 235]);
  rect(x + 10, y + h - 28, 24, 20, BLUE); rect(x + w - 34, y + h - 28, 24, 20, TEAL);
  disc(x + 22, y + h - 38, 6, BROWN); disc(x + w - 22, y + h - 38, 6, BROWN);
  line(x + 32, y + 12, x + w - 32, y + 12, GOLD, 3); tri(x + w - 32, y + 12, x + w - 40, y + 8, x + w - 40, y + 16, GOLD);
  drawText(x + 16, y + h - 24, '1', 1, WHITE, true); drawText(x + w - 28, y + h - 24, '2', 1, WHITE, true);
}
function scParliament(x, y, w, h) { // parliament dome and columns
  rect(x, y, w, h, SKY);
  rect(x + 8, y + h - 12, w - 16, 5, WHITE);
  for (let i = 0; i < 4; i++) rect(x + 10 + i * Math.floor((w - 16) / 4), y + h - 34, 6, 22, WHITE);
  tri(x + 6, y + h - 34, x + w - 6, y + h - 34, x + Math.floor(w / 2), y + 6, GOLD);
  disc(x + Math.floor(w / 2), y + 8, 3, RED);
}
function scChess(x, y, w, h) { // chessboard with king and queen
  rect(x, y, w, h, BROWN);
  const s = Math.floor(Math.min(w, h) / 8);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 0) rect(x + c * s, y + r * s, s, s, WHITE);
  disc(x + 2 * s + Math.floor(s / 2), y + 2 * s + Math.floor(s / 2), Math.floor(s / 2), GOLD);
  disc(x + 5 * s + Math.floor(s / 2), y + 5 * s + Math.floor(s / 2), Math.floor(s / 2), INK);
}
function scTennis(x, y, w, h) { // tennis court, net and ball
  rect(x, y, w, h, GREEN);
  rect(x + 4, y + 4, w - 8, h - 8, [90, 160, 100]); frame(x + 4, y + 4, w - 8, h - 8, WHITE, 1);
  line(x, y + Math.floor(h / 2), x + w, y + Math.floor(h / 2), WHITE, 2);
  disc(x + Math.floor(w / 3), y + Math.floor(h / 3), 6, GOLD); disc(x + Math.floor(2 * w / 3), y + Math.floor(2 * h / 3), 5, WHITE);
}
function scRace(x, y, w, h) { // formula car under a chequered flag
  rect(x, y, w, h, SKY); rect(x, y + h - 10, w, 10, DARK);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) if ((r + c) % 2 === 0) rect(x + w - 26 + c * 6, y + 4 + r * 6, 6, 6, INK);
  rect(x + 8, y + h - 24, 34, 8, RED); tri(x + 42, y + h - 24, x + 52, y + h - 20, x + 42, y + h - 16, RED);
  disc(x + 16, y + h - 14, 4, INK); disc(x + 36, y + h - 14, 4, INK);
  line(x + 8, y + h - 26, x + 20, y + h - 30, BLUE, 2);
}
function scCloud(x, y, w, h) { // cloud over server racks, one flashing red
  rect(x, y, w, h, [40, 48, 84]);
  disc(x + 20, y + 12, 9, WHITE); disc(x + 32, y + 10, 11, WHITE); disc(x + 44, y + 13, 8, WHITE);
  rect(x + 8, y + h - 24, 18, 16, GREY); rect(x + w - 26, y + h - 24, 18, 16, GREY);
  disc(x + 17, y + h - 20, 3, GREEN); disc(x + w - 17, y + h - 20, 3, RED);
  line(x + 17, y + h - 16, x + 17, y + h - 10, GREEN, 1); line(x + w - 17, y + h - 16, x + w - 17, y + h - 10, RED, 1);
}
function scRocket(x, y, w, h) { // missile rising past a shield
  rect(x, y, w, h, [196, 178, 205]);
  tri(x + Math.floor(w / 2) - 4, y + 6, x + Math.floor(w / 2) + 4, y + 6, x + Math.floor(w / 2), y + 22, WHITE);
  rect(x + Math.floor(w / 2) - 4, y + 22, 8, 14, RED);
  tri(x + Math.floor(w / 2) - 10, y + 30, x + Math.floor(w / 2) - 4, y + 30, x + Math.floor(w / 2) - 4, y + 38, ORANGE);
  tri(x + Math.floor(w / 2) + 4, y + 30, x + Math.floor(w / 2) + 10, y + 30, x + Math.floor(w / 2) + 4, y + 38, ORANGE);
  disc(x + Math.floor(w / 2), y + h - 8, 4, GOLD);
  rect(x + 6, y + h - 18, 14, 12, BLUE); tri(x + 6, y + h - 18, x + 20, y + h - 18, x + 13, y + h - 26, BLUE);
}
function scCrowd(x, y, w, h) { // march with banners and flags
  rect(x, y, w, h, [214, 224, 238]); rect(x, y + h - 10, w, 10, GREY);
  rect(x + 8, y + 6, 26, 11, GREEN); rect(x + w - 36, y + 4, 28, 11, GOLD);
  for (let i = 0; i < 8; i++) { const cx = x + 10 + i * Math.floor((w - 16) / 8); disc(cx, y + h - 20, 4, BROWN); rect(cx - 4, y + h - 16, 8, 7, i % 2 ? TEAL : GOLD); }
}
function scPalace(x, y, w, h) { // government palace with flag
  rect(x, y, w, h, SKY);
  rect(x + 8, y + h - 26, w - 16, 18, SAND); tri(x + 6, y + h - 26, x + w - 6, y + h - 26, x + Math.floor(w / 2), y + 8, WHITE);
  for (let i = 0; i < 3; i++) rect(x + 14 + i * Math.floor((w - 24) / 3), y + h - 22, 5, 12, INK);
  line(x + Math.floor(w / 2), y + 4, x + Math.floor(w / 2), y + 14, INK, 1);
  rect(x + Math.floor(w / 2) + 1, y + 4, 12, 7, GOLD); rect(x + Math.floor(w / 2) + 1, y + 6, 12, 3, BLUE);
}
function scPrison(x, y, w, h) { // prison bars and an open door
  rect(x, y, w, h, [120, 124, 140]);
  for (let i = 0; i < 5; i++) rect(x + 6 + i * Math.floor((w - 12) / 5), y + 4, 3, h - 8, INK);
  rect(x + w - 20, y + 8, 14, h - 16, BROWN); disc(x + w - 12, y + Math.floor(h / 2), 2, GOLD);
}
function scCourt(x, y, w, h) { // courthouse columns and gavel
  rect(x, y, w, h, SKY); tri(x + 6, y + 14, x + w - 6, y + 14, x + Math.floor(w / 2), y + 2, WHITE);
  for (let i = 0; i < 4; i++) rect(x + 12 + i * Math.floor((w - 20) / 4), y + 16, 6, 22, WHITE);
  rect(x + 6, y + 38, w - 12, 5, WHITE);
  line(x + w - 24, y + 8, x + w - 8, y + 20, BROWN, 3);
}
const SCENES = { vote: scVote, summit: scSummit, oil: scOil, podium: scPodium, parliament: scParliament, chess: scChess, tennis: scTennis, race: scRace, cloud: scCloud, rocket: scRocket, crowd: scCrowd, palace: scPalace, prison: scPrison, court: scCourt };

// ---- page ----
rect(0, 0, W, H, PAPER);
frame(6, 6, W - 12, H - 12, INK, 3);

// masthead
drawTextC(512, 16, 'THE SUNDAY MERIDIAN', 5, INK, true);
rect(24, 52, W - 48, 3, RED);
rect(24, 60, W - 48, 34, INK);
drawTextC(512, 68, 'SUNDAY, 29 NOVEMBER 2026', 3, WHITE, true);
drawTextC(512, 100, '43 STORIES - 6 CONTINENTS - ONE DAY', 2, RED, true);
drawTextC(512, 118, 'EUROPE 13 - MIDDLE EAST 4 - ASIA 11 - AFRICA 1 - AMERICAS 6 - OCEANIA 2 - WORLD 6', 1, INK);

// day in numbers
const NUMS = [['38.7M', 'SPANIARDS VOTE TODAY'], ['176', 'SEATS FOR A MAJORITY'], ['2-2', 'CHESS AFTER 4 DRAWS'], ['13TH', 'CAREER POLE, RUSSELL'], ['$96.57', 'BRENT AHEAD OF OPEC+'], ['850', 'MAX LOK SABHA SEATS']];
NUMS.forEach((n, i) => {
  const x = 24 + i * 163;
  rect(x, 132, 155, 44, WHITE); frame(x, 132, 155, 44, INK, 1);
  drawTextC(x + 77, 138, n[0], 2, RED, true);
  drawTextC(x + 77, 158, n[1], 1, INK);
});

// hero panels
const HEROES = [
  { s: 'vote', place: 'MADRID, SPAIN', head: 'SPAIN VOTES TODAY', sub: 'SNAP ELECTION - 38.7M VOTERS - PP AND VOX EYE 176-SEAT MAJORITY' },
  { s: 'summit', place: 'ANCHORAGE, ALASKA', head: 'TRUMP MEETS PUTIN TODAY', sub: 'CEASEFIRE ON THE TABLE - 11:30 LOCAL - ZELENSKYY LEFT OUT' },
  { s: 'oil', place: 'VIENNA', head: 'OPEC+ MEETS ON 2027 QUOTAS', sub: 'ROLLOVER EXPECTED INTO Q1 2027 - BRENT 96.57 - UAE ABSENT' }
];
HEROES.forEach((hh, i) => {
  const x = 24 + i * 328, y = 186, w = 320, h = 188;
  rect(x, y, w, h, WHITE); frame(x, y, w, h, INK, 2);
  SCENES[hh.s](x + 4, y + 4, w - 8, 92);
  drawText(x + 10, y + 102, hh.place, 1, RED, true);
  wrapText(x + 10, y + 114, hh.head, 24, 2, INK, 17, true);
  wrapText(x + 10, y + 152, hh.sub, 48, 1, DARK, 10);
});

// grid of 12
const GRID = [
  { s: 'podium', place: 'JERUSALEM', head: 'UNITY TALKS DUE TODAY', sub: 'NETANYAHU OFFERS EISENKOT PM-FIRST ROTATION' },
  { s: 'parliament', place: 'NEW DELHI', head: 'DELIMITATION SPLIT', sub: 'DMK BACKS BILL - 97 MPS GET NEW SEATS - BLOC TO OPPOSE' },
  { s: 'chess', place: 'GENEVA', head: 'CHESS STAYS LEVEL 2-2', sub: 'GAME 4 DRAWN - GAME 5 TODAY AT 15:00 CET' },
  { s: 'tennis', place: 'BOLOGNA', head: 'DAVIS CUP FINAL TODAY', sub: 'ITALY V SPAIN 15:00 CET - SPAIN BEAT GB 2-0' },
  { s: 'race', place: 'LUSAIL', head: 'RUSSELL ON POLE', sub: '1:21.695 BEATS ANTONELLI BY 0.128 - RACE TODAY' },
  { s: 'cloud', place: 'WASHINGTON', head: 'USAF CLOUD BREACHED', sub: 'HACKERS GOT INTO CLOUD ONE - CRITICAL PARTS NOT HIT' },
  { s: 'rocket', place: 'ANKARA', head: 'TURKEY FLAGS BRAHMOS SALE', sub: 'SECURITY FEARS AT UNSC OVER INDIA-CYPRUS DEAL' },
  { s: 'crowd', place: 'BRASILIA', head: 'BRAZILIANS DUPED', sub: 'NYT: LURED BY HIGH PAY INTO FIGHTING FOR RUSSIA' },
  { s: 'crowd', place: 'PARIS', head: 'VIGILANTES FUEL UNREST', sub: 'NYT: FAR-RIGHT GROUPS FUEL FRANCES STREET UNREST' },
  { s: 'palace', place: 'CARACAS', head: 'VENEZUELAS CAPITULATION', sub: 'NYT ON THE RODRIGUEZ TRIO AND THE US TURN' },
  { s: 'prison', place: 'DAMASCUS', head: 'FREED, STILL TRAPPED', sub: 'NYT: OUT OF A SYRIAN PRISON, STILL HAUNTED' },
  { s: 'court', place: 'MANILA', head: 'DUTERTE TRIAL DAY 46', sub: 'SARA IMPEACHMENT HEARING TODAY - ICC TRIAL MONDAY' }
];
GRID.forEach((g, i) => {
  const col = i % 4, row = Math.floor(i / 4);
  const x = 24 + col * 247, y = 382 + row * 99, w = 239, h = 93;
  rect(x, y, w, h, WHITE); frame(x, y, w, h, GREY, 1);
  SCENES[g.s](x + 4, y + 4, 62, 44);
  drawText(x + 72, y + 6, g.place, 1, RED, true);
  wrapText(x + 72, y + 18, g.head, 12, 2, INK, 16, true);
  wrapText(x + 8, y + 56, g.sub, 36, 1, DARK, 9);
});

// map + timeline row
const MY = 682;
drawText(24, MY, 'WHERE IT HAPPENED', 2, INK, true);
rect(24, MY + 20, 500, 120, SEA); frame(24, MY + 20, 500, 120, INK, 1);
// crude continents
rect(52, MY + 44, 74, 32, LAND); rect(84, MY + 74, 34, 38, LAND); // Americas
rect(238, MY + 34, 62, 24, LAND); rect(252, MY + 58, 44, 48, LAND); // Europe/Africa
rect(308, MY + 34, 118, 32, LAND); rect(340, MY + 64, 40, 22, LAND); // Asia
rect(432, MY + 92, 48, 20, LAND); // Oceania
const DOTS = [[300, 44], [70, 40], [320, 42], [340, 62], [390, 58], [310, 46], [318, 52], [355, 66], [110, 62], [335, 52], [130, 92], [440, 72]];
DOTS.forEach((d, i) => { const cx = 24 + d[0], cy = MY + 20 + d[1]; disc(cx, cy, 7, RED); const s = String(i + 1); drawText(cx - Math.floor(textW(s, 1) / 2), cy - 3, s, 1, WHITE, true); });
drawText(24, MY + 146, '1 MADRID 2 ANCHORAGE 3 VIENNA 4 JERUSALEM 5 DELHI 6 GENEVA', 1, INK);
drawText(24, MY + 156, '7 BOLOGNA 8 LUSAIL 9 WASHINGTON 10 ANKARA 11 CARACAS 12 MANILA', 1, INK);

drawText(544, MY, 'BY THE CLOCK - UTC', 2, INK, true);
const CLOCK = ['08:00 SPAIN POLLS OPEN - 38.7M VOTERS', '13:00 OPEC+ MINISTERS MEET IN VIENNA', '14:00 CHESS GAME 5 BEGINS IN GENEVA', '14:00 DAVIS CUP FINAL - ITALY V SPAIN', '16:30 ARSENAL V MAN CITY AT EMIRATES', '18:40 CATHERINE FILM AIRS ON BBC ONE', '19:00 SPAIN POLLS CLOSE', '20:30 TRUMP AND PUTIN MEET IN ANCHORAGE', '21:30 SPAIN PROVISIONAL RESULTS DUE'];
CLOCK.forEach((c, i) => drawText(544, MY + 22 + i * 14, c, 1, i % 2 ? DARK : INK));

// also on Sunday — 28 one-liners, two columns of 14
drawText(24, 856, 'ALSO ON SUNDAY', 2, RED, true);
const ALSO = [
  'SOMALIA LAUNCHES DROUGHT PLATFORM',
  "NZ NAME TEST SQUAD - O'ROURKE RETURNS",
  'LYON AXED FROM AUSSIE SQUAD AFTER 13 YEARS',
  'ARSENAL V MAN CITY TODAY, 16:30 UTC',
  'COMO V JUVENTUS TONIGHT, 20:45 CET',
  'DEPOR V BARCA TODAY, 16:15 CET',
  'REAL MADRID LOSE 1-2 TO ALAVES AT HOME',
  'PSG WIN 9 IN A ROW - DEMBELE SCORES',
  'PALMEIRAS WIN LIBERTADORES, BEAT ESTUDIANTES 1-0',
  'PANT TOPS WTC SIXES - OVERTAKES STOKES',
  'KAPIL DEV QUESTIONS SIRAJ TEST SNUB',
  'AAP: BILL KEEPS BJP IN POWER 25 YEARS',
  'HARYANA HONEYTRAP PROBE - INDIA TO TAP THAI COPS',
  'J+K LAW UNIVERSITY NOTIFIED - HQ BUDGAM',
  'DENMARK EYES DEFENCE TIES WITH INDIA',
  'INDIA POISED TO GAIN FROM SHIP RECYCLING SURGE',
  'PENSION FUNDS URGED INTO INDIA VC MARKET',
  'ECUADOR VOTES TODAY - POLLING STATIONS MOVED',
  'CATHERINE FILM AIRS TONIGHT ON BBC ONE',
  'DUTERTE TRIAL OPENS MONDAY - SARA SELLS HOMES',
  "GUKESH 'ALMOST RECOVERED' AFTER GAME 4",
  'NVIDIA PAUSES SE ASIA AI SHIPMENTS - WSJ',
  'DINOSAURS MAY HAVE EATEN PREY DIFFERENTLY',
  'UNOFFICIAL GTA 6 PC PORT MAKES PROGRESS',
  'RETAILER LEAKS APPLE HOMEPOD MINI 2',
  'WORDLE #1989 - SUNDAY PUZZLE HINTS OUT',
  'F1 STANDS BY QATAR FINALE - ABU DHABI NEXT',
  'UP BJP CHIEF: BACKERS OF TERROR MISS SECURITY'
];
ALSO.forEach((a, i) => {
  const col = i < 14 ? 0 : 1, row = i < 14 ? i : i - 14;
  drawText(24 + col * 500, 876 + row * 8, (i + 16) + '. ' + a, 1, INK);
});

// footer
rect(24, 988, W - 48, 2, INK);
drawText(24, 993, 'SOURCES: REUTERS - AP - AFP - BBC - AL JAZEERA - BLOOMBERG - NYT - THE HINDU - ATP - FIDE', 1, INK);
drawText(24, 1003, 'DATE CHECK: LEFT OUT AS FIRST REPORTED 28 NOV OR EARLIER - LA QUAKE, KUNAR BLAST, MYANMAR STRIKES, TAIWAN VOTE, MACYS PARADE, NZ FINAL COUNT.', 1, GREY);

fs.writeFileSync(__dirname + '/entry.png', encodePNG());
console.log('wrote entry.png');
