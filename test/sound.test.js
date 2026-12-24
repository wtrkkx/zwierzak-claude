const test = require('node:test');
const assert = require('node:assert');
const { encodeWav, createSilence, QUIET_MS, MAX_MS, NO_SPEECH_MS } = require('../ui/sound');
const { cleanText, speechArgs, speechState } = require('../src/speech');

test('WAV ma poprawny nagłówek i nie przesterowuje', () => {
  const b = Buffer.from(encodeWav(new Float32Array([0, 1, -1, 5]), 16000));
  assert.equal(b.toString('ascii', 0, 4) + b.toString('ascii', 8, 12), 'RIFFWAVE');
  assert.equal(b.readUInt32LE(24), 16000);
  assert.equal(b.readUInt32LE(40), 8);
  assert.deepEqual([b.readInt16LE(44), b.readInt16LE(46), b.readInt16LE(48), b.readInt16LE(50)], [0, 32767, -32768, 32767]);
});

test('kończy po ciszy, ale dopiero gdy ktoś coś powiedział', () => {
  const s = createSilence();
  for (let t = 0; t < 1000; t += 50) assert.equal(s.push(0.003, t), 'listening');
  for (let t = 1000; t < 2000; t += 50) assert.equal(s.push(0.12, t), 'listening');
  assert.equal(s.push(0.003, 2000), 'listening');
  assert.equal(s.push(0.003, 2000 + QUIET_MS), 'done');
});

test('sama cisza i zbyt długie nagranie też się kończą', () => {
  const a = createSilence();
  a.push(0.002, 0);
  assert.equal(a.push(0.002, NO_SPEECH_MS), 'empty');
  const b = createSilence();
  let r;
  for (let t = 0; t <= MAX_MS; t += 100) r = b.push(0.2, t);
  assert.equal(r, 'done');
});

test('usuwa dopiski, które Whisper dodaje do ciszy', () => {
  assert.equal(cleanText(' [Muzyka]\n Otwórz projekt. \n'), 'Otwórz projekt.');
  assert.equal(cleanText('(śmiech) *szum*'), '');
  assert.equal(cleanText('Napisy stworzone przez społeczność Amara.org'), '');
});

test('krótkie nagranie liczy krócej, a długiego nie ucina', () => {
  const ac = (s) => { const a = speechArgs('m', 44 + s * 32000); return a.includes('-ac') ? Number(a[a.indexOf('-ac') + 1]) : 1500; };
  assert.equal(ac(3), 512);
  assert.equal(ac(20), 1128);
  assert.equal(ac(40), 1500);
  for (let s = 1; s < 60; s++) assert.ok(ac(s) >= Math.min(1500, s * 50));
});

test('mówi, czego brakuje do rozpoznawania mowy', () => {
  assert.equal(speechState(null), 'missing');
  assert.equal(speechState({}, () => true), 'ready');
  assert.equal(speechState({}, (dll) => dll !== 'vcomp140.dll'), 'runtime');
});
