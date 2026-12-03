// All cases are above 1,3 with base > maximum terms, unchanged between runs.
// node scripts/benchmark-compare-high-base.cjs             (3-second count windows)
// node scripts/benchmark-compare-high-base.cjs --advance   (+1 million + cold count-back)
// node scripts/benchmark-compare-high-base.cjs --previous  (same cases, prior batched engine)
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {performance}=require('node:perf_hooks');
const previous=process.argv.includes('--previous');
const advance=process.argv.includes('--advance');
let app;
if(previous){
    // Isolate the exact pre-optimization source in this benchmark process.
    // No checkout/reset, production switches, or permanent files are needed.
    // --previous requires repository history; the normal benchmark does not.
    const root=path.join(__dirname,'..');
    const source=new Map(['search.js','compare-higher.js'].map(name=>[name,
        execFileSync('git',['show',`14936d8:${name}`],{cwd:root,encoding:'utf8'})]));
    const read=fs.readFileSync;
    try{
        fs.readFileSync=function(file,...args){
            const name=typeof file==='string'?path.basename(file):'';
            if(source.has(name))return args[0]==='utf8'?source.get(name):Buffer.from(source.get(name));
            return read.call(this,file,...args);
        };
        app=require('../tests/helpers/compare-app.cjs');
    }finally{fs.readFileSync=read;}
}else app=require('../tests/helpers/compare-app.cjs');
const {run,context,element}=app;
context.performance=performance;element('compare_speed').value='1';
const cases=[
    [8,16,'1,3,7,14,27,50,33,3'],
    [8,64,'1,3,7,14,27,50,33,3'],
    [15,100,'1,3,1,2,4,6,2,4,5,6,5,2,3,4'],
];
async function measure(label,factory,limit){
    const start=performance.now();
    context.highBaseBenchmarkWorker=run(factory);
    let tick;
    do{
        tick=run('ordinal_compare_slice(highBaseBenchmarkWorker)');
        if(tick.done||performance.now()-start>=limit)break;
        await new Promise(resolve=>setImmediate(resolve));
    }while(true);
    const elapsed=performance.now()-start;
    console.log(`${label}: ${elapsed.toFixed(2)} ms; ${tick.countedSteps} actual steps; `+
        `${Math.floor(Number(tick.countedSteps)*1000/elapsed).toLocaleString('en-US')} steps/s; `+
        `${tick.work} internal subproblems; ${tick.done?'complete':'unfinished'}`);
    return tick;
}
(async()=>{
    console.log(`${previous?'Previous (14936d8)':'Optimized'} batched engine; start 1,3; work rate 1x; UI slices/yields; cold DP memo per operation`);
    for(const [terms,base,expected]of cases){
        assert.ok(base>terms);
        if(advance){
            const jump=await measure(`+1 million / ${terms} terms / base ${base}`,
                `ordinal_walk_create_advancer('1,3',1000000n,${terms},${base})`,Infinity);
            assert.equal(jump.result.result,expected);assert.equal(jump.countedSteps,1000000n);
            assert.equal(jump.result.base,base);assert.equal(jump.result.maxTerms,terms);
            const back=await measure(`Cold count back / ${terms} terms / base ${base}`,
                `ordinal_walk_create_counter('1,3','${expected}',${terms},${base})`,Infinity);
            assert.equal(back.result.steps,1000000n);assert.equal(back.result.base,base);
        }else{
            await measure(`-> 1,4 / ${terms} terms / base ${base}`,
                `ordinal_walk_create_counter('1,3','1,4',${terms},${base})`,3000);
        }
    }
})().catch(error=>{console.error(error);process.exitCode=1;});
