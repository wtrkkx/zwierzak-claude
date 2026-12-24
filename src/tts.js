// Czytanie na głos modelem Supertonic 3. Sposób użycia modelu pochodzi z przykładu autorów (licencja MIT, Supertone Inc.).
const fs = require('node:fs');
const path = require('node:path');
const { readNumbers } = require('./numbers');

const STEPS = 8;
const SPEED = 1.05;
const MAX_CHARS = 220;
const FIRST_CHARS = 90;

const SWAP = [[/[–—‑]/g, '-'], [/[“”„«»]/g, '"'], [/[‘’´]/g, "'"], [/`+/g, ''], [/[_[\]|/#→←*~<>{}\\]/g, ' '], [/@/g, ' małpa '], [/&/g, ' i '], [/%/g, ' procent ']];

// Odpowiedzi bywają w Markdown. Adresów i bloków kodu nikt nie chce słuchać.
function speakable(text) {
  let t = String(text).replace(/```[\s\S]*?(```|$)/g, ' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, ' ');
  t = t.replace(/^\s*(?:[-*+•]|#{1,6}|\d+[.)])\s+(?:\[[ xX]\]\s+)?/gm, '').replace(/^[ \t]*\|?[ \t:|-]*-{3}[ \t:|-]*$/gm, '').replace(/[ \t]*\|[ \t]*$/gm, '').replace(/(?<=\S)[ \t]*\|[ \t]*(?=\S)/g, ', ').replace(/([^\s.!?:;,])[ \t]*\n+/g, '$1.\n');
  t = t.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F1E6}-\u{1F1FF}]/gu, (c) => (/\d/.test(c) ? c : ' '));
  for (const [from, to] of SWAP) t = t.replace(from, to);
  return readNumbers(t).replace(/\s+/g, ' ').replace(/ ([,.!?;:])/g, '$1').trim();
}

// Pierwszy kawałek jest krótszy, żeby głos odezwał się szybciej.
function pieces(text) {
  const out = [];
  let now = '';
  const limit = () => (out.length ? MAX_CHARS : FIRST_CHARS);
  const push = () => { if (/[\p{L}\p{N}]/u.test(now)) out.push(now.trim()); now = ''; };
  for (const sentence of speakable(text).split(/(?<=[.!?…])\s+(?=[\p{Lu}\p{N}"'-])/u)) {
    if (now && now.length + sentence.length + 1 > limit()) push();
    for (const word of sentence.split(' ')) {
      if (now && now.length + word.length + 1 > MAX_CHARS) push();
      now += (now ? ' ' : '') + word.slice(0, MAX_CHARS);
    }
  }
  push();
  return out;
}

function toIds(text, indexer) {
  let t = text.normalize('NFKD');
  if (!/[.!?;:,'")}…]$/.test(t)) t += '.';
  const ids = [...`<pl>${t}</pl>`].map((c) => indexer[c.codePointAt(0)] ?? -1);
  return ids.filter((id) => id >= 0);
}

function noise(length, random = Math.random) {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) out[i] = Math.sqrt(-2 * Math.log(Math.max(1e-10, random()))) * Math.cos(2 * Math.PI * random());
  return out;
}

async function createSpeaker(ort, dir, threads = 4) {
  const json = (...f) => JSON.parse(fs.readFileSync(path.join(dir, ...f), 'utf8'));
  const load = (name) => ort.InferenceSession.create(path.join(dir, 'onnx', `${name}.onnx`), { intraOpNumThreads: threads, interOpNumThreads: 1 });
  const cfg = json('onnx', 'tts.json');
  const indexer = json('onnx', 'unicode_indexer.json');
  const [duration, encoder, estimator, vocoder] = await Promise.all(['duration_predictor', 'text_encoder', 'vector_estimator', 'vocoder'].map(load));
  const rate = cfg.ae.sample_rate;
  const chunk = cfg.ae.base_chunk_size * cfg.ttl.chunk_compress_factor;
  const channels = cfg.ttl.latent_dim * cfg.ttl.chunk_compress_factor;
  const tensor = (data, dims) => new ort.Tensor('float32', data, dims);
  const styles = new Map();
  function style(voice) {
    if (!styles.has(voice)) {
      const raw = json('voice_styles', `${voice}.json`);
      const read = ({ data, dims }) => tensor(Float32Array.from(data.flat(Infinity)), dims);
      styles.set(voice, { ttl: read(raw.style_ttl), dp: read(raw.style_dp) });
    }
    return styles.get(voice);
  }

  async function say(text, voice) {
    const { ttl, dp } = style(voice);
    const ids = toIds(text, indexer);
    const text_ids = new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]);
    const text_mask = tensor(new Float32Array(ids.length).fill(1), [1, 1, ids.length]);
    const seconds = (await duration.run({ text_ids, style_dp: dp, text_mask })).duration.data[0] / SPEED;
    const samples = Math.floor(seconds * rate);
    const frames = Math.ceil(samples / chunk);
    const { text_emb } = await encoder.run({ text_ids, style_ttl: ttl, text_mask });
    const latent_mask = tensor(new Float32Array(frames).fill(1), [1, 1, frames]);
    const total_step = tensor(Float32Array.of(STEPS), [1]);
    let latent = tensor(noise(channels * frames), [1, channels, frames]);
    for (let step = 0; step < STEPS; step++) {
      const next = await estimator.run({ noisy_latent: latent, text_emb, style_ttl: ttl, text_mask, latent_mask, total_step, current_step: tensor(Float32Array.of(step), [1]) });
      latent = tensor(next.denoised_latent.data, [1, channels, frames]);
    }
    return (await vocoder.run({ latent })).wav_tts.data.slice(0, samples);
  }
  return { say, rate };
}

module.exports = { speakable, pieces, toIds, createSpeaker };
