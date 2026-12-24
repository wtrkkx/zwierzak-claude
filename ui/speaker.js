// Czyta na głos: pobranym głosem albo głosem Windows, gdy tamtego nie ma lub zawiedzie.
const speaker = (() => {
  let turn = 0;
  let context;
  let playing = null;

  function windows(text, saved, onend) {
    const voice = options.voice(saved)?.voice;
    if (!voice) { onend(); return; }
    const said = new SpeechSynthesisUtterance(text);
    said.voice = voice;
    said.lang = voice.lang;
    said.onend = said.onerror = onend;
    speechSynthesis.speak(said);
  }
  function stop() {
    if (playing) for (const s of playing.sources) { s.onended = null; s.stop(); }
    if (playing) window.zwierzak.speakStop();
    playing = null;
    speechSynthesis.cancel();
  }
  function say(text, saved, onend = () => {}) {
    stop();
    const chosen = options.voice(saved);
    if (!chosen || !text) { onend(); return; }
    if (chosen.voice) { windows(text, saved, onend); return; }
    context ??= new AudioContext();
    context.resume();
    playing = { id: `${Date.now()}-${turn += 1}`, text, onend, sources: [], left: 0, at: 0, all: false };
    window.zwierzak.speak(playing.id, text, chosen.id);
  }
  function finish() {
    if (!playing || !playing.all || playing.left) return;
    const { onend } = playing;
    playing = null;
    onend();
  }
  window.zwierzak.onSound(({ id, type, samples, rate }) => {
    if (playing?.id !== id) return;
    if (type === 'sound') {
      const buffer = context.createBuffer(1, samples.length, rate);
      buffer.copyToChannel(samples, 0);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      const me = playing;
      source.onended = () => { me.left -= 1; if (playing === me) finish(); };
      me.at = Math.max(context.currentTime + 0.05, me.at);
      source.start(me.at);
      me.at += buffer.duration + 0.15;
      me.left += 1;
      me.sources.push(source);
      return;
    }
    if (type === 'error' && !playing.sources.length) {
      const { text, onend } = playing;
      playing = null;
      windows(text, 'windows', onend);
      return;
    }
    playing.all = true;
    finish();
  });
  return { say, stop };
})();
