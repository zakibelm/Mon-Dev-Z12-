'use strict';
// Relais du prototype vivant, lance DANS le bac a sable bwrap (sans reseau : --unshare-all).
// Il demarre le serveur du projet, attend que son port local reponde, puis expose ce port
// sur un socket Unix partage avec le service prototype. Le serveur du projet ne voit donc
// ni Internet ni les services locaux du VPS (API Mon Dev, n8n, autres prototypes...).
// usage : node relais.cjs <socket> <port> <entree.js>
const net = require('node:net');
const fs = require('node:fs');
const { spawn } = require('node:child_process');

function demarrer(sock, port, entree, options) {
  const o = options || {};
  const attente = o.attente || 100;
  try { fs.unlinkSync(sock); } catch { /* pas de socket precedent */ }
  const enfant = spawn(o.node || process.execPath, [entree], { stdio: o.stdio || 'inherit', env: process.env });
  let serveur = null;
  let fini = false;
  const relier = (client) => {
    const amont = net.connect({ host: '127.0.0.1', port });
    const couper = () => { client.destroy(); amont.destroy(); };
    client.on('error', couper);
    amont.on('error', couper);
    client.pipe(amont);
    amont.pipe(client);
  };
  // Le socket n'est ouvert qu'une fois le port du projet joignable : le service prototype
  // sait ainsi que le serveur est pret quand la connexion au socket reussit.
  const sonder = () => {
    if (fini) return;
    const c = net.connect({ host: '127.0.0.1', port });
    c.once('connect', () => {
      c.destroy();
      serveur = net.createServer(relier);
      serveur.listen(sock, () => { try { fs.chmodSync(sock, 0o600); } catch { /* droits par defaut */ } });
    });
    c.once('error', () => setTimeout(sonder, attente));
  };
  sonder();
  enfant.once('exit', () => {
    fini = true;
    if (serveur) serveur.close();
    try { fs.unlinkSync(sock); } catch { /* deja retire */ }
  });
  return { enfant, serveur: () => serveur };
}

if (require.main === module) {
  const [sock, portTxt, entree] = process.argv.slice(2);
  const port = Number(portTxt);
  if (!sock || !Number.isInteger(port) || port < 1 || port > 65535 || !entree) {
    process.stderr.write('usage : relais.cjs <socket> <port> <entree.js>\n');
    process.exit(2);
  }
  const r = demarrer(sock, port, entree);
  const arret = (sig) => { try { r.enfant.kill(sig); } catch { /* deja termine */ } };
  process.on('SIGTERM', () => arret('SIGTERM'));
  process.on('SIGINT', () => arret('SIGINT'));
  r.enfant.once('exit', (code) => process.exit(code === null ? 1 : code));
}

module.exports = { demarrer };
