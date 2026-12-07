// Engine-only comparison of a cold complex advance/count-back and exact reuse.
// No simulated progress. Run: node scripts/benchmark-compare-reuse.cjs
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const {run,context}=require('../tests/helpers/compare-app.cjs');
context.performance=performance;
context.benchmarkMemo=run('new Map()');
function measure(expression) {
    const start=performance.now();
    const tick=run(expression).step(Infinity);
    return {tick,ms:performance.now()-start};
}
const first=measure(`ordinal_walk_create_advancer('1,3',1000000n,10,3,benchmarkMemo)`);
assert.equal(first.tick.result.result,'1,3,4,6,10,16,19,10,7,5');
assert.equal(first.tick.result.steps,1000000n);
context.benchmarkTarget=first.tick.result.result;
const repeat=measure(`ordinal_walk_create_advancer('1,3',1000000n,10,3,benchmarkMemo)`);
const warm=measure(`ordinal_walk_create_counter('1,3',benchmarkTarget,10,3,benchmarkMemo)`);
const cold=measure(`ordinal_walk_create_counter('1,3',benchmarkTarget,10,3,new Map())`);
assert.equal(repeat.tick.result.result,first.tick.result.result);
assert.equal(repeat.tick.work,0);assert.equal(warm.tick.work,0);
assert.equal(warm.tick.result.steps,1000000n);assert.equal(cold.tick.result.steps,1000000n);
for(const [label,r] of [['Cold advance',first],['Repeated advance',repeat],['Warm count-back',warm],['Cold count-back',cold]]) {
    console.log(`${label}: ${r.ms.toFixed(3)} ms, ${r.tick.countedSteps} exact accounted steps, ${r.tick.work} internal nodes.`);
}
console.log('Cache hits reuse proven results; they are not physical +1 operations. No DOM rendering is included.');
