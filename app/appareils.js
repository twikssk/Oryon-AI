// « Mes appareils », côté processus principal : la clé GitHub (chiffrée par le système) et les demandes à GitHub, seulement pour les gists.
const { app, safeStorage } = require('electron'), fs = require('fs'), path = require('path');
const BOX = path.join(app.getPath('userData'), 'appareils.bin'), API = process.env.TWIKS_GIST_TEST || 'https://api.github.com'; let essai = '', cfg;
const lire = () => { if (cfg === undefined) try { cfg = JSON.parse(safeStorage.decryptString(fs.readFileSync(BOX))); } catch { return null; } return cfg; };
async function handle(action, a, b, c, d) {
  if (action === 'config') return lire(); if (action === 'essai') { essai = String(a || ''); return true; }
  if (action === 'garde') { cfg = a && typeof a.token === 'string' ? { token: a.token, gist: String(a.gist), secret: String(a.secret) } : null; essai = ''; if (!cfg) { fs.rmSync(BOX, { force: true }); return true; } if (!safeStorage.isEncryptionAvailable()) throw new Error('clé non protégée'); fs.writeFileSync(BOX, safeStorage.encryptString(JSON.stringify(cfg)), { mode: 0o600 }); return true; }
  if (action === 'http') { if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(a) || !/^\/gists(?:\/[a-z0-9]+)?(?:\?per_page=100&page=\d)?$/i.test(b)) throw new Error('demande refusée'); const r = await fetch(API + b, { method: a, ...(c && { body: JSON.stringify(c) }), signal: AbortSignal.timeout(45000), headers: { Authorization: `Bearer ${essai || lire()?.token || ''}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'OryonAI', ...(d && { 'If-None-Match': d }) } }); return { status: r.status, etag: r.headers.get('etag') || '', json: r.status === 304 || r.status === 204 ? null : await r.json().catch(() => null) }; }
  if (action === 'raw') { const u = new URL(String(a)); if (u.hostname !== 'gist.githubusercontent.com') throw new Error('adresse refusée'); const r = await fetch(u, { signal: AbortSignal.timeout(45000) }); if (!r.ok) throw new Error('fichier ' + r.status); return r.text(); }
  throw new Error('action inconnue');
}
module.exports = { handle };
