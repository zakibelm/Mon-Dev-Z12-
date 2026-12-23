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

  // État du domaine du client, écrit par mondev-domaines sur le serveur.
  // Consigne DNS : « @ » et « www » pour un domaine (salon.ca) ; le nom du sous-domaine pour test.z12.agency (« test »).
  function dnsAide(ip, domaine) {
    var vers = ip ? ' vers ' + ip : ' vers l’adresse du serveur Mon Dev';
    var parties = String(domaine || '').split('.');
    var sous = parties.length > 2 && !/^(?:co|com|org|net|gouv|gc|qc)$/.test(parties[parties.length - 2]) ? parties.slice(0, -2).join('.') : '';
    if (sous && sous !== 'www') { return 'Chez le registraire de ' + parties.slice(-2).join('.') + ', crée un enregistrement A nommé « ' + sous + ' »' + vers + '.'; }
    return 'Chez le registraire du domaine, crée un enregistrement A pour « @ » (et un pour « www »)' + vers + ' (pour un sous-domaine, le nom est la partie avant le domaine, ex. « test » pour test.z12.agency).';
  }
  function etatDomaine(p) {
    var e = p.domaine_etat || {};
    if (e.etat === 'en_ligne') { return 'En ligne ✓'; }
    if (e.etat === 'dns_attente') { return 'En attente du DNS. ' + dnsAide(p.ip, p.destination && p.destination.domaine) + ' Puis clique « Vérifier le domaine » (le changement peut prendre de quelques minutes à quelques heures).'; }
    if (e.etat === 'certificat_echec' || e.etat === 'erreur') { return (e.message || 'Échec.') + ' Corrige, puis clique « Vérifier le domaine ».'; }
    return 'Vérification en cours (DNS, certificat, mise en ligne).';
  }

  // Fenêtre « Déployer ». Étapes, dans l'ordre : version validée (si besoin), dépôt GitHub privé (si besoin), puis le choix.
  var DOMAINE_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
  function nettoyerDomaine(v) { return String(v || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, ''); }
  function fenetreDeployer(p, fini) {
    var dlg = el('dialog', 'md-deployer'); dlg.setAttribute('aria-labelledby', 'md-dep-titre');
    var f = el('form'); f.method = 'dialog'; dlg.appendChild(f);
    var h = el('h2', '', 'Déployer « ' + p.titre + ' »'); h.id = 'md-dep-titre'; f.appendChild(h);
    var etapes = [];
    if (!p.valide) { etapes.push('cette version devient la version validée, et le prototype de démonstration est effacé'); }
    if (!p.github) { etapes.push('elle est envoyée dans un dépôt GitHub privé (sauf « Plus tard »)'); }
    if (etapes.length) { f.appendChild(el('p', 'md-dep-note', 'Avant la mise en ligne : ' + etapes.join(' ; ') + '.')); }
    // Constat du 23 déc. (salon) : deux surprises après la livraison, dites maintenant avant le clic.
    if (p.statut !== 'retire') { f.appendChild(el('p', 'md-dep-note', 'Le lien du prototype sera retiré à la livraison (« Remettre en ligne un mois » le rouvre).')); }
    if (p.mode === 'fullstack') { f.appendChild(el('p', 'md-dep-note', 'Le site en ligne utilise la vraie base de production : les réservations et comptes créés dessus sont réels.')); }
    var actuel = (p.destination && p.destination.type) || 'domaine';
    if (actuel === 'attente') { actuel = 'domaine'; }
    var champ;
    function choix(val, titre, aide) {
      var l = el('label', 'md-dep-choix'); var r = el('input'); r.type = 'radio'; r.name = 'dest'; r.value = val; r.checked = val === actuel;
      l.appendChild(r); var c = el('span'); c.appendChild(el('strong', '', titre)); c.appendChild(el('span', 'md-dep-aide', aide)); l.appendChild(c);
      if (val === 'domaine') {
        champ = el('input', 'md-dep-domaine'); champ.type = 'text'; champ.placeholder = 'salon-exemple.ca'; champ.autocomplete = 'off'; champ.spellcheck = false;
        champ.setAttribute('aria-label', 'Nom de domaine'); champ.value = (p.destination && p.destination.domaine) || '';
        champ.addEventListener('focus', function () { if (!r.checked) { r.checked = true; maj(); } });
        c.appendChild(champ);
      }
      f.appendChild(l); r.addEventListener('change', maj); return r;
    }
    var vitrine = p.mode === 'front';
    if (vitrine && actuel === 'domaine') { actuel = 'vercel'; }
    var rDom = choix('domaine', 'Domaine perso', vitrine ? 'Pas encore branché pour un site vitrine : choisis Vercel pour l’instant.'
      : 'Le site du client sur son propre nom de domaine, hébergé sur le serveur Mon Dev. ' + dnsAide(p.ip) + ' Le site passe en ligne dès que le domaine pointe vers le serveur.');
    if (vitrine) { rDom.disabled = true; }
    choix('vercel', 'Vercel', 'Mise en ligne tout de suite, à une adresse publique Vercel.');
    choix('attente', 'Plus tard', 'Rien n’est mis en ligne. Tu choisis quand le client est prêt.');
    var info = el('p', 'md-dep-info'); info.setAttribute('role', 'status'); f.appendChild(info);
    var bas = el('div', 'md-dep-bas');
    var annuler = el('button', 'at-btn2', 'Annuler'); annuler.type = 'button';
    var go = el('button', 'btn', 'Déployer'); go.type = 'submit';
    bas.appendChild(annuler); bas.appendChild(go); f.appendChild(bas);
    function valeur() { var r = f.querySelector('input[name="dest"]:checked'); return r ? r.value : 'domaine'; }
    function maj() { var v = valeur(); champ.disabled = v !== 'domaine' || vitrine; go.textContent = v === 'attente' ? 'Enregistrer' : 'Déployer'; info.textContent = ''; }
    maj();
    var fait = false;
    function fermer() { if (dlg.open) { dlg.close(); } dlg.remove(); }
    annuler.addEventListener('click', fermer);
    dlg.addEventListener('cancel', function (e) { if (go.disabled) { e.preventDefault(); } });
    function etape(m, u, corps) { return req(m, u, corps).then(function (r) { if (r.ok) { fait = true; } if (!r.ok) { var e = new Error((r.j && r.j.message) || 'Échec.'); e.detail = r.j && (r.j.detail || (r.j.fichier ? 'fichier : ' + r.j.fichier : '')); throw e; } return r.j; }); }
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var v = valeur(), dom = nettoyerDomaine(champ.value);
      if (v === 'domaine' && !DOMAINE_RE.test(dom)) { info.textContent = 'Nom de domaine invalide (exemple : salon-exemple.ca).'; champ.focus(); return; }
      go.disabled = true; annuler.disabled = true; fait = false;
      var suite = Promise.resolve();
      if (v === 'vercel') {
        suite = suite.then(function () { return req('GET', '/api/publication/connexions'); }).then(function (r) {
          if (!r.ok || !r.j || !r.j.vercel || !r.j.vercel.connecte) { throw new Error('Vercel n’est pas connecté (Paramètres > Connexions) : rien n’est parti.'); }
          if (!p.github && (!r.j.github || !r.j.github.connecte)) { throw new Error('GitHub n’est pas connecté (Paramètres > Connexions) : rien n’est parti.'); }
        });
      }
      if (v === 'attente') {
        if (!p.valide) { suite = suite.then(function () { info.textContent = 'Validation…'; return etape('POST', '/api/prototypes/' + p.id + '/valider'); }); }
        suite = suite.then(function () { return etape('POST', '/api/publication/' + p.id + '/attente', { attente: true }); });
      } else {
        if (!p.github) { suite = suite.then(function () { info.textContent = p.valide ? 'Envoi sur GitHub…' : 'Validation, puis envoi sur GitHub…'; return etape('POST', '/api/prototypes/' + p.id + '/livrer'); }); }
        suite = suite.then(function () { info.textContent = v === 'vercel' ? 'Déploiement sur Vercel…' : 'Enregistrement du domaine…'; return etape('POST', '/api/publication/' + p.id + '/destination', v === 'domaine' ? { type: 'domaine', domaine: dom } : { type: 'vercel' }); });
        // Un seul lien par étape : le prototype remis en ligne est retiré aussi à un redéploiement, comme annoncé
        // dans cette fenêtre (23 déc. 2026 : lien encore en ligne après « Changer la mise en ligne »).
        if (p.github && p.statut !== 'retire') { // sans GitHub, « livrer » le retire déjà
          suite = suite.then(function (j) { return req('POST', '/api/prototypes/' + p.id + '/retirer').then(function () { return j; }, function () { return j; }); });
        }
      }
      suite.then(function (j) {
        fermer();
        fini(v === 'attente' ? 'Mise en ligne : plus tard. Rien n’est parti.'
          : v === 'vercel' ? 'Déploiement Vercel lancé' + (j && j.vercel && j.vercel.url ? ' : ' + j.vercel.url : '') + '.'
          : 'Domaine ' + dom + ' enregistré. Vérification en cours : DNS, certificat, puis mise en ligne. ' + dnsAide(p.ip, dom), true);
      }, function (e) {
        go.disabled = false; annuler.disabled = false;
        var texte = e.message + (e.detail ? ' (' + e.detail + ')' : '');
        // Une étape a déjà réussi (ex. GitHub) : on ferme et on recharge, la carte montre l'état réel ; « Déployer » reprend la suite.
        if (fait) { fermer(); fini(texte + ' Les étapes déjà faites restent faites : clique « Déployer » pour continuer.', true); } else { info.textContent = texte; }
      });
    });
    document.body.appendChild(dlg);
    if (dlg.showModal) { dlg.showModal(); } else { dlg.setAttribute('open', ''); }
    var coche = f.querySelector('input[name="dest"]:checked'); if (coche) { (coche.value === 'domaine' ? champ : coche).focus(); }
  }

  function page(c) {
    c.appendChild(el('p', 'sub', 'Chaque prototype (site web ou full stack) a son lien secret, valable un mois après sa première ouverture. Envoie-le au client : il teste et laisse ses remarques directement sur le prototype.'));
    var zone = el('div'); c.appendChild(zone);
    var annonce = {}; // message à garder sur une carte après rechargement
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
      if (annonce[p.id]) { msg.textContent = annonce[p.id]; delete annonce[p.id]; }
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
      // État de la mise en ligne d'un projet validé.
      if (p.valide) {
        var x = p.destination, t = x && x.type;
        k.appendChild(el('div', 'at-empty', (p.github ? 'Livré sur GitHub : ' + p.github.depot + '. ' : 'Version validée, pas encore envoyée sur GitHub. ')
          + (!t ? '' : t === 'attente' ? 'Mise en ligne : plus tard (depuis le ' + date(x.le) + ').'
            : t === 'vercel' ? 'En ligne sur Vercel' + (p.vercel ? ' : ' + p.vercel : '') + '.'
            : 'Domaine perso : ' + x.domaine + '. ' + etatDomaine(p))));
        if (t === 'domaine' && p.domaine_etat && p.domaine_etat.etat === 'en_ligne') { var o = el('a', 'at-btn2', 'Ouvrir le site'); o.href = 'https://' + x.domaine + '/'; o.target = '_blank'; o.rel = 'noopener noreferrer'; acts.appendChild(o); }
        if (t === 'domaine' && (!p.domaine_etat || p.domaine_etat.etat !== 'en_ligne')) {
          bouton('Vérifier le domaine', null, function (b) {
            b.disabled = true; msg.textContent = 'Vérification demandée : DNS, certificat, puis mise en ligne (jusqu’à 2 minutes).';
            req('POST', '/api/publication/' + p.id + '/verifier-domaine').then(function (r) {
              if (!r.ok) { b.disabled = false; msg.textContent = (r.j && r.j.message) || 'Échec.'; return; }
              setTimeout(charger, 20000);
            }).catch(function () { b.disabled = false; msg.textContent = 'Le serveur ne répond pas. Réessaie.'; });
          });
        }
        if (p.github) { var d = el('a', 'at-btn2', 'Ouvrir le dépôt'); d.href = p.github.url; d.target = '_blank'; d.rel = 'noopener noreferrer'; acts.appendChild(d); }
      }
      // « Déployer » : une fenêtre avec le choix (domaine perso, Vercel ou plus tard). Rien ne part avant le clic final.
      if ((p.mode === 'fullstack' || p.mode === 'front') && (p.valide || p.statut !== 'retire')) {
        bouton(p.valide && p.destination && p.destination.type !== 'attente' ? 'Changer la mise en ligne' : 'Déployer', 'btn', function (b) {
          fenetreDeployer(p, function (texte, recharger) { if (recharger) { annonce[p.id] = texte; charger(); } else { msg.textContent = texte; } });
        });
      }
      if (p.statut !== 'retire' && !p.valide && (p.mode === 'fullstack' || p.mode === 'front')) {
        bouton('Valider sans livrer', null, function (b) {
          var texte = p.mode === 'front'
            ? 'Cette version de « ' + p.titre + ' » devient la version validée. Le prototype de démonstration sera ensuite effacé. La mise en ligne se fait ensuite avec « Déployer », quand tu le demandes. Continuer ?'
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
        // Projet validé : retirer le lien du prototype ne touche ni la production ni le site en ligne (23 déc. 2026 :
        // « Refuser et supprimer » faisait peur pour un simple retrait du lien remis en ligne).
        bouton(p.valide ? 'Retirer le lien du prototype' : 'Refuser et supprimer', 'at-btn2 at-discret', function (b) {
          var texte = p.valide
            ? 'Le lien du prototype de « ' + p.titre + ' » ne fonctionnera plus, et son clone de démonstration est effacé. La production et le site en ligne ne sont pas touchés. « Remettre en ligne un mois » le rouvre. Retirer ?'
            : 'Le lien de « ' + p.titre + ' » ne fonctionnera plus pour le client, et son back-end est arrêté. Son clone (interface, back-end et données) est effacé. Le projet reste dans l’Atelier, et tu pourras remettre le prototype en ligne. Supprimer ?';
          if (!confirm(texte)) { return; }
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
