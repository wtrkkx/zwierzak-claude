const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { cleanImages, saveImages, MAX_IMAGES, KEEP_MS } = require('../src/images');
const jpg = (n = 10) => { const b = new Uint8Array(n); b.set([0xff, 0xd8, 0xff]); return b.buffer; };

test('przepuszcza tylko prawdziwe JPEG w rozsądnej liczbie i wielkości', () => {
  assert.equal(cleanImages([jpg(), jpg()]).length, 2);
  assert.deepEqual(cleanImages(undefined), []);
  assert.deepEqual(cleanImages(['x', new ArrayBuffer(8), null]), []);
  assert.deepEqual(cleanImages([jpg(5 * 1024 * 1024)]), []);
  assert.equal(cleanImages(Array.from({ length: 9 }, () => jpg())).length, MAX_IMAGES);
});

test('zapisuje zdjęcia i sprząta tylko własne stare pliki', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zw-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const n of ['zdjecie-1-0.jpg', 'inne.jpg']) {
    fs.writeFileSync(path.join(dir, n), 'x');
    fs.utimesSync(path.join(dir, n), 1, 1);
  }
  const now = KEEP_MS + 1e6;
  const files = saveImages(dir, cleanImages([jpg(), jpg()]), now);
  assert.equal(files.length, 2);
  assert.ok(files.every((f) => fs.existsSync(f)));
  assert.equal(fs.existsSync(path.join(dir, 'zdjecie-1-0.jpg')), false);
  assert.equal(fs.existsSync(path.join(dir, 'inne.jpg')), true);
});
