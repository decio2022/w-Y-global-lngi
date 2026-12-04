// Exact 10^308-step bulk jump and independent count-back. No synthetic steps.
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { run, context } = require('../tests/helpers/compare-app.cjs');
context.performance = performance;
function measure(expression) {
    const start=performance.now();
    const tick=run(expression).step(1);
    const elapsed=performance.now()-start;
    return {tick, elapsed, rate:run(`ordinal_compare_format_rate(10n**308n,${Math.max(1,elapsed)})`)};
}
const forward=measure(`ordinal_walk_create_advancer('1,1','1e308',30000,3)`);
assert.equal(forward.tick.done,true);
assert.equal(forward.tick.result.status,'ok');
assert.equal(forward.tick.result.steps,10n**308n);
assert.equal(forward.tick.work,0);
context.exp308Target=forward.tick.result.result;
const back=measure(`ordinal_walk_create_counter('1,1',exp308Target,30000,3)`);
assert.equal(back.tick.done,true);
assert.equal(back.tick.result.steps,10n**308n);
assert.equal(back.tick.work,0);
console.log('Start 1,1; +1e308 steps; Base 3; Maximum terms 30000; cold engines');
console.log(`Result: ${exp308TargetLength()} terms. Interval bound: 26812 terms.`);
console.log(`Advance: ${forward.elapsed.toFixed(3)} ms; ${forward.rate} accounted steps/s.`);
console.log(`Count back: ${back.elapsed.toFixed(3)} ms; ${back.rate} accounted steps/s.`);
console.log('Measured bulk-skipped steps, not individual operations; results vary by device and input.');
function exp308TargetLength() { return context.exp308Target.split(',').length; }
