'use strict';
// Publication de production d'un projet Full stack validé (Mon Dev Z12).
//
// Flux : prototype construit -> « Valider le prototype » (fige le commit validé) ->
//   1. le back-end de production du projet tourne sur le VPS (service mondev-production,
//      SQLite propre au projet, jamais effacé par le prototype) ;
//   2. « Envoyer sur GitHub » crée un dépôt privé sur le compte du titulaire du jeton et y pousse
//      l'interface de production (sans mention de démo), reliée par défaut à l'API du VPS ;
//   3. « Déployer sur Vercel » publie la même interface, durable, sur Vercel.
//
// Les fournisseurs sont interchangeables : un dépôt (DEPOTS) et un hébergeur (HEBERGEURS)
// exposent la même petite interface. Ajouter GitLab ou Netlify = ajouter une entrée.
// Les jetons ne sont jamais renvoyés au navigateur ni écrits dans un journal.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const execFileP = promisify(execFile);
const PID = /^p-\d{8}-\d{6}-[0-9a-f]{4}$/;
const ISO = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const mib = 1024 * 1024;

function config(env) {
  const e = env || process.env;
  return {
    etat: e.MONDEV_PUB_DIR || '/var/lib/mondev-publication',
    projets: e.MONDEV_PROJECTS || '/srv/mondev-work/projects',
    turns: e.MONDEV_TURNS || '/var/lib/mondev-turns/turns.json',
    prodBase: (e.MONDEV_PROD_BASE || 'https://api.z12labs.cloud').replace(/\/+$/, ''),
    jetons: {
      github: e.GITHUB_TOKEN || e.MONDEV_GITHUB_TOKEN || '',
      vercel: e.VERCEL_TOKEN || e.MONDEV_VERCEL_TOKEN || '',
    },
    vercelEquipe: e.VERCEL_TEAM_ID || '',
  };
}

// ---------------------------------------------------------------- état sur disque
function lireJson(f, defaut) {
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return defaut; }
}
function ecrireJson(f, obj, mode) {
  const t = f + '.' + process.pid + '.tmp';
  fs.writeFileSync(t, JSON.stringify(obj, null, 2), { mode: mode || 0o640 });
  fs.chmodSync(t, mode || 0o640);
  fs.renameSync(t, f);
}

// Jetons : variable d'environnement (EnvironmentFile=/etc/mondev/publication.env) d'abord,
// sinon fichier 0600 écrit depuis Paramètres > Connexions.
const FORMAT_JETON = {
  github: /^(?:github_pat_[A-Za-z0-9_]{20,255}|gh[pousr]_[A-Za-z0-9]{30,255})$/,
  vercel: /^[A-Za-z0-9_.-]{16,200}$/,
};
function fichierJetons(c) { return path.join(c.etat, 'jetons.json'); }
function jeton(c, f) {
  if (c.jetons[f]) return { valeur: c.jetons[f], source: 'serveur' };
  const j = lireJson(fichierJetons(c), {});
  const v = j && typeof j[f] === 'string' ? j[f] : '';
  return v ? { valeur: v, source: 'parametres' } : { valeur: '', source: null };
}
function enregistrerJeton(c, f, valeur) {
  if (!Object.hasOwn(FORMAT_JETON, f)) return 'fournisseur';
  if (typeof valeur !== 'string' || !FORMAT_JETON[f].test(valeur.trim())) return 'format';
  fs.mkdirSync(c.etat, { recursive: true, mode: 0o750 });
  const j = lireJson(fichierJetons(c), {}) || {};
  j[f] = valeur.trim();
  ecrireJson(fichierJetons(c), j, 0o600);
  return null;
}
function retirerJeton(c, f) {
  const j = lireJson(fichierJetons(c), {}) || {};
  delete j[f];
  fs.mkdirSync(c.etat, { recursive: true, mode: 0o750 });
  ecrireJson(fichierJetons(c), j, 0o600);
}

function fichierEtat(c) { return path.join(c.etat, 'publication.json'); }
function lireEtat(c) {
  const j = lireJson(fichierEtat(c), null);
  return j && typeof j === 'object' && j.projets && typeof j.projets === 'object' ? j : { projets: {} };
}
function majProjet(c, pid, maj) {
  fs.mkdirSync(c.etat, { recursive: true, mode: 0o750 });
  const e = lireEtat(c);
  e.projets[pid] = maj(e.projets[pid] || {});
  if (e.projets[pid] === null) delete e.projets[pid];
  // Back-end de production : code d'installation (création du premier compte) généré une fois, gardé ici et
  // transmis à l'application par le service de production ; jamais dans le dépôt ni dans les journaux.
  const q = e.projets[pid];
  if (q && q.valide && q.type !== 'front' && !/^[A-Za-z0-9_-]{24,64}$/.test(q.installation || '')) q.installation = require('crypto').randomBytes(18).toString('base64url');
  ecrireJson(fichierEtat(c), e);
  ecrireListeProduction(c, e);
  return e.projets[pid];
}
// Liste lue par le service mondev-production : seulement les projets validés et leur commit.
function ecrireListeProduction(c, e) {
  const liste = {};
  for (const [pid, p] of Object.entries(e.projets)) {
    if (PID.test(pid) && p && p.valide && p.type !== 'front' && /^[0-9a-f]{40,64}$/.test(p.tete || '')) liste[pid] = Object.assign({ tete: p.tete, valide_le: p.valide_le }, /^[A-Za-z0-9_-]{24,64}$/.test(p.installation || '') ? { installation: p.installation } : {});
  }
  ecrireJson(path.join(c.etat, 'production.json'), { projets: liste }, 0o640);
}

// ---------------------------------------------------------------- projets et git
function projetBrut(c, pid) {
  const j = lireJson(c.turns, null);
  const l = j && Array.isArray(j.projets) ? j.projets.filter((p) => p && p.id === pid) : [];
  return l.length === 1 ? l[0] : null;
}
// Un prototype peut être validé quand il est Full stack ou Front-end, livré, sans tour en cours, sans preuve
// en échec, avec tous ses tests réussis (aucun ignoré) et sans remarque grave de la relecture (décision D13 :
// un REVISE sans remarque high ou critique est acceptable ; ses remarques sont gardées comme réserves acceptées).
const GRAVES = new Set(['high', 'critical', 'critique', 'haute', 'bloquante']);
function reservesRelecture(p) {
  const rel = p && p.relecture && typeof p.relecture === 'object' ? p.relecture : {};
  return (Array.isArray(rel.remarques) ? rel.remarques : []).filter((r) => r && typeof r === 'object').slice(0, 10)
    .map((r) => ({ id: String(r.id || '').slice(0, 40), gravite: String(r.gravite || '').slice(0, 20), constat: String(r.constat || r.correctif || '').slice(0, 300) }));
}
// Remarque grave acceptée par Zaki comme compromis (décision du propriétaire, D14) : reconnue par son identifiant
// ET son texte, pour qu'une relecture nouvelle ou modifiée ne profite jamais d'un ancien accord.
function cleRemarque(r) { return String(r.id || '') + '\u0000' + String(r.constat || ''); }
function gravesRelecture(p) { return reservesRelecture(p).filter((r) => GRAVES.has(r.gravite.toLowerCase())); }
function motifNonValidable(p, acceptees) {
  if (!p) return 'introuvable';
  if (p.mode_eff !== 'fullstack' && p.mode_eff !== 'front') return 'pas_web';
  if (p.etat !== 'construit' || p.phase !== 'complet') return 'pas_livre';
  if (p.activite != null) return 'en_cours';
  const bilan = Array.isArray(p.bilan) ? p.bilan : [];
  if (bilan.some((b) => b && ['fail', 'error'].includes(b.statut))) return 'preuves_echec';
  if (bilan.some((b) => b && b.controle === 'secrets' && (b.statut !== 'pass' || (b.compteurs && b.compteurs.alertes > 0)))) return 'secrets';
  if (!bilan.some((b) => b && b.controle === 'tests' && b.statut === 'pass' && !(b.compteurs && b.compteurs.skipped))) return 'tests_incomplets';
  const rel = p.relecture && typeof p.relecture === 'object' ? p.relecture : null;
  if (rel && String(rel.verdict || '').toUpperCase() === 'BLOCKED') return 'relecture_bloquee';
  const ok = new Set((Array.isArray(acceptees) ? acceptees : []).map(cleRemarque));
  if (rel && gravesRelecture(p).some((r) => !ok.has(cleRemarque(r)))) return 'relecture_grave';
  return null;
}
const gitEnv = { PATH: '/usr/bin:/bin', LANG: 'C', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0' };
function git(root, args, enc) {
  return execFileP('git', ['--no-pager', '-c', 'safe.directory=' + root, '-c', 'core.hooksPath=/dev/null',
    '-c', 'protocol.allow=never', '-C', root, ...args],
  { env: gitEnv, encoding: enc || 'utf8', maxBuffer: 64 * mib, timeout: 30000 }).then((r) => r.stdout);
}
// Une remarque de Zaki (PLAN.md) ou une image jointe (assets/remarques/) crée un commit sans rien construire :
// ce n'est pas une nouvelle version à valider (23 déc. 2026 : bouton affiché avant toute construction).
const NON_CONSTRUIT = (f) => f === 'PLAN.md' || f.startsWith('assets/remarques/');
async function aNouvelleVersion(root, tete) {
  if ((await teteGit(root)) === tete) return false;
  const noms = String(await git(root, ['diff', '--name-only', tete, 'HEAD'])).split('\n').map((x) => x.trim()).filter(Boolean);
  return noms.some((n) => !NON_CONSTRUIT(n));
}
async function teteGit(root) {
  const t = String(await git(root, ['rev-parse', '--verify', 'HEAD^{commit}'])).trim();
  if (!/^[0-9a-f]{40,64}$/.test(t)) throw new Error('tete');
  return t;
}

// ---------------------------------------------------------------- contenu exporté
// Jamais exporté : fichiers internes de Mon Dev, secrets, dépendances.
const EXCLUS_PARTOUT = new Set(['.git', '.claude', '.codex', '.github', 'node_modules', '__pycache__', '.env',
  '.npmrc', '.netrc', 'auth.json', 'id_rsa', 'id_ed25519', '.htpasswd', 'coverage']);
const EXCLUS_RACINE = new Set(['outils-front', 'bac-a-sable', 'sorties', 'artifacts', 'contrat', 'entrees', 'references', 'plan.md',
  'agents.md', 'claude.md', 'spec.md', 'contrat.md', 'taches.md', 'progression.md', 'methode.md',
  'conformite.test.js', 'conformite.test.js.sha256', 'tracabilite.json', 'manifeste.json', 'report.json',
  'result.json', 'prompt.txt', 'reply.txt', 'variante-a.html', 'variante-b.html']);
// Le back-end reste sur le VPS de Zaki : il ne part dans le dépôt que si le client le prend.
const BACKEND_RACINE = new Set(['serveur', 'tests', 'donnees', 'data']);
const SECRETS = [
  /-----BEGIN (?:[A-Z0-9]+ )?PRIVATE KEY-----/,
  /\b(?:sk-(?:ant-|proj-)?[A-Za-z0-9_-]{28,}|gh[pousr]_[A-Za-z0-9_]{30,}|github_pat_[A-Za-z0-9_]{40,}|AKIA[A-Z0-9]{16}|xox[baprs]-[A-Za-z0-9-]{20,})\b/,
  /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?):\/\/[^/\s:@]+:[^/\s@]+@/,
];
function exclu(parts, choix) {
  const bas = parts.map((p) => p.toLowerCase());
  if (bas.some((p) => EXCLUS_PARTOUT.has(p) || p.startsWith('.env.') || /\.(?:pem|key|p12|pfx|log|db|sqlite3?|db-wal|db-shm)$/.test(p))) return true;
  if (EXCLUS_RACINE.has(bas[0])) return true;
  if (choix !== 'client' && BACKEND_RACINE.has(bas[0])) return true;
  return false;
}

// Retire la mention « démo » de la version de production :
// 1. tout élément marqué data-mondev-demo (règle des nouvelles constructions) ;
// 2. un bandeau court dont la classe ou l'id contient « demo » (anciens projets).
// Ce qu'on ne sait pas retirer sans risque est signalé, pas deviné.
function retirerDemo(html) {
  let retraits = 0;
  const balises = 'div|p|aside|section|header|footer|span|strong|small|em|b|mark';
  const marque = new RegExp('<(' + balises + ')\\b[^>]*\\bdata-mondev-demo\\b[^>]*>[\\s\\S]*?</\\1>', 'gi');
  let out = html.replace(marque, () => { retraits += 1; return ''; });
  const bandeau = new RegExp('<(' + balises + ')\\b[^>]*\\b(?:class|id)\\s*=\\s*"[^"]*\\bd[eé]mo(?:nstration)?\\b[^"]*"[^>]*>([\\s\\S]*?)</\\1>', 'gi');
  out = out.replace(bandeau, (tout, tag, interieur) => {
    const texte = interieur.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    if (texte.length > 300 || new RegExp('<' + tag + '\\b', 'i').test(interieur)) return tout;
    retraits += 1;
    return '';
  });
  // Texte visible restant (hors scripts et styles) qui parle encore de démo.
  const visible = out.replace(/<script\b[\s\S]*?<\/script>/gi, ' ').replace(/<style\b[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]*>/g, ' ');
  const restes = (visible.match(/[^.!?\n]{0,60}\bd[ée]mo(?:nstration)?s?\b[^.!?\n]{0,60}/gi) || []).map((s) => s.replace(/\s+/g, ' ').trim()).slice(0, 5);
  return { html: out, retraits, restes };
}

// Oriente l'interface vers le back-end durable : config-api.js est chargé avant tout autre script
// et redirige les appels relatifs « api/... » vers l'adresse de production (un seul fichier à modifier
// si le client prend son propre back-end).
const BALISE_CONFIG = '<script src="config-api.js"></script>';
function orienterApi(html) {
  if (html.includes(BALISE_CONFIG)) return html;
  if (/<head\b[^>]*>/i.test(html)) return html.replace(/<head\b[^>]*>/i, (h) => h + '\n' + BALISE_CONFIG);
  return BALISE_CONFIG + '\n' + html;
}
function configApi(api) {
  return [
    '// Adresse de l’API de production de ce projet. Par défaut : back-end SQLite hébergé par Z12.',
    '// Pour utiliser un autre back-end, remplacer cette adresse (garder la barre finale).',
    'window.MONDEV_API = ' + JSON.stringify(api + '/') + ';',
    '(function () {',
    '  var base = window.MONDEV_API, origine = window.fetch.bind(window);',
    '  function cible(chemin) {',
    '    var s = String(chemin).replace(/^\\.?\\//, \'\');',
    '    return /^api(?:\\/|\\?|$)/.test(s) ? base + s : null;',
    '  }',
    '  window.fetch = function (entree, options) {',
    '    if (typeof entree === \'string\' && !/^[a-z][a-z0-9+.-]*:/i.test(entree) && !/^\\/\\//.test(entree)) {',
    '      var t = cible(entree); if (t) { entree = t; }',
    '    } else if (typeof Request !== \'undefined\' && entree instanceof Request) {',
    '      var u = new URL(entree.url);',
    '      if (u.origin === location.origin) { var t2 = cible(u.pathname + u.search); if (t2) { entree = new Request(t2, entree); } }',
    '    }',
    '    return origine(entree, options);',
    '  };',
    '})();',
    '',
  ].join('\n');
}

function slug(t) {
  // Partie avant un tiret long ou deux-points (« Bibliothèque de quartier — une petite app » -> bibliotheque-de-quartier).
  const court = String(t || 'projet').split(/\s[—–:|]\s|\s-\s/)[0];
  let s = court.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (s.length > 40) s = s.slice(0, 40).replace(/-[^-]*$/, '');
  return s || 'projet';
}
function nomValide(n) { return typeof n === 'string' && /^[a-z0-9][a-z0-9._-]{0,98}[a-z0-9]$/.test(n) && !/\.\./.test(n); }

function urlApiProduction(c, pid) { return c.prodBase + '/a/' + pid; }

function readmeProduction(titre, apiUrl, choix) {
  const l = [
    '# ' + titre,
    '',
    'Interface web de production, générée par Mon Dev Z12.',
    '',
    '## Données',
    '',
    'Par défaut, cette interface est reliée au back-end de production hébergé et maintenu par Z12 :',
    'une base SQLite propre à ce projet, sur le serveur de Z12. Aucune configuration n’est nécessaire.',
    '',
    '- Adresse de l’API : `' + apiUrl + '/api/`',
    '- Les appels de l’interface vers `api/...` sont relayés vers cette adresse par `vercel.json`',
    '  (Vercel) ou `_redirects` (Netlify). L’API accepte aussi les appels directs (CORS ouvert).',
    '',
    '## Déployer l’interface',
    '',
    '- Vercel : importer ce dépôt (aucun réglage de build : site statique).',
    '- Netlify : importer ce dépôt, dossier publié = racine.',
    '- Autre hébergeur statique : publier les fichiers et relayer `/api/*` vers l’adresse ci-dessus.',
    '',
  ];
  if (choix === 'client') {
    l.push('## Prendre le back-end chez soi (option)', '',
      'Le dossier `serveur/` contient le back-end (Node 22+, module intégré `node:sqlite`, aucune dépendance).',
      '',
      '- Lancer : `cd serveur && npm start` (ou `node index.js`), avec `PORT`, `HOST` et `DATABASE_PATH`',
      '  (chemin du fichier SQLite ; par défaut `serveur/donnees/app.db`).',
      '- `MONDEV_SANS_DEMO=1` : démarrer sans insérer les données d’exemple (projets récents).',
      '- Puis remplacer l’adresse de destination dans `vercel.json` / `_redirects` par celle de votre API.',
      '- Une autre base de données que SQLite demande d’adapter la couche de données de `serveur/`.',
      '');
  } else {
    l.push('Le back-end reste hébergé par Z12. Sur demande, Z12 peut fournir son code pour une autre installation.', '');
  }
  return l.join('\n');
}

// Construit la liste des fichiers de production depuis le commit validé.
async function construireExport(c, pid, opts) {
  const p = lireEtat(c).projets[pid];
  if (!p || !p.valide || !p.tete) { const e = new Error('non_valide'); e.status = 409; throw e; }
  const brut = projetBrut(c, pid);
  const titre = (opts && opts.titre) || (brut && typeof brut.titre === 'string' ? brut.titre.slice(0, 60) : 'Projet');
  const choix = opts && opts.choix === 'client' ? 'client' : 'vps';
  const root = path.join(c.projets, pid);
  const lignes = String(await git(root, ['ls-tree', '-r', '-z', '-l', p.tete, '--'])).split('\0').filter(Boolean);
  const fichiers = [];
  let total = 0;
  const demo = { retraits: 0, restes: [] };
  for (const row of lignes) {
    const m = /^(100644|100755) blob ([0-9a-f]{40,64}) +(\d+)\t([\s\S]+)$/.exec(row);
    if (!m) continue;
    const [, mode, oid, taille, nom] = m;
    const parts = nom.split('/');
    if (parts.some((x) => !x || x === '.' || x === '..') || exclu(parts, choix)) continue;
    if (Number(taille) > 16 * mib) { const e = new Error('limite'); e.status = 413; throw e; }
    let contenu = await git(root, ['cat-file', 'blob', oid], 'buffer');
    if (SECRETS.some((r) => r.test(contenu.toString('latin1')))) { const e = new Error('secrets'); e.status = 409; e.fichier = nom; throw e; }
    if (/\.html?$/i.test(nom) && parts.length === 1) {
      const r = retirerDemo(orienterApi(contenu.toString('utf8')));
      demo.retraits += r.retraits;
      r.restes.forEach((s) => { if (demo.restes.length < 5) demo.restes.push(nom + ' : ' + s); });
      contenu = Buffer.from(r.html, 'utf8');
    }
    total += contenu.length;
    if (fichiers.length >= 500 || total > 50 * mib) { const e = new Error('limite'); e.status = 413; throw e; }
    fichiers.push({ chemin: nom, mode, contenu });
  }
  if (!fichiers.some((f) => f.chemin === 'index.html')) { const e = new Error('sans_index'); e.status = 409; throw e; }
  const api = urlApiProduction(c, pid);
  const ajouter = (chemin, texte) => {
    const i = fichiers.findIndex((f) => f.chemin === chemin);
    const f = { chemin, mode: '100644', contenu: Buffer.from(texte, 'utf8') };
    if (i >= 0) fichiers[i] = f; else fichiers.push(f);
  };
  if (p.type === 'front') {
    ajouter('README.md', '# ' + titre + '\n\nSite web de production (front-end seul), généré par Mon Dev Z12. Il ne dépend d\u2019aucun back-end : il se publie tel quel sur Vercel ou tout hébergeur de fichiers statiques.\n');
    return { pid, titre, choix, tete: p.tete, api: null, demo, fichiers };
  }
  ajouter('config-api.js', configApi(api));
  ajouter('vercel.json', JSON.stringify({ rewrites: [{ source: '/api/:path*', destination: api + '/api/:path*' }] }, null, 2) + '\n');
  ajouter('_redirects', '/api/*  ' + api + '/api/:splat  200\n');
  ajouter('README.md', readmeProduction(titre, api, choix));
  fichiers.sort((a, b) => (a.chemin < b.chemin ? -1 : a.chemin > b.chemin ? 1 : 0));
  return { pid, titre, choix, tete: p.tete, api, fichiers, demo };
}

// ---------------------------------------------------------------- fournisseurs
async function appel(fetchFn, url, opts, attendu) {
  const r = await fetchFn(url, opts);
  let corps = null;
  const texte = await r.text();
  try { corps = texte ? JSON.parse(texte) : null; } catch (e) { corps = null; }
  if (!(attendu || [200, 201]).includes(r.status)) {
    const err = new Error('fournisseur');
    err.status = r.status;
    err.detail = corps && typeof corps.message === 'string' ? corps.message.slice(0, 200)
      : corps && corps.error && typeof corps.error.message === 'string' ? corps.error.message.slice(0, 200) : '';
    throw err;
  }
  return corps;
}

const DEPOTS = {
  github: {
    nom: 'GitHub',
    async compte(j, f) {
      const u = await appel(f, 'https://api.github.com/user', { headers: gh(j) });
      return { login: String(u.login || '') };
    },
    // Crée le dépôt s'il n'existe pas (privé), puis pousse un commit qui remplace tout le contenu.
    async publier(j, f, { nom, depot, description, fichiers, message }) {
      const h = gh(j);
      let complet = depot;
      let branche = 'main';
      let url;
      if (!complet) {
        const cree = await appel(f, 'https://api.github.com/user/repos', { method: 'POST', headers: h,
          body: JSON.stringify({ name: nom, private: true, auto_init: true, description: String(description || '').slice(0, 300) }) }, [201]);
        complet = cree.full_name;
        branche = cree.default_branch || 'main';
        url = cree.html_url;
      } else {
        const d = await appel(f, 'https://api.github.com/repos/' + complet, { headers: h });
        branche = d.default_branch || 'main';
        url = d.html_url;
      }
      const base = 'https://api.github.com/repos/' + complet + '/git';
      let parent = null;
      for (let essai = 0; essai < 5 && !parent; essai++) {
        try {
          const ref = await appel(f, base + '/ref/heads/' + encodeURIComponent(branche), { headers: h });
          parent = ref.object && ref.object.sha;
        } catch (e) {
          if (e.status !== 404 && e.status !== 409) throw e;
          await new Promise((r) => setTimeout(r, 400 * (essai + 1)));
        }
      }
      if (!parent) { const e = new Error('depot_vide'); e.status = 502; throw e; }
      const arbre = [];
      for (const fi of fichiers) {
        const b = await appel(f, base + '/blobs', { method: 'POST', headers: h,
          body: JSON.stringify({ content: fi.contenu.toString('base64'), encoding: 'base64' }) }, [201]);
        arbre.push({ path: fi.chemin, mode: fi.mode === '100755' ? '100755' : '100644', type: 'blob', sha: b.sha });
      }
      const t = await appel(f, base + '/trees', { method: 'POST', headers: h, body: JSON.stringify({ tree: arbre }) }, [201]);
      const co = await appel(f, base + '/commits', { method: 'POST', headers: h,
        body: JSON.stringify({ message, tree: t.sha, parents: [parent] }) }, [201]);
      await appel(f, base + '/refs/heads/' + encodeURIComponent(branche), { method: 'PATCH', headers: h,
        body: JSON.stringify({ sha: co.sha, force: false }) });
      return { depot: complet, url: url || 'https://github.com/' + complet, commit: co.sha, branche };
    },
  },
};
function gh(j) {
  return { Authorization: 'Bearer ' + j, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'mon-dev-z12', 'Content-Type': 'application/json' };
}

const HEBERGEURS = {
  vercel: {
    nom: 'Vercel',
    async compte(j, f, c) {
      const u = await appel(f, 'https://api.vercel.com/v2/user' + equipe(c, '?'), { headers: vc(j) });
      return { login: String((u && u.user && (u.user.username || u.user.email)) || '') };
    },
    // Envoie les fichiers (empreinte SHA-1), puis crée un déploiement de production.
    async deployer(j, f, c, { nom, fichiers, depot }) {
      const liste = [];
      for (const fi of fichiers) {
        const sha = crypto.createHash('sha1').update(fi.contenu).digest('hex');
        await appel(f, 'https://api.vercel.com/v2/files' + equipe(c, '?'), { method: 'POST',
          headers: Object.assign(vc(j), { 'Content-Type': 'application/octet-stream', 'x-vercel-digest': sha }),
          body: fi.contenu }, [200, 201]);
        liste.push({ file: fi.chemin, sha, size: fi.contenu.length });
      }
      const d = await appel(f, 'https://api.vercel.com/v13/deployments?skipAutoDetectionConfirmation=1' + equipe(c, '&'), {
        method: 'POST', headers: Object.assign(vc(j), { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ name: nom, files: liste, target: 'production',
          projectSettings: { framework: null, buildCommand: null, installCommand: null, outputDirectory: null },
          meta: depot ? { mondevDepot: depot } : {} }) }, [200, 201]);
      // Adresse publique : le domaine de production du projet (<nom>.vercel.app). Les alias propres à
      // l'équipe (<nom>-<équipe>.vercel.app) et l'adresse du déploiement sont derrière la connexion Vercel
      // (protection standard), donc un client ne peut pas les ouvrir.
      let hote = '';
      if (d.projectId) {
        try {
          const dom = await appel(f, 'https://api.vercel.com/v9/projects/' + encodeURIComponent(d.projectId) +
            '/domains?production=true' + equipe(c, '&'), { headers: vc(j) });
          hote = choisirDomaine((dom && dom.domains || []).map((x) => x && x.name), nom);
        } catch (e) { hote = ''; }
      }
      if (!hote) hote = choisirDomaine(Array.isArray(d.alias) ? d.alias : [], nom);
      if (!hote && typeof d.url === 'string') hote = d.url;
      return { id: String(d.id || ''), projet: String(d.projectId || nom), url: hote ? 'https://' + hote : '', etat: String(d.readyState || '') };
    },
  },
};
function vc(j) { return { Authorization: 'Bearer ' + j }; }
// Domaine public préféré : un domaine personnalisé, sinon <nom>.vercel.app, sinon le plus court en .vercel.app.
function choisirDomaine(liste, nom) {
  const d = liste.filter((x) => typeof x === 'string' && /^[a-z0-9.-]+$/.test(x));
  const perso = d.find((x) => !x.endsWith('.vercel.app'));
  if (perso) return perso;
  if (d.includes(nom + '.vercel.app')) return nom + '.vercel.app';
  return d.filter((x) => x.endsWith('.vercel.app')).sort((a, b) => a.length - b.length)[0] || '';
}
function equipe(c, sep) { return c.vercelEquipe ? sep + 'teamId=' + encodeURIComponent(c.vercelEquipe) : ''; }

// ---------------------------------------------------------------- opérations
function vueProjet(c, pid) {
  const p = lireEtat(c).projets[pid] || {};
  const front = p.type === 'front';
  const v = { valide: !!p.valide, valide_le: p.valide_le || null, choix: p.choix === 'client' ? 'client' : 'vps', type: front ? 'front' : 'fullstack',
    api: p.valide && !front ? urlApiProduction(c, pid) + '/api/' : null, github: null, vercel: null,
    reserves: Array.isArray(p.reserves) ? p.reserves : [],
    compromis: Array.isArray(p.compromis) ? p.compromis : [],
    attente: p.destination && p.destination.type === 'attente' ? { le: p.destination.le } : p.attente && p.attente.le ? { le: p.attente.le } : null,
    installation: p.valide && !front && /^[A-Za-z0-9_-]{24,64}$/.test(p.installation || '') ? p.installation : null };
  // Remarques graves de la relecture en cours, pour que Zaki les accepte ou non comme compromis.
  const brutVue = projetBrut(c, pid);
  if (brutVue) v.graves = gravesRelecture(brutVue).map((r) => Object.assign({}, r, { acceptee: v.compromis.some((x) => cleRemarque(x) === cleRemarque(r)) }));
  if (p.github) v.github = { depot: p.github.depot, url: p.github.url, commit: p.github.commit, le: p.github.le, tete: p.github.tete };
  if (p.vercel) v.vercel = { projet: p.vercel.projet, url: p.vercel.url, le: p.vercel.le, etat: p.vercel.etat, tete: p.vercel.tete };
  if (p.production) v.production = p.production;
  v.destination = p.destination || null;
  // Domaine du client : état écrit par mondev-domaines (root), et adresse du serveur pour le réglage DNS.
  const dom = lireJson(path.join(c.etat, 'domaines-etat.json'), {});
  v.ip = typeof dom.ip === 'string' && /^\d{1,3}(\.\d{1,3}){3}$/.test(dom.ip) ? dom.ip : null;
  if (p.destination && p.destination.type === 'domaine') {
    const e = (dom.domaines || {})[p.destination.domaine];
    v.domaine_etat = e && e.pid === pid ? { etat: String(e.etat || ''), message: String(e.message || ''), le: e.le || null,
      dns: Array.isArray(e.dns) ? e.dns.slice(0, 8) : [], noms: Array.isArray(e.noms) ? e.noms.slice(0, 2) : [] } : { etat: 'en_cours', message: 'Vérification en cours.' };
  }
  v.nom_propose = p.github && p.github.depot ? p.github.depot.split('/')[1] : slug((projetBrut(c, pid) || {}).titre);
  return v;
}

function accepterCompromis(c, pid, id) {
  const brut = projetBrut(c, pid);
  if (!brut) { const e = new Error('introuvable'); e.status = 404; throw e; }
  const r = gravesRelecture(brut).find((x) => x.id === String(id || ''));
  if (!r) { const e = new Error('remarque_inconnue'); e.status = 422; throw e; }
  majProjet(c, pid, (p) => {
    const liste = (Array.isArray(p.compromis) ? p.compromis : []).filter((x) => cleRemarque(x) !== cleRemarque(r));
    liste.push(Object.assign({}, r, { accepte_le: ISO(), par: 'Zaki' }));
    return Object.assign(p, { compromis: liste.slice(-10) });
  });
  return vueProjet(c, pid);
}

async function valider(c, pid) {
  const brut = projetBrut(c, pid);
  const motif = motifNonValidable(brut, (lireEtat(c).projets[pid] || {}).compromis);
  if (motif) { const e = new Error(motif); e.status = motif === 'introuvable' ? 404 : 409; throw e; }
  const tete = await teteGit(path.join(c.projets, pid));
  const type = brut.mode_eff === 'front' ? 'front' : 'fullstack';
  majProjet(c, pid, (p) => Object.assign(p, { valide: true, valide_le: ISO(), tete, type, reserves: reservesRelecture(brut) }));
  if ((lireEtat(c).projets[pid] || {}).destination) demanderDomaines(c); // nouvelle version validée : le domaine la sert de nouveau
  return vueProjet(c, pid);
}
// Preuve que la version de production répond vraiment (service mondev-production) après la validation.
async function verifierProduction(c, fetchFn, pid) {
  // Projet validé avant le code d'installation : il est créé ici (et la liste de production réécrite).
  if ((lireEtat(c).projets[pid] || {}).valide && !(lireEtat(c).projets[pid] || {}).installation) majProjet(c, pid, (p) => p);
  if ((lireEtat(c).projets[pid] || {}).type === 'front') {
    // Site Front-end : pas de back-end à faire tourner ; sa production, c'est Vercel, publié à la demande de Zaki.
    const res = { ok: true, type: 'front', url: null, le: ISO(), statut: null, raison: '' };
    majProjet(c, pid, (p) => Object.assign(p, { production: res }));
    return res;
  }
  const url = urlApiProduction(c, pid) + '/';
  let res = { ok: false, url, le: ISO(), statut: null, raison: '' };
  try {
    const r = await fetchFn(url, { signal: AbortSignal.timeout(20000), redirect: 'manual' });
    const corps = (await r.text()).slice(0, 4000);
    const absent = r.status === 404 && /Aucun projet de production/.test(corps);
    res = Object.assign(res, { statut: r.status, ok: r.status < 500 && r.status !== 409 && !absent,
      raison: absent ? 'le service de production ne connaît pas encore ce projet' : r.status >= 500 || r.status === 409 ? 'le back-end de production ne démarre pas (HTTP ' + r.status + ')' : '' });
  } catch (e) { res.raison = 'le service de production ne répond pas'; }
  majProjet(c, pid, (p) => Object.assign(p, { production: res }));
  return res;
}
function retirerValidation(c, pid) {
  majProjet(c, pid, (p) => Object.assign(p, { valide: false }));
  demanderDomaines(c); // le domaine du client cesse de servir cette version
  return vueProjet(c, pid);
}

async function etatConnexions(c, fetchFn, verifier) {
  const out = { prod_base: c.prodBase };
  for (const [cle, prov] of [['github', DEPOTS.github], ['vercel', HEBERGEURS.vercel]]) {
    const j = jeton(c, cle);
    const o = { nom: prov.nom, connecte: !!j.valeur, source: j.source, compte: null, erreur: null };
    if (j.valeur && verifier) {
      try { o.compte = (await prov.compte(j.valeur, fetchFn, c)).login || null; } catch (e) { o.erreur = e.status === 401 || e.status === 403 ? 'jeton_refuse' : 'injoignable'; }
    }
    out[cle] = o;
  }
  return out;
}

async function publierGithub(c, fetchFn, pid, { nom, choix }) {
  const j = jeton(c, 'github');
  if (!j.valeur) { const e = new Error('github_non_connecte'); e.status = 412; throw e; }
  const p = lireEtat(c).projets[pid] || {};
  const depot = p.github && p.github.depot ? p.github.depot : null;
  if (!depot && !nomValide(nom)) { const e = new Error('nom'); e.status = 422; throw e; }
  const ex = await construireExport(c, pid, { choix });
  const r = await DEPOTS.github.publier(j.valeur, fetchFn, {
    nom, depot, description: ex.titre + ' (Mon Dev Z12)', fichiers: ex.fichiers,
    message: 'Production : ' + ex.titre + ' (commit validé ' + ex.tete.slice(0, 12) + ')',
  });
  majProjet(c, pid, (q) => Object.assign(q, { choix: ex.choix, github: Object.assign(r, { le: ISO(), tete: ex.tete }) }));
  return Object.assign(vueProjet(c, pid), { demo: ex.demo, fichiers: ex.fichiers.length });
}

// « Valider et livrer » : fige la version (si ce n'est pas déjà fait), vérifie la production, puis crée le dépôt
// GitHub privé et y pousse cette version. Un seul clic du propriétaire vaut accord pour ces trois étapes.
// La mise en ligne (domaine du client sur le VPS, ou Vercel au besoin) n'en fait pas partie : elle reste à sa demande.
async function livrer(c, fetchFn, pid) {
  if (!jeton(c, 'github').valeur) { const e = new Error('github_non_connecte'); e.status = 412; throw e; }
  const p = lireEtat(c).projets[pid] || {};
  if (!p.valide) await valider(c, pid);
  else if (await teteGit(path.join(c.projets, pid)) !== p.tete) { const e = new Error('version_depassee'); e.status = 409; throw e; }
  const production = await verifierProduction(c, fetchFn, pid);
  if (!production.ok) { const e = new Error('production_pas_prete'); e.status = 502; e.detail = production.raison; throw e; }
  const v = vueProjet(c, pid);
  const suffixe = pid.slice(-4);
  const nom = nomValide(v.nom_propose) ? v.nom_propose : 'projet-' + suffixe;
  try { return await publierGithub(c, fetchFn, pid, { nom, choix: v.choix }); } catch (e) {
    // Nom déjà pris sur le compte : un seul autre essai, avec l'identifiant court du projet.
    if (v.github || e.message !== 'fournisseur' || e.status !== 422 || !/already exists|creation failed/i.test(e.detail || '')) throw e;
    return publierGithub(c, fetchFn, pid, { nom: nom + '-' + suffixe, choix: v.choix });
  }
}

async function deployerVercel(c, fetchFn, pid) {
  const j = jeton(c, 'vercel');
  if (!j.valeur) { const e = new Error('vercel_non_connecte'); e.status = 412; throw e; }
  const p = lireEtat(c).projets[pid] || {};
  if (!p.github || !p.github.depot) { const e = new Error('github_dabord'); e.status = 409; throw e; }
  const ex = await construireExport(c, pid, { choix: p.choix });
  const nom = slug(p.github.depot.split('/')[1]).slice(0, 52);
  const r = await HEBERGEURS.vercel.deployer(j.valeur, fetchFn, c, { nom, fichiers: ex.fichiers, depot: p.github.depot });
  majProjet(c, pid, (q) => Object.assign(q, { vercel: Object.assign(r, { le: ISO(), tete: ex.tete }) }));
  return Object.assign(vueProjet(c, pid), { demo: ex.demo });
}

// Après GitHub, le propriétaire choisit la suite : domaine du client (hébergé sur le VPS), Vercel, ou stand-by.
// Vercel publie tout de suite ; le domaine est noté (hébergement sur le VPS pas encore automatisé) ; rien d'autre ne part.
const DOMAINE_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
async function choisirDestination(c, fetchFn, pid, { type, domaine }) {
  const p = lireEtat(c).projets[pid] || {};
  if (!['domaine', 'vercel', 'attente'].includes(type)) { const e = new Error('destination'); e.status = 422; throw e; }
  if (!p.valide) { const e = new Error('non_valide'); e.status = 409; throw e; }
  // « Plus tard » ne publie rien : permis avant GitHub. Domaine et Vercel partent d'un dépôt GitHub.
  if (type !== 'attente' && (!p.github || !p.github.depot)) { const e = new Error('github_dabord'); e.status = 409; throw e; }
  const d = { type, le: ISO() };
  if (type === 'domaine') {
    d.domaine = String(domaine || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');
    if (!DOMAINE_RE.test(d.domaine)) { const e = new Error('domaine'); e.status = 422; throw e; }
  }
  if (type === 'domaine' && p.type === 'front') { const e = new Error('domaine_front'); e.status = 422; throw e; }
  if (type === 'domaine') {
    const deja = Object.entries(lireEtat(c).projets).find(([id, q]) => id !== pid && q.destination && q.destination.type === 'domaine' && q.destination.domaine === d.domaine);
    if (deja) { const e = new Error('domaine_pris'); e.status = 409; throw e; }
  }
  if (type === 'vercel') await deployerVercel(c, fetchFn, pid);
  majProjet(c, pid, (q) => Object.assign(q, { destination: d }));
  demanderDomaines(c);
  return vueProjet(c, pid);
}

// Liste voulue des domaines clients (domaine -> projet), lue par mondev-domaines (root, via mondev-domaines.path).
// Réécrite à chaque changement ou demande de vérification : elle ne contient aucune commande.
function demanderDomaines(c) {
  const domaines = {};
  for (const [pid, q] of Object.entries(lireEtat(c).projets)) {
    if (q.valide && q.type !== 'front' && q.destination && q.destination.type === 'domaine' && DOMAINE_RE.test(q.destination.domaine || '')) domaines[q.destination.domaine] = pid;
  }
  ecrireJson(path.join(c.etat, 'domaines.json'), { demande: ISO(), domaines });
}

function verifierDomaine(c, pid) {
  const p = lireEtat(c).projets[pid] || {};
  if (!p.destination || p.destination.type !== 'domaine') { const e = new Error('pas_de_domaine'); e.status = 409; throw e; }
  demanderDomaines(c);
  return vueProjet(c, pid);
}

async function apercuExport(c, pid, choix) {
  const ex = await construireExport(c, pid, { choix });
  return { choix: ex.choix, api: ex.api ? ex.api + '/api/' : null, tete: ex.tete, demo: ex.demo,
    fichiers: ex.fichiers.map((f) => ({ chemin: f.chemin, octets: f.contenu.length })) };
}

// ---------------------------------------------------------------- routes HTTP
const ERREURS = {
  introuvable: 'Projet introuvable.', pas_fullstack: 'Seuls les projets Full stack ont une version de production.',
  pas_web: 'Seuls les projets Full stack et Front-end ont une version de production.',
  tests_incomplets: 'Tous les tests du projet doivent réussir, sans test ignoré, avant la validation.',
  relecture_bloquee: 'La relecture du diff est bloquée (BLOCKED) : corrige avant de valider.',
  relecture_grave: 'La relecture du diff a une remarque grave (high ou critique) : corrige-la, ou accepte-la comme compromis dans la carte, avant de valider.',
  remarque_inconnue: 'Cette remarque grave n’existe pas dans la relecture actuelle.',
  pas_livre: 'Le prototype doit être livré (construction terminée) avant d’être validé.', en_cours: 'Un tour est en cours sur ce projet.',
  preuves_echec: 'Des preuves sont en échec : corrige le prototype avant de le valider.', secrets: 'Le contrôle des secrets n’est pas vert.',
  non_valide: 'Valide d’abord le prototype.', github_non_connecte: 'GitHub n’est pas connecté (Paramètres > Connexions).',
  vercel_non_connecte: 'Vercel n’est pas connecté (Paramètres > Connexions).', github_dabord: 'Envoie d’abord le projet sur GitHub.',
  version_depassee: 'Le projet a été reconstruit depuis la validation. Dans la carte du projet, clique « Valider la nouvelle version », puis livre-la.',
  production_pas_prete: 'La version est validée, mais la production ne répond pas encore : rien n’est parti sur GitHub. Réessaie dans un instant.',
  destination: 'Choix inconnu.', domaine_front: 'Domaine perso pour un site vitrine : pas encore branché. Choisis Vercel pour l’instant.',
  domaine_pris: 'Ce domaine est déjà choisi pour un autre projet.', pas_de_domaine: 'Aucun domaine perso choisi pour ce projet.', domaine: 'Nom de domaine invalide (exemple : salon-exemple.ca).',
  nom: 'Nom de dépôt invalide (lettres minuscules, chiffres, tirets).', sans_index: 'Le projet n’a pas de page index.html.',
  limite: 'Le projet dépasse la taille autorisée.', secrets_export: 'Un fichier contient ce qui ressemble à un secret : envoi refusé.',
  fournisseur: 'Le fournisseur a refusé la demande.', depot_vide: 'Le dépôt créé n’est pas encore prêt. Réessaie.',
};
function lireCorps(req, max) {
  return new Promise((resolve) => {
    let b = '';
    let trop = false;
    req.on('data', (d) => { if (trop) return; b += d; if (b.length > max) { trop = true; } });
    req.on('end', () => { if (trop) return resolve(undefined); try { resolve(b ? JSON.parse(b) : {}); } catch (e) { resolve(undefined); } });
    req.on('error', () => resolve(undefined));
  });
}

// Renvoie true si la route a été traitée.
function routes(req, res, allowWrite, send, opts) {
  const u = req.url || '';
  if (!u.startsWith('/api/publication')) return false;
  const c = config((opts && opts.env) || process.env);
  const fetchFn = (opts && opts.fetch) || globalThis.fetch;
  const ecrire = req.method !== 'GET';
  if (ecrire && !allowWrite) { send(res, 405, { error: 'method' }); return true; }
  if (ecrire && req.method !== 'DELETE' && !(req.headers['content-type'] || '').startsWith('application/json')) {
    send(res, 415, { error: 'json_required' }); return true;
  }
  const echec = (e) => {
    const code = e.message === 'secrets' ? 'secrets_export' : e.message;
    const status = Number.isInteger(e.status) && e.status >= 400 && e.status < 600 ? (code === 'fournisseur' ? 502 : e.status) : 500;
    send(res, status, { error: code, message: ERREURS[code] || 'Erreur inattendue.', detail: e.detail || undefined, fichier: e.fichier || undefined,
      statut_fournisseur: code === 'fournisseur' ? e.status : undefined });
  };
  (async () => {
    if (u === '/api/publication/connexions' || u === '/api/publication/connexions?verifier=1') {
      if (req.method !== 'GET') return send(res, 405, { error: 'method' });
      return send(res, 200, await etatConnexions(c, fetchFn, u.endsWith('verifier=1')));
    }
    const mj = /^\/api\/publication\/jetons\/(github|vercel)$/.exec(u);
    if (mj) {
      if (req.method === 'DELETE') { retirerJeton(c, mj[1]); return send(res, 200, { ok: true }); }
      if (req.method !== 'PUT') return send(res, 405, { error: 'method' });
      const j = await lireCorps(req, 1024);
      if (!j) return send(res, 400, { error: 'bad_json' });
      const err = enregistrerJeton(c, mj[1], j.jeton);
      if (err) return send(res, 422, { error: 'jeton_format', message: 'Ce jeton n’a pas le format attendu.' });
      return send(res, 200, await etatConnexions(c, fetchFn, true));
    }
    const m = /^\/api\/publication\/(p-\d{8}-\d{6}-[0-9a-f]{4})(?:\/(valider|verifier|github|vercel|export|compromis|attente|destination|verifier-domaine))?(\?choix=(?:vps|client))?$/.exec(u);
    if (!m) return send(res, 404, { error: 'not_found' });
    const [, pid, action, q] = m;
    if (!action) {
      if (req.method !== 'GET') return send(res, 405, { error: 'method' });
      const v = vueProjet(c, pid);
      // Nouvelle version construite depuis la validation : « Valider la nouvelle version » la remplace
      // directement, sans retrait (le retrait coupait la production ~7 min, 23 déc. 2026).
      const p = lireEtat(c).projets[pid] || {};
      if (p.valide && p.tete) { try { v.nouvelle_version = await aNouvelleVersion(path.join(c.projets, pid), p.tete); } catch { v.nouvelle_version = false; } }
      return send(res, 200, v);
    }
    if (action === 'export') return req.method === 'GET' ? send(res, 200, await apercuExport(c, pid, q && q.endsWith('client') ? 'client' : 'vps')) : send(res, 405, { error: 'method' });
    if (action === 'verifier') {
      if (req.method !== 'POST') return send(res, 405, { error: 'method' });
      await verifierProduction(c, fetchFn, pid);
      return send(res, 200, vueProjet(c, pid));
    }
    if (action === 'valider') {
      if (req.method === 'DELETE') return send(res, 200, retirerValidation(c, pid));
      if (req.method !== 'POST') return send(res, 405, { error: 'method' });
      await valider(c, pid);
      await verifierProduction(c, fetchFn, pid);
      return send(res, 200, vueProjet(c, pid));
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });
    const corps = await lireCorps(req, 2048);
    if (!corps) return send(res, 400, { error: 'bad_json' });
    if (action === 'compromis') return send(res, 200, accepterCompromis(c, pid, corps.id));
    if (action === 'attente') {
      // « Plus tard » : la mise en ligne attend l'accord du client. Simple marque datée, rien n'est publié.
      if (!(lireEtat(c).projets[pid] || {}).valide) return send(res, 409, { error: 'non_valide', message: ERREURS.non_valide });
      majProjet(c, pid, (p) => Object.assign(p, { attente: null, destination: corps.attente === false ? (p.destination && p.destination.type === 'attente' ? null : p.destination || null) : { type: 'attente', le: ISO() } }));
      demanderDomaines(c);
      return send(res, 200, vueProjet(c, pid));
    }
    if (action === 'verifier-domaine') return send(res, 200, verifierDomaine(c, pid));
    if (action === 'destination') return send(res, 200, await choisirDestination(c, fetchFn, pid, { type: corps.type, domaine: corps.domaine }));
    if (action === 'github') return send(res, 200, await publierGithub(c, fetchFn, pid, { nom: corps.nom, choix: corps.choix }));
    return send(res, 200, await deployerVercel(c, fetchFn, pid));
  })().catch(echec);
  return true;
}

module.exports = { accepterCompromis, choisirDomaine, routes, config, retirerDemo, orienterApi, configApi, construireExport, motifNonValidable, slug, DEPOTS, HEBERGEURS,
  enregistrerJeton, jeton, valider, verifierProduction, vueProjet, publierGithub, livrer, choisirDestination, demanderDomaines, verifierDomaine, deployerVercel, etatConnexions, ERREURS };
