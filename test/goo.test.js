const test = require('node:test');
const assert = require('node:assert');
const { SPLAT_MS, MERGE_MS, createGoo, blobsAt } = require('../ui/goo');
const contact = { side: 'left', x: 0, y: 500 };
const span = (b) => Math.max(...b.map((o) => o.y)) - Math.min(...b.map((o) => o.y));

test('maź rozlewa się, a potem zbiera w jeden mały punkt', () => {
  const g = createGoo(contact, () => 0.5);
  assert.ok(span(blobsAt(g, SPLAT_MS - 1)) > 150);
  const end = blobsAt(g, SPLAT_MS + MERGE_MS);
  assert.ok(end.every((b) => Math.hypot(b.x - 0, b.y - 500) < 25));
});

test('ruch mazi jest ciągły', () => {
  for (const c of [contact, { side: 'top', x: 9, y: 0 }, { side: 'right', x: 900, y: 9 }, { side: 'bottom', x: 9, y: 900 }]) {
    const g = createGoo(c);
    const a = blobsAt(g, SPLAT_MS - 0.01);
    const b = blobsAt(g, SPLAT_MS + 0.01);
    a.forEach((o, i) => assert.ok(Math.hypot(o.x - b[i].x, o.y - b[i].y) < 2));
  }
});
