const { app, BrowserWindow, Menu, clipboard, dialog, ipcMain, nativeImage, nativeTheme, powerMonitor, screen, session, shell, utilityProcess } = require('electron');
const { execFile, spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createReader, createTracker, sessionLink } = require('./src/sessions');
const { createRecents, recentLink } = require('./src/recents');
const { createChecklists } = require('./src/checklist');
const { createPanel } = require('./src/panel');
const { WIN, PET, GLASS_W, defaultAnchor, clampAnchor, windowAt, glassAt } = require('./src/placement');
const { velocity, classify } = require('./ui/throw');
const { askLink } = require('./src/ask');
const { MODELS, EFFORTS, cleanEnv, findClaude, createChat } = require('./src/claude');
const { transcribe, speechState } = require('./src/speech');
const { LICENSE_URL, hasVoices, downloadVoices, createVoice } = require('./src/voice');
const { cleanImages, saveImages } = require('./src/images');
const { serviceDir, openCodeLink, createOpenCode } = require('./src/opencode');
const { chooseLook, moodFor } = require('./src/look');
const { createSettings } = require('./src/settings');
const { checkUpdate, downloadUpdate, mayInstall } = require('./src/update');

const NEW_SESSION = 'claude://code/new';
const NEW_OPENCODE = 'opencode://new-session';
const CONFIG_DIR = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const SESSIONS_DIR = process.env.ZWIERZAK_SESSIONS_DIR || path.join(CONFIG_DIR, 'sessions');
const PROJECTS_DIR = process.env.ZWIERZAK_PROJECTS_DIR || path.join(CONFIG_DIR, 'projects');
const OPENCODE_DIR = process.env.ZWIERZAK_OPENCODE_DIR || serviceDir(process.env, os.homedir());
const POLL_MS = 700;
const OPENCODE_MS = 1200;
const TICK_MS = 80;
const KEEP_MS = 1000;
const PEEK_MS = 12000;
const MAX_WAV = 3 * 1024 * 1024;
const STAGE_LIMIT_MS = 20000;
const UPDATE_MS = 6 * 60 * 60 * 1000;
const AUTO_MS = 15 * 1000;
const CHAT_MS = 10 * 60 * 1000;
const REPO = require('./package.json').repo;
// Tyle ramki wokół szkła zakrywa jego rogi. Windows zaokrągla je tylko o 8 px, a szyba ma 18.
const BEZEL = 3;
// Tak startuje razem z Windows: sam zwierzak, bez okna ustawień.
const QUIET = '--w-tle';
const AUTOSTART = { path: process.execPath, args: [QUIET] };

let win;
let stage;
let glass;
let frost;
let launcher;
let settings;
let on = true;
let anchor;
let drag;
let moving = false;
let lastView = '';
let lastLook = '';
let lastSessions = '';
let mode = 'hidden';
let glassSize = { width: GLASS_W, height: 160 };
let lastPlace = '';
let pinned = false;
let forcedUntil = 0;
let peekUntil = 0;
let doneIds = new Set();
let view = { mood: 'sleep', items: [] };
let live = [];
let look = 'claude';
let chat;
let lastChat = -Infinity;
// faza: idle, checking, latest, ready, working, failed
let update = { phase: 'idle', found: null };
// Głosy do pobrania: none, loading, ready, failed
let voices = { phase: 'none', progress: 0 };
let voiceStop = null;
let voice;
const voiceDir = () => process.env.ZWIERZAK_VOICES_DIR || path.join(app.getPath('userData'), 'glosy');
const read = createReader(SESSIONS_DIR);
const openCode = createOpenCode({ dir: OPENCODE_DIR, fetch: (...args) => fetch(...args) });
const tracker = createTracker();
const checklists = createChecklists(PROJECTS_DIR);
const panel = createPanel();
const recents = createRecents();
const positionFile = () => path.join(app.getPath('userData'), 'pozycja.json');

function loadAnchor() {
  let saved = null;
  try {
    saved = JSON.parse(fs.readFileSync(positionFile(), 'utf8'));
  } catch {}
  const known = Number.isFinite(saved?.x) && Number.isFinite(saved?.y);
  const display = known ? screen.getDisplayNearestPoint(saved) : screen.getPrimaryDisplay();
  return clampAnchor(saved, display.workArea);
}

const areaOf = (p) => screen.getDisplayNearestPoint({ x: Math.round(p.x), y: Math.round(p.y) }).workArea;

function placeGlass() {
  const b = glassAt(anchor, areaOf(anchor), glassSize.height, glassSize.width);
  glass.setBounds(b);
  frost.setBounds({ x: b.x + BEZEL, y: b.y + BEZEL, width: b.width - 2 * BEZEL, height: b.height - 2 * BEZEL });
  // Przy krawędzi ekranu szyba się przesuwa, a menu ma zostać nad zwierzakiem.
  const spot = { shift: Math.round(anchor.x + PET.width / 2 - b.x - b.width / 2), below: b.y > anchor.y };
  if (JSON.stringify(spot) !== lastPlace) glass.webContents.send('place', spot);
  lastPlace = JSON.stringify(spot);
}

function place() {
  anchor = clampAnchor(anchor, areaOf(anchor));
  win.setBounds(windowAt(anchor));
  if (mode !== 'hidden') placeGlass();
}

function showGlass() {
  frost.showInactive();
  glass.showInactive();
}
function hideGlass() {
  glass.hide();
  frost.hide();
}

function refresh(force = false) {
  if (!win || win.isDestroyed()) return;
  live = [...read(), ...(settings.all().opencode ? openCode.read() : [])];
  view = tracker.update(live, Date.now());
  const before = look;
  look = chooseLook(settings.all().look, view.items, look);
  view.look = look;
  view.mood = moodFor(settings.all().look, view, look);
  if (look !== before) tell('state', state());
  const done = view.items.filter((i) => i.state === 'done').map((i) => i.id);
  if (done.some((id) => !doneIds.has(id))) peekUntil = Date.now() + PEEK_MS;
  doneIds = new Set(done);
  const key = JSON.stringify(view);
  if (force || key !== lastView) win.webContents.send('view', { ...view, dances: settings.all().dances, still: !settings.all().motion });
  lastView = key;
  sendSessions();
}

// Pyta dopiero po poprzedniej odpowiedzi, więc wolna usługa nie zbiera zapytań w kolejce.
async function watchOpenCode() {
  if (settings.all().opencode) await openCode.poll();
  else openCode.clear();
  refresh();
  setTimeout(watchOpenCode, OPENCODE_MS);
}
const hasOpenCodeApp = () => Boolean(app.getApplicationNameForProtocol('opencode://'));

// Bez aplikacji OpenCode sesja otwiera się w terminalu. Do polecenia trafia tylko sprawdzony identyfikator.
function openOpenCode(id) {
  const url = openCodeLink(id);
  if (!url) return false;
  if (hasOpenCodeApp()) openLink(url);
  else {
    const cwd = live.find((s) => s.id === id)?.directory;
    const child = spawn('cmd.exe', ['/d', '/s', '/c', `"start "OpenCode" cmd.exe /d /k opencode --session ${id}"`], { cwd: cwd && fs.existsSync(cwd) ? cwd : os.homedir(), windowsVerbatimArguments: true, windowsHide: true });
    child.on('error', (e) => console.error('Nie otwarto OpenCode:', e.message));
  }
  return true;
}

async function sendSessions() {
  if (mode === 'hidden') return;
  const active = new Set(view.items.map((i) => i.id));
  const all = [...view.items, ...live.filter((s) => s.used && !active.has(s.id)).map((s) => ({ id: s.id, app: s.app, title: s.title, state: 'idle', reason: null }))];
  const transcript = new Map(live.map((s) => [s.id, s.sessionId]));
  const list = await Promise.all(all.map(async (s) => ({ ...s, steps: s.app === 'opencode' ? await openCode.steps(s.id) : await checklists.read(transcript.get(s.id)) })));
  const key = JSON.stringify(list);
  if (key === lastSessions || glass.isDestroyed()) return;
  lastSessions = key;
  glass.webContents.send('sessions', list);
}

const within = (p, r, pad) => p.x >= r.x - pad && p.x <= r.x + r.width + pad && p.y >= r.y - pad && p.y <= r.y + r.height + pad;

// Oczy śledzą kursor, a szyba pokazuje się, gdy kursor jest przy zwierzaku.
function tick() {
  if (!win || win.isDestroyed() || glass.isDestroyed() || !on) return;
  const p = screen.getCursorScreenPoint();
  const side = (d, dead) => (Math.abs(d) < dead ? 0 : Math.sign(d));
  const eyes = { x: side(p.x - anchor.x - PET.width / 2, 40), y: side(p.y - anchor.y - PET.height / 2, 40) };
  const key = `${eyes.x},${eyes.y}`;
  if (key !== lastLook) win.webContents.send('look', eyes);
  lastLook = key;

  const now = Date.now();
  const next = panel.update({
    overPet: within(p, { ...anchor, ...PET }, 8),
    overGlass: within(p, glass.getBounds(), 14),
    pinned: pinned || now < forcedUntil,
    blocked: Boolean(drag) || moving,
    peek: settings.all().peek && (view.items.some((i) => i.state === 'waiting') || (now < peekUntil && doneIds.size > 0)),
  }, now);
  if (next === mode) return;
  mode = next;
  glass.webContents.send('mode', mode);
  if (mode === 'hidden') hideGlass();
  else sendSessions();
}

// Gry na pełnym ekranie potrafią zdjąć oknu "zawsze na wierzchu". Wtedy zwierzak chował się za nimi na stałe.
function keepOnTop() {
  for (const w of [win, frost, glass, stage]) if (!w.isDestroyed() && !w.isAlwaysOnTop()) w.setAlwaysOnTop(true);
}

function openLink(url) {
  shell.openExternal(url).catch((e) => console.error('Nie udało się otworzyć linku:', e.message));
}

function write() {
  forcedUntil = Date.now() + 2000;
  tick();
  showGlass();
  glass.focus();
  glass.webContents.send('write');
}

// Logowanie dzieje się w osobnym oknie i w przeglądarce. Zwierzak nie widzi hasła ani kodu.
function login() {
  const exe = findClaude();
  if (!exe) return;
  spawn('cmd.exe', ['/d', '/s', '/c', `"start "Logowanie do Claude" "${exe}" auth login"`], { env: cleanEnv(process.env), windowsVerbatimArguments: true, windowsHide: true });
}

function account() {
  const exe = findClaude();
  if (!exe) return 'missing';
  return new Promise((done) => {
    execFile(exe, ['auth', 'status'], { env: cleanEnv(process.env), windowsHide: true, timeout: 15000 }, (_e, out) => done(/"loggedIn":\s*true/.test(out) ? 'yes' : 'no'));
  });
}

function state() {
  const main = screen.getPrimaryDisplay().id;
  const all = screen.getAllDisplays();
  let n = 1;
  return {
    on,
    look,
    canAutostart: app.isPackaged,
    autostart: app.isPackaged && app.getLoginItemSettings(AUTOSTART).executableWillLaunchAtLogin,
    screens: all.map((d) => ({ id: String(d.id), name: d.id === main ? 'Główny' : all.length === 2 ? 'Drugi' : `Ekran ${(n += 1)}` })),
    screen: String(screen.getDisplayNearestPoint(anchor).id),
    version: app.getVersion(),
    voices,
    update: { phase: update.phase, version: update.found?.version ?? null },
  };
}
function tell(channel, value) {
  for (const w of [glass, launcher]) if (w && !w.isDestroyed()) w.webContents.send(channel, value);
}

function power(next) {
  on = next;
  if (on) {
    win.showInactive();
    place();
  } else {
    chat.stop();
    mode = 'hidden';
    glass.webContents.send('mode', mode);
    hideGlass();
    win.hide();
  }
  tell('state', state());
}

function setUpdate(phase, found = update.found) {
  update = { phase, found };
  tell('state', state());
}
// W tle milczy, gdy nie ma internetu albo nic nowego.
async function lookForUpdate(asked = false) {
  if (!app.isPackaged || !REPO || ['checking', 'working'].includes(update.phase)) return;
  const before = update;
  if (asked) setUpdate('checking');
  try {
    const found = await checkUpdate(fetch, REPO, app.getVersion());
    if (update.phase !== 'working') setUpdate(found ? 'ready' : asked ? 'latest' : 'idle', found);
  } catch (e) {
    console.error('Nie sprawdzono aktualizacji:', e.message);
    if (asked) setUpdate('failed', before.found);
  }
}
// Instalator sam zamyka zwierzaka, podmienia pliki i włącza go ponownie. Gdy się nie uda, zwierzak działa dalej.
async function installUpdate() {
  if (update.phase === 'working') return;
  if (!update.found) { lookForUpdate(true); return; }
  setUpdate('working');
  try {
    const file = await downloadUpdate(fetch, update.found, path.join(app.getPath('temp'), 'zwierzak-aktualizacja'));
    const child = spawn(file, ['/aktualizuj', `/z=${path.dirname(process.execPath)}`], { detached: true, stdio: 'ignore', cwd: path.dirname(file) });
    child.on('error', () => setUpdate('failed'));
    child.on('exit', () => setUpdate('failed'));
    child.unref();
  } catch (e) {
    console.error('Nie zaktualizowano:', e.message);
    setUpdate('failed');
  }
}

function setVoices(phase, progress = 0) {
  voices = { phase, progress };
  tell('state', state());
}
async function getVoices() {
  if (voices.phase === 'loading') return;
  voiceStop = new AbortController();
  setVoices('loading');
  try {
    await downloadVoices({ fetch, dir: voiceDir(), signal: voiceStop.signal, onProgress: (p) => { if (Math.floor(p * 100) > voices.progress) setVoices('loading', Math.floor(p * 100)); } });
    settings.set('voice', 'glos:F1');
    setVoices('ready');
    tell('settings', settings.all());
  } catch (e) {
    if (!voiceStop.signal.aborted) console.error('Nie pobrano głosów:', e.message);
    setVoices(voiceStop.signal.aborted ? 'none' : 'failed');
  }
}
function dropVoices() {
  if (voices.phase !== 'ready') return;
  voice.close();
  // Proces z modelem potrzebuje chwili, żeby puścić pliki.
  setTimeout(() => {
    try {
      fs.rmSync(voiceDir(), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch (e) {
      console.error('Nie usunięto głosów:', e.message);
    }
    if (settings.all().voice.startsWith('glos:')) settings.set('voice', '');
    setVoices(hasVoices(voiceDir()) ? 'ready' : 'none');
    tell('settings', settings.all());
  }, 500);
}

const triedFile = () => path.join(app.getPath('userData'), 'aktualizacja.json');
function autoUpdate() {
  if (update.phase !== 'ready') return;
  let tried = null;
  try {
    tried = JSON.parse(fs.readFileSync(triedFile(), 'utf8'));
  } catch {}
  const { version } = update.found;
  const now = Date.now();
  const busy = Boolean(drag) || moving || pinned || voices.phase === 'loading' || mode === 'full' || Boolean(launcher && !launcher.isDestroyed()) || now - lastChat < CHAT_MS;
  if (!mayInstall({ auto: settings.all().autoUpdate, version, tried, busy, uptime: process.uptime() * 1000, away: powerMonitor.getSystemIdleTime(), now })) return;
  try {
    fs.writeFileSync(triedFile(), JSON.stringify({ version, at: now }));
  } catch (e) {
    console.error('Nie zapisano próby aktualizacji:', e.message);
    return;
  }
  installUpdate();
}

function openLauncher() {
  if (launcher && !launcher.isDestroyed()) {
    if (launcher.isMinimized()) launcher.restore();
    launcher.show();
    launcher.focus();
    return;
  }
  const area = areaOf(anchor);
  const size = { width: 440, height: Math.min(680, area.height - 32) };
  launcher = openWindow('launcher.html', {
    ...size,
    x: Math.round(area.x + (area.width - size.width) / 2),
    y: Math.round(area.y + (area.height - size.height) / 2),
    frame: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#00000000', symbolColor: '#c4c4c9', height: 40 },
    transparent: false,
    hasShadow: true,
    backgroundColor: '#00000000',
    backgroundMaterial: 'acrylic',
    minimizable: true,
    skipTaskbar: false,
    alwaysOnTop: false,
    icon: path.join(__dirname, 'ikona.ico'),
  });
  launcher.once('ready-to-show', () => launcher.show());
  // Bez zwierzaka i bez okna nie ma po co działać dalej.
  launcher.on('closed', () => { if (!on) app.quit(); });
}

function settle() {
  moving = false;
  place();
  try {
    fs.writeFileSync(positionFile(), JSON.stringify(anchor));
  } catch (e) {
    console.error('Nie zapisano pozycji:', e.message);
  }
  tell('state', state());
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

// Czeka na komunikat od warstwy, ale nie dłużej niż limit, żeby zwierzak nigdy nie zniknął.
function fromStage(channel, ms) {
  return new Promise((done) => {
    const finish = (_e, value) => {
      clearTimeout(timer);
      ipcMain.removeListener(channel, finish);
      done(value);
    };
    const timer = setTimeout(finish, ms);
    ipcMain.on(channel, finish);
  });
}

// Przesuwanie okna jest skokowe, więc rzut rysuje nieruchoma warstwa na cały ekran.
async function perform(kind, v, home) {
  // Po mocnym rzucie wraca do domu, więc maź zostaje na tym monitorze, na którym mieszka.
  const area = areaOf(kind === 'splat' ? home : anchor);
  const local = (p) => ({ x: p.x - area.x, y: p.y - area.y });
  const goal = clampAnchor(home, area);
  win.setIgnoreMouseEvents(true, { forward: true });
  stage.setBounds(area);
  stage.showInactive();
  const started = fromStage('stage-started', 1000);
  const done = fromStage('stage-done', STAGE_LIMIT_MS);
  stage.webContents.send('play', { look, kind, v, from: local(clampAnchor(anchor, area)), home: local(goal), width: area.width, height: area.height });
  await started;
  win.setOpacity(0);
  const at = await done;
  if (win.isDestroyed()) return;
  anchor = kind === 'slide' && Number.isFinite(at?.x) && Number.isFinite(at?.y) ? { x: at.x + area.x, y: at.y + area.y } : goal;
  place();
  win.webContents.send('returned', kind);
  await wait(30);
  win.setOpacity(1);
  await wait(30);
  stage.hide();
}

async function stopDrag() {
  if (!drag) return;
  drag.follow();
  const { samples, home } = drag;
  drag = null;
  const v = velocity(samples, Date.now());
  // O ruchu decyduje ustawienie zwierzaka, a nie Windows: wyłączone animacje systemu blokowały rzucanie.
  const thrown = settings.all().motion ? classify(v) : 'drop';
  const kind = thrown === 'splat' && !settings.all().splat ? 'slide' : thrown;
  moving = true;
  try {
    if (kind !== 'drop') await perform(kind, v, home);
  } finally {
    if (!win.isDestroyed()) {
      win.setOpacity(1);
      settle();
    }
  }
}

function startDrag() {
  if (drag || moving) return;
  const start = screen.getCursorScreenPoint();
  const home = { ...anchor };
  const samples = [];
  const follow = () => {
    const p = screen.getCursorScreenPoint();
    samples.push({ ...p, t: Date.now() });
    if (samples.length > 60) samples.shift();
    anchor = { x: home.x + p.x - start.x, y: home.y + p.y - start.y };
    win.setBounds(windowAt(anchor));
  };
  drag = { home, samples, follow };
  follow();
  tick();
}

ipcMain.on('ready', () => { place(); refresh(true); lastLook = ''; });
ipcMain.on('interactive', (_e, on) => !moving && win.setIgnoreMouseEvents(!on, { forward: true }));
ipcMain.on('drag-start', startDrag);
ipcMain.on('drag-move', () => drag?.follow());
ipcMain.on('drag-end', stopDrag);
ipcMain.on('dismiss', (_e, id) => { tracker.dismiss(id); refresh(); });
ipcMain.on('open-session', (_e, id) => {
  const url = sessionLink(id);
  if (url) openLink(url);
  else if (!openOpenCode(id)) return;
  tracker.dismiss(id);
  refresh();
});
ipcMain.handle('recents', async () => {
  const found = await recents.read({ withChats: settings.all().chats });
  const now = new Map(view.items.map((i) => [i.id, i]));
  return { ...found, sessions: found.sessions.map((s) => ({ ...s, state: now.get(s.id)?.state ?? null, reason: now.get(s.id)?.reason ?? null })) };
});
ipcMain.handle('everything', async () => {
  const { sessions, projects } = await recents.read({ withChats: settings.all().chats, count: 1000, projectCount: 200 });
  return [...sessions, ...projects];
});
ipcMain.on('open-recent', (_e, kind, id) => {
  const url = recentLink(kind, id);
  if (!url) return;
  openLink(url);
  tracker.dismiss(id);
  refresh();
});
ipcMain.on('glass-ready', () => { lastSessions = ''; lastPlace = ''; glass.webContents.send('mode', mode); });
ipcMain.on('size', (_e, width, height) => {
  if (!(width >= 1 && height >= 1)) return;
  glassSize = { width: Math.min(GLASS_W, Math.round(width)), height: Math.round(height) };
  if (mode === 'hidden') return;
  placeGlass();
  if (!glass.isVisible()) showGlass();
});
ipcMain.on('pin', (_e, on) => { pinned = Boolean(on); });
ipcMain.on('voice', (_e, phase) => win.webContents.send('voice', phase));
ipcMain.on('chat', (_e, text, model, raw, effort) => {
  const images = cleanImages(raw);
  lastChat = Date.now();
  if (text || images.length) chat.send(text, model, images, effort);
});
ipcMain.on('chat-stop', () => chat.stop());
ipcMain.on('chat-reset', () => chat.reset());
ipcMain.on('login', login);
ipcMain.handle('models', () => ({ models: MODELS, efforts: EFFORTS }));
ipcMain.on('speak', (e, id, text, name) => voice.say(id, text, name, (m) => { if (!e.sender.isDestroyed()) e.sender.send('sound', m); }));
ipcMain.on('speak-stop', () => voice.stop());
ipcMain.on('voices', (_e, what) => ({ get: getVoices, stop: () => voiceStop?.abort(), drop: dropVoices, license: () => openLink(LICENSE_URL) })[what]?.());
const isFolder = (dir) => { try { return path.isAbsolute(dir) && fs.statSync(dir).isDirectory(); } catch { return false; } };
ipcMain.handle('projects', async () => {
  const found = await recents.read({ withChats: settings.all().chats, count: 40, projectCount: 20 });
  const folders = [...new Set([...settings.all().folders, ...found.folders])].filter(isFolder).slice(0, 12);
  return [...found.projects.map((p) => ({ id: `chat:${p.id}`, name: p.title })), ...folders.map((f) => ({ id: `folder:${f}`, name: path.basename(f) || f }))];
});
ipcMain.handle('pick-folder', async () => {
  const { filePaths } = await dialog.showOpenDialog(glass, { title: 'Wybierz folder projektu', properties: ['openDirectory'] });
  const [folder] = filePaths;
  if (!folder) return null;
  settings.set('folders', [folder, ...settings.all().folders.filter((f) => f !== folder)].slice(0, 8));
  settings.set('project', `folder:${folder}`);
  tell('settings', settings.all());
  return folder;
});
ipcMain.handle('settings', () => settings.all());
ipcMain.on('set', (_e, key, value) => {
  if (!settings.set(key, value)) return;
  tell('settings', settings.all());
  refresh(true);
});
ipcMain.handle('state', state);
ipcMain.handle('account', account);
ipcMain.on('power', (_e, next) => power(Boolean(next)));
ipcMain.on('autostart', (_e, next) => {
  if (app.isPackaged) app.setLoginItemSettings({ ...AUTOSTART, name: 'Zwierzak Claude', openAtLogin: Boolean(next), enabled: Boolean(next) });
  tell('state', state());
});
ipcMain.on('update', installUpdate);
ipcMain.on('open-settings', openLauncher);
ipcMain.on('move-to', (_e, id) => {
  const display = screen.getAllDisplays().find((d) => String(d.id) === id);
  if (!display || drag || moving) return;
  anchor = defaultAnchor(display.workArea);
  settle();
});
ipcMain.handle('ask', async (_e, target, text, raw) => {
  const images = cleanImages(raw);
  const [, where, project] = /^(chat|folder):(.+)$/s.exec(settings.all().project) ?? [];
  if (where === 'chat') {
    // Link do projektu nie przyjmuje tekstu, więc wiadomość czeka w schowku.
    const url = recentLink('project', project);
    const clean = String(text).trim();
    if (!url) return 'gone';
    if (images.length > 1) return 'one';
    if (images.length && clean) return 'either';
    if (images.length) await clipboard.writeImage(nativeImage.createFromBuffer(images[0]));
    else if (clean) await clipboard.writeText(clean.toWellFormed());
    openLink(url);
    return images.length || clean ? 'paste' : null;
  }
  if (where === 'folder') {
    if (!isFolder(project)) return 'gone';
    const { url, error } = askLink('code', text, images.length ? saveImages(path.join(app.getPath('userData'), 'zdjecia'), images) : [], null, project);
    if (url) openLink(url);
    return error ?? null;
  }
  const toChat = target !== 'code';
  if (toChat && images.length > 1) return 'one';
  const files = images.length ? saveImages(path.join(app.getPath('userData'), 'zdjecia'), images) : [];
  if (target === 'opencode' && !hasOpenCodeApp()) {
    if (images.length) return 'photo';
    return String(text).trim() ? openCode.start(String(text).trim().toWellFormed()) : 'empty';
  }
  const { url, error } = askLink(target, text, files, openCode.directory());
  if (!url) return error;
  if (toChat && images.length) await clipboard.writeImage(nativeImage.createFromBuffer(images[0]));
  openLink(url);
  return toChat && images.length ? 'copied' : null;
});
ipcMain.handle('speech', () => speechState());
ipcMain.handle('transcribe', (_e, wav) => {
  if (!(wav instanceof ArrayBuffer) || wav.byteLength > MAX_WAV) throw new Error('nagranie');
  return transcribe(Buffer.from(wav));
});
ipcMain.on('menu', () => {
  Menu.buildFromTemplate([
    { label: 'Napisz do Claude', click: write },
    { label: 'Nowa sesja Code', click: () => openLink(NEW_SESSION) },
    ...(hasOpenCodeApp() ? [{ label: 'Nowa sesja OpenCode', click: () => openLink(NEW_OPENCODE) }] : []),
    { label: 'Zatańcz', click: () => win.webContents.send('dance') },
    { type: 'separator' },
    { label: 'Ustawienia', click: openLauncher },
    { label: 'Zamknij zwierzaka', click: () => app.quit() },
  ]).popup({ window: win });
});

function openWindow(page, options) {
  const w = new BrowserWindow({
    show: false,
    enableLargerThanScreen: true,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    hasShadow: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    title: 'Zwierzak Claude',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      sandbox: true,
      contextIsolation: true,
      backgroundThrottling: false,
    },
    ...options,
  });
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('will-navigate', (e) => e.preventDefault());
  w.loadFile(path.join(__dirname, 'ui', page));
  return w;
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    if (argv.includes(QUIET) || !win) return;
    if (!on) power(true);
    openLauncher();
  });
  app.whenReady().then(() => {
    nativeTheme.themeSource = 'dark';
    settings = createSettings(path.join(app.getPath('userData'), 'ustawienia.json'));
    if (hasVoices(voiceDir())) voices = { phase: 'ready', progress: 100 };
    voice = createVoice({ dir: voiceDir(), fork: (file, args) => utilityProcess.fork(file, args, { serviceName: 'Zwierzak Claude, głos' }) });
    anchor = loadAnchor();
    const cwd = path.join(app.getPath('userData'), 'rozmowa');
    fs.mkdirSync(cwd, { recursive: true });
    chat = createChat({ spawn, cwd, onEvent: (e) => !glass.isDestroyed() && glass.webContents.send('chat', e) });

    win = openWindow('index.html', WIN);
    win.setIgnoreMouseEvents(true, { forward: true });
    win.once('ready-to-show', () => win.showInactive());
    win.on('closed', () => app.quit());
    stage = openWindow('stage.html', { ...screen.getPrimaryDisplay().workArea, focusable: false });
    stage.setIgnoreMouseEvents(true);
    // Prawdziwe rozmycie pulpitu działa tylko w oknie, które nie jest przezroczyste.
    frost = openWindow('frost.html', { ...glassSize, transparent: false, focusable: false, hasShadow: true, backgroundColor: '#00000000', backgroundMaterial: 'acrylic' });
    glass = openWindow('glass.html', { ...glassSize, parent: frost });

    // Mikrofon tylko dla szyby i jego lista w ustawieniach, bez kamery i bez żadnych innych zgód.
    const own = (wc) => wc === glass.webContents || wc === launcher?.webContents;
    session.defaultSession.setPermissionRequestHandler((wc, name, done, details) => done(own(wc) && name === 'media' && !details.mediaTypes?.includes('video')));
    session.defaultSession.setPermissionCheckHandler((wc, name, _origin, details) => own(wc) && name === 'media' && details.mediaType !== 'video');

    if (!process.argv.includes(QUIET)) openLauncher();

    setInterval(() => refresh(), POLL_MS);
    watchOpenCode();
    setInterval(tick, TICK_MS);
    setInterval(keepOnTop, KEEP_MS);
    setTimeout(lookForUpdate, 15000);
    setInterval(lookForUpdate, UPDATE_MS);
    setInterval(autoUpdate, AUTO_MS);
    for (const ev of ['display-removed', 'display-added', 'display-metrics-changed']) {
      screen.on(ev, () => { if (!drag && !moving) place(); });
    }
  });
  app.on('will-quit', () => { chat?.stop(); voice?.close(); });
  app.on('window-all-closed', () => app.quit());
}
