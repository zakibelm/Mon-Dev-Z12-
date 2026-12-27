'use strict';

module.exports = async function* (source) {
  let emitted = 0;
  const suites = new Set();
  const identity = (d) => JSON.stringify([d.file, d.line, d.column, d.nesting, d.name]);
  const frame = (event) => JSON.stringify(event) + '\n';
  for await (const {type, data: d} of source) {
    if (type === 'test:summary' && !d.file) {
      const c = d.counts;
      yield frame({event: 'summary', counts: {tests: c.tests, pass: c.passed, fail: c.failed,
        cancelled: c.cancelled, skipped: c.skipped, todo: c.todo}});
      continue;
    }
    if (type === 'test:enqueue' && d.type === 'suite') {
      if (suites.size < 512) suites.add(identity(d));
      continue;
    }
    if (!['test:dequeue', 'test:pass', 'test:fail'].includes(type)) continue;
    if ((d.file && d.name === d.file) || (type === 'test:dequeue' && suites.has(identity(d))) ||
        d.details?.type === 'suite' || !Number.isSafeInteger(d.line) || d.line < 1) continue;
    if (++emitted > 512) {
      if (emitted === 513) yield frame({event: 'truncated'});
      continue;
    }
    const outer = d.details?.error;
    const err = outer?.cause || outer;
    const assertion = err?.code === 'ERR_ASSERTION';
    const cancelled = ['cancelledByParent', 'aborted', 'testAborted', 'testTimeoutFailure', 'parentAlreadyFinished'].includes(outer?.failureType);
    const startup = /^serveur injoignable sur le port \d{1,5} après 10 s$/.test(err?.message ?? '');
    // Erreur du juge lui-même : nom inconnu, ou valeur jamais remplie passée à Node (TaxiGo, 27 déc. 2026).
    // Un TypeError ordinaire n'en fait pas partie : il peut venir d'une réponse inattendue du serveur.
    const juge = !assertion && (err?.name === 'ReferenceError' || err?.code === 'ERR_INVALID_ARG_TYPE');
    const title = typeof d.name === 'string' ? d.name.slice(0, 180) : '';
    const statuses = [200, 201, 400, 401, 404, 405, 408, 413];
    const http = /^(?:AUTH|API|HTTP|STATE|TEST|DEMANDE)-\d{2,3}\s*:/.test(title) &&
      /\b(?:200|201|400|401|404|405|408|413)\b/.test(title);
    const typed = (v) => typeof v === 'boolean' ? v : http && statuses.includes(v) ? v : null;
    yield frame({event: type, line: d.line, column: d.column ?? 0, nesting: d.nesting ?? 0,
      title, skipped: Boolean(d.skip), todo: Boolean(d.todo), cancelled, assertion, startup, juge,
      attendu: assertion ? typed(err.expected) : null, obtenu: assertion ? typed(err.actual) : null});
  }
};
