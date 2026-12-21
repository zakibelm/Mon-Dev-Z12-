// Carte « n8n » de Paramètres > Abonnements : saisie de la clé d'API de l'instance n8n.
// La clé est envoyée une fois au serveur, jamais réaffichée (champ masqué, vidé après envoi).
(function () {
  'use strict';
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function req(m, u, body) {
    var o = { method: m, credentials: 'same-origin', cache: 'no-store' };
    if (body !== undefined) { o.headers = { 'Content-Type': 'application/json' }; o.body = JSON.stringify(body); }
    return fetch(u, o).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }, function () { return { ok: r.ok, j: null }; }); });
  }
  function texteEtat(o) {
    if (o.erreur === 'cle_refusee') return 'Clé refusée par n8n : remplace-la.';
    var t = o.connecte ? 'Connecté' + (o.source === 'serveur' ? ' (clé du serveur)' : '') : 'Non connecté';
    if (o.erreur === 'injoignable') t += ' (instance injoignable pour le moment)';
    return t;
  }
  function carte(c) {
    var card = el('div', 'card'); c.appendChild(card);
    card.appendChild(el('div', 't', 'n8n'));
    var etat = el('div', 'd', 'Vérification…'); card.appendChild(etat);
    card.appendChild(el('div', 'd', 'Mon Dev passe par ton instance n8n pour relier des services et planifier des tâches. Dans n8n : Settings > n8n API > Create an API key.'));
    var zone = el('div'); card.appendChild(zone);
    var msg = el('div', 'd'); msg.setAttribute('role', 'status'); card.appendChild(msg);
    function dessiner(o) {
      etat.textContent = texteEtat(o);
      zone.textContent = '';
      if (o.source === 'serveur') return;
      var lab = el('label', 'at-mode-lab', 'Clé d’API n8n'); var inp = document.createElement('input');
      inp.type = 'password'; inp.id = 'cle-n8n'; inp.autocomplete = 'off'; inp.spellcheck = false; lab.htmlFor = inp.id;
      var ligne = el('div', 'at-nom-depot'); ligne.appendChild(lab); ligne.appendChild(inp); zone.appendChild(ligne);
      var b = el('button', 'btn', 'Enregistrer'); b.type = 'button';
      b.addEventListener('click', function () {
        var v = inp.value.trim(); if (!v) return;
        b.disabled = true; msg.textContent = 'Vérification…';
        req('PUT', '/api/n8n/cle', { cle: v }).then(function (r) {
          inp.value = ''; v = ''; b.disabled = false;
          if (!r.ok) { msg.textContent = (r.j && r.j.message) || 'La clé n’a pas pu être enregistrée.'; return; }
          msg.textContent = r.j.connecte && !r.j.erreur ? 'Clé enregistrée ✓' : ''; dessiner(r.j);
        }).catch(function () { inp.value = ''; b.disabled = false; msg.textContent = 'Le serveur ne répond pas.'; });
      });
      var acts = el('div', 'at-actions'); acts.appendChild(b);
      if (o.connecte || o.erreur === 'cle_refusee') {
        var x = el('button', 'at-btn2 at-discret', 'Retirer'); x.type = 'button';
        x.addEventListener('click', function () { req('DELETE', '/api/n8n/cle').then(function (r) { msg.textContent = ''; if (r.j) dessiner(r.j); }); });
        acts.appendChild(x);
      }
      zone.appendChild(acts);
    }
    req('GET', '/api/n8n?verifier=1').then(function (r) { if (r.ok && r.j) dessiner(r.j); else etat.textContent = 'Le serveur ne répond pas.'; })
      .catch(function () { etat.textContent = 'Le serveur ne répond pas.'; });
  }
  window.mondevN8n = { carte: carte };
})();
