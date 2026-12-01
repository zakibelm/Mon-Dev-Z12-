const R = require('./roles.js');
(async () => {
  const id = process.argv[2];
  const i = R.PHASES.findIndex((p) => p.id === id);
  if (i < 0) { console.error('phase inconnue: ' + id + ' (valides: ' + R.PHASES.map((p) => p.id).join(', ') + ')'); process.exit(2); }
  let mode;
  try {
    const r = await fetch('http://127.0.0.1:8810/api/settings/roles', { signal: AbortSignal.timeout(3000) });
    if (!r.ok) throw new Error('http ' + r.status);
    mode = (await r.json()).mode;
  } catch (e) { console.error('claudex-roles: lecture du mode impossible (' + e.message + '). Aucun choix par defaut applique.'); process.exit(1); }
  const a = R.assign(mode, i);
  console.log('--host ' + a.executor + ' --builder ' + a.executor);
})();
