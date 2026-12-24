const api = window.zwierzak;
const $ = (id) => document.getElementById(id);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const icon = (d) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
};
const ICONS = { completed: 'M5 12l5 5L19 7', in_progress: 'M9 6l6 6-6 6', pending: 'M12 12h.01', empty: 'M8 5h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z', open: 'M8 16L17 7M9 7h8v8', hide: 'M7 7l10 10M17 7L7 17' };

// Ustawienia trzyma program, żeby launcher i szyba pokazywały to samo.
const KEYS = ['who', 'voice', 'device', 'model', 'effort', 'target'];
let settings;
function showSettings(next) {
  settings = next;
  for (const key of ['who', 'model', 'effort', 'target']) $(key).value = settings[key];
  options.fillVoices($('voice'), settings.voice);
  // Projekt zawsze otwiera się w aplikacji, a jej linki nie mają wyboru modelu.
  $('model').hidden = $('effort').hidden = settings.who !== 'pet' || Boolean(settings.project);
  $('target').hidden = settings.who !== 'app' || Boolean(settings.project);
  showProjects();
}
const PICK = 'wybierz';
let projects = [];
const folderName = (id) => id.replace(/^folder:/, '').split(/[\\/]/).filter(Boolean).at(-1) ?? id;
function showProjects() {
  const { project } = settings;
  const known = !project || projects.some((p) => p.id === project);
  $('project').setOptions([{ id: '', name: 'Bez projektu' }, ...(known ? [] : [{ id: project, name: project.startsWith('folder:') ? folderName(project) : 'Projekt' }]), ...projects, { id: PICK, name: 'Wybierz folder' }]);
  $('project').value = project;
  $('text').placeholder = project ? `Napisz w: ${$('project').names[[ '', ...(known ? [] : [project]), ...projects.map((p) => p.id)].indexOf(project)]}` : 'Napisz lub powiedz';
}
async function loadProjects() {
  projects = await api.projects();
  if (!pick.open) showProjects();
}
$('project').onchange = async ({ target }) => {
  if (target.value !== PICK) { api.set('project', target.value); return; }
  $('project').value = settings.project;
  picking = true;
  await api.pickFolder();
  picking = false;
  keepUntil = Date.now() + 6000;
  loadProjects();
};
const fillDevices = () => options.fillDevices($('device'), settings.device);
for (const key of KEYS) $(key).onchange = (e) => {
  settings[key] = e.target.value;
  api.set(key, e.target.value);
  document.activeElement?.blur();
};
// Szyba bywa niższa niż lista, więc na ten czas rośnie.
document.addEventListener('pick-open', ({ detail: { height, button } }) => {
  const need = height + 16 + innerHeight - button.top;
  if (need > innerHeight && height + 16 > innerHeight - button.bottom) $('pane').style.minHeight = `${Math.ceil(need)}px`;
});
document.addEventListener('pick-close', () => { $('pane').style.minHeight = ''; });
speechSynthesis.onvoiceschanged = () => settings && options.fillVoices($('voice'), settings.voice);

$('gear').onclick = () => {
  const open = $('settings').hidden;
  $('settings').hidden = !open;
  $('gear').setAttribute('aria-expanded', String(open));
  if (open) fillDevices();
};

// Sesje i checklisty
let sessions = [];
let opened = null;
// Nic, 'write', 'list' albo 'recents'. Nad małym menu otwiera się tylko to, co ktoś wybrał.
let view = null;
const important = () => sessions.filter((s) => s.state === 'waiting' || s.state === 'done');
function show(next) {
  view = next;
  render();
}
function render() {
  const { dataset } = document.body;
  const full = dataset.mode === 'full';
  dataset.view = view ?? '';
  for (const id of ['write', 'list', 'recents']) $(id).setAttribute('aria-pressed', String(view === id));
  renderSessions();
  $('recent').hidden = !full || view !== 'recents';
  document.body.toggleAttribute('data-wide', !full || Boolean(view) || $('sessions').childElementCount > 0);
  report();
}
const appName = ({ app }) => (app === 'opencode' ? 'OpenCode' : 'Claude');
function stateText({ state, reason }) {
  if (state === 'working') return 'Pracuje';
  if (state === 'done') return 'Gotowe';
  if (state === 'waiting') return reason === 'permission prompt' ? 'Czeka na zgodę' : 'Czeka na odpowiedź';
  return 'Bezczynna';
}
function steps(list) {
  const box = el('div', 'steps');
  if (!list.length) {
    box.append(el('p', 'none', 'Ta sesja nie ma listy kroków'));
    return box;
  }
  const head = el('div', 'progress');
  const pixels = el('div', 'pixels');
  pixels.setAttribute('aria-hidden', 'true');
  pixels.append(...list.map((i) => el('i', i.status)));
  head.append(pixels, el('span', 'count', `${list.filter((i) => i.status === 'completed').length} z ${list.length}`));
  const ol = el('ol');
  for (const i of list) {
    const li = el('li', i.status);
    li.append(icon(ICONS[i.status]), el('span', '', i.text));
    ol.append(li);
  }
  box.append(head, ol);
  return box;
}
function iconButton(label, d, onclick) {
  const b = el('button', 'icon');
  b.title = label;
  b.setAttribute('aria-label', label);
  b.append(icon(d));
  b.onclick = onclick;
  return b;
}
function renderSessions() {
  const full = document.body.dataset.mode === 'full' && view === 'list';
  const quiet = document.body.dataset.mode === 'full' && (view === 'write' || view === 'recents' || !settings.peek);
  const shown = full ? sessions : quiet ? [] : important();
  const current = opened === null ? shown.find((s) => s.steps?.length)?.id : opened;
  const scroll = document.querySelector('.steps ol')?.scrollTop ?? 0;
  $('sessions').replaceChildren(...shown.map((s) => {
    const box = el('div', `session ${s.state}`);
    const row = el('div', 'row');
    const name = el('button', 'name');
    const expanded = full && s.id === current;
    name.append(el('span', 'title', s.title), el('span', 'state', s.app === 'opencode' ? `${stateText(s)}, OpenCode` : stateText(s)));
    if (full) name.setAttribute('aria-expanded', String(expanded));
    name.onclick = () => {
      if (!full) { api.openSession(s.id); return; }
      opened = expanded ? '' : s.id;
      renderSessions();
    };
    row.append(name);
    if (s.state === 'done') row.append(iconButton('Ukryj', ICONS.hide, () => api.dismiss(s.id)));
    row.append(iconButton(`Otwórz w ${appName(s)}`, ICONS.open, () => api.openSession(s.id)));
    box.append(row);
    if (expanded) box.append(steps(s.steps ?? []));
    return box;
  }));
  if (full && !shown.length) $('sessions').append(el('p', 'none', 'Żadna sesja teraz nie działa'));
  const ol = document.querySelector('.steps ol');
  if (ol) ol.scrollTop = scroll;
}
api.onSessions((next) => { sessions = next; render(); });
api.onPlace(({ shift, below }) => {
  $('bar').style.setProperty('--shift', `${shift}px`);
  document.body.toggleAttribute('data-below', below);
});
api.onMode((mode) => {
  const before = document.body.dataset.mode;
  document.body.dataset.mode = mode;
  if (mode === 'hidden') {
    opened = null;
    if (!$('text').value.trim() && !shots.length && !busy) view = null;
    pick.open?.close();
    return;
  }
  document.body.toggleAttribute('data-fresh', before === 'hidden');
  render();
});
$('write').onclick = () => {
  show(view === 'write' ? null : 'write');
  if (view) loadProjects();
  if (view) $('text').focus();
};
$('list').onclick = () => show(view === 'list' ? null : 'list');

// Ostatnie sesje z aplikacji Claude. Czyta je tylko wtedy, gdy ta lista jest otwarta.
const KINDS = { code: 'Code', chat: 'Czat' };
const RECENT_MS = 3000;
let lastRecent = '';
function ago(at, now = Date.now()) {
  const minutes = Math.floor((now - at) / 60000);
  if (minutes < 1) return 'teraz';
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} godz.`;
  const days = Math.floor(minutes / 1440);
  return days === 1 ? '1 dzień' : days < 30 ? `${days} dni` : new Date(at).toLocaleDateString('pl', { day: 'numeric', month: 'short' });
}
function recentRow(item) {
  const row = el('div', `row ${item.state ?? ''}`);
  const name = el('button', 'name');
  name.title = item.title;
  const meta = item.kind === 'project' ? (searching() ? `Projekt, ${ago(item.at)}` : ago(item.at)) : `${KINDS[item.kind]}, ${item.state ? stateText(item).toLowerCase() : ago(item.at)}`;
  name.append(el('span', 'title', item.title), el('span', 'state', meta));
  name.onclick = () => { api.openRecent(item.kind, item.id); $('find').value = ''; show(null); };
  row.append(name);
  return row;
}
const searching = () => Boolean($('find').value.trim());
let everything = [];
function showRecents(rows) {
  const next = rows.map((r) => r.outerHTML).join('');
  if (next === lastRecent) return;
  lastRecent = next;
  $('recent-list').replaceChildren(...rows);
  report();
}
function showFound() {
  const found = finder.find(everything, $('find').value);
  const rows = found.map(recentRow);
  if (!found.length) rows.push(el('p', 'none', settings.chats ? 'Nie ma tego wśród ostatnich czatów i sesji' : 'Czaty i projekty są wyłączone w ustawieniach'));
  // Aplikacja trzyma na dysku tylko ostatnie czaty, więc starsze da się znaleźć dopiero w niej.
  const more = recentRow({ kind: 'all', id: '', title: 'Pokaż wszystkie czaty', at: 0 });
  more.classList.add('more');
  more.querySelector('.state').textContent = 'W aplikacji';
  rows.push(more);
  showRecents(rows);
}
async function loadRecents() {
  if (view !== 'recents' || document.body.dataset.mode !== 'full') return;
  if (searching()) { everything = await api.everything(); if (searching()) showFound(); return; }
  const { sessions: found, projects } = await api.recents();
  if (searching()) return;
  const rows = found.length ? found.map(recentRow) : [el('p', 'none', 'Nie widzę sesji aplikacji Claude')];
  if (projects.length) rows.push(el('h2', '', 'Projekty'), ...projects.map(recentRow));
  showRecents(rows);
}
$('find').oninput = () => (searching() && everything.length ? showFound() : loadRecents());
$('find').onfocus = async () => { everything = await api.everything(); };
$('recent').onkeydown = (e) => {
  const names = [...document.querySelectorAll('#recent-list .name')];
  const at = names.indexOf(document.activeElement);
  if (e.key === 'Enter' && e.target === $('find')) { if (searching()) names[0]?.click(); }
  else if (e.key === 'ArrowDown') (names[at + 1] ?? names.at(-1))?.focus();
  else if (e.key === 'ArrowUp') (at > 0 ? names[at - 1] : $('find')).focus();
  else return;
  e.preventDefault();
};
setInterval(loadRecents, RECENT_MS);
$('recents').onclick = async () => {
  if (view === 'recents') { show(null); return; }
  $('find').value = '';
  show('recents');
  await loadRecents();
};

// Szyba nie znika, dopóki ktoś z niej korzysta.
let busy = false;
let keepUntil = 0;
let lastPin = false;
function pin() {
  const typing = pick.open || (document.hasFocus() && document.activeElement?.closest('#text, #find, pick-list'));
  const on = Boolean(typing) || busy || picking || shots.length > 0 || Boolean($('text').value.trim()) || Date.now() < keepUntil;
  if (on === lastPin) return;
  lastPin = on;
  api.pin(on);
}
setInterval(pin, 150);
// Mierzy od razu, bo ukryte okno nie dostaje klatek, a program pokazuje je dopiero po pomiarze.
function report() {
  if (document.body.dataset.mode !== 'hidden') {
    const { width, height } = $('pane').getBoundingClientRect();
    api.size(Math.ceil(width), Math.ceil(height));
  }
}
new ResizeObserver(report).observe($('pane'));

// Rozmowa
const NOTES = { empty: 'Najpierw coś napisz', long: 'Za długie, skróć tekst', one: 'Tylko jedno zdjęcie', photo: 'Zdjęcia tylko w aplikacji', offline: 'OpenCode nie działa', folder: 'Otwórz folder w OpenCode', copied: 'Zdjęcie wklej: Ctrl+V', paste: 'Wklej w projekcie: Ctrl+V', either: 'Tu albo tekst, albo zdjęcie', gone: 'Nie widzę tego projektu' };
const ERRORS = {
  login: 'Zwierzak nie jest jeszcze zalogowany do Claude. Zaloguj się raz w przeglądarce i zapytaj ponownie',
  missing: 'Nie widzę programu Claude Code na tym komputerze. Otwórz aplikację Claude i spróbuj ponownie',
  failed: 'Claude nie odpowiedział. Spróbuj ponownie albo wybierz inny model',
};
const note = (text = '') => { $('note').textContent = text; };
function phase(name) {
  busy = name !== 'idle';
  if (!busy) keepUntil = Date.now() + 6000;
  $('stop').hidden = !['thinking', 'speaking'].includes(name);
  $('mic').setAttribute('aria-pressed', String(name === 'listening'));
  api.voice(name);
}
function speak(text) {
  if (!text || !options.voice(settings.voice)) { phase('idle'); return; }
  phase('speaking');
  speaker.say(text, settings.voice, () => phase('idle'));
}
function hush() {
  speaker.stop();
  api.chatStop();
}
// Pisana odpowiedź rysuje się najwyżej kilkanaście razy na sekundę.
const tick = (done) => icon(done ? ICONS.completed : ICONS.empty);
const isCommand = (text) => text.trim().startsWith('/');
let drawing;
function draw(text, final = false) {
  clearTimeout(drawing);
  drawing = null;
  const usage = /^\/usage\b/.test(last.text.trim());
  $('answer').className = '';
  $('answer').replaceChildren(...rich.render(usage ? rich.usage(text) : rich.parse(text), tick));
  $('answer').scrollTop = final && usage ? 0 : $('answer').scrollHeight;
}
let streaming = '';
let last = { text: '', shots: [] };
async function submit(text) {
  note();
  if (!text.trim() && !shots.length) { note(NOTES.empty); return; }
  const images = await Promise.all(shots.map((s) => s.blob.arrayBuffer()));
  if (settings.who === 'app' || settings.project) {
    const error = await api.ask(settings.target, text, images);
    if (error) note(NOTES[error]);
    if (error && !['copied', 'paste'].includes(error)) return;
    $('text').value = '';
    setShots([]);
    keepUntil = Date.now() + 6000;
    return;
  }
  hush();
  streaming = '';
  $('talk').hidden = false;
  $('login').hidden = true;
  last = { text, shots };
  $('asked').textContent = text || 'Zdjęcie';
  $('answer').textContent = 'Myśli';
  $('answer').className = 'wait';
  $('text').value = '';
  setShots([]);
  phase('thinking');
  api.chat(text.trim(), settings.model, images, settings.effort);
}
api.onChat(({ type, text, code }) => {
  if (type === 'delta') {
    streaming += text;
    drawing ??= setTimeout(() => draw(streaming), 60);
    return;
  }
  if (type === 'done') {
    draw(text, true);
    if (isCommand(last.text)) phase('idle');
    else speak(text);
    return;
  }
  clearTimeout(drawing);
  drawing = null;
  $('answer').className = 'wait';
  $('answer').textContent = ERRORS[code] ?? ERRORS.failed;
  $('login').hidden = code !== 'login';
  $('text').value = last.text;
  setShots(last.shots);
  phase('idle');
});
$('ask').onsubmit = (e) => { e.preventDefault(); submit($('text').value); };
$('text').oninput = () => note();
$('text').onkeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('ask').requestSubmit(); }
};
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  recording?.cancel();
  document.activeElement?.blur();
  $('text').value = '';
  $('find').value = '';
  setShots([]);
  show(null);
  keepUntil = 0;
});
$('stop').onclick = () => { hush(); if (drawing) draw(streaming); if (!streaming) $('answer').textContent = 'Przerwano'; phase('idle'); };
$('again').onclick = () => { hush(); api.chatReset(); $('talk').hidden = true; phase('idle'); $('text').focus(); };
$('login').onclick = () => api.login();
api.onWrite(() => { show('write'); loadProjects(); $('text').focus(); });

// Zdjęcia: z pliku, ze schowka albo przeciągnięte na szybę. Zmniejszane tutaj, bo większych Claude i tak nie widzi.
const MAX_SHOTS = 5;
const MAX_SIDE = 1568;
let shots = [];
let picking = false;
async function shrink(file) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
}
function setShots(next) {
  shots = next;
  for (const img of document.querySelectorAll('.shot img')) URL.revokeObjectURL(img.src);
  $('shots').replaceChildren(...shots.map((s, i) => {
    const box = el('div', 'shot');
    const img = el('img');
    img.src = URL.createObjectURL(s.blob);
    img.alt = s.name;
    const remove = el('button');
    remove.type = 'button';
    remove.title = 'Usuń zdjęcie';
    remove.setAttribute('aria-label', `Usuń zdjęcie ${i + 1}`);
    remove.append(icon(ICONS.hide));
    remove.onclick = () => setShots(shots.filter((x) => x !== s));
    box.append(img, remove);
    return box;
  }));
}
async function addShots(files) {
  const images = [...files].filter((f) => f.type.startsWith('image/'));
  if (!images.length) { if (files.length) note('To nie jest zdjęcie'); return; }
  show('write');
  note();
  for (const file of images) {
    if (shots.length >= MAX_SHOTS) { note(`Najwyżej ${MAX_SHOTS} zdjęć`); break; }
    try {
      setShots([...shots, { name: file.name, blob: await shrink(file) }]);
    } catch {
      note('Tego zdjęcia nie da się otworzyć');
    }
  }
}
$('photo').onclick = () => { picking = true; $('files').click(); };
$('files').onchange = async () => {
  await addShots($('files').files);
  $('files').value = '';
  picking = false;
};
$('files').addEventListener('cancel', () => { picking = false; keepUntil = Date.now() + 2000; });
document.addEventListener('paste', (e) => {
  if (!e.clipboardData.files.length) return;
  e.preventDefault();
  addShots(e.clipboardData.files);
});
document.addEventListener('dragover', (e) => { e.preventDefault(); document.body.toggleAttribute('data-drop', true); });
document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.removeAttribute('data-drop'); });
document.addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.removeAttribute('data-drop');
  addShots(e.dataTransfer.files);
});

// Mikrofon: nagrywa do chwili ciszy, a tekst powstaje na tym komputerze.
let recording = null;
const SPEECH = { missing: 'Mowę dodasz instalatorem', runtime: 'Brakuje Visual C++' };
async function listen() {
  hush();
  note();
  const speech = await api.speech();
  if (speech !== 'ready') { note(SPEECH[speech]); phase('idle'); return; }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: settings.device ? { exact: settings.device } : undefined, channelCount: 1, noiseSuppression: true, echoCancellation: true } });
  } catch {
    note('Brak dostępu do mikrofonu');
    phase('idle');
    return;
  }
  const context = new AudioContext();
  const meter = context.createAnalyser();
  meter.fftSize = 2048;
  context.createMediaStreamSource(stream).connect(meter);
  const recorder = new MediaRecorder(stream);
  const parts = [];
  const silence = sound.createSilence();
  const wave = new Float32Array(meter.fftSize);
  let dropped = false;
  const finish = () => { if (recorder.state !== 'inactive') recorder.stop(); };
  recorder.ondataavailable = (e) => parts.push(e.data);
  recorder.onstop = async () => {
    clearInterval(timer);
    stream.getTracks().forEach((t) => t.stop());
    context.close();
    recording = null;
    if (dropped || !silence.heard()) {
      if (!dropped) note('Nic nie słyszę');
      phase('idle');
      return;
    }
    phase('writing');
    note('Zapisuje');
    try {
      const decoder = new OfflineAudioContext(1, 1, 16000);
      const audio = await decoder.decodeAudioData(await new Blob(parts, { type: recorder.mimeType }).arrayBuffer());
      const text = await api.transcribe(sound.encodeWav(audio.getChannelData(0), 16000));
      note(text ? '' : 'Nie rozumiem, powtórz');
      if (!text) { phase('idle'); return; }
      const all = [$('text').value.trim(), text].filter(Boolean).join(' ');
      $('text').value = all;
      if (settings.who === 'pet' && !settings.project) submit(all);
      else { phase('idle'); $('text').focus(); }
    } catch {
      note('Nie udało się zapisać mowy');
      phase('idle');
    }
  };
  const timer = setInterval(() => {
    meter.getFloatTimeDomainData(wave);
    const level = Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
    if (silence.push(level, performance.now()) !== 'listening') finish();
  }, 50);
  recording = { finish, cancel: () => { dropped = true; finish(); } };
  recorder.start();
  phase('listening');
  note('Słucham');
}
let starting = false;
$('mic').onclick = async () => {
  if (recording) { recording.finish(); return; }
  if (starting) return;
  starting = true;
  show('write');
  await listen();
  starting = false;
};

(async () => {
  const { models, efforts } = await api.models();
  const entries = (o) => Object.entries(o).map(([id, name]) => ({ id, name }));
  $('model').setOptions(entries(models));
  $('effort').setOptions(entries(efforts));
  api.onSettings((next) => { showSettings(next); fillDevices(); render(); });
  showSettings(await api.settings());
  fillDevices();
  api.glassReady();
})();

// Ikona pojawia się tylko wtedy, gdy jest nowa wersja, i otwiera ustawienia z przyciskiem aktualizacji.
function showUpdate(state) {
  options.downloaded = state.voices.phase === 'ready';
  if (settings) options.fillVoices($('voice'), settings.voice);
  const { phase, version } = state.update;
  $('update').hidden = !version || phase === 'working';
  $('update').title = `Nowa wersja ${version}`;
  $('update').setAttribute('aria-label', $('update').title);
  report();
}
$('update').onclick = () => api.openSettings();
api.onState(showUpdate);
api.state().then(showUpdate);
