const api = window.zwierzak;
const $ = (id) => document.getElementById(id);
let settings;
let state;

function showSettings(next) {
  settings = next;
  for (const key of ['who', 'model', 'effort', 'target', 'look']) $(key).value = settings[key];
  for (const key of ['chats', 'peek', 'dances', 'splat', 'opencode', 'motion', 'autoUpdate']) $(key).checked = settings[key];
  for (const key of ['dances', 'splat']) $(key).disabled = !settings.motion;
  $('model-row').hidden = $('effort-row').hidden = $('account-row').hidden = settings.who !== 'pet';
  $('target-row').hidden = settings.who !== 'app';
  options.fillVoices($('voice'), settings.voice);
  options.fillDevices($('device'), settings.device);
}
function showState(next) {
  state = next;
  wear(state.look);
  document.body.toggleAttribute('data-off', !state.on);
  document.body.dataset.face = state.on ? 'open' : 'closed';
  $('status').textContent = state.on ? 'Działa' : 'Wyłączony';
  $('power').textContent = state.on ? 'Wyłącz zwierzaka' : 'Włącz zwierzaka';
  $('autostart').checked = state.autostart;
  $('autostart').disabled = !state.canAutostart;
  $('screen').setOptions(state.screens);
  $('screen').value = state.screen;
  showVoices(state.voices);
  const { phase, version } = state.update;
  $('version').textContent = {
    checking: 'Sprawdzam aktualizacje',
    latest: `Wersja ${state.version}, najnowsza`,
    ready: `Jest nowa wersja ${version}`,
    working: `Pobieram wersję ${version}`,
    failed: 'Aktualizacja się nie udała',
  }[phase] ?? `Wersja ${state.version}`;
  $('update').textContent = { ready: 'Zaktualizuj', failed: 'Spróbuj ponownie' }[phase] ?? 'Sprawdź aktualizacje';
  $('update').hidden = phase === 'checking' || phase === 'working';
}
function showVoices({ phase, progress }) {
  options.downloaded = phase === 'ready';
  if (settings) options.fillVoices($('voice'), settings.voice);
  $('voices').textContent = { loading: `Pobieram głosy, ${progress}%`, ready: 'Lepsze głosy są gotowe', failed: 'Nie udało się pobrać głosów' }[phase] ?? 'Lepsze głosy, 400 MB';
  $('voices-get').textContent = { loading: 'Przerwij', ready: 'Usuń', failed: 'Spróbuj ponownie' }[phase] ?? 'Pobierz';
  $('voices-get').onclick = () => api.voices({ loading: 'stop', ready: 'drop' }[phase] ?? 'get');
  $('license-row').hidden = phase === 'ready';
}
let reading = false;
function listen(on) {
  reading = on;
  $('try').textContent = on ? 'Zatrzymaj' : 'Posłuchaj';
}
$('try').onclick = () => {
  if (reading) { speaker.stop(); listen(false); return; }
  listen(true);
  speaker.say('Cześć, to ja, twój zwierzak. Tak brzmi mój głos, kiedy czytam odpowiedzi.', settings.voice, () => listen(false));
};
$('license').onclick = () => api.voices('license');
async function showAccount() {
  const known = await api.account();
  $('account').textContent = { yes: 'Zalogowany do Claude', no: 'Zwierzak nie jest zalogowany', missing: 'Brak programu Claude Code' }[known];
  $('login').hidden = known !== 'no';
}

for (const key of ['who', 'model', 'effort', 'target', 'look', 'voice', 'device']) $(key).onchange = (e) => api.set(key, e.target.value);
for (const key of ['chats', 'peek', 'dances', 'splat', 'opencode', 'motion', 'autoUpdate']) $(key).onchange = (e) => api.set(key, e.target.checked);
$('power').onclick = () => api.power(!state.on);
$('autostart').onchange = (e) => api.autostart(e.target.checked);
$('screen').onchange = (e) => api.moveTo(e.target.value);
$('update').onclick = () => api.update();
$('login').onclick = () => api.login();
speechSynthesis.onvoiceschanged = () => settings && options.fillVoices($('voice'), settings.voice);
window.addEventListener('focus', showAccount);

(async () => {
  const { models, efforts } = await api.models();
  const entries = (o) => Object.entries(o).map(([id, name]) => ({ id, name }));
  $('model').setOptions(entries(models));
  $('effort').setOptions(entries(efforts));
  api.onSettings(showSettings);
  api.onState(showState);
  showSettings(await api.settings());
  showState(await api.state());
  showAccount();
})();
