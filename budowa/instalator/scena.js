// Rysuje scenę instalatora: biurko w pikselach, raz w kolorze i raz w szarości. Uruchom: node budowa/instalator/scena.js
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const W = 200, H = 86; // jeden piksel sceny to 4 px okna
const buf = new Float64Array(W * H * 3);
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const put = (x, y, c, a = 1) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const o = (y * W + x) * 3; for (let i = 0; i < 3; i++) buf[o + i] += (c[i] - buf[o + i]) * a; };
const rect = (x, y, w, h, c, a) => { const k = typeof c === 'string' ? rgb(c) : c; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, k, a); };
const disc = (cx, cy, r, c, a) => { const k = rgb(c); for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) put(cx + x, cy + y, k, a); };
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
// Pionowe przejście z kilku kolorów, z rastrem zamiast gładkiego gradientu.
const ramp = (x, y, w, h, colors) => { const k = colors.map(rgb); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const t = (j / h) * (k.length - 1); const n = Math.min(k.length - 1, Math.floor(t) + (t % 1 > (BAYER[(y + j) % 4][(x + i) % 4] + 0.5) / 16 ? 1 : 0)); put(x + i, y + j, k[n]); } };
const poly = (x0, x1, top, bottom, c) => { for (let x = x0; x < x1; x++) for (let y = Math.round(top(x)); y < bottom; y++) put(x, y, rgb(c)); };

// ściana
rect(0, 0, W, 64, '#2b5d62'); rect(0, 0, W, 8, '#1f4a50', 0.35); rect(0, 0, W, 3, '#1f4a50', 0.35);
for (let x = 6; x < W; x += 12) rect(x, 0, 1, 64, '#ffffff', 0.03);

// okno z zachodem słońca
rect(17, 5, 78, 52, '#173a40', 0.6);
rect(14, 3, 78, 52, '#efe3cd');
rect(14, 53, 78, 2, '#cbb999');
ramp(17, 6, 72, 45, ['#2f5f94', '#4f8bb5', '#8dbcc7', '#f0d7a3', '#f6b67c']);
disc(66, 33, 6, '#fff0c4');
for (const [x, y, w] of [[23, 13, 14], [27, 11, 7], [27, 15, 15], [55, 18, 12], [58, 16, 6], [72, 11, 10], [70, 13, 8]]) rect(x, y, w, 2, '#ffffff', 0.55);
poly(17, 89, (x) => 38 + 4 * Math.sin(x / 9) + 2 * Math.sin(x / 4), 51, '#6fa08d');
poly(17, 89, (x) => 43 + 3 * Math.sin(x / 7 + 2), 51, '#4d8566');
poly(17, 89, (x) => 47 + 1.5 * Math.sin(x / 5 + 1), 51, '#2f6248');
for (const [x, h] of [[22, 9], [27, 7], [79, 10], [84, 7]]) for (let j = 0; j < h; j++) rect(x - Math.floor(j / 2.6), 50 - h + j, 1 + 2 * Math.floor(j / 2.6), 1, '#234e3b');
rect(52, 6, 2, 45, '#efe3cd'); rect(17, 27, 72, 2, '#efe3cd');

// półka z książkami i pnączem
rect(158, 24, 38, 3, '#9a6a43'); rect(158, 27, 38, 1, '#5f3f2a'); rect(158, 28, 38, 2, '#123236', 0.35);
let bx = 160;
for (const [w, h, c] of [[3, 13, '#c4574c'], [4, 11, '#e4b354'], [3, 14, '#4a7fa7'], [2, 12, '#efe3cd'], [4, 13, '#3f7d5f'], [3, 10, '#a9506b']]) { rect(bx, 24 - h, w, h, c); rect(bx, 24 - h, 1, h, '#ffffff', 0.2); rect(bx, 26 - h, w, 1, '#ffffff', 0.35); bx += w; }
rect(184, 18, 8, 6, '#e9dcc4'); rect(185, 23, 6, 1, '#bfae90');
for (const [x, y] of [[183, 16], [186, 14], [189, 15], [192, 17], [193, 20], [194, 24], [193, 28], [195, 31], [193, 34], [187, 16], [190, 17]]) { rect(x, y, 3, 2, '#5fa36a'); put(x + 1, y, rgb('#8bc98a')); }

// biurko
rect(0, 60, W, 26, '#64463a'); rect(0, 60, W, 1, '#96705a');
for (const [y, a] of [[65, 0.12], [71, 0.12], [78, 0.14]]) rect(0, y, W, 1, '#2c1c17', a);
for (let i = 0; i < 46; i++) rect((i * 53) % W, 62 + ((i * 17) % 22), 5 + (i % 4) * 3, 1, i % 2 ? '#96705a' : '#45302a', 0.35);

// monitor z checklistą
rect(104, 61, 44, 2, '#3f2515', 0.4);
rect(120, 52, 12, 8, '#8c939b'); rect(120, 52, 12, 2, '#646b73'); rect(112, 59, 28, 3, '#aab1b8'); rect(112, 61, 28, 1, '#7c838a');
rect(98, 14, 56, 39, '#d5d9dc'); rect(98, 51, 56, 2, '#9ba2a8'); rect(101, 17, 50, 32, '#17242b');
const lines = [[24, 1], [31, 1], [18, 1], [27, 2], [21, 0]];
lines.forEach(([w, s], i) => { const y = 21 + i * 5; if (s === 1) { put(105, y + 1, rgb('#7fd1a0')); put(106, y + 2, rgb('#7fd1a0')); put(107, y + 1, rgb('#7fd1a0')); put(108, y, rgb('#7fd1a0')); } else rect(105, y, 3, 3, s === 2 ? '#e08a6b' : '#48606a'); rect(112, y + 1, w, 1, s === 1 ? '#7f979f' : s === 2 ? '#ffffff' : '#48606a'); });
for (let i = 0; i < 14; i++) for (let j = 0; j < 14 - i; j++) put(150 - i, 17 + j, [255, 255, 255], 0.05);

// kubek z parą, roślina, lampka
rect(84, 63, 11, 1, '#3f2515', 0.35); rect(84, 54, 9, 9, '#f1ead9'); rect(84, 54, 2, 9, '#ffffff'); rect(91, 54, 2, 9, '#cfc4ab'); rect(85, 54, 7, 1, '#6a4028'); rect(93, 56, 2, 1, '#f1ead9'); rect(94, 57, 1, 3, '#f1ead9'); rect(93, 60, 2, 1, '#cfc4ab'); rect(84, 58, 9, 2, '#4a9a94');
for (const [x, y] of [[87, 51], [88, 50], [88, 49], [87, 48], [90, 51], [90, 49], [91, 48]]) put(x, y, [255, 255, 255], 0.4);
rect(3, 64, 14, 1, '#3f2515', 0.35); rect(3, 53, 12, 11, '#e6d3b0'); rect(3, 53, 12, 2, '#f7ead0'); rect(13, 55, 2, 9, '#c4ae88');
for (const [x, y, w, h] of [[8, 38, 2, 15], [5, 41, 2, 10], [11, 40, 2, 11], [2, 45, 2, 7], [14, 44, 2, 7]]) { rect(x, y, w, h, '#3f8a5a'); rect(x, y, 1, h, '#79bf7f'); }
rect(166, 62, 18, 1, '#3f2515', 0.35); rect(168, 59, 14, 3, '#2c3b40'); rect(168, 59, 14, 1, '#4b5f65'); rect(174, 43, 2, 16, '#3a4b50');
for (let y = 0; y < 26; y++) for (let x = -8 - y * 0.55; x <= 8 + y * 0.55; x++) put(175 + x, 47 + y, rgb('#ffe2a0'), 0.17 * (1 - y / 30));
for (let j = 0; j < 9; j++) rect(170 - Math.floor(j / 2), 37 + j, 10 + 2 * Math.floor(j / 2), 1, j === 8 ? '#fff3cf' : '#e4b354'); rect(170, 37, 2, 6, '#f6d58d');

function png(gray) {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let i = 0; i < 3; i++) {
    const o = (y * W + x) * 3, l = buf[o] * 0.3 + buf[o + 1] * 0.59 + buf[o + 2] * 0.11;
    raw[y * (1 + W * 3) + 1 + x * 3 + i] = Math.round(gray ? 26 + l * 0.42 : buf[o + i]);
  }
  const chunk = (name, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length); b.write(name, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(W); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
fs.writeFileSync(path.join(__dirname, 'scena.png'), png(false));
fs.writeFileSync(path.join(__dirname, 'scena-szara.png'), png(true));
