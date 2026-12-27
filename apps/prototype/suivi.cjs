'use strict';
// Suivi des prototypes vivants : durée de vie d'un mois, retrait, remarques du client.
// - Chaque lien /p/<projet>/<jeton>/ vit 30 jours après sa première ouverture ; « prolonger » le
//   repousse à 30 jours à partir de maintenant (jamais plus d'un mois d'avance).
// - Le client laisse ses remarques dans une petite fenêtre ajoutée aux pages du prototype.
//   Elles ne vont jamais seules dans le plan : le propriétaire les ajoute depuis Mon Dev.
// - Administration (liste, prolonger, retirer, remarques) : requêtes signées HMAC avec la clé du
//   service (même clé que les jetons), car nginx relaie tout le domaine vers le même socket.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const JOUR = 24 * 3600 * 1000;
const DUREE = 30 * JOUR;
const PID = /^p-\d{8}-\d{6}-[0-9a-f]{4}$/;
const MAX_REMARQUES = 200;
const MAX_TEXTE = 2000;
// Classement automatique d'une remarque (le propriétaire voit les erreurs qui reviennent d'un projet à l'autre).
const CATEGORIES = [
  ['bug', /marche pas|fonctionne pas|bug|erreur|plante|bloqu|impossible|ne charge|lent|cass/i],
  ['design', /couleur|logo|police|taille|bouton|mise en page|design|image|photo|ic[oô]ne|espace|align|mobile|t[eé]l[eé]phone/i],
  ['contenu', /texte|nom|faute|orthographe|prix|adresse|horaire|t[eé]l[eé]phone|courriel|description|titre|mot/i],
];
function categorie(texte) { for (const [c, re] of CATEGORIES) if (re.test(texte)) return c; return 'autre'; }

function signature(secret, methode, chemin, ts) {
  return crypto.createHmac('sha256', secret).update('admin|' + methode + '|' + chemin + '|' + ts).digest('hex');
}
function signatureValide(secret, methode, chemin, ts, recu, maintenant) {
  const t = Number(ts);
  if (!secret || !Number.isFinite(t) || Math.abs((maintenant || Date.now()) - t) > 5 * 60 * 1000) return false;
  if (typeof recu !== 'string' || !/^[0-9a-f]{64}$/.test(recu)) return false;
  return crypto.timingSafeEqual(Buffer.from(signature(secret, methode, chemin, String(ts))), Buffer.from(recu));
}

function creerSuivi(racine, horloge) {
  const now = horloge || (() => Date.now());
  const fichierEtat = path.join(racine, 'prototypes.json');
  const dossierRemarques = path.join(racine, 'remarques');
  const lire = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
  const ecrire = (f, obj) => {
    fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 });
    const t = f + '.' + process.pid + '.tmp';
    fs.writeFileSync(t, JSON.stringify(obj), { mode: 0o600 });
    fs.renameSync(t, f);
  };
  const etat = () => { const e = lire(fichierEtat, {}); return e && typeof e === 'object' ? e : {}; };
  const iso = (ms) => new Date(ms).toISOString();

  // Statut d'un lien à son ouverture : 'ouvert', 'expire' ou 'retire'. Crée l'entrée à la première ouverture.
  function ouvrir(pid) {
    const e = etat();
    let p = e[pid];
    if (!p) { p = { cree: iso(now()), expire: iso(now() + DUREE) }; e[pid] = p; ecrire(fichierEtat, e); }
    if (p.retire) return 'retire';
    return Date.parse(p.expire) > now() ? 'ouvert' : 'expire';
  }
  function prolonger(pid) {
    const e = etat();
    const p = e[pid] || { cree: iso(now()) };
    p.expire = iso(now() + DUREE);
    delete p.retire;
    e[pid] = p; ecrire(fichierEtat, e);
    return p;
  }
  function retirer(pid) {
    const e = etat();
    e[pid] = Object.assign(e[pid] || { cree: iso(now()) }, { retire: iso(now()) });
    ecrire(fichierEtat, e);
    return e[pid];
  }
  const fichierRemarques = (pid) => path.join(dossierRemarques, pid + '.json');
  function remarques(pid) { const l = lire(fichierRemarques(pid), []); return Array.isArray(l) ? l : []; }
  function ajouterRemarque(pid, texte, nom, version) {
    const t = typeof texte === 'string' ? texte.trim().slice(0, MAX_TEXTE) : '';
    if (!t) return null;
    const l = remarques(pid);
    if (l.length >= MAX_REMARQUES) return null;
    const r = { id: crypto.randomBytes(4).toString('hex'), le: iso(now()), texte: t,
      nom: typeof nom === 'string' ? nom.trim().slice(0, 80) : '', categorie: categorie(t), version: typeof version === 'string' ? version.slice(0, 80) : null, importee: false };
    l.push(r); ecrire(fichierRemarques(pid), l);
    return r;
  }
  function marquerImportees(pid, ids) {
    const l = remarques(pid); const set = new Set(ids || []);
    l.forEach((r) => { if (set.has(r.id)) r.importee = true; });
    ecrire(fichierRemarques(pid), l);
    return l;
  }
  function liste() {
    const e = etat(); const out = {};
    for (const [pid, p] of Object.entries(e)) {
      if (!PID.test(pid)) continue;
      const l = remarques(pid);
      out[pid] = Object.assign({}, p, { statut: p.retire ? 'retire' : (Date.parse(p.expire) > now() ? 'ouvert' : 'expire'),
        remarques: l.length, nouvelles: l.filter((r) => !r.importee).length });
    }
    return out;
  }
  return { ouvrir, prolonger, retirer, remarques, ajouterRemarque, marquerImportees, liste };
}

// Fenêtre de remarques ajoutée aux pages HTML du prototype (aucune dépendance, styles isolés).
// Bannière DÉMO et bouton Remarques flottants (23 déc. 2026) : ils ne prennent aucune hauteur dans la page,
// donc le prototype a exactement la mise en page du vrai site (avant : 77 px de bandeaux faussaient les vérifications).
function scriptRemarques(prefixe) {
  return `(function(){if(window.__mondevRemarques)return;window.__mondevRemarques=1;
var P=${JSON.stringify(prefixe)};
// Couleurs reprises du thème de la page (variables --accent, --primaire ou --primary, sinon couleur du texte) : rien d'imposé.
var C=function(v){return /^[#a-z0-9(),.% -]{1,60}$/i.test(v)?v:'';};
var R=getComputedStyle(document.documentElement),B=document.body?getComputedStyle(document.body):R;
var T=C(B.color)||'#14181f',A=C((R.getPropertyValue('--accent')||R.getPropertyValue('--primaire')||R.getPropertyValue('--primary')).trim())||T;
var h=document.createElement('div');h.setAttribute('style','position:fixed;right:16px;bottom:'+(innerWidth<=640?'88px':'16px')+';z-index:2147483647;font:14px/1.4 system-ui,sans-serif');
var s=h.attachShadow?h.attachShadow({mode:'open'}):h;
s.innerHTML='<style>button{font:inherit;cursor:pointer;border:0;border-radius:999px;padding:10px 16px;background:#14181f;background:'+A+';color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.25)}'+
'.p{display:none;box-sizing:border-box;width:300px;max-width:calc(100vw - 32px);background:#fff;color:#14181f;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.25);padding:14px;margin-bottom:10px}'+
'.p.o{display:block}textarea,input{width:100%;box-sizing:border-box;font:inherit;border:1px solid #ccc;border-radius:8px;padding:8px;margin:6px 0}'+
'.n{font-size:12px;color:#555}.l{font-size:11px;color:#666;margin-top:6px}@media (max-width:640px){.t{width:42px;height:42px;padding:0;font-size:0;opacity:.85}.t::before{content:"💬";font-size:18px}.p{width:calc(100vw - 32px)}}</style><div class="p" role="dialog" aria-label="Laisser une remarque"><b>Vos remarques sur ce prototype</b>'+
'<input maxlength="80" placeholder="Votre nom (facultatif)" aria-label="Votre nom"><textarea rows="4" maxlength="2000" placeholder="Ce qui vous plaît, ce qu’il faut changer…" aria-label="Votre remarque"></textarea>'+
'<button class="e" type="button">Envoyer</button><div class="n" role="status"></div><div class="n">Prototype de démonstration : n’entrez pas de données réelles.</div><div class="l">Vos remarques et votre nom (facultatif) sont conservés par Z12 Web Solutions pour suivre et améliorer ce projet. Pour les consulter ou les faire supprimer, écrivez à votre contact.</div></div><button class="t" type="button">💬 Remarques</button>';
var q=function(x){return s.querySelector(x);};
q('.t').onclick=function(){q('.p').classList.toggle('o');};
q('.e').onclick=function(){var t=q('textarea').value.trim();if(!t)return;q('.e').disabled=true;
fetch(P+'/__mondev/remarque',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({texte:t,nom:q('input').value})})
.then(function(r){q('.e').disabled=false;if(r.ok){q('textarea').value='';q('.n').textContent='Merci, votre remarque est envoyée.';}else{q('.n').textContent='Envoi impossible, réessayez.';}})
.catch(function(){q('.e').disabled=false;q('.n').textContent='Envoi impossible, réessayez.';});};
(document.body||document.documentElement).appendChild(h);
// Téléphone : la bulle s'efface pendant la saisie dans un champ du site, pour ne jamais cacher ce qu'on remplit.
document.addEventListener('focusin',function(e){if(innerWidth<=640&&e.target!==h&&/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)){h.style.visibility='hidden';}});
document.addEventListener('focusout',function(){h.style.visibility='';});
if(!document.querySelector('[data-mondev-banniere]')){var d=document.createElement('div');d.setAttribute('data-mondev-banniere','');d.setAttribute('role','note');
// Téléphone : petite languette collée en haut, au centre. En bas à gauche, elle cachait les champs et leurs libellés (TaxiGo, 26 déc. 2026).
d.setAttribute('style','position:fixed;'+(innerWidth<=640?'left:50%;top:0;transform:translateX(-50%)':'left:12px;bottom:16px')+';z-index:2147483646;pointer-events:none;opacity:.9');
var ds=d.attachShadow?d.attachShadow({mode:'open'}):d;ds.innerHTML='<style>.b{font:700 12px/1.4 system-ui,sans-serif;text-align:center;padding:6px 12px;border-radius:999px;letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 4px 14px rgba(0,0,0,.2);'+
'color:'+T+';background:rgba(255,255,255,.6);background:color-mix(in srgb,'+A+' 16%,transparent);-webkit-backdrop-filter:blur(12px) saturate(1.4);backdrop-filter:blur(12px) saturate(1.4);'+
'border:1px solid rgba(0,0,0,.12);border:1px solid color-mix(in srgb,'+A+' 45%,transparent);animation:e .5s ease-out both}'+
'@keyframes e{from{opacity:0;transform:translateY(100%)}to{opacity:1;transform:none}}@media (max-width:640px){.b{font-size:9px;line-height:12px;padding:0 10px 1px;border-top:0;border-radius:0 0 8px 8px;box-shadow:none;animation:none}}@media (prefers-reduced-motion:reduce){.b{animation:none}}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}</style>'+
'<div class="b" title="Prototype de démonstration, données fictives"><span aria-hidden="true">DÉMO</span><span class="sr">Prototype de démonstration, données fictives</span></div>';
(document.body||document.documentElement).appendChild(d);}})();`;
}

// Ajoute la balise du script avant </body> (ou à la fin) d'une page HTML.
function injecter(html, prefixe) {
  const balise = '<script src="' + prefixe + '/__mondev/remarques.js" defer></script>';
  const i = html.toLowerCase().lastIndexOf('</body>');
  return i >= 0 ? html.slice(0, i) + balise + html.slice(i) : html + balise;
}

module.exports = { categorie, creerSuivi, signature, signatureValide, scriptRemarques, injecter, DUREE };
