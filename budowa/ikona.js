// Rysuje ikona.ico z tych samych prostokątów co maskotka (siatka 16 na 16, więc piksele są ostre).
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const CLAY = [0xd9, 0x77, 0x57, 255];
const INK = [0x14, 0x14, 0x14, 255];
const RECTS = [
  [2, 3, 12, 8, CLAY], [0, 7, 2, 2, CLAY], [14, 7, 2, 2, CLAY],
  [3, 11, 1, 2, CLAY], [5, 11, 1, 2, CLAY], [10, 11, 1, 2, CLAY], [12, 11, 1, 2, CLAY],
  [4, 5, 1, 2, INK], [11, 5, 1, 2, INK],
];

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(zlib.crc32(body), body.length + 4);
  return out;
}

function png(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [gx, gy] = [Math.floor(x * 16 / size), Math.floor(y * 16 / size)];
      const hit = RECTS.findLast(([rx, ry, w, h]) => gx >= rx && gx < rx + w && gy >= ry && gy < ry + h);
      if (hit) raw.set(hit[4], y * (size * 4 + 1) + 1 + x * 4);
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const images = [16, 32, 48, 64, 128, 256].map((size) => ({ size, data: png(size) }));
const header = Buffer.alloc(6 + 16 * images.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(images.length, 4);
let offset = header.length;
images.forEach(({ size, data }, i) => {
  const at = 6 + 16 * i;
  header.set([size % 256, size % 256, 0, 0, 1, 0, 32, 0], at);
  header.writeUInt32LE(data.length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += data.length;
});
fs.writeFileSync(path.join(__dirname, '..', 'ikona.ico'), Buffer.concat([header, ...images.map((i) => i.data)]));
