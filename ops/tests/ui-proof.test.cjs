'use strict';
// Preuve « interface vivante » : fonctions pures sans navigateur, puis le parcours complet
// dans un vrai navigateur quand playwright-core et chromium sont installés (sinon : ignoré).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const U = require('../lib/ui-proof.cjs');

test('marqueur unique et reconnaissable', () => {
  assert.strictEqual(U.marqueur('abcdef12'), 'Essai-banc-abcdef');
  const a = U.marqueur();
  const b = U.marqueur();
  assert.match(a, /^Essai-banc-[0-9a-f]{6}$/);
  assert.notStrictEqual(a, b);
});

test('valeurs des champs selon leur type', () => {
  const m = 'Essai-banc-abcdef';
  const jour = new Date('2026-12-13T12:00:00Z');
  assert.deepStrictEqual(U.valeurChamp({ tag: 'input', type: 'text' }, m), { action: 'remplir', valeur: m, marque: m });
  assert.deepStrictEqual(U.valeurChamp({ tag: 'input', type: '' }, m), { action: 'remplir', valeur: m, marque: m });
  assert.deepStrictEqual(U.valeurChamp({ tag: 'textarea' }, m), { action: 'remplir', valeur: m, marque: m });
  assert.strictEqual(U.valeurChamp({ tag: 'input', type: 'text', maxlength: '5' }, m).valeur, 'Essai');
  assert.strictEqual(U.valeurChamp({ tag: 'input', type: 'email' }, m).valeur, 'essai@exemple.ca');
  assert.strictEqual(U.valeurChamp({ tag: 'input', type: 'number' }, m).valeur, '1');
  assert.strictEqual(U.valeurChamp({ tag: 'input', type: 'number', min: '3' }, m).valeur, '3');
  assert.strictEqual(U.valeurChamp({ tag: 'input', type: 'number', max: '0' }, m).valeur, '0');
  assert.strictEqual(U.valeurChamp({ tag: 'input', type: 'date' }, m, jour).valeur, '2027-01-12');
  assert.strictEqual(U.valeurChamp({ tag: 'input', type: 'date', min: '2027-03-01' }, m, jour).valeur, '2027-03-01');
  assert.strictEqual(U.valeurChamp({ tag: 'input', type: 'date', max: '2026-12-20' }, m, jour).valeur, '2026-12-20');
  assert.strictEqual(U.valeurChamp({ tag: 'input', type: 'time' }, m).valeur, '10:00');
  assert.strictEqual(U.valeurChamp({ tag: 'input', type: 'time', min: '13:30' }, m).valeur, '13:30');
  // Adresse en cases séparées : une vraie adresse publique, jamais la marque.
  for (const [nom, type, valeur] of [['numero_civique', 'text', '435'], ['numero_civique', 'number', '435'], ['rue', 'text', 'boulevard Iberville'], ['ville', 'text', 'Repentigny'], ['code_postal', 'text', 'J6A 2B6']]) {
    assert.deepStrictEqual(U.valeurChamp({ tag: 'input', type, nom }, m), { action: 'remplir', valeur });
  }
  assert.deepStrictEqual(U.valeurChamp({ tag: 'select', options: [{ value: '' }, { value: 'b', disabled: true }, { value: 'c' }] }, m), { action: 'choisir', valeur: 'c' });
  assert.deepStrictEqual(U.valeurChamp({ tag: 'select', options: [{ value: '' }] }, m), { action: 'ignorer' });
  assert.deepStrictEqual(U.valeurChamp({ tag: 'input', type: 'checkbox', required: true }, m), { action: 'cocher' });
  assert.deepStrictEqual(U.valeurChamp({ tag: 'input', type: 'checkbox' }, m), { action: 'ignorer' });
  assert.deepStrictEqual(U.valeurChamp({ tag: 'input', type: 'radio', premierDuGroupe: true }, m), { action: 'cocher' });
  for (const type of ['hidden', 'submit', 'file', 'button']) {
    assert.deepStrictEqual(U.valeurChamp({ tag: 'input', type }, m), { action: 'ignorer' });
  }
});

test('chaînes des données et JSON non vide', () => {
  assert.deepStrictEqual(U.chainesDonnees([{ id: 1, titre: 'Kamouraska', a: 'ok', d: '2026-12-13T10:00:00Z' }]), ['Kamouraska']);
  assert.ok(U.jsonNonVide([{}]));
  assert.ok(U.jsonNonVide({ a: 1 }));
  assert.ok(!U.jsonNonVide([]));
  assert.ok(!U.jsonNonVide({}));
  assert.ok(!U.jsonNonVide(null));
});

test('chemins api relatifs à la page seulement', () => {
  const page = 'http://127.0.0.1:8092/';
  assert.strictEqual(U.cheminApi('http://127.0.0.1:8092/api/v1/livres?x=1', page), 'api/v1/livres');
  assert.strictEqual(U.cheminApi('http://127.0.0.1:8092/sante', page), null);
  assert.strictEqual(U.cheminApi('http://autre.test/api/v1/livres', page), null);
  assert.strictEqual(U.cheminApi('https://h/p/x/t/api/v1/a', 'https://h/p/x/t/#/catalogue'), 'api/v1/a');
  assert.strictEqual(U.cheminApi('https://h/api/v1/a', 'https://h/p/x/t/'), null);
});

test('adresse invalide refusée sans navigateur', () => {
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'lib', 'ui-proof.cjs'), 'http://exemple.ca/'], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0);
  assert.strictEqual(JSON.parse(r.stdout.trim()).status, 'error');
});

// Parcours complet : seulement si playwright-core et son chromium sont installés.
function navigateur() {
  const dossier = process.env.MONDEV_BROWSER_DIR || '/opt/mondev-browser';
  const chemins = [path.join(dossier, 'node_modules')];
  try {
    const module = require.resolve('playwright-core', { paths: chemins });
    const { chromium } = require(module);
    if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync(path.join(dossier, 'browsers'))) {
      process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(dossier, 'browsers');
    }
    // Le banc installe chromium-headless-shell : executablePath() designe le chromium complet,
    // absent ; on cherche donc un chromium (complet ou headless shell) dans le dossier des navigateurs.
    const exe = chromium.executablePath();
    const dossierNav = process.env.PLAYWRIGHT_BROWSERS_PATH;
    const present = fs.existsSync(exe) ||
      (!!dossierNav && fs.existsSync(dossierNav) && fs.readdirSync(dossierNav).some((n) => /^chromium/.test(n)));
    return present ? path.dirname(path.dirname(module)) : null;
  } catch {
    return null;
  }
}
const NODE_PATH = navigateur();
const SAUT = NODE_PATH ? false : 'navigateur du banc absent (playwright-core + chromium) : parcours réel ignoré';

function demarrer(projet, port) {
  const env = { PATH: process.env.PATH, PORT: String(port), HOST: '127.0.0.1', DATABASE_PATH: path.join(projet, 'app-test.db') };
  const enfant = spawn(process.execPath, ['src/index.js'], { cwd: path.join(projet, 'serveur'), env, stdio: 'ignore' });
  return new Promise((resolve) => setTimeout(() => resolve(enfant), 800));
}
function prouver(port) {
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'lib', 'ui-proof.cjs'), 'http://127.0.0.1:' + port + '/'],
    { encoding: 'utf8', timeout: 70000, env: { ...process.env, NODE_PATH } });
  return JSON.parse(r.stdout.trim().split('\n').pop());
}

test('parcours réel : projet vivant accepté', { skip: SAUT }, async () => {
  const projet = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-vivant-'));
  fs.cpSync(path.join(__dirname, 'fixtures', 'fullstack-vivant'), projet, { recursive: true });
  const enfant = await demarrer(projet, 18421);
  try {
    const r = prouver(18421);
    assert.strictEqual(r.status, 'pass', r.reason);
  } finally {
    enfant.kill();
    fs.rmSync(projet, { recursive: true, force: true });
  }
});

test('parcours réel : coquille vide refusée', { skip: SAUT }, async () => {
  const projet = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-coquille-'));
  fs.cpSync(path.join(__dirname, 'fixtures', 'fullstack-vivant'), projet, { recursive: true });
  fs.writeFileSync(path.join(projet, 'index.html'), '<!doctype html><html lang="fr"><head><title>Vide</title></head><body><h1>Bientôt</h1><script>fetch("api/v1/livres")</script></body></html>');
  const enfant = await demarrer(projet, 18422);
  try {
    const r = prouver(18422);
    assert.strictEqual(r.status, 'fail');
    assert.match(r.reason, /affichees|navigation|formulaire/);
  } finally {
    enfant.kill();
    fs.rmSync(projet, { recursive: true, force: true });
  }
});

function varianteTemoin(prefixe, transformer) {
  const projet = fs.mkdtempSync(path.join(os.tmpdir(), prefixe));
  fs.cpSync(path.join(__dirname, 'fixtures', 'fullstack-vivant'), projet, { recursive: true });
  const fichier = path.join(projet, 'index.html');
  const avant = fs.readFileSync(fichier, 'utf8');
  const apres = transformer(avant);
  assert.notStrictEqual(apres, avant, 'variante du projet temoin non appliquee');
  fs.writeFileSync(fichier, apres);
  return projet;
}

test('parcours réel : formulaire qui reste sur son écran accepté (relu sur la liste)', { skip: SAUT }, async () => {
  const projet = varianteTemoin('ui-surplace-', (h) => h.replace("location.hash = '#/catalogue';", "document.getElementById('etat').textContent = 'Livre ajouté.';"));
  const enfant = await demarrer(projet, 18423);
  try {
    const r = prouver(18423);
    assert.strictEqual(r.status, 'pass', r.reason);
  } finally {
    enfant.kill();
    fs.rmSync(projet, { recursive: true, force: true });
  }
});

test('parcours réel : faux magasin dans le navigateur refusé', { skip: SAUT }, async () => {
  const projet = varianteTemoin('ui-faux-', (h) => h
    .replace("vue.innerHTML = '<h1>Catalogue</h1>';\n    return erreur('Le serveur ne répond pas, réessayez.');",
      "livres = JSON.parse(localStorage.getItem('livres') || '[]');")
    .replace("if (!r || !r.ok) { document.getElementById('etat')",
      "if (!r || !r.ok) { const l = JSON.parse(localStorage.getItem('livres') || '[]'); l.push(d); localStorage.setItem('livres', JSON.stringify(l)); e.target.reset(); location.hash = '#/catalogue'; return; } if (false) { document.getElementById('etat')"));
  const enfant = await demarrer(projet, 18424);
  try {
    const r = prouver(18424);
    assert.strictEqual(r.status, 'fail');
    assert.match(r.reason, /faux magasin/);
  } finally {
    enfant.kill();
    fs.rmSync(projet, { recursive: true, force: true });
  }
});

test('parcours réel : recherche ignorée, champ année numérique rempli par un nombre', { skip: SAUT }, async () => {
  const projet = varianteTemoin('ui-recherche-', (h) => h
    .replace("vue.innerHTML = '<h1>Catalogue</h1><ul id=\"liste\"></ul>';",
      "vue.innerHTML = '<h1>Catalogue</h1><form role=\"search\" onsubmit=\"return false\"><input type=\"search\" name=\"q\"><button>Chercher</button></form><ul id=\"liste\"></ul>';")
    .replace("'<label>Auteur <input name=\"auteur\" required></label>",
      "'<label>Auteur <input name=\"auteur\" required></label><label>Année <input name=\"annee\" inputmode=\"numeric\" required></label>")
    .replace("const d = Object.fromEntries(new FormData(e.target));",
      "const d = Object.fromEntries(new FormData(e.target)); if (!/^\\d{4}$/.test(d.annee)) { document.getElementById('etat').textContent = 'Année invalide'; return; }"));
  const enfant = await demarrer(projet, 18425);
  try {
    const r = prouver(18425);
    assert.strictEqual(r.status, 'pass', r.reason);
  } finally {
    enfant.kill();
    fs.rmSync(projet, { recursive: true, force: true });
  }
});

test('champ texte numérique reconnu (inputmode, motif, nom)', () => {
  const U = require('../lib/ui-proof.cjs');
  assert.ok(U.champNumerique({ inputmode: 'numeric' }));
  assert.ok(U.champNumerique({ pattern: '\\d{4}' }));
  assert.ok(U.champNumerique({ nom: 'annee' }));
  assert.ok(!U.champNumerique({ nom: 'titre' }));
  assert.strictEqual(U.valeurChamp({ tag: 'input', type: 'text', inputmode: 'numeric', nom: 'annee' }, 'ZZBANC1234').valeur, '2020');
});

test('message d erreur visible quand l API ne repond pas', () => {
  const U = require('../lib/ui-proof.cjs');
  assert.ok(U.erreurVisible('Le serveur ne répond pas, réessayez.'));
  assert.ok(U.erreurVisible('Erreur : le livre n a pas été enregistré'));
  assert.ok(!U.erreurVisible('Catalogue Kamouraska Anne Hébert'));
});

// Donnée protégée (REV-03 du salon, 22 déc. 2026) : après rechargement, le catalogue demande le courriel
// avant d'afficher la donnée créée. Le banc saisit le courriel utilisé à la création et exige la donnée.
function varianteCourriel(prefixe, accepter) {
  return varianteTemoin(prefixe, (h) => h
    .replace("async function catalogue() {\n  let livres;",
      "async function catalogue() {\n  let livres;\n" +
      "  if (sessionStorage.getItem('cree') && !sessionStorage.getItem('ok')) {\n" +
      "    vue.innerHTML = '<h1>Catalogue</h1><form id=\"c\"><label>Votre courriel <input type=\"email\" name=\"courriel\" required></label><button type=\"submit\">Afficher</button></form><p id=\"m\"></p>';\n" +
      "    document.getElementById('c').addEventListener('submit', (e) => { e.preventDefault();\n" +
      "      if (" + accepter + " && e.target.courriel.value === 'essai@exemple.ca') { sessionStorage.setItem('ok', '1'); catalogue(); }\n" +
      "      else { document.getElementById('m').textContent = 'Courriel inconnu.'; } });\n" +
      "    return;\n  }")
    .replace("    e.target.reset();\n    location.hash = '#/catalogue';", "    sessionStorage.setItem('cree', '1');\n    e.target.reset();\n    location.hash = '#/catalogue';"));
}

test('parcours réel : donnée protégée relue après le bon courriel (accepté)', { skip: SAUT }, async () => {
  const projet = varianteCourriel('ui-courriel-', 'true');
  const enfant = await demarrer(projet, 18426);
  try {
    const r = prouver(18426);
    assert.strictEqual(r.status, 'pass', r.reason);
    assert.strictEqual(r.details.relue_apres_courriel, true);
  } finally {
    enfant.kill();
    fs.rmSync(projet, { recursive: true, force: true });
  }
});

test('parcours réel : donnée protégée jamais rendue, même avec le courriel (refusé)', { skip: SAUT }, async () => {
  const projet = varianteCourriel('ui-courriel-ko-', 'false');
  const enfant = await demarrer(projet, 18427);
  try {
    const r = prouver(18427);
    assert.strictEqual(r.status, 'fail');
    assert.match(r.reason, /n est pas relue apres rechargement/);
  } finally {
    enfant.kill();
    fs.rmSync(projet, { recursive: true, force: true });
  }
});

// Logo joint présent dans le dépôt mais non servi comme image (23 déc. 2026) : la preuve doit le voir.
test('parcours réel : image jointe non servie refusée, puis acceptée une fois servie', { skip: SAUT }, async () => {
  const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex');
  for (const [servie, port] of [[false, 18431], [true, 18432]]) {
    const projet = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-image-'));
    fs.cpSync(path.join(__dirname, 'fixtures', 'fullstack-vivant'), projet, { recursive: true });
    fs.mkdirSync(path.join(projet, 'assets', 'remarques'), { recursive: true });
    fs.writeFileSync(path.join(projet, 'assets', 'remarques', 'logo.png'), PNG);
    const index = path.join(projet, 'index.html');
    fs.writeFileSync(index, fs.readFileSync(index, 'utf8').replace(/<body([^>]*)>/i, '<body$1><img src="assets/remarques/logo.png" alt="Logo">'));
    if (servie) {
      const srv = path.join(projet, 'serveur', 'src', 'index.js');
      fs.writeFileSync(srv, fs.readFileSync(srv, 'utf8').replace("'.js': 'text/javascript' }", "'.js': 'text/javascript', '.png': 'image/png' }"));
    }
    const enfant = await demarrer(projet, port);
    try {
      const r = prouver(port);
      if (servie) assert.strictEqual(r.status, 'pass', r.reason);
      else { assert.strictEqual(r.status, 'fail'); assert.match(r.reason, /image absente : \/assets\/remarques\/logo\.png/); }
    } finally {
      enfant.kill();
      fs.rmSync(projet, { recursive: true, force: true });
    }
  }
});

// Tablette et téléphone (25 déc. 2026) : même solution, autres formes d'écran.
function varianteFormat(prefixe, style, corps) {
  const projet = fs.mkdtempSync(path.join(os.tmpdir(), prefixe));
  fs.cpSync(path.join(__dirname, 'fixtures', 'fullstack-vivant'), projet, { recursive: true });
  const index = path.join(projet, 'index.html');
  fs.writeFileSync(index, fs.readFileSync(index, 'utf8').replace(/<\/head>/i, '<style>' + style + '</style></head>')
    .replace(/<body([^>]*)>/i, '<body$1>' + corps));
  return projet;
}
const CAS_FORMATS = [
  ['menu trop large sur téléphone refusé', '.essai{display:flex;width:445px}', '<div class="essai">Menu</div>', /^telephone \(390 px\).*la page deborde de/],
  ['bloc trop large dès la tablette refusé', '.essai{width:900px}', '<div class="essai">Bloc</div>', /^tablette \(820 px\).*la page deborde de/],
  ['bouton coupé quand la page masque le débordement refusé', 'body{overflow-x:hidden}.essai{position:absolute;left:340px;top:0;width:120px}', '<button type="button" class="essai">Réserver</button>', /^telephone.*« Réserver » est coupe par le bord/],
  ['menu fermé hors écran et liste qui défile acceptés', 'body{overflow-x:hidden}.tiroir{position:fixed;left:-300px;top:0;width:280px}.bande{overflow-x:auto;white-space:nowrap}.bande button{width:300px}', '<div class="tiroir"><button type="button">Fermé</button></div><div class="bande"><button type="button">Un</button><button type="button">Deux</button></div>', null],
];
CAS_FORMATS.forEach(([nom, style, corps, attendu], i) => {
  test('parcours réel : ' + nom, { skip: SAUT }, async () => {
    const port = 18441 + i;
    const projet = varianteFormat('ui-format-', style, corps);
    const enfant = await demarrer(projet, port);
    try {
      const r = prouver(port);
      if (attendu) { assert.strictEqual(r.status, 'fail', r.reason); assert.match(r.reason, attendu); }
      else {
        assert.strictEqual(r.status, 'pass', r.reason);
        assert.ok(r.details.formats_vus >= 4);
        assert.strictEqual(r.details.formats_non_vus, 0);
      }
    } finally {
      enfant.kill();
      fs.rmSync(projet, { recursive: true, force: true });
    }
  });
});

// Création en plusieurs étapes (TaxiGo, 25 déc. 2026) : accueil sans champ texte, puis trois écrans et une écriture finale.
function pageEtapes(envoi) {
  return `<!doctype html><html lang="fr"><head><title>Étapes</title></head><body><nav><a href="#/">Accueil</a> <a href="#/liste">Liste</a></nav><main id="v"></main><script>
const v=document.getElementById('v');let d={};
async function rendu(){const h=location.hash||'#/';
if(h==='#/liste'){v.innerHTML='<h1>Liste</h1>';try{const l=await (await fetch('api/v1/livres')).json();v.innerHTML+=l.map(x=>'<p>'+x.titre+'</p>').join('');}catch(e){v.innerHTML+='<p role="alert">Le serveur ne répond pas, réessayez.</p>';}return;}
if(h==='#/')v.innerHTML='<h1>Réserver</h1><p id="p"></p><form data-s="#/deux"><input type="date" name="jour"><button>Calculer</button></form>';
if(h==='#/deux')v.innerHTML='<h1>Trajet</h1><form data-s="#/prix"><input name="adresse"><input name="code_postal"><button>Continuer</button></form>';
if(h==='#/prix')v.innerHTML='<h1>Prix</h1><button id="ok">Accepter ce prix</button>';
if(h==='#/fin')v.innerHTML='<h1>Coordonnées</h1><form id="f"><input name="nom"><input type="checkbox" name="accord"><button>Envoyer</button></form>';
const ok=document.getElementById('ok');if(ok)ok.onclick=()=>{location.hash='#/fin';};
const f=v.querySelector('form');if(f)f.onsubmit=async(e)=>{e.preventDefault();Object.assign(d,Object.fromEntries(new FormData(f)));if(f.dataset.s){location.hash=f.dataset.s;return;}${envoi}};
if(h==='#/'){try{const l=await (await fetch('api/v1/livres')).json();document.getElementById('p').textContent=l[0].titre;}catch(e){document.getElementById('p').textContent='Le serveur ne répond pas, réessayez.';}}}
onhashchange=rendu;rendu();</script></body></html>`;
}
const ENVOI_REEL = "if(!d.accord||d.code_postal!=='J6A 2B6')return;await fetch('api/v1/livres',{method:'POST',body:JSON.stringify({titre:d.adresse,auteur:d.nom})});location.hash='#/liste';";
// Comme TaxiGo : l'accueil reste caché dans la page, l'erreur de réseau s'affiche après un nouvel essai (1,5 s), et l'écran du prix propose un code de rabais facultatif.
const commeTaxigo = (html) => html
  .replace('<main id="v">', '<div id="cache" hidden></div><main id="v">')
  .replace("if(h==='#/deux')", "if(h==='#/deux'){const x=v.querySelector('form');if(x)document.getElementById('cache').append(x);}if(h==='#/deux')")
  .replace('<h1>Prix</h1>', '<h1>Prix</h1><form id="r" data-s="#/prix"><label>Code de rabais <input name="code_rabais"></label><button>Appliquer</button></form>')
  .replace("catch(e){document.getElementById('p')", "catch(e){await new Promise((r)=>setTimeout(r,1500));document.getElementById('p')")
  .replace("if(f)f.onsubmit", "if(f&&f.id==='r')f.onsubmit=async(e)=>{e.preventDefault();await fetch('api/v1/rabais',{method:'POST',body:'{}'});};else if(f)f.onsubmit");
// TaxiGo refondu (26 déc. 2026) : l'accueil écrit l'adresse et demande un prix (écriture intermédiaire, jamais relue),
// puis un seul écran de coordonnées envoie la réservation.
const prixDesAccueil = (html) => html
  .replace('<form data-s="#/deux"><input type="date" name="jour"><button>Calculer</button></form>',
    '<form data-s="#/fin" data-p="1"><input name="adresse"><input name="code_postal"><button>Continuer</button></form>')
  .replace("if(f.dataset.s){", "if(f.dataset.p)await fetch('api/v1/livres',{method:'POST',body:JSON.stringify({titre:'Prix calculé',auteur:'TaxiGo'})});if(f.dataset.s){");
// TaxiGo tel que construit (26 déc. 2026) : le prix se calcule pendant la saisie (POST après une pause) et le bouton
// reste désactivé jusqu'au résultat ; un code de rabais inconnu empêche d'avancer.
const prixEnDirect = (bloque) => (html) => prixDesAccueil(html)
  .replace('<input name="code_postal"><button>Continuer</button></form>\';\nif(h===\'#/deux\')',
    '<input name="code_postal"><input name="code_rabais"><button type="submit" disabled>Réserver à ce prix</button></form>\';\nif(h===\'#/deux\')')
  .replace('const f=v.querySelector', "const g=v.querySelector('form[data-p]');if(g){let t;g.oninput=()=>{const b=g.querySelector('button');b.disabled=true;clearTimeout(t);t=setTimeout(async()=>{await fetch('api/v1/livres',{method:'POST',body:JSON.stringify({titre:'Estimation',auteur:'TaxiGo'})});" +
    (bloque ? '' : 'b.disabled=!!g.code_rabais.value;') + "},400);};}const f=v.querySelector");
for (const [nom, envoi, statut, motif, port, adapter = (h) => h] of [
  ['réservation en plusieurs étapes acceptée', ENVOI_REEL, 'pass', /./, 18461],
  ['accueil caché dans la page et code de rabais facultatif', ENVOI_REEL, 'pass', /./, 18464, commeTaxigo],
  ['prix demandé dès l accueil, puis coordonnées et envoi', ENVOI_REEL, 'pass', /./, 18466, prixDesAccueil],
  ['prix demandé dès l accueil, mais envoi final refusé', "await fetch('api/v1/inconnu',{method:'POST',body:'{}'});", 'fail', /./, 18467, prixDesAccueil],
  ['prix calculé en direct, bouton désactivé pendant le calcul', ENVOI_REEL, 'pass', /./, 18468, prixEnDirect(false)],
  ['prix calculé en direct, mais bouton jamais activé : refusé', ENVOI_REEL, 'fail', /./, 18469, prixEnDirect(true)],
  ['code de rabais présent mais aucune écriture : refusé', "location.hash='#/liste';", 'fail', /n appelle aucune API/, 18465, commeTaxigo],
  ['parcours en étapes sans écriture refusé', "location.hash='#/liste';", 'fail', /n appelle aucune API/, 18462],
  ['parcours en étapes refusé par l API', "await fetch('api/v1/livres',{method:'POST',body:'{}'});location.hash='#/liste';", 'fail', /refusee par l API/, 18463],
]) {
  test('parcours réel : ' + nom, { skip: SAUT }, async () => {
    const projet = varianteTemoin('ui-etapes-', () => adapter(pageEtapes(envoi)));
    const enfant = await demarrer(projet, port);
    try {
      const r = prouver(port);
      assert.strictEqual(r.status, statut, r.reason);
      assert.match(r.reason, motif);
    } finally {
      enfant.kill();
      fs.rmSync(projet, { recursive: true, force: true });
    }
  });
}

// TaxiGo (29 déc. 2026) : « Réserver » mène d'abord à un écran où le client choisit son véhicule, sans formulaire.
// Ouvrir le formulaire sans avoir choisi ramène à cet écran. Le banc choisit, puis remplit le formulaire.
const avecChoix = (mene) => (h) => h
  .replace('<a href="#/ajout">Ajouter un livre</a>', '<a href="#/choix">Ajouter un livre</a>')
  .replace("function route() { (location.hash === '#/ajout' ? ajout : catalogue)(); }",
    "let choisi = false;\nfunction choix() { vue.innerHTML = '<h1>Choisissez un rayon</h1><button type=\"button\" id=\"b\">Choisir le rayon jeunesse</button><p id=\"n\"></p>';" +
    "document.getElementById('b').onclick = () => { " + (mene ? "choisi = true; location.hash = '#/ajout';" : "document.getElementById('n').textContent = 'Rayon choisi.';") + " }; }\n" +
    "function route() { const h = location.hash; if (h === '#/ajout' && !choisi) { location.hash = '#/choix'; return; } (h === '#/ajout' ? ajout : h === '#/choix' ? choix : catalogue)(); }");
for (const [nom, mene, statut, motif, port] of [
  ['écran de choix avant le formulaire accepté', true, 'pass', /./, 18471],
  ['écran de choix qui ne mène à aucun formulaire refusé', false, 'fail', /aucun formulaire/, 18472],
]) {
  test('parcours réel : ' + nom, { skip: SAUT }, async () => {
    const projet = varianteTemoin('ui-choix-', avecChoix(mene));
    const enfant = await demarrer(projet, port);
    try {
      const r = prouver(port);
      assert.strictEqual(r.status, statut, r.reason);
      assert.match(r.reason, motif);
      if (mene) assert.strictEqual(r.details.ecran_choix, true);
    } finally {
      enfant.kill();
      fs.rmSync(projet, { recursive: true, force: true });
    }
  });
}
