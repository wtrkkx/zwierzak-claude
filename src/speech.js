const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const DIR = path.join(__dirname, '..', 'speech');
const LIMIT_MS = 60000;

function files() {
  const program = [path.join(DIR, 'program', 'Release', 'whisper-cli.exe'), path.join(DIR, 'program', 'whisper-cli.exe')].find((f) => fs.existsSync(f));
  const model = path.join(DIR, 'model.bin');
  return program && fs.existsSync(model) ? { program, model } : null;
}

// U innych może nie być modelu albo bibliotek Visual C++, bez których Whisper nie wystartuje.
function speechState(found = files(), has = (dll) => fs.existsSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', dll))) {
  if (!found) return 'missing';
  return ['msvcp140.dll', 'vcruntime140.dll', 'vcruntime140_1.dll', 'vcomp140.dll'].every(has) ? 'ready' : 'runtime';
}

function cleanText(raw) {
  const text = raw.replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, ' ').replace(/\s+/g, ' ').trim();
  return /^(napisy|tłumaczenie).{0,40}(amara|społeczność)/i.test(text) ? '' : text;
}

// Whisper zawsze liczy 30 sekund (1500 ramek). Krótszemu nagraniu wystarczy mniej, więc jest szybciej.
function speechArgs(model, bytes) {
  const seconds = Math.max(0, bytes - 44) / 32000;
  const frames = Math.min(1500, Math.max(512, Math.ceil(seconds * 50) + 128));
  return ['-m', model, '-l', 'pl', '-nt', '-np', '-t', '8', '-bs', '1', '-bo', '1', ...(seconds < 27 ? ['-ac', String(frames)] : []), '-otxt', '-f', '-'];
}

// Nagranie idzie prosto do programu, nigdy nie trafia na dysk.
function transcribe(wav) {
  return new Promise((resolve, reject) => {
    const f = files();
    if (!f) { reject(new Error('missing')); return; }
    const p = spawn(f.program, speechArgs(f.model, wav.length), { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    // Niższy priorytet, żeby liczenie nie zabierało klatek grom.
    try { os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch {}
    const out = [];
    const timer = setTimeout(() => p.kill(), LIMIT_MS);
    p.stdout.on('data', (d) => out.push(d));
    p.stdin.on('error', () => {});
    p.on('error', reject);
    p.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(cleanText(Buffer.concat(out).toString('utf8')));
      else reject(new Error('failed'));
    });
    p.stdin.end(wav);
  });
}

module.exports = { transcribe, cleanText, speechArgs, speechState, files };
