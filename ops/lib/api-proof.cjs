const fs = require('node:fs');
const acorn = require('internal/deps/acorn/acorn/dist/acorn');
const src = fs.readFileSync(0, 'utf8');
try {
  const ast = acorn.parse(src,{ecmaVersion:'latest'});
  const calls=[];
  function walk(n) {
    if (!n || typeof n!=='object') return;
    if (n.type==='CallExpression') {
      const callee=n.callee;
      const name=callee.type==='Identifier'?callee.name:callee.property?.name;
      if (name==='api'||name==='fetch') calls.push([name,n.arguments]);
    }
    for (const child of Object.values(n)) {
      if (Array.isArray(child)) child.forEach(walk);
      else if (child && typeof child==='object') walk(child);
    }
  }
  walk(ast);
  const fetches=calls.filter(([name])=>name==='fetch');
  const api=calls.filter(([name])=>name==='api');
  const hasAdapter=/\bconst relatif = chemin\.replace\(/m.test(src);
  const good=api.length>0 && api.every(([,args])=>{
    const p=args[1];
    const start=p?.type==='Literal'?p.value:p?.type==='TemplateLiteral'?p.quasis[0].value.cooked:null;
    return typeof start==='string' && start.startsWith('api/v1/');
  });
  if (!good || !hasAdapter || fetches.length!==1 || fetches[0][1][0]?.name!=='relatif') {
    console.log('point fetch ou appel api absolu, inconnu ou non analyse');
    process.exit(1);
  }
  console.log('fetch identifies='+fetches.length+'; appels api a prefixe relatif='+api.length);
} catch {
  console.log('analyse AST impossible');
  process.exit(1);
}
