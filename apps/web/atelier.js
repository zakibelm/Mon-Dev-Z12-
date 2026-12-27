// Atelier — interface « L'établi », disposition C (refonte faite avec l'assistant front-end,
// dépôt Assistant-frontend-, bac-a-sable/atelier/c). Branchée sur la vraie API de Mon Dev :
// mêmes appels /api/..., mêmes charges utiles, aucun bouchon. Ajouts portés depuis l'ancien
// atelier.js : prototype vivant dans l'aperçu, lignes de preuves (bilan.js), « Appliquer mes remarques ».
(function () {
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  var NAMES = { claude: 'Claude', chatgpt: 'Codex (ChatGPT)' };
  var VARIANTE = document.documentElement.getAttribute('data-variante') || 'a';
  var timer = null;
  function vie(nom, a, b) { try { if (window.atelierVie && window.atelierVie[nom]) window.atelierVie[nom](a, b); } catch (e) { } }

  function tree(node, depth, out) {
    Object.keys(node).sort().forEach(function (k) {
      var v = node[k];
      out.appendChild(el('div', 'at-pre', '  '.repeat(depth) + (v && typeof v === 'object' ? k + '/' : k)));
      if (v && typeof v === 'object') tree(v, depth + 1, out);
    });
  }

  // Frise des phases (présentation seulement) : déduite des champs de /api/turns.
  var PHASES = ['Plan', 'Clarification', 'Revue', 'Direction', 'Construction', 'Preuves', 'Livré'];
  var LAB = { plan_pret: 'Plan prêt', revue_desactivee: 'Revue désactivée', pause: 'En pause (crédit)', revue_en_cours: 'Revue en cours', correction_en_cours: 'Correction en cours', correction_echec: 'Correction en erreur', revue_terminee: 'Revue terminée', revue_echec: 'Revue échouée', construction_en_cours: 'Construction en cours', construit: 'Construit', construction_echec: 'Construction échouée' };
  var PH = { front1: 'Choix de direction', front1_choisi: 'Direction choisie', complet: 'Solution construite', front2: 'Variantes prêtes' };
  // Libellé d'état d'un projet, partagé avec la page Projets (index.html).
  window.mondevLibelle = function (pr) { return PH[pr.phase] && pr.etat === 'construit' ? PH[pr.phase] : (LAB[pr.etat] || pr.etat); };
  function phaseDe(pr) {
    if (!pr) return -1;
    if (pr.etat === 'construit' && pr.phase === 'complet') return 6;
    if (pr.activite && pr.activite.etape === 'verification') return 5;
    if (pr.etat === 'construction_en_cours' || pr.etat === 'construction_echec') return /^front/.test(pr.phase || '') ? 3 : 4;
    if (/^front/.test(pr.phase || '')) return 3;
    if (/^(revue_|correction_)/.test(pr.etat)) return 2;
    if (pr.questions && pr.questions.length) return 1;
    return 0;
  }
  // Ton d'un état : travail (ça tourne), attente (il faut ta main), ok, erreur, pause.
  function tonDe(pr) {
    if (pr.activite || /_en_cours$/.test(pr.etat)) return 'travail';
    if (/_echec$/.test(pr.etat)) return 'erreur';
    if (pr.etat === 'pause' || pr.etat === 'revue_desactivee') return 'pause';
    if (pr.etat === 'construit' && pr.phase === 'complet') return 'ok';
    return 'attente';
  }
  var PRIMAIRES = ['review', 'build', 'front', 'front2', 'contrat', 'resolve', 'accept-build'];

  window.mondevAtelier = function (c) {
    if (timer) { clearInterval(timer); timer = null; }
    var sous = el('p', 'sub at-sous', 'Discute avec la boucle, suis les tours et vois le résultat à droite.'); c.appendChild(sous);
    var root = el('div', 'at'); root.setAttribute('data-vue', 'fil'); c.appendChild(root);

    var left = el('section', 'at-col at-projets'); left.setAttribute('aria-label', 'Projets');
    var lh = el('div', 'at-h'); lh.appendChild(el('h2', 'at-titre', 'Projets')); left.appendChild(lh);
    // Espaces Supervisé / Autonome : chacun a sa propre liste de projets (docs/MODES_AUTONOMIE.md, section 7).
    var ESPACE = 'supervise'; try { ESPACE = localStorage.getItem('mondev.espace') === 'autonome' ? 'autonome' : 'supervise'; } catch (e) { }
    function dansEspace(p) { return (p && p.espace === 'autonome' ? 'autonome' : 'supervise') === ESPACE; }
    var esel = document.createElement('select'); esel.id = 'at-espace'; esel.className = 'at-espace'; esel.setAttribute('aria-label', 'Espace de travail');
    [['supervise', 'Supervisé'], ['autonome', 'Autonome']].forEach(function (o) { var oe = document.createElement('option'); oe.value = o[0]; oe.textContent = o[1]; esel.appendChild(oe); });
    esel.value = ESPACE; esel.addEventListener('change', function () { try { localStorage.setItem('mondev.espace', esel.value); sessionStorage.removeItem('mondev.ouvrir'); } catch (e) { } location.reload(); });
    lh.appendChild(esel);
    var lb = el('div', 'at-b at-liste'); left.appendChild(lb);

    var mid = el('section', 'at-col at-fil'); mid.setAttribute('aria-label', 'Discussion');
    var mh = el('div', 'at-h'); mh.appendChild(el('h2', 'at-titre', 'Discussion')); mid.appendChild(mh);
    var frise = el('ol', 'at-frise'); frise.setAttribute('aria-label', 'Phases du projet');
    PHASES.forEach(function (p) { var li = el('li', 'at-etape'); li.appendChild(el('span', 'at-point')); li.appendChild(el('span', 'at-etape-nom', p)); frise.appendChild(li); });
    var repere = el('span', 'at-repere'); repere.setAttribute('aria-hidden', 'true');
    var friseNom = el('p', 'at-frise-nom', ''); friseNom.setAttribute('aria-live', 'polite');
    var friseBox = el('div', 'at-frise-box'); friseBox.appendChild(friseNom); friseBox.appendChild(frise);
    var alerts = el('div', 'at-alertes');
    var msgs = el('div', 'at-b at-msgs'); msgs.setAttribute('role', 'log'); msgs.setAttribute('aria-live', 'polite'); msgs.setAttribute('aria-label', 'Fil de discussion'); msgs.tabIndex = 0; // zone qui défile : atteignable au clavier
    if (VARIANTE === 'a') { msgs.setAttribute('data-demo', ''); msgs.setAttribute('data-preuve', ''); }
    msgs.appendChild(el('div', 'at-msg at-sys', 'Bonjour. Décris ce que tu veux construire. Ton message devient un projet avec un plan ; tu lances ensuite la revue, un tour à la fois.'));
    var inp = el('div', 'at-in'); var ta = el('textarea'); ta.placeholder = 'Attribue une tâche ou pose une question…'; ta.rows = 2; ta.maxLength = 4000;
    ta.id = 'at-saisie'; ta.setAttribute('aria-label', 'Message pour la boucle'); ta.setAttribute('autocomplete', 'off');
    var send = el('button', 'at-envoyer', 'Envoyer'); send.type = 'button';
    // « + » : joindre une image (logo, photo, capture) à une remarque sur le projet ouvert.
    var plus = el('button', 'at-joindre', '+'); plus.type = 'button';
    plus.setAttribute('aria-label', 'Joindre une image (PNG, JPEG ou WebP, 2 Mo au plus)'); plus.title = 'Joindre une image';
    var fichierIn = el('input'); fichierIn.type = 'file'; fichierIn.accept = 'image/png,image/jpeg,image/webp'; fichierIn.multiple = true; fichierIn.hidden = true;
    var jointes = []; var jrow = el('div', 'at-jointes'); jrow.hidden = true;
    function peindreJointes() {
      jrow.textContent = ''; jrow.hidden = !jointes.length;
      jointes.forEach(function (fi, i) {
        var c = el('span', 'at-jointe', fi.name); var x = el('button', 'at-jointe-x', '×'); x.type = 'button';
        x.setAttribute('aria-label', 'Retirer ' + fi.name);
        x.addEventListener('click', function () { jointes.splice(i, 1); peindreJointes(); });
        c.appendChild(x); jrow.appendChild(c);
      });
    }
    plus.addEventListener('click', function () { fichierIn.click(); });
    fichierIn.addEventListener('change', function () {
      Array.prototype.forEach.call(fichierIn.files || [], function (fi) {
        if (jointes.length >= 4) { return; }
        if (!/^image\/(png|jpeg|webp)$/.test(fi.type)) { msgs.appendChild(el('div', 'at-msg at-sys', fi.name + ' : format refusé (PNG, JPEG ou WebP seulement ; SVG refusé).')); return; }
        if (fi.size > 2 * 1024 * 1024) { msgs.appendChild(el('div', 'at-msg at-sys', fi.name + ' : trop lourde (2 Mo au plus).')); return; }
        jointes.push(fi);
      });
      fichierIn.value = ''; peindreJointes();
    });
    inp.appendChild(plus); inp.appendChild(fichierIn); inp.appendChild(ta); inp.appendChild(send); inp.appendChild(jrow);
    var mrow = el('div', 'at-mode'); var msel = document.createElement('select'); msel.id = 'at-mode-demande'; msel.setAttribute('aria-label', 'Mode de la nouvelle demande');
    [['auto', 'Auto'], ['code', 'Code'], ['front', 'Front-end'], ['fullstack', 'Full stack']].forEach(function (o) { var op0 = document.createElement('option'); op0.value = o[0]; op0.textContent = o[1]; msel.appendChild(op0); });
    try { msel.value = localStorage.getItem('at-mode') || 'auto'; } catch (e) { }
    msel.addEventListener('change', function () { try { localStorage.setItem('at-mode', msel.value); } catch (e) { } });
    var mlab = el('label', 'at-mode-lab', 'Mode'); mlab.htmlFor = msel.id; mrow.appendChild(mlab); mrow.appendChild(msel);
    var newMode = false;
    var ctx = el('div', 'at-ctx'); mrow.appendChild(ctx);
    var nbt = el('button', 'at-btn2 at-petit'); nbt.type = 'button';
    function updCtx() {
      var t = ''; if (cur.pid && lastJ) { lastJ.projets.forEach(function (p) { if (p.id === cur.pid) { t = p.titre; } }); }
      ctx.textContent = '';
      if (cur.pid && !newMode) { ctx.appendChild(document.createTextNode('Tu écris dans le projet ouvert : ' + t)); nbt.textContent = 'Nouveau projet'; ctx.appendChild(nbt); }
      else if (cur.pid) { ctx.appendChild(document.createTextNode('Nouvelle demande : elle crée un projet. ')); nbt.textContent = 'Revenir au projet ouvert'; ctx.appendChild(nbt); }
      else { ctx.appendChild(document.createTextNode('Nouvelle demande : elle crée un projet.')); }
      if (ESPACE === 'autonome') { ctx.appendChild(el('div', 'at-empty', 'Espace Autonome : indique le thème de couleurs, puis, après la création du projet, clique « Lancer la mission autonome » : elle choisit seule le design et va jusqu’au prototype.')); }
      if (typeof remplirDossiers === 'function' && dsel) { dSig = ''; remplirDossiers(); }
      if (typeof verrou === 'function') { verrou(); }
    }
    nbt.addEventListener('click', function () { newMode = !newMode; if (lastJ) { renderCards(lastJ); } else { updCtx(); } });
    // Deux niveaux avant d'écrire : le dossier (client, existant ou nouveau), puis le projet (existant ou nouveau).
    var drow = el('div', 'at-dossier');
    var dsel = document.createElement('select'); dsel.id = 'at-dossier-choix'; var dlab = el('label', 'at-mode-lab', 'Dossier'); dlab.htmlFor = dsel.id;
    var dnew = document.createElement('input'); dnew.type = 'text'; dnew.maxLength = 121; dnew.placeholder = 'Client ou Client/Sous-dossier'; dnew.setAttribute('aria-label', 'Nom du nouveau dossier'); dnew.hidden = true;
    var psel = document.createElement('select'); psel.id = 'at-projet-choix'; var plab = el('label', 'at-mode-lab', 'Projet'); plab.htmlFor = psel.id;
    // Espace Autonome : le thème de couleurs est demandé à la création ; ensuite la mission va seule jusqu'au prototype.
    var tlab = el('label', 'at-mode-lab', 'Thème de couleurs'); var tin = document.createElement('input'); tin.type = 'text'; tin.id = 'at-theme'; tin.maxLength = 200;
    tin.placeholder = 'ex. bleu nuit et or, ou #0b1f3a et #c9a227'; tlab.htmlFor = tin.id; tlab.hidden = tin.hidden = ESPACE !== 'autonome';
    [dlab, dsel, dnew, plab, psel, tlab, tin].forEach(function (x) { drow.appendChild(x); });
    mrow.insertBefore(drow, ctx);
    var NOUV = '__nouveau', dSig = '';
    function opt(s, v, t) { var o = document.createElement('option'); o.value = v; o.textContent = t; s.appendChild(o); return o; }
    function projetsDuDossier(d) { return lastJ ? lastJ.projets.filter(function (p) { return (p.dossier || '') === d; }) : []; }
    function remplirProjets() {
      var d = dsel.value === NOUV ? null : dsel.value; psel.textContent = '';
      opt(psel, NOUV, '+ Nouveau projet');
      (d === null ? [] : projetsDuDossier(d)).slice().reverse().forEach(function (p) { opt(psel, p.id, p.titre); });
      psel.value = (cur.pid && !newMode && d !== null && projetsDuDossier(d).some(function (p) { return p.id === cur.pid; })) ? cur.pid : NOUV;
    }
    function remplirDossiers() {
      var ds = []; if (lastJ) { lastJ.projets.forEach(function (p) { if (ds.indexOf(p.dossier || '') < 0) { ds.push(p.dossier || ''); } }); }
      ds.sort(function (a, b) { return a.localeCompare(b, 'fr'); });
      var ouvert = null; if (cur.pid && lastJ) { lastJ.projets.forEach(function (p) { if (p.id === cur.pid) { ouvert = p.dossier || ''; } }); }
      var sig = JSON.stringify(ds) + '|' + ouvert + '|' + newMode + '|' + (lastJ ? lastJ.projets.length : 0);
      if (sig === dSig) { return; } dSig = sig;
      var avant = dsel.value; dsel.textContent = '';
      var vide = opt(dsel, '', 'Choisir un dossier…'); vide.disabled = true;
      ds.forEach(function (d) { opt(dsel, d, d || 'Sans dossier (anciens projets)'); });
      opt(dsel, NOUV, '+ Nouveau dossier…');
      dsel.value = ouvert !== null && !newMode ? ouvert : (avant && (avant === NOUV || ds.indexOf(avant) >= 0) ? avant : '');
      if (!dsel.value && dsel.selectedIndex < 0) { dsel.value = ''; }
      dnew.hidden = dsel.value !== NOUV; remplirProjets();
    }
    dsel.addEventListener('change', function () {
      dnew.hidden = dsel.value !== NOUV; if (!dnew.hidden) { dnew.focus(); }
      remplirProjets(); if (psel.value === NOUV && !newMode) { newMode = true; updCtx(); }
    });
    psel.addEventListener('change', function () {
      if (psel.value === NOUV) { newMode = true; updCtx(); if (lastJ) { renderCards(lastJ); } } else { openProject(psel.value); }
    });
    function dossierChoisi() { return dsel.value === NOUV ? dnew.value.split('/').map(function (s) { return s.trim(); }).filter(Boolean).join('/') : dsel.value; }
    function busyBar(txt) {
      var w = el('div', 'at-occupe');
      var l = el('div', 'at-occupe-l');
      var d = el('span', 'at-points'); d.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < 3; i++) { d.appendChild(el('span', 'at-pt')); }
      l.appendChild(d); l.appendChild(document.createTextNode(txt || 'Le modèle travaille…'));
      var bar = el('div', 'at-barre'); bar.setAttribute('aria-hidden', 'true'); bar.appendChild(el('div', 'at-barre-f'));
      w.appendChild(l); w.appendChild(bar); return w;
    }
    var busyLine = busyBar('Le modèle travaille sur un tour…'); busyLine.style.display = 'none'; mrow.appendChild(busyLine);
    var connectionLine = el('div', 'at-empty', '');
    connectionLine.setAttribute('role', 'status');
    connectionLine.hidden = true;
    mrow.appendChild(connectionLine);
    var lastTurnsResponse = Date.now();
    // Pendant une étape du projet ouvert, les choix de projet sont grisés ; ce qu'on écrit part dans la file d'attente (D23).
    // Le texte déjà tapé reste. Un autre projet s'ouvre toujours par la liste de gauche.
    var verrouille = false, texteVide = ta.placeholder;
    function verrou() {
      var pr = null; if (cur.pid && !newMode && lastJ) { lastJ.projets.forEach(function (p) { if (p.id === cur.pid) { pr = p; } }); }
      var occupe = !!pr && (!!pr.activite || /_en_cours$/.test(pr.etat || ''));
      if (occupe === verrouille) { return; }
      verrouille = occupe;
      mrow.classList.toggle('at-verrou', occupe);
      mrow.querySelectorAll('button,select,input,textarea').forEach(function (x) { x.disabled = occupe; });
      send.textContent = occupe ? 'Mettre en file' : 'Envoyer';
      ta.placeholder = occupe ? 'Mon Dev travaille. Écris la suite : elle partira toute seule après ce lot.' : texteVide;
    }
    function post() {
      var enFile = verrouille;
      var v = ta.value.trim(); if (!v) return; var tgt = (cur.pid && !newMode) ? cur.pid : null;
      var dossier = tgt ? '' : dossierChoisi();
      if (!tgt && (dsel.value === '' || (dsel.value === NOUV && !dossier))) { msgs.appendChild(el('div', 'at-msg at-sys', 'Choisis d’abord le dossier du projet, ou crée un nouveau dossier.')); dsel.focus(); return; }
      if (!tgt && dossier && !/^[\p{L}\p{N}_ .'&-]{1,60}(?:\/[\p{L}\p{N}_ .'&-]{1,60})?$/u.test(dossier)) { msgs.appendChild(el('div', 'at-msg at-sys', 'Nom de dossier invalide : lettres, chiffres, espaces, tirets ; au plus un sous-dossier (Client/Sous-dossier).')); return; }
      var theme = tin.value.trim();
      if (!tgt && ESPACE === 'autonome' && !theme) { msgs.appendChild(el('div', 'at-msg at-sys', 'Espace Autonome : indique d’abord le thème de couleurs. Ensuite, la mission choisit seule le design, toujours moderne, animé et en verre dépoli.')); tin.focus(); return; }
      if (theme && /[\u0000-\u001f\u007f<>`]/.test(theme)) { msgs.appendChild(el('div', 'at-msg at-sys', 'Thème de couleurs invalide : pas de balises ni de caractères spéciaux.')); return; }
      if (jointes.length && !tgt) { msgs.appendChild(el('div', 'at-msg at-sys', 'Les images se joignent à une remarque sur un projet ouvert : crée d’abord le projet, puis ouvre-le.')); return; }
      send.disabled = true;
      msgs.appendChild(el('div', 'at-msg at-me', v + (jointes.length ? ' (' + jointes.length + ' image' + (jointes.length > 1 ? 's' : '') + ' jointe' + (jointes.length > 1 ? 's' : '') + ')' : '')));
      // Images d'abord (une requête chacune), puis la remarque qui les cite.
      var envoiPieces = jointes.reduce(function (pr, fi) {
        return pr.then(function (noms) {
          return fetch('/api/turns/' + tgt + '/piece', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': fi.type }, body: fi }).then(function (r) {
            if (r.status !== 201) { throw new Error(fi.name + (r.status === 413 ? ' : trop lourde (2 Mo au plus).' : r.status === 415 ? ' : ce n’est pas une image PNG, JPEG ou WebP.' : ' : envoi refusé (' + r.status + ').')); }
            return r.json().then(function (j) { return noms.concat([j.fichier]); });
          });
        });
      }, Promise.resolve([]));
      envoiPieces.then(function (noms) {
      return fetch(tgt && enFile ? '/api/turns/' + tgt + '/file' : tgt ? '/api/turns/' + tgt + '/note' : '/api/turns/plan', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(tgt ? Object.assign({ text: v }, noms.length ? { pieces: noms } : {}) : Object.assign({ text: v, mode: msel.value, espace: ESPACE, dossier: dossier }, theme ? { theme: theme } : {})) });
      }).then(function (r) {
        msgs.appendChild(el('div', 'at-msg at-sys', r.status === 202 && enFile ? '✓ Ajouté à la file d’attente. Ce lot partira tout seul si le précédent réussit.' : r.status === 409 && enFile ? 'La file est pleine (20 lots) : retires-en un.' : r.status === 202 && tgt ? "✓ Remarque ajoutée au plan du projet ouvert. Rien de payant ne tourne. Pour une autre demande, clique Nouveau projet." : r.status === 202 ? 'Projet créé : le plan est prêt. Clique sur « Lancer la revue » juste en dessous.' : r.status === 409 ? 'Une demande est déjà en cours, réessaie dans un instant.' : r.status === 413 ? 'Demande trop longue pour le serveur : raccourcis-la (' + (tgt ? '3 000' : '4 000') + ' caractères au plus).' : r.status === 422 ? (tgt ? 'Remarque refusée : texte vide ou trop long (3 000 caractères au plus).' : 'Demande refusée : texte vide ou trop long (4 000 caractères au plus), dossier ou thème invalide.') : 'La demande n’a pas pu être enregistrée.'));
        if (r.status === 202) { ta.value = ''; tin.value = ''; jointes = []; peindreJointes(); setTimeout(loadTurns, 2500); }
        send.disabled = false; msgs.scrollTop = msgs.scrollHeight;
      }).catch(function (e) { msgs.appendChild(el('div', 'at-msg at-sys', e && e.message && !/fetch|network/i.test(e.message) ? 'Image non envoyée : ' + e.message + ' La remarque n’est pas partie.' : 'Erreur réseau.')); send.disabled = false; });
    }
    send.addEventListener('click', post);
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); post(); } });

    var right = el('section', 'at-col at-tiroir'); right.setAttribute('aria-label', 'Aperçu, code et fichiers');
    var rh = el('div', 'at-h at-onglets'); right.appendChild(rh);
    var tl = el('div', 'at-tablist'); tl.setAttribute('role', 'tablist'); tl.setAttribute('aria-label', 'Vue du projet');
    var indic = el('span', 'at-indic'); indic.setAttribute('aria-hidden', 'true');
    var rb = el('div', 'at-b at-scene'); rb.id = 'at-scene'; rb.setAttribute('role', 'tabpanel');
    var sd = {}; try { sd = JSON.parse(localStorage.getItem('at-side') || '{}') || {}; } catch (e) { sd = {}; }
    var tgs = [];
    function mkTg(side, hdr, first) {
      var bt = el('button', first ? 'at-tg r' : 'at-tg', ''); bt.type = 'button';
      function paint() { var c = side === 'l' ? sd.l : sd.r; root.classList.toggle(side === 'l' ? 'nl' : 'nr', !!c); bt.textContent = ((side === 'l') === !c) ? '‹' : '›'; var lab = (side === 'l' ? 'Projets : ' : 'Aperçu : ') + (c ? 'déplier' : 'replier'); bt.setAttribute('aria-label', lab); bt.setAttribute('aria-expanded', c ? 'false' : 'true'); bt.title = lab; }
      bt.addEventListener('click', function () { vie('avantPanneaux'); sd[side] = sd[side] ? 0 : 1; try { localStorage.setItem('at-side', JSON.stringify(sd)); } catch (e) {} tgs.forEach(function (f) { f(); }); vie('panneaux'); });
      tgs.push(paint); if (first) { hdr.insertBefore(bt, hdr.firstChild); } else { hdr.appendChild(bt); } paint();
    }
    mkTg('l', lh, false); mkTg('r', rh, true);
    rh.appendChild(tl);

    var views = {
      'Aperçu': function () { return el('div'); },
      'Code': function () { return el('div'); },
      'Fichiers': function () { var w = el('div'); var t = {}; if (Object.keys(t).length) tree(t, 0, w); else w.appendChild(el('div', 'at-empty', 'L’arborescence du projet s’affichera ici.')); return w; }
    };
    var cur = { pid: null, files: [], open: null, content: '', modeles: {}, modele: null };
    function jget(u) { return fetch(u, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }); }
    function openFile(p) { jget('/api/projects/' + cur.pid + '/file?path=' + encodeURIComponent(p)).then(function (j) { cur.open = p; cur.content = j ? j.content : '(fichier illisible)'; show('Code'); }); }
    function openProject(id) { cur.pid = id; newMode = false; cur.open = null; cur.modeles = {}; cur.modele = null; majPlein(); updCtx(); if (lastJ) { renderSide(lastJ); renderCards(lastJ); } jget('/api/projects/' + id + '/files').then(function (j) { cur.files = j && j.files ? j.files : []; majPlein(); show('Fichiers'); }); }
    views['Code'] = function () { var w = el('div', 'at-code'); if (!cur.open) { w.appendChild(el('div', 'at-empty', 'Aucun fichier ouvert. Choisis-en un dans Fichiers.')); return w; } w.appendChild(el('div', 't at-chemin', cur.open)); var pre = el('pre', 'at-source', cur.content); pre.setAttribute('tabindex', '0'); w.appendChild(pre); return w; };
    views['Fichiers'] = function () { var w = el('div', 'at-fichiers'); if (!cur.pid) { w.appendChild(el('div', 'at-empty', 'Ouvre un projet dans la liste de gauche.')); return w; } if (!cur.files.length) { w.appendChild(el('div', 'at-empty', 'Dossier vide.')); return w; } cur.files.forEach(function (p) { var b = el('button', 'at-fichier', p); b.type = 'button'; b.addEventListener('click', function () { openFile(p); allerVue('apercu'); }); w.appendChild(b); }); return w; };
    // Aperçu : un seul prototype à la fois. Changer de modèle (ou de projet) détruit l'iframe précédente
    // et en crée une neuve : aucun reste d'état, de script, de minuterie ou de défilement de l'ancien.
    var MODELES = [['Sobre','variante-sobre.html'],['Audacieuse','variante-audacieuse.html'],['Chaleureuse','variante-chaleureuse.html'],['A','variante-a.html'],['B','variante-b.html'],['Directions','references/ui/directions.html'],['Directions (ancien)','references/infolettre/directions.html']];
    function monterPrototype(zone, contenu, titre) {
      var ancien = zone.querySelector('iframe'); if (ancien) { ancien.remove(); }
      zone.textContent = '';
      var ch = el('div', 'at-chargement', 'Chargement du modèle…'); ch.setAttribute('role', 'status'); zone.appendChild(ch);
      var jeton = zone.__jeton = (zone.__jeton || 0) + 1;
      requestAnimationFrame(function () {
        if (jeton !== zone.__jeton) { return; }
        var f = el('iframe', 'at-cadre'); f.setAttribute('sandbox', 'allow-scripts'); f.title = titre || 'Aperçu du projet';
        f.addEventListener('load', function () { if (ch.parentNode) { ch.remove(); } });
        setTimeout(function () { if (ch.parentNode) { ch.remove(); } }, 1500);
        f.srcdoc = Apercu.preparer(contenu); zone.appendChild(f);
        vie('prototype', f);
      });
    }
    views['Aperçu'] = function () {
      var w = el('div', 'at-apercu'); if (!cur.pid) { w.appendChild(el('div', 'at-empty', 'Aucun aperçu : ouvre un projet construit.')); return w; }
      var bar = el('div', 'at-variantes'); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Modèle d’aperçu'); w.appendChild(bar);
      var zone = el('div', 'at-cadre-zone'); w.appendChild(zone);
      var puces = []; var pid = cur.pid; var vivant = null;
      function marquer(cle) { puces.forEach(function (b) { b.setAttribute('aria-pressed', b.__cle === cle ? 'true' : 'false'); }); }
      function montrerCadre() { if (vivant) { vivant.box.hidden = true; vivant.btn.setAttribute('aria-pressed', 'false'); } zone.hidden = false; }
      // Prototype vivant (Full stack) : vrai front + vrai back-end + vraie base, sur une autre origine.
      jget('/api/projects/' + pid + '/prototype').then(function (k) {
        var url = k && Bilan.urlPrototype(k.url, pid);
        if (!url || cur.pid !== pid || !w.isConnected) { return; }
        var pb = el('button', 'at-puce at-vivant', 'Prototype vivant (front + back-end)'); pb.type = 'button'; pb.style.display = 'inline-flex';
        bar.insertBefore(pb, bar.firstChild);
        var box = el('div', 'at-vivant-zone');
        var lien = el('a', 'at-btn2', 'Ouvrir dans un nouvel onglet'); lien.href = url; lien.target = '_blank'; lien.rel = 'noopener noreferrer';
        var cadre = el('div', 'at-cadre-zone'); var lf = el('iframe', 'at-cadre');
        lf.setAttribute('sandbox', 'allow-scripts allow-forms allow-same-origin allow-popups allow-modals');
        lf.title = 'Prototype vivant'; lf.src = url;
        cadre.appendChild(lf); box.appendChild(lien); box.appendChild(cadre); w.insertBefore(box, zone);
        vivant = { box: box, btn: pb };
        function montrerVivant() { zone.hidden = true; box.hidden = false; marquer(null); pb.setAttribute('aria-pressed', 'true'); }
        pb.addEventListener('click', montrerVivant);
        montrerVivant();
      }, function () {});
      MODELES.forEach(function (v) {
        var b = el('button', 'at-puce'); b.type = 'button'; b.textContent = v[0]; b.style.display = 'none'; b.__cle = v[1]; b.setAttribute('aria-pressed', 'false'); bar.appendChild(b); puces.push(b);
        jget('/api/projects/' + cur.pid + '/file?path=' + v[1]).then(function (k) {
          if (k && k.content && cur.pid === pid) {
            cur.modeles[v[1]] = { cle: v[1], libelle: v[0], contenu: k.content };
            b.style.display = 'inline-flex';
            b.onclick = function () { montrerCadre(); cur.modele = v[1]; marquer(v[1]); monterPrototype(zone, k.content); majPlein(); };
            if (cur.modele === v[1]) { marquer(v[1]); monterPrototype(zone, k.content); }
            majPlein();
          }
        }, function () {});
      });
      jget('/api/projects/' + cur.pid + '/file?path=index.html').then(function (j) {
        if (cur.pid !== pid) { return; }
        if (j && j.content) {
          cur.modeles['index.html'] = { cle: 'index.html', libelle: 'Principal', contenu: j.content };
          if (!cur.modele || cur.modele === 'index.html') { monterPrototype(zone, j.content); }
          var pi = el('button', 'at-puce', 'index.html'); pi.type = 'button'; pi.style.display = 'inline-flex'; pi.__cle = 'index.html'; pi.setAttribute('aria-pressed', 'false'); bar.appendChild(pi); puces.push(pi);
          pi.onclick = function () { montrerCadre(); cur.modele = 'index.html'; marquer('index.html'); monterPrototype(zone, j.content); majPlein(); };
        }
        else if (!cur.modele && !vivant) { zone.appendChild(el('div', 'at-empty', 'Aucun aperçu : rien n’a encore été construit.')); }
        majPlein();
      });
      return w;
    };

    // « Aperçu navigateur » : la démo du projet ouvert, en plein écran, toujours dans le même onglet nommé.
    // La page écrite ne contient que la bannière ; le prototype tourne dans une iframe sandbox="allow-scripts"
    // (sans allow-same-origin) : il n'a accès ni aux cookies ni à l'API de Mon-Dev-Z12.
    var outils = el('div', 'at-outils');
    var plein = el('button', 'at-btn2 at-plein'); plein.type = 'button';
    var icone = el('span', 'at-plein-ic', '↗'); icone.setAttribute('aria-hidden', 'true'); plein.appendChild(icone); plein.appendChild(document.createTextNode('Aperçu navigateur'));
    var raison = el('span', 'at-raison'); raison.id = 'at-plein-raison'; plein.setAttribute('aria-describedby', raison.id);
    outils.appendChild(plein); outils.appendChild(raison);
    function titreProjet(id) { var t = ''; if (lastJ) { lastJ.projets.forEach(function (p) { if (p.id === id) { t = p.titre; } }); } return t; }
    function majPlein() {
      var ok = !!cur.pid && (cur.files.indexOf('index.html') >= 0 || Object.keys(cur.modeles).length > 0);
      plein.disabled = !ok; raison.removeAttribute('role');
      raison.textContent = !cur.pid ? 'Ouvre un projet construit pour l’afficher en plein écran.' : !ok ? 'Rien n’est encore construit dans ce projet.' : 'S’ouvre dans l’onglet Démo, en plein écran.';
    }
    function echapperHtml(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function pageDemo(w, titre) {
      var retour = location.href.split('#')[0] + '#/atelier';
      var polices = new URL('polices/', location.href).href;
      var d = w.document; d.open();
      d.write('<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#131416"><title>Démo — ' + echapperHtml(titre) + '</title><style>'
        + '@font-face{font-family:"IBM Plex Mono";src:url(' + polices + 'IBMPlexMono-SemiBold-Latin1.woff2) format("woff2");font-weight:600;font-display:swap}'
        + '@font-face{font-family:"IBM Plex Sans";src:url(' + polices + 'IBMPlexSans-Medium-Latin1.woff2) format("woff2");font-weight:500;font-display:swap}'
        + '*{box-sizing:border-box}html,body{margin:0;height:100%;background:#131416;color:#ededea;font:500 14px/1.3 "IBM Plex Sans",system-ui,sans-serif}body{display:flex;flex-direction:column}'
        + '.demo-b{position:relative;z-index:2;flex:none;min-height:56px;display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:6px 10px;background:rgba(29,31,35,.82);-webkit-backdrop-filter:blur(18px) saturate(160%);backdrop-filter:blur(18px) saturate(160%);border-bottom:1px solid rgba(255,255,255,.12);box-shadow:inset 0 -1px 0 rgba(255,179,87,.25)}'
        + 'button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}'
        + '.retour{min-height:44px;min-width:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.05);font-weight:500}.retour:active,.m:active{transform:scale(.96)}'
        + 'button:focus-visible{outline:2px solid #ffb357;outline-offset:2px}'
        + '.demo{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:#ffb357;color:#1a1206;font:600 12px/1.2 "IBM Plex Mono",monospace;letter-spacing:.04em}'
        + '.quoi{min-width:0;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font:600 13px/1.2 "IBM Plex Mono",monospace}.quoi span{color:#a6a49e;font-weight:500}'
        + '.modeles{display:flex;gap:4px;overflow-x:auto;max-width:46vw}.modeles[hidden]{display:none}'
        + '.m{min-height:44px;padding:0 12px;border-radius:10px;border:1px solid transparent;background:transparent;color:#a6a49e;white-space:nowrap}.m[aria-pressed="true"]{color:#ededea;border-color:rgba(255,179,87,.6);background:rgba(255,179,87,.1)}'
        + '.zone{position:relative;flex:1;min-height:0;background:#fff}.zone iframe{width:100%;height:100%;border:0;display:block}'
        + '.etat{position:absolute;inset:0;display:grid;place-items:center;background:#131416;color:#a6a49e;font:600 13px "IBM Plex Mono",monospace}'
        + '@media (max-width:560px){.modeles{order:5;flex-basis:100%;max-width:none}}'
        + '</style></head><body><header class="demo-b"><button type="button" class="retour" id="retour">← Retour</button><span class="demo">DÉMO</span>'
        + '<p class="quoi" id="quoi" aria-live="polite"></p><div class="modeles" id="modeles" role="group" aria-label="Modèle d’aperçu" hidden></div></header>'
        + '<main class="zone" id="zone" aria-label="Démonstration du projet"><div class="etat" role="status">Chargement de la démo…</div></main>'
        + '<script>(function(){var RETOUR=' + JSON.stringify(retour).replace(/</g, '\\u003c') + ';'
        + 'document.getElementById("retour").onclick=function(){window.close();setTimeout(function(){location.href=RETOUR;},200);};'
        + 'var zone=document.getElementById("zone"),quoi=document.getElementById("quoi"),bar=document.getElementById("modeles"),info={};'
        + 'function monter(m){var a=zone.querySelector("iframe");if(a){a.remove();}zone.textContent="";var e=document.createElement("div");e.className="etat";e.setAttribute("role","status");e.textContent="Chargement du modèle…";zone.appendChild(e);'
        + 'requestAnimationFrame(function(){var f=document.createElement("iframe");f.setAttribute("sandbox","allow-scripts");f.title="Démo : "+info.titre+" — "+m.libelle;f.onload=function(){e.remove();};f.srcdoc=m.srcdoc;zone.appendChild(f);});'
        + 'quoi.textContent="";quoi.appendChild(document.createTextNode(info.titre+" "));var s=document.createElement("span");s.textContent="· modèle : "+m.libelle+" · aperçu sans serveur : données et images absentes, le vrai test se fait sur le prototype vivant";quoi.appendChild(s);document.title="Démo — "+info.titre+" — "+m.libelle;'
        + 'Array.prototype.forEach.call(bar.children,function(b){b.setAttribute("aria-pressed",b.dataset.cle===m.cle?"true":"false");});}'
        + 'window.poser=function(d){info={titre:d.titre};bar.textContent="";var choisi=null;d.modeles.forEach(function(m){var b=document.createElement("button");b.type="button";b.className="m";b.textContent=m.libelle;b.dataset.cle=m.cle;b.onclick=function(){monter(m);};bar.appendChild(b);if(m.cle===d.cle){choisi=m;}});bar.hidden=d.modeles.length<2;monter(choisi||d.modeles[0]);};'
        + 'window.erreur=function(t){zone.textContent="";var e=document.createElement("div");e.className="etat";e.setAttribute("role","alert");e.textContent=t;zone.appendChild(e);};'
        + '})();<\/script></body></html>');
      d.close();
    }
    plein.addEventListener('click', function () {
      var pid = cur.pid; if (!pid) { return; }
      var cle = cur.modele || 'index.html'; var titre = titreProjet(pid);
      var w = null; try { w = window.open('', 'mondev-demo'); } catch (e) { w = null; }
      var bloque = function () { raison.textContent = 'Le navigateur a bloqué l’onglet Démo : autorise les fenêtres pour ce site, puis réessaie.'; raison.setAttribute('role', 'alert'); };
      if (!w) { bloque(); return; }
      try { pageDemo(w, titre); } catch (e) { bloque(); return; }
      try { w.focus(); } catch (e) { }
      function envoyer() {
        var liste = Object.keys(cur.modeles).map(function (k) { var m = cur.modeles[k]; return { cle: m.cle, libelle: m.libelle, srcdoc: Apercu.preparer(m.contenu) }; });
        liste.sort(function (a, b) { return (a.cle === 'index.html' ? -1 : 0) - (b.cle === 'index.html' ? -1 : 0); });
        try { if (liste.length) { w.poser({ titre: titre, cle: cle, modeles: liste }); } else { w.erreur('Rien à montrer : ce projet n’a pas encore de page construite.'); } } catch (e) { bloque(); }
      }
      if (cur.modeles[cle]) { envoyer(); return; }
      jget('/api/projects/' + pid + '/file?path=' + encodeURIComponent(cle)).then(function (j) {
        if (j && j.content && cur.pid === pid) { cur.modeles[cle] = { cle: cle, libelle: cle === 'index.html' ? 'Principal' : cle, contenu: j.content }; }
        envoyer();
      }, function () { try { w.erreur('La démo n’a pas pu être lue. Réessaie.'); } catch (e) { } });
    });
    var shown = {}; var shownQ = {};
    function choix(bs, oi) { bs.forEach(function (x, xi) { x.setAttribute('aria-pressed', xi === oi ? 'true' : 'false'); }); }
    function showQuestions(pr) {
      var m = el('div', 'at-msg at-sys at-question', '');
      m.appendChild(el('div', 't', 'Pour « ' + pr.titre + ' » : quelques choix pour que la revue ne bloque pas'));
      var pick = pr.questions.map(function () { return null; });
      pr.questions.forEach(function (q, qi) {
        var qid = 'at-q-' + pr.id + '-' + qi;
        var lab = el('div', 'at-q', q.q); lab.id = qid; m.appendChild(lab);
        var row = el('div', 'at-options'); row.setAttribute('role', 'group'); row.setAttribute('aria-labelledby', qid);
        var bs = q.options.map(function (o, oi) {
          var bt = el('button', 'at-btn2 at-option', o + (oi === q.defaut ? ' (recommandé)' : '')); bt.type = 'button'; bt.setAttribute('aria-pressed', 'false');
          bt.addEventListener('click', function () { pick[qi] = oi; choix(bs, oi); vie('choix', bt); });
          row.appendChild(bt); return bt;
        });
        m.appendChild(row);
      });
      var ok = el('button', 'at-btn2 at-primaire', 'Valider mes choix'); ok.type = 'button'; var auto = el('button', 'at-btn2', 'Je ne sais pas, décide pour moi'); auto.type = 'button';
      function send(answers) {
        ok.disabled = true; auto.disabled = true;
        fetch('/api/turns/' + pr.id + '/clarify', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers: answers }) }).then(function (r) {
          var rc = answers.map(function (a, i) { var q = pr.questions[i]; return q.options[a == null ? (q.defaut || 0) : a]; }).join(' · '); m.appendChild(el('div', 'at-msg at-sys at-retour', r.status === 202 ? '✓ Choix enregistrés dans le plan : ' + rc + (pr.phase === 'front1' ? '. Rien ne tourne encore. Prochaine étape : clique « Construire les 2 variantes » juste en dessous (ce tour utilise ton abonnement).' : '. Prochaine étape : clique « Lancer la revue » juste en dessous.') : 'Échec (' + r.status + '). Réessaie dans quelques secondes.')); if (r.status !== 202) { ok.disabled = false; auto.disabled = false; } else { m.classList.add('at-fait'); }
          setTimeout(loadTurns, 2500);
        });
      }
      ok.addEventListener('click', function () { send(pick); });
      auto.addEventListener('click', function () { send(pick.map(function () { return null; })); });
      var acts = el('div', 'at-actions'); acts.appendChild(ok); acts.appendChild(auto); m.appendChild(acts);
      msgs.appendChild(m); msgs.scrollTop = msgs.scrollHeight;
    }
    function showVerdict(pr) {
      var m = el('div', 'at-msg at-sys at-verdict', '');
      m.setAttribute('data-verdict', String(pr.verdict || '').toUpperCase());
      m.appendChild(el('div', 't', 'Revue de « ' + pr.titre + ' » — verdict : ' + pr.verdict));
      if (pr.resume) m.appendChild(el('div', 'at-resume', pr.resume));
      (pr.remarques || []).forEach(function (r) {
        var d = el('div', 'at-empty at-remarque', '[' + r.id + '] (' + r.gravite + ') ' + r.constat);
        d.setAttribute('data-gravite', String(r.gravite || '').toLowerCase());
        d.appendChild(el('div', 'at-correctif', 'Correctif proposé : ' + r.correctif));
        m.appendChild(d);
      });
      if (pr.remarques && pr.remarques.length) {
        var ap = el('button', 'at-btn2 at-primaire', 'Appliquer au plan'); ap.type = 'button';
        ap.addEventListener('click', function () {
          ap.disabled = true;
          fetch('/api/turns/' + pr.id + '/apply', { method: 'POST', credentials: 'same-origin' }).then(function (r) {
            m.appendChild(el('div', 'at-empty at-retour', r.status === 202 ? 'Plan en cours de correction…' : 'Impossible pour le moment.'));
            setTimeout(loadTurns, 2500);
          });
        });
        var acts = el('div', 'at-actions'); acts.appendChild(ap); m.appendChild(acts);
      }
      msgs.appendChild(m); msgs.scrollTop = msgs.scrollHeight;
    }
    var btns = {};
    function show(name) {
      rb.textContent = ''; rb.appendChild(views[name]());
      Object.keys(btns).forEach(function (k) { var on = k === name; btns[k].className = 'at-tab' + (on ? ' on' : ''); btns[k].setAttribute('aria-selected', on ? 'true' : 'false'); btns[k].tabIndex = on ? 0 : -1; });
      rb.setAttribute('aria-labelledby', 'at-onglet-' + Object.keys(views).indexOf(name));
      vie('onglet', btns[name], rb);
    }
    Object.keys(views).forEach(function (k, i) { var b = el('button', 'at-tab', k); b.type = 'button'; b.id = 'at-onglet-' + i; b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', 'at-scene'); b.addEventListener('click', function () { show(k); }); btns[k] = b; tl.appendChild(b); });
    tl.appendChild(indic);
    tl.addEventListener('keydown', function (e) {
      var ks = Object.keys(btns), i = ks.findIndex(function (k) { return btns[k] === document.activeElement; });
      if (i < 0 || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) { return; }
      e.preventDefault(); var n = ks[(i + (e.key === 'ArrowRight' ? 1 : ks.length - 1)) % ks.length]; show(n); btns[n].focus();
    });
    right.appendChild(outils); right.appendChild(rb); majPlein();
    show('Aperçu');

    // Ordre des panneaux (présentation seulement ; les gestionnaires ne changent pas).
    //   A « Trois postes » : projets | fil (frise, tranches, saisie) | tiroir, barre d'onglets en bas sur téléphone.
    //   B « Le carrousel » : les projets en grandes fiches qu'on balaie, puis le fil ; Écrire et Aperçu en boutons flottants.
    //   C « Le tableau d'état » : l'étape du projet en très grand ; projets et navigation dans un tiroir latéral.
    var fermer = function (titre) { var b = el('button', 'at-fermer', 'Fermer'); b.type = 'button'; b.setAttribute('aria-label', 'Fermer : ' + titre); b.addEventListener('click', function () { allerVue('fil'); }); return b; };
    var compo = el('div', 'at-compo');
    var hero = null, heroProjet = null, heroEtape = null, heroCompte = null, heroTon = null, pastille = null;
    if (VARIANTE !== 'a') {
      compo.id = 'at-compo'; compo.setAttribute('role', 'group'); compo.setAttribute('aria-labelledby', 'at-compo-titre');
      var chd = el('div', 'at-feuille-h'); var cht = el('h2', 'at-titre', 'Écrire à la boucle'); cht.id = 'at-compo-titre'; chd.appendChild(cht); chd.appendChild(fermer('Écrire à la boucle')); compo.appendChild(chd);
      rh.appendChild(fermer('Aperçu, code et fichiers'));
    }
    compo.appendChild(inp); compo.appendChild(mrow);
    if (VARIANTE === 'b') {
      left.setAttribute('data-preuve', ''); left.setAttribute('data-demo', '');
      alerts.classList.add('at-statut');
      mid.appendChild(friseBox); mid.appendChild(msgs);
      root.appendChild(left); root.appendChild(alerts); root.appendChild(mid); root.appendChild(compo); root.appendChild(right);
    } else if (VARIANTE === 'c') {
      hero = el('section', 'at-etat'); hero.setAttribute('aria-label', 'État du projet'); friseBox.setAttribute('data-preuve', '');
      heroProjet = el('p', 'at-etat-projet', ''); heroEtape = el('p', 'at-etat-etape', ''); heroCompte = el('p', 'at-etat-compte', ''); heroTon = el('p', 'at-etat-ton', '');
      var heroLigne = el('div', 'at-etat-ligne'); heroLigne.appendChild(heroCompte); heroLigne.appendChild(heroTon);
      hero.appendChild(heroProjet); hero.appendChild(heroEtape); hero.appendChild(heroLigne); hero.appendChild(friseBox);
      friseNom.classList.add('at-sr');
      alerts.classList.add('at-statut');
      // La marque et la navigation du site restent dans l'en-tête, au même endroit sur toutes les pages.
      lh.appendChild(fermer('Projets'));
      mid.appendChild(alerts); mid.appendChild(msgs);
    } else {
      mid.appendChild(friseBox); mid.appendChild(alerts); mid.appendChild(msgs); mid.appendChild(inp); mid.appendChild(mrow);
      root.appendChild(left); root.appendChild(mid); root.appendChild(right);
    }

    // Navigation sur téléphone. A : barre d'onglets en bas. B : boutons flottants. C : barre du haut (tiroir, écrire, aperçu).
    var vuesMobile = VARIANTE === 'b' ? [['apercu', 'Aperçu'], ['ecrire', 'Écrire']]
      : VARIANTE === 'c' ? [['projets', 'Projets'], ['ecrire', 'Écrire'], ['apercu', 'Aperçu']]
      : [['projets', 'Projets'], ['fil', 'Fil'], ['apercu', 'Aperçu']];
    var barre = el('nav', VARIANTE === 'b' ? 'at-dock' : VARIANTE === 'c' ? 'at-haut' : 'at-barre-mobile');
    barre.setAttribute('aria-label', 'Panneaux de l’atelier');
    var boutonsVue = {};
    vuesMobile.forEach(function (v) {
      var b = el('button', 'at-vue at-vue-' + v[0]); b.type = 'button'; b.setAttribute('data-vue', v[0]);
      if (VARIANTE === 'a') { b.textContent = v[1]; }
      else {
        var ic = el('span', 'at-vue-ic', v[0] === 'projets' ? '☰' : v[0] === 'ecrire' ? '✎' : '↗'); ic.setAttribute('aria-hidden', 'true');
        b.appendChild(ic); b.appendChild(el('span', 'at-vue-l', v[1]));
        b.setAttribute('aria-controls', v[0] === 'projets' ? 'at-projets' : v[0] === 'ecrire' ? 'at-compo' : 'at-tiroir');
        b.setAttribute('aria-expanded', 'false');
      }
      b.addEventListener('click', function () { allerVue(VARIANTE !== 'a' && root.getAttribute('data-vue') === v[0] ? 'fil' : v[0]); });
      boutonsVue[v[0]] = b; barre.appendChild(b);
    });
    left.id = 'at-projets'; right.id = 'at-tiroir';
    if (VARIANTE === 'c') {
      var mqh = el('span', 'brand at-haut-marque', 'Mon-Dev-Z12'); mqh.setAttribute('translate', 'no'); mqh.setAttribute('aria-hidden', 'true');
      barre.insertBefore(mqh, boutonsVue.ecrire);
      pastille = el('button', 'at-pastille-statut', 'En pause'); pastille.setAttribute('aria-label', 'Crédit épuisé, travail en pause : voir le détail'); pastille.type = 'button'; pastille.hidden = true;
      pastille.addEventListener('click', function () { var al = alerts.querySelector('.at-alerte'); if (al) { al.setAttribute('tabindex', '-1'); al.scrollIntoView({ block: 'center' }); al.focus({ preventScroll: true }); vie('choix', al); } });
      barre.insertBefore(pastille, boutonsVue.ecrire);
      root.insertBefore(barre, root.firstChild); root.appendChild(left); root.appendChild(hero); root.appendChild(mid); root.appendChild(compo); root.appendChild(right);
      barre.setAttribute('data-demo', '');
    }
    if (VARIANTE !== 'a') {
      barre.appendChild(el('span', 'at-vue-indic'));
      var voile = el('div', 'at-voile'); voile.setAttribute('aria-hidden', 'true'); voile.addEventListener('click', function () { allerVue('fil'); }); root.appendChild(voile);
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.isConnected && root.getAttribute('data-vue') !== 'fil') { allerVue('fil'); } });
    } else { barre.appendChild(el('span', 'at-vue-indic')); }
    if (VARIANTE !== 'c') { c.appendChild(barre); }
    var dernierDeclencheur = null;
    function allerVue(v) {
      var avant = root.getAttribute('data-vue');
      if (VARIANTE !== 'a' && v === 'fil' && !window.matchMedia('(max-width: 900px)').matches) { root.setAttribute('data-vue', 'fil'); return; }
      root.setAttribute('data-vue', v);
      Object.keys(boutonsVue).forEach(function (k) {
        if (VARIANTE === 'a') { boutonsVue[k].setAttribute('aria-current', k === v ? 'true' : 'false'); }
        else { boutonsVue[k].setAttribute('aria-expanded', k === v ? 'true' : 'false'); }
      });
      vie('vue', boutonsVue[v] || null, v);
      if (VARIANTE !== 'a' && window.matchMedia('(max-width: 900px)').matches && avant !== v) {
        if (v !== 'fil') {
          dernierDeclencheur = boutonsVue[v] || document.activeElement;
          var cible = v === 'ecrire' ? ta : v === 'projets' ? left.querySelector('.at-projet[aria-current="true"], .at-projet, a') : right.querySelector('.at-tab.on');
          setTimeout(function () { if (cible && root.getAttribute('data-vue') === v) { cible.focus({ preventScroll: true }); } }, 60);
        } else if (dernierDeclencheur && dernierDeclencheur.isConnected && avant !== 'fil') { dernierDeclencheur.focus({ preventScroll: true }); dernierDeclencheur = null; }
      }
    }
    allerVue('fil');

    var cards = {}; var t0 = {}; var lastJ = null;
    function act(box, label, path, pr, body, confirmation) {
      if (box.missionActive) { return el('span'); } // mission autonome en cours : le moteur enchaîne, pas de bouton manuel
      var b = el('button', 'at-btn2' + (PRIMAIRES.indexOf(path) >= 0 ? ' at-primaire' : ''), label); b.type = 'button';
      b.disabled = box.running && ['resolve', 'build', 'accept-build', 'front2'].includes(path);
      b.addEventListener('click', function () {
        if (b.disabled) { return; }
        if (confirmation && !confirm(confirmation)) { return; }
        var bs = box.querySelectorAll('button'); var previous = Array.from(bs, function (button) { return button.disabled; }); for (var i = 0; i < bs.length; i++) { bs[i].disabled = true; }
        var o = { method: 'POST', credentials: 'same-origin' };
        if (body) { o.headers = { 'Content-Type': 'application/json' }; o.body = JSON.stringify(body); }
        fetch('/api/turns/' + pr.id + '/' + path, o).then(function (r) { if (r.status !== 202) { box.appendChild(el('div', 'at-empty', r.status === 403 ? 'Passages bloqués par l’interrupteur d’urgence du serveur.' : 'Échec (' + r.status + '). Réessaie dans un instant.')); for (var i = 0; i < bs.length; i++) { bs[i].disabled = previous[i]; } } setTimeout(loadTurns, 1500); });
      });
      actions(box).appendChild(b);
      if (path === 'build' || path === 'accept-build' || path === 'front2') { box.hasBuildAction = true; }
      return b;
    }
    // Fichiers sensibles touchés par un tour : avertissement seulement, l'utilisateur accepte ou refuse.
    function appendSensibles(box, pr) {
      var sb = pr.sensibles; var n = sb.total || sb.fichiers.length;
      var etats = { A: 'ajouté', M: 'modifié', D: 'supprimé' }; var types = { secret: 'secret ou clé', deploiement: 'déploiement' };
      if (sb.decision) {
        box.appendChild(el('div', 'at-empty', 'Fichiers sensibles : changements ' + (sb.decision === 'acceptee' ? 'acceptés.' : 'refusés, état d’avant remis.') +
          (sb.non_restaures && sb.non_restaures.length ? ' Non restaurés : ' + sb.non_restaures.join(', ') + '.' : '')));
        return;
      }
      var w = el('div', 'at-alerte at-sensibles', '');
      w.appendChild(el('div', 't', 'Attention : ' + n + (n > 1 ? ' fichiers sensibles touchés' : ' fichier sensible touché') + ' par la construction'));
      w.appendChild(el('div', 'at-empty at-liste-fichiers', sb.fichiers.map(function (f) { return f.chemin + ' (' + etats[f.etat] + ', ' + types[f.type] + ')'; }).join('\n') + (n > sb.fichiers.length ? '\n…' : '')));
      w.appendChild(el('div', 'at-empty', 'Rien n’est bloqué. Accepte si ce changement est voulu ; refuse pour remettre ces fichiers dans leur état d’avant.'));
      box.appendChild(w);
      act(box, 'Accepter les fichiers sensibles', 'sensibles/accepter', pr);
      act(box, 'Refuser et remettre l’état d’avant', 'sensibles/refuser', pr, null, 'Remettre ' + (n > 1 ? 'ces ' + n + ' fichiers' : 'ce fichier') + ' dans leur état d’avant la construction ?');
    }
    // Relecture du diff par l'auditeur, sans le rapport du constructeur (avis, non bloquant).
    function appendRelecture(box, pr) {
      var rl = pr.relecture; var qui = rl.auditeur || 'l’auditeur';
      if (rl.statut === 'terminee' && rl.verdict) {
        var m = el('div', 'at-verdict', ''); m.setAttribute('data-verdict', rl.verdict);
        m.appendChild(el('div', 'at-fort', 'Relecture du diff par ' + qui + ' (sans le rapport du constructeur) : ' + rl.verdict));
        if (rl.resume) { m.appendChild(el('div', 'at-resume', rl.resume)); }
        (rl.remarques || []).forEach(function (r) {
          var d = el('div', 'at-empty at-remarque', '[' + r.id + '] (' + r.gravite + ')' + (r.fichier ? ' ' + r.fichier + ' : ' : ' ') + r.constat);
          d.setAttribute('data-gravite', String(r.gravite || '').toLowerCase());
          if (r.correctif) { d.appendChild(el('div', 'at-correctif', 'Correctif proposé : ' + r.correctif)); }
          m.appendChild(d);
        });
        box.appendChild(m);
      } else {
        box.appendChild(el('div', 'at-empty', 'Relecture du diff par ' + qui + ' ' + (rl.statut === 'echec' ? 'échouée' : 'non lancée') + (rl.motif ? ' : ' + rl.motif : '') + '.'));
      }
      if (rl.relancable) { act(box, 'Relancer la relecture du diff', 'relecture', pr); }
    }
    // Mission autonome (protocole v2.2) : lancement, suivi dans la conversation, arrêt, rapport de fin.
    var MST = { en_cours: 'Mission en cours', terminee: 'Mission terminée', arretee: 'Mission arrêtée', en_pause: 'Mission en pause', bloquee: 'Mission bloquée' };
    function liste(titre, items) { var d = el('div', 'at-rapport-bloc'); d.appendChild(el('div', 'at-fort', titre)); var ul = el('ul'); (items && items.length ? items : ['—']).forEach(function (t) { ul.appendChild(el('li', '', t)); }); d.appendChild(ul); return d; }
    function missionBlock(box, pr) {
      if (pr.espace !== 'autonome') { return; }
      var m = pr.mission || null, sec = el('div', 'at-mission'); box.appendChild(sec);
      // Une étape tourne hors mission : l'ancien rapport et « Relancer la mission » feraient croire à un arrêt. La carte dit seulement ce qui se passe.
      if ((pr.activite || /_en_cours$/.test(pr.etat || '')) && !(m && m.statut === 'en_cours')) {
        var dep = pr.debut ? new Date(pr.debut) : null;
        sec.appendChild(el('div', 'at-fort', LAB[pr.etat] || 'Étape en cours'));
        sec.appendChild(el('div', 'at-empty', (dep && !isNaN(dep) ? 'Commencé à ' + dep.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' }) + '. ' : '') + 'Mon Dev travaille : rien à relancer.'));
        return;
      }
      if (m) {
        sec.appendChild(el('div', 'at-fort', MST[m.statut] || m.statut));
        // Mission finie puis projet repris à la main : la carte le dit, l'ancien rapport ne passe plus pour l'état actuel.
        if (m.statut !== 'en_cours' && m.fin && pr.debut && String(pr.debut) > String(m.fin)) { sec.appendChild(el('div', 'at-empty', 'Ce résumé date de la mission. Le projet a été repris depuis : l’état actuel est plus haut dans la carte.')); }
        (m.journal || []).slice(-8).forEach(function (l) { sec.appendChild(el('div', 'at-empty', l.texte)); });
        if (m.statut === 'en_cours') { sec.appendChild(el('div', 'at-empty', 'Étapes : ' + (m.etapes || 0) + ' / ' + (m.budget || '?') + '. Le moteur avance seul, design compris (thème donné à la création).')); }
        if (m.statut === 'terminee' && (pr.modeEff === 'fullstack' || pr.modeEff === 'front')) {
          var lp = el('div', 'at-empty', 'Prototype temporaire sur Z12 Labs : '); sec.appendChild(lp);
          fetch('/api/projects/' + pr.id + '/prototype', { credentials: 'same-origin', cache: 'no-store' }).then(function (rr) { return rr.ok ? rr.json() : null; }).then(function (jj) {
            if (jj && jj.url) { var a = el('a', '', 'ouvrir le prototype'); a.href = jj.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; lp.appendChild(a); } else { lp.appendChild(document.createTextNode('pas encore disponible (voir l’aperçu à droite).')); }
          }).catch(function () { });
          sec.appendChild(el('div', 'at-empty', 'Juge-le là. GitHub et Vercel seulement après ta validation, à ta demande.'));
        }
        if (m.rapport && m.statut !== 'en_cours') {
          var r = m.rapport; var rp = el('div', 'at-rapport'); rp.appendChild(el('div', 'at-fort', 'Rapport de mission'));
          rp.appendChild(liste('Vérifié', r.verifie)); rp.appendChild(liste('Non vérifié', r.non_verifie));
          rp.appendChild(liste('Points faibles', r.points_faibles)); rp.appendChild(liste('À revoir', r.a_revoir)); sec.appendChild(rp);
        }
      }
      var zone = el('div', 'at-actions'); sec.appendChild(zone);
      function bouton(txt, chemin, conf) {
        var b = el('button', 'at-btn2 at-primaire', txt); b.type = 'button';
        b.addEventListener('click', function () {
          if (conf && !confirm(conf)) { return; } b.disabled = true;
          fetch('/api/turns/' + pr.id + '/' + chemin, { method: 'POST', credentials: 'same-origin' }).then(function (rr) {
            if (rr.status !== 202) { b.disabled = false; sec.appendChild(el('div', 'at-empty', rr.status === 409 ? 'Un tour est en cours, réessaie quand il est fini.' : 'Échec (' + rr.status + ').')); }
            else if (chemin === 'mission-stop') { sec.appendChild(el('div', 'at-empty', 'Arrêt demandé : il prend effet à la fin de l’étape en cours.')); }
            setTimeout(loadTurns, 1500);
          });
        });
        if (chemin === 'mission-stop') { b.setAttribute('data-libre', '1'); }
        zone.appendChild(b);
      }
      if (m && m.statut === 'en_cours') { box.missionActive = true; bouton('Arrêter la mission', 'mission-stop'); }
      else if (!(pr.etat === 'construit' && pr.phase === 'complet')) {
        bouton(m ? 'Relancer la mission' : 'Lancer la mission autonome', 'mission',
          'Ce clic vaut feu vert pour toute la mission : les étapes s’enchaînent seules et utilisent ton abonnement. Le design est choisi par l’expert front-end dans ton thème de couleurs. Elle s’arrête si une étape bloque, quand le budget d’étapes est atteint, ou quand tu l’arrêtes. Continuer ?');
      }
    }
    function actions(box) { if (!box.zoneActions) { box.zoneActions = el('div', 'at-actions'); box.appendChild(box.zoneActions); } return box.zoneActions; }
    function dirBlock(box, pr) {
      if (!((pr.phase === 'front1' || pr.phase === 'front1_choisi') && pr.etat === 'construit')) { return; }
      var sec = el('div', 'at-directions'); box.appendChild(sec);
      sec.appendChild(el('div', 't', 'Choisis ta direction'));
      var sel = pr.direction ? pr.direction - 1 : -1; var bts = [];
      var st = el('div', 'at-empty', pr.direction ? 'Choix actuel enregistré : Direction ' + pr.direction + '. Tu peux en changer.' : 'Clique une direction, puis « Valider mon choix ».');
      st.setAttribute('role', 'status');
      var vb = el('button', 'at-btn2 at-primaire', 'Valider mon choix'); vb.type = 'button'; vb.disabled = true;
      function paint() { bts.forEach(function (b, i) { b.setAttribute('aria-pressed', i === sel ? 'true' : 'false'); }); vb.disabled = sel < 0; }
      jget('/api/projects/' + pr.id + '/file?path=bac-a-sable/ui/directions.json').then(function (k) {
        var ds = null; try { ds = JSON.parse(k.content).directions; } catch (e) { ds = null; }
        if (!ds || !ds.length) { sec.insertBefore(el('div', 'at-empty', 'Les directions sont illisibles.'), st); return; }
        ds.forEach(function (d, i) {
          var b = el('button', 'at-btn2 at-direction', 'Direction ' + (i + 1) + ' : ' + (d.nom || d.titre || d.name || '')); b.type = 'button';
          b.addEventListener('click', function () { sel = i; paint(); vie('choix', b); });
          sec.insertBefore(b, st); bts.push(b);
        });
        paint();
      }).catch(function () { });
      sec.appendChild(st); sec.appendChild(vb);
      vb.addEventListener('click', function () {
        if (sel < 0) { return; }
        vb.disabled = true; st.textContent = 'Enregistrement en cours…';
        fetch('/api/turns/' + pr.id + '/direction', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ n: sel + 1 }) }).then(function (r) {
          if (r.status === 202) { st.textContent = 'Choix envoyé : Direction ' + (sel + 1) + '. Confirmation dans un instant…'; setTimeout(loadTurns, 1500); } else { st.textContent = 'Échec (' + r.status + '). Réessaie.'; vb.disabled = false; }
        }).catch(function () { st.textContent = 'Erreur réseau. Réessaie.'; vb.disabled = false; });
      });
      var vi = el('button', 'at-btn2', 'Voir les 3 directions en grand'); vi.type = 'button'; vi.addEventListener('click', function () { cur.pid = pr.id; show(Object.keys(views)[0]); allerVue('apercu'); }); sec.appendChild(vi);
    }
    function formatElapsed(seconds) {
      return Math.floor(seconds / 60) + ' min ' + (seconds % 60) + ' s';
    }
    function updateActivity(box, now) {
      var a = box.activite;
      if (!a) { return; }
      var elapsed = Math.max(0, Math.floor((now - Date.parse(a.depuis)) / 1000));
      box.querySelector('[data-chrono]').textContent = 'Temps écoulé : ' + formatElapsed(elapsed);
      box.querySelector('[data-retard]').textContent = elapsed > a.attendu_secondes ? 'Ça dure plus que prévu. Le travail continue.' : '';
    }
    function appendProofSummary(box, pr) {
      if (Array.isArray(pr.bilan)) {
        if (!pr.bilan.length) {
          box.appendChild(el('div', 'at-empty', pr.rapport_preuves === true
            ? 'Le rapport ne contient aucun résultat de preuve exploitable.'
            : "Les preuves n'ont pas pu démarrer."));
        }
        var liste = el('div', 'at-bilan');
        pr.bilan.forEach(function (b) {
          var texte = Bilan.ligne(b);
          if (!texte) { return; }
          var ligne = el('div', 'at-empty at-preuve', texte);
          ligne.setAttribute('data-statut', b.statut);
          liste.appendChild(ligne);
        });
        box.appendChild(liste);
      } else if (pr.etat === 'construction_echec') {
        box.appendChild(el('div', 'at-empty', 'Aucune preuve enregistrée. L’étape des preuves n’a pas été atteinte ou le projet est ancien.'));
      } else if (pr.etat === 'construit' && pr.phase === 'complet' && pr.modeEff === 'code') {
        box.appendChild(el('div', 'at-empty', 'Ancien projet Code sans bilan de preuves enregistré.'));
      }
    }
    function modeEditable(pr) {
      return pr.id === cur.pid && !newMode;
    }
    // File d'attente : les lots à venir, retirables même pendant une étape ; la raison si elle est arrêtée.
    function fileBlock(box, pr) {
      if (!Array.isArray(pr.file) || !pr.file.length) { return; }
      var z = el('div', 'at-file'); z.appendChild(el('div', 't', 'File d’attente (' + pr.file.length + ')'));
      if (pr.file_motif) { z.appendChild(el('div', 'at-empty at-fort', 'File arrêtée : ' + pr.file_motif)); }
      var ol = el('ol', 'at-file-lots');
      pr.file.forEach(function (l) {
        var li = el('li'); li.appendChild(el('span', null, l.texte));
        var b = el('button', 'at-btn2 at-petit', 'Retirer'); b.type = 'button'; b.setAttribute('data-libre', ''); b.setAttribute('aria-label', 'Retirer de la file : ' + l.texte);
        b.addEventListener('click', function () {
          if (!confirm('Retirer ce lot de la file ?\n\n' + l.texte)) { return; }
          b.disabled = true;
          fetch('/api/turns/' + pr.id + '/file-retirer', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lot: l.id }) }).then(function (r) {
            if (r.status !== 202) { b.disabled = r.status === 404; li.appendChild(el('span', 'at-empty', r.status === 404 ? ' Ce lot est déjà parti.' : ' Échec (' + r.status + ').')); }
            loadTurns();
          }).catch(function () { b.disabled = false; });
        });
        li.appendChild(b); ol.appendChild(li);
      });
      z.appendChild(ol); box.appendChild(z);
    }
    function renderCard(pr) {
      var running = !!pr.activite || /_en_cours$/.test(pr.etat);
      var box = el('article', 'at-msg at-sys at-carte');
      box.setAttribute('data-ton', tonDe(pr)); box.setAttribute('data-projet', pr.id); box.setAttribute('data-phase', String(phaseDe(pr)));
      box.running = running;
      box.modeWasEditable = modeEditable(pr);
      box.zipWasAdvertised = pr.zip_disponible === true;
      var tete = el('div', 'at-carte-tete');
      tete.appendChild(el('h3', 't at-carte-titre', pr.titre));
      tete.appendChild(el('span', 'at-pastille', PH[pr.phase] && pr.etat === 'construit' ? PH[pr.phase] : (LAB[pr.etat] || pr.etat)));
      box.appendChild(tete);
      if (pr.message) { box.appendChild(el('div', 'at-empty at-message', pr.message)); }
      // Conseil d'un échec passé : inutile, et trompeur, pendant qu'une nouvelle étape tourne.
      if (!pr.activite && !/_en_cours$/.test(pr.etat || '') && pr.diagnostic_echec && typeof pr.diagnostic_echec.action === 'string') {
        box.appendChild(el('div', 'at-empty', pr.diagnostic_echec.action));
      }
      if (pr.dernier_refus && typeof pr.dernier_refus.motif === 'string') {
        box.appendChild(el('div', 'at-empty', 'Dernier refus : ' + pr.dernier_refus.motif));
      }
      if (pr.activite) {
        var a = pr.activite;
        box.activite = a;
        var step = 'En cours · ' + a.nom_etape + ' · étape ' + a.numero + ' sur ' + a.sur;
        if (a.etape === 'correction') { step += ' · tour ' + a.tour + ' sur ' + a.tours_max; }
        box.appendChild(busyBar(step));
        var mes = el('div', 'at-mesures');
        mes.appendChild(el('div', 'at-empty', 'Durée estimée : ' + formatElapsed(a.attendu_secondes)));
        [['data-chrono', ''], ['data-retard', '']].forEach(function (item) {
          var node = el('div', 'at-empty', item[1]); node.setAttribute(item[0], '1'); mes.appendChild(node);
        });
        box.appendChild(mes);
        updateActivity(box, Date.now());
      } else if (running) {
        var ch = el('div', 'at-empty at-fort', ''); ch.setAttribute('data-chrono', '1'); box.appendChild(busyBar('Le modèle travaille…')); box.appendChild(ch);
      }
      fileBlock(box, pr);
      missionBlock(box, pr);
      if (/desactiv/.test(pr.message || '')) { box.appendChild(el('div', 'at-empty', 'Les appels au modèle sont fermés. Dis « Go » à Claude : il ouvre la fenêtre payante, puis tu cliques à nouveau.')); }
      if (pr.etat === 'plan_pret' || pr.etat === 'revue_desactivee' || pr.etat === 'pause' || pr.etat === 'revue_echec' || (pr.etat === 'revue_terminee' && pr.verdict === 'BLOCKED')) { act(box, 'Lancer la revue', 'review', pr); }
      if (pr.modeEff === 'fullstack' && !pr.contrat && (pr.etat === 'revue_terminee' || pr.etat === 'construction_echec')) { act(box, 'Définir le contrat front ↔ back', 'contrat', pr); }
      if (pr.etat === 'revue_terminee' && pr.modeEff !== 'code' && (pr.modeEff !== 'fullstack' || pr.contrat) && /^(APPROVE|REVISE)/i.test(pr.verdict || '') && !pr.variante) { act(box, 'Concevoir l’interface (expert front-end)', 'front', pr); }
      if (pr.etat === 'revue_terminee' && (pr.variante || (/^APPROVE/i.test(pr.verdict || '') && pr.approval))) { act(box, 'Construire la solution complète', 'build', pr); }
      if (pr.etat === 'revue_terminee' && /^REVISE/i.test(pr.verdict || '') && pr.remarques && pr.remarques.length) {
        var corrections = pr.tours_correction || 0;
        box.appendChild(el('div', 'at-empty at-compteur', 'Corrections : ' + corrections + '/2'));
        if (corrections < 2) { act(box, 'Corriger le plan (Claude)', 'resolve', pr); }
      }
      if ((pr.etat === 'revue_terminee' || pr.etat === 'construction_echec') && pr.verdict === 'REVISE' && pr.modeEff === 'code' &&
          pr.remarques && pr.remarques.length && pr.remarques.every(function (r) { return /^(low|medium)$/i.test(String(r.gravite || '').trim()); })) {
        var ids = pr.remarques.map(function (r) { return r.id; }).sort();
        var accepted = Array.isArray(pr.reserves_acceptees) ? pr.reserves_acceptees.slice().sort() : [];
        if (accepted.length === ids.length && ids.every(function (id, i) { return id === accepted[i]; })) {
          act(box, 'Relancer la construction (réserves déjà acceptées)', 'accept-build', pr, null,
              'La construction va être relancée, avec un appel au modèle. Continuer ?');
        } else {
          var reserves = pr.remarques.map(function (r) { return '[' + r.id + '] (' + r.gravite + ')'; }).join(', ');
          act(box, 'Construire en acceptant les réserves (' + pr.remarques.length + ')', 'accept-build', pr, null,
              "Le plan n'est pas approuvé. Les réserves suivantes seront ajoutées au plan, puis la construction démarre : " + reserves + '. Continuer ?');
        }
      } else if (pr.etat === 'construction_echec' && pr.variante) {
        act(box, 'Relancer la construction', 'build', pr);
      }
      dirBlock(box, pr);
      if (pr.phase === 'front1_choisi') { act(box, 'Construire les 2 variantes', 'front2', pr); }
      if (pr.phase === 'front2' && pr.etat === 'construit') {
        box.appendChild(el('div', 'at-empty', 'Regarde les variantes A et B dans l’aperçu à droite, puis choisis.'));
        var vo = el('button', 'at-btn2', 'Voir A et B'); vo.type = 'button'; vo.addEventListener('click', function () { cur.pid = pr.id; show('Aperçu'); allerVue('apercu'); }); actions(box).appendChild(vo);
        act(box, 'Garder A' + (pr.variante === 'A' ? ' ✓' : ''), 'choix', pr, { variante: 'A' });
        act(box, 'Garder B' + (pr.variante === 'B' ? ' ✓' : ''), 'choix', pr, { variante: 'B' });
        if (pr.variante) { act(box, 'Construire la solution complète', 'build', pr); }
        act(box, 'Refaire les 2 variantes', 'front2', pr);
      }
      if (pr.phase === 'complet' && pr.remarques_a_appliquer > 0 && !running && (pr.etat === 'revue_terminee' || pr.etat === 'construction_echec')) {
        box.appendChild(el('div', 'at-empty', 'Remarques ajoutées depuis la livraison : la modification repart avec une nouvelle revue et des compteurs neufs ; corrections du plan et construction s’enchaînent ensuite seules. Le prototype repart avec des données de démonstration neuves.'));
        act(box, 'Appliquer mes remarques', 'review', pr);
      }
      if (!running && (pr.etat === 'construction_echec' || (pr.etat === 'construit' && pr.phase === 'complet'))) {
        appendProofSummary(box, pr);
      }
      if (!running && pr.sensibles) { appendSensibles(box, pr); }
      if (!running && pr.relecture && pr.phase === 'complet' && pr.etat === 'construit') { appendRelecture(box, pr); }
      if (pr.phase === 'complet' && pr.etat === 'construit') {
        if (!Array.isArray(pr.bilan) && pr.modeEff !== 'code') {
          var bl = el('div', 'at-empty at-fort', 'Chargement du bilan…'); box.appendChild(bl);
          jget('/api/projects/' + pr.id + '/file?path=sorties/serveur-tests.json').then(function (k) { var b = null; try { b = JSON.parse(k.content); } catch (e) { b = null; } if (!b) { bl.textContent = 'Ancien projet sans bilan serveur enregistré.'; return; } bl.textContent = 'Serveur : ' + b.fichiers.length + ' fichiers · Tests : ' + b.pass + ' réussis sur ' + b.tests + (b.fail ? ' · ' + b.fail + ' en échec' : ' · 0 échec'); var fl = el('div', 'at-empty at-liste-fichiers', b.fichiers.join('\n')); box.appendChild(fl); }).catch(function () { bl.textContent = 'Ancien projet sans bilan serveur enregistré.'; });
        }
        var fin = el('div', 'at-empty at-fin', 'Construction terminée. Pour la modifier, écris une remarque dans la discussion ; sinon, crée un nouveau projet.'); fin.id = 'at-fin-' + pr.id;
        var vf = el('button', 'at-btn2 at-primaire', 'Voir les fichiers'); vf.type = 'button'; vf.addEventListener('click', function () { openProject(pr.id); allerVue('apercu'); }); actions(box).appendChild(vf);
        if (pr.zip_disponible === true && !running) {
          var zipPath = '/api/projects/' + encodeURIComponent(pr.id) + '/zip';
          jget(zipPath + '?controle=1').then(function (status) {
            if (!status || status.zip_disponible !== true || cards[pr.id] !== box || box.running) { return; }
            var download = el('a', 'at-btn2', 'Télécharger le zip');
            download.href = zipPath;
            actions(box).appendChild(download);
          }).catch(function () {});
        }
        if (pr.remarques_a_appliquer > 0 && !running) {
          var nr = pr.remarques_a_appliquer;
          box.appendChild(el('div', 'at-empty', nr + (nr > 1 ? ' remarques ajoutées' : ' remarque ajoutée') + ' depuis la livraison. Les données déjà enregistrées dans le prototype sont gardées.'));
          act(box, 'Appliquer mes remarques', 'review', pr);
        } else {
          var relance = el('button', 'at-btn2 at-discret', 'Relancer la construction'); relance.type = 'button';
          relance.disabled = true; relance.setAttribute('aria-describedby', fin.id);
          actions(box).appendChild(relance);
          box.appendChild(fin);
        }
      }
      if ((pr.modeEff === 'fullstack' || pr.modeEff === 'front') && pr.phase === 'complet' && pr.etat === 'construit' && !running && window.mondevPublication) {
        window.mondevPublication.carte(box, pr);
      }
      if (pr.mode) {
        var mw = el('div', 'at-mode-projet'); var ms2 = document.createElement('select'); ms2.id = 'at-mode-' + pr.id; ms2.setAttribute('aria-label', 'Mode du projet ' + pr.titre);
        [['auto', 'Auto'], ['code', 'Code'], ['front', 'Front-end'], ['fullstack', 'Full stack']].forEach(function (o) { var o2 = document.createElement('option'); o2.value = o[0]; o2.textContent = o[1]; ms2.appendChild(o2); });
        ms2.value = pr.mode;
        ms2.disabled = !box.modeWasEditable;
        ms2.addEventListener('change', function () {
          if (ms2.disabled || !modeEditable(pr)) { ms2.value = pr.mode; return; }
          ms2.disabled = true;
          fetch('/api/turns/' + pr.id + '/mode', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: ms2.value }) }).then(function (r) {
            if (r.status !== 202) { ms2.value = pr.mode; ms2.disabled = !modeEditable(pr); }
            setTimeout(loadTurns, 1500);
          }).catch(function () { ms2.value = pr.mode; ms2.disabled = !modeEditable(pr); });
        });
        var ml = el('label', 'at-mode-lab', 'Mode'); ml.htmlFor = ms2.id; mw.appendChild(ml); mw.appendChild(ms2);
        if (pr.mode === 'auto' && pr.modeEff) { mw.appendChild(document.createTextNode(' → détecté : ' + ({ code: 'Code', front: 'Front-end', fullstack: 'Full stack' }[pr.modeEff] || pr.modeEff))); }
        box.appendChild(mw);
      }
      if (pr.etat === 'construction_echec' && !box.hasBuildAction) {
        box.appendChild(el('div', 'at-empty', "Aucune relance n'est proposée. Crée un nouveau projet pour recommencer."));
      }
      if (box.zoneActions) { box.appendChild(box.zoneActions); }
      return box;
    }
    function renderSide(j) {
      var sg = JSON.stringify(j.projets.map(function (p) { return [p.id, p.titre, p.etat, p.phase]; })) + cur.pid;
      if (lb.__sig === sg) { return; } lb.__sig = sg; lb.textContent = '';
      var ul = el('ul', 'at-projets-liste');
      j.projets.slice().reverse().forEach(function (pr) {
        var li = el('li');
        var b = el('button', 'at-projet'); b.type = 'button';
        b.setAttribute('data-ton', tonDe(pr)); b.setAttribute('data-projet', pr.id);
        if (pr.id === cur.pid) { b.setAttribute('aria-current', 'true'); }
        if (VARIANTE === 'b') {
          // Anneau des étapes : sept crans autour d'un compteur (décor, la même information est dans le texte).
          var ip = phaseDe(pr); var an = el('span', 'at-anneau'); an.setAttribute('aria-hidden', 'true');
          PHASES.forEach(function (ph, k) { var cr = el('span', 'at-cran'); cr.style.setProperty('--k', k); cr.setAttribute('data-etat', k < ip ? 'fait' : k === ip ? 'courant' : 'a-venir'); an.appendChild(cr); });
          var anc = el('span', 'at-anneau-c'); anc.appendChild(el('b', '', String(ip + 1))); anc.appendChild(el('small', '', '/' + PHASES.length)); an.appendChild(anc);
          b.appendChild(an); b.setAttribute('data-phase', PHASES[ip] || '');
        }
        b.appendChild(el('span', 't', pr.titre));
        b.appendChild(el('span', 'at-sr', ' — '));
        b.appendChild(el('span', 'at-empty', PH[pr.phase] && pr.etat === 'construit' ? PH[pr.phase] : (LAB[pr.etat] || pr.etat)));
        b.addEventListener('click', function () { vie('avantProjet', b); openProject(pr.id); allerVue('fil'); vie('projet', pr.id); });
        li.appendChild(b); ul.appendChild(li);
      });
      lb.appendChild(ul);
    }
    function paintRail(j) {
      var pr = null; j.projets.forEach(function (p) { if (p.id === cur.pid) pr = p; });
      if (!pr) pr = j.projets[j.projets.length - 1];
      var idx = phaseDe(pr); var lis = frise.querySelectorAll('li');
      var sig = (pr ? pr.id + '|' + pr.etat + '|' + pr.phase : '') + '|' + idx;
      if (frise.__sig === sig) { return; }
      vie('avantFrise', repere);
      frise.__sig = sig; friseNom.textContent = pr ? pr.titre + ' — ' + (PHASES[idx] || '') : '';
      Array.prototype.forEach.call(lis, function (li, i) {
        li.setAttribute('data-etat', i < idx ? 'fait' : i === idx ? 'courant' : 'a-venir');
        if (i === idx) { li.setAttribute('aria-current', 'step'); li.appendChild(repere); } else { li.removeAttribute('aria-current'); }
      });
      root.setAttribute('data-ton', pr ? tonDe(pr) : 'attente');
      if (hero && pr) {
        heroProjet.textContent = pr.titre; heroEtape.textContent = PHASES[idx] || '';
        heroCompte.textContent = 'Étape ' + (idx + 1) + ' sur ' + PHASES.length;
        heroTon.textContent = PH[pr.phase] && pr.etat === 'construit' ? PH[pr.phase] : (LAB[pr.etat] || pr.etat);
        hero.setAttribute('data-ton', tonDe(pr));
      }
      vie('apresFrise', repere);
    }
    function renderCards(j) { updCtx();
      var list = j.projets.slice().reverse();
      list.forEach(function (pr, idx) {
        var running = !!pr.activite || /_en_cours$/.test(pr.etat);
        if (running) { if (!t0[pr.id]) { t0[pr.id] = Date.now(); } } else { delete t0[pr.id]; }
        if (pr.questions && pr.questions.length && !shownQ[pr.id]) { shownQ[pr.id] = 1; showQuestions(pr); }
        var vk = pr.id + '|' + pr.verdict + '|' + pr.resume;
        if (pr.etat === 'revue_terminee' && pr.verdict && !shown[vk]) { shown[vk] = 1; showVerdict(pr); }
        var existing = cards[pr.id];
        if (!(idx === 0 || running || pr.id === cur.pid || (existing && (existing.running || existing.modeWasEditable || existing.zipWasAdvertised)))) { return; }
        var sg = [modeEditable(pr), pr.zip_disponible === true, pr.etat, pr.phase, pr.message, JSON.stringify(pr.activite), JSON.stringify(pr.bilan), JSON.stringify(pr.diagnostic_echec), JSON.stringify(pr.sensibles), JSON.stringify(pr.relecture), pr.rapport_preuves, pr.dernier_refus && pr.dernier_refus.date, pr.dernier_refus && pr.dernier_refus.motif, pr.contrat, pr.verdict, pr.mode, pr.modeEff, pr.variante, pr.direction, JSON.stringify(pr.mission), pr.fin, pr.debut, JSON.stringify(pr.file), pr.file_motif].join('|');
        if (cards[pr.id] && cards[pr.id].sig === sg) { return; }
        var nb = renderCard(pr); nb.sig = sg;
        // Étape en cours : aucun bouton de la carte n'agit, sauf l'arrêt de la mission.
        if (nb.running) { nb.querySelectorAll('button:not([data-libre]),select,input,textarea').forEach(function (x) { x.disabled = true; }); }
        var avant = cards[pr.id];
        if (cards[pr.id] && cards[pr.id].parentNode) { cards[pr.id].parentNode.removeChild(cards[pr.id]); }
        msgs.appendChild(nb); cards[pr.id] = nb; msgs.scrollTop = msgs.scrollHeight;
        vie('carte', nb, avant);
      });
      paintRail(j);
      verrou();
    }
    function updateTurnsConnection(now) {
      var minutes = Math.max(0, Math.floor((now - lastTurnsResponse) / 60e3));
      var message = minutes >= 2 ? 'Le serveur ne répond plus depuis ' + minutes + ' min. Le travail peut continuer. Recharge la page.' : '';
      connectionLine.hidden = !message;
      if (connectionLine.textContent !== message) { connectionLine.textContent = message; }
    }
    function tick() {
      var anyRun = Object.keys(cards).some(function (id) { return cards[id] && cards[id].querySelector('[data-chrono]'); }); busyLine.style.display = anyRun ? 'block' : 'none';
      var now = Date.now();
      updateTurnsConnection(now);
      Object.keys(cards).forEach(function (id) {
        if (cards[id].activite) { updateActivity(cards[id], now); return; }
        var n = cards[id].querySelector('[data-chrono]'); if (n && t0[id]) { var s = Math.floor((now - t0[id]) / 1000); n.textContent = '⏳ Ça travaille : ' + Math.floor(s / 60) + ' min ' + (s % 60) + ' s depuis le lancement (suivi par cette page).'; } });
    }
    setInterval(function () { if (!root.isConnected) { return; } tick(); }, 1000);
    var aOuvrir = null; try { aOuvrir = sessionStorage.getItem('mondev.ouvrir'); sessionStorage.removeItem('mondev.ouvrir'); } catch (e) { }
    // Liste redemandée seulement si elle a changé (ETag, 304) ; rythme selon l'activité (23 déc. 2026 : 84 Ko toutes les 5 s).
    var etagTurns = null;
    function loadTurns() {
      var h = etagTurns ? { 'If-None-Match': etagTurns } : {};
      fetch('/api/turns', { credentials: 'same-origin', cache: 'no-store', headers: h }).then(function (r) {
        if (r.status === 304) { lastTurnsResponse = Date.now(); updateTurnsConnection(lastTurnsResponse); return null; }
        if (!r.ok) { return null; }
        etagTurns = r.headers.get('ETag');
        return r.json();
      }).then(function (j) {
        if (!j || !Array.isArray(j.projets)) { return; }
        j = Object.assign({}, j, { projets: j.projets.filter(dansEspace) });
        lastTurnsResponse = Date.now();
        updateTurnsConnection(lastTurnsResponse);
        if (!j.projets.length) { if (!lb.__sig) { lb.__sig = 'vide'; lb.appendChild(el('div', 'at-empty at-vide', 'Aucun projet pour le moment.')); friseNom.textContent = 'Aucun projet ouvert'; if (hero) { heroProjet.textContent = 'Aucun projet ouvert'; heroEtape.textContent = 'Prêt'; heroCompte.textContent = 'Écris une demande pour commencer'; heroTon.textContent = ''; } } lastJ = j; remplirDossiers(); return; }
        lastJ = j; renderSide(j); renderCards(j); remplirDossiers(); tick();
        if (aOuvrir) { var o = aOuvrir; aOuvrir = null; if (j.projets.some(function (p) { return p.id === o; })) { openProject(o); } }
      }).catch(function () { });
    }
    loadTurns();
    function loadCredit() {
      fetch('/api/credit', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        alerts.textContent = ''; if (pastille) { pastille.hidden = true; }
        if (!j || !j.connu) return;
        ['claude', 'chatgpt'].forEach(function (p) {
          var o = j[p]; if (!o || !o.epuise) return;
          var m = el('div', 'at-alerte'); m.setAttribute('role', 'alert');
          m.appendChild(el('div', 't', 'Crédit épuisé pour ' + NAMES[p] + ' — travail en pause'));
          var txt = 'Les tours qui utilisent ce modèle sont suspendus.';
          if (o.prochain_essai) { var d = new Date(o.prochain_essai); if (!isNaN(d.getTime())) txt += ' Nouvel essai automatique vers ' + d.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' }) + '.'; }
          m.appendChild(el('div', 'd', txt));
          var rt = el('button', 'at-btn2', 'Réessayer maintenant'); rt.type = 'button';
          rt.addEventListener('click', function () { rt.disabled = true; fetch('/api/credit/' + p + '/clear', { method: 'POST', credentials: 'same-origin' }).then(function () { setTimeout(loadCredit, 3000); }).catch(function () { rt.disabled = false; }); });
          var dt = el('a', 'at-btn2', 'Détail'); dt.href = '#/parametres/abonnements';
          var acts = el('div', 'at-actions'); acts.appendChild(rt); acts.appendChild(dt); m.appendChild(acts); alerts.appendChild(m); if (pastille) { pastille.hidden = false; }
        });
      }).catch(function () { alerts.textContent = ''; });
    }
    loadCredit();
    timer = setInterval(function () { if (!root.isConnected) { clearInterval(timer); timer = null; return; } loadCredit(); }, 30000);
    // 5 s quand un passage tourne, 20 s au repos, 60 s quand l'onglet est caché ; retour immédiat à l'onglet.
    function delaiTurns() {
      if (document.hidden) { return 60000; }
      var actif = lastJ && Array.isArray(lastJ.projets) && lastJ.projets.some(function (p) { return p.activite || /_en_cours$/.test(p.etat || '') || (p.mission && p.mission.statut === 'en_cours'); });
      return actif ? 5000 : 20000;
    }
    function boucleTurns() { setTimeout(function () { if (!root.isConnected) { return; } loadTurns(); boucleTurns(); }, delaiTurns()); }
    boucleTurns();
    function auRetour() { if (!root.isConnected) { document.removeEventListener('visibilitychange', auRetour); return; } if (!document.hidden) { loadTurns(); } }
    document.addEventListener('visibilitychange', auRetour);
    vie('monte', root, { msgs: msgs, frise: frise, repere: repere, barre: barre, indic: indic, tablist: tl });
  };
})();
