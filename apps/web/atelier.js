(function () {
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  var css = 'main:has(.at){max-width:1500px}.at-msg,.at-in textarea,.at-in button{font-size:.95rem}.at{display:grid;grid-template-columns:200px minmax(0,1fr) minmax(0,1.1fr);gap:12px;height:calc(100vh - 130px);min-height:420px}' +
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
    '@media(max-width:900px){.at{grid-template-columns:1fr;height:auto}.at-col{min-height:300px}}';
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
    var lb = el('div', 'at-b'); lb.appendChild(el('div', 'at-empty', 'Aucun projet pour le moment.')); left.appendChild(lb);

    var mid = el('div', 'at-col'); mid.appendChild(el('div', 'at-h', 'Discussion'));
    var alerts = el('div', 'at-b'); alerts.style.flex = '0 0 auto'; alerts.style.padding = '0 14px'; mid.appendChild(alerts);
    var msgs = el('div', 'at-b');
    msgs.appendChild(el('div', 'at-msg at-sys', 'Bonjour. Décris ce que tu veux construire. La boucle Claude / Codex n’est pas encore branchée : tes messages restent sur cet écran pour l’instant.'));
    mid.appendChild(msgs);
    var inp = el('div', 'at-in'); var ta = el('textarea'); ta.placeholder = 'Attribue une tâche ou pose une question'; ta.rows = 2; ta.maxLength = 4000;
    var send = el('button', '', 'Envoyer'); inp.appendChild(ta); inp.appendChild(send); mid.appendChild(inp);
    function post() {
      var v = ta.value.trim(); if (!v) return;
      msgs.appendChild(el('div', 'at-msg at-me', v));
      msgs.appendChild(el('div', 'at-msg at-sys', 'Pas envoyé à un modèle : la boucle n’est pas encore branchée.'));
      ta.value = ''; msgs.scrollTop = msgs.scrollHeight;
    }
    send.addEventListener('click', post);
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); post(); } });

    var right = el('div', 'at-col'); var rh = el('div', 'at-h'); right.appendChild(rh);
    var rb = el('div', 'at-b'); right.appendChild(rb);
    var views = {
      'Aperçu': function () { var f = document.createElement('iframe'); f.setAttribute('sandbox', ''); f.title = 'Aperçu'; f.style.cssText = 'width:100%;height:100%;border:0;display:none'; var p = el('div', 'at-empty', 'Aucun aperçu : rien n’a encore été construit.'); var w = el('div'); w.style.height = '100%'; w.appendChild(p); w.appendChild(f); return w; },
      'Code': function () { return el('div', 'at-empty', 'Aucun fichier ouvert. Le code produit par la boucle s’affichera ici.'); },
      'Fichiers': function () { var w = el('div'); var t = {}; if (Object.keys(t).length) tree(t, 0, w); else w.appendChild(el('div', 'at-empty', 'L’arborescence du projet s’affichera ici.')); return w; }
    };
    var btns = {};
    function show(name) { rb.textContent = ''; rb.appendChild(views[name]()); Object.keys(btns).forEach(function (k) { btns[k].className = 'at-tab' + (k === name ? ' on' : ''); }); }
    Object.keys(views).forEach(function (k) { var b = el('button', 'at-tab', k); b.addEventListener('click', function () { show(k); }); btns[k] = b; rh.appendChild(b); });
    show('Aperçu');

    root.appendChild(left); root.appendChild(mid); root.appendChild(right);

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
  };
})();
