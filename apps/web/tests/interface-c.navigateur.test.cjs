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
