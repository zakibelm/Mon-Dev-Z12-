// Aperçu d'un projet dans un cadre srcdoc.
// Un document srcdoc résout ses adresses relatives avec l'adresse de la page parente
// (mondev.z12.agency/#/atelier). Sans protection, un lien #/catalogue, un
// location.replace('#/livre/l-1'), un lien relatif ou un formulaire sans gestionnaire
// font charger Mon Dev Z12 lui-même dans le cadre. On fixe donc la base du document
// à about:srcdoc (les ancres restent dans la page) et on bloque toute autre sortie.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Apercu = factory();
})(this, function () {
  var BASE = '<base href="about:srcdoc">';
  var GARDE = '<script data-apercu-garde>(function(){' +
    'function sortie(h){h=String(h==null?"":h).trim();' +
    'return h!==""&&h.charAt(0)!=="#"&&!/^(mailto:|tel:|javascript:)/i.test(h);}' +
    'window.addEventListener("click",function(e){var n=e.target;' +
    'while(n&&n!==document&&!(n.tagName==="A"&&n.hasAttribute("href")))n=n.parentNode;' +
    'if(n&&n!==document&&!e.defaultPrevented&&sortie(n.getAttribute("href")))e.preventDefault();},false);' +
    'window.addEventListener("submit",function(e){if(!e.defaultPrevented)e.preventDefault();},false);' +
    '})();</script>';
  var ENTETE = BASE + GARDE;

  function preparer(html) {
    var texte = typeof html === 'string' ? html : '';
    var tete = /<head(\s[^>]*)?>/i.exec(texte);
    if (tete) {
      var fin = tete.index + tete[0].length;
      return texte.slice(0, fin) + ENTETE + texte.slice(fin);
    }
    var racine = /<html(\s[^>]*)?>/i.exec(texte);
    if (racine) {
      var apres = racine.index + racine[0].length;
      return texte.slice(0, apres) + '<head>' + ENTETE + '</head>' + texte.slice(apres);
    }
    var doctype = /^\s*<!doctype[^>]*>/i.exec(texte);
    if (doctype) {
      return doctype[0] + ENTETE + texte.slice(doctype[0].length);
    }
    return ENTETE + texte;
  }

  return { preparer: preparer, BASE: BASE };
});
