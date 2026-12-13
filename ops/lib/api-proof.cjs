const fs = require('node:fs');
const acorn = require('internal/deps/acorn/acorn/dist/acorn');
const src = fs.readFileSync(0, 'utf8');
// L'apercu de l'Atelier sert le projet sous un sous-chemin : l'interface doit appeler son API
// avec des chemins relatifs (api/v1/..., sante), jamais /api/... ni une adresse http(s).
const ABSOLU = /^(?:https?:)?\/\//i;
const RACINE_API = /^\/(?:api\/|api$|sante\b|health\b)/i;
const NAMESPACE = /^https?:\/\/www\.w3\.org\//i;
function debut(arg) {
  if (!arg) return null;
  if (arg.type === 'Literal' && typeof arg.value === 'string') return arg.value;
  if (arg.type === 'TemplateLiteral') return arg.quasis[0].value.cooked;
  return null;
}
try {
  // Plusieurs scripts separes par un caractere NUL : scripts inline de index.html et fichiers .js
  // locaux qu'il charge. Chacun est analyse a part, comme script puis comme module.
  const analyser = (code) => {
    try { return acorn.parse(code, {ecmaVersion: 'latest'}); }
    catch { return acorn.parse(code, {ecmaVersion: 'latest', sourceType: 'module'}); }
  };
  const asts = src.split('\u0000').filter((c) => c.trim()).map(analyser);
  const fetches = [];
  const apis = [];
  const textes = [];
  const walk = function walk(n) {
    if (!n || typeof n !== 'object') return;
    if (n.type === 'CallExpression') {
      const callee = n.callee;
      const name = callee.type === 'Identifier' ? callee.name : callee.property?.name;
      if (name === 'fetch') fetches.push(n.arguments);
      if (name === 'api') apis.push(n.arguments);
    }
    if (n.type === 'Literal' && typeof n.value === 'string') textes.push(n.value);
    if (n.type === 'TemplateLiteral') n.quasis.forEach(q => textes.push(q.value.cooked || ''));
    for (const child of Object.values(n)) {
      if (Array.isArray(child)) child.forEach(walk);
      else if (child && typeof child === 'object') walk(child);
    }
  };
  asts.forEach(walk);
  const absolus = [];
  for (const args of fetches) {
    const d = debut(args[0]);
    if (d !== null && (ABSOLU.test(d) || d.startsWith('/'))) absolus.push(d.slice(0, 40));
  }
  for (const t of textes) {
    if ((ABSOLU.test(t) && !NAMESPACE.test(t)) || RACINE_API.test(t)) absolus.push(t.slice(0, 40));
  }
  if (!fetches.length) {
    console.log('aucun appel fetch identifie dans les scripts de index.html (inline ou fichiers .js locaux)');
    process.exit(1);
  }
  if (absolus.length) {
    console.log('chemins absolus vers l API (' + absolus.length + ', ex. ' + JSON.stringify(absolus[0]) +
                ') : utiliser des chemins relatifs sans barre initiale, comme api/v1/... ou sante');
    process.exit(1);
  }
  console.log('fetch identifies=' + fetches.length + '; appels api=' + apis.length + '; chemins absolus=0');
} catch {
  console.log('analyse AST impossible');
  process.exit(1);
}
