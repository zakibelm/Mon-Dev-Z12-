const http = require('http');
const fs = require('fs');
const path = require('path');
let Roles;
try { Roles = require('./roles.js'); } catch (e) { Roles = require('../web/roles.js'); }
const FILE = process.env.MONDEV_SETTINGS || '/var/lib/mondev/settings.json';
const PORT = Number(process.env.PORT) || 8810;
const SOCK = process.env.MONDEV_SOCKET || '/run/mondev-api/api.sock';
const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const validMode = (mode) => typeof mode === 'string' && hasOwn(Roles.MODES, mode);
const validTesteur = (testeur) => testeur === 'claude' || testeur === 'codex';
function readSettings() {
  try {
    const j = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (j && typeof j === 'object' && !Array.isArray(j)) return j;
  } catch (e) {
    if (!(e instanceof SyntaxError) && e.code !== 'ENOENT') throw e;
  }
  return {};
}
function read() {
  let j;
  try { j = readSettings(); } catch (e) { j = {}; }
  return {
    mode: validMode(j.roles_mode) ? j.roles_mode : Roles.DEFAULT,
    testeur: validTesteur(j.testeur) ? j.testeur : 'claude'
  };
}
function write(j) {
  const t = FILE + '.tmp';
  fs.writeFileSync(t, JSON.stringify({ ...readSettings(), ...j }));
  fs.renameSync(t, FILE);
}
function send(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function readSubs() {
  const none = { claude: null, chatgpt: null, updated: null };
  try {
    const j = JSON.parse(fs.readFileSync(process.env.MONDEV_SUBS || '/var/lib/mondev/subscriptions.json', 'utf8'));
    const b = (v) => typeof v === 'boolean';
    if (!j || !b(j.claude) || !b(j.chatgpt) || typeof j.updated !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(j.updated)) return none;
    return { claude: j.claude, chatgpt: j.chatgpt, updated: j.updated };
  } catch (e) { return none; }
}
function readConso() {
  // Consommation estimée par ccusage (agrégats seulement), écrite par mondev-conso.
  const none = { disponible: false, estimation: true };
  try {
    const f = process.env.MONDEV_CONSO || '/var/lib/mondev/conso.json';
    const st = fs.statSync(f);
    if (!st.isFile() || st.size > 65536) return none;
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (!j || j.estimation !== true || typeof j.maj !== 'string' || !ISO.test(j.maj)) return none;
    const outil = (o) => (o && typeof o === 'object' && o.aujourdhui && o.trente_jours) ? o : null;
    return { disponible: true, estimation: true, source: String(j.source || ''), maj: j.maj, note: String(j.note || ''),
      taux_usd_cad: typeof j.taux_usd_cad === 'number' ? j.taux_usd_cad : null, claude: outil(j.claude), codex: outil(j.codex) };
  } catch (e) { return none; }
}
const PROVIDERS = ['chatgpt', 'claude'];
const CODE_RE = /^[A-Za-z0-9_#-]{10,200}$/;
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/;
const LSTATES = ['demarrage', 'attente', 'attente_code', 'verification', 'connecte', 'echec', 'expire', 'deja_connecte', 'trop_tot'];
const ACTIVE = ['demarrage', 'attente', 'attente_code', 'verification'];
function readLogin(prov) {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(process.env.MONDEV_LOGIN_DIR || '/var/lib/mondev-login', 'login-' + prov + '.json'), 'utf8'));
    if (!j || typeof j.state !== 'string' || !LSTATES.includes(j.state)) return { state: 'aucune' };
    const o = { state: j.state };
    if (typeof j.url === 'string' && /^https:\/\/[^\s"'<>]{1,2040}$/.test(j.url)) o.url = j.url;
    if (typeof j.code === 'string' && /^[A-Z0-9-]{4,20}$/.test(j.code)) o.code = j.code;
    if (typeof j.expires === 'string' && ISO.test(j.expires)) o.expires = j.expires;
    return o;
  } catch (e) { return { state: 'aucune' }; }
}
function writeReq(obj) {
  const f = process.env.MONDEV_LOGIN_REQ || '/var/lib/mondev/login-request.json';
  const t = f + '.tmp';
  fs.writeFileSync(t, JSON.stringify(obj), { mode: 0o640 });
  fs.renameSync(t, f);
}
function readCredit() {
  const out = { claude: { epuise: false, depuis: null, prochain_essai: null }, chatgpt: { epuise: false, depuis: null, prochain_essai: null }, connu: false };
  try {
    const f = process.env.MONDEV_CREDIT || '/var/lib/mondev/credit.json';
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const p of ['claude', 'chatgpt']) {
      const o = j && j[p];
      if (o && o.epuise === true) {
        out[p] = { epuise: true, depuis: typeof o.depuis === 'string' && ISO.test(o.depuis) ? o.depuis : null, prochain_essai: typeof o.prochain_essai === 'string' && ISO.test(o.prochain_essai) ? o.prochain_essai : null };
      }
    }
    if (typeof j.updated === 'string' && ISO.test(j.updated) && Date.now() - Date.parse(j.updated) < 600000) out.connu = true;
  } catch (e) { /* etat inconnu */ }
  return out;
}
function writeCreditReq(obj) {
  const f = process.env.MONDEV_CREDIT_REQ || '/var/lib/mondev/credit-reset-request.json';
  const t = f + '.tmp';
  fs.writeFileSync(t, JSON.stringify(obj), { mode: 0o640 });
  fs.renameSync(t, f);
}
function blockedProjectSegment(name) {
  const part = name.toLowerCase();
  return ['.git', 'node_modules', '.env', '.npmrc', '.netrc', '_netrc',
          '.htpasswd', 'auth.json', 'id_rsa', 'id_ed25519'].includes(part) ||
    part.startsWith('.env.') || /\.(?:env|pem|key|p12|pfx)$/.test(part);
}
const PID = /^p-\d{8}-\d{6}-[0-9a-f]{4}$/;
const TETAT = ['plan_pret', 'revue_desactivee', 'pause', 'revue_en_cours', 'correction_en_cours', 'correction_echec', 'revue_terminee', 'revue_echec', 'construction_en_cours', 'construit', 'construction_echec'];
function cleanQ(a) {
  if (!Array.isArray(a)) return [];
  return a.slice(0, 5).filter((q) => q && typeof q === 'object').map((q) => ({ id: typeof q.id === 'string' ? q.id.slice(0, 20) : '', q: typeof q.q === 'string' ? q.q.slice(0, 200) : '', options: Array.isArray(q.options) ? q.options.slice(0, 4).map((x) => String(x).slice(0, 120)) : [], defaut: Number.isInteger(q.defaut) ? q.defaut : 0 })).filter((q) => q.options.length >= 2);
}
function projectionActivite(a) {
  const labels = {testeur:'Préparation des tests indépendants', construction:'Construction de la solution',
                  verification:'Vérification des preuves', correction:'Correction de la solution',
                  relecture:'Relecture du diff par l’auditeur'};
  const between = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  if (!a || typeof a !== 'object' || Array.isArray(a) || !Object.hasOwn(labels, a.etape) ||
      a.nom_etape !== labels[a.etape] || !between(a.sur, 1, 3) || !between(a.numero, 1, a.sur) ||
      a.tours_max !== 3 || !between(a.tour, 1, 3) || !between(a.attendu_secondes, 1, 7200) ||
      typeof a.depuis !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(a.depuis) ||
      !Number.isFinite(Date.parse(a.depuis))) return null;
  const {etape, nom_etape, numero, sur, tour, tours_max, depuis, attendu_secondes} = a;
  return {etape, nom_etape, numero, sur, tour, tours_max, depuis, attendu_secondes};
}
// Fichiers sensibles touchés par un tour : avertissement, l'utilisateur accepte ou refuse.
function projectionSensibles(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x) || !Array.isArray(x.fichiers)) return null;
  const fichiers = x.fichiers.slice(0, 30).filter((f) => f && typeof f.chemin === 'string' &&
    ['secret', 'deploiement'].includes(f.type) && ['A', 'M', 'D'].includes(f.etat))
    .map((f) => ({ chemin: f.chemin.slice(0, 200), type: f.type, etat: f.etat }));
  if (!fichiers.length) return null;
  const decision = ['acceptee', 'refusee'].includes(x.decision) ? x.decision : null;
  const total = Number.isInteger(x.total) && x.total >= fichiers.length ? Math.min(x.total, 9999) : fichiers.length;
  const out = { fichiers, total, decision };
  if (decision === 'refusee' && Array.isArray(x.non_restaures)) {
    out.non_restaures = x.non_restaures.filter((c) => typeof c === 'string').slice(0, 30).map((c) => c.slice(0, 200));
  }
  return out;
}
// Relecture du diff par l'auditeur (avis, non bloquant).
function projectionRelecture(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x) || !['terminee', 'echec', 'non_lancee'].includes(x.statut)) return null;
  const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : null);
  const out = { statut: x.statut, auditeur: s(x.auditeur, 20), date: s(x.date, 20), motif: s(x.motif, 200),
    relancable: typeof x.base === 'string' && /^[0-9a-f]{40}$/.test(x.base) };
  if (x.statut === 'terminee' && ['APPROVED', 'REVISE', 'BLOCKED'].includes(x.verdict)) {
    out.verdict = x.verdict;
    out.resume = s(x.resume, 600);
    out.remarques = Array.isArray(x.remarques) ? x.remarques.slice(0, 10).map((r) => ({
      id: s(r && r.id, 40), gravite: s(r && r.gravite, 20), fichier: s(r && r.fichier, 200),
      constat: s(r && r.constat, 400), correctif: s(r && r.correctif, 400) })) : [];
  }
  return out;
}
const FAILURE_ACTIONS = {
  git_etat_illisible: 'Faire vérifier le dépôt Git avant de relancer.',
  correction_sans_changement: 'Consulter la preuve conservée. La correction compte dans la limite de trois tours.',
  banc_indisponible: 'Faire vérifier le banc avant de relancer la construction.',
  secrets_detectes: 'Vérifier les accès et retirer les valeurs sensibles avant de relancer.',
  preuves_delai: 'Examiner le test indiqué et les opérations qu’il attend.',
  preuves_rapport_incomplet: 'Consulter le bilan et vérifier le banc avant de relancer.',
  preuves_delai_identite_absente: 'Vérifier le démarrage du juge et les traces avant de relancer.',
  preuves_figees_echec: 'Vérifier les règles du plan citées par les tests indépendants.',
  preuves_projet_echec: 'Consulter les contrôles en échec et corriger le projet.',
};

// Contrôles du banc Full stack (page, contrat, API, démarrage, interface vivante).
const BILAN_FULLSTACK = ['nonempty','html','refs','filler','contract','api','smoke','interface'];
const BILAN_CONTROLES = ['tests','frozen','secrets', ...BILAN_FULLSTACK];
function projectionMotif(m) {
  if (typeof m !== 'string') return null;
  const t = m.slice(0, 1000).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  return t.length > 160 ? t.slice(0, 159).trimEnd() + '…' : t;
}
function projectionBilan(entries) {
  if (!Array.isArray(entries)) return null;
  const result = [];
  const seen = new Set();
  const fields = ['tests','pass','fail','cancelled','skipped','todo','fichiers','alertes'];
  for (const b of entries.slice(0, 16)) {
    if (!b || typeof b !== 'object' || Array.isArray(b) || !BILAN_CONTROLES.includes(b.controle) ||
        seen.has(b.controle) || !['pass','warning','fail','error'].includes(b.statut) ||
        !b.compteurs || typeof b.compteurs !== 'object' || Array.isArray(b.compteurs)) continue;
    const compteurs = {};
    for (const k of fields) {
      const n = b.compteurs[k];
      if (Number.isInteger(n) && n >= 0 && n <= 1000000) compteurs[k] = n;
    }
    const item = {controle:b.controle, statut:b.statut, compteurs};
    if (['fail','error'].includes(b.statut) && Array.isArray(b.references)) {
      item.references = [...new Set(b.references.slice(0, 16).filter((r) =>
        typeof r === 'string' && r.length <= 40 && /^[A-Z]+-[0-9]{2,3}$/.test(r)))].slice(0, 8);
    }
    const motif = ['fail','error'].includes(b.statut) && BILAN_FULLSTACK.includes(b.controle) ? projectionMotif(b.motif) : null;
    if (motif) item.motif = motif;
    seen.add(b.controle);
    result.push(item);
  }
  return result;
}
const { execFile } = require('node:child_process');
const { createHash } = require('node:crypto');
const { tmpdir } = require('node:os');
const { pipeline } = require('node:stream/promises');
const { promisify, TextDecoder } = require('node:util');
const { crc32 } = require('node:zlib');
const gitExec = promisify(execFile);
const mib = 1024 * 1024;
const zipExcluded = new Set([
  '.git', '.claude', '.codex', '.github', 'node_modules', '__pycache__', 'outils-front',
  'bac-a-sable', 'sorties', 'artifacts', 'coverage', 'plan.md', 'agents.md', 'claude.md',
  'conformite.test.js', 'conformite.test.js.sha256', 'tracabilite.json', 'manifeste.json',
  'report.json', 'result.json', 'prompt.txt', 'reply.txt', '.npmrc', '.netrc',
]);
const zipErrors = { 404: 'introuvable', 409: 'non_livrable', 413: 'limite',
                    429: 'saturation', 503: 'indisponible' };
const gitEnv = { PATH: '/usr/bin:/bin', LANG: 'C', GIT_CONFIG_NOSYSTEM: '1',
                 GIT_CONFIG_GLOBAL: '/dev/null', GIT_OPTIONAL_LOCKS: '0',
                 GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' };
let zipInFlight = 0;
class ZipRefusal extends Error {
  constructor(status) { super(zipErrors[status]); this.status = status; }
}
function readZipRequest() {
  try {
    return JSON.parse(fs.readFileSync(process.env.MONDEV_TURN_REQ ||
      '/var/lib/mondev/turn-request.json', 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}
function zipEligible(p, queued) {
  if (!p || p.mode_eff !== 'code' || p.etat !== 'construit' || p.phase !== 'complet' ||
      p.activite != null || (queued && queued.id === p.id) || !Array.isArray(p.bilan) ||
      typeof p.preuves !== 'string' || !p.preuves) return false;
  const seen = new Set();
  for (const b of p.bilan) {
    if (!b || !['tests', 'frozen', 'secrets'].includes(b.controle) || seen.has(b.controle) ||
        !['pass', 'warning'].includes(b.statut) ||
        (b.compteurs && (b.compteurs.fail > 0 || b.compteurs.cancelled > 0 ||
          (b.controle === 'secrets' && b.compteurs.alertes > 0)))) return false;
    if (b.controle === 'secrets' && b.statut !== 'pass') return false;
    seen.add(b.controle);
  }
  return seen.has('tests') && seen.has('secrets');
}
function assertZipEligible(pid) {
  const state = JSON.parse(fs.readFileSync(process.env.MONDEV_TURNS ||
    '/var/lib/mondev-turns/turns.json', 'utf8'));
  const matches = state.projets.filter((p) => p && p.id === pid);
  if (matches.length === 0) throw new ZipRefusal(404);
  if (matches.length !== 1) throw new ZipRefusal(503);
  if (!zipEligible(matches[0], readZipRequest())) throw new ZipRefusal(409);
}
function decodeGit(data) {
  return new TextDecoder('utf-8', { fatal: true }).decode(data);
}
function zipEntryParts(name, paths) {
  const parts = name.split('/');
  if (Buffer.byteLength(name) > 240 || parts.length > 12) throw new ZipRefusal(413);
  if (parts.some((p) => !p || p === '.' || p === '..' || /[. ]$/.test(p) ||
      /[\\:*?"<>|\p{C}]/u.test(p) || /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(p))) {
    throw new ZipRefusal(409);
  }
  for (let n = 1; n <= parts.length; n++) {
    const prefix = parts.slice(0, n).join('/');
    const key = prefix.normalize('NFC').toUpperCase().toLowerCase();
    const previous = paths.get(key);
    if (previous && (n === parts.length || previous !== prefix)) throw new ZipRefusal(409);
    paths.set(key, prefix);
  }
  return parts;
}
function zipExcludedPart(name) {
  const part = name.toLowerCase();
  return zipExcluded.has(part) || blockedProjectSegment(part) || part.endsWith('.log');
}
function gitRead(root, signal, ...args) {
  return gitExec('/usr/bin/git', ['--no-pager', '--no-replace-objects',
    '-c', 'safe.directory=' + root, '-c', 'core.fsmonitor=false',
    '-c', 'core.hooksPath=/dev/null', '-c', 'protocol.allow=never', '-C', root,
    '--git-dir=' + path.join(root, '.git'), '--work-tree=' + root, ...args],
  { env: gitEnv, signal, encoding: 'buffer', maxBuffer: 17 * mib }).then((r) => r.stdout);
}
async function checkRepository(root) {
  if (!(await fs.promises.lstat(root)).isDirectory() || await fs.promises.realpath(root) !== root) {
    throw new ZipRefusal(409);
  }
  for (const entry of ['.git', '.git/objects', '.git/objects/info']) {
    if (!(await fs.promises.lstat(path.join(root, entry))).isDirectory()) throw new ZipRefusal(503);
  }
  for (const entry of ['.git/commondir', '.git/objects/info/alternates', '.git/objects/info/http-alternates']) {
    try {
      await fs.promises.lstat(path.join(root, entry));
    } catch (err) {
      if (err.code === 'ENOENT') continue;
      throw err;
    }
    throw new ZipRefusal(503);
  }
}
async function gitHead(root, signal) {
  const head = decodeGit(await gitRead(root, signal, 'rev-parse', '--verify', 'HEAD^{commit}')).trim();
  if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(head)) throw new ZipRefusal(503);
  return head;
}
async function readTree(root, head, signal) {
  const entries = [];
  const paths = new Map();
  let total = 0;
  let count = 0;
  let inspected = 0;
  for (const row of decodeGit(await gitRead(root, signal, 'ls-tree', '-r', '-z', '-l', head, '--'))
    .split('\0').filter(Boolean)) {
    const m = /^(100644|100755) blob ([a-f0-9]{40}|[a-f0-9]{64}) +([0-9]+)\t([\s\S]+)$/.exec(row);
    if (!m) throw new ZipRefusal(409);
    const [, mode, oid, size, name] = m;
    const parts = zipEntryParts(name, paths);
    const include = !parts.some(zipExcludedPart);
    const bytes = Number(size);
    inspected += bytes;
    if (entries.length >= 5000 || inspected > 128 * mib) throw new ZipRefusal(413);
    if (include) {
      count += 1;
      total += bytes;
      if (count > 500 || bytes > 16 * mib || total > 50 * mib) throw new ZipRefusal(413);
    }
    entries.push({ mode, oid, bytes, name, parts, include });
  }
  if (!count) throw new ZipRefusal(409);
  return entries;
}
function blobHash(oid, bytes) {
  return createHash(oid.length === 40 ? 'sha1' : 'sha256').update('blob ' + bytes + '\0');
}
async function checkWorkingFile(root, entry, signal) {
  const { O_RDONLY, O_NOFOLLOW, O_DIRECTORY, O_NONBLOCK } = fs.constants;
  const handles = [];
  const [leaf] = entry.parts.slice(-1);
  try {
    let parent = await fs.promises.open(root, O_RDONLY | O_NOFOLLOW | O_DIRECTORY);
    handles.push(parent);
    for (const part of entry.parts.slice(0, -1)) {
      parent = await fs.promises.open('/proc/self/fd/' + parent.fd + '/' + part,
        O_RDONLY | O_NOFOLLOW | O_DIRECTORY);
      handles.push(parent);
    }
    const file = await fs.promises.open('/proc/self/fd/' + parent.fd + '/' + leaf,
      O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
    handles.push(file);
    const info = await file.stat({ bigint: true });
    if (!info.isFile() || info.size !== BigInt(entry.bytes) ||
        Boolean(info.mode & 0o100n) !== (entry.mode === '100755')) throw new ZipRefusal(409);
    const hash = blobHash(entry.oid, entry.bytes);
    const buffer = Buffer.allocUnsafe(65536);
    let remaining = entry.bytes;
    while (remaining) {
      signal.throwIfAborted();
      const { bytesRead } = await file.read(buffer, 0, Math.min(remaining, buffer.length));
      if (!bytesRead) throw new ZipRefusal(409);
      hash.update(buffer.subarray(0, bytesRead));
      remaining -= bytesRead;
    }
    const after = await file.stat({ bigint: true });
    if (info.size !== after.size || info.ctimeNs !== after.ctimeNs ||
        hash.digest('hex') !== entry.oid) throw new ZipRefusal(409);
  } catch (err) {
    if (['ENOENT', 'ELOOP', 'ENOTDIR'].includes(err.code)) throw new ZipRefusal(409);
    throw err;
  } finally {
    await Promise.all(handles.map((fd) => fd.close()));
  }
}
async function checkClean(root, entries, signal) {
  const index = decodeGit(await gitRead(root, signal, 'ls-files', '--stage', '-z', '--'))
    .split('\0').filter(Boolean);
  const expected = new Set(entries.map(({ mode, oid, name }) => mode + ' ' + oid + ' 0\t' + name));
  if (index.length !== expected.size || index.some((row) => !expected.delete(row)) ||
      (await gitRead(root, signal, 'ls-files', '--others', '--exclude-standard', '-z', '--')).length) {
    throw new ZipRefusal(409);
  }
  for (const entry of entries) await checkWorkingFile(root, entry, signal);
}
function zipHeader(name, size, crc, offset, mode, central) {
  const header = Buffer.alloc(central ? 46 : 30);
  header.writeUInt32LE(central ? 0x02014b50 : 0x04034b50, 0);
  const shift = central ? 2 : 0;
  if (central) header.writeUInt16LE(0x0314, 4);
  header.writeUInt16LE(20, 4 + shift);
  header.writeUInt16LE(0x0800, 6 + shift);
  header.writeUInt16LE(33, 12 + shift);
  header.writeUInt32LE(crc, 14 + shift);
  header.writeUInt32LE(size, 18 + shift);
  header.writeUInt32LE(size, 22 + shift);
  header.writeUInt16LE(name.length, 26 + shift);
  if (central) {
    header.writeUInt32LE((parseInt(mode, 8) * 65536) >>> 0, 38);
    header.writeUInt32LE(offset, 42);
  }
  return Buffer.concat([header, name]);
}
const zipSecretPatterns = [
  /-----BEGIN (?:[A-Z0-9]+ )?PRIVATE KEY-----/,
  /\b(?:sk-(?:ant-|proj-)?[A-Za-z0-9_-]{28,}|gh[pousr]_[A-Za-z0-9_]{30,}|github_pat_[A-Za-z0-9_]{40,}|AKIA[A-Z0-9]{16}|xox[baprs]-[A-Za-z0-9-]{20,}|rcp_[0-9a-f]{48})\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{15,}\b/,
  /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?):\/\/[^/\s:@]+:[^/\s@]+@/,
  /\b(?:password|mot[_-]?de[_-]?passe|api[_-]?key|client[_-]?secret|access[_-]?token|[A-Z0-9_]+_API_KEY)\b\s*[:=]\s*["'][^"'\n]{8,}["']/i,
];
async function writeZip(root, entries, destination, signal) {
  const output = await fs.promises.open(destination, 'wx', 0o600);
  const central = [];
  let offset = 0;
  async function write(data) {
    let written = 0;
    while (written < data.length) {
      signal.throwIfAborted();
      const { bytesWritten } = await output.write(data, written, data.length - written);
      if (!bytesWritten) throw new ZipRefusal(503);
      written += bytesWritten;
    }
    offset += data.length;
  }
  try {
    for (const e of entries.filter((entry) => entry.include)) {
      const blob = await gitRead(root, signal, 'cat-file', 'blob', e.oid);
      if (blob.length !== e.bytes || blobHash(e.oid, e.bytes).update(blob).digest('hex') !== e.oid) {
        throw new ZipRefusal(503);
      }
      const text = blob.toString('latin1');
      if (zipSecretPatterns.some((pattern) => pattern.test(text))) throw new ZipRefusal(409);
      const name = Buffer.from(e.name, 'utf8');
      const crc = crc32(blob);
      central.push(zipHeader(name, e.bytes, crc, offset, e.mode, true));
      await write(zipHeader(name, e.bytes, crc, offset, e.mode, false));
      await write(blob);
    }
    const start = offset;
    for (const record of central) await write(record);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(central.length, 8);
    end.writeUInt16LE(central.length, 10);
    end.writeUInt32LE(offset - start, 12);
    end.writeUInt32LE(start, 16);
    await write(end);
    return offset;
  } finally {
    await output.close();
  }
}
async function sendProjectZip(res, pid, checkOnly) {
  if (zipInFlight >= 4) return send(res, 429, { error: zipErrors[429] });
  zipInFlight += 1;
  const controller = new AbortController();
  const { signal } = controller;
  const cancel = () => controller.abort();
  const timeout = setTimeout(cancel, 30000);
  res.once('close', cancel);
  let temp;
  try {
    assertZipEligible(pid);
    const root = path.resolve(process.env.MONDEV_PROJECTS || '/srv/mondev-work/projects', pid);
    await checkRepository(root);
    const head = await gitHead(root, signal);
    const entries = await readTree(root, head, signal);
    await checkClean(root, entries, signal);
    temp = await fs.promises.mkdtemp(path.join(process.env.MONDEV_ZIP_TMP || tmpdir(), 'mondev-zip-'));
    await fs.promises.chmod(temp, 0o700);
    const destination = path.join(temp, 'download.zip');
    const length = await writeZip(root, entries, destination, signal);
    await checkClean(root, entries, signal);
    if (await gitHead(root, signal) !== head) throw new ZipRefusal(409);
    assertZipEligible(pid);
    signal.throwIfAborted();
    if (checkOnly) return send(res, 200, { zip_disponible: true });
    res.writeHead(200, {
      'Content-Type': 'application/zip', 'Content-Length': length,
      'Content-Disposition': 'attachment; filename="mondev-' + pid + '.zip"',
      'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
    });
    await pipeline(fs.createReadStream(destination), res, { signal });
  } catch (err) {
    if (!res.destroyed && !res.headersSent) {
      const status = err instanceof ZipRefusal ? err.status : 503;
      send(res, status, { error: zipErrors[status] });
    } else if (!res.destroyed) {
      res.destroy();
    }
  } finally {
    clearTimeout(timeout);
    res.off('close', cancel);
    try {
      if (temp) await fs.promises.rm(temp, { recursive: true, force: true });
    } finally {
      zipInFlight -= 1;
    }
  }
}

// Mission autonome : seulement ce que la carte affiche (statut, compteur, journal, rapport), bornes comprises.
function cleanMission(m) {
  if (!m || typeof m !== 'object') return null;
  const t = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  const liste = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string').slice(0, 20).map((x) => x.slice(0, 300)) : []);
  const r = m.rapport && typeof m.rapport === 'object' ? m.rapport : null;
  return { statut: t(m.statut, 20), etapes: Number.isInteger(m.etapes) ? m.etapes : 0, budget: Number.isInteger(m.budget) ? m.budget : 0,
    raison: t(m.raison, 300), debut: t(m.debut, 25), fin: t(m.fin, 25), journal: Array.isArray(m.journal) ? m.journal.slice(-8).map((l) => ({ texte: t(l && l.texte, 300) })) : [],
    rapport: r ? { verifie: liste(r.verifie), non_verifie: liste(r.non_verifie), points_faibles: liste(r.points_faibles), a_revoir: liste(r.a_revoir) } : null };
}

function readTurns() {
  const out = { projets: [] };
  try {
    const j = JSON.parse(fs.readFileSync(process.env.MONDEV_TURNS || '/var/lib/mondev-turns/turns.json', 'utf8'));
    if (!j || !Array.isArray(j.projets)) return out;
    let queued = null;
    let queueReadable = true;
    try { queued = readZipRequest(); } catch { queueReadable = false; }
    for (const o of j.projets.slice(-30)) {
      if (!o || typeof o.id !== 'string' || !PID.test(o.id) || !TETAT.includes(o.etat)) continue;
      const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : null);
      out.projets.push({ id: o.id, titre: s(o.titre, 60) || 'Projet', etat: o.etat, creee: s(o.creee, 20), message: s(o.message, 400) || '', statut: s(o.statut, 30), phase: s(o.phase, 20), variante: s(o.variante, 2), direction: (Number.isInteger(o.direction) ? o.direction : 0), mode: s(o.mode, 12), modeEff: s(o.mode_eff, 12), contrat: !!o.contrat, questions: cleanQ(o.questions), verdict: s(o.verdict, 20), approval: typeof o.approval === 'string' && o.approval.length > 0, tours_correction: Number.isInteger(o.tours_correction) ? o.tours_correction : 0, remarques_a_appliquer: Number.isInteger(o.remarques_a_appliquer) && o.remarques_a_appliquer > 0 ? Math.min(o.remarques_a_appliquer, 99) : 0, reprise: o.reprise === true, reserves_acceptees: Array.isArray(o.reserves_acceptees) ? o.reserves_acceptees.filter((x) => typeof x === 'string').slice(0, 10).map((x) => x.slice(0, 40)) : [], resume: s(o.resume, 600), remarques: Array.isArray(o.remarques) ? o.remarques.slice(0, 10).map((x) => ({ id: s(x && x.id, 40), gravite: s(x && x.gravite, 20), constat: s(x && x.constat, 400), correctif: s(x && x.correctif, 400) })) : [],
        espace: o.espace === 'autonome' ? 'autonome' : 'supervise', dossier: s(o.dossier, 121) || '', debut: s(o.debut, 25), fin: s(o.fin, 25), mission: cleanMission(o.mission) });
      const projected = out.projets[out.projets.length - 1];
      projected.zip_disponible = queueReadable && zipEligible(o, queued);
      const lots = lireFile(o.id);
      if (lots.length) { projected.file = lots; if (typeof o.file_motif === 'string' && !projetOccupe(o)) projected.file_motif = s(o.file_motif, 200); }
      const activite = projectionActivite(o.activite);
      const bilan = projectionBilan(o.bilan);
      if (activite) projected.activite = activite;
      if (typeof o.diagnostic_echec === 'string' && Object.hasOwn(FAILURE_ACTIONS, o.diagnostic_echec)) {
        projected.diagnostic_echec = { code: o.diagnostic_echec, action: FAILURE_ACTIONS[o.diagnostic_echec] };
      }
      if (bilan !== null) {
        projected.bilan = bilan;
        projected.rapport_preuves = typeof o.preuves === 'string' && o.preuves.length > 0;
      }
      const sensibles = projectionSensibles(o.sensibles);
      if (sensibles) projected.sensibles = sensibles;
      const relecture = projectionRelecture(o.relecture);
      if (relecture) projected.relecture = relecture;
      const refus = o.dernier_refus;
      if (refus && typeof refus === 'object' && !Array.isArray(refus) &&
          typeof refus.date === 'string' && typeof refus.motif === 'string') {
        projected.dernier_refus = { date: s(refus.date, 32), motif: s(refus.motif, 400) };
      }
    }
  } catch (e) { /* aucun projet */ }
  return out;
}
function readTurnsRaw() {
  try {
    const j = JSON.parse(fs.readFileSync(process.env.MONDEV_TURNS || '/var/lib/mondev-turns/turns.json', 'utf8'));
    return j && Array.isArray(j.projets) ? j.projets : [];
  } catch (e) { return []; }
}
function projetBrut(pid) {
  const found = readTurnsRaw().filter((p) => p && typeof p === 'object' && p.id === pid);
  return found.length === 1 ? found[0] : null;
}
// File d'attente (D23) : un fichier par lot. L'API ajoute et retire ; l'orchestrateur prend le plus ancien.
const FILE_MAX = 20;
const LOT_RE = /^\d{13}-[0-9a-f]{8}$/;
function dossierFile(pid) { return path.join(process.env.MONDEV_FILE_DIR || '/var/lib/mondev/file-attente', pid); }
function lireFile(pid) {
  let noms;
  try { noms = fs.readdirSync(dossierFile(pid)).filter((n) => n.endsWith('.json') && LOT_RE.test(n.slice(0, -5))).sort(); } catch (e) { return []; }
  return noms.slice(0, FILE_MAX).map((n) => {
    let texte = '(illisible)';
    try { texte = String(JSON.parse(fs.readFileSync(path.join(dossierFile(pid), n), 'utf8')).text).trim().split('\n')[0].slice(0, 120); } catch (e) { /* lot illisible : reste retirable */ }
    return { id: n.slice(0, -5), texte };
  });
}
// Une construction déjà en cours pour ce projet : une seconde demande est refusée (409).
function projetOccupe(p) { return p.activite != null || (typeof p.etat === 'string' && /_en_cours$/.test(p.etat)); }
function projetEnCours(pid) {
  const p = projetBrut(pid);
  return !!p && projetOccupe(p);
}
// Lien secret du prototype vivant : jeton = 32 premiers hex de HMAC-SHA256(clé, pid).
function prototypeUrl(pid) {
  const p = projetBrut(pid);
  if (!p || ['fullstack', 'front'].indexOf(p.mode_eff) < 0) return null;
  let secret;
  try { secret = fs.readFileSync(process.env.MONDEV_PROTO_SECRET_FILE || '/etc/mondev/prototype.key', 'utf8').trim(); } catch (e) { return null; }
  if (!secret) return null;
  const token = require('node:crypto').createHmac('sha256', secret).update(pid).digest('hex').slice(0, 32);
  const base = (process.env.MONDEV_PROTO_BASE || 'https://prototype.z12labs.cloud').replace(/\/+$/, '');
  return base + '/p/' + pid + '/' + token + '/';
}
const PIECE_MAX = 2 * 1024 * 1024;
const PIECE_RE = /^[0-9a-f]{16}\.(?:png|jpg|webp)$/;
function piecesDir() { return process.env.MONDEV_PIECES_DIR || '/var/lib/mondev/pieces'; }
// Type d'image d'après ses premiers octets : 'png', 'jpg', 'webp', ou null.
function typeImage(b) {
  if (!Buffer.isBuffer(b) || b.length < 16) return null;
  if (b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.slice(0, 4).toString('latin1') === 'RIFF' && b.slice(8, 12).toString('latin1') === 'WEBP') return 'webp';
  return null;
}
// Feu vert au clic (23 déc. 2026) : le clic vaut feu vert pour ce passage (posé et retiré par l'orchestrateur).
// Seul l'interrupteur d'urgence /etc/mondev/turns-blocked refuse encore un passage.
function passagesBloques() { return fs.existsSync(process.env.MONDEV_TURNS_BLOCK || '/etc/mondev/turns-blocked'); }
function writeTurnReq(obj) {
  const f = process.env.MONDEV_TURN_REQ || '/var/lib/mondev/turn-request.json';
  if (fs.existsSync(f)) return false;
  const t = f + '.tmp';
  fs.writeFileSync(t, JSON.stringify(obj), { mode: 0o640 });
  fs.renameSync(t, f);
  return true;
}
let Publication;
try { Publication = require('./publication.cjs'); } catch (e) { Publication = null; }
// Dossier d'un projet : « Client » ou « Client/Sous-dossier » (même règle que ops/mondev-turn).
const DOSSIER_RE = /^[\p{L}\p{N}_ .'&-]{1,60}(?:\/[\p{L}\p{N}_ .'&-]{1,60})?$/u;
let N8n;
try { N8n = require('./n8n.cjs'); } catch (e) { N8n = null; }
let Prototypes;
try { Prototypes = require('./prototypes.cjs'); } catch (e) { Prototypes = null; }
let Historique;
try { Historique = require('./historique.cjs'); } catch (e) { Historique = null; }
function handler(allowWrite) {
  return (req, res) => {
    // Validation du prototype, export GitHub, déploiement Vercel (apps/server/publication.cjs).
    if (Publication && Publication.routes(req, res, allowWrite, send)) return;
    // Connexion à l'instance n8n : clé d'API et déclenchement de webhooks (apps/server/n8n.cjs).
    if (N8n && N8n.routes(req, res, allowWrite, send)) return;
    // Prototypes en cours : lien d'un mois, prolonger, retirer, remarques du client (apps/server/prototypes.cjs).
    if (Prototypes && Prototypes.routes(req, res, allowWrite, send, { projets: readTurnsRaw,
      ecrireNote: (pid, text) => writeTurnReq({ action: 'note', id: pid, text }) })) return;
    // Historique d'un projet : plan de départ, remarques du client, parcours, constat (apps/server/historique.cjs).
    if (Historique && Historique.routes(req, res, allowWrite, send, { projets: readTurnsRaw,
      remarques: (pid) => (Prototypes ? Prototypes.remarques(pid) : Promise.resolve([])),
      publication: (pid) => { try { const Pub = require('./publication.cjs'); return Pub.vueProjet(Pub.config(), pid); } catch (e) { return null; } } })) return;
    const lm = /^\/api\/subscriptions\/(chatgpt|claude)\/(login|start|code)$/.exec(req.url);
    if (lm) {
      const prov = lm[1], act = lm[2];
      if (act === 'login') return req.method === 'GET' ? send(res, 200, readLogin(prov)) : send(res, 405, { error: 'method' });
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (act === 'start') {
        if (readSubs()[prov] === true) return send(res, 409, { error: 'deja_connecte' });
        if (ACTIVE.includes(readLogin(prov).state)) return send(res, 409, { error: 'en_cours' });
        writeReq({ provider: prov, action: 'start' });
        return send(res, 202, { ok: true });
      }
      if (prov !== 'claude') return send(res, 404, { error: 'not_found' });
      if (!(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'json_required' });
      let b = '';
      req.on('data', (d) => { b += d; if (b.length > 1024) req.destroy(); });
      req.on('end', () => {
        let j;
        try { j = JSON.parse(b); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
        if (!j || typeof j.code !== 'string' || !CODE_RE.test(j.code)) return send(res, 422, { error: 'bad_code' });
        writeReq({ provider: 'claude', action: 'code', code: j.code });
        send(res, 202, { ok: true });
      });
      return;
    }
    if (req.url === '/api/credit') return req.method === 'GET' ? send(res, 200, readCredit()) : send(res, 405, { error: 'method' });
    const cm = /^\/api\/credit\/(chatgpt|claude)\/clear$/.exec(req.url);
    if (cm) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      writeCreditReq({ provider: cm[1] });
      return send(res, 202, { ok: true });
    }
    const zip = /^\/api\/projects\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/zip(\?controle=1)?$/.exec(req.url);
    if (zip) {
      if (req.method !== 'GET') return send(res, 405, { error: 'method' });
      void sendProjectZip(res, zip[1], Boolean(zip[2])).catch(() => {
        if (!res.destroyed) res.destroy();
      });
      return;
    }
    if (/^\/api\/projects\/[^/?]+\/zip(?:\?|$)/.test(req.url)) {
      return send(res, 404, { error: 'introuvable' });
    }
    const mf = /^\/api\/projects\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/(files|file)(\?.*)?$/.exec(req.url);
    if (mf) {
      if (req.method !== 'GET') return send(res, 405, { error: 'method' });
      const _fs = require('node:fs'), _p = require('node:path');
      const root = _p.join(process.env.MONDEV_PROJECTS || '/srv/mondev-work/projects', mf[1]);
      try {
        if (!_fs.lstatSync(root).isDirectory()) return send(res, 404, { error: 'introuvable' });
        if (mf[2] === 'files') {
          const out = [];
          const walk = (d, rel, depth) => {
            if (depth > 6) return;
            for (const e of _fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
              if (out.length >= 500) return;
              if (blockedProjectSegment(e.name) || e.isSymbolicLink()) continue;
              const r = rel ? rel + '/' + e.name : e.name;
              if (e.isDirectory()) walk(_p.join(d, e.name), r, depth + 1); else if (e.isFile()) out.push(r);
            }
          };
          walk(root, '', 0);
          return send(res, 200, { files: out });
        }
        const q = new URLSearchParams((mf[3] || '').slice(1)).get('path') || '';
        if (!q || q.length > 300 || q.split('/').some(function (x) { return x === '' || x === '..' || blockedProjectSegment(x); })) return send(res, 400, { error: 'path' });
        const fp = _p.join(root, q);
        const rp = _fs.realpathSync(fp);
        const resolvedRoot = _fs.realpathSync(root);
        if (!rp.startsWith(resolvedRoot + _p.sep) ||
            _p.relative(resolvedRoot, rp).split(_p.sep).some(blockedProjectSegment)) {
          return send(res, 400, { error: 'path' });
        }
        const st = _fs.statSync(rp);
        if (!st.isFile() || st.size > 200000) return send(res, 422, { error: 'fichier' });
        return send(res, 200, { path: q, content: _fs.readFileSync(rp, 'utf8') });
      } catch (e) { return send(res, 404, { error: 'introuvable' }); }
    }
    const proto = /^\/api\/projects\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/prototype$/.exec(req.url);
    if (proto) {
      if (req.method !== 'GET') return send(res, 405, { error: 'method' });
      // Lien secret : servi seulement sur le socket (derrière l'authentification nginx).
      if (!allowWrite) return send(res, 404, { error: 'introuvable' });
      const url = prototypeUrl(proto[1]);
      return url ? send(res, 200, { url }) : send(res, 404, { error: 'introuvable' });
    }
    if (req.url === '/api/turns') {
      if (req.method !== 'GET') return send(res, 405, { error: 'method' });
      // Liste redemandée toutes les quelques secondes par l'Atelier (84 Ko, 23 déc. 2026) : 304 si rien n'a changé.
      const corps = JSON.stringify(readTurns());
      const etag = '"' + createHash('sha256').update(corps).digest('hex').slice(0, 32) + '"';
      const recu = String(req.headers['if-none-match'] || '').split(',').map((x) => x.trim().replace(/^W\//, ''));
      if (recu.includes(etag)) { res.writeHead(304, { ETag: etag, 'Cache-Control': 'no-cache' }); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', ETag: etag });
      return res.end(corps);
    }
    if (req.url === '/api/turns/plan') {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (!(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'json_required' });
      let body = '';
      req.on('data', (d) => { body += d; if (body.length > 8192) req.destroy(); });
      req.on('end', () => {
        let j;
        try { j = JSON.parse(body); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
        if (!j || typeof j.text !== 'string' || !j.text.trim() || j.text.length > 4000) return send(res, 422, { error: 'bad_text' });
        const espace = j.espace === 'autonome' ? 'autonome' : 'supervise';
        const dossier = typeof j.dossier === 'string' ? j.dossier.split('/').map((s) => s.trim()).join('/') : '';
        if (dossier && (!DOSSIER_RE.test(dossier) || dossier.split('/').some((s) => !s || /^\.+$/.test(s)))) return send(res, 422, { error: 'bad_dossier' });
        const reqPlan = { action: 'plan', text: j.text, mode: ['auto', 'code', 'front', 'fullstack'].indexOf(j.mode) >= 0 ? j.mode : 'auto', espace };
        if (dossier) reqPlan.dossier = dossier;
        // Thème de couleurs (demandé à la création en Autonome) : texte court, sans balise ni caractère de contrôle.
        const theme = typeof j.theme === 'string' ? j.theme.trim() : '';
        if (theme && (theme.length > 200 || /[\u0000-\u001f\u007f<>`]/.test(theme))) return send(res, 422, { error: 'bad_theme' });
        if (espace === 'autonome' && !theme) return send(res, 422, { error: 'theme_requis' });
        if (theme) reqPlan.theme = theme;
        if (!writeTurnReq(reqPlan)) return send(res, 409, { error: 'busy' });
        send(res, 202, { ok: true });
      });
      return;
    }
    // Mission autonome : lancement (feu vert pour toute la mission) et arrêt (pris en compte à la fin de l'étape en cours).
    const tmi = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/(mission|mission-stop)$/.exec(req.url);
    if (tmi) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (tmi[2] === 'mission-stop') {
        const f = process.env.MONDEV_MISSION_STOP || path.join(path.dirname(process.env.MONDEV_TURN_REQ || '/var/lib/mondev/turn-request.json'), 'mission-stop');
        fs.writeFileSync(f, tmi[1] + '\n', { mode: 0o640 });
        writeTurnReq({ action: 'mission_stop', id: tmi[1] });
        return send(res, 202, { ok: true });
      }
      if (projetEnCours(tmi[1])) return send(res, 409, { error: 'en_cours' });
      if (!writeTurnReq({ action: 'mission', id: tmi[1] })) return send(res, 409, { error: 'busy' });
      return send(res, 202, { ok: true });
    }
    // Passage d'un projet dans l'autre espace (Supervisé / Autonome), seulement à la demande.
    const tes = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/espace$/.exec(req.url);
    if (tes) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      let eb = '';
      req.on('data', (d) => { eb += d; if (eb.length > 256) req.destroy(); });
      req.on('end', () => {
        let ej;
        try { ej = JSON.parse(eb); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
        if (!ej || ['supervise', 'autonome'].indexOf(ej.espace) < 0) return send(res, 422, { error: 'bad_espace' });
        if (projetEnCours(tes[1])) return send(res, 409, { error: 'en_cours' });
        if (!writeTurnReq({ action: 'espace', id: tes[1], espace: ej.espace })) return send(res, 409, { error: 'busy' });
        send(res, 202, { ok: true });
      });
      return;
    }
    const tmo = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/mode$/.exec(req.url);
if (tmo) {
if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
let mb = '';
req.on('data', (d) => { mb += d; if (mb.length > 512) req.destroy(); });
req.on('end', () => {
let mj;
try { mj = JSON.parse(mb); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
if (!mj || ['auto', 'code', 'front', 'fullstack'].indexOf(mj.mode) < 0) return send(res, 422, { error: 'bad_mode' });
if (!writeTurnReq({ action: 'mode', id: tmo[1], mode: mj.mode })) return send(res, 409, { error: 'busy' });
send(res, 202, { ok: true });
});
return;
}
const tch = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/choix$/.exec(req.url);
if (tch) {
if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
let mb = '';
req.on('data', (d) => { mb += d; if (mb.length > 512) req.destroy(); });
req.on('end', () => {
let mj;
try { mj = JSON.parse(mb); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
if (!mj || ['A', 'B'].indexOf(mj.variante) < 0) return send(res, 422, { error: 'bad_variante' });
if (!writeTurnReq({ action: 'choix', id: tch[1], variante: mj.variante })) return send(res, 409, { error: 'busy' });
send(res, 202, { ok: true });
});
return;
}
const tdi = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/direction$/.exec(req.url);
if (tdi) {
if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
let mb = '';
req.on('data', (d) => { mb += d; if (mb.length > 512) req.destroy(); });
req.on('end', () => {
let mj;
try { mj = JSON.parse(mb); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
if (!mj || !(Number.isInteger(mj.n) && mj.n >= 1 && mj.n <= 3)) return send(res, 422, { error: 'bad_n' });
if (!writeTurnReq({ action: 'direction', id: tdi[1], n: mj.n })) return send(res, 409, { error: 'busy' });
send(res, 202, { ok: true });
});
return;
}
// Image jointe à une remarque (logo, capture) : PNG, JPEG ou WebP, 2 Mo au plus, type vérifié sur les premiers
// octets (jamais sur l'extension ni le Content-Type seul). SVG refusé : il peut contenir du code.
const tpi = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/piece$/.exec(req.url);
if (tpi) {
  if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
  const parts = []; let taille = 0; let trop = false;
  // Au-delà de 2 Mo, le reste est lu sans être gardé (nginx coupe à 3 Mo), puis refus 413.
  req.on('data', (d) => { taille += d.length; if (taille > PIECE_MAX) { trop = true; parts.length = 0; } else parts.push(d); });
  req.on('end', () => {
    if (trop) return send(res, 413, { error: 'trop_grand' });
    const buf = Buffer.concat(parts);
    const ext = typeImage(buf);
    if (!ext) return send(res, 415, { error: 'type_image' });
    const nom = require('node:crypto').createHash('sha256').update(buf).digest('hex').slice(0, 16) + '.' + ext;
    try {
      const dir = path.join(piecesDir(), tpi[1]);
      fs.mkdirSync(dir, { recursive: true, mode: 0o750 });
      fs.writeFileSync(path.join(dir, nom), buf, { mode: 0o640 });
    } catch (e) { return send(res, 500, { error: 'ecriture' }); }
    send(res, 201, { fichier: nom, octets: buf.length });
  });
  return;
}
const tno = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/note$/.exec(req.url);
if (tno) {
if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
let mb = '';
req.on('data', (d) => { mb += d; if (mb.length > 4096) req.destroy(); });
req.on('end', () => {
let mj;
try { mj = JSON.parse(mb); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
if (!mj || typeof mj.text !== 'string' || !mj.text.trim() || mj.text.length > 3000) return send(res, 422, { error: 'bad_text' });
const pieces = Array.isArray(mj.pieces) ? mj.pieces : [];
if (pieces.length > 4 || pieces.some((x) => typeof x !== 'string' || !PIECE_RE.test(x) || !fs.existsSync(path.join(piecesDir(), tno[1], x)))) return send(res, 422, { error: 'bad_pieces' });
if (!writeTurnReq(Object.assign({ action: 'note', id: tno[1], text: mj.text }, pieces.length ? { pieces } : {}))) return send(res, 409, { error: 'busy' });
send(res, 202, { ok: true });
});
return;
}
// File d'attente : ajouter un lot (même pendant une étape) ou en retirer un.
const tfi = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/file(-retirer)?$/.exec(req.url);
if (tfi) {
  if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
  if (!(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'json_required' });
  let corps = '';
  req.on('data', (d) => { corps += d; if (corps.length > 8192) req.destroy(); });
  req.on('end', () => {
    let l;
    try { l = JSON.parse(corps); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
    const pid = tfi[1], dir = dossierFile(pid);
    if (!projetBrut(pid)) return send(res, 404, { error: 'introuvable' });
    if (tfi[2]) {
      if (!l || typeof l.lot !== 'string' || !LOT_RE.test(l.lot)) return send(res, 422, { error: 'bad_lot' });
      try { fs.unlinkSync(path.join(dir, l.lot + '.json')); } catch (e) { return send(res, 404, { error: 'deja_parti' }); }
    } else {
      if (!l || typeof l.text !== 'string' || !l.text.trim() || l.text.length > 3000) return send(res, 422, { error: 'bad_text' });
      const pieces = Array.isArray(l.pieces) ? l.pieces : [];
      if (pieces.length > 4 || pieces.some((x) => typeof x !== 'string' || !PIECE_RE.test(x) || !fs.existsSync(path.join(piecesDir(), pid, x)))) return send(res, 422, { error: 'bad_pieces' });
      if (lireFile(pid).length >= FILE_MAX) return send(res, 409, { error: 'file_pleine' });
      try {
        fs.mkdirSync(dir, { recursive: true, mode: 0o750 });
        const nom = Date.now() + '-' + require('node:crypto').randomBytes(4).toString('hex') + '.json';
        fs.writeFileSync(path.join(dir, nom + '.tmp'), JSON.stringify({ text: l.text, pieces }), { mode: 0o640 });
        fs.renameSync(path.join(dir, nom + '.tmp'), path.join(dir, nom));
      } catch (e) { return send(res, 500, { error: 'ecriture' }); }
    }
    writeTurnReq({ action: 'file', id: pid }); // réveil ; si une demande attend déjà, elle fera le même travail
    send(res, 202, { ok: true });
  });
  return;
}
const tm = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/review$/.exec(req.url);
    if (tm) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (!writeTurnReq({ action: 'review', id: tm[1] })) return send(res, 409, { error: 'busy' });
      return send(res, 202, { ok: true });
    }
    const tb = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/build$/.exec(req.url);
    if (tb) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (projetEnCours(tb[1])) return send(res, 409, { error: 'en_cours' });
      if (!writeTurnReq({ action: 'build', id: tb[1] })) return send(res, 409, { error: 'busy' });
      return send(res, 202, { ok: true });
    }
    const tab = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/accept-build$/.exec(req.url);
    if (tab) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (projetEnCours(tab[1])) return send(res, 409, { error: 'en_cours' });
      if (passagesBloques()) return send(res, 403, { error: 'turns_blocked' });
      if (!writeTurnReq({ action: 'accept_build', id: tab[1] })) return send(res, 409, { error: 'busy' });
      return send(res, 202, { ok: true });
    }
    const tsb = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/sensibles\/(accepter|refuser)$/.exec(req.url);
    if (tsb) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (projetEnCours(tsb[1])) return send(res, 409, { error: 'en_cours' });
      if (!writeTurnReq({ action: 'sensibles', id: tsb[1], decision: tsb[2] })) return send(res, 409, { error: 'busy' });
      return send(res, 202, { ok: true });
    }
    const trl = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/relecture$/.exec(req.url);
    if (trl) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (projetEnCours(trl[1])) return send(res, 409, { error: 'en_cours' });
      if (passagesBloques()) return send(res, 403, { error: 'turns_blocked' });
      if (!writeTurnReq({ action: 'relecture', id: trl[1] })) return send(res, 409, { error: 'busy' });
      return send(res, 202, { ok: true });
    }
    const tf = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/(front|front2|contrat)$/.exec(req.url);
    if (tf) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (!writeTurnReq({ action: tf[2], id: tf[1] })) return send(res, 409, { error: 'busy' });
      return send(res, 202, { ok: true });
    }
    const tc = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/clarify$/.exec(req.url);
    if (tc) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (!(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'json_required' });
      let cb = '';
      req.on('data', (d) => { cb += d; if (cb.length > 1024) req.destroy(); });
      req.on('end', () => {
        let cj; try { cj = JSON.parse(cb); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
        const pr = readTurns().projets.find((x) => x.id === tc[1]);
        if (!pr || !pr.questions.length || !cj || !Array.isArray(cj.answers) || cj.answers.length !== pr.questions.length) return send(res, 422, { error: 'bad_answers' });
        if (!cj.answers.every((a, i) => a === null || (Number.isInteger(a) && a >= 0 && a < pr.questions[i].options.length))) return send(res, 422, { error: 'bad_answers' });
        if (!writeTurnReq({ action: 'clarify', id: tc[1], answers: cj.answers })) return send(res, 409, { error: 'busy' });
        send(res, 202, { ok: true });
      });
      return;
    }
    const tr = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/resolve$/.exec(req.url);
    if (tr) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (passagesBloques()) return send(res, 403, { error: 'turns_blocked' });
      if (!writeTurnReq({ action: 'resolve', id: tr[1] })) return send(res, 409, { error: 'busy' });
      return send(res, 202, { ok: true });
    }
    const ta = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/apply$/.exec(req.url);
    if (ta) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (!writeTurnReq({ action: 'apply', id: ta[1] })) return send(res, 409, { error: 'busy' });
      return send(res, 202, { ok: true });
    }
    if (req.url === '/api/subscriptions') return req.method === 'GET' ? send(res, 200, readSubs()) : send(res, 405, { error: 'method' });
    if (req.url === '/api/conso') return req.method === 'GET' ? send(res, 200, readConso()) : send(res, 405, { error: 'method' });
    if (req.url !== '/api/settings/roles') return send(res, 404, { error: 'not_found' });
    if (req.method === 'GET') return send(res, 200, read());
    if (req.method === 'PUT' && allowWrite) {
      if (!(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'json_required' });
      let body = '';
      req.on('data', (d) => { body += d; if (body.length > 1024) req.destroy(); });
      req.on('end', () => {
        let j;
        try { j = JSON.parse(body); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
        if (!j || typeof j !== 'object' || Array.isArray(j)) return send(res, 422, { error: 'bad_mode' });
        const hasMode = hasOwn(j, 'mode');
        const hasTesteur = hasOwn(j, 'testeur');
        if ((!hasMode && !hasTesteur) || (hasMode && !validMode(j.mode))) return send(res, 422, { error: 'bad_mode' });
        if (hasTesteur && !validTesteur(j.testeur)) return send(res, 422, { error: 'bad_testeur' });
        const update = {};
        if (hasMode) update.roles_mode = j.mode;
        if (hasTesteur) update.testeur = j.testeur;
        try { write(update); } catch (e) { return send(res, 500, { error: 'settings_write_failed' }); }
        send(res, 200, read());
      });
      return;
    }
    send(res, 405, { error: 'method' });
  };
}
function makeServer(allowWrite) { return http.createServer(handler(allowWrite)); }
if (require.main === module) {
  makeServer(false).listen(PORT, '127.0.0.1');
  try { fs.unlinkSync(SOCK); } catch (e) {}
  makeServer(true).listen(SOCK, () => fs.chmodSync(SOCK, 0o660));
}
module.exports = { makeServer, typeImage };
