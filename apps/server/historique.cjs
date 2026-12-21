'use strict';
// Historique d'un projet : plan de départ, remarques du client (classées, par version), parcours et constat.
// Sert à revenir sur les erreurs du système ou les nôtres, projet après projet.
// - Plan de départ : section « Demande » de PLAN.md (ce que le projet devait faire au départ).
// - Remarques : celles du prototype (gardées même après la suppression du prototype).
// - Parcours : faits du projet (revue, corrections, mission, preuves, validation, production).
// - Constat : synthèse écrite par le propriétaire, gardée dans /var/lib/mondev/historique/<projet>.json.
const fs = require('node:fs');
const path = require('node:path');

const PID = /^p-\d{8}-\d{6}-[0-9a-f]{4}$/;

function config(env) {
  const e = env || process.env;
  return {
    projets: e.MONDEV_PROJECTS || '/srv/mondev-work/projects',
    dossier: e.MONDEV_HISTORIQUE_DIR || '/var/lib/mondev/historique',
  };
}

function planDeDepart(c, pid) {
  let t = '';
  try {
    const f = path.join(c.projets, pid, 'PLAN.md');
    if (fs.lstatSync(f).isFile()) t = fs.readFileSync(f, 'utf8').slice(0, 200000);
  } catch (e) { return null; }
  const m = /##\s*Demande\s*\n([\s\S]*?)(?:\n##\s|$)/.exec(t);
  const precisions = /##\s*Précisions choisies\s*\n([\s\S]*?)(?:\n##\s|$)/.exec(t);
  return { demande: m ? m[1].trim().slice(0, 4000) : null, precisions: precisions ? precisions[1].trim().slice(0, 2000) : null };
}

function fichierConstat(c, pid) { return path.join(c.dossier, pid + '.json'); }
function lireConstat(c, pid) {
  try { const j = JSON.parse(fs.readFileSync(fichierConstat(c, pid), 'utf8')); return j && typeof j === 'object' ? j : null; } catch (e) { return null; }
}
function ecrireConstat(c, pid, texte) {
  if (typeof texte !== 'string' || texte.length > 8000) return null;
  fs.mkdirSync(c.dossier, { recursive: true, mode: 0o750 });
  const v = { texte: texte.trim(), le: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z') };
  const f = fichierConstat(c, pid); const t = f + '.' + process.pid + '.tmp';
  fs.writeFileSync(t, JSON.stringify(v), { mode: 0o640 }); fs.renameSync(t, f);
  return v;
}

function parcours(p, publication) {
  if (!p) return [];
  const f = [];
  f.push('Créé le ' + String(p.creee || '?').slice(0, 10) + ', mode ' + (p.mode_eff || p.mode || '?') + ', espace ' + (p.espace === 'autonome' ? 'Autonome' : 'Supervisé') + (p.dossier ? ', dossier ' + p.dossier : '') + '.');
  if (p.verdict) f.push('Dernier verdict de la revue : ' + p.verdict + '.');
  if (p.tours_correction) f.push('Corrections du plan : ' + p.tours_correction + '.');
  const bilan = Array.isArray(p.bilan) ? p.bilan : [];
  if (bilan.length) {
    const n = (s) => bilan.filter((b) => b && b.statut === s).length;
    f.push('Preuves : ' + n('pass') + ' réussies, ' + (n('fail') + n('error')) + ' en échec, ' + (bilan.length - n('pass') - n('fail') - n('error')) + ' autres.');
  }
  const m = p.mission;
  if (m && typeof m === 'object') f.push('Mission autonome : ' + (m.statut || '?') + (m.raison ? ' (' + m.raison + ')' : '') + ', ' + (m.etapes || 0) + ' étapes.');
  f.push('État : ' + (p.etat || '?') + (p.phase ? ' / ' + p.phase : '') + '.');
  if (publication && publication.valide) f.push('Validé le ' + String(publication.valide_le || '').slice(0, 10) + '.');
  if (publication && publication.production) f.push('Production : ' + (publication.production.ok ? 'prête' : 'pas prête (' + (publication.production.raison || '?') + ')') + '.');
  return f;
}

function resume(remarques) {
  const par = {};
  for (const r of remarques) { const k = r.categorie || 'autre'; par[k] = (par[k] || 0) + 1; }
  return par;
}

// opts : { projets() -> turns, remarques(pid) -> Promise<array|null>, publication(pid) -> vue|null, env }
function routes(req, res, allowWrite, send, opts) {
  const u = req.url || '';
  const mt = /^\/api\/historique\/(p-\d{8}-\d{6}-[0-9a-f]{4})$/.exec(u);
  if (!mt) return false;
  const c = config(opts && opts.env);
  const pid = mt[1];
  if (!allowWrite) { send(res, 404, { error: 'introuvable' }); return true; } // contient des données de clients : socket seulement
  (async () => {
    if (req.method === 'PUT') {
      let b = '';
      await new Promise((r) => { req.on('data', (d) => { b += d; if (b.length > 16384) req.destroy(); }); req.on('end', r); req.on('error', r); });
      let j; try { j = JSON.parse(b); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
      const v = j && ecrireConstat(c, pid, j.constat);
      return v ? send(res, 200, { constat: v }) : send(res, 422, { error: 'constat' });
    }
    if (req.method !== 'GET') return send(res, 405, { error: 'method' });
    const p = (opts.projets() || []).find((x) => x && x.id === pid) || null;
    const remarques = (await opts.remarques(pid)) || [];
    const publication = opts.publication ? opts.publication(pid) : null;
    return send(res, 200, {
      id: pid, titre: p ? p.titre : null, dossier: p ? p.dossier || '' : '',
      plan: planDeDepart(c, pid), remarques, par_categorie: resume(remarques),
      parcours: parcours(p, publication), constat: lireConstat(c, pid),
    });
  })().catch(() => send(res, 500, { error: 'erreur' }));
  return true;
}

module.exports = { routes, planDeDepart, parcours, resume, config, ecrireConstat, lireConstat, PID };
