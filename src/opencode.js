const fs = require('node:fs');
const path = require('node:path');
const { isProcessAlive } = require('./sessions');

const SESSION = /^ses_[A-Za-z0-9]{1,64}$/;
const LOCAL = new Set(['127.0.0.1', 'localhost', '[::1]']);
const STATUS = { pending: 'pending', in_progress: 'in_progress', completed: 'completed', cancelled: 'completed' };
const TIMEOUT_MS = 2000;
const LIMIT = 30;

// Usługa OpenCode sama zapisuje w tym folderze swój lokalny adres i hasło. Tak znajdują ją też jej własne okna.
function serviceDir(env, home) {
  return path.join(env.XDG_STATE_HOME || path.join(home, '.local', 'state'), 'opencode');
}

// Hasło może trafić tylko na ten komputer, dlatego inny adres jest odrzucany.
function parseService(text) {
  let raw;
  let url;
  try {
    raw = JSON.parse(text);
    url = new URL(raw.url);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' || !LOCAL.has(url.hostname) || !Number.isInteger(raw.pid) || raw.pid <= 0) return null;
  if (raw.password !== undefined && typeof raw.password !== 'string') return null;
  const headers = raw.password === undefined ? {} : { authorization: `Basic ${Buffer.from(`opencode:${raw.password}`).toString('base64')}` };
  return { origin: url.origin, pid: raw.pid, headers };
}

function findServices(dir, isAlive) {
  let files;
  try {
    files = fs.readdirSync(dir).filter((f) => /^service(-[\w.-]+)?\.json$/.test(f));
  } catch {
    return [];
  }
  const found = files.flatMap((f) => {
    try {
      const file = path.join(dir, f);
      const service = parseService(fs.readFileSync(file, 'utf8'));
      return service && isAlive(service.pid) ? [{ ...service, t: fs.statSync(file).mtimeMs }] : [];
    } catch {
      return [];
    }
  });
  return found.sort((a, b) => b.t - a.t);
}

function openCodeLink(id) {
  return SESSION.test(id ?? '') ? `opencode://session?id=${id}` : null;
}

function lastTodos(messages) {
  for (const m of messages) {
    if (m?.type !== 'assistant' || !Array.isArray(m.content)) continue;
    const call = m.content.findLast((c) => c?.type === 'tool' && c.name === 'todowrite' && Array.isArray(c.state?.input?.todos));
    if (call) return call.state.input.todos.map((t) => ({ text: String(t?.content ?? ''), status: STATUS[t?.status] ?? 'pending' }));
  }
  return null;
}

function createOpenCode({ dir, fetch, isAlive = isProcessAlive }) {
  let sessions = [];
  let service = null;
  const parents = new Map();
  const todos = new Map();

  async function call(to, route, body) {
    const options = { headers: to.headers, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) };
    if (body) Object.assign(options, { method: 'POST', body: JSON.stringify(body), headers: { ...to.headers, 'content-type': 'application/json' } });
    const answer = await fetch(`${to.origin}${route}`, options);
    if (!answer.ok) throw new Error(`OpenCode: ${answer.status}`);
    return (await answer.json()).data;
  }
  const count = async (to, id, what) => (await call(to, `/api/session/${id}/${what}`).catch(() => [])).length;

  // Pomocnicy mają własne sesje. Ich praca i pytania należą do sesji, którą widać w OpenCode.
  async function rootOf(to, id) {
    for (let i = 0; i < 10 && id; i++) {
      if (!parents.has(id)) parents.set(id, (await call(to, `/api/session/${id}`)).parentID ?? null);
      const parent = parents.get(id);
      if (!parent) return id;
      id = SESSION.test(parent) ? parent : null;
    }
    return null;
  }

  async function load(to) {
    const [list, active] = await Promise.all([
      call(to, `/api/session?parentID=null&archived=false&order=desc&limit=${LIMIT}`),
      call(to, '/api/session/active'),
    ]);
    const roots = list.filter((s) => SESSION.test(s?.id ?? ''));
    for (const s of roots) parents.set(s.id, null);
    const states = new Map();
    await Promise.all(Object.keys(active).filter((id) => SESSION.test(id)).map(async (id) => {
      const [root, permissions, forms] = await Promise.all([rootOf(to, id).catch(() => null), count(to, id, 'permission'), count(to, id, 'form')]);
      if (!root) return;
      if (permissions) states.set(root, { state: 'waiting', reason: 'permission prompt' });
      else if (forms && states.get(root)?.reason !== 'permission prompt') states.set(root, { state: 'waiting', reason: 'question' });
      else if (!states.has(root)) states.set(root, { state: 'working', reason: null });
    }));
    const missing = [...states.keys()].filter((id) => !roots.some((s) => s.id === id));
    roots.push(...(await Promise.all(missing.map((id) => call(to, `/api/session/${id}`).catch(() => null)))).filter(Boolean));
    return roots.map((s) => ({
      id: s.id,
      app: 'opencode',
      title: String(s.title ?? '').trim() || 'Nowa sesja',
      ...(states.get(s.id) ?? { state: 'idle', reason: null }),
      used: Number.isFinite(s.time?.busy),
      updated: s.time?.updated ?? 0,
      directory: typeof s.location?.directory === 'string' ? s.location.directory : null,
    }));
  }

  // Pojedynczy błąd nie kasuje listy, bo inaczej sesja zniknęłaby i wróciła bez "gotowe".
  async function poll() {
    const found = findServices(dir, isAlive);
    for (const s of found) {
      try {
        sessions = await load(s);
        service = s;
        return;
      } catch {}
    }
    if (found.length) return;
    service = null;
    sessions = [];
  }

  async function steps(id) {
    if (!service || !SESSION.test(id ?? '')) return [];
    try {
      const found = lastTodos(await call(service, `/api/session/${id}/message?type=assistant&order=desc&limit=50`));
      if (found) todos.set(id, found);
    } catch {}
    return todos.get(id) ?? [];
  }

  const directory = () => sessions.filter((s) => s.directory).sort((a, b) => b.updated - a.updated)[0]?.directory ?? null;

  // Dla kogoś, kto ma tylko OpenCode w terminalu: sesja zaczyna się od razu, w ostatnio używanym folderze.
  async function start(text) {
    if (!service) return 'offline';
    const where = directory();
    if (!where) return 'folder';
    try {
      const { id } = await call(service, '/api/session', { location: { directory: where } });
      if (!SESSION.test(id)) return 'offline';
      await call(service, `/api/session/${id}/prompt`, { text });
      return null;
    } catch {
      return 'offline';
    }
  }

  return { poll, steps, start, directory, read: () => sessions, clear: () => { sessions = []; service = null; } };
}

module.exports = { serviceDir, parseService, openCodeLink, lastTodos, createOpenCode };
