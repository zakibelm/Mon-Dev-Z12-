const http = require('http');
const fs = require('fs');
const path = require('path');
let Roles;
try { Roles = require('./roles.js'); } catch (e) { Roles = require('../web/roles.js'); }
const FILE = process.env.MONDEV_SETTINGS || '/var/lib/mondev/settings.json';
const PORT = Number(process.env.PORT) || 8810;
const SOCK = process.env.MONDEV_SOCKET || '/run/mondev-api/api.sock';
function read() {
  try { const j = JSON.parse(fs.readFileSync(FILE, 'utf8')); if (Roles.MODES[j.roles_mode]) return j; } catch (e) {}
  return { roles_mode: Roles.DEFAULT };
}
function write(j) { const t = FILE + '.tmp'; fs.writeFileSync(t, JSON.stringify(j)); fs.renameSync(t, FILE); }
function send(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function readSubs() {
  const none = { claude: null, chatgpt: null, updated: null };
  try {
    const j = JSON.parse(fs.readFileSync(process.env.MONDEV_SUBS || '/var/lib/mondev/subscriptions.json', 'utf8'));
    const b = (v) => typeof v === 'boolean';
    if (!j || !b(j.claude) || !b(j.chatgpt) || typeof j.updated !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(j.updated)) return none;
    return { claude: j.claude, chatgpt: j.chatgpt, updated: j.updated };
  } catch (e) { return none; }
}
const PROVIDERS = ['chatgpt', 'claude'];
const CODE_RE = /^[A-Za-z0-9_#-]{10,200}$/;
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/;
const LSTATES = ['demarrage', 'attente', 'attente_code', 'verification', 'connecte', 'echec', 'expire', 'deja_connecte', 'trop_tot'];
const ACTIVE = ['demarrage', 'attente', 'attente_code', 'verification'];
function readLogin(prov) {
  try {
    const j = JSON.parse(fs.readFileSync(path.join(process.env.MONDEV_LOGIN_DIR || '/var/lib/mondev-login', 'login-' + prov + '.json'), 'utf8'));
    if (!j || typeof j.state !== 'string' || !LSTATES.includes(j.state)) return { state: 'aucune' };
    const o = { state: j.state };
    if (typeof j.url === 'string' && /^https:\/\/[^\s"'<>]{1,2040}$/.test(j.url)) o.url = j.url;
    if (typeof j.code === 'string' && /^[A-Z0-9-]{4,20}$/.test(j.code)) o.code = j.code;
    if (typeof j.expires === 'string' && ISO.test(j.expires)) o.expires = j.expires;
    return o;
  } catch (e) { return { state: 'aucune' }; }
}
function writeReq(obj) {
  const f = process.env.MONDEV_LOGIN_REQ || '/var/lib/mondev/login-request.json';
  const t = f + '.tmp';
  fs.writeFileSync(t, JSON.stringify(obj), { mode: 0o640 });
  fs.renameSync(t, f);
}
function readCredit() {
  const out = { claude: { epuise: false, depuis: null, prochain_essai: null }, chatgpt: { epuise: false, depuis: null, prochain_essai: null }, connu: false };
  try {
    const f = process.env.MONDEV_CREDIT || '/var/lib/mondev/credit.json';
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const p of ['claude', 'chatgpt']) {
      const o = j && j[p];
      if (o && o.epuise === true) {
        out[p] = { epuise: true, depuis: typeof o.depuis === 'string' && ISO.test(o.depuis) ? o.depuis : null, prochain_essai: typeof o.prochain_essai === 'string' && ISO.test(o.prochain_essai) ? o.prochain_essai : null };
      }
    }
    if (typeof j.updated === 'string' && ISO.test(j.updated) && Date.now() - Date.parse(j.updated) < 600000) out.connu = true;
  } catch (e) { /* etat inconnu */ }
  return out;
}
function writeCreditReq(obj) {
  const f = process.env.MONDEV_CREDIT_REQ || '/var/lib/mondev/credit-reset-request.json';
  const t = f + '.tmp';
  fs.writeFileSync(t, JSON.stringify(obj), { mode: 0o640 });
  fs.renameSync(t, f);
}
const PID = /^p-\d{8}-\d{6}-[0-9a-f]{4}$/;
const TETAT = ['plan_pret', 'revue_desactivee', 'pause', 'revue_en_cours', 'revue_terminee', 'revue_echec', 'construction_en_cours', 'construit', 'construction_echec'];
function cleanQ(a) {
  if (!Array.isArray(a)) return [];
  return a.slice(0, 5).filter((q) => q && typeof q === 'object').map((q) => ({ id: typeof q.id === 'string' ? q.id.slice(0, 20) : '', q: typeof q.q === 'string' ? q.q.slice(0, 200) : '', options: Array.isArray(q.options) ? q.options.slice(0, 4).map((x) => String(x).slice(0, 120)) : [], defaut: Number.isInteger(q.defaut) ? q.defaut : 0 })).filter((q) => q.options.length >= 2);
}
function readTurns() {
  const out = { projets: [] };
  try {
    const j = JSON.parse(fs.readFileSync(process.env.MONDEV_TURNS || '/var/lib/mondev-turns/turns.json', 'utf8'));
    if (!j || !Array.isArray(j.projets)) return out;
    for (const o of j.projets.slice(-30)) {
      if (!o || typeof o.id !== 'string' || !PID.test(o.id) || !TETAT.includes(o.etat)) continue;
      const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : null);
      out.projets.push({ id: o.id, titre: s(o.titre, 60) || 'Projet', etat: o.etat, creee: s(o.creee, 20), message: s(o.message, 200) || '', statut: s(o.statut, 30), phase: s(o.phase, 20), variante: s(o.variante, 2), direction: (Number.isInteger(o.direction) ? o.direction : 0), mode: s(o.mode, 12), modeEff: s(o.mode_eff, 12), contrat: !!o.contrat, questions: cleanQ(o.questions), verdict: s(o.verdict, 20), resume: s(o.resume, 600), remarques: Array.isArray(o.remarques) ? o.remarques.slice(0, 10).map((x) => ({ id: s(x && x.id, 40), gravite: s(x && x.gravite, 20), constat: s(x && x.constat, 400), correctif: s(x && x.correctif, 400) })) : [] });
    }
  } catch (e) { /* aucun projet */ }
  return out;
}
function writeTurnReq(obj) {
  const f = process.env.MONDEV_TURN_REQ || '/var/lib/mondev/turn-request.json';
  if (fs.existsSync(f)) return false;
  const t = f + '.tmp';
  fs.writeFileSync(t, JSON.stringify(obj), { mode: 0o640 });
  fs.renameSync(t, f);
  return true;
}
function handler(allowWrite) {
  return (req, res) => {
    const lm = /^\/api\/subscriptions\/(chatgpt|claude)\/(login|start|code)$/.exec(req.url);
    if (lm) {
      const prov = lm[1], act = lm[2];
      if (act === 'login') return req.method === 'GET' ? send(res, 200, readLogin(prov)) : send(res, 405, { error: 'method' });
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (act === 'start') {
        if (readSubs()[prov] === true) return send(res, 409, { error: 'deja_connecte' });
        if (ACTIVE.includes(readLogin(prov).state)) return send(res, 409, { error: 'en_cours' });
        writeReq({ provider: prov, action: 'start' });
        return send(res, 202, { ok: true });
      }
      if (prov !== 'claude') return send(res, 404, { error: 'not_found' });
      if (!(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'json_required' });
      let b = '';
      req.on('data', (d) => { b += d; if (b.length > 1024) req.destroy(); });
      req.on('end', () => {
        let j;
        try { j = JSON.parse(b); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
        if (!j || typeof j.code !== 'string' || !CODE_RE.test(j.code)) return send(res, 422, { error: 'bad_code' });
        writeReq({ provider: 'claude', action: 'code', code: j.code });
        send(res, 202, { ok: true });
      });
      return;
    }
    if (req.url === '/api/credit') return req.method === 'GET' ? send(res, 200, readCredit()) : send(res, 405, { error: 'method' });
    const cm = /^\/api\/credit\/(chatgpt|claude)\/clear$/.exec(req.url);
    if (cm) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      writeCreditReq({ provider: cm[1] });
      return send(res, 202, { ok: true });
    }
    const mf = /^\/api\/projects\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/(files|file)(\?.*)?$/.exec(req.url);
    if (mf) {
      if (req.method !== 'GET') return send(res, 405, { error: 'method' });
      const _fs = require('node:fs'), _p = require('node:path');
      const root = _p.join(process.env.MONDEV_PROJECTS || '/srv/mondev-work/projects', mf[1]);
      try {
        if (mf[2] === 'files') {
          const out = [];
          const walk = (d, rel, depth) => {
            if (depth > 6) return;
            for (const e of _fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
              if (out.length >= 500) return;
              if (e.name === '.git' || e.isSymbolicLink()) continue;
              const r = rel ? rel + '/' + e.name : e.name;
              if (e.isDirectory()) walk(_p.join(d, e.name), r, depth + 1); else if (e.isFile()) out.push(r);
            }
          };
          walk(root, '', 0);
          return send(res, 200, { files: out });
        }
        const q = new URLSearchParams((mf[3] || '').slice(1)).get('path') || '';
        if (!q || q.length > 300 || q.split('/').some(function (x) { return x === '' || x === '..' || x === '.git'; })) return send(res, 400, { error: 'path' });
        const fp = _p.join(root, q);
        const rp = _fs.realpathSync(fp);
        if (rp.indexOf(_fs.realpathSync(root) + _p.sep) !== 0) return send(res, 400, { error: 'path' });
        const st = _fs.statSync(rp);
        if (!st.isFile() || st.size > 200000) return send(res, 422, { error: 'fichier' });
        return send(res, 200, { path: q, content: _fs.readFileSync(rp, 'utf8') });
      } catch (e) { return send(res, 404, { error: 'introuvable' }); }
    }
    if (req.url === '/api/turns') return req.method === 'GET' ? send(res, 200, readTurns()) : send(res, 405, { error: 'method' });
    if (req.url === '/api/turns/plan') {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (!(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'json_required' });
      let body = '';
      req.on('data', (d) => { body += d; if (body.length > 8192) req.destroy(); });
      req.on('end', () => {
        let j;
        try { j = JSON.parse(body); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
        if (!j || typeof j.text !== 'string' || !j.text.trim() || j.text.length > 4000) return send(res, 422, { error: 'bad_text' });
        if (!writeTurnReq({ action: 'plan', text: j.text, mode: ['auto', 'code', 'front', 'fullstack'].indexOf(j.mode) >= 0 ? j.mode : 'auto' })) return send(res, 409, { error: 'busy' });
        send(res, 202, { ok: true });
      });
      return;
    }
    const tmo = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/mode$/.exec(req.url);
if (tmo) {
if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
let mb = '';
req.on('data', (d) => { mb += d; if (mb.length > 512) req.destroy(); });
req.on('end', () => {
let mj;
try { mj = JSON.parse(mb); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
if (!mj || ['auto', 'code', 'front', 'fullstack'].indexOf(mj.mode) < 0) return send(res, 422, { error: 'bad_mode' });
if (!writeTurnReq({ action: 'mode', id: tmo[1], mode: mj.mode })) return send(res, 409, { error: 'busy' });
send(res, 202, { ok: true });
});
return;
}
const tch = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/choix$/.exec(req.url);
if (tch) {
if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
let mb = '';
req.on('data', (d) => { mb += d; if (mb.length > 512) req.destroy(); });
req.on('end', () => {
let mj;
try { mj = JSON.parse(mb); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
if (!mj || ['A', 'B'].indexOf(mj.variante) < 0) return send(res, 422, { error: 'bad_variante' });
if (!writeTurnReq({ action: 'choix', id: tch[1], variante: mj.variante })) return send(res, 409, { error: 'busy' });
send(res, 202, { ok: true });
});
return;
}
const tdi = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/direction$/.exec(req.url);
if (tdi) {
if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
let mb = '';
req.on('data', (d) => { mb += d; if (mb.length > 512) req.destroy(); });
req.on('end', () => {
let mj;
try { mj = JSON.parse(mb); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
if (!mj || !(Number.isInteger(mj.n) && mj.n >= 1 && mj.n <= 3)) return send(res, 422, { error: 'bad_n' });
if (!writeTurnReq({ action: 'direction', id: tdi[1], n: mj.n })) return send(res, 409, { error: 'busy' });
send(res, 202, { ok: true });
});
return;
}
const tno = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/note$/.exec(req.url);
if (tno) {
if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
let mb = '';
req.on('data', (d) => { mb += d; if (mb.length > 4096) req.destroy(); });
req.on('end', () => {
let mj;
try { mj = JSON.parse(mb); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
if (!mj || typeof mj.text !== 'string' || !mj.text.trim() || mj.text.length > 3000) return send(res, 422, { error: 'bad_text' });
if (!writeTurnReq({ action: 'note', id: tno[1], text: mj.text })) return send(res, 409, { error: 'busy' });
send(res, 202, { ok: true });
});
return;
}
const tm = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/review$/.exec(req.url);
    if (tm) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (!writeTurnReq({ action: 'review', id: tm[1] })) return send(res, 409, { error: 'busy' });
      return send(res, 202, { ok: true });
    }
    const tb = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/build$/.exec(req.url);
    if (tb) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (!writeTurnReq({ action: 'build', id: tb[1] })) return send(res, 409, { error: 'busy' });
      return send(res, 202, { ok: true });
    }
    const tf = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/(front|front2|contrat)$/.exec(req.url);
    if (tf) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (!writeTurnReq({ action: tf[2], id: tf[1] })) return send(res, 409, { error: 'busy' });
      return send(res, 202, { ok: true });
    }
    const tc = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/clarify$/.exec(req.url);
    if (tc) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (!(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'json_required' });
      let cb = '';
      req.on('data', (d) => { cb += d; if (cb.length > 1024) req.destroy(); });
      req.on('end', () => {
        let cj; try { cj = JSON.parse(cb); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
        const pr = readTurns().projets.find((x) => x.id === tc[1]);
        if (!pr || !pr.questions.length || !cj || !Array.isArray(cj.answers) || cj.answers.length !== pr.questions.length) return send(res, 422, { error: 'bad_answers' });
        if (!cj.answers.every((a, i) => a === null || (Number.isInteger(a) && a >= 0 && a < pr.questions[i].options.length))) return send(res, 422, { error: 'bad_answers' });
        if (!writeTurnReq({ action: 'clarify', id: tc[1], answers: cj.answers })) return send(res, 409, { error: 'busy' });
        send(res, 202, { ok: true });
      });
      return;
    }
    const ta = /^\/api\/turns\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/apply$/.exec(req.url);
    if (ta) {
      if (req.method !== 'POST' || !allowWrite) return send(res, 405, { error: 'method' });
      if (!writeTurnReq({ action: 'apply', id: ta[1] })) return send(res, 409, { error: 'busy' });
      return send(res, 202, { ok: true });
    }
    if (req.url === '/api/subscriptions') return req.method === 'GET' ? send(res, 200, readSubs()) : send(res, 405, { error: 'method' });
    if (req.url !== '/api/settings/roles') return send(res, 404, { error: 'not_found' });
    if (req.method === 'GET') return send(res, 200, { mode: read().roles_mode });
    if (req.method === 'PUT' && allowWrite) {
      if (!(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, { error: 'json_required' });
      let body = '';
      req.on('data', (d) => { body += d; if (body.length > 1024) req.destroy(); });
      req.on('end', () => {
        let j;
        try { j = JSON.parse(body); } catch (e) { return send(res, 400, { error: 'bad_json' }); }
        if (!j || !Roles.MODES[j.mode]) return send(res, 422, { error: 'bad_mode' });
        write({ roles_mode: j.mode });
        send(res, 200, { mode: j.mode });
      });
      return;
    }
    send(res, 405, { error: 'method' });
  };
}
function makeServer(allowWrite) { return http.createServer(handler(allowWrite)); }
if (require.main === module) {
  makeServer(false).listen(PORT, '127.0.0.1');
  try { fs.unlinkSync(SOCK); } catch (e) {}
  makeServer(true).listen(SOCK, () => fs.chmodSync(SOCK, 0o660));
}
module.exports = { makeServer };
