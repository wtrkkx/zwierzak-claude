(function (root) {
  const PET = { width: 126, height: 98 };
  // Prędkości w pikselach na milisekundę.
  const SLIDE = 0.6;
  const SPLAT = 2.4;
  const MAX = 4.5;
  const SAMPLE_MS = 80;

  function velocity(samples, now) {
    const recent = samples.filter((s) => now - s.t <= SAMPLE_MS);
    const dt = recent.length > 1 ? recent.at(-1).t - recent[0].t : 0;
    if (dt <= 0) return { x: 0, y: 0 };
    return { x: (recent.at(-1).x - recent[0].x) / dt, y: (recent.at(-1).y - recent[0].y) / dt };
  }

  function classify(v) {
    const speed = Math.hypot(v.x, v.y);
    if (speed >= SPLAT) return 'splat';
    return speed >= SLIDE ? 'slide' : 'drop';
  }

  const limits = (area) => ({
    left: area.x,
    right: area.x + area.width - PET.width,
    top: area.y,
    bottom: area.y + area.height - PET.height,
  });
  const clamp = (v, min, max) => Math.max(min, Math.min(v, max));

  function impact(anchor, v, area) {
    const e = limits(area);
    const k = Math.min(1, MAX / Math.hypot(v.x, v.y));
    const [vx, vy] = [v.x * k, v.y * k];
    const x = clamp(anchor.x, e.left, e.right);
    const y = clamp(anchor.y, e.top, e.bottom);
    const tx = vx ? ((vx > 0 ? e.right : e.left) - x) / vx : Infinity;
    const ty = vy ? ((vy > 0 ? e.bottom : e.top) - y) / vy : Infinity;
    const ms = Math.min(tx, ty);
    const side = tx <= ty ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'bottom' : 'top';
    return {
      side,
      ms,
      x: clamp(x + vx * ms, e.left, e.right),
      y: clamp(y + vy * ms, e.top, e.bottom),
    };
  }

  function slideStep(s, dt, area) {
    const e = limits(area);
    const slow = Math.exp(-dt / 260);
    let { x, y, vx, vy } = { x: s.x + s.vx * dt, y: s.y + s.vy * dt, vx: s.vx * slow, vy: s.vy * slow };
    if (x < e.left || x > e.right) { x = clamp(x, e.left, e.right); vx *= -0.6; }
    if (y < e.top || y > e.bottom) { y = clamp(y, e.top, e.bottom); vy *= -0.6; }
    return Math.hypot(vx, vy) < 0.05 ? null : { x, y, vx, vy };
  }

  const api = { PET, velocity, classify, impact, slideStep };
  if (typeof module === 'object') module.exports = api;
  else root.throwing = api;
})(this);
