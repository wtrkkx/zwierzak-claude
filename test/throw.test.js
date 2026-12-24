const test = require('node:test');
const assert = require('node:assert');
const { PET, velocity, classify, impact, slideStep } = require('../ui/throw');
const area = { x: 0, y: 0, width: 1920, height: 1040 };

test('prędkość liczy się z ostatniej chwili przed puszczeniem', () => {
  const s = [{ x: 0, y: 0, t: 0 }, { x: 0, y: 0, t: 900 }, { x: 150, y: 0, t: 950 }];
  assert.deepEqual(velocity(s, 950), { x: 3, y: 0 });
  assert.deepEqual(velocity(s, 1200), { x: 0, y: 0 });
  assert.deepEqual(velocity([], 0), { x: 0, y: 0 });
  assert.deepEqual(velocity([{ x: 1, y: 1, t: 5 }], 5), { x: 0, y: 0 });
});

test('siła rzutu decyduje, co się stanie', () => {
  assert.equal(classify({ x: 0.2, y: 0.1 }), 'drop');
  assert.equal(classify({ x: 1.2, y: 0 }), 'slide');
  assert.equal(classify({ x: -3, y: 2 }), 'splat');
});

test('zwierzak uderza w pierwszą krawędź na drodze', () => {
  const r = impact({ x: 900, y: 500 }, { x: 3, y: 0 }, area);
  assert.equal(r.side, 'right');
  assert.equal(r.x, 1920 - PET.width);
  assert.equal(r.y, 500);
  assert.equal(impact({ x: 900, y: 500 }, { x: 0, y: 3 }, area).side, 'bottom');
  assert.equal(impact({ x: 900, y: 500 }, { x: -3, y: 0.1 }, area).side, 'left');
  assert.equal(impact({ x: 900, y: 500 }, { x: 0.1, y: -3 }, area).side, 'top');
});

test('rzut spoza ekranu i absurdalna prędkość kończą się na ekranie', () => {
  for (const a of [{ x: 2500, y: 500 }, { x: -300, y: -300 }]) {
    const r = impact(a, { x: 500, y: 1 }, area);
    assert.ok(r.x >= 0 && r.x <= 1920 - PET.width && r.y >= 0 && r.y <= 1040 - PET.height);
    assert.ok(Number.isFinite(r.ms) && r.ms >= 0 && r.ms < 3000);
  }
});

test('lekki rzut wytraca prędkość i odbija się od krawędzi', () => {
  let s = { x: 1700, y: 500, vx: 2, vy: 0 };
  let steps = 0;
  let bounced = false;
  while (s && steps++ < 1000) { const n = slideStep(s, 16, area); if (n && n.vx < 0) bounced = true; if (n) assert.ok(n.x <= 1920 - PET.width); s = n; }
  assert.ok(steps < 300);
  assert.ok(bounced);
});
