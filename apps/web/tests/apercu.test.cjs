const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const A = require('../apercu.js');

const PARENT = 'https://mondev.z12.agency/#/atelier';

test('cause : sans base, une ancre du cadre pointe vers Mon Dev Z12', () => {
  assert.strictEqual(new URL('#/catalogue', PARENT).href, 'https://mondev.z12.agency/#/catalogue');
});

test('avec la base about:srcdoc, les ancres restent dans la page', () => {
  for (const ancre of ['#/catalogue', '#/ajout', '#/livre/l-1', '#menu']) {
    const url = new URL(ancre, 'about:srcdoc');
    assert.strictEqual(url.protocol, 'about:');
    assert.strictEqual(url.hash, ancre);
    assert.ok(!url.href.includes('mondev'));
  }
});

test('les appels relatifs ne peuvent plus viser l API de Mon Dev', () => {
  assert.throws(() => new URL('api/v1/livres', 'about:srcdoc'));
});

test('la base est le premier élément du head, avant une base du projet', () => {
  const sortie = A.preparer('<!doctype html><html lang="fr"><head><base href="/x/"><title>Bibliothèque</title></head><body></body></html>');
  const tete = sortie.indexOf('<head>');
  assert.strictEqual(sortie.indexOf(A.BASE), tete + '<head>'.length);
  assert.ok(sortie.indexOf(A.BASE) < sortie.indexOf('<base href="/x/">'));
  assert.ok(sortie.includes('<title>Bibliothèque</title>'));
});

test('document sans head, sans html ou vide', () => {
  assert.ok(A.preparer('<html><body>x</body></html>').startsWith('<html><head>' + A.BASE));
  assert.ok(A.preparer('<!DOCTYPE html><p>x</p>').startsWith('<!DOCTYPE html>' + A.BASE));
  assert.ok(A.preparer('<p>x</p>').startsWith(A.BASE));
  assert.ok(A.preparer(null).startsWith(A.BASE));
});

test('le script de garde est du JavaScript valide et bloque liens et formulaires sortants', () => {
  const sortie = A.preparer('<head></head>');
  const code = /<script data-apercu-garde>([\s\S]*?)<\/script>/.exec(sortie)[1];
  assert.doesNotThrow(() => new Function(code));
  assert.match(code, /"click"/);
  assert.match(code, /"submit"/);
});

test('le contenu du projet est gardé tel quel, sans marque de Mon Dev ajoutée', () => {
  const html = '<head></head><body><h1>Bibliothèque de quartier</h1></body>';
  const sortie = A.preparer(html);
  assert.ok(sortie.includes('<h1>Bibliothèque de quartier</h1>'));
  assert.ok(!/mon[\s-]*dev/i.test(sortie));
});

test('l Atelier passe toujours par preparer avant srcdoc, et charge apercu.js', () => {
  const atelier = fs.readFileSync(path.join(__dirname, '..', 'atelier.js'), 'utf8');
  const affectations = atelier.match(/\.srcdoc\s*=\s*[^;]+/g) || [];
  assert.ok(affectations.length >= 1);
  // L'onglet Démo reçoit des modèles déjà préparés (srcdoc: Apercu.preparer(...)) et les pose tels quels.
  const demo = /\.srcdoc\s*=\s*m\.srcdoc$/;
  for (const a of affectations) assert.ok(/Apercu\.preparer\(/.test(a) || demo.test(a), a);
  if (affectations.some((a) => demo.test(a))) assert.match(atelier, /srcdoc: Apercu\.preparer\(m\.contenu\)/);
  const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(index.indexOf('apercu.js') > -1 && index.indexOf('apercu.js') < index.indexOf('atelier.js'));
});
