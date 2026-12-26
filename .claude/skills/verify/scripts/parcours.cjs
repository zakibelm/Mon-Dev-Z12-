#!/usr/bin/env node
'use strict';
// Parcours réel de Mon Dev : vraie interface (apps/web) + vraie API (apps/server), données jetables.
// Aucun appel au modèle : les demandes s'arrêtent au fichier turn-request.json, relu ici.
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const RACINE = path.resolve(__dirname, '../../../..');
const WEB = path.join(RACINE, 'apps/web');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'mondev-verify-'));
const iSortie = process.argv.indexOf('--sortie');
const SORTIE = path.resolve(iSortie > 0 && process.argv[iSortie + 1] ? process.argv[iSortie + 1] : path.join(TMP, 'captures'));
const DEMANDE = path.join(TMP, 'turn-request.json');
const PID = 'p-20261224-120000-ab12';
const PIEGE = '<img src=x onerror="window.__pirate=1"> Salon';
const ECRANS = [['ordinateur-1366x650', 1366, 650], ['ordinateur-1280x600', 1280, 600], ['tablette-820x1180', 820, 1180], ['telephone-390x844', 390, 844]];
const PAGES = ['atelier', 'projets', 'prototypes', 'parametres', 'parametres/roles', 'parametres/abonnements', 'parametres/connexions'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };

const resultats = [];
let api, web, nav, sock;

function navigateur() {
  const dossier = process.env.MONDEV_BROWSER_DIR || '/opt/mondev-browser';
  let chromium;
  try { ({ chromium } = require(require.resolve('playwright-core', { paths: [path.join(dossier, 'node_modules')] }))); } catch { return null; }
  const banc = process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(dossier, 'browsers');
  const duBanc = fs.existsSync(banc) ? fs.readdirSync(banc).filter((n) => /^chromium_headless_shell/.test(n))
    .map((n) => path.join(banc, n, 'chrome-headless-shell-linux64', 'chrome-headless-shell')) : [];
  const exe = [process.env.MONDEV_CHROME, chromium.executablePath(), ...duBanc, '/usr/bin/google-chrome', '/usr/bin/chromium'].find((f) => f && fs.existsSync(f));
  return exe ? { chromium, exe } : null;
}

async function demarrer() {
  const p = (n) => path.join(TMP, n);
  fs.mkdirSync(path.join(p('projets'), PID), { recursive: true });
  fs.writeFileSync(path.join(p('projets'), PID, 'index.html'), '<!doctype html><title>Salon</title><h1>Salon</h1>');
  fs.writeFileSync(p('turns.json'), JSON.stringify({ projets: [
    { id: PID, titre: 'Réservation du salon', etat: 'construit', phase: 'complet', statut: 'completed', mode: 'code', mode_eff: 'code', dossier: 'Essais', creee: '2026-12-24T12:00:00Z', message: 'Construction terminée.', verdict: 'APPROVED', remarques_a_appliquer: 1 },
    { id: 'p-20261224-120500-cd34', titre: PIEGE, etat: 'plan_pret', dossier: 'Essais', creee: '2026-12-24T12:05:00Z', message: 'Plan prêt.' },
  ] }));
  sock = p('api.sock');
  // Environnement neuf : aucun jeton de la machine n'est transmis à l'API d'essai.
  const env = { PATH: process.env.PATH, HOME: TMP, PORT: '0', MONDEV_SOCKET: sock, MONDEV_SETTINGS: p('settings.json'), MONDEV_TURNS: p('turns.json'),
    MONDEV_TURN_REQ: DEMANDE, MONDEV_TURNS_BLOCK: p('turns-blocked'), MONDEV_PROJECTS: p('projets'), MONDEV_PIECES_DIR: p('pieces'), MONDEV_SUBS: p('subs.json'),
    MONDEV_CREDIT: p('credit.json'), MONDEV_CREDIT_REQ: p('credit-req.json'), MONDEV_CONSO: p('conso.json'), MONDEV_LOGIN_DIR: p('login'), MONDEV_LOGIN_REQ: p('login-req.json'),
    MONDEV_PUB_DIR: p('publication'), MONDEV_HISTORIQUE_DIR: p('historique'), MONDEV_N8N_DIR: p('n8n'), MONDEV_N8N_URL: 'http://127.0.0.1:9',
    MONDEV_PROTO_SOCKET: p('proto.sock'), MONDEV_PROTO_SECRET_FILE: p('proto.key'), MONDEV_PROTO_BASE: 'http://127.0.0.1:9', MONDEV_PROD_BASE: 'http://127.0.0.1:9' };
  // PORT=0 vaudrait 8810 dans server.cjs : on lui donne un port libre.
  const s = http.createServer(); await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  env.PORT = String(s.address().port); await new Promise((ok) => s.close(ok));
  let journal = '';
  api = spawn(process.execPath, [path.join(RACINE, 'apps/server/server.cjs')], { env, stdio: ['ignore', 'ignore', 'pipe'] });
  api.stderr.on('data', (d) => { journal += d; });
  for (let i = 0; i < 100 && !fs.existsSync(sock); i++) {
    if (api.exitCode !== null) break;
    await new Promise((ok) => setTimeout(ok, 50));
  }
  if (!fs.existsSync(sock)) throw new Error('API non démarrée : ' + journal.slice(0, 400));
  web = http.createServer((q, r) => {
    const chemin = decodeURIComponent(q.url.split('?')[0]);
    if (chemin.startsWith('/api/')) {
      const amont = http.request({ socketPath: sock, method: q.method, path: q.url, headers: q.headers }, (rep) => { r.writeHead(rep.statusCode, rep.headers); rep.pipe(r); });
      amont.on('error', () => { if (!r.headersSent) r.writeHead(502); r.end(); });
      q.pipe(amont); return;
    }
    const f = path.join(WEB, chemin === '/' ? 'index.html' : chemin);
    if (!f.startsWith(WEB + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f));
  });
  await new Promise((ok) => web.listen(0, '127.0.0.1', ok));
  return 'http://127.0.0.1:' + web.address().port;
}

function attendre(vrai, message) { if (!vrai) throw new Error(message); }
function demande() { try { return JSON.parse(fs.readFileSync(DEMANDE, 'utf8')); } catch { return null; } }

async function main() {
  const n = navigateur();
  if (!n) { console.log('INCONNU  navigateur absent : voir « Navigateur » dans SKILL.md'); return 2; }
  fs.mkdirSync(SORTIE, { recursive: true });
  const base = await demarrer();
  nav = await n.chromium.launch({ executablePath: n.exe, args: process.getuid && process.getuid() === 0 ? ['--no-sandbox'] : [] });

  // Chaque contrôle a son navigateur neuf et une file de demandes vide.
  async function controle(nom, faire, taille) {
    fs.rmSync(DEMANDE, { force: true });
    const ctx = await nav.newContext({ viewport: taille || { width: 1366, height: 650 } });
    const page = await ctx.newPage(); page.setDefaultTimeout(8000);
    const erreurs = []; page.on('pageerror', (e) => erreurs.push(e.message));
    page.on('dialog', (d) => d.accept());
    try {
      await faire(page);
      attendre(!erreurs.length, 'erreur JavaScript : ' + erreurs.join(' | '));
      resultats.push({ nom, statut: 'RÉUSSI' });
    } catch (e) {
      const capture = 'echec-' + resultats.length + '.png';
      await page.screenshot({ path: path.join(SORTIE, capture) }).catch(() => {});
      resultats.push({ nom, statut: 'ÉCHEC', detail: e.message.split('\n')[0], capture });
    }
    const r = resultats[resultats.length - 1];
    console.log(r.statut.padEnd(8), nom, r.detail ? '\n         → ' + r.detail : '');
    await ctx.close();
  }
  const atelier = async (page) => { await page.goto(base + '/#/atelier'); await page.locator('.at-projet').first().waitFor(); };
  const ouvrir = async (page) => {
    await atelier(page); await page.locator('.at-projet', { hasText: 'Réservation du salon' }).click();
    await page.getByText('Tu écris dans le projet ouvert').waitFor();
  };
  const ecrire = (page, texte) => page.locator('#at-saisie').fill(texte);
  const envoyer = (page) => page.locator('.at-envoyer').click();

  // --- Parcours normal
  await controle('Nouvelle demande : envoyée avec son texte et son dossier', async (page) => {
    await atelier(page); await page.locator('#at-dossier-choix').selectOption('Essais');
    await ecrire(page, 'Une page de réservation'); await envoyer(page);
    await page.getByText('Projet créé').waitFor();
    const d = demande(); attendre(d && d.action === 'plan' && JSON.stringify(d).includes('Une page de réservation') && d.dossier === 'Essais', 'demande reçue : ' + JSON.stringify(d));
  });
  await controle('Remarque sur un projet ouvert', async (page) => {
    await ouvrir(page); await ecrire(page, 'Agrandis le titre'); await envoyer(page);
    await page.getByText('Remarque ajoutée au plan').waitFor();
    const d = demande(); attendre(d && d.action === 'note' && d.id === PID && d.text === 'Agrandis le titre', 'demande reçue : ' + JSON.stringify(d));
  });
  await controle('« Appliquer mes remarques » lance la revue du bon projet', async (page) => {
    await ouvrir(page); await page.getByRole('button', { name: 'Appliquer mes remarques' }).first().click();
    for (let i = 0; i < 40 && !demande(); i++) await page.waitForTimeout(50);
    const d = demande(); attendre(d && d.action === 'review' && d.id === PID, 'demande reçue : ' + JSON.stringify(d));
  });
  await controle('Rôles : le choix reste après rechargement', async (page) => {
    await page.goto(base + '/#/parametres/roles'); await page.locator('#roles-executeur').selectOption('codex_exec');
    await page.getByRole('button', { name: 'Enregistrer' }).click(); await page.getByText('Choix enregistré sur le serveur').waitFor();
    // Copie locale effacée : la valeur relue vient forcément du serveur.
    await page.evaluate(() => localStorage.clear()); await page.reload();
    await page.waitForFunction(() => document.querySelector('#roles-executeur')?.value === 'codex_exec');
  });

  // --- Essayer de casser
  await controle('Message vide : rien ne part', async (page) => {
    await ouvrir(page); await ecrire(page, '   '); await envoyer(page); await page.waitForTimeout(400);
    attendre(!demande(), 'une demande vide est partie');
  });
  await controle('Sans dossier : message clair, rien ne part', async (page) => {
    await atelier(page); await ecrire(page, 'Un site'); await envoyer(page);
    await page.getByText('Choisis d’abord le dossier').waitFor(); attendre(!demande(), 'une demande est partie');
  });
  await controle('Double clic sur Envoyer : une seule requête', async (page) => {
    let n2 = 0; page.on('request', (q) => { if (/\/note$/.test(q.url())) n2++; });
    await ouvrir(page); await ecrire(page, 'Une fois'); await page.locator('.at-envoyer').dblclick(); await page.waitForTimeout(600);
    attendre(n2 === 1, n2 + ' requêtes envoyées');
  });
  await controle('Remarque de 3 500 caractères : acceptée, ou refusée avec la vraie limite', async (page) => {
    await ouvrir(page); await ecrire(page, 'a'.repeat(3500)); await envoyer(page);
    await page.waitForFunction(() => /Remarque ajoutée|Remarque refusée|Demande refusée|trop longue|Erreur réseau/.test(document.querySelector('.at-msgs').textContent));
    const t = await page.locator('.at-msgs').innerText();
    attendre(/Remarque ajoutée/.test(t) || /3 000/.test(t), 'refusée, mais le message annonce une autre limite que celle du serveur (3 000)');
  });
  await controle('Demande déjà en cours : message clair, texte gardé', async (page) => {
    await ouvrir(page); fs.writeFileSync(DEMANDE, '{"action":"occupe"}');
    await ecrire(page, 'Texte à garder'); await envoyer(page); await page.getByText('déjà en cours').first().waitFor();
    attendre(await page.locator('#at-saisie').inputValue() === 'Texte à garder', 'le texte saisi est perdu');
    attendre(demande().action === 'occupe', 'la demande en cours a été écrasée');
  });
  await controle('Réseau coupé : message clair, texte gardé, nouvel envoi possible', async (page) => {
    await ouvrir(page); await page.route('**/note', (r) => r.abort());
    await ecrire(page, 'Texte à garder'); await envoyer(page); await page.getByText('Erreur réseau').waitFor();
    attendre(await page.locator('#at-saisie').inputValue() === 'Texte à garder', 'le texte saisi est perdu');
    await page.unroute('**/note'); await envoyer(page); await page.getByText('Remarque ajoutée au plan').waitFor();
  });
  await controle('Titre contenant du code : affiché comme du texte', async (page) => {
    for (const h of ['atelier', 'projets']) {
      await page.goto(base + '/#/' + h); await page.getByText('<img src=x').first().waitFor();
      attendre(!(await page.evaluate(() => window.__pirate)), 'le code du titre a été exécuté sur ' + h);
    }
  });

  // --- Chaque page sur chaque écran
  for (const [ecran, width, height] of ECRANS) {
    await controle('Pages sur ' + ecran, async (page) => {
      const defauts = [];
      for (const h of PAGES) {
        await page.goto(base + '/#/' + h); await page.locator('main > h1').waitFor({ state: 'attached' }); await page.waitForTimeout(900);
        await page.screenshot({ path: path.join(SORTIE, ecran + '-' + h.replace('/', '-') + '.png') });
        const trop = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (trop > 1) defauts.push(h + ' déborde de ' + trop + ' px');
        if (h === 'atelier') {
          // Petit écran : la saisie s'ouvre avec le crayon.
          const crayon = page.locator('.at-vue-ecrire');
          if (await crayon.isVisible()) {
            await crayon.click(); await page.waitForTimeout(600);
            await page.screenshot({ path: path.join(SORTIE, ecran + '-atelier-ecrire.png') });
          }
          const b = await page.locator('.at-envoyer').boundingBox();
          if (!b || b.y < 0 || b.y + b.height > height || b.x < 0 || b.x + b.width > width) defauts.push('bouton Envoyer hors écran');
        }
      }
      attendre(!defauts.length, defauts.join(' ; '));
    }, { width, height });
  }
  const echecs = resultats.filter((r) => r.statut === 'ÉCHEC').length;
  fs.writeFileSync(path.join(SORTIE, 'resultats.json'), JSON.stringify(resultats, null, 2) + '\n');
  console.log(`\n${resultats.length - echecs} réussis, ${echecs} en échec. Captures à regarder : ${SORTIE}`);
  return echecs ? 1 : 0;
}

main().catch((e) => { console.error('INCONNU  le parcours s’est arrêté : ' + e.message); return 2; }).then(async (code) => {
  if (nav) await nav.close().catch(() => {});
  if (web) web.close();
  if (api) api.kill();
  process.exitCode = code;
});
