(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Roles = factory();
})(this, function () {
  var MODES = {
    auto: { label: 'Automatique', desc: 'Attribution selon la tâche et les capacités (recommandé).' },
    claude_exec: { label: 'Claude exécuteur', desc: 'Claude construit, Codex audite.' },
    codex_exec: { label: 'Codex exécuteur', desc: 'Codex construit, Claude audite.' },
    alternance: { label: 'Alternance', desc: 'Inversion des rôles entre les phases.' }
  };
  var PHASES = [
    { id: 'spec', label: 'Cadrage', kind: 'spec' },
    { id: 'backend', label: 'Backend', kind: 'backend' },
    { id: 'frontend', label: 'Frontend', kind: 'frontend' },
    { id: 'revue', label: 'Revue finale', kind: 'revue' }
  ];
  function other(x) { return x === 'claude' ? 'codex' : 'claude'; }
  function assign(mode, phaseIndex) {
    if (!MODES[mode]) throw new Error('mode inconnu: ' + mode);
    if (!(phaseIndex >= 0 && phaseIndex < PHASES.length)) throw new Error('phase inconnue');
    var ex;
    if (mode === 'claude_exec') ex = 'claude';
    else if (mode === 'codex_exec') ex = 'codex';
    else if (mode === 'alternance') ex = phaseIndex % 2 === 0 ? 'claude' : 'codex';
    else ex = PHASES[phaseIndex].kind === 'backend' ? 'codex' : 'claude';
    return { executor: ex, auditor: other(ex) };
  }
  return { MODES: MODES, PHASES: PHASES, DEFAULT: 'auto', assign: assign };
});
