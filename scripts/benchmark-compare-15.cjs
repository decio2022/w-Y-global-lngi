// The user's actual case, unchanged: 1,1 -> 1,3 / 15 terms / base 3.
// node scripts/benchmark-compare-15.cjs            (3 seconds, compiled)
// node scripts/benchmark-compare-15.cjs --js       (3 seconds, original JS)
// node scripts/benchmark-compare-15.cjs --full     (full result, UI slices/yields)
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { run, context, element } = require('../tests/helpers/compare-app.cjs');
context.performance = performance;
const js = process.argv.includes('--js');
const full = process.argv.includes('--full');
if (!js) {
    context.benchmarkModule = new WebAssembly.Module(fs.readFileSync(path.join(__dirname, '../native/compare-count.wasm')));
    run('ordinal_walk_kernel_module = benchmarkModule');
}
element('compare_speed').value = '1';
(async () => {
    const start = performance.now();
    const worker = run(`ordinal_walk_create_counter('1,1','1,3',15,3)`);
    context.benchmarkWorker = worker;
    let tick, firstHundredMillion = null;
    do {
        tick = full ? run('ordinal_compare_slice(benchmarkWorker)') : worker.step(Infinity,start+3000);
        const elapsed = performance.now()-start;
        if (tick.countedSteps>=100000000n && firstHundredMillion===null)firstHundredMillion=elapsed;
        if (!full || tick.done) break;
        await new Promise(resolve=>setImmediate(resolve));
    } while (true);
    const elapsed = performance.now()-start;
    const rate = Number(tick.countedSteps)*1000/elapsed;
    console.log(`1,1 -> 1,3; 15 terms; base 3; work rate 1x; ${worker.engine} engine`);
    console.log(`${tick.countedSteps} actual steps accounted; ${tick.work} internal subproblems; ${elapsed.toFixed(2)} ms`);
    console.log(`${Math.floor(rate).toLocaleString('en-US')} steps/s average; ${tick.done?'complete':'unfinished'}`);
    if(firstHundredMillion!==null)console.log(`First 100 million reached by ${firstHundredMillion.toFixed(2)} ms`);
    console.log(`100 million / 3s average target: ${rate>=100000000/3?'PASS':'MISS'} on this machine/run`);
    if(full){
        assert.equal(tick.done,true);
        assert.equal(tick.result.steps,3784390156n);
        assert.equal(tick.result.maxTerms,15);
        assert.equal(tick.result.base,3);
        assert.equal(tick.countedSteps,tick.result.steps);
    }
})().catch(error=>{console.error(error);process.exitCode=1;});
