const fs = require('node:fs');
const path = require('node:path');

const MAX_IMAGES = 5;
const MAX_BYTES = 4 * 1024 * 1024;
const KEEP_MS = 7 * 24 * 60 * 60 * 1000;

function cleanImages(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((b) => b instanceof ArrayBuffer && b.byteLength <= MAX_BYTES)
    .map((b) => Buffer.from(b))
    .filter((b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)
    .slice(0, MAX_IMAGES);
}

// Aplikacja Claude dostaje ścieżki, więc zdjęcia muszą chwilę poleżeć na dysku.
function saveImages(dir, images, now = Date.now()) {
  fs.mkdirSync(dir, { recursive: true });
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name);
    if (/^zdjecie-\d+-\d\.jpg$/.test(name) && now - fs.statSync(file).mtimeMs > KEEP_MS) fs.rmSync(file, { force: true });
  }
  return images.map((data, i) => {
    const file = path.join(dir, `zdjecie-${now}-${i}.jpg`);
    fs.writeFileSync(file, data);
    return file;
  });
}

module.exports = { cleanImages, saveImages, MAX_IMAGES, KEEP_MS };
