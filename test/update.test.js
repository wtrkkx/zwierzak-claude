const test = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { ASSET, newer, pickUpdate, checkUpdate, downloadUpdate } = require('../src/update');

const REPO = 'ktos/zwierzak';
const body = Buffer.from('instalator');
const sha = crypto.createHash('sha256').update(body).digest('hex');
const release = (tag, asset = {}, more = {}) => ({ tag_name: tag, draft: false, prerelease: false, ...more, assets: [{ name: ASSET, size: body.length, digest: `sha256:${sha}`, browser_download_url: `https://github.com/${REPO}/releases/download/${tag}/${ASSET}`, ...asset }] });

test('porównuje numery wersji, a nie napisy', () => {
  assert.equal(newer('v1.10.0', '1.9.0'), true);
  assert.equal(newer('1.0.0', '1.0.0'), false);
  assert.equal(newer('1.0.9', '1.1.0'), false);
  assert.equal(newer('v2', '1.0.0'), false);
  assert.equal(newer('v2.0.0-beta', '1.0.0'), false);
});

test('bierze tylko nowsze, pełne wydanie z sumą kontrolną i z tego repo', () => {
  assert.equal(pickUpdate(release('v1.1.0'), REPO, '1.0.0').version, '1.1.0');
  assert.equal(pickUpdate(release('v1.0.0'), REPO, '1.0.0'), null);
  assert.equal(pickUpdate(release('v1.1.0', {}, { draft: true }), REPO, '1.0.0'), null);
  assert.equal(pickUpdate(release('v1.1.0', {}, { prerelease: true }), REPO, '1.0.0'), null);
  assert.equal(pickUpdate(release('v1.1.0', { digest: null }), REPO, '1.0.0'), null);
  assert.equal(pickUpdate(release('v1.1.0', { name: 'inny.exe' }), REPO, '1.0.0'), null);
  assert.equal(pickUpdate(release('v1.1.0', { size: 1e9 }), REPO, '1.0.0'), null);
  assert.equal(pickUpdate(release('v1.1.0', { browser_download_url: `https://github.com/${REPO}-x/releases/download/a.exe` }), REPO, '1.0.0'), null);
});

test('brak wydań to nie błąd, a inny kod z GitHuba już tak', async () => {
  assert.equal(await checkUpdate(async () => new Response('', { status: 404 }), REPO, '1.0.0'), null);
  await assert.rejects(checkUpdate(async () => new Response('', { status: 403 }), REPO, '1.0.0'));
  assert.equal((await checkUpdate(async () => Response.json(release('v1.0.1')), REPO, '1.0.0')).version, '1.0.1');
});

test('zapisuje instalator tylko z dobrą sumą kontrolną', async (t) => {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'zw-')), 'a');
  t.after(() => fs.rmSync(path.dirname(dir), { recursive: true, force: true }));
  const update = pickUpdate(release('v1.1.0'), REPO, '1.0.0');
  await assert.rejects(downloadUpdate(async () => new Response('podmieniony'), update, dir));
  assert.equal(fs.existsSync(dir), false);
  assert.deepEqual(fs.readFileSync(await downloadUpdate(async () => new Response(body), update, dir)), body);
});

test('sam aktualizuje się tylko wtedy, gdy nikomu nie przeszkadza', () => {
  const { mayInstall } = require('../src/update');
  const day = 24 * 60 * 60 * 1000;
  const o = { auto: true, version: '2.0.0', tried: null, busy: false, uptime: 5 * 60 * 1000, away: 90, now: 10 * day };
  assert.equal(mayInstall(o), true);
  assert.equal(mayInstall({ ...o, away: 5 }), false);
  assert.equal(mayInstall({ ...o, away: 0, uptime: 20000 }), true);
  for (const bad of [{ auto: false }, { busy: true }, { version: null }, { tried: { version: '2.0.0', at: o.now - day / 2 } }]) assert.equal(mayInstall({ ...o, ...bad }), false, JSON.stringify(bad));
  assert.equal(mayInstall({ ...o, tried: { version: '2.0.0', at: o.now - day } }), true);
  assert.equal(mayInstall({ ...o, tried: { version: '1.9.0', at: o.now } }), true);
});
