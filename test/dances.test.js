const test = require('node:test');
const assert = require('node:assert');
const { DANCES, FRAME_MS, danceMs, danceAt } = require('../ui/dances');

test('każdy taniec ma kroki, mieści się w oknie i się kończy', () => {
  assert.ok(Object.keys(DANCES).length >= 4);
  for (const name of Object.keys(DANCES)) {
    const ms = danceMs(name);
    assert.ok(ms > 1000 && ms < 7000, name);
    const poses = new Set();
    for (let t = 0; t < ms; t += FRAME_MS) {
      const f = danceAt(name, t);
      assert.ok(Math.abs(f.x) <= 4 && f.y <= 1 && f.y >= -3, name);
      assert.ok(['down', 'up', 'left', 'right'].includes(f.arms), name);
      poses.add(JSON.stringify(f));
    }
    assert.ok(poses.size >= 3, name);
    assert.equal(danceAt(name, ms), null);
  }
});
