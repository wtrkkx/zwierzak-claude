const test = require('node:test');
const assert = require('node:assert/strict');
const { parse, usage, inline } = require('../ui/rich');

const types = (text) => parse(text).map((b) => b.type);
test('odpowiedź dzieli się na listy, tabele, paski i kod', () => {
  assert.deepEqual(types('Oto plan:\n## Dziś\n- [x] A\n- [ ] B\n\n1. raz\n   - pod\n2. dwa\n\n| X | Y |\n|---|:-:|\n| 1 | 2 |\n\n```js\n- nie lista\n```\n- Dysk: 45%\n- kot'), ['text', 'heading', 'checks', 'numbers', 'table', 'code', 'meter', 'bullets']);
  assert.deepEqual(parse('- [x] A\n- [ ] B')[0].items.map((i) => i.done), [true, false]);
  assert.deepEqual(parse('| A | B |\n|--|--|\n| 1 |')[0].rows, [['1', '']]);
  assert.deepEqual(parse('5. pięć\n6. sześć')[0].start, 5);
  assert.deepEqual(parse('- **CPU**: 12,5%')[0], { type: 'meter', label: 'CPU', value: 12.5, note: '' });
});
test('zwykły tekst i niedokończona odpowiedź zostają czytelne', () => {
  assert.deepEqual(types('Mam 50% szans. Serio | może.'), ['text']);
  assert.deepEqual(types('- Wzrost: 150%'), ['bullets']);
  assert.deepEqual(parse('```js\nalert(1)'), [{ type: 'code', text: 'alert(1)' }]);
  assert.deepEqual(parse('| A | B |').map((b) => b.type), ['text']);
  assert.deepEqual(parse(''), []);
  assert.deepEqual(inline('To **ważne** i `kod` oraz [link](https://x.pl), *lekko* 2*3*4'), [['', 'To '], ['strong', 'ważne'], ['', ' i '], ['code', 'kod'], ['', ' oraz link, lekko 2*3*4']]);
});
test('/usage zamienia się w paski po polsku', () => {
  const b = usage("You are currently using your subscription to power your Claude Code usage\n\nCurrent session: 23% used · resets 5pm (Europe/Warsaw)\nCurrent week (all models): 84% used · resets Dec 27, 8:59am (Europe/Warsaw)\nCurrent week (Sonnet only): 0% used\n\nWhat's contributing to your limits usage?\nApproximate, based on local sessions on this machine\n\nLast 24h · 120 requests · 5 sessions\n  76% of your usage was at >150k context\n  Longer sessions are more expensive.\nTop skills: /a 12%, /b 3%");
  assert.deepEqual(b.filter((x) => x.type === 'meter').map((x) => [x.label, x.value, x.note]), [['Obecna sesja', 23, 'Odnowi się 17:00'], ['Ten tydzień, wszystkie modele', 84, 'Odnowi się 27 gru, 8:59'], ['Ten tydzień, Sonnet', 0, ''], ['Rozmowy dłuższe niż 150k', 76, ''], ['/a', 12, ''], ['/b', 3, '']]);
  assert.deepEqual(b.filter((x) => x.type === 'heading').map((x) => x.text), ['Zużycie Claude', 'Co zużywa limit', 'Ostatnie 24 godz.', 'Najczęstsze skille']);
  assert.deepEqual(usage('Total cost: $0.00\nUsage: 0 input'), [{ type: 'text', text: 'Total cost: $0.00\nUsage: 0 input' }]);
});
