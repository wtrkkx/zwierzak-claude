// Osobny proces z modelem głosu. Dostaje tekst, oddaje dźwięk po kawałku.
const os = require('node:os');
const ort = require('onnxruntime-node');
const { createSpeaker, pieces } = require('./tts');

try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}
const port = process.parentPort;
const ready = createSpeaker(ort, process.argv[2], Math.max(1, Math.min(4, Math.floor(os.cpus().length / 2))));
ready.catch(() => {});
let current = null;
let queue = Promise.resolve();

async function say({ id, text, voice }) {
  try {
    const speaker = await ready;
    for (const piece of pieces(text)) {
      if (current !== id) return;
      const samples = await speaker.say(piece, voice);
      if (current === id) port.postMessage({ id, type: 'sound', samples, rate: speaker.rate });
    }
    if (current === id) port.postMessage({ id, type: 'end' });
  } catch (e) {
    console.error('Głos:', e.message);
    port.postMessage({ id, type: 'error' });
  }
}
port.on('message', ({ data }) => {
  current = data.type === 'say' ? data.id : null;
  if (current !== null) queue = queue.then(() => say(data));
});
