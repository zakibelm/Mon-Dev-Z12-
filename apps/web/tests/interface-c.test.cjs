'use strict';
// Interface C (« L'établi ») intégrée à Mon Dev : branchée sur la vraie API, sans bouchon de démo.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const WEB = path.join(__dirname, '..');
const index = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
const atelier = fs.readFileSync(path.join(WEB, 'atelier.js'), 'utf8');

test('aucun bouchon de démo : l API réelle répond', () => {
  assert.ok(!/demo(-bouchons)?\.js/.test(index));
  assert.ok(!fs.existsSync(path.join(WEB, 'demo.js')) && !fs.existsSync(path.join(WEB, 'demo-bouchons.js')));
  assert.ok(!/ATELIER_BOUCHONS|localStorage\.setItem\(['"]projets/.test(atelier));
});

test('toutes les ressources locales de la page existent', () => {
  const refs = [...index.matchAll(/(?:src|href)="([^"#:]+?)(?:\?[^"]*)?"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 8);
  for (const r of refs) assert.ok(fs.existsSync(path.join(WEB, r)), r);
});

test('ordre des scripts : apercu, bilan puis atelier ; disposition C', () => {
  assert.match(index, /data-variante="c"/);
  const i = (n) => index.indexOf(n);
  assert.ok(i('apercu.js') < i('bilan.js') && i('bilan.js') < i('atelier.js'));
  assert.ok(i('vendor/gsap.min.js') < i('vie.js') && i('vie.js') < i('atelier.js'));
});

test('fonctions de Mon Dev gardées : prototype vivant, preuves, remarques après livraison', () => {
  assert.match(atelier, /'\/api\/projects\/' \+ pid \+ '\/prototype'/);
  assert.match(atelier, /Bilan\.urlPrototype\(k\.url, pid\)/);
  assert.match(atelier, /Bilan\.ligne\(b\)/);
  assert.equal((atelier.match(/act\(box, 'Appliquer mes remarques', 'review', pr\);/g) || []).length, 2);
  assert.match(atelier, /'\/api\/turns\/' \+ tgt \+ '\/note'/);
});

test('le déploiement copie les dossiers vendor et polices', () => {
  const deploy = fs.readFileSync(path.join(WEB, '..', '..', 'ops', 'deploy.sh'), 'utf8');
  assert.match(deploy, /for sd in vendor polices/);
});

test('retouches : page Projets sur la même liste, menu dans l en-tête partout, en-tête compact', () => {
  assert.match(index, /'\/projets':\{t:'Projets',top:'\/projets',f:projets\}/);
  assert.match(index, /fetch\('\/api\/turns'/);
  assert.match(index, /sessionStorage\.setItem\('mondev\.ouvrir',pr\.id\)/);
  assert.match(atelier, /sessionStorage\.getItem\('mondev\.ouvrir'\)/);
  assert.match(atelier, /window\.mondevLibelle = function \(pr\)/);
  const dispo = fs.readFileSync(path.join(WEB, 'disposition-c.css'), 'utf8');
  assert.ok(!/header\.entete\{display:none\}/.test(dispo), 'l en-tête du site reste visible dans l Atelier');
  assert.ok(!/at-nav-copie/.test(atelier + dispo));
  assert.match(dispo, /\.at-etat > \.at-etat-etape\{order:1;margin:0;font-size:22px/);
  assert.match(dispo, /\.at-carte-tete\{flex-direction:column/);
});

test('logo Mon Dev Z12 : en-tête, favicon et icône d écran d accueil', () => {
  assert.match(index, /<img class="brand-logo" src="logo-mondev-96\.png" alt="" width="32" height="32">/);
  assert.match(index, /rel="icon" type="image\/png" sizes="32x32" href="favicon-32\.png"/);
  assert.match(index, /rel="apple-touch-icon" href="apple-touch-icon\.png"/);
  for (const f of ['logo-mondev-96.png', 'favicon-32.png', 'favicon-192.png', 'apple-touch-icon.png']) {
    const b = fs.readFileSync(path.join(WEB, f));
    assert.equal(b.subarray(1, 4).toString(), 'PNG', f);
  }
});
