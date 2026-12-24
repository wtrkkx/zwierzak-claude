const test = require('node:test');
const assert = require('node:assert/strict');
const { readNumbers } = require('../src/numbers');
const { speakable, pieces, toIds } = require('../src/tts');

test('liczby zamieniają się na polskie słowa', () => {
  for (const [a, b] of [['2026', 'dwa tysiące dwadzieścia sześć'], ['1000', 'tysiąc'], ['0', 'zero'], ['5000', 'pięć tysięcy'], ['12 345', 'dwanaście tysięcy trzysta czterdzieści pięć'], ['1000000', 'milion'], ['22000', 'dwadzieścia dwa tysiące'], ['3,5', 'trzy przecinek pięć'],
    ['5.6', 'pięć kropka sześć'], ['o 17:05', 'o siedemnasta zero pięć'], ['8:00', 'ósma'], ['-4', 'minus cztery'], ['007', 'zero zero siedem'], ['F1', 'F jeden'], ['400MB', 'czterysta MB'], ['113', 'sto trzynaście']]) assert.equal(readNumbers(a), b);
});
test('z odpowiedzi zostaje tylko to, co da się przeczytać', () => {
  assert.equal(speakable('## Plan\n- [x] **Zrobione** 👍\n- [ ] `Test`\n\nZobacz [opis](https://a.pl/x) i https://b.pl'), 'Plan. Zrobione. Test. Zobacz opis i');
  assert.equal(speakable('| Model | Cena |\n|---|---|\n| Opus | 5% |'), 'Model, Cena. Opus, pięć procent');
  assert.equal(speakable('Kod:\n```js\nalert(1)\n```\nKoniec'), 'Kod: Koniec');
  assert.deepEqual(pieces(' \n```x```'), []);
});
test('długi tekst dzieli się na kawałki, a pierwszy jest krótki', () => {
  const p = pieces('To jest zdanie numer jeden i jest dość długie. '.repeat(12));
  assert.ok(p.length > 2 && p[0].length <= 90 && p.every((x) => x.length <= 220));
  assert.equal(pieces('słowo '.repeat(200)).join(' ').split(' ').length, 200);
  assert.ok(pieces('a'.repeat(5000)).every((x) => x.length <= 220));
});
test('nieznane znaki nie trafiają do modelu', () => {
  const indexer = Array.from({ length: 1000 }, (_, i) => (i < 800 ? i : -1));
  assert.ok(toIds('Żółw 漢', indexer).every((i) => i >= 0));
  assert.equal(String.fromCharCode(...toIds('ok', indexer)), '<pl>ok.</pl>');
});
