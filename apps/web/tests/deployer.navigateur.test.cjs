'use strict';
// Fenêtre « Déployer » de la page Prototypes, dans un vrai Chromium (navigateur du banc), sur un faux serveur :
// les trois choix (domaine perso, Vercel, plus tard), dans le bon ordre, et rien ne part avant le clic final.
// Ignoré sans navigateur. MONDEV_TEST_CHROME=/chemin/vers/chrome permet de le lancer sur un autre poste.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const WEB = path.join(__dirname, '..');
function chromium() {
  const dossier = process.env.MONDEV_BROWSER_DIR || '/opt/mondev-browser';
  for (const d of [path.join(dossier, 'node_modules'), process.env.MONDEV_TEST_PW || '']) {
    if (!d) continue;
    try {
      const mod = require(require.resolve('playwright-core', { paths: [d] }));
      let exe = process.env.MONDEV_TEST_CHROME || mod.chromium.executablePath();
      const nav = process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(dossier, 'browsers');
      if (!fs.existsSync(exe) && fs.existsSync(nav)) {
        const n = fs.readdirSync(nav).find((x) => /^chromium_headless_shell/.test(x));
        if (n) exe = path.join(nav, n, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
      }
      if (fs.existsSync(exe)) return { mod: mod.chromium, exe };
    } catch { /* suivant */ }
  }
  return null;
}
const NAV = chromium();
const VALIDE = 'p-20261222-014438-50bd', NEUF = 'p-20261221-120000-aaaa', VITRINE = 'p-20261220-100000-cccc', REMIS = 'p-20261219-090000-dddd';

function html(connexions) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${fs.readFileSync(path.join(WEB, 'etabli.css'), 'utf8').replace(/@font-face\{[^}]*\}/g, '')}</style></head>
<body><main id="m"></main><script>
window.appels = [];
window.fetch = function (u, o) { var m = (o && o.method) || 'GET'; if (m === 'POST') appels.push(m + ' ' + u + ' ' + (o.body || ''));
  var j = u === '/api/prototypes' ? { disponible: true, prototypes: [
      { id: '${VALIDE}', titre: 'Salon', mode: 'fullstack', statut: 'retire', espace: 'autonome', lien: '#', valide: true, github: null, destination: null },
      { id: '${NEUF}', titre: 'Salon 2', mode: 'fullstack', statut: 'ouvert', espace: 'supervise', lien: '#', valide: false, ip: '203.0.113.10' },
      { id: '${VITRINE}', titre: 'Vitrine', mode: 'front', statut: 'ouvert', espace: 'supervise', lien: '#', valide: false },
      { id: '${REMIS}', titre: 'Salon remis en ligne', mode: 'fullstack', statut: 'ouvert', espace: 'supervise', lien: '#', valide: true, github: { depot: 'x/y' }, destination: { type: 'vercel' } }] }
    : u === '/api/publication/connexions' ? ${JSON.stringify(connexions)} : { vercel: { url: 'https://vitrine.vercel.app' } };
  return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve(j); } }); };
</script><script>${fs.readFileSync(path.join(WEB, 'prototypes.js'), 'utf8')}</script>
<script>window.mondevPrototypes.page(document.getElementById('m'));</script></body></html>`;
}

async function ouvrir(nav, pid, connexions, bouton) {
  const p = await nav.newPage();
  await p.setContent(html(connexions || { github: { connecte: true }, vercel: { connecte: true } }));
  await p.click(`[data-prototype="${pid}"] button:has-text("${bouton || 'Déployer'}")`);
  await p.waitForSelector('dialog.md-deployer[open]');
  return p;
}
const appels = (p) => p.evaluate(() => window.appels);

test('fenêtre Déployer : domaine perso, Vercel, plus tard ; rien ne part avant le clic final', { skip: NAV ? false : 'navigateur du banc absent' }, async () => {
  const nav = await NAV.mod.launch({ executablePath: NAV.exe, args: ['--no-sandbox'] });
  try {
    // Domaine perso (choix par défaut) : nom invalide refusé sans appel ; nom valide : GitHub d'abord, puis le domaine.
    let p = await ouvrir(nav, NEUF);
    assert.strictEqual(await p.isChecked('input[value="domaine"]'), true);
    const notes = await p.textContent('dialog.md-deployer');
    assert.match(notes, /lien du prototype sera retiré/);
    assert.match(notes, /vraie base de production/);
    await p.fill('.md-dep-domaine', 'salon x'); await p.click('.md-dep-bas .btn');
    assert.match(await p.textContent('.md-dep-info'), /invalide/);
    assert.deepStrictEqual(await appels(p), []);
    await p.fill('.md-dep-domaine', ' https://Vitrine-Test.ca/ '); await p.click('.md-dep-bas .btn');
    await p.waitForSelector('dialog.md-deployer', { state: 'detached' });
    assert.deepStrictEqual(await appels(p), [`POST /api/prototypes/${NEUF}/livrer {}`, `POST /api/publication/${NEUF}/destination {"type":"domaine","domaine":"vitrine-test.ca"}`]);
    assert.match(await p.textContent(`[data-prototype="${NEUF}"] [role=status]`), /203\.0\.113\.10/);
    await p.close();

    // Vercel : refusé avant tout envoi quand Vercel n'est pas connecté ; sinon GitHub puis Vercel.
    p = await ouvrir(nav, VALIDE, { github: { connecte: true }, vercel: { connecte: false } });
    await p.check('input[value="vercel"]'); await p.click('.md-dep-bas .btn');
    await p.waitForFunction(() => /Vercel n’est pas connecté/.test(document.querySelector('.md-dep-info').textContent));
    assert.deepStrictEqual(await appels(p), []);
    await p.close();
    p = await ouvrir(nav, VALIDE);
    await p.check('input[value="vercel"]'); await p.click('.md-dep-bas .btn');
    await p.waitForSelector('dialog.md-deployer', { state: 'detached' });
    assert.deepStrictEqual(await appels(p), [`POST /api/prototypes/${VALIDE}/livrer {}`, `POST /api/publication/${VALIDE}/destination {"type":"vercel"}`]);
    await p.close();

    // Projet validé, prototype remis en ligne : « Retirer le lien du prototype », jamais « Refuser et supprimer ».
    p = await nav.newPage(); await p.setContent(html({ github: { connecte: true }, vercel: { connecte: true } }));
    assert.strictEqual(await p.locator(`[data-prototype="${REMIS}"] button:has-text("Retirer le lien du prototype")`).count(), 1);
    assert.strictEqual(await p.locator(`[data-prototype="${REMIS}"] button:has-text("Refuser et supprimer")`).count(), 0);
    assert.strictEqual(await p.locator(`[data-prototype="${NEUF}"] button:has-text("Refuser et supprimer")`).count(), 1);
    await p.close();

    // Redéploiement d'un projet déjà sur GitHub, prototype remis en ligne : Vercel, puis retrait du lien (un seul lien par étape).
    p = await ouvrir(nav, REMIS, null, 'Changer la mise en ligne');
    await p.check('input[value="vercel"]'); await p.click('.md-dep-bas .btn');
    await p.waitForSelector('dialog.md-deployer', { state: 'detached' });
    assert.deepStrictEqual(await appels(p), [`POST /api/publication/${REMIS}/destination {"type":"vercel"}`, `POST /api/prototypes/${REMIS}/retirer {}`]);
    await p.close();

    // Plus tard : rien vers GitHub ni Vercel ; un projet pas encore validé est validé, puis marqué.
    p = await ouvrir(nav, NEUF);
    await p.check('input[value="attente"]'); await p.click('.md-dep-bas .btn');
    await p.waitForSelector('dialog.md-deployer', { state: 'detached' });
    assert.deepStrictEqual(await appels(p), [`POST /api/prototypes/${NEUF}/valider {}`, `POST /api/publication/${NEUF}/attente {"attente":true}`]);
    await p.close();

    // Site vitrine : « Domaine perso » désactivé, Vercel proposé par défaut.
    p = await ouvrir(nav, VITRINE);
    assert.strictEqual(await p.isDisabled('input[value="domaine"]'), true);
    assert.strictEqual(await p.isChecked('input[value="vercel"]'), true);
    await p.close();

    // Annuler : la fenêtre se ferme, aucun appel.
    p = await ouvrir(nav, VALIDE);
    await p.click('.md-dep-bas .at-btn2');
    assert.strictEqual(await p.$('dialog.md-deployer'), null);
    assert.deepStrictEqual(await appels(p), []);
    await p.close();
  } finally { await nav.close(); }
});
