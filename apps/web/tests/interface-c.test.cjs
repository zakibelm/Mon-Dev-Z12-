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
