const test = require('node:test');
const assert = require('node:assert');
const { createReactions, TIMES } = require('../ui/reactions');

test('uderzenie boli chwilę i mija', () => {
  const r = createReactions();
  assert.equal(r.current(0), null);
  assert.equal(r.hit(0), 'hit');
  assert.equal(r.current(TIMES.hit - 1), 'hit');
  assert.equal(r.current(TIMES.hit), null);
});

test('pięć szybkich uderzeń ogłusza, wolne nie', () => {
  const fast = createReactions();
  const got = [0, 200, 400, 600, 800].map((t) => fast.hit(t));
  assert.deepEqual(got, ['hit', 'hit', 'hit', 'hit', 'dizzy']);
  assert.equal(fast.current(800 + TIMES.dizzy - 1), 'dizzy');
  assert.equal(fast.current(800 + TIMES.dizzy), null);
  const slow = createReactions();
  assert.ok([0, 2000, 4000, 6000, 8000, 10000].every((t) => slow.hit(t) === 'hit'));
});

test('ogłuszony nie skraca oszołomienia, a potem liczy od nowa', () => {
  const r = createReactions();
  [0, 1, 2, 3, 4].forEach((t) => r.hit(t));
  assert.equal(r.hit(100), 'dizzy');
  assert.equal(r.current(4 + TIMES.dizzy - 1), 'dizzy');
  assert.equal(r.hit(4 + TIMES.dizzy), 'hit');
});

test('głaskanie to ruch tam i z powrotem, a nie samo przejechanie', () => {
  const pass = createReactions();
  for (let i = 0; i <= 12; i++) assert.equal(pass.move(i * 10, i * 20), false);
  const pat = createReactions();
  const xs = [0, 20, 40, 20, 0, 20, 40, 20, 0];
  assert.ok(xs.map((x, i) => pat.move(x, i * 50)).includes(true));
  assert.equal(pat.current(xs.length * 50), 'love');
  const jitter = createReactions();
  assert.ok(![0, 2, 0, 2, 0, 2, 0, 2].map((x, i) => jitter.move(x, i * 20)).includes(true));
});

test('powolne ruchy w długim czasie to nie głaskanie', () => {
  const r = createReactions();
  assert.ok(![0, 40, 0, 40, 0, 40].map((x, i) => r.move(x, i * 2000)).includes(true));
});

test('podniesienie trwa do puszczenia i przerywa inne reakcje', () => {
  const r = createReactions();
  r.hit(0); r.grab();
  assert.equal(r.current(99999), 'held');
  r.drop(100000);
  assert.equal(r.current(100000), 'land');
  assert.equal(r.current(100000 + TIMES.land), null);
});
