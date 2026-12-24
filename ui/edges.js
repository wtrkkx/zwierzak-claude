// Trasa kraba po obwodzie ekranu, zgodnie z zegarem od lewego górnego rogu.
(function (root) {
  const SIDES = ['top', 'right', 'bottom', 'left'];
  const ROUND = 36;
  const START_SCALE = 0.22;
  const lerp = (a, b, p) => a + (b - a) * p;

  function edgePath(contact, foot, W, H) {
    const total = 2 * (W + H);
    const starts = [0, W, W + H, 2 * W + H];
    const toS = { top: (p) => p.x, right: (p) => W + p.y, bottom: (p) => W + H + W - p.x, left: (p) => 2 * W + H + H - p.y };
    const wrap = (s) => ((s % total) + total) % total;
    const sideOf = (s) => starts.findLastIndex((from) => wrap(s) >= from);

    function flat(s) {
      const k = sideOf(s);
      const d = wrap(s) - starts[k];
      const p = [{ x: d, y: 0 }, { x: W, y: d }, { x: W - d, y: H }, { x: 0, y: H - d }][k];
      return { ...p, angle: 180 + 90 * k + 360 * Math.floor(s / total) };
    }

    const gaps = { top: foot.y, right: W - foot.x, bottom: H - foot.y, left: foot.x };
    const goal = SIDES.reduce((a, b) => (gaps[b] < gaps[a] ? b : a));
    const s0 = toS[contact.side](contact);
    let delta = wrap(toS[goal](foot) - s0);
    if (delta > total / 2) delta -= total;
    const dir = Math.sign(delta) || 1;

    function at(d) {
      const s = s0 + dir * d;
      const lap = Math.floor(s / total) * total;
      const corner = [...starts, total].map((c) => c + lap).find((c) => Math.abs(s - c) < ROUND);
      if (corner === undefined) return flat(s);
      const u = (s - corner + ROUND) / (2 * ROUND);
      const a = flat(corner - ROUND);
      const b = flat(corner + ROUND);
      const c = flat(corner);
      const curve = (k) => (1 - u) ** 2 * a[k] + 2 * u * (1 - u) * c[k] + u * u * b[k];
      return { x: curve('x'), y: curve('y'), angle: lerp(a.angle, b.angle, u) };
    }

    return { at, dir, length: Math.abs(delta) };
  }

  const crabScale = (p) => (p >= 1 ? 1 : lerp(START_SCALE, 1, p));

  const api = { edgePath, crabScale };
  if (typeof module === 'object') module.exports = api;
  else root.edges = api;
})(this);
