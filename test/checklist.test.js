const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { applyTool, createChecklists } = require('../src/checklist');

const PLAN = 'mcp__ccd_turn__update_plan';
const items = (...s) => s.map((status, i) => ({ content: `Krok ${i + 1}`, status }));
const states = (l) => l.map((i) => i.status);
const line = (name, input, extra = {}) => `${JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input }] }, ...extra })}\n`;

test('plan: nowa lista, następny krok, wybrane kroki, koniec', () => {
  let l = applyTool([], PLAN, { items: items('in_progress', 'pending', 'pending') });
  assert.deepEqual(l[0], { text: 'Krok 1', status: 'in_progress' });
  l = applyTool(l, PLAN, { advance: true });
  assert.deepEqual(states(l), ['completed', 'in_progress', 'pending']);
  l = applyTool(l, PLAN, { done: [2], start: 3 });
  assert.deepEqual(states(l), ['completed', 'completed', 'in_progress']);
  l = applyTool(l, 'mcp__ccd_turn__wrap_up', {});
  assert.deepEqual(states(l), ['completed', 'completed', 'completed']);
});

test('TodoWrite i TaskCreate też działają, reszta nic nie zmienia', () => {
  assert.deepEqual(applyTool([], 'TodoWrite', { todos: items('pending') }), [{ text: 'Krok 1', status: 'pending' }]);
  let l = applyTool([], 'TaskCreate', { subject: 'A' });
  l = applyTool(l, 'TaskUpdate', { taskId: '1', status: 'completed' });
  assert.deepEqual(l, [{ text: 'A', status: 'completed' }]);
  assert.equal(applyTool(l, 'Bash', { command: 'x' }), l);
  assert.deepEqual(applyTool(l, PLAN, { items: 'zepsute' }), l);
});

test('czyta zapis sesji, dopisane linie i pomija podagentów', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zw-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const id = '7bbda49c-1e04-4740-ac1b-af43806bdb22';
  fs.mkdirSync(path.join(dir, 'projekt'));
  const f = path.join(dir, 'projekt', `${id}.jsonl`);
  const lists = createChecklists(dir);
  assert.deepEqual(await lists.read(id), []);
  fs.writeFileSync(f, line(PLAN, { items: items('in_progress', 'pending') }) + line(PLAN, { items: [] }, { isSidechain: true }));
  assert.deepEqual(states(await lists.read(id)), ['in_progress', 'pending']);
  const next = line(PLAN, { advance: true });
  fs.appendFileSync(f, next.slice(0, 20));
  assert.deepEqual(states(await lists.read(id)), ['in_progress', 'pending']);
  fs.appendFileSync(f, next.slice(20));
  assert.deepEqual(states(await lists.read(id)), ['completed', 'in_progress']);
  assert.deepEqual(await lists.read('../../zly'), []);
});
