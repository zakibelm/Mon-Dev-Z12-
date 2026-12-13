'use strict';
// Exemple de projet Full stack conforme aux regles du banc : SQLite (node:sqlite), serveur qui
// sert aussi l'interface, donnees de demonstration seulement si la base est vide.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const RACINE = path.resolve(__dirname, '..', '..');
const BASE = process.env.DATABASE_PATH || path.join(__dirname, '..', 'donnees', 'app.db');
fs.mkdirSync(path.dirname(BASE), { recursive: true });
const db = new DatabaseSync(BASE);
db.exec('CREATE TABLE IF NOT EXISTS livres (id INTEGER PRIMARY KEY, titre TEXT NOT NULL, auteur TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
if (db.prepare('SELECT count(*) AS n FROM livres').get().n === 0) {
  const ajout = db.prepare('INSERT INTO livres (titre, auteur) VALUES (?, ?)');
  ajout.run('Kamouraska', 'Anne Hébert');
  ajout.run('Les Belles-Soeurs', 'Michel Tremblay');
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript' };

function json(res, code, valeur) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(valeur));
}

const serveur = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://local');
  if (url.pathname === '/api/v1/livres' && req.method === 'GET') {
    return json(res, 200, db.prepare('SELECT id, titre, auteur FROM livres ORDER BY id').all());
  }
  if (url.pathname === '/api/v1/livres' && req.method === 'POST') {
    let corps = '';
    req.on('data', (d) => { corps += d; });
    req.on('end', () => {
      let j;
      try { j = JSON.parse(corps); } catch { return json(res, 400, { erreur: 'json' }); }
      if (!j || typeof j.titre !== 'string' || !j.titre.trim() || typeof j.auteur !== 'string' || !j.auteur.trim()) {
        return json(res, 400, { erreur: 'champs' });
      }
      const r = db.prepare('INSERT INTO livres (titre, auteur) VALUES (?, ?)').run(j.titre.trim(), j.auteur.trim());
      json(res, 201, { id: Number(r.lastInsertRowid), titre: j.titre.trim(), auteur: j.auteur.trim() });
    });
    return;
  }
  if (req.method !== 'GET') return json(res, 404, { erreur: 'introuvable' });
  const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '');
  const fichier = path.resolve(RACINE, rel);
  if (!fichier.startsWith(RACINE + path.sep) || rel.split('/').some((p) => p.startsWith('.')) || !fs.existsSync(fichier) || !fs.statSync(fichier).isFile()) {
    return json(res, 404, { erreur: 'introuvable' });
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(fichier)] || 'application/octet-stream' });
  fs.createReadStream(fichier).pipe(res);
});
serveur.listen(Number(process.env.PORT) || 3000, process.env.HOST || '127.0.0.1');
process.on('SIGTERM', () => serveur.close(() => process.exit(0)));
