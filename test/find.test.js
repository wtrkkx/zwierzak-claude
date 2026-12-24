const test = require('node:test');
const assert = require('node:assert/strict');
const { find } = require('../ui/find');
const items = ['Przepis na żurek', 'Zażółć gęślą jaźń', 'Strona: łódzki sklep', 'Nowy sklep', 'sklepik (C++)'].map((title, i) => ({ title, at: i }));
const names = (q, n) => find(items, q, n).map((i) => i.title);
test('szuka bez polskich znaków, w dowolnej kolejności słów', () => {
  assert.deepEqual(names('ZUREK'), ['Przepis na żurek']);
  assert.deepEqual(names('sklep lodz'), ['Strona: łódzki sklep']);
  assert.deepEqual(names('gęślą'), ['Zażółć gęślą jaźń']);
  assert.deepEqual(names('sklep'), ['sklepik (C++)', 'Nowy sklep', 'Strona: łódzki sklep']);
});
test('początek wyrazu wygrywa, a znaki specjalne nie psują szukania', () => {
  assert.deepEqual(find([{ title: 'Niekot', at: 9 }, { title: 'Mój kot', at: 1 }], 'kot').map((i) => i.title), ['Mój kot', 'Niekot']);
  assert.deepEqual(names('c++'), ['sklepik (C++)']);
  assert.deepEqual([names('  '), names('('), names('nic takiego'), names('s', 2).length], [[], ['sklepik (C++)'], [], 2]);
});
