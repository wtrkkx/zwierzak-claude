(function (root) {
  const TIMES = { hit: 400, dizzy: 3000, love: 1800, land: 350 };
  const COMBO = { hits: 5, gap: 900 };
  const PET = { turns: 3, minPx: 12, window: 1500 };

  function createReactions() {
    let now = { kind: null, until: 0 };
    let combo = { count: 0, at: -Infinity };
    let stroke = null;

    const set = (kind, t) => { now = { kind, until: t + TIMES[kind] }; return kind; };
    const current = (t) => (t < now.until ? now.kind : null);

    function hit(t) {
      if (current(t) === 'dizzy') return 'dizzy';
      combo = { count: t - combo.at <= COMBO.gap ? combo.count + 1 : 1, at: t };
      if (combo.count < COMBO.hits) return set('hit', t);
      combo = { count: 0, at: -Infinity };
      return set('dizzy', t);
    }

    // Głaskanie: kilka zmian kierunku, każda po wyraźnym ruchu, w krótkim czasie.
    function move(x, t) {
      if (current(t)) { stroke = null; return false; }
      if (!stroke) { stroke = { from: x, last: x, dir: 0, turns: [] }; return false; }
      const dir = Math.sign(x - stroke.last);
      if (dir && dir !== stroke.dir) {
        if (stroke.dir && Math.abs(stroke.last - stroke.from) >= PET.minPx) stroke.turns.push(t);
        stroke.from = stroke.last;
        stroke.dir = dir;
      }
      stroke.last = x;
      stroke.turns = stroke.turns.filter((at) => t - at <= PET.window);
      if (stroke.turns.length < PET.turns) return false;
      stroke = null;
      set('love', t);
      return true;
    }

    return {
      hit,
      move,
      current,
      leave: () => { stroke = null; },
      grab: () => { now = { kind: 'held', until: Infinity }; },
      drop: (t) => set('land', t),
      daze: (t) => set('dizzy', t),
      dance: (t, ms) => { now = { kind: 'dance', until: t + ms }; },
    };
  }

  const api = { createReactions, TIMES };
  if (typeof module === 'object') module.exports = api;
  else root.reactions = api;
})(this);
