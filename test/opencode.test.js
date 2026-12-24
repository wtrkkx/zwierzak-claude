const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { serviceDir, parseService, openCodeLink, lastTodos, createOpenCode } = require('../src/opencode');
const { chooseLook, moodFor } = require('../src/look');
const { askLink } = require('../src/ask');

const info = (o = {}) => JSON.stringify({ url: 'http://127.0.0.1:4096', pid: 7, password: 'tajne', ...o });

function setup(t, routes, { file = info(), alive = () => true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zwierzak-oc-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  if (file) fs.writeFileSync(path.join(dir, 'service.json'), file);
  const calls = [];
  const fetch = async (url, options) => {
    const route = url.replace('http://127.0.0.1:4096/api/session', '');
    calls.push({ route, url, options });
    const data = routes[route.split('?')[0]];
    if (data instanceof Error) throw data;
    return { ok: data !== undefined, status: data === undefined ? 404 : 200, json: async () => ({ data }) };
  };
  return { oc: createOpenCode({ dir, fetch, isAlive: alive }), calls, routes, dir };
}
const root = (id, o = {}) => ({ id, title: `Sesja ${id}`, time: { created: 1, updated: 2, busy: 1 }, location: { directory: 'C:\\kod' }, ...o });

test('hasło OpenCode nie wychodzi poza ten komputer', () => {
  assert.equal(parseService(info()).headers.authorization, `Basic ${Buffer.from('opencode:tajne').toString('base64')}`);
  assert.ok(parseService(info({ url: 'http://[::1]:5000' })));
  for (const url of ['http://example.com', 'https://127.0.0.1', 'http://127.0.0.1.example.com', 'http://192.168.0.2:4096', 'file:///x', 'x', undefined]) assert.equal(parseService(info({ url })), null, url);
  assert.equal(parseService(info({ pid: 'x' })), null);
  assert.equal(parseService(info({ password: null })), null);
  assert.equal(parseService('{"url'), null);
  assert.deepEqual(parseService(info({ password: undefined })).headers, {});
});

test('folder usługi jak w OpenCode', () => {
  assert.equal(serviceDir({}, 'C:\\u'), path.join('C:\\u', '.local', 'state', 'opencode'));
  assert.equal(serviceDir({ XDG_STATE_HOME: 'D:\\s' }, 'C:\\u'), path.join('D:\\s', 'opencode'));
});

test('stany sesji: praca, zgoda, pytanie i bezczynność', async (t) => {
  const { oc, calls } = setup(t, {
    '': [root('ses_a'), root('ses_b'), root('ses_c'), root('ses_d', { title: undefined, time: { created: 1, updated: 1 } })],
    '/active': { ses_a: { type: 'running' }, ses_b: { type: 'running' }, ses_c: { type: 'running' } },
    '/ses_b/permission': [{}], '/ses_c/form': [{}],
  });
  await oc.poll();
  assert.deepEqual(oc.read().map((s) => [s.id, s.app, s.state, s.reason, s.used, s.title]), [
    ['ses_a', 'opencode', 'working', null, true, 'Sesja ses_a'],
    ['ses_b', 'opencode', 'waiting', 'permission prompt', true, 'Sesja ses_b'],
    ['ses_c', 'opencode', 'waiting', 'question', true, 'Sesja ses_c'],
    ['ses_d', 'opencode', 'idle', null, false, 'Nowa sesja'],
  ]);
  assert.ok(calls.every((c) => c.options.redirect === 'error' && c.options.headers.authorization));
});

test('praca pomocnika należy do głównej sesji, także starej', async (t) => {
  const { oc } = setup(t, {
    '': [], '/active': { ses_kid: {}, ses_old: {} },
    '/ses_kid': root('ses_kid', { parentID: 'ses_old' }), '/ses_old': root('ses_old'), '/ses_kid/permission': [{}],
  });
  await oc.poll();
  assert.deepEqual(oc.read().map((s) => [s.id, s.state]), [['ses_old', 'waiting']]);
});

test('chwilowy błąd nie gubi sesji, a zamknięcie OpenCode je kończy', async (t) => {
  let up = true;
  const { oc, routes } = setup(t, { '': [root('ses_a')], '/active': {} }, { alive: () => up });
  await oc.poll();
  routes[''] = new Error('sieć');
  await oc.poll();
  assert.equal(oc.read().length, 1);
  up = false;
  await oc.poll();
  assert.deepEqual(oc.read(), []);
  assert.equal(await oc.start('hej'), 'offline');
});

test('bez OpenCode niczego nie pyta', async (t) => {
  const { oc, calls } = setup(t, {}, { file: null });
  await oc.poll();
  assert.deepEqual([oc.read(), calls.length], [[], 0]);
});

test('checklista z ostatniego todowrite', async (t) => {
  const tool = (todos) => ({ type: 'tool', name: 'todowrite', state: { status: 'completed', input: { todos } } });
  const messages = [
    { type: 'assistant', content: [{ type: 'text', text: 'x' }] },
    { type: 'assistant', content: [tool([{ content: 'stare', status: 'pending' }]), tool([{ content: 'A', status: 'completed' }, { content: 'B', status: 'in_progress' }, { content: 'C', status: 'cancelled' }]), { type: 'tool', name: 'todowrite', state: { status: 'streaming', input: '{"to' } }] },
  ];
  const want = [{ text: 'A', status: 'completed' }, { text: 'B', status: 'in_progress' }, { text: 'C', status: 'completed' }];
  assert.deepEqual(lastTodos(messages), want);
  assert.equal(lastTodos([]), null);
  const { oc, routes } = setup(t, { '': [root('ses_a')], '/active': {}, '/ses_a/message': messages });
  assert.deepEqual(await oc.steps('ses_a'), []);
  await oc.poll();
  assert.deepEqual(await oc.steps('ses_a'), want);
  routes['/ses_a/message'] = [];
  assert.deepEqual(await oc.steps('ses_a'), want);
  assert.deepEqual(await oc.steps('../x'), []);
});

test('nowa sesja z tekstem trafia do ostatniego folderu', async (t) => {
  const { oc, calls, routes } = setup(t, { '': [], '/active': {} });
  await oc.poll();
  assert.equal(await oc.start('hej'), 'folder');
  routes[''] = [root('ses_a'), root('ses_b', { time: { updated: 9 }, location: { directory: 'D:\\nowy' } })];
  await oc.poll();
  assert.equal(oc.directory(), 'D:\\nowy');
  routes[''] = { id: 'ses_new' };
  routes['/ses_new/prompt'] = {};
  assert.equal(await oc.start('hej'), null);
  assert.deepEqual(calls.slice(-2).map((c) => JSON.parse(c.options.body)), [{ location: { directory: 'D:\\nowy' } }, { text: 'hej' }]);
});

test('linki do OpenCode', () => {
  assert.equal(openCodeLink('ses_01Ab'), 'opencode://session?id=ses_01Ab');
  for (const id of ['ses_a&b', 'ses_', 'local_x', undefined]) assert.equal(openCodeLink(id), null);
  assert.deepEqual(askLink('opencode', 'a & b', [], 'C:\\k d'), { url: 'opencode://new-session?directory=C%3A%5Ck%20d&prompt=a%20%26%20b' });
  assert.deepEqual(askLink('opencode', 'a'), { error: 'folder' });
  assert.deepEqual(askLink('opencode', ' ', [], 'C:\\k'), { error: 'empty' });
});

test('wygląd zmienia się tylko wtedy, gdy ważniejszy jest drugi program', () => {
  const i = (app, state) => ({ app, state });
  assert.equal(chooseLook('auto', [], 'opencode'), 'opencode');
  assert.equal(chooseLook('auto', [i('opencode', 'working')], 'claude'), 'opencode');
  assert.equal(chooseLook('auto', [i('claude', 'working'), i('opencode', 'working')], 'opencode'), 'opencode');
  assert.equal(chooseLook('auto', [i('claude', 'waiting'), i('opencode', 'working')], 'opencode'), 'claude');
  assert.equal(chooseLook('claude', [i('opencode', 'waiting')], 'opencode'), 'claude');
  const items = [i('claude', 'done'), i('opencode', 'working')];
  assert.equal(chooseLook('auto', items, 'claude'), 'opencode');
  assert.equal(moodFor('auto', { mood: 'done', items }, 'opencode'), 'working');
  assert.equal(moodFor('claude', { mood: 'done', items }, 'claude'), 'done');
  assert.equal(moodFor('auto', { mood: 'sleep', items: [] }, 'opencode'), 'sleep');
});
