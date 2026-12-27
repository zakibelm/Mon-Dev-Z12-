'use strict';
// Passerelle « cartes » (D22) : seul passage d'un projet vers l'extérieur. Le serveur du projet reste sans réseau ;
// il parle à ce socket Unix, qui n'accepte que deux questions :
//   GET /adresses?q=435 boulevard Iberville, Repentigny   -> géocodeur du gouvernement du Québec (CC-BY 4.0)
//   GET /itineraire?de=<lon>,<lat>&a=<lon>,<lat>          -> OSRM local (données OpenStreetMap, ODbL)
// Les deux destinations viennent de la configuration du service, jamais du projet. Aucune adresse n'est journalisée.
const http = require('node:http');
const fs = require('node:fs');

const GEOCODEUR = 'https://servicescarto.mrnf.gouv.qc.ca/pes/rest/services/Territoire/Adresse_Geocodage/GeocodeServer/findAddressCandidates';
const TAILLE_MAX = 200000;

class Refus extends Error { constructor(statut, code, message) { super(message); this.statut = statut; this.code = code; } }

function nombre(v, min, max) {
  if (typeof v !== 'string' || !/^-?\d{1,3}(\.\d{1,20})?$/.test(v)) return null;
  // Le géocodeur rend 14 décimales ou plus : acceptées, puis arrondies à 6 (environ 10 cm).
  const n = Math.round(Number(v) * 1e6) / 1e6;
  return n >= min && n <= max ? n : null;
}

// Un point au Québec ou juste autour : « lon,lat ».
function point(texte) {
  const [lon, lat, reste] = String(texte || '').split(',');
  const x = nombre(lon, -80, -56); const y = nombre(lat, 44, 63);
  if (x === null || y === null || reste !== undefined) throw new Refus(400, 'POINT_INVALIDE', 'point attendu : lon,lat au Québec');
  return x + ',' + y;
}

async function lireJson(url, delai) {
  let r;
  try {
    // redirect: 'error' : une réponse ne peut pas nous envoyer ailleurs.
    r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(delai), headers: { Accept: 'application/json' } });
  } catch { throw new Refus(503, 'SERVICE_INDISPONIBLE', 'service de cartes indisponible'); }
  const morceaux = []; let taille = 0;
  try {
    for await (const m of r.body) {
      taille += m.length;
      if (taille > TAILLE_MAX) throw new Error('trop long');
      morceaux.push(m);
    }
    return { statut: r.status, json: JSON.parse(Buffer.concat(morceaux).toString('utf8')) };
  } catch { throw new Refus(503, 'SERVICE_INDISPONIBLE', 'réponse illisible du service de cartes'); }
}

async function adresses(q, o) {
  const texte = String(q || '').replace(/\s+/g, ' ').trim();
  if (texte.length < 3 || texte.length > 200 || /[\u0000-\u001f\u007f]/.test(texte)) throw new Refus(400, 'ADRESSE_INVALIDE', 'adresse de 3 à 200 caractères');
  const url = o.geocodeur + '?' + new URLSearchParams({ f: 'json', outSR: '4326', maxLocations: '5', outFields: '*', SingleLine: texte });
  const { statut, json } = await lireJson(url, o.delai);
  if (statut !== 200 || !Array.isArray(json.candidates)) throw new Refus(503, 'SERVICE_INDISPONIBLE', 'service d’adresses indisponible');
  const candidats = json.candidates.slice(0, 5).filter((c) => c && c.location && Number.isFinite(c.location.x) && Number.isFinite(c.location.y))
    .map((c) => ({ adresse: String(c.address || '').slice(0, 300), lon: c.location.x, lat: c.location.y, score: Number(c.score) || 0, attributs: c.attributes || {} }));
  return { candidats, source: 'Gouvernement du Québec, CC-BY 4.0' };
}

async function itineraire(de, a, o) {
  const { json } = await lireJson(`${o.osrm}/route/v1/driving/${point(de)};${point(a)}?overview=false&alternatives=false&steps=false`, o.delai);
  if (json.code === 'NoRoute' || json.code === 'NoSegment') throw new Refus(404, 'AUCUNE_ROUTE', 'aucune route entre ces deux points');
  const r = json.code === 'Ok' && Array.isArray(json.routes) && json.routes[0];
  if (!r || !Number.isFinite(r.distance) || !Number.isFinite(r.duration)) throw new Refus(503, 'SERVICE_INDISPONIBLE', 'calcul de route indisponible');
  // Écart entre le point demandé et la route la plus proche : le projet peut refuser un point trop loin de toute route.
  const ecarts = (json.waypoints || []).map((w) => Math.round(Number(w.distance) || 0));
  return { distance_m: Math.round(r.distance), duree_s: Math.round(r.duration), ecarts_m: ecarts, source: '© les contributeurs d’OpenStreetMap, ODbL' };
}

/** Ouvre la passerelle d'un projet sur un socket Unix ; rend une fonction qui la ferme. */
function ouvrir(sock, options) {
  const o = Object.assign({ geocodeur: GEOCODEUR, osrm: 'http://127.0.0.1:5005', delai: 4000, parMinute: 120 }, options);
  let fenetre = 0; let compte = 0;
  const serveur = http.createServer(async (req, res) => {
    const envoyer = (statut, corps) => {
      res.writeHead(statut, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(corps));
    };
    try {
      if (req.method !== 'GET') throw new Refus(405, 'METHODE', 'GET seulement');
      const minute = Math.floor(Date.now() / 60000);
      if (minute !== fenetre) { fenetre = minute; compte = 0; }
      if (++compte > o.parMinute) throw new Refus(429, 'TROP_DE_DEMANDES', 'réessayez dans une minute');
      if (req.url.length > 2000) throw new Refus(400, 'DEMANDE_INVALIDE', 'demande trop longue');
      const u = new URL(req.url, 'http://cartes');
      if (u.pathname === '/adresses') return envoyer(200, await adresses(u.searchParams.get('q'), o));
      if (u.pathname === '/itineraire') return envoyer(200, await itineraire(u.searchParams.get('de'), u.searchParams.get('a'), o));
      throw new Refus(404, 'INCONNU', 'questions permises : /adresses et /itineraire');
    } catch (e) {
      return envoyer(e instanceof Refus ? e.statut : 503, { erreur: { code: e instanceof Refus ? e.code : 'SERVICE_INDISPONIBLE', message: e instanceof Refus ? e.message : 'service de cartes indisponible' } });
    }
  });
  serveur.on('clientError', (e, s) => s.destroy());
  serveur.on('error', () => { /* socket impossible : le projet voit un service indisponible */ });
  try { fs.unlinkSync(sock); } catch { /* pas de socket précédent */ }
  serveur.listen(sock);
  serveur.unref();
  return () => { serveur.close(); serveur.closeAllConnections(); };
}

module.exports = { ouvrir, GEOCODEUR };
