'use strict';
// Connexion de Mon Dev Z12 à l'instance n8n du propriétaire (docs/MODES_AUTONOMIE.md, section 4).
//
// Niveau 1 : vérifier la clé d'API et déclencher un workflow existant par son webhook.
// La clé vient de la variable d'environnement MONDEV_N8N_API_KEY, sinon d'un fichier 0600 écrit
// depuis Paramètres > Abonnements. Elle n'est jamais renvoyée au navigateur ni écrite dans un journal.
// Créer ou activer un workflow n'est pas fait ici (activation en production = feu vert du propriétaire).
const fs = require('node:fs');
const path = require('node:path');

const FORMAT_CLE = /^[A-Za-z0-9._-]{20,2000}$/;
const CHEMIN_WEBHOOK = /^[A-Za-z0-9_-]{1,80}(?:\/[A-Za-z0-9_-]{1,80}){0,4}$/;

function config(env) {
  const e = env || process.env;
  return {
    etat: e.MONDEV_N8N_DIR || '/var/lib/mondev/n8n',
    url: (e.MONDEV_N8N_URL || 'http://127.0.0.1:5678').replace(/\/+$/, ''),
    cleServeur: e.MONDEV_N8N_API_KEY || '',
  };
}

function fichierCle(c) { return path.join(c.etat, 'cle.json'); }
function cle(c) {
  if (c.cleServeur) return { valeur: c.cleServeur, source: 'serveur' };
  try {
    const j = JSON.parse(fs.readFileSync(fichierCle(c), 'utf8'));
    if (j && typeof j.cle === 'string' && j.cle) return { valeur: j.cle, source: 'parametres' };
  } catch (e) { /* absente */ }
  return { valeur: '', source: null };
}
function enregistrerCle(c, valeur) {
  if (typeof valeur !== 'string' || !FORMAT_CLE.test(valeur.trim())) return 'format';
  fs.mkdirSync(c.etat, { recursive: true, mode: 0o700 });
  const t = fichierCle(c) + '.' + process.pid + '.tmp';
  fs.writeFileSync(t, JSON.stringify({ cle: valeur.trim() }), { mode: 0o600 });
  fs.chmodSync(t, 0o600);
  fs.renameSync(t, fichierCle(c));
  return null;
}
function retirerCle(c) { try { fs.unlinkSync(fichierCle(c)); } catch (e) { /* déjà absente */ } }

async function etat(c, fetchFn, verifier) {
  const k = cle(c);
  const o = { nom: 'n8n', url: c.url, connecte: !!k.valeur, source: k.source };
  if (!k.valeur || !verifier) return o;
  try {
    const r = await fetchFn(c.url + '/api/v1/workflows?limit=1', {
      headers: { 'X-N8N-API-KEY': k.valeur, Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
    if (r.status === 401 || r.status === 403) { o.connecte = false; o.erreur = 'cle_refusee'; }
    else if (!r.ok) o.erreur = 'injoignable';
  } catch (e) { o.erreur = 'injoignable'; }
  return o;
}

// Déclenche un workflow existant par son webhook de production (POST {url}/webhook/{chemin}).
async function declencher(c, fetchFn, chemin, donnees) {
  if (typeof chemin !== 'string' || !CHEMIN_WEBHOOK.test(chemin)) { const e = new Error('chemin'); e.status = 422; throw e; }
  let r;
  try {
    r = await fetchFn(c.url + '/webhook/' + chemin, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(donnees === undefined ? {} : donnees), signal: AbortSignal.timeout(30000) });
  } catch (e) { const x = new Error('injoignable'); x.status = 502; throw x; }
  const texte = (await r.text()).slice(0, 65536);
  let corps; try { corps = JSON.parse(texte); } catch (e) { corps = texte; }
  return { ok: r.ok, statut: r.status, reponse: corps };
}

const MESSAGES = {
  chemin: 'Chemin de webhook invalide.', injoignable: 'L’instance n8n ne répond pas.',
  cle_format: 'Cette clé n’a pas le format attendu.',
};
function lireCorps(req, max) {
  return new Promise((resolve) => {
    let b = ''; let trop = false;
    req.on('data', (d) => { if (trop) return; b += d; if (b.length > max) trop = true; });
    req.on('end', () => { if (trop) return resolve(undefined); try { resolve(b ? JSON.parse(b) : {}); } catch (e) { resolve(undefined); } });
    req.on('error', () => resolve(undefined));
  });
}

// Renvoie true si la route a été traitée.
function routes(req, res, allowWrite, send, opts) {
  const u = req.url || '';
  if (!u.startsWith('/api/n8n')) return false;
  const c = config((opts && opts.env) || process.env);
  const fetchFn = (opts && opts.fetch) || globalThis.fetch;
  const ecrire = req.method !== 'GET';
  if (ecrire && !allowWrite) { send(res, 405, { error: 'method' }); return true; }
  if (ecrire && req.method !== 'DELETE' && !(req.headers['content-type'] || '').startsWith('application/json')) {
    send(res, 415, { error: 'json_required' }); return true;
  }
  (async () => {
    if (u === '/api/n8n' || u === '/api/n8n?verifier=1') {
      if (req.method !== 'GET') return send(res, 405, { error: 'method' });
      return send(res, 200, await etat(c, fetchFn, u.endsWith('verifier=1')));
    }
    if (u === '/api/n8n/cle') {
      if (req.method === 'DELETE') { retirerCle(c); return send(res, 200, await etat(c, fetchFn, false)); }
      if (req.method !== 'PUT') return send(res, 405, { error: 'method' });
      const j = await lireCorps(req, 4096);
      if (!j) return send(res, 400, { error: 'bad_json' });
      if (enregistrerCle(c, j.cle)) return send(res, 422, { error: 'cle_format', message: MESSAGES.cle_format });
      return send(res, 200, await etat(c, fetchFn, true));
    }
    if (u === '/api/n8n/declencher') {
      if (req.method !== 'POST') return send(res, 405, { error: 'method' });
      const j = await lireCorps(req, 65536);
      if (!j) return send(res, 400, { error: 'bad_json' });
      return send(res, 200, await declencher(c, fetchFn, j.chemin, j.donnees));
    }
    return send(res, 404, { error: 'not_found' });
  })().catch((e) => {
    const code = e.message;
    send(res, Number.isInteger(e.status) ? e.status : 500, { error: code, message: MESSAGES[code] || 'Erreur inattendue.' });
  });
  return true;
}

module.exports = { config, cle, enregistrerCle, retirerCle, etat, declencher, routes };
