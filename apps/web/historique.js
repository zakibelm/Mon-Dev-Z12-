// Historique d'un projet : plan de départ, remarques du client, parcours, constat du propriétaire.
(function () {
  'use strict';
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  var CAT = { bug: 'Bugs', design: 'Design', contenu: 'Contenu', autre: 'Autres' };
  function bloc(titre) { var s = el('div', 'historique-bloc'); s.appendChild(el('div', 't', titre)); return s; }

  function afficher(zone, pid) {
    if (zone.__historique) { zone.__historique.remove(); zone.__historique = null; return; }
    var sec = el('section', 'historique'); sec.setAttribute('aria-label', 'Historique du projet'); zone.appendChild(sec); zone.__historique = sec;
    sec.appendChild(el('p', 'note', 'Chargement de l’historique…'));
    fetch('/api/historique/' + pid, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (h) {
      sec.textContent = '';
      if (!h) { sec.appendChild(el('p', 'note', 'L’historique n’a pas pu être lu.')); return; }
      var b1 = bloc('Plan de départ'); sec.appendChild(b1);
      b1.appendChild(el('p', 'd', h.plan && h.plan.demande ? h.plan.demande : 'Plan de départ introuvable.'));
      if (h.plan && h.plan.precisions) { b1.appendChild(el('p', 'note', 'Précisions : ' + h.plan.precisions.replace(/\n+/g, ' · '))); }

      var b2 = bloc('Remarques du client (' + h.remarques.length + ')'); sec.appendChild(b2);
      var cats = Object.keys(h.par_categorie || {});
      if (cats.length) { b2.appendChild(el('p', 'note', cats.map(function (k) { return (CAT[k] || k) + ' : ' + h.par_categorie[k]; }).join(' · '))); }
      if (!h.remarques.length) { b2.appendChild(el('p', 'note', 'Aucune remarque.')); }
      var ul = el('ul'); h.remarques.forEach(function (x) {
        var v = x.version ? ' · version ' + String(x.version).replace(/^git:/, '').slice(0, 7) : '';
        ul.appendChild(el('li', '', '[' + (CAT[x.categorie] || 'Autres') + '] ' + String(x.le || '').slice(0, 10) + v + (x.nom ? ' · ' + x.nom : '') + ' : ' + x.texte + (x.importee ? ' (ajoutée au projet)' : '')));
      }); b2.appendChild(ul);

      var b3 = bloc('Parcours'); sec.appendChild(b3);
      var ul3 = el('ul'); (h.parcours || []).forEach(function (t) { ul3.appendChild(el('li', '', t)); }); b3.appendChild(ul3);

      var b4 = bloc('Notre constat'); sec.appendChild(b4);
      b4.appendChild(el('p', 'note', 'Ce qui a bien marché, ce qui a coincé, l’erreur à ne plus refaire.'));
      var ta = document.createElement('textarea'); ta.rows = 5; ta.maxLength = 8000; ta.setAttribute('aria-label', 'Notre constat sur le projet');
      ta.value = h.constat && h.constat.texte ? h.constat.texte : ''; b4.appendChild(ta);
      var msg = el('div', 'note'); msg.setAttribute('role', 'status');
      if (h.constat && h.constat.le) { msg.textContent = 'Enregistré le ' + String(h.constat.le).slice(0, 10) + '.'; }
      var bt = el('button', 'btn', 'Enregistrer le constat'); bt.type = 'button';
      bt.addEventListener('click', function () {
        bt.disabled = true;
        fetch('/api/historique/' + pid, { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ constat: ta.value }) })
          .then(function (r) { bt.disabled = false; msg.textContent = r.ok ? 'Constat enregistré.' : 'Enregistrement impossible.'; })
          .catch(function () { bt.disabled = false; msg.textContent = 'Le serveur ne répond pas.'; });
      });
      b4.appendChild(bt); b4.appendChild(msg);
    }).catch(function () { sec.textContent = 'Le serveur ne répond pas.'; });
  }
  window.mondevHistorique = { afficher: afficher };
})();
