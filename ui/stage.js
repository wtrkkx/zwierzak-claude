const api = window.zwierzak;
const $ = (id) => document.getElementById(id);
const PET = throwing.PET;
const MIDDLE = { x: PET.width / 2, y: PET.height / 2 };
const FEET = { x: PET.width / 2, y: 84 };
const CRAB_SPEED = 0.75;
const TRAIL_MS = 1500;
const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
const lerp = (a, b, p) => a + (b - a) * p;

const actor = $('actor');
const fx = $('fx');
const ctx = fx.getContext('2d');

// Stawia maskotkę tak, żeby jej punkt "pin" był w miejscu "at".
function put(pin, at, angle = 0, scale = 1) {
  actor.style.transformOrigin = `${pin.x}px ${pin.y}px`;
  actor.style.transform = `translate(${at.x - pin.x}px, ${at.y - pin.y}px) rotate(${angle}deg) scale(${scale})`;
}

// Woła step(ms, ms od poprzedniej klatki) w rytmie ekranu, dopóki nie zwróci false.
function animate(step) {
  return new Promise((done) => {
    let start;
    let last;
    const frame = (now) => {
      start ??= now;
      const more = step(now - start, Math.min(now - (last ?? now), 40));
      last = now;
      if (more) requestAnimationFrame(frame);
      else done();
    };
    requestAnimationFrame(frame);
  });
}

async function slide({ v, from, area }) {
  let s = { ...from, vx: v.x, vy: v.y };
  await animate((_t, dt) => {
    const next = throwing.slideStep(s, dt, area);
    if (!next) return false;
    s = next;
    put({ x: 0, y: 0 }, s);
    return true;
  });
  return { x: s.x, y: s.y };
}

async function fly({ v, from, area }) {
  const hit = throwing.impact(from, v, area);
  const spin = Math.sign(v.x) || 1;
  await animate((t) => {
    const p = hit.ms ? Math.min(1, t / hit.ms) : 1;
    put(MIDDLE, { x: lerp(from.x, hit.x, p) + MIDDLE.x, y: lerp(from.y, hit.y, p) + MIDDLE.y }, spin * t * 0.85);
    return p < 1;
  });
  return {
    side: hit.side,
    x: hit.side === 'left' ? 0 : hit.side === 'right' ? area.width : hit.x + MIDDLE.x,
    y: hit.side === 'top' ? 0 : hit.side === 'bottom' ? area.height : hit.y + MIDDLE.y,
  };
}

async function splash(contact) {
  const shape = goo.createGoo(contact);
  await animate((t) => {
    ctx.clearRect(0, 0, fx.width, fx.height);
    goo.draw(ctx, goo.blobsAt(shape, t), document.body.dataset.look);
    return t < goo.SPLAT_MS + goo.MERGE_MS;
  });
}

// Krople mazi, które krab zostawia na krawędzi. Wysychają po chwili.
function drawTrail(trail, now) {
  ctx.clearRect(0, 0, fx.width, fx.height);
  while (trail.length && now - trail[0].t > TRAIL_MS) trail.shift();
  for (const d of trail) {
    ctx.globalAlpha = 1 - (now - d.t) / TRAIL_MS;
    ctx.fillStyle = goo.TRAIL[document.body.dataset.look][Number(d.dark)];
    ctx.fillRect(d.x, d.y, d.size, d.size);
  }
  ctx.globalAlpha = 1;
}

async function crawl(contact, foot, area) {
  const path = edges.edgePath(contact, foot, area.width, area.height);
  const ms = clamp(path.length / CRAB_SPEED, 1600, 7000);
  const trail = [];
  let nextDrop = 0;
  document.body.classList.add('crab');
  document.body.style.setProperty('--look-x', -path.dir * 1.6);
  actor.hidden = false;
  let here;
  await animate((t) => {
    const p = Math.min(1, t / ms);
    here = path.at(path.length * p);
    const scale = edges.crabScale(p);
    put(FEET, here, here.angle, scale);
    if (path.length * p >= nextDrop) {
      nextDrop += 14 + Math.random() * 26;
      const size = 1 + Math.round(Math.random() * scale * 1.6);
      trail.push({
        t,
        size,
        dark: Math.random() < 0.4,
        x: clamp(Math.round(here.x / goo.CELL), 0, Math.floor(area.width / goo.CELL) - size),
        y: clamp(Math.round(here.y / goo.CELL), 0, Math.floor(area.height / goo.CELL) - size),
      });
    }
    drawTrail(trail, t);
    return p < 1;
  });

  // Z krawędzi zeskakuje na stare miejsce i staje prosto.
  const upright = Math.round(here.angle / 360) * 360;
  const gap = Math.hypot(foot.x - here.x, foot.y - here.y);
  const hop = clamp(gap * 2.2, 380, 900);
  await animate((t) => {
    const p = Math.min(1, t / hop);
    const arc = 4 * p * (1 - p) * (40 + gap * 0.25);
    put(FEET, { x: lerp(here.x, foot.x, p), y: lerp(here.y, foot.y, p) - arc }, lerp(here.angle, upright, p));
    if (p > 0.6) document.body.classList.remove('crab');
    drawTrail(trail, ms + t);
    return p < 1;
  });
}

api.onPlay(async ({ look, kind, v, from, home, width, height }) => {
  const area = { x: 0, y: 0, width, height };
  fx.width = Math.ceil(width / goo.CELL);
  fx.height = Math.ceil(height / goo.CELL);
  fx.style.width = `${fx.width * goo.CELL}px`;
  fx.style.height = `${fx.height * goo.CELL}px`;
  document.body.classList.remove('crab');
  document.body.dataset.face = 'wide';
  wear(look);
  put({ x: 0, y: 0 }, from);
  actor.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => api.stageStarted()));

  const scene = { v, from, area };
  let at = home;
  if (kind === 'slide') {
    at = await slide(scene);
  } else {
    const contact = await fly(scene);
    actor.hidden = true;
    await splash(contact);
    document.body.dataset.face = 'open';
    await crawl(contact, { x: home.x + FEET.x, y: home.y + FEET.y }, area);
    put({ x: 0, y: 0 }, home);
    ctx.clearRect(0, 0, fx.width, fx.height);
  }
  api.stageDone(at);
});
