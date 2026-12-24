const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const MODELS = { opus: 'Opus 5.6', sonnet: 'Sonnet 5.6', haiku: 'Haiku 5.5', fable: 'Fable 5.2' };
const IDS = { opus: 'claude-opus-5-6', sonnet: 'claude-sonnet-5-6', haiku: 'claude-haiku-5-5', fable: 'claude-fable-5-2' };
const EFFORTS = { low: 'Niski', medium: 'Średni', high: 'Wysoki', xhigh: 'Bardzo wysoki', max: 'Najwyższy' };
const DEFAULT_MODEL = 'sonnet';
const DEFAULT_EFFORT = 'medium';
const KEEP_TURNS = 10;
const IDLE_MS = 10 * 60 * 1000;
const PERSONA = [
  'Jesteś Claude w postaci małego, pomarańczowego, pikselowego zwierzaka, który mieszka na pulpicie użytkownika.',
  'Odpowiadaj w języku użytkownika, ciepło i konkretnie, zwykle w jednym do trzech zdań.',
  'Zwykłą rozmowę prowadź zdaniami. Gdy odpowiedź ma budowę, pokaż ją prostym Markdownem: rzeczy do zrobienia jako „- [ ] krok” (zrobione „- [x]”), kolejność jako lista numerowana, porównanie jako tabela z najwyżej trzema krótkimi kolumnami, bo okienko jest wąskie, a udziały jako „- Nazwa: 45%”, z których powstają paski. Bez emoji.',
  'W tej rozmowie nie masz narzędzi ani dostępu do plików. Jeśli ktoś prosi o pracę na plikach, powiedz, że w ustawieniach zwierzaka można przełączyć wysyłanie do aplikacji Claude.',
].join(' ');

// Zwierzak loguje się sam, dlatego nie dziedziczy kluczy po programie, który go uruchomił.
function cleanEnv(env) {
  return Object.fromEntries(Object.entries(env).filter(([k]) => /^CLAUDE_CONFIG_DIR$/i.test(k) || !/^(CLAUDE|ANTHROPIC)/i.test(k)));
}

const children = (dir) => { try { return fs.readdirSync(dir).map((n) => path.join(dir, n)); } catch { return []; } };

function findClaude(local = process.env.LOCALAPPDATA ?? '') {
  const roots = [path.join(local, 'Claude-Data'), ...children(path.join(local, 'Packages')).filter((d) => /[\\/]Claude_/.test(d)).map((d) => path.join(d, 'LocalCache', 'Local', 'Claude-Data'))];
  const found = roots.flatMap(children).flatMap((d) => children(path.join(d, 'claude-code'))).flatMap(children).map((d) => path.join(d, 'claude.exe'));
  found.push(path.join(os.homedir(), '.local', 'bin', 'claude.exe'));
  const dated = found.flatMap((f) => { try { return [{ f, t: fs.statSync(f).mtimeMs }]; } catch { return []; } });
  return dated.sort((a, b) => b.t - a.t)[0]?.f ?? null;
}

function claudeArgs(model, system, effort) {
  return [
    '-p', '--model', IDS[Object.hasOwn(IDS, model) ? model : DEFAULT_MODEL], '--effort', Object.hasOwn(EFFORTS, effort) ? effort : DEFAULT_EFFORT,
    '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence',
    '--system-prompt', system,
    '--input-format', 'stream-json', '--output-format', 'stream-json', '--include-partial-messages', '--verbose',
  ];
}

function createChat({ spawn, find = findClaude, cwd, onEvent }) {
  let live = null;
  let turns = [];
  let idle;

  function close() {
    const p = live?.process;
    live = null;
    clearTimeout(idle);
    p?.kill();
  }

  function system() {
    if (!turns.length) return PERSONA;
    const past = turns.map((t) => `Użytkownik: ${t.asked}\nTy: ${t.answered}`).join('\n\n');
    return `${PERSONA}\n\nWcześniejsza część tej rozmowy:\n\n${past}`;
  }

  function handle(me, event) {
    if (live !== me || !me.asked) return;
    const d = event.type === 'stream_event' && event.event?.type === 'content_block_delta' ? event.event.delta : null;
    if (d?.type === 'text_delta') onEvent({ type: 'delta', text: d.text });
    if (event.type !== 'result') return;
    const text = String(event.result ?? '');
    if (event.is_error) {
      const code = /not logged in|\/login|authenticat/i.test(text) ? 'login' : 'failed';
      close();
      onEvent({ type: 'error', code, text });
      return;
    }
    // Polecenia, np. /usage, nie są częścią rozmowy.
    if (!me.asked.startsWith('/')) turns = [...turns, { asked: me.asked, answered: text }].slice(-KEEP_TURNS);
    me.asked = null;
    idle = setTimeout(close, IDLE_MS);
    idle.unref?.();
    onEvent({ type: 'done', text });
  }

  function open(model, effort) {
    const exe = find();
    if (!exe) return null;
    const p = spawn(exe, claudeArgs(model, system(), effort), { cwd, env: cleanEnv(process.env), windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    const me = { process: p, model, effort, asked: null };
    let rest = Buffer.alloc(0);
    p.stdout.on('data', (chunk) => {
      rest = Buffer.concat([rest, chunk]);
      for (let end = rest.indexOf(10); end >= 0; end = rest.indexOf(10)) {
        const line = rest.subarray(0, end).toString('utf8');
        rest = rest.subarray(end + 1);
        try { handle(me, JSON.parse(line)); } catch {}
      }
    });
    const lost = () => {
      if (live !== me) return;
      live = null;
      if (me.asked) onEvent({ type: 'error', code: 'failed', text: '' });
    };
    p.on('exit', lost);
    p.on('error', lost);
    p.stdin.on('error', () => {});
    return me;
  }

  function send(text, model, images = [], effort = DEFAULT_EFFORT) {
    clearTimeout(idle);
    if (live && (live.asked || live.model !== model || live.effort !== effort)) close();
    live ??= open(model, effort);
    if (!live) {
      onEvent({ type: 'error', code: 'missing', text: '' });
      return;
    }
    live.asked = text || '(zdjęcie)';
    const content = images.map((data) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: data.toString('base64') } }));
    if (text) content.push({ type: 'text', text });
    live.process.stdin.write(`${JSON.stringify({ type: 'user', message: { role: 'user', content } })}\n`);
  }

  return { send, stop: close, reset: () => { close(); turns = []; } };
}

module.exports = { MODELS, IDS, EFFORTS, cleanEnv, findClaude, claudeArgs, createChat };
