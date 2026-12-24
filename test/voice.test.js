const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { FILES, TOTAL, hasVoices, downloadVoices, createVoice } = require('../src/voice');

const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'glosy-'));
const files = [['a.txt', 3, sha('abc')], ['onnx/b.txt', 4, sha('defg')]];
const server = (bodies, asked = []) => async (url) => { const name = url.split('4ce6d46/').pop(); asked.push(name); return new Response(bodies[name], { status: name in bodies ? 200 : 404 }); };

test('pobiera, sprawdza sumy i nie powtarza gotowych plików', async () => {
  const dir = temp(), asked = [], seen = [];
  await downloadVoices({ fetch: server({ 'a.txt': 'abc', 'onnx/b.txt': 'defg' }, asked), dir, files, onProgress: (p) => seen.push(p) });
  assert.ok(hasVoices(dir, files) && seen.at(-1) === 1 && asked.length === 2);
  await downloadVoices({ fetch: server({}, asked), dir, files });
  assert.equal(asked.length, 2);
});
test('zły, za długi, brakujący i przerwany plik nie zostaje na dysku', async () => {
  for (const bodies of [{ 'a.txt': 'abc', 'onnx/b.txt': 'xxxx' }, { 'a.txt': 'abc', 'onnx/b.txt': 'defgh' }, { 'a.txt': 'abc', 'onnx/b.txt': 'de' }, { 'a.txt': 'abc' }]) {
    const dir = temp();
    await assert.rejects(downloadVoices({ fetch: server(bodies), dir, files }));
    assert.ok(!hasVoices(dir, files) && fs.existsSync(path.join(dir, 'a.txt')));
    assert.deepEqual(fs.readdirSync(path.join(dir, 'onnx')), []);
  }
  const stop = new AbortController();
  stop.abort();
  await assert.rejects(downloadVoices({ fetch: async (_u, { signal }) => { signal.throwIfAborted(); }, dir: temp(), files, signal: stop.signal }));
});
test('lista plików jest kompletna', () => {
  assert.equal(FILES.filter(([n]) => n.startsWith('voice_styles/')).length, 10);
  assert.ok(TOTAL > 390e6 && TOTAL < 410e6 && FILES.every(([, , s]) => /^[0-9a-f]{64}$/.test(s)));
});
test('bez plików i dla nieznanego głosu od razu zgłasza błąd', () => {
  const events = [];
  const voice = createVoice({ fork: () => { throw new Error('nie powinien ruszyć'); }, dir: temp() });
  voice.say('1', 'Hej', 'glos:F1', (m) => events.push(m));
  voice.say('2', 'Hej', 'glos:../x', (m) => events.push(m));
  voice.stop();
  assert.deepEqual(events.map((e) => e.type), ['error', 'error']);
});
