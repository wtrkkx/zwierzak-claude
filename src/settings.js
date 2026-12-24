const fs = require('node:fs');
const { MODELS, EFFORTS } = require('./claude');

const oneOf = (...values) => (v) => values.includes(v);
const flag = (v) => typeof v === 'boolean';
const text = (v) => typeof v === 'string' && v.length < 300;

const RULES = {
  who: ['pet', oneOf('pet', 'app')],
  model: ['sonnet', oneOf(...Object.keys(MODELS))],
  effort: ['medium', oneOf(...Object.keys(EFFORTS))],
  // Pusty, 'chat:<id projektu z czatu>' albo 'folder:<ścieżka>'.
  project: ['', text],
  folders: [[], (v) => Array.isArray(v) && v.length <= 8 && v.every(text)],
  target: ['chat', oneOf('chat', 'code', 'opencode')],
  voice: ['', text],
  device: ['', text],
  look: ['auto', oneOf('auto', 'claude', 'opencode')],
  opencode: [true, flag],
  chats: [true, flag],
  peek: [true, flag],
  dances: [true, flag],
  splat: [true, flag],
  motion: [true, flag],
  autoUpdate: [true, flag],
};
const DEFAULTS = Object.fromEntries(Object.entries(RULES).map(([k, [value]]) => [k, value]));
const valid = (key, value) => Object.hasOwn(RULES, key) && RULES[key][1](value);

function createSettings(file) {
  let saved = {};
  try {
    saved = JSON.parse(fs.readFileSync(file, 'utf8')) ?? {};
  } catch {}
  const values = { ...DEFAULTS, ...Object.fromEntries(Object.entries(saved).filter(([k, v]) => valid(k, v))) };

  function set(key, value) {
    if (!valid(key, value)) return false;
    values[key] = value;
    try {
      fs.writeFileSync(file, JSON.stringify(values, null, 2));
    } catch (e) {
      console.error('Nie zapisano ustawień:', e.message);
    }
    return true;
  }

  return { all: () => ({ ...values }), set };
}

module.exports = { createSettings, DEFAULTS };
