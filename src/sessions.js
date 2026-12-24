const fs = require('node:fs');
const path = require('node:path');

const HOST_ID = /^local_[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const STATES = { busy: 'working', waiting: 'waiting', idle: 'idle' };
const PRIORITY = { waiting: 0, done: 1, working: 2 };
const DONE_TTL_MS = 10 * 60 * 1000;

function parseSession(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!Number.isInteger(raw.pid) || !HOST_ID.test(raw.hostSessionId ?? '')) return null;
  const title = typeof raw.name === 'string' ? raw.name.trim() : '';
  return {
    id: raw.hostSessionId,
    app: 'claude',
    pid: raw.pid,
    title: title || 'Nowa sesja',
    state: Object.hasOwn(STATES, raw.status) ? STATES[raw.status] : 'idle',
    reason: typeof raw.waitingFor === 'string' ? raw.waitingFor : null,
    // Aplikacja wznawia w tle także stare sesje. Używana jest ta, do której ktoś coś napisał.
    used: Number.isFinite(raw.promptedAt),
    sessionId: UUID.test(raw.sessionId ?? '') ? raw.sessionId : null,
  };
}

function sessionLink(id) {
  return HOST_ID.test(id ?? '') ? `claude://claude.ai/epitaxy/${id}` : null;
}

function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
}

// Plik może być akurat zapisywany, dlatego przy błędzie zostaje ostatni poprawny odczyt.
function createReader(dir, isAlive = isProcessAlive) {
  let last = new Map();
  return function read() {
    let files;
    try {
      files = fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f));
    } catch {
      files = [];
    }
    const next = new Map();
    for (const file of files) {
      let session;
      try {
        session = parseSession(JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')));
      } catch {
        session = last.get(file);
      }
      if (session && isAlive(session.pid)) next.set(file, session);
    }
    last = next;
    return [...next.values()];
  };
}

function createTracker() {
  let previous = new Map();
  const doneAt = new Map();

  function update(sessions, now) {
    const current = new Map(sessions.map((s) => [s.id, s.state]));
    for (const id of doneAt.keys()) if (!current.has(id)) doneAt.delete(id);

    const items = [];
    for (const { id, title, state, reason, app = 'claude' } of sessions) {
      const before = previous.get(id);
      if (state !== 'idle') doneAt.delete(id);
      else if (before && before !== 'idle') doneAt.set(id, now);
      if (now - doneAt.get(id) >= DONE_TTL_MS) doneAt.delete(id);

      const shown = state === 'idle' && doneAt.has(id) ? 'done' : state;
      if (shown !== 'idle') items.push({ id, app, title, state: shown, reason: reason ?? null });
    }
    previous = current;
    items.sort((a, b) => PRIORITY[a.state] - PRIORITY[b.state]);
    return { mood: items[0]?.state ?? 'sleep', items };
  }

  return { update, dismiss: (id) => doneAt.delete(id) };
}

module.exports = { isProcessAlive, parseSession, sessionLink, createReader, createTracker, DONE_TTL_MS };
