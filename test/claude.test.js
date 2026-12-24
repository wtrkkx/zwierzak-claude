const test = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('node:events');
const { cleanEnv, claudeArgs, createChat, IDS } = require('../src/claude');

function fake() {
  const started = [];
  const spawn = (exe, args) => {
    const p = new EventEmitter();
    p.sent = [];
    p.args = args;
    p.stdin = { write: (x) => p.sent.push(JSON.parse(x)), end() {}, on() {} };
    p.stdout = new EventEmitter();
    p.kill = () => { p.killed = true; p.emit('exit', null); };
    p.say = (o) => p.stdout.emit('data', Buffer.from(`${JSON.stringify(o)}\n`));
    started.push(p);
    return p;
  };
  const events = [];
  const chat = createChat({ spawn, find: () => 'claude.exe', cwd: '.', onEvent: (e) => events.push(e) });
  return { chat, started, events };
}
const delta = (text) => ({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } });

test('rozmowa nie ma narzędzi ani ustawień z komputera', () => {
  const a = claudeArgs('opus', 'S', 'xhigh');
  assert.equal(a[a.indexOf('--tools') + 1], '');
  assert.equal(a[a.indexOf('--setting-sources') + 1], '');
  assert.ok(a.includes('--strict-mcp-config') && a.includes('--no-session-persistence'));
  assert.equal(a[a.indexOf('--model') + 1], 'claude-opus-5-6');
  assert.equal(a[a.indexOf('--effort') + 1], 'xhigh');
  const bad = claudeArgs('--zly', 'S', '--zly');
  assert.ok(bad.includes(IDS.sonnet) && bad.includes('medium') && !bad.includes('--zly'));
});

test('nie przekazuje kluczy z otoczenia', () => {
  assert.deepEqual(cleanEnv({ PATH: 'x', ANTHROPIC_API_KEY: 'a', CLAUDE_CODE_OAUTH_TOKEN: 'b', CLAUDECODE: '1', CLAUDE_CONFIG_DIR: 'd' }), { PATH: 'x', CLAUDE_CONFIG_DIR: 'd' });
});

test('odpowiedź płynie po kawałku, a druga wiadomość idzie do tego samego procesu', () => {
  const { chat, started, events } = fake();
  chat.send('Cześć', 'haiku');
  const [p] = started;
  assert.equal(p.sent[0].message.content[0].text, 'Cześć');
  p.say(delta('He')); p.say(delta('j')); p.say({ type: 'result', is_error: false, result: 'Hej' });
  assert.deepEqual(events, [{ type: 'delta', text: 'He' }, { type: 'delta', text: 'j' }, { type: 'done', text: 'Hej' }]);
  chat.send('Co tam?', 'haiku');
  assert.equal(started.length, 1);
});

test('zmiana modelu zachowuje rozmowę', () => {
  const { chat, started } = fake();
  chat.send('Mam na imię Kot', 'haiku');
  started[0].say({ type: 'result', is_error: false, result: 'Miło mi' });
  chat.send('Jak mam na imię?', 'opus');
  assert.ok(started[0].killed);
  const sys = started[1].args[started[1].args.indexOf('--system-prompt') + 1];
  assert.ok(sys.includes('Mam na imię Kot') && sys.includes('Miło mi'));
});

test('brak logowania, nagły koniec i brak programu dają zrozumiały błąd', () => {
  const a = fake();
  a.chat.send('x', 'haiku');
  a.started[0].say({ type: 'result', is_error: true, result: 'Not logged in · Please run /login' });
  assert.equal(a.events[0].code, 'login');
  const b = fake();
  b.chat.send('x', 'haiku');
  b.started[0].emit('exit', 1);
  assert.equal(b.events[0].code, 'failed');
  const ev = [];
  createChat({ spawn: null, find: () => null, cwd: '.', onEvent: (e) => ev.push(e) }).send('x', 'haiku');
  assert.equal(ev[0].code, 'missing');
});

test('przerwanie odpowiedzi nie jest błędem', () => {
  const { chat, events } = fake();
  chat.send('x', 'haiku');
  chat.stop();
  assert.deepEqual(events, []);
});

test('zdjęcia idą przed tekstem, a sam obraz wystarczy', () => {
  const { chat, started } = fake();
  chat.send('Co to?', 'haiku', [Buffer.from('ab')]);
  const c = started[0].sent[0].message.content;
  assert.deepEqual(c[0], { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'YWI=' } });
  assert.equal(c[1].text, 'Co to?');
  started[0].say({ type: 'result', is_error: false, result: 'Kot' });
  chat.send('', 'haiku', [Buffer.from('ab')]);
  assert.equal(started[0].sent[1].message.content.length, 1);
});

test('zmiana wysiłku otwiera nowy proces, a polecenia nie wchodzą do rozmowy', () => {
  const { chat, started } = fake();
  chat.send('/usage', 'haiku', [], 'low');
  started[0].say({ type: 'result', is_error: false, result: 'Current session: 5% used' });
  chat.send('Hej', 'haiku', [], 'low');
  assert.equal(started.length, 1);
  started[0].say({ type: 'result', is_error: false, result: 'Hej!' });
  chat.send('Pomyśl', 'haiku', [], 'max');
  assert.equal(started.length, 2);
  const system = started[1].args[started[1].args.indexOf('--system-prompt') + 1];
  assert.ok(system.includes('Hej!') && !system.includes('Current session'));
});
