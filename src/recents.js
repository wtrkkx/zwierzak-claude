const fs = require('node:fs/promises');
const path = require('node:path');
const v8 = require('node:v8');
const { sessionLink } = require('./sessions');

// Aplikacja Claude trzyma na dysku swoje sesje Code oraz podręczną listę ostatnich czatów i projektów.
// Format nie jest opisany, dlatego każdy błąd oznacza po prostu brak tych pozycji. Nic tu nie jest zapisywane.
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const CACHE = path.join('IndexedDB', 'https_claude.ai_0.indexeddb.blob');
const MAX_BYTES = 32 * 1024 * 1024;
const NEWEST_BLOBS = 8;

// Bez identyfikatora aplikacja otwiera listę wszystkich czatów.
const ALL_CHATS = 'claude://claude.ai/chat/';

function recentLink(kind, id) {
  if (kind === 'all') return ALL_CHATS;
  if (kind === 'code') return sessionLink(id);
  if (!UUID.test(id ?? '')) return null;
  return { chat: `claude://claude.ai/chat/${id}`, project: `claude://claude.ai/project/${id}` }[kind] ?? null;
}

// Snappy: tak przeglądarka w aplikacji pakuje większe zapisy.
function unsnap(b, p = 0) {
  let size = 0;
  for (let shift = 0; ; shift += 7) {
    const byte = b[p++];
    if (byte === undefined || shift > 28) throw new Error('snappy');
    size += (byte & 127) * 2 ** shift;
    if (byte < 128) break;
  }
  if (size > MAX_BYTES) throw new Error('snappy');
  const out = Buffer.alloc(size);
  let q = 0;
  while (p < b.length) {
    const tag = b[p++];
    const type = tag & 3;
    let length;
    if (type === 0) {
      length = tag >> 2;
      if (length >= 60) {
        const bytes = length - 59;
        length = b.readUIntLE(p, bytes);
        p += bytes;
      }
      length += 1;
      if (p + length > b.length || q + length > size) throw new Error('snappy');
      b.copy(out, q, p, p + length);
      p += length;
      q += length;
      continue;
    }
    let back;
    if (type === 1) {
      length = ((tag >> 2) & 7) + 4;
      back = ((tag >> 5) << 8) | b[p++];
    } else {
      length = (tag >> 2) + 1;
      back = type === 2 ? b.readUInt16LE(p) : b.readUInt32LE(p);
      p += type === 2 ? 2 : 4;
    }
    if (!back || back > q || q + length > size) throw new Error('snappy');
    for (let i = 0; i < length; i++, q++) out[q] = out[q - back];
  }
  if (q !== size) throw new Error('snappy');
  return out;
}

// Zapis ma nagłówek przeglądarki (ff, wersja, od wersji 21 jeszcze fe i 12 bajtów), a za nim zwykły format V8.
function decode(raw) {
  const b = raw[0] === 0xff && raw[1] === 0x11 && raw[2] === 0x02 ? unsnap(raw, 3) : raw;
  if (b[0] !== 0xff) throw new Error('nagłówek');
  return v8.deserialize(b.subarray(b[2] === 0xfe ? 15 : 2));
}

const list = (v) => (Array.isArray(v) ? v : []);
function toItem(kind, raw, title, at) {
  if (!recentLink(kind, raw) || !Number.isFinite(at)) return null;
  const name = typeof title === 'string' ? title.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
  return { kind, id: raw, title: name || 'Bez nazwy', at };
}
const newest = (items) => [...new Map(items.filter(Boolean).sort((a, b) => a.at - b.at).map((i) => [i.id, i])).values()].reverse();

function fromCache(value) {
  const chats = [];
  const projects = [];
  for (const q of list(value?.clientState?.queries)) {
    const data = q?.state?.data;
    if (q?.queryKey?.[0] === 'chat_conversation_list') {
      const all = data?.pages ? list(data.pages).flatMap((p) => list(p?.data)) : list(data?.data);
      for (const c of all) if (c && !c.is_archived && !c.is_temporary) chats.push(toItem('chat', c.uuid, c.name, Date.parse(c.updated_at)));
    }
    if (q?.queryKey?.[0] === 'project_list') {
      for (const p of list(data)) if (p && !p.archived_at && !p.is_starter_project) projects.push(toItem('project', p.uuid, p.name, Date.parse(p.updated_at)));
    }
  }
  return { chats: newest(chats), projects: newest(projects) };
}

async function filesIn(dir, depth) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const found = await Promise.all(entries.map(async (e) => {
    const file = path.join(dir, e.name);
    if (e.isDirectory()) return depth > 0 ? filesIn(file, depth - 1) : [];
    try {
      const { mtimeMs, size } = await fs.stat(file);
      return [{ file, mtimeMs, size }];
    } catch {
      return [];
    }
  }));
  return found.flat();
}
const byTime = (a, b) => b.mtimeMs - a.mtimeMs;

// Sklep i zwykły instalator aplikacji Claude trzymają dane w innych folderach. Liczy się ten ostatnio używany.
async function dataDirs(env) {
  if (env.ZWIERZAK_CLAUDE_DATA) return [env.ZWIERZAK_CLAUDE_DATA];
  const store = path.join(env.LOCALAPPDATA ?? '', 'Claude-Data');
  let names = [];
  try {
    names = (await fs.readdir(store)).filter((n) => n.startsWith('claude_'));
  } catch {}
  return [...names.map((n) => path.join(store, n)), path.join(env.APPDATA ?? '', 'Claude')];
}

// Foldery robocze samej aplikacji nie są niczyim projektem.
const OWN = /[\\/](scratch-workspaces|claude-code-worktrees|\.claude[\\/]worktrees)[\\/]/i;

function createRecents(env = process.env) {
  const parsed = new Map();
  let cached = { key: '', value: { chats: [], projects: [] } };

  // Plik zmienia się też bez rozmowy, więc jego data jest zawsze późniejsza niż ostatnia aktywność i pozwala skończyć wcześniej.
  async function code(files, count, folders = new Set()) {
    const items = [];
    for (const { file, mtimeMs, size } of files) {
      if (items.length >= count && newest(items)[count - 1].at > mtimeMs) break;
      try {
        const stamp = `${mtimeMs}:${size}`;
        if (parsed.get(file)?.stamp !== stamp) {
          const { isArchived, sessionId, title, lastActivityAt, createdAt, originCwd, cwd } = JSON.parse(await fs.readFile(file, 'utf8'));
          parsed.set(file, { stamp, raw: { isArchived, sessionId, title, lastActivityAt, createdAt, originCwd, cwd } });
        }
        const { raw } = parsed.get(file);
        const item = raw.isArchived ? null : toItem('code', raw.sessionId, raw.title, raw.lastActivityAt ?? raw.createdAt);
        const folder = raw.originCwd ?? raw.cwd;
        if (item && typeof folder === 'string' && !OWN.test(folder)) folders.add(folder);
        if (item) items.push(item);
      } catch {}
    }
    return newest(items);
  }

  async function chats(dir) {
    const files = (await filesIn(path.join(dir, CACHE), 3)).filter((f) => f.size > 100 && f.size < MAX_BYTES).sort(byTime).slice(0, NEWEST_BLOBS);
    const key = files.map((f) => `${f.file}:${f.mtimeMs}:${f.size}`).join('|');
    if (key === cached.key) return cached.value;
    for (const { file } of files) {
      try {
        const value = decode(await fs.readFile(file));
        if (!value?.clientState) continue;
        cached = { key, value: fromCache(value) };
        return cached.value;
      } catch {}
    }
    // Aplikacja właśnie podmienia plik. Do następnego odczytu zostaje poprzednia lista.
    return files.length ? cached.value : { chats: [], projects: [] };
  }

  async function read({ withChats = true, count = 5, projectCount = 3 } = {}) {
    const all = await Promise.all((await dataDirs(env)).map(async (dir) => ({ dir, files: (await filesIn(path.join(dir, 'claude-code-sessions'), 2)).filter((f) => /^local_[0-9a-f-]+\.json$/.test(path.basename(f.file))).sort(byTime) })));
    const cache = await Promise.all(all.map(async ({ dir, files }) => ({ files, chats: withChats ? await chats(dir) : { chats: [], projects: [] } })));
    // Każde konto ma swój folder. Pokazują się sesje konta używanego ostatnio.
    const at = ({ files, chats: c }) => Math.max(files[0]?.mtimeMs ?? 0, c.chats[0]?.at ?? 0);
    const best = cache.sort((a, b) => at(b) - at(a))[0];
    if (!best) return { sessions: [], projects: [], folders: [] };
    const account = best.files[0] && path.dirname(best.files[0].file);
    const folders = new Set();
    const own = await code(best.files.filter((f) => path.dirname(f.file) === account), count, folders);
    return { sessions: newest([...own, ...best.chats.chats]).slice(0, count), projects: best.chats.projects.slice(0, projectCount), folders: [...folders] };
  }

  return { read };
}

module.exports = { createRecents, recentLink, decode, unsnap, fromCache };
