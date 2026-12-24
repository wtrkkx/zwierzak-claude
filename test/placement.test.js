const test = require('node:test');
const assert = require('node:assert');
const { WIN, PET, PET_AT, GLASS_W, defaultAnchor, clampAnchor, windowAt, glassAt } = require('../src/placement');
const area = { x: 0, y: 0, width: 1920, height: 1040 };
const inside = (b) => b.x >= 0 && b.y >= 0 && b.x + b.width <= 1920 && b.y + b.height <= 1040;

test('zwierzak jest zawsze w tym samym miejscu okna', () => {
  assert.deepEqual(windowAt({ x: 500, y: 600 }), { x: 500 - PET_AT.x, y: 600 - PET_AT.y, ...WIN });
});

test('szyba mieści się na ekranie i nie zasłania zwierzaka', () => {
  for (const x of [0, 900, 1920 - PET.width]) {
    for (const y of [0, 200, 500, 1040 - PET.height]) {
      const b = glassAt({ x, y }, area, 400);
      assert.equal(b.width, GLASS_W);
      assert.ok(inside(b), JSON.stringify({ x, y, b }));
      const apart = b.y + b.height <= y || b.y >= y + PET.height || b.x + b.width <= x || b.x >= x + PET.width;
      assert.ok(apart, `zasłania przy ${x},${y}`);
    }
  }
});

test('na niskim ekranie szyba staje obok zwierzaka', () => {
  const low = { x: 0, y: 0, width: 1366, height: 600 };
  const b = glassAt({ x: 600, y: 250 }, low, 480);
  assert.ok(b.x + b.width <= 600 || b.x >= 600 + PET.width);
  assert.ok(b.y >= 0 && b.y + b.height <= 600);
});

test('zwierzak z odłączonego monitora wraca na ekran', () => {
  const a = clampAnchor({ x: 5000, y: -900 }, area);
  assert.ok(a.x >= 0 && a.x + PET.width <= 1920);
  assert.ok(a.y >= 0 && a.y + PET.height <= 1040);
});

test('ekran o ujemnych współrzędnych i zepsuty zapis', () => {
  const left = { x: -1920, y: 0, width: 1920, height: 1040 };
  assert.deepEqual(clampAnchor({ x: -1000, y: 500 }, left), { x: -1000, y: 500 });
  assert.deepEqual(clampAnchor({ x: 'a' }, area), defaultAnchor(area));
  assert.deepEqual(clampAnchor(null, area), defaultAnchor(area));
});

test('małe menu i duża szyba stają po tej samej stronie zwierzaka', () => {
  for (const y of [0, 100, 300, 500, 900]) {
    const small = glassAt({ x: 900, y }, area, 52, 176);
    const big = glassAt({ x: 900, y }, area, 340, 320);
    assert.equal(small.width, 176);
    assert.equal(small.y < y, big.y < y, `y=${y}`);
  }
});
