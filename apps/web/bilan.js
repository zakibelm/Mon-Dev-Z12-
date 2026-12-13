// Lignes du bilan des preuves affichées dans la carte d'un projet de l'Atelier.
// Full stack : le banc vérifie aussi la page, le contrat, l'API, le démarrage du serveur et
// l'interface vivante ; chaque contrôle a son libellé et, en cas d'échec, son motif.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Bilan = factory();
})(this, function () {
  var LIBELLES = {
    tests: 'Tests du projet',
    frozen: 'Tests indépendants',
    secrets: 'Contrôle des secrets',
    nonempty: 'Page non vide',
    html: 'Structure HTML',
    refs: 'Références locales',
    filler: 'Pas de texte de remplissage',
    contract: 'Contrat front ↔ back',
    api: 'Appels API relatifs',
    smoke: 'Démarrage du serveur',
    interface: 'Interface vivante (données, navigation, écriture)'
  };
  var COMPTEURS = { tests: ['test', 'tests'], pass: ['réussi', 'réussis'], fail: ['échoué', 'échoués'], cancelled: ['annulé', 'annulés'], skipped: ['ignoré', 'ignorés'], todo: ['à faire', 'à faire'], fichiers: ['fichier', 'fichiers'], alertes: ['alerte', 'alertes'] };

  function ligne(b) {
    if (!b || typeof b !== 'object' || !Object.prototype.hasOwnProperty.call(LIBELLES, b.controle)) return null;
    var prefixe = b.statut === 'pass' ? '✅ ' : b.statut === 'warning' ? '⚠️ ' : '❌ ';
    var compteurs = b.compteurs && typeof b.compteurs === 'object' ? b.compteurs : {};
    var c = Object.keys(COMPTEURS).filter(function (k) { return Number.isInteger(compteurs[k]); }).map(function (k) {
      return compteurs[k] + ' ' + COMPTEURS[k][compteurs[k] > 1 ? 1 : 0];
    });
    var texte = prefixe + LIBELLES[b.controle];
    if (typeof b.motif === 'string' && b.motif && (b.statut === 'fail' || b.statut === 'error')) texte += ' : ' + b.motif.slice(0, 160);
    if (c.length) texte += ' · ' + c.join(' · ');
    if (Array.isArray(b.references) && b.references.length) texte += ' · ' + b.references.join(', ');
    return texte;
  }

  // Adresse d'un prototype vivant : https, chemin /p/<projet>/<jeton>/ seulement.
  function urlPrototype(url, pid) {
    if (typeof url !== 'string' || url.length > 300) return null;
    var m = /^https:\/\/[a-z0-9.-]+(?::\d+)?\/p\/(p-\d{8}-\d{6}-[0-9a-f]{4})\/[0-9a-f]{32}\/$/.exec(url);
    return m && m[1] === pid ? url : null;
  }

  return { LIBELLES: LIBELLES, ligne: ligne, urlPrototype: urlPrototype };
});
