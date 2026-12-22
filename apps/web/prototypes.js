// Page « Prototypes » : prototypes vivants envoyés aux clients (lien d'un mois), avec leurs remarques.
(function () {
  'use strict';
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function req(m, u, corps) {
    return fetch(u, { method: m, credentials: 'same-origin', cache: 'no-store', headers: m === 'POST' ? { 'Content-Type': 'application/json' } : undefined, body: m === 'POST' ? JSON.stringify(corps || {}) : undefined })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; }, function () { return { ok: r.ok, status: r.status, j: null }; }); });
  }
  function date(iso) { var d = new Date(iso); return isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-CA', { day: 'numeric', month: 'long' }); }
  var ETAT = { ouvert: 'En ligne', expire: 'Expiré', retire: 'Retiré', jamais_ouvert: 'Pas encore ouvert (le mois commence à la première ouverture)' };

  function page(c) {
    c.appendChild(el('p', 'sub', 'Chaque prototype (site web ou full stack) a son lien secret, valable un mois après sa première ouverture. Envoie-le au client : il teste et laisse ses remarques directement sur le prototype.'));
    var zone = el('div'); c.appendChild(zone);
    function charger() {
      zone.textContent = 'Chargement…';
      req('GET', '/api/prototypes').then(function (r) {
        zone.textContent = '';
        if (!r.ok || !r.j) { zone.appendChild(el('p', 'note', 'Le serveur ne répond pas.')); return; }
        if (!r.j.disponible) { zone.appendChild(el('p', 'note', 'Le service de prototypes ne répond pas : les états affichés peuvent être incomplets.')); }
        if (!r.j.prototypes.length) { zone.appendChild(el('p', 'note', 'Aucun prototype pour le moment. Un projet Full stack construit apparaît ici.')); return; }
        r.j.prototypes.forEach(function (p) { zone.appendChild(carte(p)); });
      }).catch(function () { zone.textContent = 'Le serveur ne répond pas.'; });
    }
    function carte(p) {
      var k = el('div', 'card'); k.setAttribute('data-prototype', p.id);
      k.appendChild(el('div', 't', (p.dossier ? '📁 ' + p.dossier + ' · ' : '') + p.titre));
      var etat = ETAT[p.statut] || p.statut;
      if (p.statut === 'ouvert' && p.expire) { etat += ' · expire le ' + date(p.expire); }
      k.appendChild(el('div', 'd', etat + ' · espace ' + (p.espace === 'autonome' ? 'Autonome' : 'Supervisé')));
      if (p.remarques) { k.appendChild(el('div', 'd', p.remarques + ' remarque' + (p.remarques > 1 ? 's' : '') + ' du client' + (p.nouvelles ? ' dont ' + p.nouvelles + ' nouvelle' + (p.nouvelles > 1 ? 's' : '') : ''))); }
      var msg = el('div', 'd'); msg.setAttribute('role', 'status');
      var acts = el('div', 'at-actions');
      function bouton(txt, cls, f) { var b = el('button', cls || 'at-btn2', txt); b.type = 'button'; b.addEventListener('click', function () { f(b); }); acts.appendChild(b); return b; }
      if (p.statut !== 'retire' && p.statut !== 'expire') {
        bouton('Copier le lien', 'btn', function () {
          (navigator.clipboard ? navigator.clipboard.writeText(p.lien) : Promise.reject()).then(function () { msg.textContent = 'Lien copié.'; }, function () { msg.textContent = p.lien; });
        });
        var a = el('a', 'at-btn2', 'Ouvrir'); a.href = p.lien; a.target = '_blank'; a.rel = 'noopener noreferrer'; acts.appendChild(a);
      }
      bouton(p.statut === 'ouvert' || p.statut === 'jamais_ouvert' ? 'Prolonger d’un mois' : 'Remettre en ligne un mois', null, function (b) {
        b.disabled = true; req('POST', '/api/prototypes/' + p.id + '/prolonger').then(function (r) { b.disabled = false; if (r.ok) { charger(); } else { msg.textContent = (r.j && r.j.message) || 'Échec.'; } });
      });
      bouton('Reprendre le projet', null, function () {
        try { localStorage.setItem('mondev.espace', p.espace); sessionStorage.setItem('mondev.ouvrir', p.id); } catch (e) { }
        location.hash = '#/atelier'; location.reload();
      });
      bouton('Historique du projet', null, function () { if (window.mondevHistorique) { window.mondevHistorique.afficher(k, p.id); } });
      if (p.remarques) {
        bouton('Voir les remarques', null, function (b) {
          b.disabled = true;
          req('GET', '/api/prototypes/' + p.id + '/remarques').then(function (r) {
            b.disabled = false; if (!r.ok || !Array.isArray(r.j)) { msg.textContent = 'Remarques illisibles pour le moment.'; return; }
            var ul = el('ul'); r.j.forEach(function (x) { ul.appendChild(el('li', '', date(x.le) + (x.nom ? ' · ' + x.nom : '') + ' : ' + x.texte + (x.importee ? ' (déjà ajoutée au projet)' : ''))); });
            k.appendChild(ul);
          });
        });
      }
      if (p.nouvelles) {
        bouton('Ajouter les remarques au projet', 'btn', function (b) {
          if (!confirm('Les ' + p.nouvelles + ' nouvelles remarques du client vont être ajoutées au projet. Ensuite, tu lances la correction depuis l’Atelier. Continuer ?')) { return; }
          b.disabled = true;
          req('POST', '/api/prototypes/' + p.id + '/ajouter-remarques').then(function (r) {
            b.disabled = false; msg.textContent = r.status === 202 ? 'Ajoutées au projet. Ouvre-le avec « Reprendre le projet » pour lancer la correction.' : ((r.j && r.j.message) || 'Échec.');
            if (r.status === 202) { setTimeout(charger, 2500); }
          });
        });
      }
      // Après GitHub : où mettre le site en ligne ? Le choix reste modifiable, et « stand-by » n'envoie rien.
      function suite() {
        var x = p.destination, t = x && x.type;
        k.appendChild(el('div', 'at-empty at-fort', !t ? 'Où veux-tu le mettre en ligne ?'
          : t === 'attente' ? 'En stand-by : rien n’est en ligne. Tu peux choisir quand tu veux.'
          : t === 'vercel' ? 'Déploiement Vercel lancé' + (p.vercel ? ' : ' + p.vercel : '') + '.'
          : 'Domaine choisi : ' + x.domaine + '. Pas encore en ligne : l’hébergement sur le VPS reste à brancher.'));
        function choisir(corps, attente) {
          return function (b) {
            if (corps.type === 'domaine') { var n = window.prompt('Nom de domaine du client (exemple : salon-exemple.ca)', (x && x.domaine) || ''); if (!n) { return; } corps.domaine = n; }
            if (corps.type === 'vercel' && !confirm('« ' + p.titre + ' » va être mis en ligne sur Vercel, à une adresse publique. Continuer ?')) { return; }
            b.disabled = true; msg.textContent = attente;
            req('POST', '/api/publication/' + p.id + '/destination', corps).then(function (r) {
              b.disabled = false;
              if (!r.ok) { msg.textContent = ((r.j && r.j.message) || 'Échec.') + (r.j && r.j.detail ? ' (' + r.j.detail + ')' : ''); return; }
              charger();
            }).catch(function () { b.disabled = false; msg.textContent = 'Le serveur ne répond pas. Réessaie.'; });
          };
        }
        bouton(t === 'domaine' ? 'Changer le domaine' : 'Domaine du client', t ? null : 'btn', choisir({ type: 'domaine' }, 'Enregistrement…'));
        if (t !== 'vercel') { bouton('Vercel', null, choisir({ type: 'vercel' }, 'Déploiement sur Vercel…')); }
        if (!t) { bouton('Stand-by', null, choisir({ type: 'attente' }, 'Enregistrement…')); }
      }
      if (p.valide) {
        k.appendChild(el('div', 'at-empty', p.github ? 'Livré sur GitHub : ' + p.github.depot + '.' : 'Version validée, pas encore envoyée sur GitHub.'));
        if (p.github) { var d = el('a', 'at-btn2', 'Ouvrir le dépôt'); d.href = p.github.url; d.target = '_blank'; d.rel = 'noopener noreferrer'; acts.appendChild(d); suite(); }
      }
      // Un clic : version figée, dépôt GitHub privé créé et rempli. La mise en ligne reste une demande à part.
      if ((p.mode === 'fullstack' || p.mode === 'front') && (p.valide ? !p.github : p.statut !== 'retire')) {
        bouton(p.valide ? 'Livrer sur GitHub' : 'Valider et livrer', 'btn', function (b) {
          var texte = (p.valide ? 'La version validée de « ' + p.titre + ' » va être envoyée' : 'Cette version de « ' + p.titre + ' » devient la version validée, puis elle est envoyée')
            + ' dans un dépôt GitHub privé. Le prototype de démonstration sera ensuite effacé. Ensuite, tu choisis la mise en ligne : domaine du client, Vercel ou stand-by. Continuer ?';
          if (!confirm(texte)) { return; }
          b.disabled = true; msg.textContent = 'Validation, puis envoi sur GitHub…';
          req('POST', '/api/prototypes/' + p.id + '/livrer').then(function (r) {
            b.disabled = false;
            if (!r.ok) { msg.textContent = ((r.j && r.j.message) || 'Livraison impossible.') + (r.j && r.j.detail ? ' (' + r.j.detail + ')' : '') + (r.j && r.j.fichier ? ' Fichier : ' + r.j.fichier + '.' : ''); return; }
            charger();
          }).catch(function () { b.disabled = false; msg.textContent = 'Le serveur ne répond pas. Réessaie.'; });
        });
      }
      if (p.statut !== 'retire' && !p.valide && (p.mode === 'fullstack' || p.mode === 'front')) {
        bouton('Valider sans livrer', null, function (b) {
          var texte = p.mode === 'front'
            ? 'Cette version de « ' + p.titre + ' » devient la version validée. Le prototype de démonstration sera ensuite effacé. La mise en ligne se fait ensuite sur GitHub puis Vercel, quand tu le demandes. Continuer ?'
            : 'La version de production de « ' + p.titre + ' » va être créée à partir de cette version, avec une base propre, puis vérifiée. Le prototype de démonstration sera ensuite effacé. Continuer ?';
          if (!confirm(texte)) { return; }
          b.disabled = true; msg.textContent = 'Création et vérification de la production…';
          req('POST', '/api/prototypes/' + p.id + '/valider').then(function (r) {
            b.disabled = false;
            if (!r.ok) { msg.textContent = (r.j && r.j.message) || 'Validation impossible.'; return; }
            try { localStorage.setItem('mondev.espace', p.espace); sessionStorage.setItem('mondev.ouvrir', p.id); } catch (e) { }
            location.hash = '#/atelier'; location.reload();
          });
        });
      }
      if (p.statut !== 'retire') {
        bouton('Refuser et supprimer', 'at-btn2 at-discret', function (b) {
          if (!confirm('Le lien de « ' + p.titre + ' » ne fonctionnera plus pour le client, et son back-end est arrêté. Son clone (interface, back-end et données) est effacé. Le projet reste dans l’Atelier, et tu pourras remettre le prototype en ligne. Supprimer ?')) { return; }
          b.disabled = true; req('POST', '/api/prototypes/' + p.id + '/retirer').then(function (r) { b.disabled = false; if (r.ok) { charger(); } else { msg.textContent = (r.j && r.j.message) || 'Échec.'; } });
        });
      }
      k.appendChild(acts); k.appendChild(msg);
      return k;
    }
    charger();
  }
  window.mondevPrototypes = { page: page };
})();
