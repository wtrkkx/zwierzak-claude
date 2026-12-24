const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const v8 = require('node:v8');
const { createRecents, recentLink, decode, unsnap, fromCache } = require('../src/recents');

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const T = Date.parse('2026-12-24T10:00:00Z');
const day = 24 * 60 * 60 * 1000;
const chat = (n, at, more) => ({ uuid: id(n), name: `Czat ${n}`, updated_at: new Date(at).toISOString(), is_archived: false, is_temporary: false, ...more });
const cache = (chats, projects = []) => ({ clientState: { queries: [
  { queryKey: ['chat_conversation_list', {}, 'infinite'], state: { data: { pages: [{ data: chats }] } } },
  { queryKey: ['chat_conversation_list', {}, { starred: true }], state: { data: { data: chats.slice(0, 1) } } },
  { queryKey: ['project_list', {}], state: { data: projects } },
] } });
const wrap = (value) => Buffer.concat([Buffer.from([0xff, 0x15, 0xfe, ...Array(12).fill(0)]), v8.serialize(value)]);
function snap(b) {
  const head = [];
  for (let n = b.length; ; n >>= 7) { head.push(n > 127 ? (n & 127) | 128 : n); if (n < 128) break; }
  const parts = [Buffer.from([0xff, 0x11, 0x02, ...head])];
  for (let i = 0; i < b.length; i += 65536) {
    const piece = b.subarray(i, i + 65536);
    parts.push(Buffer.from([61 << 2, (piece.length - 1) & 255, (piece.length - 1) >> 8]), piece);
  }
  return Buffer.concat(parts);
}
function folder({ sessions = [], blob }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'recents-'));
  sessions.forEach(({ account = 'a', n, at, mtime = at, ...more }) => {
    const d = path.join(dir, 'claude-code-sessions', account, 'org');
    fs.mkdirSync(d, { recursive: true });
    const file = path.join(d, `local_${id(n)}.json`);
    fs.writeFileSync(file, JSON.stringify({ sessionId: `local_${id(n)}`, title: `Sesja ${n}`, lastActivityAt: at, isArchived: false, ...more }));
    fs.utimesSync(file, mtime / 1000, mtime / 1000);
  });
  if (blob) {
    const d = path.join(dir, 'IndexedDB', 'https_claude.ai_0.indexeddb.blob', '1', '01');
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, '143'), blob);
  }
  return dir;
}
const open = (dir) => createRecents({ ZWIERZAK_CLAUDE_DATA: dir });

test('rozpakowuje zapis z powtórzeniami i odrzuca uszkodzony', () => {
  // "abc", potem 6 znaków cofając się o 3
  assert.equal(unsnap(Buffer.from([9, 2 << 2, 97, 98, 99, (2 << 2) | 1, 3])).toString(), 'abcabcabc');
  for (const bad of [[9, 2 << 2, 97], [9, 1, 3], [255, 255, 255, 255, 255, 255], [4, (0 << 2), 97]]) assert.throws(() => unsnap(Buffer.from(bad)));
  assert.deepEqual(decode(snap(wrap({ a: 'ą' }))), { a: 'ą' });
  assert.deepEqual(decode(wrap({ a: 1 })), { a: 1 });
});

test('pokazuje 5 najnowszych sesji i czatów razem, a projekty osobno', async () => {
  const chats = [chat(1, T - 1000), chat(2, T - 3 * day), chat(3, T, { is_archived: true }), chat(4, T, { is_temporary: true }), chat(5, T - 4000, { name: ' ' })];
  const projects = [{ uuid: id(50), name: 'Projekt', updated_at: new Date(T).toISOString() }, { uuid: id(51), name: 'Startowy', is_starter_project: true, updated_at: new Date(T).toISOString() }];
  const dir = folder({ sessions: [{ n: 10, at: T - 2000 }, { n: 11, at: T - 3000 }, { n: 12, at: T - 5000 }, { n: 13, at: T, isArchived: true }, { n: 14, at: T - day }], blob: snap(wrap(cache(chats, projects))) });
  const { sessions, projects: shown } = await open(dir).read();
  assert.deepEqual(sessions.map((s) => [s.kind, s.title]), [['chat', 'Czat 1'], ['code', 'Sesja 10'], ['code', 'Sesja 11'], ['chat', 'Bez nazwy'], ['code', 'Sesja 12']]);
  assert.deepEqual(shown.map((p) => p.title), ['Projekt']);
  const off = await open(dir).read({ withChats: false });
  assert.deepEqual([off.sessions.every((s) => s.kind === 'code'), off.projects.length], [true, 0]);
});

test('kolejność zależy od aktywności, a nie od daty pliku', async () => {
  const sessions = [1, 2, 3, 4, 5, 6].map((n) => ({ n, at: T - n * day, mtime: T - n * day }));
  sessions[5].mtime = T + 1000;
  sessions[4].mtime = T + 500;
  assert.deepEqual((await open(folder({ sessions })).read()).sessions.map((s) => s.title), ['Sesja 1', 'Sesja 2', 'Sesja 3', 'Sesja 4', 'Sesja 5']);
});

test('nie miesza kont i znosi brak albo uszkodzenie danych', async () => {
  const mixed = folder({ sessions: [{ n: 1, at: T, account: 'nowe' }, { n: 2, at: T - 1000, account: 'stare' }], blob: Buffer.alloc(500, 7) });
  assert.deepEqual((await open(mixed).read()).sessions.map((s) => s.title), ['Sesja 1']);
  assert.deepEqual(await open(path.join(os.tmpdir(), 'nie-ma-takiego')).read(), { sessions: [], projects: [], folders: [] });
  assert.deepEqual(fromCache({ clientState: { queries: [null, { queryKey: ['chat_conversation_list'] }, { queryKey: ['project_list'], state: { data: [null, { uuid: '../x', name: 'zły' }] } }] } }), { chats: [], projects: [] });
});

test('linki powstają tylko ze sprawdzonych identyfikatorów', () => {
  assert.equal(recentLink('chat', id(1)), `claude://claude.ai/chat/${id(1)}`);
  assert.equal(recentLink('project', id(1)), `claude://claude.ai/project/${id(1)}`);
  assert.equal(recentLink('all', 'cokolwiek'), 'claude://claude.ai/chat/');
  assert.match(recentLink('code', `local_${id(1)}`), /^claude:\/\//);
  for (const [kind, bad] of [['chat', '../settings'], ['chat', `local_${id(1)}`], ['inne', id(1)], ['chat', undefined], ['code', id(1)]]) assert.equal(recentLink(kind, bad), null);
});
