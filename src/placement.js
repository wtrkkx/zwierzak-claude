const { PET } = require('../ui/throw');

// "Anchor" to lewy górny róg postaci na ekranie. Zwierzak stoi zawsze w tym samym
// miejscu okna, a szyba jest osobnym oknem obok niego.
const WIN = { width: 246, height: 188 };
const PET_AT = { x: 60, y: 64 };
const GLASS_W = 320;
const GAP = 12;
const ROOMY = 360;
const EDGE = 24;

const clamp = (v, min, max) => Math.round(Math.max(min, Math.min(v, max)));

function defaultAnchor(area) {
  return {
    x: area.x + area.width - PET.width - EDGE,
    y: area.y + area.height - PET.height,
  };
}

function clampAnchor(anchor, area) {
  if (!Number.isFinite(anchor?.x) || !Number.isFinite(anchor?.y)) return defaultAnchor(area);
  return {
    x: clamp(anchor.x, area.x, area.x + area.width - PET.width),
    y: clamp(anchor.y, area.y, area.y + area.height - PET.height),
  };
}

function windowAt(anchor) {
  return { x: Math.round(anchor.x) - PET_AT.x, y: Math.round(anchor.y) - PET_AT.y, ...WIN };
}

// Najchętniej nad zwierzakiem, potem pod nim, a gdy brakuje miejsca, z boku.
// Stronę wybiera tak, jakby szyba była duża, żeby menu nie przeskakiwało po rozwinięciu.
function glassAt(anchor, area, wanted, width = GLASS_W) {
  const height = Math.round(Math.min(wanted, area.height - 2 * GAP));
  const size = { width, height };
  const room = Math.max(height, ROOMY);
  const x = clamp(anchor.x + PET.width / 2 - width / 2, area.x + GAP, area.x + area.width - width - GAP);
  const above = Math.round(anchor.y - GAP - height);
  const roomBelow = area.y + area.height - anchor.y - PET.height - GAP;
  const up = anchor.y - GAP - area.y >= room || roomBelow < room;
  if (up && above >= area.y) return { x, y: above, ...size };
  const below = Math.round(anchor.y + PET.height + GAP);
  if (height <= roomBelow) return { x, y: below, ...size };
  const left = Math.round(anchor.x - GAP - width);
  const y = clamp(anchor.y + PET.height / 2 - height / 2, area.y + GAP, area.y + area.height - height - GAP);
  return { x: left >= area.x ? left : Math.round(anchor.x + PET.width + GAP), y, ...size };
}

module.exports = { WIN, PET, PET_AT, GLASS_W, defaultAnchor, clampAnchor, windowAt, glassAt };
