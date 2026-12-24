const test = require('node:test');
const assert = require('node:assert');
const { edgePath, crabScale } = require('../ui/edges');
const W = 2560;
const H = 1392;
const foot = { x: 2473, y: 1326 };
const near = (p) => Math.min(p.x, p.y, W - p.x, H - p.y);

test('krab idzie po krawędziach, przez róg, do miejsca najbliżej domu', () => {
  const path = edgePath({ side: 'left', x: 0, y: 700 }, foot, W, H);
  const pts = Array.from({ length: 1001 }, (_, i) => path.at((path.length * i) / 1000));
  assert.deepEqual([pts[0].x, pts[0].y], [0, 700]);
  assert.ok(Math.hypot(pts.at(-1).x - foot.x, pts.at(-1).y - H) < 1);
  assert.ok(pts.every((p) => near(p) < 20 && near(p) > -0.01), 'zawsze przy krawędzi');
  assert.ok(pts.some((p) => Math.hypot(p.x, p.y - H) < 30), 'przechodzi przez lewy dolny róg');
});

test('nogi są zawsze przy krawędzi, a obrót na rogu jest płynny', () => {
  const mid = (side, x, y) => ((edgePath({ side, x, y }, foot, W, H).at(0).angle % 360) + 360) % 360;
  assert.equal(mid('bottom', 900, H), 0);
  assert.equal(mid('left', 0, 700), 90);
  assert.equal(mid('top', 900, 0), 180);
  assert.equal(mid('right', W, 700), 270);
  for (const start of [{ side: 'left', x: 0, y: 700 }, { side: 'top', x: 1800, y: 0 }]) {
    const path = edgePath(start, foot, W, H);
    let last = path.at(0);
    for (let d = 1; d <= path.length; d++) {
      const p = path.at(d);
      assert.ok(Math.abs(p.angle - last.angle) < 4, `obrót na ${d}`);
      assert.ok(Math.hypot(p.x - last.x, p.y - last.y) < 3, `skok na ${d}`);
      last = p;
    }
  }
});

test('wybiera krótszą drogę', () => {
  for (const s of [{ side: 'left', x: 0, y: 10 }, { side: 'top', x: 5, y: 0 }, { side: 'right', x: W, y: 200 }]) {
    assert.ok(edgePath(s, foot, W, H).length <= W + H);
  }
  assert.ok(edgePath({ side: 'bottom', x: foot.x, y: H }, foot, W, H).length < 1);
});

test('krab zaczyna malutki i tylko rośnie do pełnego rozmiaru', () => {
  assert.ok(crabScale(0) < 0.3);
  assert.equal(crabScale(1), 1);
  for (let p = 0; p < 1; p += 0.05) assert.ok(crabScale(p + 0.05) >= crabScale(p));
});
