// Engine-only benchmarks of exact length-bounded hereditary counts.
// Run: node scripts/benchmark-compare-bounded.cjs
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { run, context } = require('../tests/helpers/compare-app.cjs');
context.performance=performance;
for (const base of [3,4,7,31,63]) {
    const index=run(`ordinal_walk_make_hereditary_index(${base})`);
    const rank=10n**33n+2n;
    const terms=Number(index.size(rank));
    assert.ok(base<terms && index.maxPrefixSize(rank)>BigInt(terms));
    context.boundedTarget=Array.from(index.sequence(rank)).join(',');
    const started=performance.now();
    const tick=run(`ordinal_walk_create_counter('1,1',boundedTarget,${terms},${base}).step(1)`);
    const elapsed=performance.now()-started;
    assert.equal(tick.done,true); assert.equal(tick.work,0);
    assert.ok(tick.result.steps<10n**33n);
    console.log(`Base ${base}; ${terms} terms: ${tick.result.steps} exact steps; ${elapsed.toFixed(2)} ms.`);
}
console.log('Engine-only; browser rendering excluded. This is not a universal instant guarantee.');
