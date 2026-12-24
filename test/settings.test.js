const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createSettings, DEFAULTS } = require('../src/settings');

function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zw-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'ustawienia.json');
}

test('bez pliku i z zepsutym plikiem są ustawienia domyślne', (t) => {
  const f = temp(t);
  assert.deepEqual(createSettings(f).all(), DEFAULTS);
  fs.writeFileSync(f, '{zepsute');
  assert.deepEqual(createSettings(f).all(), DEFAULTS);
});

test('zmiana zostaje po ponownym uruchomieniu', (t) => {
  const f = temp(t);
  const s = createSettings(f);
  assert.equal(s.set('model', 'opus'), true);
  assert.equal(s.set('dances', false), true);
  assert.equal(createSettings(f).all().model, 'opus');
  assert.equal(createSettings(f).all().dances, false);
});

test('złe wartości i nieznane ustawienia są odrzucane, także z pliku', (t) => {
  const f = temp(t);
  const s = createSettings(f);
  for (const [k, v] of [['model', 'inny'], ['who', 1], ['dances', 'tak'], ['voice', {}], ['__proto__', {}], ['obce', 1]]) assert.equal(s.set(k, v), false, k);
  assert.deepEqual(s.all(), DEFAULTS);
  fs.writeFileSync(f, JSON.stringify({ model: '--zly', peek: false, obce: 1 }));
  assert.deepEqual(createSettings(f).all(), { ...DEFAULTS, peek: false });
});
