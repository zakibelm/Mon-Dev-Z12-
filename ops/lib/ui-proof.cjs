'use strict';
// Preuve « interface vivante » (Full stack) : un vrai navigateur ouvre l'interface servie par
// le back-end du projet et verifie qu'elle n'est pas une coquille vide :
//  1. la page se charge sans erreur JavaScript non interceptee ;
//  2. au moins une reponse d'un chemin relatif api/ en 2xx avec un JSON non vide ;
//  3. une valeur texte de ces donnees apparait dans le texte visible ;
//  4. la navigation interne mene a au moins 2 ecrans differents, sans quitter le site ;
//  5. un formulaire cree une donnee (POST/PUT/PATCH api/ en 2xx), le formulaire se vide,
//     et la donnee est relue apres rechargement ;
//  6. API coupee : l'interface affiche une erreur claire et ne fait pas semblant d'enregistrer
//     (aucun faux magasin dans le navigateur : localStorage, memoire...) ;
//  7. sur tablette et sur telephone, chaque ecran atteint tient dans la largeur : la page ne deborde pas
//     et aucun titre, lien, bouton ou champ n'est coupe par le bord.
// Sortie : une seule ligne JSON {status, reason, details} sur stdout.
const crypto = require('node:crypto');

const DELAI_TOTAL = 60000;
const FORMATS = [['tablette', 820, 1180], ['telephone', 390, 844]];
const DELAI_FORMATS = 15000;
const TYPES_TEXTE = new Set(['', 'text', 'search', 'email', 'tel', 'url', 'number', 'date',
  'datetime-local', 'time', 'month', 'week', 'password']);

function marqueur(aleatoire) {
  const suffixe = typeof aleatoire === 'string' && /^[0-9a-f]{6,}$/.test(aleatoire)
    ? aleatoire.slice(0, 6) : crypto.randomBytes(3).toString('hex');
  return 'Essai-banc-' + suffixe;
}

function deuxChiffres(n) { return String(n).padStart(2, '0'); }
function jourIso(d) {
  return d.getUTCFullYear() + '-' + deuxChiffres(d.getUTCMonth() + 1) + '-' + deuxChiffres(d.getUTCDate());
}

// Date future (dans 30 jours) qui respecte min et max quand ils sont donnes.
function dateFuture(min, max, maintenant) {
  const base = maintenant instanceof Date ? maintenant : new Date();
  let jour = jourIso(new Date(base.getTime() + 30 * 86400000));
  if (/^\d{4}-\d{2}-\d{2}$/.test(min || '') && min > jour) jour = min;
  if (/^\d{4}-\d{2}-\d{2}$/.test(max || '') && max < jour) jour = max;
  return jour;
}

function heure(min, max) {
  let h = '10:00';
  if (/^\d{2}:\d{2}/.test(min || '') && min.slice(0, 5) > h) h = min.slice(0, 5);
  if (/^\d{2}:\d{2}/.test(max || '') && max.slice(0, 5) < h) h = max.slice(0, 5);
  return h;
}

function nombre(min, max) {
  const bas = Number.parseFloat(min);
  const haut = Number.parseFloat(max);
  let n = Number.isFinite(bas) ? bas : 1;
  if (Number.isFinite(haut) && n > haut) n = haut;
  return String(n);
}

// Valeur a saisir pour un champ decrit par {tag, type, min, max, maxlength, options, required}.
// Renvoie {action: 'remplir'|'choisir'|'cocher'|'ignorer', valeur, marque}.
function valeurChamp(champ, marque, maintenant) {
  const tag = String(champ && champ.tag || '').toLowerCase();
  const type = String(champ && champ.type || '').toLowerCase();
  if (tag === 'select') {
    const choix = (champ.options || []).filter((o) => o && !o.disabled && String(o.value).trim() !== '');
    const option = choix.find((o) => /repentigny/i.test(o.texte || '')) || choix[0];
    return option ? { action: 'choisir', valeur: String(option.value) } : { action: 'ignorer' };
  }
  // Code de rabais facultatif : un visiteur sans code le laisse vide.
  if (!champ.required && /rabais|promo|coupon/i.test(String(champ.nom || ''))) return { action: 'ignorer' };
  if (tag === 'textarea') return texte(champ, marque);
  if (type === 'checkbox') return champ.required ? { action: 'cocher' } : { action: 'ignorer' };
  if (type === 'radio') return champ.premierDuGroupe ? { action: 'cocher' } : { action: 'ignorer' };
  if (['hidden', 'submit', 'button', 'reset', 'file', 'image', 'range', 'color'].includes(type)) {
    return { action: 'ignorer' };
  }
  if (type === 'email') return { action: 'remplir', valeur: COURRIEL_BANC };
  if (/^(numero|num|no)[_-]?(civique|rue|porte)$/i.test(String(champ.nom || ''))) return { action: 'remplir', valeur: '435' };
  if (type === 'number') return { action: 'remplir', valeur: nombre(champ.min, champ.max) };
  if (type === 'date') return { action: 'remplir', valeur: dateFuture(champ.min, champ.max, maintenant) };
  if (type === 'datetime-local') {
    return { action: 'remplir', valeur: dateFuture((champ.min || '').slice(0, 10), (champ.max || '').slice(0, 10), maintenant) + 'T10:00' };
  }
  if (type === 'month') return { action: 'remplir', valeur: dateFuture('', '', maintenant).slice(0, 7) };
  if (type === 'time') return { action: 'remplir', valeur: heure(champ.min, champ.max) };
  if (type === 'tel') return { action: 'remplir', valeur: '5145550123' };
  if (type === 'url') return { action: 'remplir', valeur: 'https://exemple.ca' };
  // Adresse québécoise plausible : la marque n'est ni une ville ni un code postal.
  // Adresse publique réelle (hôtel de ville de Repentigny) : un site qui vérifie l'adresse doit pouvoir la trouver.
  if (/code[_-]?postal|postal[_-]?code/i.test(String(champ.nom || ''))) return { action: 'remplir', valeur: 'J6A 2B6' };
  if (/^(rue|nom[_-]?(de[_-]?)?rue|voie|street)$/i.test(String(champ.nom || ''))) return { action: 'remplir', valeur: 'boulevard Iberville' };
  if (/municipalit|^ville$|^city$/i.test(String(champ.nom || ''))) return { action: 'remplir', valeur: 'Repentigny' };
  if (type === 'password') return { action: 'remplir', valeur: 'Essai-banc-Mdp-2026' };
  if (TYPES_TEXTE.has(type) && champNumerique(champ)) {
    return { action: 'remplir', valeur: /ann[ée]e|year/i.test(String(champ.nom || '')) ? '2020' : nombre(champ.min, champ.max) };
  }
  if (TYPES_TEXTE.has(type)) return texte(champ, marque);
  return { action: 'ignorer' };
}

// Champ texte qui attend un nombre (annee, quantite...) : inputmode numerique, motif de chiffres,
// ou nom/id explicite. On y saisit un nombre plausible plutot que la marque.
function champNumerique(champ) {
  const mode = String(champ.inputmode || '').toLowerCase();
  if (mode === 'numeric' || mode === 'decimal') return true;
  const motif = String(champ.pattern || '');
  if (motif && /^\^?(\\d|\[0-9)/.test(motif)) return true;
  return /^(ann[ée]e|year|age|âge|quantit[ée]|qte|nombre|nb|places|capacit[ée])$/i.test(String(champ.nom || '').trim());
}

function texte(champ, marque) {
  const limite = Number.parseInt(champ.maxlength, 10);
  const valeur = Number.isInteger(limite) && limite > 0 && limite < marque.length ? marque.slice(0, limite) : marque;
  return { action: 'remplir', valeur, marque: valeur };
}

// Chaines (3 a 200 caracteres) tirees d'un JSON de l'API, pour les chercher dans la page.
function chainesDonnees(valeur, sortie, profondeur) {
  const liste = sortie || [];
  const niveau = profondeur || 0;
  if (liste.length >= 200 || niveau > 6) return liste;
  if (typeof valeur === 'string') {
    const t = valeur.trim();
    if (t.length >= 3 && t.length <= 200 && !/^\d{4}-\d{2}-\d{2}T/.test(t)) liste.push(t);
  } else if (Array.isArray(valeur)) {
    for (const v of valeur.slice(0, 50)) chainesDonnees(v, liste, niveau + 1);
  } else if (valeur && typeof valeur === 'object') {
    for (const v of Object.values(valeur).slice(0, 50)) chainesDonnees(v, liste, niveau + 1);
  }
  return liste;
}

function jsonNonVide(valeur) {
  if (Array.isArray(valeur)) return valeur.length > 0;
  return !!valeur && typeof valeur === 'object' && Object.keys(valeur).length > 0;
}

// Chemin relatif api/ : meme origine que la page et chemin sous le dossier de la page.
function cheminApi(adresse, page) {
  try {
    const u = new URL(adresse);
    const p = new URL(page);
    if (u.origin !== p.origin) return null;
    const dossier = p.pathname.replace(/[^/]*$/, '');
    if (!u.pathname.startsWith(dossier)) return null;
    const reste = u.pathname.slice(dossier.length);
    return /^api(?:\/|$)/.test(reste) ? reste : null;
  } catch {
    return null;
  }
}

// Message d'erreur attendu quand l'API ne repond pas.
const ERREUR_VISIBLE = /erreur|impossible|indisponible|[ée]chec|r[ée]essa|hors ligne|ne r[ée]pond pas|probl[èe]me|serveur/i;

function erreurVisible(texte) { return ERREUR_VISIBLE.test(String(texte || '')); }

function normaliser(t) { return String(t || '').replace(/\s+/g, ' ').trim().toLowerCase(); }

function resultat(status, reason, details) {
  return JSON.stringify({ status, reason: String(reason).slice(0, 300), details: details || {} });
}


// Remplit le formulaire n° index de la page ; renvoie les marques saisies et le champ qui porte la marque.
async function remplirFormulaire(page, index, marque, cocherTout) {
    const champs = await page.evaluate((index) => {
      // Un écran précédent peut rester caché dans la page : ses repères feraient écrire dans le mauvais champ.
      document.querySelectorAll('[data-banc-champ]').forEach((x) => x.removeAttribute('data-banc-champ'));
      const form = document.querySelectorAll('form')[index];
      const visibleEl = (x) => !!(x.offsetWidth || x.offsetHeight || x.getClientRects().length);
      const groupes = new Set();
      return Array.from(form.querySelectorAll('input, textarea, select')).map((x, i) => {
        x.setAttribute('data-banc-champ', String(i));
        const type = (x.getAttribute('type') || '').toLowerCase();
        let premier = false;
        if (type === 'radio' && x.name && !groupes.has(x.name)) { groupes.add(x.name); premier = x.required || !!form.querySelector('input[type="radio"][name="' + CSS.escape(x.name) + '"][required]'); }
        return {
          i, tag: x.tagName.toLowerCase(), type, min: x.getAttribute('min') || '', max: x.getAttribute('max') || '',
          maxlength: x.getAttribute('maxlength') || '', required: x.required, premierDuGroupe: premier,
          inputmode: x.getAttribute('inputmode') || '', pattern: x.getAttribute('pattern') || '',
          nom: x.getAttribute('name') || x.id || '',
          utilisable: visibleEl(x) && !x.disabled && !x.readOnly,
          options: x.tagName === 'SELECT' ? Array.from(x.options).map((o) => ({ value: o.value, disabled: o.disabled, texte: o.text })) : [],
        };
      });
    }, index);
    const marques = [];
    for (const champ of champs) {
      if (!champ.utilisable) continue;
      const choix = cocherTout && champ.type === 'checkbox' ? { action: 'cocher' } : valeurChamp(champ, marque);
      const loc = page.locator('[data-banc-champ="' + champ.i + '"]').first();
      try {
        if (choix.action === 'remplir') await loc.fill(choix.valeur, { timeout: 2000 });
        else if (choix.action === 'choisir') await loc.selectOption(choix.valeur, { timeout: 2000 });
        else if (choix.action === 'cocher') await loc.check({ timeout: 2000 });
      } catch { /* champ non modifiable : le serveur dira s'il manque */ }
      if (choix.marque && choix.marque.length >= 8) marques.push(choix.marque);
    }
    const premier = champs.find((c) => c.utilisable && valeurChamp(c, marque).marque && valeurChamp(c, marque).marque.length >= 8);
    return { marques, champMarque: premier ? premier.i : null };
}

// Une page peut calculer pendant la saisie (un prix en direct) et garder son bouton d'envoi désactivé jusqu'au résultat.
// Comme un visiteur, le banc attend la fin de ce calcul avant d'envoyer ; sinon il prendrait l'estimation pour l'envoi.
// Un bouton qui reste désactivé n'est pas forcé : l'envoi n'écrit rien, et le contrôle échoue.
async function laisserCalculer(page, index, calme) {
  await page.waitForTimeout(700);
  await calme();
  await page.waitForFunction((i) => {
    const form = document.querySelectorAll('form')[i];
    const bouton = form && form.querySelector('button[type="submit"], input[type="submit"], button:not([type])');
    return !bouton || (!bouton.disabled && bouton.getAttribute('aria-disabled') !== 'true');
  }, index, { timeout: 4000 }).catch(() => {});
}

async function envoyer(page, index) {
  await page.evaluate((i) => {
    const form = document.querySelectorAll('form')[i];
    const bouton = form.querySelector('button[type="submit"], input[type="submit"], button:not([type])');
    if (bouton) bouton.click(); else if (form.requestSubmit) form.requestSubmit(); else form.submit();
  }, index);
}

const SELECTEUR_BOUTONS = 'nav button, header button, [role="tab"], [role="menuitem"], button[data-route], button[data-ecran], button[data-vue], button[data-page]';

function localiser(page, c) {
  return c.type === 'lien'
    ? page.locator('a[href="' + c.href.replace(/["\\]/g, '\\$&') + '"]').first()
    : page.locator(SELECTEUR_BOUTONS).filter({ hasText: c.texte }).first();
}

// Formulaire de creation de l ecran : celui qui a le plus de champs texte visibles, hors formulaires
// de recherche (role="search", ou seulement des champs type=search), ou -1.
// sansRabais : ignore aussi un formulaire dont tous les champs texte visibles, non obligatoires, sont un code de rabais.
function indexFormulaire(page, sansRabais) {
  return page.evaluate(([types, sansRabais]) => {
    const rabais = (x) => !x.required && /rabais|promo|coupon/i.test((x.getAttribute('name') || '') + ' ' + (x.id || '') + ' ' +
      (x.getAttribute('aria-label') || '') + ' ' + (x.labels && x.labels[0] ? x.labels[0].textContent : ''));
    const visibleEl = (x) => !!(x.offsetWidth || x.offsetHeight || x.getClientRects().length);
    const forms = Array.from(document.querySelectorAll('form'));
    let meilleur = -1;
    let score = 0;
    for (let i = 0; i < forms.length; i++) {
      const f = forms[i];
      if ((f.getAttribute('role') || '').toLowerCase() === 'search' || f.closest('[role="search"], search')) continue;
      const textes = Array.from(f.querySelectorAll('input, textarea')).filter((x) =>
        visibleEl(x) && (x.tagName === 'TEXTAREA' || types.includes((x.getAttribute('type') || '').toLowerCase())));
      if (!textes.length || textes.every((x) => (x.getAttribute('type') || '').toLowerCase() === 'search')) continue;
      if (sansRabais && textes.every(rabais)) continue;
      if (textes.length > score) { score = textes.length; meilleur = i; }
    }
    return meilleur;
  }, [[...TYPES_TEXTE], !!sansRabais]).catch(() => -1);
}

// Courriel saisi par le banc dans tout champ de courriel (à la création comme pour relire une donnée protégée).
const COURRIEL_BANC = 'essai@exemple.ca';

// Petit formulaire qui demande un courriel pour afficher une donnée : au plus 2 champs texte visibles,
// dont un champ de courriel (type email, ou nom, id ou libellé « courriel » / « email »). Renvoie son index, ou -1.
// Le champ trouvé reçoit l'attribut data-banc-courriel.
function indexFormulaireCourriel(page) {
  return page.evaluate((types) => {
    const visibleEl = (x) => !!(x.offsetWidth || x.offsetHeight || x.getClientRects().length);
    const forms = Array.from(document.querySelectorAll('form'));
    for (let i = 0; i < forms.length; i++) {
      const f = forms[i];
      const textes = Array.from(f.querySelectorAll('input, textarea')).filter((x) => visibleEl(x) && !x.disabled &&
        (x.tagName === 'TEXTAREA' || types.includes((x.getAttribute('type') || '').toLowerCase())));
      if (!textes.length || textes.length > 2) continue;
      const courriel = textes.find((x) => {
        const libelle = (x.labels && x.labels[0] ? x.labels[0].textContent : '') + ' ' + (x.getAttribute('aria-label') || '');
        return (x.getAttribute('type') || '').toLowerCase() === 'email' ||
          /courriel|e-?mail/i.test((x.getAttribute('name') || '') + ' ' + (x.id || '') + ' ' + libelle);
      });
      if (courriel) { courriel.setAttribute('data-banc-courriel', '1'); return i; }
    }
    return -1;
  }, [...TYPES_TEXTE]).catch(() => -1);
}

// Rejoint un ecran comme un visiteur : chargement complet de l accueil, puis clic sur le lien ou le
// bouton qui y menait. Sans clic connu, l adresse de l ecran est chargee directement.
async function atteindre(page, ecran, accueil, attendre) {
  await page.goto('about:blank').catch(() => {});
  await page.goto(ecran.candidat ? accueil : ecran.adresse, { waitUntil: 'load', timeout: 10000 }).catch(() => {});
  await attendre();
  if (!ecran.candidat) return;
  const cible = localiser(page, ecran.candidat);
  if (!(await cible.count().catch(() => 0))) return;
  await cible.click({ timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(300);
  await attendre();
  if (ecran.choix) await franchirChoix(page, attendre);
}

// Écran de choix avant le formulaire (TaxiGo, 29 déc. 2026 : choisir son véhicule, puis réserver). Un écran sans
// formulaire peut offrir un bouton qui choisit et avance : le banc le clique une fois, comme un visiteur, puis
// cherche le formulaire. Rien n'est relâché : il faut toujours un vrai formulaire, une écriture et sa relecture.
const CHOISIR = /^\s*(choisir|s[ée]lectionner|continuer|suivant)/i;
async function franchirChoix(page, attendre) {
  const boutons = page.locator('button:visible, a[href^="#"]:visible').filter({ hasText: CHOISIR });
  for (let i = 0; i < Math.min(await boutons.count().catch(() => 0), 6); i++) {
    const b = boutons.nth(i);
    if (await b.evaluate((x) => !!x.closest('header, nav, footer, form, [role="dialog"]') || x.disabled).catch(() => true)) continue;
    if (!(await b.click({ timeout: 2000 }).then(() => true, () => false))) continue;
    await page.waitForTimeout(400);
    await attendre();
    return true;
  }
  return false;
}

// Création en plusieurs étapes (TaxiGo, 25 déc. 2026 : trajet, besoins, prix, coordonnées). Depuis l'écran courant,
// remplit et envoie chaque formulaire, ou clique le bouton qui avance, jusqu'à ce que plus rien n'avance.
// Renvoie {etapes, marques, ecritures} ; ecritures = appels POST/PUT/PATCH de l'API, avec leur statut.
const AVANCER = /^\s*(continuer|suivant|accepter|j.accepte|confirmer|valider|envoyer|r[ée]server|calculer)/i;
const ETAPES_MAX = 8;
async function parcourirEtapes(page, marque, reponses, calme, limite) {
  const debut = reponses.length;
  const marques = new Set();
  let etapes = 0;
  const vue = () => page.evaluate(() => location.hash + '|' + (document.body ? document.body.innerText : '')).catch(() => '');
  while (etapes < ETAPES_MAX && Date.now() < limite) {
    const avant = await vue();
    const n = await indexFormulaire(page, true);
    if (n >= 0) {
      const r = await remplirFormulaire(page, n, marque, true);
      r.marques.forEach((m) => marques.add(m));
      await laisserCalculer(page, n, calme);
      await envoyer(page, n);
    } else {
      const boutons = page.locator('button:visible, a[href]:visible').filter({ hasText: AVANCER });
      let clique = false;
      for (let i = 0; i < Math.min(await boutons.count().catch(() => 0), 6) && !clique; i++) {
        const b = boutons.nth(i);
        if (await b.evaluate((x) => !!x.closest('header, nav, footer, [role="dialog"]') || x.disabled).catch(() => true)) continue;
        clique = await b.click({ timeout: 2000 }).then(() => true, () => false);
      }
      if (!clique) break;
    }
    await page.waitForTimeout(400);
    await calme();
    if (await vue() === avant) break;
    etapes += 1;
  }
  return { etapes, marques: [...marques], ecritures: reponses.slice(debut).filter((r) => ['POST', 'PUT', 'PATCH'].includes(r.methode)) };
}

async function imagesAbsentes(page) {
  return page.evaluate(async () => {
    const vus = new Set();
    const urls = [];
    const ajouter = (brut) => {
      if (!brut) return;
      let u;
      try { u = new URL(brut, document.baseURI); } catch { return; }
      if (u.origin !== location.origin || vus.has(u.href)) return;
      vus.add(u.href); urls.push(u);
    };
    for (const im of document.querySelectorAll('img[src]')) ajouter(im.getAttribute('src'));
    for (const l of document.querySelectorAll('link[rel~="icon"][href], link[rel="apple-touch-icon"][href]')) ajouter(l.getAttribute('href'));
    const out = [];
    for (const u of urls.slice(0, 20)) {
      try {
        const r = await fetch(u.href, { cache: 'no-store' });
        const type = r.headers.get('content-type') || '';
        if (!r.ok || !/^image\//i.test(type)) out.push(u.pathname + ' (HTTP ' + r.status + (r.ok ? ', type ' + (type.split(';')[0] || 'inconnu') : '') + ')');
      } catch { out.push(u.pathname + ' (injoignable)'); }
    }
    return out;
  }).catch(() => []);
}

// Defaut de largeur de l'ecran affiche, ou null. Un menu ferme, entierement hors ecran, est normal ;
// un element a cheval sur le bord est coupe, sauf dans une zone qui defile ou qui rogne expres (carrousel).
function defautLargeur(page) {
  return page.evaluate(() => {
    const large = document.documentElement.clientWidth;
    const rogne = (n) => /hidden|clip/.test(getComputedStyle(n).overflowX);
    const trop = document.documentElement.scrollWidth - large;
    if (trop > 1 && !rogne(document.documentElement) && !(document.body && rogne(document.body))) return 'la page deborde de ' + trop + ' px';
    for (const n of document.querySelectorAll('h1, h2, h3, a[href], button, input, select, textarea')) {
      const b = n.getBoundingClientRect();
      if (b.width < 2 || b.height < 2 || b.right <= 1 || b.left >= large - 1) continue;
      if (b.right <= large + 1 && b.left >= -1) continue;
      const st = getComputedStyle(n);
      if (st.visibility === 'hidden' || st.opacity === '0' || n.closest('[aria-hidden="true"], [inert]')) continue;
      let zone = n.parentElement;
      while (zone && zone !== document.body && getComputedStyle(zone).overflowX === 'visible') zone = zone.parentElement;
      if (zone && zone !== document.body && zone !== document.documentElement) continue;
      const nom = (n.innerText || n.getAttribute('aria-label') || n.getAttribute('name') || n.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
      return '« ' + nom + ' » est coupe par le bord';
    }
    return null;
  });
}

// Meme solution, autres formes d'ecran. L'ecran est rejoint en taille ordinateur, puis la fenetre est reduite :
// un menu replie sur telephone n'empeche donc pas de le verifier. Budget de temps borne : ce qui n'a pas pu
// etre regarde est compte dans « non_vus », jamais annonce comme reussi.
async function verifierFormats(navigateur, url, ecrans, limite) {
  const bilan = { vus: 0, non_vus: 0, defaut: null };
  const origine = new URL(url).origin;
  const contexte = await navigateur.newContext({ reducedMotion: 'reduce' });
  try {
    const page = await contexte.newPage();
    page.setDefaultTimeout(5000);
    page.on('dialog', (d) => d.accept().catch(() => {}));
    await page.route('**/*', (route) => {
      let o = null;
      try { o = new URL(route.request().url()).origin; } catch { o = null; }
      return o === origine || /^(data|blob):/.test(route.request().url()) ? route.continue() : route.abort();
    });
    for (const ecran of ecrans) {
      if (Date.now() > limite) { bilan.non_vus += FORMATS.length; continue; }
      await page.setViewportSize({ width: 1280, height: 720 });
      await atteindre(page, ecran, url, () => page.waitForLoadState('networkidle', { timeout: 2000 }).catch(() => {}));
      for (const [nom, width, height] of FORMATS) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(250);
        let defaut = await defautLargeur(page);
        // Second regard : une animation d'entree peut encore etre en cours.
        if (defaut) { await page.waitForTimeout(900); defaut = await defautLargeur(page); }
        bilan.vus += 1;
        if (defaut) {
          const lieu = new URL(page.url()).hash || (ecran.candidat && ecran.candidat.texte) || 'accueil';
          bilan.defaut = nom + ' (' + width + ' px), ecran ' + String(lieu).slice(0, 40) + ' : ' + defaut;
          return bilan;
        }
      }
    }
    return bilan;
  } finally {
    await contexte.close().catch(() => {});
  }
}

async function prouver(url, chromium) {
  const debut = Date.now();
  const details = { donnees: 0, ecrans: 0, ecriture: null, liens_inertes: 0 };
  const origine = new URL(url).origin;
  const erreurs = [];
  const sorties = [];
  const reponses = [];
  let navigateur;
  try {
    try {
      navigateur = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    } catch (e) {
      return { status: 'error', reason: 'navigateur du banc indisponible (' + String(e && e.message || e).split('\n')[0].slice(0, 120) + ')', details };
    }
    const page = await navigateur.newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror', (e) => erreurs.push(String(e && e.message || e).split('\n')[0].slice(0, 160)));
    page.on('dialog', (d) => d.accept().catch(() => {}));
    page.on('popup', (p) => p.close().catch(() => {}));
    await page.route('**/*', (route) => {
      const cible = route.request().url();
      let o = null;
      try { o = new URL(cible).origin; } catch { o = null; }
      if (o === origine || /^(data|blob):/.test(cible)) return route.continue();
      // Le banc est hors ligne : une ressource externe est refusee (le controle refs la signale),
      // une navigation de la page vers un autre site fait echouer la preuve.
      if (route.request().isNavigationRequest() && route.request().frame() === page.mainFrame()) sorties.push(cible.slice(0, 80));
      return route.abort();
    });
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) {
        try { if (new URL(frame.url()).origin !== origine && frame.url() !== 'about:blank') sorties.push(frame.url().slice(0, 80)); } catch { /* adresse illisible */ }
      }
    });
    page.on('response', (r) => {
      const chemin = cheminApi(r.url(), url);
      if (!chemin) return;
      const entree = { methode: r.request().method(), chemin, statut: r.status(), json: undefined };
      reponses.push(entree);
      entree.attente = r.json().then((j) => { entree.json = j; }, () => { entree.json = undefined; });
    });
    const calme = async () => {
      await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => {});
      await Promise.all(reponses.map((r) => r.attente));
    };
    const texteVisible = () => page.evaluate(() => (document.body ? document.body.innerText : '')).catch(() => '');

    // 1. Chargement
    try {
      await page.goto(url, { waitUntil: 'load', timeout: 15000 });
    } catch (e) {
      return { status: 'fail', reason: 'la page ne se charge pas', details };
    }
    await calme();
    if (erreurs.length) return { status: 'fail', reason: 'erreur JavaScript au chargement : ' + erreurs[0], details };

    // 1 bis. Images du site (balises img et icone d'onglet, meme origine) : chacune doit etre servie avec un type
    // image. Constat du 23 dec. 2026 : logo joint present dans le depot mais case vide, le serveur ne le servait pas.
    const absentes = await imagesAbsentes(page);
    details.images_absentes = absentes.length;
    if (absentes.length) return { status: 'fail', reason: 'image absente : ' + absentes.slice(0, 3).join(', '), details };

    // 2. Donnees de l'API
    const utiles = reponses.filter((r) => r.statut >= 200 && r.statut < 300 && jsonNonVide(r.json));
    details.donnees = utiles.length;
    if (!utiles.length) {
      return { status: 'fail', reason: 'aucune reponse api/ en 2xx avec des donnees JSON non vides au chargement', details };
    }

    // 3. Donnees affichees
    const chaines = [];
    for (const r of utiles) chainesDonnees(r.json, chaines);
    const visible = normaliser(await texteVisible());
    const affichee = chaines.find((c) => visible.includes(normaliser(c)));
    if (!affichee) return { status: 'fail', reason: 'les donnees de l API ne sont pas affichees dans la page', details };

    // 4. Navigation
    const candidats = await page.evaluate(() => {
      const vus = new Set();
      const liste = [];
      const visibleEl = (n) => !!(n.offsetWidth || n.offsetHeight || n.getClientRects().length);
      for (const a of document.querySelectorAll('a[href]')) {
        const h = a.getAttribute('href').trim();
        const interne = (h.startsWith('#') && h.length > 1) || (/^[\w./-]+\.html(?:#.*)?$/.test(h) && !h.startsWith('/') && !h.includes('//'));
        if (!interne || vus.has('a:' + h) || !visibleEl(a)) continue;
        vus.add('a:' + h);
        liste.push({ type: 'lien', href: h });
      }
      for (const b of document.querySelectorAll('nav button, header button, [role="tab"], [role="menuitem"], button[data-route], button[data-ecran], button[data-vue], button[data-page]')) {
        const t = (b.innerText || b.textContent || '').trim().slice(0, 60);
        if (!t || vus.has('b:' + t) || !visibleEl(b) || b.closest('form')) continue;
        vus.add('b:' + t);
        liste.push({ type: 'bouton', texte: t });
      }
      return liste.slice(0, 12);
    });
    const etat = async () => ({ texte: await texteVisible(), hash: await page.evaluate(() => location.hash).catch(() => ''), adresse: page.url() });
    const ecrans = new Set();
    const ecransVus = [];
    let depart = await etat();
    let essais = 0;
    for (const c of candidats) {
      if (essais >= 5) break;
      if (c.type === 'lien' && c.href.startsWith('#') && c.href === depart.hash) continue;
      const cible = localiser(page, c);
      if (!(await cible.count().catch(() => 0))) continue;
      essais += 1;
      try {
        await cible.click({ timeout: 3000 });
      } catch {
        details.liens_inertes += 1;
        continue;
      }
      await page.waitForTimeout(300);
      await calme();
      if (sorties.length) return { status: 'fail', reason: 'la navigation quitte le site (' + sorties[0] + ')', details };
      if (erreurs.length) return { status: 'fail', reason: 'erreur JavaScript pendant la navigation : ' + erreurs[0], details };
      const apres = await etat();
      if (apres.texte === depart.texte && apres.hash === depart.hash && apres.adresse === depart.adresse) {
        details.liens_inertes += 1;
        continue;
      }
      const cle = apres.adresse + '|' + apres.hash + '|' + normaliser(apres.texte).slice(0, 2000);
      if (!ecrans.has(cle)) { ecrans.add(cle); ecransVus.push({ adresse: apres.adresse, candidat: c }); }
      depart = apres;
    }
    details.ecrans = ecrans.size;
    if (ecrans.size < 2) {
      return { status: 'fail', reason: 'navigation insuffisante : ' + ecrans.size + ' ecran(s) atteint(s) sur 2 attendus', details };
    }

    // 5. Ecriture puis relecture
    // Chaque ecran est rejoint comme un visiteur : depuis l accueil, par le lien ou le bouton qui y mene
    // (un routeur par #/... ou par boutons ne se rejoint pas toujours par une simple adresse).
    const ecransForm = [{ adresse: url, candidat: null }, ...ecransVus];
    let formulaire = null;
    for (const ecran of ecransForm) {
      await atteindre(page, ecran, url, calme);
      const n = await indexFormulaire(page);
      if (n >= 0) { formulaire = { index: n, ecran }; break; }
      // L'accueil est exclu : ses liens sont déjà parcourus un à un.
      if (ecran.candidat && await franchirChoix(page, calme)) {
        const apresChoix = await indexFormulaire(page);
        if (apresChoix >= 0) { formulaire = { index: apresChoix, ecran: Object.assign({}, ecran, { choix: true }) }; details.ecran_choix = true; break; }
      }
    }
    if (!formulaire) return { status: 'fail', reason: 'aucun formulaire pour créer une donnée', details };
    const marque = marqueur();
    let { marques, champMarque } = await remplirFormulaire(page, formulaire.index, marque);
    await laisserCalculer(page, formulaire.index, calme);
    const ecranAvant = await etat();
    const ecriture = page.waitForResponse((r) => ['POST', 'PUT', 'PATCH'].includes(r.request().method()) && !!cheminApi(r.url(), url), { timeout: 8000 }).catch(() => null);
    await envoyer(page, formulaire.index);
    // Sans donnée reconnaissable, ou si l'envoi mène à un autre écran sans écrire : c'est la première étape d'un parcours.
    let reponse = marques.length ? await Promise.race([ecriture, page.waitForTimeout(1500).then(() => undefined)]) : undefined;
    if (reponse === undefined) {
      await page.waitForTimeout(400);
      await calme();
      const suite = await etat();
      if (suite.hash !== ecranAvant.hash || suite.adresse !== ecranAvant.adresse) {
        const parcours = await parcourirEtapes(page, marque, reponses, calme, debut + 30000);
        details.etapes = parcours.etapes + 1;
        const refusee = parcours.ecritures.find((r) => r.statut < 200 || r.statut >= 300);
        if (refusee) return { status: 'fail', reason: 'ecriture refusee par l API a l etape ' + details.etapes + ' : ' + refusee.methode + ' ' + refusee.chemin + ' ' + refusee.statut, details };
        if (!parcours.ecritures.length) return { status: 'fail', reason: 'le parcours en ' + details.etapes + ' etape(s) n appelle aucune API relative (POST/PUT/PATCH api/)', details };
        marques = [...new Set([...marques, ...parcours.marques])];
        champMarque = null;
        const derniere = parcours.ecritures[parcours.ecritures.length - 1];
        reponse = { status: () => derniere.statut, url: () => new URL(derniere.chemin, url).href, request: () => ({ method: () => derniere.methode }) };
      }
    }
    if (!marques.length) return { status: 'fail', reason: 'le formulaire n a aucun champ texte pour une donnee reconnaissable', details };
    if (reponse === undefined) reponse = await ecriture;
    // Le premier envoi peut écrire une donnée intermédiaire (un prix, un panier) et mener à un autre formulaire :
    // le parcours continue, et sa dernière écriture acceptée devient l'écriture à relire. Sinon (ou devant un petit
    // formulaire de courriel, qui sert à revoir une donnée protégée), rien ne change.
    if (reponse && reponse.status() >= 200 && reponse.status() < 300 && details.etapes === undefined) {
      await page.waitForTimeout(400);
      await calme();
      const suite = await etat();
      if (suite.hash !== ecranAvant.hash && await indexFormulaire(page, true) >= 0 && await indexFormulaireCourriel(page) < 0) {
        const parcours = await parcourirEtapes(page, marque, reponses, calme, debut + 30000);
        const derniere = parcours.ecritures[parcours.ecritures.length - 1];
        if (derniere && derniere.statut >= 200 && derniere.statut < 300) {
          details.etapes = parcours.etapes + 1;
          marques = [...new Set([...marques, ...parcours.marques])];
          champMarque = null;
          reponse = { status: () => derniere.statut, url: () => new URL(derniere.chemin, url).href, request: () => ({ method: () => derniere.methode }) };
        }
      }
    }
    if (!reponse) return { status: 'fail', reason: 'l envoi du formulaire n appelle aucune API relative (POST/PUT/PATCH api/)', details };
    const chemin = reponse.request().method() + ' ' + cheminApi(reponse.url(), url);
    details.ecriture = chemin + ' ' + reponse.status();
    if (reponse.status() < 200 || reponse.status() >= 300) {
      return { status: 'fail', reason: 'ecriture refusee par l API : ' + details.ecriture, details };
    }
    await page.waitForTimeout(300);
    await calme();
    details.marque = marques[0];
    // Le formulaire se vide (ou disparait) apres un ajout reussi.
    const resteRempli = champMarque === null ? false : await page.evaluate(([i, m]) => {
      const x = document.querySelector('[data-banc-champ="' + i + '"]');
      if (!x || !x.isConnected) return false;
      const visible = !!(x.offsetWidth || x.offsetHeight || x.getClientRects().length);
      return visible && x.value === m;
    }, [champMarque, marques[0]]).catch(() => false);
    if (resteRempli) return { status: 'fail', reason: 'le formulaire ne se vide pas apres l ajout (' + details.ecriture + ')', details };
    const avant = reponses.length;
    await page.reload({ waitUntil: 'load', timeout: 10000 }).catch(() => {});
    await calme();
    // Relue apres rechargement : sur l ecran courant, sinon sur l un des ecrans du site (une liste
    // vit souvent sur un autre ecran que le formulaire).
    const relueIci = async () => {
      const t = normaliser(await texteVisible());
      return marques.some((m) => t.includes(normaliser(m))) ||
        reponses.slice(avant).some((r) => r.methode === 'GET' && r.json !== undefined && marques.some((m) => JSON.stringify(r.json).includes(m)));
    };
    // Donnée protégée (ex. rendez-vous) : après rechargement, la page peut demander le courriel avant
    // de l'afficher (correction de sécurité REV-03, 22 déc. 2026). Le banc saisit alors le courriel qu'il a
    // utilisé à la création, envoie, et exige que la donnée réapparaisse : sans formulaire de courriel, ou
    // si la donnée ne réapparaît pas, le contrôle échoue comme avant.
    const deverrouiller = async () => {
      const n = await indexFormulaireCourriel(page);
      if (n < 0) return false;
      try { await page.locator('form').nth(n).locator('[data-banc-courriel]').first().fill(COURRIEL_BANC, { timeout: 2000 }); }
      catch { return false; }
      await envoyer(page, n);
      await page.waitForTimeout(300);
      await calme();
      const ok = await relueIci();
      if (ok) details.relue_apres_courriel = true;
      return ok;
    };
    let relue = await relueIci() || await deverrouiller();
    for (const ecran of relue ? [] : ecransForm) {
      await atteindre(page, ecran, url, calme);
      if (await relueIci() || await deverrouiller()) { relue = true; break; }
    }
    if (!relue) return { status: 'fail', reason: 'la donnee creee (' + details.ecriture + ') n est pas relue apres rechargement', details };
    if (erreurs.length) return { status: 'fail', reason: 'erreur JavaScript : ' + erreurs[0], details };

    // 6. API coupee : message d'erreur clair, et aucun faux enregistrement dans le navigateur.
    const contexte = await navigateur.newContext();
    try {
      const coupee = await contexte.newPage();
      coupee.setDefaultTimeout(5000);
      coupee.on('dialog', (d) => d.accept().catch(() => {}));
      await coupee.route('**/*', (route) => {
        const cible = route.request().url();
        let o = null;
        try { o = new URL(cible).origin; } catch { o = null; }
        if (cheminApi(cible, url)) return route.abort('connectionrefused');
        return o === origine ? route.continue() : route.abort();
      });
      await atteindre(coupee, formulaire.ecran, url, async () => {
        await coupee.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => {});
        await coupee.waitForTimeout(500);
      });
      const texteCoupe = async () => coupee.evaluate(() => (document.body ? document.body.innerText : '')).catch(() => '');
      const index = await indexFormulaire(coupee);
      let faux = false;
      if (index >= 0) {
        const marque2 = marqueur();
        const r2 = await remplirFormulaire(coupee, index, marque2);
        await envoyer(coupee, index);
        await coupee.waitForTimeout(1200);
        // Un champ encore rempli n'est pas un faux enregistrement : on cherche la marque hors des champs.
        faux = await coupee.evaluate((ms) => {
          const champs = Array.from(document.querySelectorAll('input, textarea')).map((x) => x.value).join(' ');
          const texte = (document.body ? document.body.innerText : '');
          return ms.some((m) => texte.includes(m) && !champs.includes(m));
        }, r2.marques).catch(() => false);
        await coupee.goto(url, { waitUntil: 'load', timeout: 10000 }).catch(() => {});
        await coupee.waitForTimeout(800);
        const t3 = await texteCoupe();
        if (r2.marques.some((m) => t3.includes(m))) faux = true;
      }
      if (faux) {
        return { status: 'fail', reason: 'API coupee : l interface fait semblant d enregistrer (faux magasin dans le navigateur)', details };
      }
      // Une page peut réessayer seule avant d'afficher l'erreur (TaxiGo : 1,5 s) : on lui laisse 5 s.
      let vueErreur = erreurVisible(await texteCoupe());
      for (let i = 0; i < 20 && !vueErreur; i++) {
        await coupee.waitForTimeout(250);
        vueErreur = erreurVisible(await texteCoupe());
      }
      if (!vueErreur) {
        return { status: 'fail', reason: 'API coupee : aucun message d erreur clair a l ecran', details };
      }
    } finally {
      await contexte.close().catch(() => {});
    }

    // 7. Tablette et telephone.
    const formats = await verifierFormats(navigateur, url, ecransForm, Math.min(Date.now() + DELAI_FORMATS, debut + DELAI_TOTAL - 12000));
    details.formats_vus = formats.vus;
    details.formats_non_vus = formats.non_vus;
    if (formats.defaut) return { status: 'fail', reason: formats.defaut, details };
    return {
      status: 'pass',
      reason: 'donnees api=' + details.donnees + '; ecrans=' + details.ecrans + '; ecriture ' + details.ecriture + ' relue apres rechargement; formulaire vide; API coupee : erreur affichee; tablette et telephone : ' + formats.vus + ' vues sans element coupe' + (formats.non_vus ? ', ' + formats.non_vus + ' NON VERIFIEES (temps)' : ''),
      details,
    };
  } finally {
    if (navigateur) await navigateur.close().catch(() => {});
  }
}

async function principal(argv) {
  const url = argv[2];
  if (!url || !/^http:\/\/127\.0\.0\.1:\d+\//.test(url)) {
    process.stdout.write(resultat('error', 'adresse de preuve invalide') + '\n');
    return;
  }
  let chromium;
  try {
    ({ chromium } = require('playwright-core'));
  } catch {
    process.stdout.write(resultat('error', 'navigateur du banc absent (installer /opt/mondev-browser)') + '\n');
    return;
  }
  const minuterie = setTimeout(() => {
    process.stdout.write(resultat('fail', 'delai depasse (60 s)') + '\n');
    process.exit(0);
  }, DELAI_TOTAL);
  let r;
  try {
    r = await prouver(url, chromium);
  } catch (e) {
    r = { status: 'fail', reason: 'interface inexploitable (' + String(e && e.message || e).split('\n')[0].slice(0, 120) + ')', details: {} };
  }
  clearTimeout(minuterie);
  process.stdout.write(resultat(r.status, r.reason, r.details) + '\n');
}

if (require.main === module) {
  principal(process.argv).then(() => process.exit(0), () => process.exit(0));
}

module.exports = { champNumerique, erreurVisible, marqueur, valeurChamp, dateFuture, chainesDonnees, jsonNonVide, cheminApi, normaliser };
