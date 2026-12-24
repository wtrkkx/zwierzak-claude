// Maź w kolorze zwierzaka: rozbryzg na krawędzi, który zbiera się w mały punkt.
(function (root) {
  const SPLAT_MS = 850;
  const MERGE_MS = 550;
  const CELL = 5;
  const NORMAL = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] };
  // Kolory w kolejności bajtów ABGR, tak jak czyta je Uint32Array.
  const COLORS = {
    claude: { edge: 0xff223f8f, main: 0xff5777d9, light: 0xff7b99f0, shine: 0xffc7d9ff },
    opencode: { edge: 0xff101013, main: 0xffeeebeb, light: 0xffffffff, shine: 0xff58585a },
  };
  const TRAIL = { claude: ['#e58a68', '#b9573a'], opencode: ['#ffffff', '#5a5858'] };

  const lerp = (a, b, p) => a + (b - a) * p;
  const out = (p) => 1 - (1 - p) ** 3;
  const inOut = (p) => (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2);

  function createGoo(contact, rand = Math.random) {
    const [nx, ny] = NORMAL[contact.side];
    const blob = (along, off, r, drip) => ({
      x: contact.x - nx * off - ny * along,
      y: contact.y - ny * off + nx * along,
      r,
      drip: contact.side === 'bottom' ? 0 : drip,
    });
    const blobs = [];
    const N = 15;
    for (let i = 0; i < N; i++) {
      const u = (i / (N - 1)) * 2 - 1;
      blobs.push(blob(u * 115 + (rand() - 0.5) * 16, rand() * 14, 23 * (1 - 0.6 * Math.abs(u)) + rand() * 4, rand() * 34));
    }
    for (let i = 0; i < 7; i++) blobs.push(blob((rand() - 0.5) * 210, 35 + rand() * 70, 6 + rand() * 5, 10 + rand() * 26));
    return { contact, blobs };
  }

  function blobsAt({ contact, blobs }, t) {
    const p = Math.min(1, t / SPLAT_MS);
    const fly = out(Math.min(1, p / 0.2));
    const pull = inOut(Math.max(0, Math.min(1, (t - SPLAT_MS) / MERGE_MS)));
    return blobs.map((b) => ({
      x: lerp(lerp(contact.x, b.x, fly), contact.x, pull),
      y: lerp(lerp(contact.y, b.y, fly) + b.drip * p * p, contact.y, pull),
      r: b.r * lerp(1.3, 1, fly) * lerp(1, 0.22, pull),
    }));
  }

  // Liczy tylko prostokąt wokół mazi, więc koszt nie zależy od wielkości ekranu.
  function draw(ctx, blobs, look = 'claude') {
    const COLOR = COLORS[look] ?? COLORS.claude;
    const b = blobs.map((o) => ({ x: o.x / CELL, y: o.y / CELL, r: o.r / CELL }));
    const x0 = Math.max(0, Math.floor(Math.min(...b.map((o) => o.x - o.r * 2)) - 2));
    const y0 = Math.max(0, Math.floor(Math.min(...b.map((o) => o.y - o.r * 2)) - 2));
    const x1 = Math.min(ctx.canvas.width, Math.ceil(Math.max(...b.map((o) => o.x + o.r * 2)) + 2));
    const y1 = Math.min(ctx.canvas.height, Math.ceil(Math.max(...b.map((o) => o.y + o.r * 2)) + 2));
    if (x1 <= x0 || y1 <= y0) return;
    const image = ctx.createImageData(x1 - x0, y1 - y0);
    const px = new Uint32Array(image.data.buffer);
    for (let y = y0, i = 0; y < y1; y++) {
      for (let x = x0; x < x1; x++, i++) {
        let f = 0;
        let shine = false;
        for (const o of b) {
          const dx = x + 0.5 - o.x;
          const dy = y + 0.5 - o.y;
          f += (o.r * o.r) / (dx * dx + dy * dy + 0.01);
          if (o.r > 2 && (dx + o.r * 0.35) ** 2 + (dy + o.r * 0.4) ** 2 < 0.6) shine = true;
        }
        if (f >= 1.6) px[i] = shine ? COLOR.shine : f < 2.3 ? COLOR.edge : f < 5 ? COLOR.main : COLOR.light;
      }
    }
    ctx.putImageData(image, x0, y0);
  }

  const api = { SPLAT_MS, MERGE_MS, CELL, TRAIL, createGoo, blobsAt, draw };
  if (typeof module === 'object') module.exports = api;
  else root.goo = api;
})(this);
