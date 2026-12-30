'use strict';
// Service « prototype vivant » de Mon Dev Z12 (https://prototype.z12labs.cloud).
// Chaque projet Full stack est servi en vrai : son back-end Node (avec sa base SQLite) tourne
// dans un bac a sable bwrap, et ce service relaie les requetes de /p/<projet>/<jeton>/... vers lui.
// Le jeton (32 hex de HMAC-SHA256(cle, projet)) rend le lien secret et partageable.
// Aucune dependance : Node seulement.
const http = require('node:http');
const net = require('node:net');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const Suivi = require('./suivi.cjs');
const cartes = require('./cartes.cjs');

const PID = /^p-\d{8}-\d{6}-[0-9a-f]{4}$/;
const ROUTE = /^\/p\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/([0-9a-f]{32})(\/.*)?$/;
// Mode production (service mondev-production, api.z12labs.cloud) : /a/<projet>/..., sans jeton,
// seulement pour les projets validés (liste écrite par l'API), à partir du commit validé.
const ROUTE_PROD = /^\/a\/(p-\d{8}-\d{6}-[0-9a-f]{4})(\/.*)?$/;
const EXCLUS_PARTOUT = new Set(['.git', 'node_modules']);
const EXCLUS_RACINE = new Set(['sorties', 'artifacts', 'bac-a-sable']);
const ENTREES = ['index.js', 'server.js', 'serveur.js', 'src/index.js', 'src/server.js', 'app.js'];
const SAUT = new Set(['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te',
  'trailer', 'transfer-encoding', 'upgrade', 'proxy-connection']);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.txt': 'text/plain; charset=utf-8', '.map': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg',
  '.pdf': 'application/pdf', '.xml': 'application/xml; charset=utf-8',
};
const LIMITE_CORPS = 1024 * 1024;
// L'interface de production est servie par un autre domaine (Vercel ou autre) : API ouverte en CORS, sans cookie.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Vary': 'Origin' };
const LIMITE_JOURNAL = 256 * 1024;
const LIMITE_COPIE = { fichiers: 20000, octets: 300 * 1024 * 1024 };

function config(env) {
  const e = env || process.env;
  const entier = (v, d) => { const n = Number.parseInt(v, 10); return Number.isInteger(n) && n > 0 ? n : d; };
  return {
    socket: e.MONDEV_PROTO_SOCKET || '/run/mondev-prototype/proto.sock',
    secretFile: e.MONDEV_PROTO_SECRET_FILE || '/etc/mondev/prototype.key',
    projets: e.MONDEV_PROJECTS || '/var/lib/mondev-projects',
    racine: e.MONDEV_PROTO_ROOT || '/var/lib/mondev-prototype',
    max: entier(e.MONDEV_PROTO_MAX, 3),
    inactivite: entier(e.MONDEV_PROTO_IDLE, 900),
    demarrage: entier(e.MONDEV_PROTO_START_TIMEOUT, 15),
    portMin: entier(e.MONDEV_PROTO_PORT_MIN, 18100),
    portMax: entier(e.MONDEV_PROTO_PORT_MAX, 18199),
    // « direct » : lance node sans bac a sable (tests seulement).
    lanceur: e.MONDEV_PROTO_LAUNCHER === 'direct' ? 'direct' : 'bwrap',
    bwrap: e.MONDEV_PROTO_BWRAP || '/usr/bin/bwrap',
    bwrapExtra: (e.MONDEV_PROTO_BWRAP_EXTRA || '').split(/\s+/).filter(Boolean),
    // Node visible dans le bac a sable (seul /usr y est monte).
    node: e.MONDEV_PROTO_NODE || (process.execPath.startsWith('/usr/') ? process.execPath : '/usr/bin/node'),
    // Relais lance dans le bac a sable : expose le port du projet sur un socket Unix.
    relais: e.MONDEV_PROTO_RELAIS || path.join(__dirname, 'relais.cjs'),
    reaper: entier(e.MONDEV_PROTO_REAPER_MS, 30000),
    production: e.MONDEV_PROTO_MODE === 'production',
    // Passerelle « cartes » (D22) : adresses du Québec et distance par la route, seules questions permises vers l'extérieur.
    cartes: e.MONDEV_CARTES === '1',
    cartesOsrm: e.MONDEV_CARTES_OSRM || 'http://127.0.0.1:5005',
    listeProduction: e.MONDEV_PROD_LIST || '/var/lib/mondev-publication/production.json',
  };
}

function jeton(secret, pid) {
  return crypto.createHmac('sha256', secret).update(pid).digest('hex').slice(0, 32);
}

function jetonValide(secret, pid, recu) {
  if (!secret || typeof recu !== 'string' || !/^[0-9a-f]{32}$/.test(recu)) return false;
  return crypto.timingSafeEqual(Buffer.from(jeton(secret, pid)), Buffer.from(recu));
}

function echapper(t) {
  return String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function page(res, code, titre, corps, extra) {
  const html = '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>' + echapper(titre) + '</title>' +
    '<style>body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 16px;color:#14181f}' +
    'pre{background:#f3f4f6;padding:12px;border-radius:8px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}</style>' +
    '</head><body><h1>' + echapper(titre) + '</h1>' + corps + '</body></html>';
  res.writeHead(code, Object.assign({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff' }, extra || {}));
  res.end(html);
}

// Dernière construction réussie (référence posée par l'orchestrateur, 23 déc. 2026) : le prototype sert cette
// version, jamais un « point de reprise » de construction en échec ni une remarque enregistrée par-dessus.
const REF_CONSTRUITE = 'refs/mondev/construction-reussie';
function teteConstruite(src) {
  const lire = (f) => {
    try { const st = fs.lstatSync(f); return st.isFile() && st.size <= 65536 ? fs.readFileSync(f, 'utf8') : null; } catch { return null; }
  };
  const ref = lire(path.join(src, '.git', ...REF_CONSTRUITE.split('/')));
  if (ref && /^[0-9a-f]{40,64}$/.test(ref.trim())) return 'git:' + ref.trim();
  const packed = lire(path.join(src, '.git', 'packed-refs'));
  for (const ligne of packed ? packed.split('\n') : []) {
    const p = /^([0-9a-f]{40,64}) (.+)$/.exec(ligne.trim());
    if (p && p[2] === REF_CONSTRUITE) return 'git:' + p[1];
  }
  return null;
}

// Tete Git du projet : HEAD et la reference pointee, sinon date du fichier le plus recent.
function teteProjet(src) {
  const lireCourt = (f) => {
    try {
      const st = fs.lstatSync(f);
      if (!st.isFile() || st.size > 65536) return null;
      return fs.readFileSync(f, 'utf8');
    } catch { return null; }
  };
  const head = lireCourt(path.join(src, '.git', 'HEAD'));
  if (head) {
    const t = head.trim();
    if (/^[0-9a-f]{40,64}$/.test(t)) return 'git:' + t;
    const m = /^ref: (refs\/[\w./-]+)$/.exec(t);
    if (m && !m[1].split('/').some((x) => x === '..' || x === '.' || x === '')) {
      const ref = lireCourt(path.join(src, '.git', ...m[1].split('/')));
      if (ref && /^[0-9a-f]{40,64}$/.test(ref.trim())) return 'git:' + ref.trim();
      const packed = lireCourt(path.join(src, '.git', 'packed-refs'));
      if (packed) {
        for (const ligne of packed.split('\n')) {
          const p = /^([0-9a-f]{40,64}) (.+)$/.exec(ligne.trim());
          if (p && p[2] === m[1]) return 'git:' + p[1];
        }
      }
    }
  }
  let plusRecent = 0;
  let nombre = 0;
  const parcourir = (d, profondeur) => {
    if (profondeur > 8 || nombre > LIMITE_COPIE.fichiers) return;
    let entrees;
    try { entrees = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of entrees) {
      if (EXCLUS_PARTOUT.has(e.name) || (profondeur === 0 && EXCLUS_RACINE.has(e.name)) || e.isSymbolicLink()) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) parcourir(p, profondeur + 1);
      else if (e.isFile()) {
        nombre += 1;
        try { plusRecent = Math.max(plusRecent, fs.lstatSync(p).mtimeMs); } catch { /* fichier disparu */ }
      }
    }
  };
  parcourir(src, 0);
  return 'mtime:' + Math.floor(plusRecent) + ':' + nombre;
}

// Copie du projet (sans liens symboliques, sans .git ni node_modules ni sorties de l'Atelier).
function copierProjet(src, dest) {
  const compte = { fichiers: 0, octets: 0 };
  const copier = (de, vers, profondeur) => {
    if (profondeur > 12) return;
    fs.mkdirSync(vers, { recursive: true, mode: 0o700 });
    for (const e of fs.readdirSync(de, { withFileTypes: true })) {
      if (EXCLUS_PARTOUT.has(e.name) || (profondeur === 0 && EXCLUS_RACINE.has(e.name))) continue;
      const a = path.join(de, e.name);
      const b = path.join(vers, e.name);
      const st = fs.lstatSync(a);
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory()) { copier(a, b, profondeur + 1); continue; }
      if (!st.isFile()) continue;
      compte.fichiers += 1;
      compte.octets += st.size;
      if (compte.fichiers > LIMITE_COPIE.fichiers || compte.octets > LIMITE_COPIE.octets) {
        throw new Error('projet trop volumineux pour le prototype');
      }
      fs.copyFileSync(a, b);
      fs.chmodSync(b, (st.mode & 0o100) ? 0o700 : 0o600);
    }
  };
  copier(src, dest, 0);
}

// Copie d'un commit précis (23 déc. 2026) : le prototype et la production ne servent que des versions
// enregistrées. Avant, la copie prenait l'arbre de travail : une construction en échec, non enregistrée,
// partait en ligne dès que le clone était recréé (remise en ligne, réveil). Liens symboliques et dossiers
// exclus retirés après extraction, mêmes limites que copierProjet.
function copierCommit(src, sha, dest) {
  if (!/^[0-9a-f]{40,64}$/.test(sha)) throw new Error('commit invalide');
  const a = spawnSync('git', ['-c', 'safe.directory=*', '--git-dir', path.join(src, '.git'), 'archive', '--format=tar', sha],
    { maxBuffer: LIMITE_COPIE.octets * 2, timeout: 60000 });
  if (a.status !== 0 || !a.stdout || !a.stdout.length) throw new Error('archive git impossible : ' + String(a.stderr || a.error || '').slice(0, 200));
  fs.mkdirSync(dest, { recursive: true, mode: 0o700 });
  const t = spawnSync('tar', ['-x', '--no-same-owner', '--no-same-permissions', '-C', dest], { input: a.stdout, timeout: 60000 });
  if (t.status !== 0) throw new Error('extraction impossible : ' + String(t.stderr || t.error || '').slice(0, 200));
  const compte = { fichiers: 0, octets: 0 };
  const nettoyer = (dir, profondeur) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      const st = fs.lstatSync(p);
      if (st.isSymbolicLink() || EXCLUS_PARTOUT.has(e.name) || (profondeur === 0 && EXCLUS_RACINE.has(e.name)) || profondeur > 12) {
        fs.rmSync(p, { recursive: true, force: true }); continue;
      }
      if (st.isDirectory()) { fs.chmodSync(p, 0o700); nettoyer(p, profondeur + 1); continue; }
      if (!st.isFile()) { fs.rmSync(p, { force: true }); continue; }
      compte.fichiers += 1; compte.octets += st.size;
      if (compte.fichiers > LIMITE_COPIE.fichiers || compte.octets > LIMITE_COPIE.octets) throw new Error('projet trop volumineux pour le prototype');
      fs.chmodSync(p, (st.mode & 0o100) ? 0o700 : 0o600);
    }
  };
  nettoyer(dest, 0);
}

// Point d'entree du serveur du projet (meme logique que le banc de preuves, smoke_generic).
function pointEntree(app) {
  const racine = path.join(app, 'serveur');
  const fichier = (rel) => {
    try { return fs.lstatSync(path.join(racine, rel)).isFile(); } catch { return false; }
  };
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(racine, 'package.json'), 'utf8'));
    const start = pkg && pkg.scripts && typeof pkg.scripts.start === 'string' ? pkg.scripts.start : '';
    const m = /^\s*node\s+([\w./-]+\.[cm]?js)\s*$/.exec(start);
    if (m && !m[1].includes('..') && fichier(m[1])) return 'serveur/' + m[1].replace(/^\.\//, '');
  } catch { /* pas de package.json lisible */ }
  for (const nom of ENTREES) if (fichier(nom)) return 'serveur/' + nom;
  return null;
}

// Fichier statique de la copie : sans .., sans fichier cache, sans lien symbolique.
function fichierStatique(app, reste) {
  let chemin;
  try { chemin = decodeURIComponent(reste || '/'); } catch { return null; }
  if (chemin.includes('\0') || chemin.includes('\\')) return null;
  if (chemin === '' || chemin.endsWith('/')) chemin += 'index.html';
  const parts = chemin.split('/').filter((x, i) => !(i === 0 && x === ''));
  if (!parts.length || parts.some((x) => x === '' || x === '.' || x === '..' || x.startsWith('.'))) return null;
  if (EXCLUS_RACINE.has(parts[0]) || parts.some((x) => EXCLUS_PARTOUT.has(x))) return null;
  let courant = app;
  for (let i = 0; i < parts.length; i++) {
    courant = path.join(courant, parts[i]);
    let st;
    try { st = fs.lstatSync(courant); } catch { return null; }
    if (st.isSymbolicLink()) return null;
    if (i < parts.length - 1 ? !st.isDirectory() : !st.isFile()) return null;
    if (i === parts.length - 1 && st.size > 50 * 1024 * 1024) return null;
  }
  const rel = path.relative(app, courant);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return courant;
}

function portLibre(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.listen(port, '127.0.0.1', () => s.close(() => resolve(true)));
  });
}

function joignable(cible) {
  return new Promise((resolve) => {
    // http accepte socketPath, net.connect attend path.
    const c = net.connect(cible.socketPath ? { path: cible.socketPath } : cible);
    c.setTimeout(500);
    c.once('connect', () => { c.destroy(); resolve(true); });
    c.once('error', () => resolve(false));
    c.once('timeout', () => { c.destroy(); resolve(false); });
  });
}

function dernieresLignes(fichier, n) {
  try {
    const t = fs.readFileSync(fichier, 'utf8');
    return t.split('\n').slice(-n - 1).join('\n').trim();
  } catch { return ''; }
}

class ErreurDemarrage extends Error {
  constructor(message, journal) { super(message); this.journal = journal || ''; }
}
class Introuvable extends Error {}
class Sature extends Error {}
class VersionIndisponible extends Error {}

function creerService(options) {
  const c = Object.assign(config(), options || {});
  const suivi = Suivi.creerSuivi(c.racine, c.horloge);
  const actifs = new Map(); // pid -> {enfant, port, dernier, tete, arret}
  const enCours = new Map(); // pid -> Promise
  let secret = null;

  function cle() {
    if (secret) return secret;
    try {
      const t = fs.readFileSync(c.secretFile, 'utf8').trim();
      secret = t || null;
    } catch { secret = null; }
    return secret;
  }

  function teteValidee(pid) {
    try {
      const st = fs.statSync(c.listeProduction);
      if (!st.isFile() || st.size > 1024 * 1024) return null;
      const j = JSON.parse(fs.readFileSync(c.listeProduction, 'utf8'));
      const p = j && j.projets && Object.prototype.hasOwnProperty.call(j.projets, pid) ? j.projets[pid] : null;
      return p && typeof p.tete === 'string' && /^[0-9a-f]{40,64}$/.test(p.tete) ? p.tete : null;
    } catch { return null; }
  }

  // Production : code d'installation du projet (création du premier compte), lu dans la liste de production.
  function codeInstallation(pid) {
    try {
      const j = JSON.parse(fs.readFileSync(c.listeProduction, 'utf8'));
      const p = j && j.projets && Object.prototype.hasOwnProperty.call(j.projets, pid) ? j.projets[pid] : null;
      return p && typeof p.installation === 'string' && /^[A-Za-z0-9_-]{24,64}$/.test(p.installation) ? p.installation : null;
    } catch { return null; }
  }

  function arreter(pid) {
    const r = actifs.get(pid);
    if (!r) return;
    actifs.delete(pid);
    r.arret = true;
    if (r.fermerCartes) r.fermerCartes();
    try { r.enfant.kill('SIGTERM'); } catch { /* deja termine */ }
    const t = setTimeout(() => { try { r.enfant.kill('SIGKILL'); } catch { /* deja termine */ } }, 3000);
    t.unref();
  }

  function arreterTout() { for (const pid of [...actifs.keys()]) arreter(pid); }

  function moissonner(maintenant) {
    const limite = (maintenant || Date.now()) - c.inactivite * 1000;
    for (const [pid, r] of actifs) if (r.dernier < limite && !r.requetes) arreter(pid);
    if (!c.production) nettoyer();
  }

  // Prototype expiré ou retiré : son clone (interface + back-end + données) est supprimé du service.
  // Le projet source reste dans Mon Dev ; « Prolonger » recrée le clone à la prochaine ouverture.
  function nettoyer() {
    for (const [pid, p] of Object.entries(suivi.liste())) {
      if (p.statut === 'ouvert' || !/^p-\d{8}-\d{6}-[0-9a-f]{4}$/.test(pid)) continue;
      if (actifs.has(pid)) arreter(pid);
      fs.rmSync(path.join(c.racine, pid), { recursive: true, force: true });
    }
  }

  async function allouerPort() {
    const pris = new Set([...actifs.values()].map((r) => r.port));
    for (let p = c.portMin; p <= c.portMax; p++) {
      if (!pris.has(p) && await portLibre(p)) return p;
    }
    throw new Sature('aucun port libre pour le prototype');
  }

  // Port du serveur du projet a l'interieur du bac a sable (espace reseau prive).
  const PORT_INTERNE = 8080;

  function argumentsBwrap(app, data, sockDir, entree, extra) {
    const envApp = Object.assign({ PATH: '/usr/bin:/bin', HOME: '/tmp', LANG: 'C.UTF-8', TZ: 'America/Toronto',
      PORT: String(PORT_INTERNE), HOST: '127.0.0.1', NODE_ENV: 'production', DATABASE_PATH: '/data/app.db', DATA_DIR: '/data' }, extra || {});
    // Pas de --share-net : le serveur du projet n'a que sa propre boucle locale. Le service
    // prototype le joint par le socket Unix que cree le relais dans /sock.
    const args = ['--unshare-all', '--die-with-parent', '--new-session', '--clearenv'];
    for (const [k, v] of Object.entries(envApp)) args.push('--setenv', k, v);
    args.push('--ro-bind', '/usr', '/usr', '--symlink', 'usr/bin', '/bin', '--symlink', 'usr/lib', '/lib',
      '--symlink', 'usr/lib64', '/lib64', '--proc', '/proc', '--dev', '/dev', '--tmpfs', '/tmp',
      '--ro-bind', c.relais, '/relais.cjs', '--bind', app, '/app', '--bind', data, '/data', '--bind', sockDir, '/sock',
      ...c.bwrapExtra, '--chdir', '/app', c.node, '/relais.cjs', '/sock/app.sock', String(PORT_INTERNE), '/app/' + entree);
    return args;
  }

  function lancer(app, data, sockDir, entree, port, journal, extra) {
    let enfant;
    if (c.lanceur === 'direct') {
      const envApp = Object.assign({ PATH: '/usr/bin:/bin', HOME: '/tmp', LANG: 'C.UTF-8', TZ: 'America/Toronto', PORT: String(port),
        HOST: '127.0.0.1', NODE_ENV: 'production', DATABASE_PATH: path.join(data, 'app.db'), DATA_DIR: data }, extra || {});
      enfant = spawn(process.execPath, [path.join(app, entree)], { cwd: app, env: envApp, stdio: ['ignore', 'pipe', 'pipe'] });
    } else {
      enfant = spawn(c.bwrap, argumentsBwrap(app, data, sockDir, entree, extra), { env: {}, stdio: ['ignore', 'pipe', 'pipe'] });
    }
    let ecrits = 0;
    const fd = fs.openSync(journal, 'w', 0o600);
    const ecrire = (chunk) => {
      if (ecrits >= LIMITE_JOURNAL) return;
      const part = chunk.subarray(0, LIMITE_JOURNAL - ecrits);
      ecrits += part.length;
      try { fs.writeSync(fd, part); } catch { /* journal plein */ }
    };
    enfant.stdout.on('data', ecrire);
    enfant.stderr.on('data', ecrire);
    enfant.once('close', () => { try { fs.closeSync(fd); } catch { /* deja ferme */ } });
    enfant.once('error', (e) => ecrire(Buffer.from('lancement impossible : ' + e.message + '\n')));
    return enfant;
  }

  async function demarrer(pid) {
    const src = path.join(c.projets, pid);
    let st;
    try { st = fs.lstatSync(src); } catch { throw new Introuvable('projet introuvable'); }
    if (!st.isDirectory() || st.isSymbolicLink()) throw new Introuvable('projet introuvable');
    let tete = teteConstruite(src) || teteProjet(src);
    let valide = null;
    if (c.production) {
      valide = teteValidee(pid);
      if (!valide) throw new Introuvable('projet non valide');
      tete = 'git:' + valide;
    }
    const existant = actifs.get(pid);
    if (existant && existant.tete === tete && existant.enfant.exitCode === null && !existant.arret) return existant;
    if (existant) arreter(pid);
    while (actifs.size >= c.max) {
      const libres = [...actifs.entries()].filter(([, r]) => !r.requetes).sort((a, b) => a[1].dernier - b[1].dernier);
      if (!libres.length) throw new Sature('trop de prototypes en cours');
      arreter(libres[0][0]);
    }
    const dossier = path.join(c.racine, pid);
    const app = path.join(dossier, 'app');
    const data = path.join(dossier, 'data');
    const meta = path.join(dossier, 'copie.json');
    fs.mkdirSync(dossier, { recursive: true, mode: 0o700 });
    // Prototype : données jetables. À chaque démarrage (premier accès, réveil après la veille, nouvelle version),
    // la base repart vide et le projet recrée ses données de démonstration. La production garde sa base.
    if (!c.production) fs.rmSync(data, { recursive: true, force: true });
    fs.mkdirSync(data, { recursive: true, mode: 0o700 });
    let copie = null;
    try { copie = JSON.parse(fs.readFileSync(meta, 'utf8')).tete; } catch { copie = null; }
    if (copie !== tete || !fs.existsSync(app)) {
      // Production : on ne copie que le commit validé ; la base (data/) n'est jamais effacée.
      if (c.production && teteProjet(src) !== tete) throw new VersionIndisponible('version validee indisponible');
      fs.rmSync(app, { recursive: true, force: true });
      let mode = 'commit';
      // Vrai dépôt (objets Git présents) : copie du commit ; sinon (dossier sans historique), arbre de travail.
      if (tete.startsWith('git:') && fs.existsSync(path.join(src, '.git', 'objects'))) {
        try { copierCommit(src, tete.slice(4), app); } catch (e) {
          // Repli (git absent ou dépôt illisible) : arbre de travail, noté dans copie.json pour le diagnostic.
          // Production comprise : HEAD = commit validé est déjà vérifié plus haut ; mieux vaut servir que couper.
          fs.rmSync(app, { recursive: true, force: true });
          copierProjet(src, app); mode = 'arbre (' + e.message.slice(0, 120) + ')';
        }
      } else { copierProjet(src, app); mode = 'arbre'; }
      fs.writeFileSync(meta, JSON.stringify({ tete, mode, copie: new Date().toISOString() }), { mode: 0o600 });
    }
    const journal = path.join(dossier, 'app.log');
    const entree = pointEntree(app);
    if (!entree) {
      fs.writeFileSync(journal, 'point d entree serveur introuvable (scripts.start de serveur/package.json ou serveur/index.js)\n', { mode: 0o600 });
      throw new ErreurDemarrage('point d entree serveur introuvable', dernieresLignes(journal, 40));
    }
    const sockDir = path.join(dossier, 'sock');
    fs.mkdirSync(sockDir, { recursive: true, mode: 0o700 });
    const direct = c.lanceur === 'direct';
    const port = direct ? await allouerPort() : PORT_INTERNE;
    const cible = direct ? { host: '127.0.0.1', port } : { socketPath: path.join(sockDir, 'app.sock') };
    if (!direct) { try { fs.unlinkSync(cible.socketPath); } catch { /* pas de socket precedent */ } }
    // Production : jamais de données ni de compte de démonstration ; code d'installation pour le premier compte.
    const extra = c.production ? Object.assign({ MONDEV_SANS_DEMO: '1' }, codeInstallation(pid) ? { MONDEV_CODE_INSTALLATION: codeInstallation(pid) } : {}) : {};
    let fermerCartes = null;
    if (c.cartes) {
      fermerCartes = cartes.ouvrir(path.join(sockDir, 'cartes.sock'), { osrm: c.cartesOsrm });
      extra.CARTES_SOCKET = direct ? path.join(sockDir, 'cartes.sock') : '/sock/cartes.sock';
    }
    const enfant = lancer(app, data, sockDir, entree, port, journal, extra);
    const runtime = { enfant, port, cible, dernier: Date.now(), tete, arret: false, requetes: 0, app, fermerCartes };
    actifs.set(pid, runtime);
    enfant.once('exit', () => { if (fermerCartes) fermerCartes(); if (actifs.get(pid) === runtime) actifs.delete(pid); });
    const limite = Date.now() + c.demarrage * 1000;
    while (Date.now() < limite) {
      if (enfant.exitCode !== null || enfant.signalCode !== null || runtime.arret) break;
      if (await joignable(cible)) return runtime;
      await new Promise((r) => setTimeout(r, 100));
    }
    arreter(pid);
    await new Promise((r) => setTimeout(r, 50));
    throw new ErreurDemarrage('le serveur du projet ne repond pas', dernieresLignes(journal, 40));
  }

  function assurer(pid) {
    if (enCours.has(pid)) return enCours.get(pid);
    const p = demarrer(pid).finally(() => enCours.delete(pid));
    enCours.set(pid, p);
    return p;
  }

  function lireCorps(req) {
    return new Promise((resolve, reject) => {
      const annonce = Number(req.headers['content-length']);
      if (Number.isFinite(annonce) && annonce > LIMITE_CORPS) { reject(Object.assign(new Error('corps'), { code: 413 })); return; }
      const morceaux = [];
      let total = 0;
      req.on('data', (d) => {
        total += d.length;
        if (total > LIMITE_CORPS) { req.pause(); reject(Object.assign(new Error('corps'), { code: 413 })); return; }
        morceaux.push(d);
      });
      req.on('end', () => resolve(Buffer.concat(morceaux)));
      req.on('error', reject);
    });
  }

  function servirFichier(req, res, fichier, prefixe) {
    const type = TYPES[path.extname(fichier).toLowerCase()] || 'application/octet-stream';
    if (prefixe && type.startsWith('text/html')) {
      const html = Buffer.from(Suivi.injecter(fs.readFileSync(fichier, 'utf8'), prefixe));
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': html.length, 'Cache-Control': 'no-cache',
        'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff' });
      return res.end(req.method === 'HEAD' ? undefined : html);
    }
    const st = fs.statSync(fichier);
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Cache-Control': 'no-cache',
      'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff' });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(fichier).pipe(res);
  }

  function entetesAmont(req, port, prefixe, longueur) {
    const sauts = new Set(SAUT);
    for (const t of String(req.headers.connection || '').split(',')) if (t.trim()) sauts.add(t.trim().toLowerCase());
    const h = {};
    for (const [k, v] of Object.entries(req.headers)) {
      const n = k.toLowerCase();
      if (sauts.has(n) || n === 'host' || n === 'content-length') continue;
      h[n] = v;
    }
    h.host = '127.0.0.1:' + port;
    h['x-forwarded-prefix'] = prefixe;
    if (!h['x-forwarded-proto']) h['x-forwarded-proto'] = 'https';
    // Le serveur du projet voit l'hôte local : une page servie par ce même lien public envoie pourtant
    // l'origine publique, et une vérification d'origine du projet la refusait (403 « origine non autorisée »).
    // Seule l'origine publique exacte de cette requête est traduite en origine locale ; les autres sites
    // gardent la leur et restent refusés par le projet.
    const hotePublic = typeof req.headers.host === 'string' && /^[a-z0-9.-]{1,253}(:\d{1,5})?$/i.test(req.headers.host) ? req.headers.host.toLowerCase() : '';
    if (hotePublic) {
      const publique = (h['x-forwarded-proto'] === 'http' ? 'http' : 'https') + '://' + hotePublic;
      const locale = 'http://127.0.0.1:' + port;
      h['x-forwarded-host'] = hotePublic;
      if (typeof h.origin === 'string' && h.origin.toLowerCase() === publique) h.origin = locale;
      if (typeof h.referer === 'string' && h.referer.toLowerCase().startsWith(publique + '/')) h.referer = locale + h.referer.slice(publique.length);
    }
    if (longueur > 0 || !['GET', 'HEAD', 'OPTIONS', 'DELETE'].includes(req.method)) h['content-length'] = String(longueur);
    return h;
  }

  // `public_` : page d'un site en production, vue sur le domaine de son propriétaire. Elle seule peut être indexée (D34) ;
  // un X-Robots-Tag posé par l'application y est respecté. Prototypes, adresse /a/<projet> et API restent hors des moteurs.
  function entetesAval(headers, prefixe, port, public_) {
    const sauts = new Set(SAUT);
    for (const t of String(headers.connection || '').split(',')) if (t.trim()) sauts.add(t.trim().toLowerCase());
    const h = {};
    for (const [k, v] of Object.entries(headers)) {
      const n = k.toLowerCase();
      if (sauts.has(n) || n === 'x-frame-options') continue;
      if (n === 'location' && typeof v === 'string') {
        let l = v.replace(new RegExp('^https?://(?:127\\.0\\.0\\.1|localhost):' + port + '(?=/|$)'), '');
        if (l === '') l = '/';
        h[n] = l.startsWith('/') && !l.startsWith('//') ? prefixe + l : l;
        continue;
      }
      if (n === 'set-cookie') {
        const liste = Array.isArray(v) ? v : [v];
        h[n] = liste.map((x) => String(x).replace(/;\s*path=\/(?=;|$)/i, '; Path=' + prefixe + '/'));
        continue;
      }
      h[n] = v;
    }
    if (!public_) h['x-robots-tag'] = 'noindex, nofollow';
    return h;
  }

  async function relayer(req, res, pid, prefixe, reste) {
    let corps;
    try { corps = await lireCorps(req); } catch (e) {
      if (e.code === 413) return page(res, 413, 'Requete trop volumineuse', '<p>Le corps de la requete depasse 1 Mo.</p>', Object.assign({ Connection: 'close' }, c.production ? CORS : {}));
      throw e;
    }
    let runtime;
    try { runtime = await assurer(pid); } catch (e) {
      if (e instanceof Introuvable) return page(res, 404, 'Prototype introuvable', '<p>Ce lien ne correspond a aucun prototype.</p>', c.production ? CORS : undefined);
      if (e instanceof Sature) return page(res, 503, 'Prototypes occupes', '<p>Trop de prototypes tournent en ce moment. Reessayez dans une minute.</p>');
      if (e instanceof VersionIndisponible) return page(res, 409, 'Version validée indisponible', '<p>Le projet a changé depuis sa validation. Validez de nouveau le prototype dans Mon Dev.</p>', CORS);
      // Site sans back-end (projet Front-end) : le prototype sert ses fichiers statiques, avec la bannière DÉMO.
      if (!c.production && e instanceof ErreurDemarrage && e.message === 'point d entree serveur introuvable' && (req.method === 'GET' || req.method === 'HEAD')) {
        const fichier = fichierStatique(path.join(c.racine, pid, 'app'), reste.split('?')[0]);
        if (fichier) return servirFichier(req, res, fichier, prefixe);
        return page(res, 404, 'Page introuvable', '<p>Cette page n’existe pas dans le prototype.</p>');
      }
      const journal = e instanceof ErreurDemarrage ? e.journal : '';
      if (c.production) return page(res, 502, 'Service momentanément indisponible', '<p>Le back-end de ce projet n’a pas pu démarrer.</p>', CORS);
      return page(res, 502, 'Le prototype n’a pas pu démarrer',
        '<p>' + echapper(e.message || 'erreur de demarrage') + '. Dernieres lignes du journal du serveur :</p><pre>' +
        echapper(journal || '(journal vide)') + '</pre>');
    }
    runtime.dernier = Date.now();
    runtime.requetes += 1;
    let fini = false;
    const finir = () => { if (!fini) { fini = true; runtime.requetes -= 1; runtime.dernier = Date.now(); } };
    res.once('close', finir);
    const amont = http.request({ ...runtime.cible, method: req.method, path: reste,
      headers: entetesAmont(req, runtime.port, prefixe, corps.length), timeout: 60000 }, (r) => {
      if (!c.production && r.statusCode === 404 && (req.method === 'GET' || req.method === 'HEAD')) {
        const fichier = fichierStatique(runtime.app, reste.split('?')[0]);
        if (fichier) { r.resume(); return servirFichier(req, res, fichier, prefixe); }
      }
      const aval = Object.assign(entetesAval(r.headers, prefixe, runtime.port, c.production && prefixe === '' && !/^\/+api(?:[/?]|$)/i.test(reste)), c.production ? CORS : {});
      // Prototype (pas la production) : la fenêtre de remarques du client est ajoutée aux pages HTML non compressées.
      if (!c.production && req.method === 'GET' && /^text\/html/i.test(String(r.headers['content-type'] || '')) && !r.headers['content-encoding']) {
        const morceaux = []; let total = 0;
        r.on('data', (d) => { total += d.length; if (total <= 4 * 1024 * 1024) morceaux.push(d); });
        r.on('end', () => {
          const corpsHtml = total <= 4 * 1024 * 1024 ? Buffer.from(Suivi.injecter(Buffer.concat(morceaux).toString('utf8'), prefixe)) : null;
          if (!corpsHtml) { res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Page trop volumineuse.'); }
          delete aval['content-length']; aval['content-length'] = String(corpsHtml.length);
          res.writeHead(r.statusCode || 200, aval); res.end(corpsHtml);
        });
        return;
      }
      res.writeHead(r.statusCode || 502, aval);
      r.pipe(res);
    });
    amont.on('timeout', () => amont.destroy(new Error('delai')));
    amont.on('error', () => {
      if (!res.headersSent && c.production) {
        page(res, 502, 'Service momentanément indisponible', '<p>Le back-end de ce projet ne répond pas.</p>', CORS);
      } else if (!res.headersSent) {
        page(res, 502, 'Le prototype ne répond pas', '<p>Le serveur du projet ne repond pas. Rechargez la page.</p><pre>' +
          echapper(dernieresLignes(path.join(c.racine, pid, 'app.log'), 40) || '(journal vide)') + '</pre>');
      } else res.destroy();
    });
    amont.end(corps);
  }

  function gererProduction(req, res, chemin, requete) {
    if (chemin === '/') return page(res, 200, 'API Mon Dev Z12', '<p>Back-ends de production des projets Mon Dev Z12.</p>');
    const m = ROUTE_PROD.exec(chemin);
    if (!m || !teteValidee(m[1])) return page(res, 404, 'Projet introuvable', '<p>Aucun projet de production a cette adresse.</p>', CORS);
    // Domaine du client (vhost nginx géré par mondev-domaines) : nginx retire /a/<projet> et pose X-Mondev-Domaine: 1.
    // Les adresses renvoyées au navigateur (redirections, cookies, script injecté) sont alors à la racine du domaine.
    // Le vhost api.z12labs.cloud efface cet en-tête ; un en-tête forgé ne change que les réponses de son auteur.
    const prefixe = req.headers['x-mondev-domaine'] === '1' ? '' : '/a/' + m[1];
    if (req.method === 'OPTIONS') {
      res.writeHead(204, Object.assign({ 'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        // Authorization : les interfaces livrées (Vercel, autre hébergeur) appellent l'API avec un jeton « Bearer »
        // une fois connectées. Sans cet en-tête autorisé, le navigateur bloquait tout appel connecté (« le serveur
        // ne répond pas », salon sur Vercel, 23 déc. 2026). Pas de cookies entre origines : Allow-Origin reste « * ».
        'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization', 'Access-Control-Max-Age': '600', 'Cache-Control': 'no-store' }, CORS));
      return res.end();
    }
    relayer(req, res, m[1], prefixe, (m[2] || '/') + requete).catch(() => {
      if (!res.headersSent) page(res, 500, 'Erreur du service', '<p>Erreur inattendue du service.</p>', CORS);
      else res.destroy();
    });
  }

  function gerer(req, res) {
    const brut = req.url || '/';
    const i = brut.indexOf('?');
    const chemin = i >= 0 ? brut.slice(0, i) : brut;
    const requete = i >= 0 ? brut.slice(i) : '';
    if (c.production) return gererProduction(req, res, chemin, requete);
    if (chemin === '/') {
      return page(res, 200, 'Prototypes Mon Dev', '<p>Service de prototypes de Mon Dev Z12. Ouvrez le lien de votre prototype.</p>');
    }
    if (chemin.startsWith('/__admin/')) return administrer(req, res, chemin);
    const m = ROUTE.exec(chemin);
    if (!m || !PID.test(m[1])) return page(res, 404, 'Prototype introuvable', '<p>Ce lien ne correspond a aucun prototype.</p>');
    const s = cle();
    if (!s) return page(res, 503, 'Service indisponible', '<p>Le service de prototypes n’est pas configure.</p>');
    if (!jetonValide(s, m[1], m[2])) return page(res, 404, 'Prototype introuvable', '<p>Ce lien ne correspond a aucun prototype.</p>');
    const prefixe = '/p/' + m[1] + '/' + m[2];
    const statut = suivi.ouvrir(m[1]);
    if (statut === 'retire') return page(res, 410, 'Prototype retiré', '<p>Ce prototype n’est plus disponible.</p>');
    if (statut === 'expire') { nettoyer(); return page(res, 410, 'Prototype expiré', '<p>Ce lien a expiré. Demandez un nouveau lien à votre contact.</p>'); }
    if (m[3] === '/__mondev/remarques.js') {
      const js = Buffer.from(Suivi.scriptRemarques(prefixe));
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Content-Length': js.length, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      return res.end(js);
    }
    if (m[3] === '/__mondev/remarque') {
      if (req.method !== 'POST') return page(res, 405, 'Méthode refusée', '');
      lireCorps(req).then((b) => {
        let j; try { j = JSON.parse(b.toString('utf8')); } catch { j = null; }
        const r = j && suivi.ajouterRemarque(m[1], j.texte, j.nom, teteProjet(path.join(c.projets, m[1])));
        res.writeHead(r ? 201 : 422, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(r ? { ok: true } : { error: 'remarque' }));
      }).catch(() => { if (!res.headersSent) { res.writeHead(413); res.end(); } });
      return;
    }
    if (m[3] === undefined) {
      res.writeHead(301, { Location: prefixe + '/' + requete, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' });
      return res.end();
    }
    relayer(req, res, m[1], prefixe, m[3] + requete).catch(() => {
      if (!res.headersSent) page(res, 500, 'Erreur du service', '<p>Erreur inattendue du service de prototypes.</p>');
      else res.destroy();
    });
  }

  // Administration signée (Mon Dev uniquement) : liste, prolonger, retirer, lire et marquer les remarques.
  function administrer(req, res, chemin) {
    const json = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
    if (!Suivi.signatureValide(cle(), req.method, chemin, req.headers['x-mondev-ts'], req.headers['x-mondev-admin'])) return json(404, { error: 'introuvable' });
    if (chemin === '/__admin/prototypes' && req.method === 'GET') return json(200, suivi.liste());
    const a = /^\/__admin\/(prolonger|retirer|remarques|importees)\/(p-\d{8}-\d{6}-[0-9a-f]{4})$/.exec(chemin);
    if (!a) return json(404, { error: 'introuvable' });
    if (a[1] === 'remarques' && req.method === 'GET') return json(200, suivi.remarques(a[2]));
    if (req.method !== 'POST') return json(405, { error: 'method' });
    if (a[1] === 'prolonger') return json(200, suivi.prolonger(a[2]));
    if (a[1] === 'retirer') { arreter(a[2]); fs.rmSync(path.join(c.racine, a[2]), { recursive: true, force: true }); return json(200, suivi.retirer(a[2])); }
    lireCorps(req).then((b) => {
      let j; try { j = JSON.parse(b.toString('utf8')); } catch { j = null; }
      json(200, suivi.marquerImportees(a[2], j && Array.isArray(j.ids) ? j.ids : []));
    }).catch(() => json(413, { error: 'corps' }));
  }

  const serveur = http.createServer(gerer);
  serveur.requestTimeout = 120000;
  const minuterie = setInterval(() => moissonner(), c.reaper);
  minuterie.unref();
  serveur.on('close', () => { clearInterval(minuterie); arreterTout(); });
  return { serveur, actifs, moissonner, arreterTout, assurer, argumentsBwrap, config: c };
}

if (require.main === module) {
  const svc = creerService();
  const sock = svc.config.socket;
  try { fs.unlinkSync(sock); } catch { /* pas de socket precedent */ }
  svc.serveur.listen(sock, () => fs.chmodSync(sock, 0o660));
  const fin = () => {
    svc.arreterTout();
    svc.serveur.close();
    try { fs.unlinkSync(sock); } catch { /* deja retire */ }
    setTimeout(() => process.exit(0), 500).unref();
  };
  process.on('SIGTERM', fin);
  process.on('SIGINT', fin);
}

module.exports = { creerService, config, jeton, jetonValide, fichierStatique, pointEntree, teteProjet, teteConstruite, copierProjet, copierCommit, echapper };
