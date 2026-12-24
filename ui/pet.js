const DRAG_PX = 4;
const $ = (id) => document.getElementById(id);
const api = window.zwierzak;
let view = { mood: 'sleep', items: [] };

function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

api.onView((next) => {
  const finished = next.mood === 'done' && view.mood !== 'done';
  view = next;
  document.body.dataset.mood = view.mood;
  document.body.toggleAttribute('data-still', view.still);
  change(view.look);
  renderFace();
  if (finished && next.dances) dance();
});

// Zwierzak przysiada, a z przysiadu wstaje już ten drugi.
let changing = false;
function change(look) {
  if (!look || changing || look === document.body.dataset.look) return;
  if (still()) { wear(look); return; }
  changing = true;
  const down = [{ transform: 'none' }, { transform: 'translateY(38px) scale(1.25, .1)' }];
  const old = $('pet').firstElementChild;
  old.animate(down, { duration: 160, easing: 'ease-in', fill: 'forwards' }).finished.then(() => {
    changing = false;
    wear(view.look);
    squash([down[1], { transform: 'translateY(-8px) scale(.92, 1.1)', offset: 0.6 }, { transform: 'none' }], 320);
  });
}

const FACES = { hit: 'ouch', dizzy: 'dizzy', love: 'happy', held: 'wide', land: 'open' };
const VOICE_FACES = { listening: 'wide', thinking: 'open', writing: 'open', speaking: 'happy' };
const MOOD_FACES = { sleep: 'closed', done: 'happy' };
const OUCH = ['Au!', 'Ej!', 'Ała!', 'Za co?!', 'No weź!'];
const HEART = 'M1 0h2v1h2V0h2v1h1v3H7v1H6v1H5v1H3V6H2V5H1V4H0V1h1z';
const still = () => document.body.hasAttribute('data-still');
const react = reactions.createReactions();
let awakeUntil = 0;
let blinking = false;
let calmDown;

function renderFace() {
  const now = performance.now();
  const kind = react.current(now);
  const { dataset } = document.body;
  if (kind) dataset.react = kind;
  else delete dataset.react;
  if (kind === 'dance') return;
  const resting = view.mood === 'sleep' && now < awakeUntil ? 'open' : MOOD_FACES[view.mood] ?? 'open';
  const face = FACES[kind] ?? VOICE_FACES[dataset.voice] ?? resting;
  dataset.face = face === 'open' && blinking ? 'closed' : face;
}

function reacted(kind) {
  awakeUntil = performance.now() + reactions.TIMES[kind] + 4000;
  renderFace();
  clearTimeout(calmDown);
  calmDown = setTimeout(renderFace, reactions.TIMES[kind] + 10);
  setTimeout(renderFace, reactions.TIMES[kind] + 4010);
}

function pop(node, dx) {
  node.classList.add('pop');
  node.style.setProperty('--dx', `${dx}px`);
  $('dock').append(node);
  setTimeout(() => node.remove(), 900);
}

function heart() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 8 7');
  svg.classList.add('heart');
  const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  shape.setAttribute('d', HEART);
  svg.append(shape);
  return svg;
}

function squash(frames, duration) {
  if (!still()) $('pet').firstElementChild.animate(frames, { duration, easing: 'ease-out' });
}

// Odskakuje w stronę przeciwną do tej, z której dostał.
function hit(fromLeft) {
  const kind = react.hit(performance.now());
  reacted(kind);
  const away = fromLeft ? 1 : -1;
  squash([
    { transform: 'none' },
    { transform: `translateX(${away * 12}px) rotate(${away * 9}deg) scale(1.08, .82)` },
    { transform: 'none' },
  ], 280);
  document.querySelectorAll('.pop:not(.heart)').forEach((n) => n.remove());
  const text = kind === 'dizzy' ? '@_@' : OUCH[Math.floor(Math.random() * OUCH.length)];
  pop(el('span', '', text), away * 26);
}

function love() {
  reacted('love');
  [-30, 0, 30].forEach((dx, i) => setTimeout(() => pop(heart(), dx), i * 180));
}

let eyes = { x: 0, y: 0 };
function showLook() {
  if (react.current(performance.now()) === 'dance') return;
  document.body.style.setProperty('--look-x', eyes.x);
  document.body.style.setProperty('--look-y', eyes.y);
}
api.onLook((next) => { eyes = next; showLook(); });

setInterval(() => {
  blinking = true;
  renderFace();
  setTimeout(() => { blinking = false; renderFace(); }, 140);
}, 4200);

// Przezroczyste miejsca przepuszczają kliknięcia do okien pod spodem.
let pressed = null;
let interactive = false;
function setInteractive(on) {
  if (on === interactive) return;
  interactive = on;
  api.interactive(on);
}
document.addEventListener('mousemove', (e) => {
  if (!pressed && !e.buttons) setInteractive(Boolean(e.target.closest?.('.hit')));
});
document.addEventListener('mouseleave', () => { if (!pressed) setInteractive(false); });

const pet = $('pet');
pet.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  pressed = { x: e.screenX, y: e.screenY, dragging: false };
  pet.setPointerCapture(e.pointerId);
});
pet.addEventListener('pointermove', (e) => {
  if (!pressed) {
    if (react.move(e.offsetX, performance.now())) love();
    return;
  }
  if (pressed.dragging) { api.dragMove(); return; }
  if (Math.hypot(e.screenX - pressed.x, e.screenY - pressed.y) < DRAG_PX) return;
  pressed.dragging = true;
  react.grab();
  renderFace();
  api.dragStart();
});
function release(e) {
  if (!pressed) return;
  const { dragging } = pressed;
  pressed = null;
  if (dragging) {
    react.drop(performance.now());
    reacted('land');
    api.dragEnd();
    squash([{ transform: 'none' }, { transform: 'translateY(6px) scale(1.12, .8)' }, { transform: 'none' }], 300);
  } else if (e.type === 'pointerup') {
    hit(e.offsetX < pet.clientWidth / 2);
  }
}
pet.addEventListener('pointerup', release);
pet.addEventListener('pointercancel', release);
pet.addEventListener('pointerleave', () => react.leave());
pet.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.repeat) hit(true);
});
document.addEventListener('contextmenu', (e) => { e.preventDefault(); api.menu(); });

// Tańczy po skończonej pracy i na życzenie z menu.
let danceTimer;
function dance(name) {
  const names = Object.keys(dances.DANCES);
  const pick = dances.DANCES[name] ? name : names[Math.floor(Math.random() * names.length)];
  if (still() || react.current(performance.now()) || pressed) return;
  const start = performance.now();
  react.dance(start, dances.danceMs(pick));
  renderFace();
  const step = () => {
    const now = performance.now();
    const f = react.current(now) === 'dance' ? dances.danceAt(pick, now - start) : null;
    if (!f) {
      clearInterval(danceTimer);
      $('pet').firstElementChild.style.transform = '';
      delete document.body.dataset.arms;
      showLook();
      awakeUntil = now + 2000;
      renderFace();
      return;
    }
    $('pet').firstElementChild.style.transform = `translate(${f.x * 7}px, ${f.y * 7}px) rotate(${f.tilt}deg)`;
    document.body.dataset.arms = f.arms;
    document.body.dataset.face = f.look || f.arms === 'down' ? 'open' : 'happy';
    document.body.style.setProperty('--look-x', f.look);
  };
  clearInterval(danceTimer);
  danceTimer = setInterval(step, dances.FRAME_MS);
  step();
}
api.onDance(dance);

// Słucha, myśli albo mówi, zależnie od rozmowy na szybie.
api.onVoice((phase) => {
  if (phase === 'idle') delete document.body.dataset.voice;
  else document.body.dataset.voice = phase;
  renderFace();
});

// Zwierzak wrócił z rzutu, który odegrała warstwa na cały ekran.
api.onReturned((kind) => {
  interactive = false;
  if (kind !== 'splat') return;
  react.daze(performance.now());
  reacted('dizzy');
});
api.ready();
