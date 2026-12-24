const test = require('node:test');
const assert = require('node:assert');
const { createPanel, SHOW_MS, HIDE_MS } = require('../src/panel');
const s = (o = {}) => ({ overPet: false, overGlass: false, pinned: false, blocked: false, peek: false, ...o });

test('pokazuje się po najechaniu i znika chwilę po zjechaniu', () => {
  const p = createPanel();
  assert.equal(p.update(s({ overPet: true }), 0), 'hidden');
  assert.equal(p.update(s({ overPet: true }), SHOW_MS), 'full');
  assert.equal(p.update(s(), SHOW_MS + 10), 'full');
  assert.equal(p.update(s({ overGlass: true }), SHOW_MS + 200), 'full');
  assert.equal(p.update(s(), 2000), 'full');
  assert.equal(p.update(s(), 2000 + HIDE_MS), 'hidden');
});

test('samo przelecenie kursorem i ukryta szyba nic nie otwierają', () => {
  const p = createPanel();
  p.update(s({ overPet: true }), 0);
  assert.equal(p.update(s(), 50), 'hidden');
  assert.equal(p.update(s({ overGlass: true }), 5000), 'hidden');
});

test('ważna sesja pokazuje skrót, a najechanie na niego całość', () => {
  const p = createPanel();
  assert.equal(p.update(s({ peek: true }), 0), 'peek');
  p.update(s({ peek: true, overGlass: true }), 10);
  assert.equal(p.update(s({ peek: true, overGlass: true }), 10 + SHOW_MS), 'full');
});

test('pisanie trzyma szybę, a przeciąganie zawsze ją chowa', () => {
  const p = createPanel();
  assert.equal(p.update(s({ pinned: true }), 0), 'full');
  assert.equal(p.update(s({ pinned: true, blocked: true, peek: true }), 1), 'hidden');
});
