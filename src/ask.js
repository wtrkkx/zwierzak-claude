// Windows nie otwiera dłuższych linków niż ok. 2080 znaków.
const MAX_URL = 2000;
const TARGETS = { chat: 'claude://claude.ai/new', code: 'claude://code/new' };

// Pliki przyjmuje tylko Code. Do czatu zdjęcie idzie przez schowek.
function askLink(target, text, files = []) {
  const clean = String(text ?? '').trim().toWellFormed();
  if (!clean && !files.length) return { error: 'empty' };
  const base = Object.hasOwn(TARGETS, target) ? TARGETS[target] : TARGETS.chat;
  const params = clean ? [`q=${encodeURIComponent(clean)}`] : [];
  if (target === 'code') params.push(...files.map((f) => `file=${encodeURIComponent(f)}`));
  const url = params.length ? `${base}?${params.join('&')}` : base;
  return url.length > MAX_URL ? { error: 'long' } : { url };
}

module.exports = { askLink, MAX_URL };
