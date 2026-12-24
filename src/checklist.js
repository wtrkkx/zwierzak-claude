const fs = require('node:fs');
const path = require('node:path');

const PLAN = 'mcp__ccd_turn__update_plan';
const WRAP = 'mcp__ccd_turn__wrap_up';
const TOOLS = [PLAN, WRAP, 'TodoWrite', 'TaskCreate', 'TaskUpdate'];
const STATUS = new Set(['pending', 'in_progress', 'completed']);
const CHUNK = 4 * 1024 * 1024;

const item = (text, status) => ({ text: String(text ?? ''), status: STATUS.has(status) ? status : 'pending' });
const list = (raw) => (Array.isArray(raw) ? raw.map((i) => item(i?.content, i?.status)) : null);

function applyPlan(items, input) {
  if (input.items !== undefined) return list(input.items) ?? items;
  const next = items.map((i) => ({ ...i }));
  const mark = (i, status) => { if (next[i]) next[i].status = status; };
  if (input.advance) {
    const now = next.findIndex((i) => i.status === 'in_progress');
    mark(now, 'completed');
    mark(next.findIndex((i) => i.status === 'pending'), 'in_progress');
  }
  for (const n of Array.isArray(input.done) ? input.done : []) mark(n - 1, 'completed');
  if (input.start) {
    next.forEach((i, k) => { if (i.status === 'in_progress') mark(k, 'pending'); });
    mark(input.start - 1, 'in_progress');
  }
  return next;
}

function applyTool(items, name, input) {
  if (!input || typeof input !== 'object') return items;
  if (name === PLAN) return applyPlan(items, input);
  if (name === WRAP) return items.map((i) => ({ ...i, status: 'completed' }));
  if (name === 'TodoWrite') return list(input.todos) ?? items;
  if (name === 'TaskCreate') return [...items, item(input.subject, 'pending')];
  if (name === 'TaskUpdate') return items.map((i, k) => (String(k + 1) === String(input.taskId) && STATUS.has(input.status) ? { ...i, status: input.status } : i));
  return items;
}

// Zapis sesji potrafi mieć kilkadziesiąt MB, więc po pierwszym razie czyta tylko to, co doszło.
function createChecklists(projectsDir) {
  const known = new Map();

  function locate(id) {
    if (!/^[0-9a-f-]{36}$/.test(id ?? '')) return null;
    try {
      return fs.readdirSync(projectsDir).map((d) => path.join(projectsDir, d, `${id}.jsonl`)).find((f) => fs.existsSync(f)) ?? null;
    } catch {
      return null;
    }
  }

  function take(state, line) {
    if (!TOOLS.some((t) => line.includes(t))) return;
    let entry;
    try {
      entry = JSON.parse(line.toString('utf8'));
    } catch {
      return;
    }
    if (entry.isSidechain || entry.type !== 'assistant' || !Array.isArray(entry.message?.content)) return;
    for (const c of entry.message.content) if (c.type === 'tool_use') state.items = applyTool(state.items, c.name, c.input);
  }

  async function advance(state) {
    const file = await fs.promises.open(state.file, 'r');
    try {
      const { size } = await file.stat();
      if (size < state.offset) Object.assign(state, { offset: 0, rest: Buffer.alloc(0), items: [] });
      while (state.offset < size) {
        const buffer = Buffer.alloc(Math.min(CHUNK, size - state.offset));
        const { bytesRead } = await file.read(buffer, 0, buffer.length, state.offset);
        if (!bytesRead) break;
        state.offset += bytesRead;
        const data = Buffer.concat([state.rest, buffer.subarray(0, bytesRead)]);
        let from = 0;
        for (let end = data.indexOf(10); end >= 0; end = data.indexOf(10, from)) {
          take(state, data.subarray(from, end));
          from = end + 1;
        }
        state.rest = Buffer.from(data.subarray(from));
      }
    } finally {
      await file.close();
    }
    return state.items;
  }

  function read(id) {
    let state = known.get(id);
    if (!state) {
      const file = locate(id);
      if (!file) return Promise.resolve([]);
      state = { file, offset: 0, rest: Buffer.alloc(0), items: [], busy: null };
      known.set(id, state);
    }
    state.busy ??= advance(state).catch(() => state.items).finally(() => { state.busy = null; });
    return state.busy;
  }

  return { read };
}

module.exports = { applyTool, createChecklists };
