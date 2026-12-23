// publication.js : mise en production d'un projet Full stack (Mon Dev Z12).
// Carte du projet : « Valider le prototype » -> back-end de production durable (SQLite sur le VPS)
// -> « Envoyer sur GitHub » (dépôt privé, interface sans mention de démo, reliée à l'API du VPS)
// -> « Déployer sur Vercel ». Paramètres > Connexions : jetons GitHub et Vercel (jamais réaffichés).
(function () {
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function jget(u) { return fetch(u, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; }, function () { return { ok: r.ok, status: r.status, j: null }; }); }); }
  function jsend(m, u, body) {
    var o = { method: m, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' } };
    if (body !== undefined) o.body = JSON.stringify(body);
    return fetch(u, o).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; }, function () { return { ok: r.ok, status: r.status, j: null }; }); });
  }
  var ACTION_LENTE_MS = window.MONDEV_ACTION_LENTE_MS || 30000;
  function date(iso) { var d = new Date(iso); return isNaN(d.getTime()) ? '' : d.toLocaleString('fr-CA', { dateStyle: 'medium', timeStyle: 'short' }); }
  function lien(href, txt) { var a = el('a', 'at-btn2', txt); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
  function erreur(r) {
    if (r.j && r.j.message) { return r.j.message + (r.j.detail ? ' (' + r.j.detail + ')' : '') + (r.j.fichier ? ' Fichier : ' + r.j.fichier + '.' : ''); }
    return 'Échec (' + r.status + '). Réessaie dans un instant.';
  }

  // ------------------------------------------------------------- carte du projet
  function carte(box, pr) {
    var sec = el('section', 'at-production'); sec.setAttribute('aria-label', 'Mise en production');
    sec.appendChild(el('h4', 't at-production-titre', 'Mise en production'));
    var corps = el('div'); sec.appendChild(corps);
    var statut = el('div', 'at-empty'); statut.setAttribute('role', 'status'); sec.appendChild(statut);
    box.appendChild(sec);
    var base = '/api/publication/' + encodeURIComponent(pr.id);

    function occupe(on) { Array.prototype.forEach.call(sec.querySelectorAll('button,input'), function (b) { b.disabled = on; }); }
    // État relu sur le serveur (GET : il calcule aussi « nouvelle version »), après chaque action ou si elle tarde.
    function relire() { return jget(base).then(function (r) { if (r.ok && r.j) { dessiner(r.j); } }).catch(function () { }); }
    function action(libelle, m, u, body, apres) {
      occupe(true); statut.textContent = libelle;
      var fini = false;
      // Réponse lente (connexion encombrée, 23 déc. 2026) : la carte ne reste pas figée sur l'ancien état.
      var lent = setTimeout(function () {
        if (fini) { return; }
        statut.textContent = 'Le serveur tarde à répondre. État de la carte rechargé ; l’action peut encore aboutir.';
        relire().then(function () { if (!fini) { occupe(true); statut.textContent = 'Le serveur tarde à répondre. État de la carte rechargé ; l’action peut encore aboutir.'; } });
      }, ACTION_LENTE_MS);
      jsend(m, u, body).then(function (r) {
        fini = true; clearTimeout(lent); occupe(false);
        if (!r.ok) { statut.textContent = erreur(r); statut.setAttribute('role', 'alert'); return; }
        statut.removeAttribute('role'); statut.setAttribute('role', 'status');
        dessiner(r.j);
        statut.textContent = apres ? apres(r.j) : '';
        relire();
      }).catch(function () { fini = true; clearTimeout(lent); occupe(false); statut.textContent = 'Le serveur ne répond pas. Réessaie.'; relire(); });
    }

    function dessiner(v) {
      corps.textContent = '';
      if (!v.valide) {
        corps.appendChild(el('div', 'at-empty', pr.modeEff === 'front'
          ? 'Le prototype sert aux essais (prototype.z12labs.cloud). Quand il te convient, valide-le : cette version devient la version validée, prête à partir sur GitHub puis sur Vercel, à ta demande. Validable quand tous les tests réussissent et qu’il ne reste aucune remarque grave.'
          : 'Le prototype sert aux essais (prototype.z12labs.cloud). Quand il te convient, valide-le : le projet obtient un back-end de production durable, en SQLite sur le VPS, qui n’est jamais effacé par le prototype. Ensuite il peut partir sur GitHub puis sur Vercel. Validable quand tous les tests réussissent et qu’il ne reste aucune remarque grave.'));
        // Remarques graves de la relecture : Zaki peut accepter chacune comme compromis (D14). Sans cela, la validation est refusée.
        (Array.isArray(v.graves) ? v.graves : []).forEach(function (r) {
          var ligne = el('div', 'at-empty', '⚠️ Remarque grave ' + r.id + ' : ' + r.constat + (r.acceptee ? ' (acceptée comme compromis)' : ''));
          corps.appendChild(ligne);
          if (!r.acceptee) {
            var bc = el('button', 'at-btn2', 'Accepter ' + r.id + ' comme compromis'); bc.type = 'button';
            bc.addEventListener('click', function () {
              if (!confirm('Accepter la remarque grave ' + r.id + ' comme compromis ? Elle restera notée dans l’historique du projet, et la validation deviendra possible si le reste est conforme.')) { return; }
              action('Enregistrement…', 'POST', base + '/compromis', { id: r.id }, function () { return 'Remarque ' + r.id + ' acceptée comme compromis.'; });
            });
            var ac = el('div', 'at-actions'); ac.appendChild(bc); corps.appendChild(ac);
          }
        });
        var bv = el('button', 'at-btn2 at-primaire', 'Valider le prototype'); bv.type = 'button';
        bv.addEventListener('click', function () { action('Validation…', 'POST', base + '/valider', {}, function (v) { return v && v.type === 'front' ? 'Prototype validé. Mise en ligne à ta demande : bouton « Déployer » de la page Prototypes.' : 'Prototype validé. Le back-end de production est prêt.'; }); });
        var acts = el('div', 'at-actions'); acts.appendChild(bv); corps.appendChild(acts);
        return;
      }
      corps.appendChild(el('div', 'at-empty at-fort', 'Prototype validé le ' + date(v.valide_le) + '.'));
      // Nouvelle version construite depuis la validation : elle remplace l'ancienne d'un coup, sans retrait.
      // La production continue de servir l'ancienne jusqu'au clic, puis bascule ; ses données sont gardées.
      if (v.nouvelle_version) {
        var nv = el('div', 'at-empty', 'Une nouvelle version a été construite depuis cette validation. La production sert encore l’ancienne.');
        var gravesNv = (v.graves || []).filter(function (r) { return !r.acceptee; });
        gravesNv.forEach(function (r) {
          var bcn = el('button', 'at-btn2', 'Accepter ' + r.id + ' comme compromis'); bcn.type = 'button';
          bcn.addEventListener('click', function () {
            if (!confirm('Accepter la remarque grave ' + r.id + ' comme compromis ? Elle restera notée dans l’historique du projet.')) { return; }
            action('Enregistrement…', 'POST', base + '/compromis', { id: r.id }, function () { return 'Remarque ' + r.id + ' acceptée comme compromis.'; });
          });
          nv.appendChild(el('div', 'at-empty', '[' + r.gravite + '] ' + r.id + ' : ' + (r.constat || '')));
          nv.appendChild(bcn);
        });
        var bnv = el('button', 'at-btn2 at-primaire', 'Valider la nouvelle version'); bnv.type = 'button';
        bnv.addEventListener('click', function () {
          if (!window.confirm('La production passera à la nouvelle version sans coupure ; ses données sont gardées. Continuer ?')) { return; }
          action('Validation…', 'POST', base + '/valider', {}, function () { return 'Nouvelle version validée : la production l’utilise maintenant.'; });
        });
        nv.appendChild(bnv); corps.appendChild(nv);
      }
      // Mise en ligne en attente (le client n'a pas encore donné son accord pour GitHub et Vercel).
      var att = el('div', 'at-empty', v.attente ? 'Mise en ligne en attente depuis le ' + date(v.attente.le) + '.' : 'Mise en ligne quand tu le décides : bouton « Déployer » de la page Prototypes (domaine du client, Vercel ou plus tard).');
      var ba = el('button', 'at-btn2', v.attente ? 'Retirer « en attente »' : 'En attente'); ba.type = 'button';
      ba.addEventListener('click', function () { action('Enregistrement…', 'POST', base + '/attente', { attente: !v.attente }, function () { return v.attente ? 'Mise en ligne reprise.' : 'Mise en ligne en attente.'; }); });
      att.appendChild(ba); corps.appendChild(att);
      if (v.installation) {
        var li = el('div', 'at-empty', 'Code d’installation (création du premier compte en production) : '); var cs = el('code', '', '••••••••'); li.appendChild(cs);
        var bi = el('button', 'at-btn2', 'Afficher'); bi.type = 'button'; bi.addEventListener('click', function () { cs.textContent = cs.textContent === v.installation ? '••••••••' : v.installation; });
        li.appendChild(bi); corps.appendChild(li);
      }
      if (Array.isArray(v.reserves) && v.reserves.length) { corps.appendChild(el('div', 'at-empty', 'Réserves acceptées à la validation : ' + v.reserves.map(function (r) { return r.id + ' (' + r.gravite + ')'; }).join(', ') + '.')); }
      if (v.production) {
        var pv = v.production;
        corps.appendChild(el('div', 'at-empty at-fort', pv.ok && pv.type === 'front' ? 'Version validée ✓ : site front-end, sans back-end. Sa mise en ligne se fait sur Vercel, après GitHub, quand tu le demandes.' : pv.ok ? 'Production prête ✓ : elle répond (HTTP ' + pv.statut + ', vérifié le ' + date(pv.le) + ').' : 'Production pas prête : ' + (pv.raison || 'vérification en échec') + ' (vérifié le ' + date(pv.le) + ').'));
        var rv = el('button', 'at-btn2', 'Revérifier la production'); rv.type = 'button';
        rv.addEventListener('click', function () { action('Vérification…', 'POST', base + '/verifier', {}); });
        var ra = el('div', 'at-actions'); ra.appendChild(rv); corps.appendChild(ra);
      }
      // Un seul lien par étape : l'adresse technique de la production (api) n'est plus affichée ; le lien public est le domaine du client.
      var lienDomaine = null;
      if (v.destination && v.destination.type === 'domaine') {
        var de = v.domaine_etat || {};
        corps.appendChild(el('div', 'at-empty', 'Domaine perso : ' + v.destination.domaine + ' · ' + (de.etat === 'en_ligne' ? 'en ligne ✓' : de.message || 'vérification en cours')));
        lienDomaine = de.etat === 'en_ligne' ? 'https://' + v.destination.domaine + '/' : null;
      }

      // Choix du back-end livré avec le dépôt (par défaut : rester sur le SQLite du VPS).
      var fs = el('fieldset', 'at-choix-base'); fs.appendChild(el('legend', null, 'Données du projet livré'));
      [['vps', 'SQLite sur le VPS Z12, maintenu par Z12 (par défaut)'], ['client', 'Le client prend aussi le back-end (dossier serveur/ inclus, toujours relié au VPS par défaut)']].forEach(function (o) {
        var lab = el('label', 'at-choix'); var r = document.createElement('input'); r.type = 'radio'; r.name = 'base-' + pr.id; r.value = o[0]; r.checked = (v.choix || 'vps') === o[0];
        lab.appendChild(r); lab.appendChild(document.createTextNode(' ' + o[1])); fs.appendChild(lab);
      });
      corps.appendChild(fs);
      function choix() { var c = fs.querySelector('input:checked'); return c ? c.value : 'vps'; }

      var acts2 = el('div', 'at-actions');
      if (lienDomaine) { acts2.appendChild(lien(lienDomaine, 'Ouvrir le site')); }
      if (!v.github) {
        var lab = el('label', 'at-mode-lab', 'Nom du dépôt GitHub (privé)'); var inp = document.createElement('input');
        inp.type = 'text'; inp.id = 'depot-' + pr.id; inp.value = v.nom_propose || ''; inp.maxLength = 100; inp.autocomplete = 'off'; inp.spellcheck = false;
        lab.htmlFor = inp.id; var ligne = el('div', 'at-nom-depot'); ligne.appendChild(lab); ligne.appendChild(inp); corps.appendChild(ligne);
        var bg = el('button', 'at-btn2 at-primaire', 'Envoyer sur GitHub'); bg.type = 'button';
        bg.addEventListener('click', function () {
          action('Création du dépôt et envoi…', 'POST', base + '/github', { nom: inp.value.trim(), choix: choix() }, resumeEnvoi);
        });
        acts2.appendChild(bg);
      } else {
        corps.appendChild(el('div', 'at-empty', 'GitHub : ' + v.github.depot + ' · envoyé le ' + date(v.github.le)));
        acts2.appendChild(lien(v.github.url, 'Ouvrir le dépôt'));
        var bm = el('button', 'at-btn2', 'Mettre à jour GitHub'); bm.type = 'button';
        bm.addEventListener('click', function () { action('Envoi…', 'POST', base + '/github', { choix: choix() }, resumeEnvoi); });
        acts2.appendChild(bm);
        var bd = el('button', 'at-btn2 at-primaire', v.vercel ? 'Redéployer sur Vercel' : 'Déployer sur Vercel'); bd.type = 'button';
        bd.addEventListener('click', function () { action('Déploiement sur Vercel…', 'POST', base + '/vercel', {}, function (j) { return j.vercel && j.vercel.url ? 'Déploiement lancé : ' + j.vercel.url : 'Déploiement lancé.'; }); });
        acts2.appendChild(bd);
      }
      if (v.vercel) {
        corps.appendChild(el('div', 'at-empty', 'Vercel : ' + (v.vercel.url || v.vercel.projet) + ' · ' + date(v.vercel.le)));
        if (v.vercel.url) { acts2.appendChild(lien(v.vercel.url, 'Ouvrir le site')); }
      }
      var be = el('button', 'at-btn2', 'Voir ce qui part'); be.type = 'button';
      be.addEventListener('click', function () {
        statut.textContent = 'Préparation de la liste…';
        jget(base + '/export?choix=' + choix()).then(function (r) {
          if (!r.ok) { statut.textContent = erreur(r); return; }
          var d = r.j.demo || {};
          // La liste vient toujours de la version validée (23 déc. 2026 : confusion avec une version construite non validée).
          var t = 'Version validée du ' + date(v.valide_le) + (v.nouvelle_version ? ' (une version plus récente est construite : elle partira après « Valider la nouvelle version »)' : '') + '. ';
          t += r.j.fichiers.length + ' fichiers : ' + r.j.fichiers.map(function (f) { return f.chemin; }).join(', ') + '. ';
          t += d.retraits ? 'Mention démo retirée (' + d.retraits + ' élément' + (d.retraits > 1 ? 's' : '') + '). ' : 'Aucun bandeau démo repéré. ';
          if (d.restes && d.restes.length) { t += 'Encore à vérifier : ' + d.restes.join(' | '); }
          statut.textContent = t;
        }).catch(function () { statut.textContent = 'Le serveur ne répond pas.'; });
      });
      acts2.appendChild(be);
      var br = el('button', 'at-btn2 at-discret', 'Retirer la validation'); br.type = 'button';
      br.addEventListener('click', function () {
        if (!window.confirm('Le back-end de production de ce projet sera arrêté (ses données sont gardées). Continuer ?')) { return; }
        action('Retrait…', 'DELETE', base + '/valider', undefined, function () { return 'Validation retirée.'; });
      });
      acts2.appendChild(br);
      corps.appendChild(acts2);
      var aide = el('a', 'at-lien-discret', 'Connexions GitHub et Vercel'); aide.href = '#/parametres/connexions'; corps.appendChild(aide);
    }
    function resumeEnvoi(j) {
      var t = 'Envoyé sur GitHub : ' + (j.github ? j.github.depot : '') + ' (' + j.fichiers + ' fichiers).';
      if (j.demo && j.demo.restes && j.demo.restes.length) { t += ' Mention démo encore présente à vérifier : ' + j.demo.restes.join(' | '); }
      return t;
    }
    jget(base).then(function (r) { if (r.ok && r.j) { dessiner(r.j); } else { statut.textContent = 'Mise en production indisponible.'; } })
      .catch(function () { statut.textContent = 'Le serveur ne répond pas.'; });
  }

  // ------------------------------------------------------------- Paramètres > Connexions
  var AIDE = {
    github: { lien: 'https://github.com/settings/personal-access-tokens/new', texte: 'Jeton « fine-grained » : propriétaire = ton compte, accès à tous les dépôts, permissions Administration (lecture et écriture) et Contents (lecture et écriture).' },
    vercel: { lien: 'https://vercel.com/account/settings/tokens', texte: 'Jeton Vercel : portée = ton compte (ou l’équipe voulue), expiration à ton choix.' },
  };
  function parametres(c) {
    var p = el('p', 'sub', 'Mon Dev crée le dépôt GitHub et le site Vercel d’un projet validé. Les jetons restent sur le serveur et ne sont jamais réaffichés.'); c.appendChild(p);
    var zone = el('div'); c.appendChild(zone);
    function charger(verifier) {
      jget('/api/publication/connexions' + (verifier ? '?verifier=1' : '')).then(function (r) { if (r.ok) { dessiner(r.j); } else { zone.textContent = 'Le serveur ne répond pas.'; } })
        .catch(function () { zone.textContent = 'Le serveur ne répond pas.'; });
    }
    function dessiner(e) {
      zone.textContent = '';
      ['github', 'vercel'].forEach(function (k) {
        var o = e[k] || {}; var card = el('div', 'card');
        card.appendChild(el('div', 't', o.nom || k));
        var etat = o.connecte ? ('Connecté' + (o.compte ? ' : ' + o.compte : '') + (o.source === 'serveur' ? ' (jeton du serveur)' : '')) : 'Non connecté';
        if (o.erreur === 'jeton_refuse') { etat = 'Jeton refusé par ' + o.nom + ' : remplace-le.'; }
        if (o.erreur === 'injoignable') { etat += ' (vérification impossible pour le moment)'; }
        card.appendChild(el('div', 'd', etat));
        card.appendChild(el('div', 'd', AIDE[k].texte));
        card.appendChild(lien(AIDE[k].lien, 'Créer un jeton ' + (o.nom || k)));
        if (o.source !== 'serveur') {
          var lab = el('label', 'at-mode-lab', 'Coller le jeton'); var inp = document.createElement('input');
          inp.type = 'password'; inp.id = 'jeton-' + k; inp.autocomplete = 'off'; inp.spellcheck = false; lab.htmlFor = inp.id;
          var ligne = el('div', 'at-nom-depot'); ligne.appendChild(lab); ligne.appendChild(inp); card.appendChild(ligne);
          var msg = el('div', 'd'); msg.setAttribute('role', 'status');
          var b = el('button', 'btn', 'Enregistrer'); b.type = 'button';
          b.addEventListener('click', function () {
            var v = inp.value.trim(); if (!v) { return; }
            b.disabled = true; msg.textContent = 'Vérification…';
            jsend('PUT', '/api/publication/jetons/' + k, { jeton: v }).then(function (r) {
              inp.value = ''; v = ''; b.disabled = false;
              if (!r.ok) { msg.textContent = erreur(r); return; }
              dessiner(r.j);
            }).catch(function () { inp.value = ''; b.disabled = false; msg.textContent = 'Le serveur ne répond pas.'; });
          });
          var acts = el('div', 'at-actions'); acts.appendChild(b);
          if (o.connecte) {
            var x = el('button', 'at-btn2 at-discret', 'Retirer'); x.type = 'button';
            x.addEventListener('click', function () { jsend('DELETE', '/api/publication/jetons/' + k).then(function () { charger(true); }); });
            acts.appendChild(x);
          }
          card.appendChild(acts); card.appendChild(msg);
        }
        zone.appendChild(card);
      });
    }
    charger(true);
  }

  window.mondevPublication = { carte: carte, parametres: parametres };
})();
