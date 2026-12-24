const test = require('node:test');
const assert = require('node:assert');
const { askLink, MAX_URL } = require('../src/ask');

test('buduje link do czatu i do Code', () => {
  assert.equal(askLink('chat', ' Cześć & co? ').url, 'claude://claude.ai/new?q=Cze%C5%9B%C4%87%20%26%20co%3F');
  assert.equal(askLink('code', 'a\nb').url, 'claude://code/new?q=a%0Ab');
  assert.equal(askLink('cos', 'a').url, 'claude://claude.ai/new?q=a');
});

test('odrzuca pusty i za długi tekst', () => {
  assert.deepEqual(askLink('chat', '  \n '), { error: 'empty' });
  assert.deepEqual(askLink('chat', undefined), { error: 'empty' });
  assert.equal(askLink('chat', 'ą'.repeat(MAX_URL)).error, 'long');
});

test('nie wywraca się na uszkodzonym znaku', () => {
  assert.ok(askLink('chat', 'a\ud800').url);
});

test('zdjęcia idą do Code jako pliki, także bez tekstu', () => {
  assert.equal(askLink('code', 'a', ['C:\\x y\\1.jpg', 'C:\\2.jpg']).url, 'claude://code/new?q=a&file=C%3A%5Cx%20y%5C1.jpg&file=C%3A%5C2.jpg');
  assert.equal(askLink('code', '', ['C:\\1.jpg']).url, 'claude://code/new?file=C%3A%5C1.jpg');
  assert.equal(askLink('chat', '', ['C:\\1.jpg']).url, 'claude://claude.ai/new');
});
