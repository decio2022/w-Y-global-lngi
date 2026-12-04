// Exact warm-prefix benchmark, with the old shared-DP-memo behavior as baseline.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { run, context } = require('../tests/helpers/compare-app.cjs');
context.prefixBenchmarkModule = new WebAssembly.Module(fs.readFileSync(path.join(__dirname, '../native/compare-count.wasm')));
const result = run(`(() => {
    const old = ordinal_walk_kernel_module;
    try {
        ordinal_walk_kernel_module = prefixBenchmarkModule;
        const memo = new Map();
        const first = ordinal_walk_create_counter('1,1','1,3',10,3,memo).step(Infinity);
        function measure(target, m) {
            const start = Date.now();
            const tick = ordinal_walk_create_counter('1,1',target,10,3,m).step(Infinity);
            return {ms: Date.now()-start, work: tick.work, steps: tick.result.steps};
        }
        return {first, rows: ['1,3,1', '1,3,4'].map(target => {
            const old = measure(target, new Map(memo));
            const warm = measure(target, memo);
            return {target, old, warm};
        })};
    } finally { ordinal_walk_kernel_module = old; }
})()`);
assert.equal(result.first.result.steps, 300702n);
console.log('Maximum terms 10, base 3; after completing compiled 1,1 → 1,3');
for (const row of result.rows) {
    assert.equal(row.warm.steps, row.old.steps);
    assert.equal(row.warm.steps, row.target === '1,3,1' ? 300703n : 862863n);
    console.log(`1,1 → ${row.target}:`);
    for (const [name, r] of [['Without completed-prefix reuse', row.old], ['With completed-prefix reuse', row.warm]])
        console.log(`  ${name}: ${r.ms} ms, ${r.work} subproblems, ${r.steps} exact steps`);
}
console.log('Timings vary; these are warm extensions, not cold-run speed guarantees.');
