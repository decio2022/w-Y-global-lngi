// node scripts/benchmark-compare-higher.cjs             (3-second count windows)
// node scripts/benchmark-compare-higher.cjs --reference (original raw higher FS)
// node scripts/benchmark-compare-higher.cjs --advance   (+1 million + cold count-back)
// No sampled, multiplied or synthetic progress; all counts are exact BigInt.
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { run, context, element } = require('../tests/helpers/compare-app.cjs');
context.performance = performance;
element('compare_speed').value='1';
const reference=process.argv.includes('--reference');
const advance=process.argv.includes('--advance');
if(reference)run(`
    ordinal_walk_higher_fs_batch=null;ordinal_walk_higher_tail_upper=null;
    const referenceTerminal=ordinal_walk_tail_upper;
    ordinal_walk_tail_upper=(a,b)=>ordinal_walk_arr_cmp(a,[1,3])>0?null:referenceTerminal(a,b);
`);
const cases=[
    ['1,3',8,'1,3,7,14,27,52,33,29'],
    ['1,3',10,'1,3,4,6,10,16,19,10,7,5'],
    ['1,3,2',15,'1,3,2,1,2,4,7,4,6,8,8,7,8,3,1'],
];
async function measure(label,factory,until) {
    const start=performance.now();
    const worker=run(factory);
    context.higherBenchmarkWorker=worker;
    let tick;
    do {
        tick=run('ordinal_compare_slice(higherBenchmarkWorker)');
        if(tick.done || performance.now()-start>=until)break;
        await new Promise(resolve=>setImmediate(resolve));
    } while(true);
    const elapsed=performance.now()-start;
    const rate=Number(tick.countedSteps)*1000/elapsed;
    console.log(`${label}: ${elapsed.toFixed(2)} ms; ${tick.countedSteps} actual steps; `+
        `${Math.floor(rate).toLocaleString('en-US')} steps/s; ${tick.done?'complete':'unfinished'}; `+
        `${rate>=1000000?'PASS':'MISS'} 1-million/s target`);
    return tick;
}
(async()=>{
    console.log(`${reference?'Raw reference':'Batched higher-dimensional'} engine; base 3; work rate 1x; UI slices and event-loop yields`);
    for(const [start,terms,expected] of cases){
        if(advance){
            const jump=await measure(`${start} +1 million / ${terms} terms`,
                `ordinal_walk_create_advancer('${start}',1000000n,${terms},3)`,Infinity);
            assert.equal(jump.result.status,'ok');assert.equal(jump.result.result,expected);
            assert.equal(jump.countedSteps,1000000n);
            const back=await measure(`Cold count back / ${terms} terms`,
                `ordinal_walk_create_counter('${start}','${expected}',${terms},3)`,Infinity);
            assert.equal(back.result.steps,1000000n);
        }else{
            await measure(`${start} -> 1,4 / ${terms} terms`,
                `ordinal_walk_create_counter('${start}','1,4',${terms},3)`,3000);
        }
    }
})().catch(error=>{console.error(error);process.exitCode=1;});
