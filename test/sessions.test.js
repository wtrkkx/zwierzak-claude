const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parseSession, createReader, createTracker, sessionLink, DONE_TTL_MS } = require('../src/sessions');

const ID = 'local_94ed725a-78bf-4533-8f12-1fd3c09d9e87';
const ID2 = 'local_83bf01ae-c3c1-4774-8300-41638e630995';
const raw = (o = {}) => ({ pid: 1, hostSessionId: ID, name: 'Strona', status: 'busy', ...o });
const s = (id, state, title = id) => ({ id, state, title });

test('parseSession rozpoznaje stany', () => {
  assert.deepEqual(parseSession(raw()), { id: ID, app: 'claude', pid: 1, title: 'Strona', state: 'working', reason: null, used: false, sessionId: null });
  assert.equal(parseSession(raw({ status: 'idle' })).state, 'idle');
  assert.equal(parseSession(raw({ status: 'cos-nowego' })).state, 'idle');
  const w = parseSession(raw({ status: 'waiting', waitingFor: 'permission prompt' }));
  assert.equal(w.state, 'waiting');
  assert.equal(w.reason, 'permission prompt');
});

test('parseSession odrzuca sesje spoza aplikacji i podejrzane identyfikatory', () => {
  assert.equal(parseSession(raw({ hostSessionId: undefined })), null);
  assert.equal(parseSession(raw({ hostSessionId: 'local_x/../../login' })), null);
  assert.equal(parseSession(null), null);
  assert.equal(parseSession(raw({ pid: 'x' })), null);
});

test('parseSession daje nazwę zastępczą', () => {
  assert.equal(parseSession(raw({ name: undefined })).title, 'Nowa sesja');
  assert.equal(parseSession(raw({ name: '   ' })).title, 'Nowa sesja');
});

test('sessionLink buduje link tylko dla poprawnego identyfikatora', () => {
  assert.equal(sessionLink(ID), `claude://claude.ai/epitaxy/${ID}`);
  assert.equal(sessionLink('local_zly'), null);
  assert.equal(sessionLink(undefined), null);
});

test('czytnik: niepełny plik, martwy proces, brak folderu', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zwierzak-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const alive = new Set([1, 2]);
  const read = createReader(dir, (pid) => alive.has(pid));
  const f = path.join(dir, '1.json');
  fs.writeFileSync(f, JSON.stringify(raw()));
  fs.writeFileSync(path.join(dir, '1.abc.key'), 'nie czytać');
  assert.equal(read().length, 1);
  fs.writeFileSync(f, '{"pid":1,"na');
  assert.equal(read()[0].state, 'working');
  alive.delete(1);
  assert.deepEqual(read(), []);
  assert.deepEqual(createReader(path.join(dir, 'brak'), () => true)(), []);
});

test('koniec pracy daje "gotowe", a sama bezczynność nie', () => {
  const tr = createTracker();
  assert.deepEqual(tr.update([s(ID, 'idle')], 0), { mood: 'sleep', items: [] });
  assert.equal(tr.update([s(ID, 'working')], 1).mood, 'working');
  const v = tr.update([s(ID, 'idle')], 2);
  assert.equal(v.mood, 'done');
  assert.equal(v.items[0].state, 'done');
});

test('"gotowe" znika po kliknięciu, po czasie i po wznowieniu pracy', () => {
  const mk = () => { const tr = createTracker(); tr.update([s(ID, 'working')], 0); tr.update([s(ID, 'idle')], 1); return tr; };
  let tr = mk(); tr.dismiss(ID);
  assert.equal(tr.update([s(ID, 'idle')], 2).items.length, 0);
  tr = mk();
  assert.equal(tr.update([s(ID, 'idle')], DONE_TTL_MS).items.length, 1);
  assert.equal(tr.update([s(ID, 'idle')], DONE_TTL_MS + 1).items.length, 0);
  tr = mk();
  assert.equal(tr.update([s(ID, 'working')], 2).items[0].state, 'working');
});

test('czekająca sesja jest pierwsza i ustala nastrój', () => {
  const tr = createTracker();
  const third = 'local_00000000-0000-4000-8000-000000000000';
  tr.update([s(ID2, 'working')], 0);
  const v = tr.update([s(ID, 'working'), s(ID2, 'idle'), s(third, 'waiting')], 1);
  assert.deepEqual(v.items.map((i) => i.state), ['waiting', 'done', 'working']);
  assert.equal(v.mood, 'waiting');
});

test('zamknięta sesja znika', () => {
  const tr = createTracker();
  tr.update([s(ID, 'working')], 0);
  assert.deepEqual(tr.update([], 1), { mood: 'sleep', items: [] });
  assert.deepEqual(tr.update([s(ID, 'idle')], 2).items, []);
});

test('sesja tylko wznowiona w tle nie jest używana', () => {
  const raw = { pid: 1, hostSessionId: 'local_00000000-0000-4000-8000-000000000001', name: 'A', status: 'idle' };
  assert.equal(parseSession(raw).used, false);
  assert.equal(parseSession({ ...raw, promptedAt: 1766531460000 }).used, true);
});
