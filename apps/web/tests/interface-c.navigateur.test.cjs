'use strict';
// Parcours réel de l'interface C dans un vrai Chromium (navigateur du banc), sur une API de test :
// la page se charge sans erreur, un projet s'ouvre, l'aperçu propose le prototype vivant et la carte
// d'une solution livrée avec une remarque montre « Appliquer mes remarques ». Ignoré sans navigateur.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const WEB = path.join(__dirname, '..');
const PID = 'p-20261213-031327-f200';

function chromium() {
  const dossier = process.env.MONDEV_BROWSER_DIR || '/opt/mondev-browser';
  try {
    const mod = require(require.resolve('playwright-core', { paths: [path.join(dossier, 'node_modules')] }));
    const nav = process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(dossier, 'browsers');
    let exe = mod.chromium.executablePath();
    if (!fs.existsSync(exe) && fs.existsSync(nav)) {
      const d = fs.readdirSync(nav).find((n) => /^chromium_headless_shell/.test(n));
      if (d) exe = path.join(nav, d, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
    }
    return fs.existsSync(exe) ? { mod: mod.chromium, exe } : null;
  } catch { return null; }
}
const NAV = chromium();

const PROJET = {
  id: PID, titre: 'Réservation de salles', etat: 'construit', creee: '2026-12-13T03:13:27Z', message: 'Construction terminee.',
  statut: 'completed', phase: 'complet', variante: 'A', direction: 1, mode: 'fullstack', modeEff: 'fullstack', contrat: true,
  questions: [], verdict: 'REVISE', approval: true, tours_correction: 0, reprise: false, reserves_acceptees: [], resume: '',
  remarques: [], remarques_a_appliquer: 1, zip_disponible: false,
  bilan: [{ controle: 'tests', statut: 'pass', compteurs: { tests: 35, pass: 35, fail: 0 } }, { controle: 'interface', statut: 'pass', compteurs: {} }],
};
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.woff2': 'font/woff2' };

function api(u) {
  if (u.pathname === '/api/turns') return { projets: [PROJET] };
  if (u.pathname === `/api/projects/${PID}/files`) return { files: ['index.html'] };
  if (u.pathname === `/api/projects/${PID}/file` && u.searchParams.get('path') === 'index.html') return { content: '<!doctype html><title>Salles</title><h1>Salles</h1>' };
  if (u.pathname === `/api/projects/${PID}/prototype`) return { url: `https://prototype.z12labs.cloud/p/${PID}/${'a'.repeat(32)}/` };
  if (u.pathname === '/api/credit' || u.pathname === '/api/subscriptions') return {};
  return null;
}

test('interface C : chargement, projet, prototype vivant, Appliquer mes remarques', { skip: NAV ? false : 'navigateur du banc absent' }, async () => {
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x');
    if (u.pathname.startsWith('/api/')) {
      const b = api(u); r.writeHead(b ? 200 : 404, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(b || { error: 'not_found' })); return;
    }
    const f = path.join(WEB, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
    if (!f.startsWith(WEB + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f));
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const nav = await NAV.mod.launch({ executablePath: NAV.exe });
  try {
    const page = await nav.newPage({ viewport: { width: 1400, height: 860 } });
    const erreurs = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await page.route('https://prototype.z12labs.cloud/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Prototype</h1>' }));
    // Une requête annulée parce qu'on quitte la page (cadre du prototype) n'est pas une erreur.
    page.on('requestfailed', (q) => { if (!/ERR_ABORTED/.test((q.failure() || {}).errorText || '')) erreurs.push('échec ' + q.url()); });
    await page.goto(base + '/#/atelier');
    await page.getByText('Réservation de salles').first().waitFor({ timeout: 10000 });
    await page.getByText('Appliquer mes remarques').first().waitFor({ timeout: 10000 });
    await page.locator('.at-projet').first().click();
    await page.locator('.at-tab', { hasText: 'Aperçu' }).first().click();
    await page.getByText('Prototype vivant (front + back-end)').waitFor({ timeout: 10000 });
    assert.equal(await page.locator('iframe[title="Prototype vivant"]').count(), 1);
    // En-tête compact : l'état du projet tient en peu de hauteur sur un écran d'ordinateur.
    const haut = await page.locator('.at > .at-etat').evaluate((e) => e.getBoundingClientRect().height);
    assert.ok(haut < 120, 'en-tête trop haut : ' + haut);
    // Menu du site visible dans l'Atelier, comme sur les autres pages.
    assert.ok(await page.locator('header.entete nav#nav a').first().isVisible());
    // Page Projets : la même liste, et un clic ouvre le projet dans l'Atelier.
    await page.locator('nav#nav a', { hasText: 'Projets' }).click();
    await page.locator('a.item[data-projet]').first().click();
    await page.locator('.at-projet[aria-current="true"]').first().waitFor({ timeout: 10000 });
    // Mobile : pastille sous le titre, titre de page masqué visuellement.
    await page.setViewportSize({ width: 390, height: 800 });
    await page.waitForTimeout(400);
    const tete = await page.locator('.at-carte-tete').first().evaluate((e) => getComputedStyle(e).flexDirection);
    assert.equal(tete, 'column');
    const h1 = await page.locator('main > h1').evaluate((e) => e.getBoundingClientRect().width);
    assert.ok(h1 <= 1, 'libellé vertical encore visible');
    assert.deepStrictEqual(erreurs, []);
  } finally {
    await nav.close(); srv.close();
  }
});

// Zaki, 26 déc. 2026 : « Relancer la mission » en haut et « Le modèle travaille » en bas, en même temps.
test('mission finie, construction en cours : une seule information, aucun bouton de relance', { skip: NAV ? false : 'navigateur du banc absent' }, async () => {
  const mission = { statut: 'bloquee', debut: '2026-12-26T03:00:00Z', fin: '2026-12-26T04:00:00Z', etapes: 3, budget: 6, journal: [{ texte: 'Étape 1 : construction de la solution.' }],
    rapport: { verifie: [], non_verifie: [], points_faibles: [], a_revoir: ['Relecture du diff : REVISE, remarques à corriger.'] } };
  const projet = { ...PROJET, espace: 'autonome', etat: 'construction_en_cours', phase: 'complet', message: 'Construction en cours (un seul tour de Claude).', bilan: null, diagnostic_echec: { code: 'preuves_projet_echec', action: 'Consulter les contrôles en échec et corriger le projet.' }, debut: '2026-12-26T18:12:45Z', mission };
  const recus = [];
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x');
    if (q.method === 'POST') { let c = ''; q.on('data', (d) => { c += d; }); q.on('end', () => { recus.push([u.pathname, c]); r.writeHead(202, { 'Content-Type': 'application/json' }); r.end('{"ok":true}'); }); return; }
    if (u.pathname.startsWith('/api/')) {
      const b = u.pathname === '/api/turns' ? { projets: [projet] } : api(u);
      r.writeHead(b ? 200 : 404, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(b || { error: 'not_found' })); return;
    }
    const f = path.join(WEB, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
    if (!f.startsWith(WEB + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f));
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const nav = await NAV.mod.launch({ executablePath: NAV.exe });
  try {
    const page = await nav.newPage({ viewport: { width: 1366, height: 650 } });
    const ouvrir = async () => {
      await page.goto('about:blank');
      await page.goto(`http://127.0.0.1:${srv.address().port}/#/atelier`);
      await page.locator('#at-espace').selectOption('autonome');
      await page.locator('.at-projet').first().click();
      await page.locator('.at-mission').first().waitFor({ timeout: 10000 });
    };
    await ouvrir();
    const carte = page.locator('.at-mission').first();
    await page.getByText('Mon Dev travaille : rien à relancer.').waitFor({ timeout: 10000 });
    assert.match(await carte.innerText(), /Construction en cours/);
    assert.doesNotMatch(await carte.innerText(), /REVISE|Mission bloquée/);
    assert.equal(await page.getByRole('button', { name: /Relancer la mission/ }).count(), 0);
    assert.equal(await page.getByText('Consulter les contrôles en échec').count(), 0, 'conseil d’un échec passé affiché pendant le travail');
    // Tout est grisé et sans effet : un clic forcé ne part pas au serveur (Zaki, 26 déc. 2026).
    await page.locator('#at-projet-choix').evaluate((e) => { if (!e.disabled) throw new Error('liste Projet active'); });
    const zone = page.getByRole('textbox', { name: 'Message pour la boucle' });
    // D23 : la zone d'écriture reste ouverte ; vide, elle n'envoie rien ; remplie, elle met en file.
    assert.ok(await zone.isEnabled());
    assert.match(await zone.getAttribute('placeholder'), /Mon Dev travaille/);
    const actifs = await page.locator('.at-carte button:enabled, .at-carte select:enabled').count();
    assert.equal(actifs, 0, 'commande encore active dans la carte');
    const envois = [];
    page.on('request', (q) => { if (q.method() === 'POST') envois.push(q.url()); });
    for (const b of await page.locator('.at-carte button, .at-saisie button, button:has-text("Mettre en file")').all()) { await b.click({ force: true, timeout: 1000 }).catch(() => {}); await b.evaluate((e) => e.click()); }
    assert.deepStrictEqual(envois, []);
    await zone.fill('Ajoute un menu'); await page.getByRole('button', { name: 'Mettre en file' }).click();
    await page.getByText('Ajouté à la file d’attente').waitFor({ timeout: 10000 });
    assert.deepStrictEqual(recus, [['/api/turns/' + PID + '/file', JSON.stringify({ text: 'Ajoute un menu' })]], 'une seule demande, dans la file, jamais une remarque directe');
    projet.file = [{ id: '1700000000001-00000001', texte: 'Ajoute un menu' }, { id: '1700000000002-00000002', texte: 'Un lot au texte long '.repeat(6).trim() }];
    await page.getByText('File d’attente (2)').waitFor({ timeout: 30000 });
    await page.setViewportSize({ width: 390, height: 800 });
    assert.ok(await page.locator('.at-file').first().evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'file qui déborde sur téléphone');
    if (process.env.CAPTURE) { await page.locator('.at-file').first().scrollIntoViewIfNeeded(); await page.waitForTimeout(800); await page.screenshot({ path: process.env.CAPTURE + '-file.png' }); }
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Retirer de la file : Ajoute un menu' }).click();
    await page.waitForTimeout(500);
    assert.deepStrictEqual(recus[1], ['/api/turns/' + PID + '/file-retirer', JSON.stringify({ lot: '1700000000001-00000001' })]);
    projet.file.shift(); projet.file_motif = 'la construction a échoué.';
    await page.getByText('File arrêtée : la construction a échoué.').waitFor({ timeout: 30000 });
    await page.setViewportSize({ width: 1366, height: 650 });
    if (process.env.CAPTURE) { await page.waitForTimeout(1500); await page.screenshot({ path: process.env.CAPTURE + '-pendant.png' }); }
    // L'étape finie en échec : le rapport et le bouton reviennent.
    projet.etat = 'construction_echec';
    await ouvrir();
    await page.getByRole('button', { name: /Relancer la mission/ }).first().waitFor({ timeout: 10000 });
    assert.ok(await zone.isEnabled());
    assert.ok(await page.getByText('Consulter les contrôles en échec').count() > 0);
    // Fin d'étape sans recharger : la zone se libère seule et le texte tapé reste.
    await zone.fill('Texte gardé');
    projet.etat = 'construction_en_cours'; await page.waitForFunction(() => document.querySelector('.at-envoyer').textContent === 'Mettre en file', null, { timeout: 30000 });
    projet.etat = 'construction_echec'; await page.waitForFunction(() => document.querySelector('.at-envoyer').textContent === 'Envoyer', null, { timeout: 30000 });
    assert.equal(await zone.inputValue(), 'Texte gardé');
    // Mission en cours : son suivi et son arrêt restent.
    projet.etat = 'construction_en_cours'; mission.statut = 'en_cours';
    await ouvrir();
    await page.getByRole('button', { name: /Arrêter la mission/ }).first().waitFor({ timeout: 10000 });
    assert.ok(await page.getByRole('button', { name: /Arrêter la mission/ }).first().isEnabled());
  } finally {
    await nav.close(); srv.close();
  }
});
