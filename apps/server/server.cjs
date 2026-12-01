const http = require('http');
const fs = require('fs');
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
function handler(allowWrite) {
  return (req, res) => {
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
