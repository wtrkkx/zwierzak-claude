const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

// Aktualizacja to instalator z najnowszego wydania na GitHubie. Uruchamia się tylko wtedy, gdy plik ma tę samą
// sumę kontrolną, którą podaje GitHub: po kliknięciu albo sam, jeśli włączone są automatyczne aktualizacje.
const ASSET = 'Zwierzak-Claude-Instalator.exe';
const MAX = 60 * 1024 * 1024;
const NUMBER = /^v?(\d{1,5})\.(\d{1,5})\.(\d{1,5})$/;

function newer(a, b) {
  const [x, y] = [a, b].map((v) => NUMBER.exec(v)?.slice(1).map(Number));
  if (!x || !y) return false;
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
}

function pickUpdate(release, repo, current) {
  if (!release || release.draft || release.prerelease || !newer(String(release.tag_name), current)) return null;
  const asset = release.assets?.find((a) => a.name === ASSET);
  const sha = /^sha256:([0-9a-f]{64})$/.exec(asset?.digest ?? '')?.[1];
  if (!sha || !(asset.size > 0 && asset.size <= MAX)) return null;
  if (!String(asset.browser_download_url).startsWith(`https://github.com/${repo}/releases/download/`)) return null;
  return { version: release.tag_name.replace(/^v/, ''), url: asset.browser_download_url, sha, size: asset.size };
}

async function checkUpdate(fetch, repo, current) {
  const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'zwierzak-claude' }, signal: AbortSignal.timeout(20000) });
  if (res.status === 404) return null; // jeszcze nie ma żadnego wydania
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return pickUpdate(await res.json(), repo, current);
}

async function downloadUpdate(fetch, update, dir) {
  const res = await fetch(update.url, { headers: { 'user-agent': 'zwierzak-claude' }, signal: AbortSignal.timeout(300000) });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  if (Number(res.headers.get('content-length')) > MAX) throw new Error('za duży plik');
  const body = Buffer.from(await res.arrayBuffer());
  if (body.length !== update.size || crypto.createHash('sha256').update(body).digest('hex') !== update.sha) throw new Error('zła suma kontrolna');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, ASSET);
  fs.writeFileSync(file, body);
  return file;
}

const FRESH_MS = 2 * 60 * 1000;
const AWAY_S = 60;
const RETRY_MS = 24 * 60 * 60 * 1000;

// Sam aktualizuje się zaraz po starcie albo gdy nikt nie dotyka komputera, żeby nie przeszkadzać w grze ani w rozmowie.
// Tę samą wersję próbuje raz na dobę, więc nieudana aktualizacja nie zapętli się po ponownym uruchomieniu.
function mayInstall({ auto, version, tried, busy, uptime, away, now }) {
  if (!auto || !version || busy) return false;
  if (tried?.version === version && now - tried.at < RETRY_MS) return false;
  return uptime < FRESH_MS || away >= AWAY_S;
}

module.exports = { mayInstall, ASSET, newer, pickUpdate, checkUpdate, downloadUpdate };
