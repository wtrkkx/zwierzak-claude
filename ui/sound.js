(function (root) {
  const QUIET_MS = 1500;
  const NO_SPEECH_MS = 7000;
  const MAX_MS = 60000;
  const START_MS = 150;

  function encodeWav(samples, rate) {
    const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
    const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
    text(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVEfmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true);
    view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    text(36, 'data'); view.setUint32(40, samples.length * 2, true);
    samples.forEach((s, i) => {
      const v = Math.max(-1, Math.min(1, s));
      view.setInt16(44 + i * 2, v < 0 ? v * 32768 : v * 32767, true);
    });
    return view.buffer;
  }

  // Próg rośnie razem z szumem tła, żeby wentylator nie udawał mowy.
  function createSilence() {
    let start = null;
    let noise = 0.004;
    let loudSince = null;
    let lastLoud = null;
    function push(level, t) {
      start ??= t;
      if (level > Math.max(0.012, noise * 3)) {
        loudSince ??= t;
        if (lastLoud !== null || t - loudSince >= START_MS) lastLoud = t;
      } else {
        loudSince = null;
        noise = noise * 0.95 + level * 0.05;
      }
      if (t - start >= MAX_MS) return lastLoud === null ? 'empty' : 'done';
      if (lastLoud === null) return t - start >= NO_SPEECH_MS ? 'empty' : 'listening';
      return t - lastLoud >= QUIET_MS ? 'done' : 'listening';
    }
    return { push, heard: () => lastLoud !== null };
  }

  const api = { encodeWav, createSilence, QUIET_MS, NO_SPEECH_MS, MAX_MS };
  if (typeof module === 'object') module.exports = api;
  else root.sound = api;
})(this);
