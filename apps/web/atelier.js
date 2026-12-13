(function () {
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  var css = 'main:has(.at){max-width:1500px}.at-msg,.at-in textarea,.at-in button{font-size:.95rem}.at{display:grid;grid-template-columns:260px minmax(0,1fr) minmax(0,1.1fr);gap:12px;height:calc(100vh - 130px);min-height:420px}' +
    '.at-col{background:var(--card);border:1px solid var(--line);border-radius:12px;display:flex;flex-direction:column;min-height:0;overflow:hidden}' +
    '.at-h{padding:10px 14px;border-bottom:1px solid var(--line);font-weight:600;display:flex;gap:8px;align-items:center}' +
    '.at-b{padding:12px 14px;overflow:auto;flex:1;min-height:0}' +
    '.at-msg{margin:0 0 10px;padding:10px 12px;border-radius:12px;max-width:92%;white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.at-me{background:var(--acc);color:#fff;margin-left:auto}' +
    '.at-sys{background:#f3f4f6;color:#374151}' +
    '.at-in{display:flex;gap:8px;padding:10px;border-top:1px solid var(--line)}' +
    '.at-in textarea{flex:1;resize:none;border:1px solid var(--line);border-radius:10px;padding:10px;font:inherit;min-height:44px;max-height:140px}' +
    '.at-tab{background:transparent;color:inherit;border:1px solid var(--line);padding:6px 12px;min-height:34px;font-size:.9rem}' +
    '.at-tab.on{background:var(--acc);color:#fff;border-color:var(--acc)}' +
    '.at-pre{margin:0;font-family:monospace;font-size:.85rem;white-space:pre-wrap;color:var(--mute)}' +
    '.at-btn2{background:transparent;color:var(--acc);border:1px solid var(--acc);min-height:34px;padding:6px 12px;font-size:.9rem;margin-right:6px;text-decoration:none;display:inline-block;border-radius:10px}' +
    '.at-empty{color:var(--mute);font-size:.92rem}' +
    '.at-tg{margin-left:auto;border:1px solid var(--line);background:transparent;color:inherit;border-radius:8px;width:34px;height:34px;cursor:pointer;font-size:1.2rem;line-height:1;padding:0}' + '.at-tg.r{margin-left:0;margin-right:6px}' + '@media(min-width:901px){.at{transition:grid-template-columns .2s}.at.nl{grid-template-columns:52px minmax(0,1fr) minmax(0,1.1fr)}.at.nr{grid-template-columns:260px minmax(0,1fr) 52px}.at.nl.nr{grid-template-columns:52px minmax(0,1fr) 52px}.at.nl>.at-col:nth-child(1) .at-b{display:none}.at.nl>.at-col:nth-child(1) .at-h{font-size:0;justify-content:center;padding:10px 6px}.at.nl>.at-col:nth-child(1) .at-tg{margin-left:0}.at.nr>.at-col:nth-child(3) .at-b{display:none}.at.nr>.at-col:nth-child(3) .at-h>button:not(.at-tg){display:none}.at.nr>.at-col:nth-child(3) .at-h{justify-content:center;padding:10px 6px}.at.nr>.at-col:nth-child(3) .at-tg{margin-right:0}}' + '@media(max-width:900px){.at{grid-template-columns:1fr;height:auto}.at-col{min-height:300px}}';
  var NAMES = { claude: 'Claude', chatgpt: 'Codex (ChatGPT)' };
  var timer = null;

  function tree(node, depth, out) {
    Object.keys(node).sort().forEach(function (k) {
      var v = node[k];
      out.appendChild(el('div', 'at-pre', '  '.repeat(depth) + (v && typeof v === 'object' ? k + '/' : k)));
      if (v && typeof v === 'object') tree(v, depth + 1, out);
    });
  }

  window.mondevAtelier = function (c) {
    if (timer) { clearInterval(timer); timer = null; }
    var st = document.createElement('style'); st.textContent = css; c.appendChild(st);
    c.appendChild(el('p', 'sub', 'Discute avec la boucle, suis les tours et vois le résultat à droite.'));
    var root = el('div', 'at'); c.appendChild(root);

    var left = el('div', 'at-col'); left.appendChild(el('div', 'at-h', 'Projets'));
    var lb = el('div', 'at-b'); left.appendChild(lb);

    var mid = el('div', 'at-col'); mid.appendChild(el('div', 'at-h', 'Discussion'));
    var alerts = el('div', 'at-b'); alerts.style.flex = '0 0 auto'; alerts.style.padding = '0 14px'; mid.appendChild(alerts);
    var msgs = el('div', 'at-b');
    msgs.appendChild(el('div', 'at-msg at-sys', 'Bonjour. Décris ce que tu veux construire. Ton message devient un projet avec un plan ; tu lances ensuite la revue, un tour à la fois.'));
    mid.appendChild(msgs);
    var inp = el('div', 'at-in'); var ta = el('textarea'); ta.placeholder = 'Attribue une tâche ou pose une question'; ta.rows = 2; ta.maxLength = 4000;
    var send = el('button', '', 'Envoyer'); inp.appendChild(ta); inp.appendChild(send); mid.appendChild(inp);
var mrow = el('div', ''); mrow.style.cssText = 'padding:4px 12px 10px;font-size:13px;color:#444'; var msel = document.createElement('select'); msel.style.cssText = 'margin-left:6px;padding:4px 8px;border:1px solid #bbb;border-radius:8px;background:#fff;color:#111'; [['auto', 'Auto'], ['code', 'Code'], ['front', 'Front-end'], ['fullstack', 'Full stack']].forEach(function (o) { var op0 = document.createElement('option'); op0.value = o[0]; op0.textContent = o[1]; msel.appendChild(op0); }); try { msel.value = localStorage.getItem('at-mode') || 'auto'; } catch (e) { } msel.addEventListener('change', function () { try { localStorage.setItem('at-mode', msel.value); } catch (e) { } }); mrow.appendChild(document.createTextNode('Mode')); mrow.appendChild(msel); mid.appendChild(mrow);
    var newMode = false;
var ctx = document.createElement("div"); ctx.style.cssText = "margin-top:6px;font-size:13px"; mrow.appendChild(ctx);
var nbt = document.createElement("button"); nbt.style.cssText = "margin-left:8px;padding:2px 10px;border:1px solid #888;border-radius:999px;background:#fff;color:#111;cursor:pointer";
function updCtx() {
var t = ""; if (cur.pid && lastJ) { lastJ.projets.forEach(function (p) { if (p.id === cur.pid) { t = p.titre; } }); }
ctx.textContent = "";
if (cur.pid && !newMode) { ctx.appendChild(document.createTextNode("Tu écris dans le projet ouvert : " + t)); nbt.textContent = "Nouveau projet"; ctx.appendChild(nbt); }
else if (cur.pid) { ctx.appendChild(document.createTextNode("Nouvelle demande : elle crée un projet. ")); nbt.textContent = "Revenir au projet ouvert"; ctx.appendChild(nbt); }
else { ctx.appendChild(document.createTextNode("Nouvelle demande : elle crée un projet.")); }
}
nbt.addEventListener("click", function () { newMode = !newMode; if (lastJ) { renderCards(lastJ); } else { updCtx(); } });
function busyBar(txt) {
if (!document.getElementById("md-anim")) { var st0 = document.createElement("style"); st0.id = "md-anim"; st0.textContent = "@keyframes mdp{0%,80%,100%{opacity:.2;transform:scale(.7)}40%{opacity:1;transform:scale(1)}}@keyframes mdb{0%{left:-35%}100%{left:100%}}"; document.head.appendChild(st0); }
var w = el("div", ""); w.style.cssText = "margin:6px 0";
var l = el("div", ""); l.style.cssText = "display:flex;align-items:center;gap:8px;font-weight:600;font-size:14px";
var d = el("span", ""); d.style.cssText = "display:inline-flex;gap:4px";
for (var i = 0; i < 3; i++) { var p = el("span", ""); p.style.cssText = "width:8px;height:8px;border-radius:50%;background:var(--acc,#2255cc);display:inline-block;animation:mdp 1.2s infinite ease-in-out;animation-delay:" + (i * 0.2) + "s"; d.appendChild(p); }
l.appendChild(d); l.appendChild(document.createTextNode(txt || "Le modèle travaille…"));
var bar = el("div", ""); bar.style.cssText = "position:relative;height:4px;margin-top:6px;border-radius:4px;background:rgba(128,128,128,.25);overflow:hidden";
var fl = el("div", ""); fl.style.cssText = "position:absolute;top:0;height:100%;width:35%;border-radius:4px;background:var(--acc,#2255cc);animation:mdb 1.6s infinite linear"; bar.appendChild(fl);
w.appendChild(l); w.appendChild(bar); return w;
}
var busyLine = busyBar("Le modèle travaille sur un tour…"); busyLine.style.display = "none"; mrow.appendChild(busyLine);
var connectionLine = el('div', 'at-empty', '');
connectionLine.setAttribute('role', 'status');
connectionLine.hidden = true;
mrow.appendChild(connectionLine);
var lastTurnsResponse = Date.now();
function post() {
      var v = ta.value.trim(); if (!v) return; var tgt = (cur.pid && !newMode) ? cur.pid : null;
      send.disabled = true;
      msgs.appendChild(el('div', 'at-msg at-me', v));
      fetch(tgt ? '/api/turns/' + tgt + '/note' : '/api/turns/plan', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(tgt ? { text: v } : { text: v, mode: msel.value }) }).then(function (r) {
        msgs.appendChild(el('div', 'at-msg at-sys', r.status === 202 && tgt ? "✓ Remarque ajoutée au plan du projet ouvert. Rien de payant ne tourne. Pour une autre demande, clique Nouveau projet." : r.status === 202 ? 'Projet cr\u00e9\u00e9 : le plan est pr\u00eat. Clique sur \u00ab Lancer la revue \u00bb juste en dessous.' : r.status === 409 ? 'Une demande est d\u00e9j\u00e0 en cours, r\u00e9essaie dans un instant.' : 'La demande n\u2019a pas pu \u00eatre enregistr\u00e9e.'));
        if (r.status === 202) { ta.value = ''; setTimeout(loadTurns, 2500); }
        send.disabled = false; msgs.scrollTop = msgs.scrollHeight;
      }).catch(function () { msgs.appendChild(el('div', 'at-msg at-sys', 'Erreur r\u00e9seau.')); send.disabled = false; });
    }
    send.addEventListener('click', post);
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); post(); } });

    var right = el('div', 'at-col'); var rh = el('div', 'at-h'); right.appendChild(rh);
    var rb = el('div', 'at-b'); right.appendChild(rb);
    var sd = {}; try { sd = JSON.parse(localStorage.getItem('at-side') || '{}') || {}; } catch (e) { sd = {}; }
    var tgs = [];
    function mkTg(side, hdr, first) {
      var bt = el('button', first ? 'at-tg r' : 'at-tg', ''); bt.type = 'button';
      function paint() { var c = side === 'l' ? sd.l : sd.r; root.classList.toggle(side === 'l' ? 'nl' : 'nr', !!c); bt.textContent = ((side === 'l') === !c) ? '‹' : '›'; var lab = (side === 'l' ? 'Projets : ' : 'Apercu : ') + (c ? 'deplier' : 'replier'); bt.setAttribute('aria-label', lab); bt.title = lab; }
      bt.addEventListener('click', function () { sd[side] = sd[side] ? 0 : 1; try { localStorage.setItem('at-side', JSON.stringify(sd)); } catch (e) {} tgs.forEach(function (f) { f(); }); });
      tgs.push(paint); if (first) { hdr.insertBefore(bt, hdr.firstChild); } else { hdr.appendChild(bt); } paint();
    }
    mkTg('l', left.firstChild, false); mkTg('r', rh, true);

    var views = {
      'Aperçu': function () { var f = document.createElement('iframe'); f.setAttribute('sandbox', ''); f.title = 'Aperçu'; f.style.cssText = 'width:100%;height:100%;border:0;display:none'; var p = el('div', 'at-empty', 'Aucun aperçu : rien n’a encore été construit.'); var w = el('div'); w.style.height = '100%'; w.appendChild(p); w.appendChild(f); return w; },
      'Code': function () { return el('div', 'at-empty', 'Aucun fichier ouvert. Le code produit par la boucle s’affichera ici.'); },
      'Fichiers': function () { var w = el('div'); var t = {}; if (Object.keys(t).length) tree(t, 0, w); else w.appendChild(el('div', 'at-empty', 'L’arborescence du projet s’affichera ici.')); return w; }
    };
    var cur = { pid: null, files: [], open: null, content: '' };
    function jget(u) { return fetch(u, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }); }
    function openFile(p) { jget('/api/projects/' + cur.pid + '/file?path=' + encodeURIComponent(p)).then(function (j) { cur.open = p; cur.content = j ? j.content : '(fichier illisible)'; show('Code'); }); }
    function openProject(id) { cur.pid = id; newMode = false; cur.open = null; updCtx(); if (lastJ) { renderSide(lastJ); renderCards(lastJ); } jget('/api/projects/' + id + '/files').then(function (j) { cur.files = j && j.files ? j.files : []; show('Fichiers'); }); }
    views['Code'] = function () { var w = el('div', ''); if (!cur.open) { w.appendChild(el('div', 'at-empty', 'Aucun fichier ouvert. Choisis-en un dans Fichiers.')); return w; } w.appendChild(el('div', 't', cur.open)); var pre = el('pre', '', cur.content); pre.style.cssText = 'white-space:pre-wrap;font-size:12px;overflow:auto;margin:6px 0 0'; w.appendChild(pre); return w; };
    views['Fichiers'] = function () { var w = el('div', ''); if (!cur.pid) { w.appendChild(el('div', 'at-empty', 'Ouvre un projet dans la liste de gauche.')); return w; } if (!cur.files.length) { w.appendChild(el('div', 'at-empty', 'Dossier vide.')); return w; } cur.files.forEach(function (p) { var b = el('button', 'at-btn2', p); b.style.cssText = 'display:block;margin:2px 0;text-align:left'; b.addEventListener('click', function () { openFile(p); }); w.appendChild(b); }); return w; };
    views['Aperçu'] = function () { var w = el('div', ''); if (!cur.pid) { w.appendChild(el('div', 'at-empty', 'Aucun aperçu : ouvre un projet construit.')); return w; } var pid = cur.pid; var f = el('iframe', ''); f.setAttribute('sandbox', 'allow-scripts'); f.style.cssText = 'width:100%;height:70vh;border:1px solid #ddd;border-radius:8px;background:#fff'; var bar = document.createElement('div'); bar.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px'; w.appendChild(bar);
      // Prototype vivant (Full stack) : vrai front + vrai back-end + vraie base, sur une autre origine.
      var vivant = null; var vide = null;
      function montrerCadre() { if (vivant) { vivant.box.style.display = 'none'; vivant.btn.style.fontWeight = ''; } f.style.display = 'block'; }
      jget('/api/projects/' + pid + '/prototype').then(function (k) {
        var url = k && Bilan.urlPrototype(k.url, pid);
        if (!url || cur.pid !== pid || !w.isConnected) { return; }
        var pb = document.createElement('button'); pb.type = 'button'; pb.textContent = 'Prototype vivant (front + back-end)';
        pb.style.cssText = 'display:inline-block;padding:8px 16px;border:2px solid var(--acc,#2457d6);border-radius:999px;background:#fff;color:#111;cursor:pointer;font-size:15px';
        bar.insertBefore(pb, bar.firstChild);
        var box = el('div', ''); var lf = document.createElement('iframe');
        lf.setAttribute('sandbox', 'allow-scripts allow-forms allow-same-origin allow-popups allow-modals');
        lf.title = 'Prototype vivant'; lf.src = url;
        lf.style.cssText = 'width:100%;height:70vh;border:1px solid #ddd;border-radius:8px;background:#fff';
        var lien = el('a', 'at-btn2', 'Ouvrir dans un nouvel onglet'); lien.href = url; lien.target = '_blank'; lien.rel = 'noopener noreferrer'; lien.style.marginBottom = '8px';
        box.appendChild(lien); box.appendChild(lf); w.insertBefore(box, f);
        vivant = { box: box, btn: pb };
        function montrerVivant() { f.style.display = 'none'; if (vide) { vide.style.display = 'none'; } box.style.display = 'block'; pb.style.fontWeight = '700'; }
        pb.addEventListener('click', montrerVivant);
        montrerVivant();
      }, function () {});
      [['Sobre','variante-sobre.html'],['Audacieuse','variante-audacieuse.html'],['Chaleureuse','variante-chaleureuse.html'],['A','variante-a.html'],['B','variante-b.html'],['Directions','references/ui/directions.html'],['Directions (ancien)','references/infolettre/directions.html']].forEach(function (v) { var b = document.createElement('button'); b.textContent = v[0]; b.style.cssText = 'display:none;padding:8px 16px;border:1px solid #888;border-radius:999px;background:#fff;color:#111;cursor:pointer;font-size:15px'; bar.appendChild(b); jget('/api/projects/' + pid + '/file?path=' + v[1]).then(function (k) { if (k && k.content) { b.style.display = 'inline-block'; b.onclick = function () { montrerCadre(); f.srcdoc = Apercu.preparer(k.content); }; } }, function () {}); }); jget('/api/projects/' + pid + '/file?path=index.html').then(function (j) { if (j && j.content) { f.srcdoc = Apercu.preparer(j.content); var b = document.createElement('button'); b.textContent = 'index.html'; b.style.cssText = 'display:inline-block;padding:8px 16px;border:1px solid #888;border-radius:999px;background:#fff;color:#111;cursor:pointer;font-size:15px'; b.onclick = function () { montrerCadre(); f.srcdoc = Apercu.preparer(j.content); }; bar.appendChild(b); } else if (!vivant) { f.style.display = 'none'; vide = el('div', 'at-empty', 'Aucun aperçu : rien n’a encore été construit.'); w.appendChild(vide); } }); w.appendChild(f); return w; };
    var shown = {}; var shownQ = {};
    function showQuestions(pr) {
      var m = el('div', 'at-msg at-sys', '');
      m.appendChild(el('div', 't', 'Pour « ' + pr.titre + ' » : quelques choix pour que la revue ne bloque pas'));
      var pick = pr.questions.map(function () { return null; });
      pr.questions.forEach(function (q, qi) {
        m.appendChild(el('div', 'at-empty', q.q));
        var row = el('div', '', ''); row.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px';
        var bs = q.options.map(function (o, oi) {
          var bt = el('button', 'at-btn2', o + (oi === q.defaut ? ' (recommandé)' : '')); bt.type = 'button';
          bt.addEventListener('click', function () { pick[qi] = oi; bs.forEach(function (x, xi) { x.style.background = xi === oi ? 'var(--line)' : ''; x.style.fontWeight = xi === oi ? '700' : ''; }); });
          row.appendChild(bt); return bt;
        });
        m.appendChild(row);
      });
      var ok = el('button', 'at-btn2', 'Valider mes choix'); var auto = el('button', 'at-btn2', 'Je ne sais pas, décide pour moi'); auto.style.marginLeft = '6px';
      function send(answers) {
        ok.disabled = true; auto.disabled = true;
        fetch('/api/turns/' + pr.id + '/clarify', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers: answers }) }).then(function (r) {
          var rc = answers.map(function (a, i) { var q = pr.questions[i]; return q.options[a == null ? (q.defaut || 0) : a]; }).join(' · '); m.appendChild(el('div', 'at-msg at-sys', r.status === 202 ? '✓ Choix enregistrés dans le plan : ' + rc + (pr.phase === 'front1' ? '. Rien ne tourne encore. Prochaine étape : clique « Construire les 2 variantes » juste en dessous (ce tour utilise ton abonnement).' : '. Prochaine étape : clique « Lancer la revue » juste en dessous.') : 'Echec (' + r.status + '). Reessaie dans quelques secondes.')); if (r.status !== 202) { ok.disabled = false; auto.disabled = false; } else { ok.style.opacity = '.5'; auto.style.opacity = '.5'; }
          setTimeout(loadTurns, 2500);
        });
      }
      ok.addEventListener('click', function () { send(pick); });
      auto.addEventListener('click', function () { send(pick.map(function () { return null; })); });
      m.appendChild(ok); m.appendChild(auto);
      msgs.appendChild(m); msgs.scrollTop = msgs.scrollHeight;
    }
    function showVerdict(pr) {
      var m = el('div', 'at-msg at-sys', '');
      m.appendChild(el('div', 't', 'Revue de « ' + pr.titre + ' » — verdict : ' + pr.verdict));
      if (pr.resume) m.appendChild(el('div', '', pr.resume));
      (pr.remarques || []).forEach(function (r) {
        var d = el('div', 'at-empty', '[' + r.id + '] (' + r.gravite + ') ' + r.constat);
        d.appendChild(el('div', '', 'Correctif proposé : ' + r.correctif));
        m.appendChild(d);
      });
      if (pr.remarques && pr.remarques.length) {
        var ap = el('button', 'at-btn2', 'Appliquer au plan'); ap.style.marginTop = '6px';
        ap.addEventListener('click', function () {
          ap.disabled = true;
          fetch('/api/turns/' + pr.id + '/apply', { method: 'POST', credentials: 'same-origin' }).then(function (r) {
            m.appendChild(el('div', 'at-empty', r.status === 202 ? 'Plan en cours de correction…' : 'Impossible pour le moment.'));
            setTimeout(loadTurns, 2500);
          });
        });
        m.appendChild(ap);
      }
      msgs.appendChild(m); msgs.scrollTop = msgs.scrollHeight;
    }
    var btns = {};
    function show(name) { rb.textContent = ''; rb.appendChild(views[name]()); Object.keys(btns).forEach(function (k) { btns[k].className = 'at-tab' + (k === name ? ' on' : ''); }); }
    Object.keys(views).forEach(function (k) { var b = el('button', 'at-tab', k); b.addEventListener('click', function () { show(k); }); btns[k] = b; rh.appendChild(b); });
    show('Aperçu');

    root.appendChild(left); root.appendChild(mid); root.appendChild(right);


    var LAB = { plan_pret: 'Plan pr\u00eat', revue_desactivee: 'Revue d\u00e9sactiv\u00e9e', pause: 'En pause (cr\u00e9dit)', revue_en_cours: 'Revue en cours', correction_en_cours: 'Correction en cours', correction_echec: 'Correction en erreur', revue_terminee: 'Revue termin\u00e9e', revue_echec: 'Revue \u00e9chou\u00e9e', construction_en_cours: 'Construction en cours', construit: 'Construit', construction_echec: 'Construction \u00e9chou\u00e9e' };
    var cards = {}; var t0 = {}; var lastJ = null;
var PH = { front1: 'Choix de direction', front1_choisi: 'Direction choisie', complet: 'Solution construite', front2: 'Variantes prêtes' };
function act(box, label, path, pr, body, confirmation) {
var b = el('button', 'at-btn2', label); b.style.marginTop = '6px';
b.disabled = box.running && ['resolve', 'build', 'accept-build', 'front2'].includes(path);
b.addEventListener('click', function () {
if (b.disabled) { return; }
if (confirmation && !confirm(confirmation)) { return; }
var bs = box.querySelectorAll('button'); var previous = Array.from(bs, function (button) { return button.disabled; }); for (var i = 0; i < bs.length; i++) { bs[i].disabled = true; }
var o = { method: 'POST', credentials: 'same-origin' };
if (body) { o.headers = { 'Content-Type': 'application/json' }; o.body = JSON.stringify(body); }
fetch('/api/turns/' + pr.id + '/' + path, o).then(function (r) { if (r.status !== 202) { box.appendChild(el('div', 'at-empty', path === 'resolve' && r.status === 403 ? 'Correction désactivée : les appels au modèle sont fermés.' : 'Échec (' + r.status + '). Réessaie dans un instant.')); for (var i = 0; i < bs.length; i++) { bs[i].disabled = previous[i]; } } setTimeout(loadTurns, 1500); });
});
box.appendChild(b);
if (path === 'build' || path === 'accept-build' || path === 'front2') { box.hasBuildAction = true; }
return b;
}
function dirBlock(box, pr) {
if (!((pr.phase === "front1" || pr.phase === "front1_choisi") && pr.etat === "construit")) { return; }
var sec = el("div", ""); sec.style.cssText = "margin-top:8px"; box.appendChild(sec);
sec.appendChild(el("div", "t", "Choisis ta direction"));
var sel = pr.direction ? pr.direction - 1 : -1; var bts = [];
var st = el("div", "at-empty", pr.direction ? "Choix actuel enregistré : Direction " + pr.direction + ". Tu peux en changer." : "Clique une direction, puis « Valider mon choix ».");
var vb = el("button", "at-btn2", "Valider mon choix"); vb.style.marginTop = "6px"; vb.disabled = true;
function paint() { bts.forEach(function (b, i) { b.style.background = i === sel ? "var(--line)" : ""; b.style.fontWeight = i === sel ? "700" : ""; b.style.outline = i === sel ? "2px solid var(--acc)" : ""; }); vb.disabled = sel < 0; }
jget("/api/projects/" + pr.id + "/file?path=bac-a-sable/ui/directions.json").then(function (k) {
var ds = null; try { ds = JSON.parse(k.content).directions; } catch (e) { ds = null; }
if (!ds || !ds.length) { sec.insertBefore(el("div", "at-empty", "Les directions sont illisibles."), st); return; }
ds.forEach(function (d, i) {
var b = el("button", "at-btn2", "Direction " + (i + 1) + " : " + (d.nom || d.titre || d.name || ""));
b.style.cssText = "display:block;margin:4px 0;text-align:left;width:100%";
b.addEventListener("click", function () { sel = i; paint(); });
sec.insertBefore(b, st); bts.push(b);
});
paint();
}).catch(function () { });
sec.appendChild(st); sec.appendChild(vb);
vb.addEventListener("click", function () {
if (sel < 0) { return; }
vb.disabled = true; st.textContent = "Enregistrement en cours…";
fetch("/api/turns/" + pr.id + "/direction", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ n: sel + 1 }) }).then(function (r) {
if (r.status === 202) { st.textContent = "Choix envoyé : Direction " + (sel + 1) + ". Confirmation dans un instant…"; setTimeout(loadTurns, 1500); } else { st.textContent = "Échec (" + r.status + "). Réessaie."; vb.disabled = false; }
}).catch(function () { st.textContent = "Erreur réseau. Réessaie."; vb.disabled = false; });
});
var vi = el("button", "at-btn2", "Voir les 3 directions en grand"); vi.style.marginTop = "6px"; vi.addEventListener("click", function () { cur.pid = pr.id; show(Object.keys(views)[0]); }); sec.appendChild(vi);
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
pr.bilan.forEach(function (b) {
var texte = Bilan.ligne(b);
if (texte) { box.appendChild(el('div', 'at-empty', texte)); }
});
} else if (pr.etat === 'construction_echec') {
box.appendChild(el('div', 'at-empty', 'Aucune preuve enregistrée. L’étape des preuves n’a pas été atteinte ou le projet est ancien.'));
} else if (pr.etat === 'construit' && pr.phase === 'complet' && pr.modeEff === 'code') {
box.appendChild(el('div', 'at-empty', 'Ancien projet Code sans bilan de preuves enregistré.'));
}
}
function modeEditable(pr) {
return pr.id === cur.pid && !newMode;
}
function renderCard(pr) {
var running = !!pr.activite || /_en_cours$/.test(pr.etat);
var box = el('div', 'at-msg at-sys'); box.style.maxWidth = '100%'; box.style.borderLeft = '4px solid var(--acc)';
box.running = running;
box.modeWasEditable = modeEditable(pr);
box.zipWasAdvertised = pr.zip_disponible === true;
box.appendChild(el('div', 't', pr.titre));
box.appendChild(el('div', 'at-empty', (PH[pr.phase] && pr.etat === 'construit' ? PH[pr.phase] : (LAB[pr.etat] || pr.etat)) + (pr.message ? ' — ' + pr.message : '')));
if (pr.diagnostic_echec && typeof pr.diagnostic_echec.action === 'string') {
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
box.appendChild(el('div', 'at-empty', 'Durée estimée : ' + formatElapsed(a.attendu_secondes)));
[['data-chrono', ''], ['data-retard', '']].forEach(function (item) {
var node = el('div', 'at-empty', item[1]); node.setAttribute(item[0], '1'); box.appendChild(node);
});
updateActivity(box, Date.now());
} else if (running) {
var ch = el('div', 'at-empty', ''); ch.setAttribute('data-chrono', '1'); ch.style.fontWeight = '600'; box.appendChild(busyBar('Le modèle travaille…')); box.appendChild(ch);
}
if (/desactiv/.test(pr.message || '')) { box.appendChild(el('div', 'at-empty', 'Les appels au modèle sont fermés. Dis « Go » à Claude : il ouvre la fenêtre payante, puis tu cliques à nouveau.')); }
if (pr.etat === 'plan_pret' || pr.etat === 'revue_desactivee' || pr.etat === 'pause' || pr.etat === 'revue_echec' || (pr.etat === 'revue_terminee' && pr.verdict === 'BLOCKED')) { act(box, 'Lancer la revue', 'review', pr); }
if (pr.modeEff === 'fullstack' && !pr.contrat && (pr.etat === 'revue_terminee' || pr.etat === 'construction_echec')) { act(box, 'Définir le contrat front ↔ back', 'contrat', pr); }
if (pr.etat === 'revue_terminee' && pr.modeEff !== 'code' && (pr.modeEff !== 'fullstack' || pr.contrat) && /^(APPROVE|REVISE)/i.test(pr.verdict || '') && !pr.variante) { act(box, 'Concevoir l’interface (expert front-end)', 'front', pr); }
if (pr.etat === 'revue_terminee' && (pr.variante || (/^APPROVE/i.test(pr.verdict || '') && pr.approval))) { act(box, 'Construire la solution complète', 'build', pr); }
if (pr.etat === 'revue_terminee' && /^REVISE/i.test(pr.verdict || '') && pr.remarques && pr.remarques.length) {
var corrections = pr.tours_correction || 0;
box.appendChild(el('div', 'at-empty', 'Corrections : ' + corrections + '/2'));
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
    "Le plan n'est pas approuvé. Les réserves suivantes seront ajoutées au plan, puis la construction démarre : " + reserves + ". Continuer ?");
}
} else if (pr.etat === 'construction_echec' && pr.variante) {
act(box, 'Relancer la construction', 'build', pr);
}
dirBlock(box, pr);
if (pr.phase === 'front1_choisi') { act(box, 'Construire les 2 variantes', 'front2', pr); }
if (pr.phase === 'front2' && pr.etat === 'construit') {
box.appendChild(el('div', 'at-empty', 'Regarde les variantes A et B dans l’aperçu à droite, puis choisis.'));
var vo = el('button', 'at-btn2', 'Voir A et B'); vo.style.marginTop = '6px'; vo.addEventListener('click', function () { cur.pid = pr.id; show('Aperçu'); }); box.appendChild(vo);
act(box, 'Garder A' + (pr.variante === 'A' ? ' ✓' : ''), 'choix', pr, { variante: 'A' });
act(box, 'Garder B' + (pr.variante === 'B' ? ' ✓' : ''), 'choix', pr, { variante: 'B' });
if (pr.variante) { act(box, 'Construire la solution complète', 'build', pr); }
act(box, 'Refaire les 2 variantes', 'front2', pr);
}
if (pr.phase === 'complet' && pr.remarques_a_appliquer > 0 && !running && (pr.etat === 'revue_terminee' || pr.etat === 'construction_echec')) {
box.appendChild(el('div', 'at-empty', 'Remarques ajoutées depuis la livraison : la modification repart avec une nouvelle revue et des compteurs neufs. Les données du prototype sont gardées.'));
act(box, 'Appliquer mes remarques', 'review', pr);
}
if (!running && (pr.etat === 'construction_echec' || (pr.etat === 'construit' && pr.phase === 'complet'))) {
appendProofSummary(box, pr);
}
if (pr.phase === 'complet' && pr.etat === 'construit') {
if (!Array.isArray(pr.bilan) && pr.modeEff !== 'code') {
var bl = el('div', 'at-empty', 'Chargement du bilan\u2026'); bl.style.fontWeight = '600'; box.appendChild(bl);
jget('/api/projects/' + pr.id + '/file?path=sorties/serveur-tests.json').then(function (k) { var b = null; try { b = JSON.parse(k.content); } catch (e) { b = null; } if (!b) { bl.textContent = 'Ancien projet sans bilan serveur enregistré.'; return; } bl.textContent = 'Serveur : ' + b.fichiers.length + ' fichiers \u00b7 Tests : ' + b.pass + ' r\u00e9ussis sur ' + b.tests + (b.fail ? ' \u00b7 ' + b.fail + ' en \u00e9chec' : ' \u00b7 0 \u00e9chec'); var fl = el('div', 'at-empty', b.fichiers.join('\n')); fl.style.cssText = 'white-space:pre-wrap;font-size:12px;max-height:150px;overflow:auto;margin-top:4px'; box.appendChild(fl); }).catch(function () { bl.textContent = 'Ancien projet sans bilan serveur enregistré.'; });
}
var vf = el('button', 'at-btn2', 'Voir les fichiers'); vf.style.marginTop = '6px'; vf.addEventListener('click', function () { openProject(pr.id); }); box.appendChild(vf);
if (pr.zip_disponible === true && !running) {
var zipPath = '/api/projects/' + encodeURIComponent(pr.id) + '/zip';
jget(zipPath + '?controle=1').then(function (status) {
if (!status || status.zip_disponible !== true || cards[pr.id] !== box || box.running) { return; }
var download = el('a', 'at-btn2', 'Télécharger le zip');
download.href = zipPath;
box.appendChild(download);
}).catch(function () {});
}
if (pr.remarques_a_appliquer > 0 && !running) {
var nr = pr.remarques_a_appliquer;
box.appendChild(el('div', 'at-empty', nr + (nr > 1 ? ' remarques ajoutées' : ' remarque ajoutée') + ' depuis la livraison. Les données déjà enregistrées dans le prototype sont gardées.'));
act(box, 'Appliquer mes remarques', 'review', pr);
} else {
var relance = el('button', 'at-btn2', 'Relancer la construction');
relance.disabled = true;
box.appendChild(relance);
box.appendChild(el('div', 'at-empty', 'Construction terminée. Pour la modifier, écris une remarque dans la discussion ; sinon, crée un nouveau projet.'));
}
}
if (pr.mode) {
var mw = el('div', ''); mw.style.cssText = 'font-size:12px;margin-top:6px;color:#444'; var ms2 = document.createElement('select'); ms2.style.cssText = 'margin-left:4px;padding:2px 6px;border:1px solid #bbb;border-radius:6px;background:#fff;color:#111';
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
mw.appendChild(document.createTextNode('Mode')); mw.appendChild(ms2);
if (pr.mode === 'auto' && pr.modeEff) { mw.appendChild(document.createTextNode(' → détecté : ' + ({ code: 'Code', front: 'Front-end', fullstack: 'Full stack' }[pr.modeEff] || pr.modeEff))); }
box.appendChild(mw);
}
if (pr.etat === 'construction_echec' && !box.hasBuildAction) {
box.appendChild(el('div', 'at-empty', "Aucune relance n'est proposée. Crée un nouveau projet pour recommencer."));
}
return box;
}
function renderSide(j) {
var sg = JSON.stringify(j.projets.map(function (p) { return [p.id, p.titre, p.etat, p.phase]; })) + cur.pid;
if (lb.__sig === sg) { return; } lb.__sig = sg; lb.textContent = '';
j.projets.slice().reverse().forEach(function (pr) {
var b = el('div', 'at-msg at-sys'); b.style.maxWidth = '100%'; b.style.cursor = 'pointer'; b.style.padding = '8px 10px';
if (pr.id === cur.pid) { b.style.outline = '2px solid var(--acc)'; }
b.appendChild(el('div', 't', pr.titre));
b.appendChild(el('div', 'at-empty', PH[pr.phase] && pr.etat === 'construit' ? PH[pr.phase] : (LAB[pr.etat] || pr.etat)));
b.addEventListener('click', function () { openProject(pr.id); });
lb.appendChild(b);
});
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
var sg = [modeEditable(pr), pr.zip_disponible === true, pr.etat, pr.phase, pr.message, JSON.stringify(pr.activite), JSON.stringify(pr.bilan), JSON.stringify(pr.diagnostic_echec), pr.rapport_preuves, pr.dernier_refus && pr.dernier_refus.date, pr.dernier_refus && pr.dernier_refus.motif, pr.contrat, pr.verdict, pr.mode, pr.modeEff, pr.variante, pr.direction].join('|');
if (cards[pr.id] && cards[pr.id].sig === sg) { return; }
var nb = renderCard(pr); nb.sig = sg;
if (cards[pr.id] && cards[pr.id].parentNode) { cards[pr.id].parentNode.removeChild(cards[pr.id]); }
msgs.appendChild(nb); cards[pr.id] = nb; msgs.scrollTop = msgs.scrollHeight;
});
}
function updateTurnsConnection(now) {
var minutes = Math.max(0, Math.floor((now - lastTurnsResponse) / 60e3));
var message = minutes >= 2 ? 'Le serveur ne répond plus depuis ' + minutes + ' min. Le travail peut continuer. Recharge la page.' : '';
connectionLine.hidden = !message;
if (connectionLine.textContent !== message) { connectionLine.textContent = message; }
}
function tick() {
var anyRun = Object.keys(cards).some(function (id) { return cards[id] && cards[id].querySelector("[data-chrono]"); }); busyLine.style.display = anyRun ? "block" : "none";
var now = Date.now();
updateTurnsConnection(now);
Object.keys(cards).forEach(function (id) {
if (cards[id].activite) { updateActivity(cards[id], now); return; }
var n = cards[id].querySelector('[data-chrono]'); if (n && t0[id]) { var s = Math.floor((now - t0[id]) / 1000); n.textContent = '⏳ Ça travaille : ' + Math.floor(s / 60) + ' min ' + (s % 60) + ' s depuis le lancement (suivi par cette page).'; } });
}
setInterval(function () { if (!root.isConnected) { return; } tick(); }, 1000);
function loadTurns() {
fetch('/api/turns', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
if (!j || !Array.isArray(j.projets)) { return; }
lastTurnsResponse = Date.now();
updateTurnsConnection(lastTurnsResponse);
if (!j.projets.length) { if (!lb.__sig) { lb.__sig = 'vide'; lb.appendChild(el('div', 'at-empty', 'Aucun projet pour le moment.')); } return; }
lastJ = j; renderSide(j); renderCards(j); tick();
}).catch(function () { });
}
loadTurns();
function loadCredit() {
      fetch('/api/credit', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        alerts.textContent = '';
        if (!j || !j.connu) return;
        ['claude', 'chatgpt'].forEach(function (p) {
          var o = j[p]; if (!o || !o.epuise) return;
          var m = el('div', 'at-msg warn'); m.style.maxWidth = '100%';
          m.appendChild(el('div', 't', 'Crédit épuisé pour ' + NAMES[p] + ' — travail en pause'));
          var txt = 'Les tours qui utilisent ce modèle sont suspendus.';
          if (o.prochain_essai) { var d = new Date(o.prochain_essai); if (!isNaN(d.getTime())) txt += ' Nouvel essai automatique vers ' + d.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' }) + '.'; }
          m.appendChild(el('div', 'd', txt));
          var rt = el('button', 'at-btn2', 'Réessayer maintenant');
          rt.addEventListener('click', function () { rt.disabled = true; fetch('/api/credit/' + p + '/clear', { method: 'POST', credentials: 'same-origin' }).then(function () { setTimeout(loadCredit, 3000); }).catch(function () { rt.disabled = false; }); });
          var dt = el('a', 'at-btn2', 'Détail'); dt.href = '#/parametres/abonnements';
          m.appendChild(rt); m.appendChild(dt); alerts.appendChild(m);
        });
      }).catch(function () { alerts.textContent = ''; });
    }
    loadCredit();
    timer = setInterval(function () { if (!root.isConnected) { clearInterval(timer); timer = null; return; } loadCredit(); }, 30000);
    var t2 = setInterval(function () { if (!root.isConnected) { clearInterval(t2); return; } loadTurns(); }, 5000);
  };
})();
