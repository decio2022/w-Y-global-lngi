// Same settings before/after; no count multipliers or stored runtime answers.
// node scripts/benchmark-compare-saturated.cjs [--previous] [--full-kernel]
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const {performance}=require('node:perf_hooks');
const previous=process.argv.includes('--previous');
const full=process.argv.includes('--full-kernel');
const root=path.join(__dirname,'..'), revision='8c53334';
const source=name=>previous?execFileSync('git',['show',`${revision}:${name}`],{cwd:root}):fs.readFileSync(path.join(root,name));
let app;
const read=fs.readFileSync;
try {
    const old=previous?source('search.js').toString():null;
    if(previous)fs.readFileSync=function(file,...args){
        return typeof file==='string'&&path.resolve(file)===path.join(root,'search.js')
            ? (args[0]==='utf8'?old:Buffer.from(old)) : read.call(this,file,...args);
    };
    app=require('../tests/helpers/compare-app.cjs');
}finally{fs.readFileSync=read}
const {run,context,element}=app;
context.performance=performance;
vm.runInContext(source('compare-y.js').toString(),context);
context.saturatedBenchmarkModule=new WebAssembly.Module(source('native/compare-count.wasm'));
run('ordinal_walk_kernel_module=saturatedBenchmarkModule');
element('compare_speed').value='1';
async function measure(label,factory,kind,window=3000){
    const start=performance.now();
    context.saturatedBenchmarkWorker=run(factory);
    let tick,first100M=null;
    do {
        tick=kind==='kernel'?run('ordinal_compare_slice(saturatedBenchmarkWorker)')
            :run('saturatedBenchmarkWorker.step(256,ordinal_walk_now()+8)');
        if(first100M===null&&tick.countedSteps>=100000000n)first100M=performance.now()-start;
        if(tick.done||performance.now()-start>=window)break;
        await new Promise(resolve=>setImmediate(resolve));
    }while(true);
    const elapsed=performance.now()-start;
    const rate=Number(tick.countedSteps)*1000/elapsed;
    console.log(`${label}: ${tick.countedSteps} exact accounted steps; ${elapsed.toFixed(2)} ms; `+
        `${Math.floor(rate).toLocaleString('en-US')} steps/s; ${tick.work} subproblems; ${tick.done?'complete':'unfinished'}; `+
        `${rate>=1e10?'PASS':'MISS'} 10-billion/s target`);
    if(first100M!==null)console.log(`  First 100 million: ${first100M.toFixed(2)} ms`);
    return tick;
}
(async()=>{
    console.log(`${previous?`Previous (${revision})`:'Optimized'}; work rate 1x; UI-sized slices/yields; includes factory/validation time`);
    const kernel=await measure('Original full-range count 1,1 -> 1,3 / 15 terms / base 3',
        `ordinal_walk_create_counter('1,1','1,3',15,3)`,'kernel',full?Infinity:3000);
    if(kernel.done)assert.equal(kernel.result.steps,3784390156n);
    await measure('Ordinary higher count window 1,3 -> 1,4 / 8 terms / base 64',
        `ordinal_walk_create_counter('1,3','1,4',8,64)`,'kernel');
    const small=await measure('Y count 1,3 -> 1,4 / 5 terms / base 3',
        `y_compare_create_worker('count','1,3','1,4',5,3)`,'y');
    if(small.done)assert.equal(small.result.steps,1636n);
    await measure('Y count window 1,3 -> 1,4 / 8 terms / base 64',
        `y_compare_create_worker('count','1,3','1,4',8,64)`,'y');
    // A real saturated 15-term higher-dimensional interval, derived with raw
    // FS instead of using a runtime answer table. Endpoint is below the first
    // copied-column bound, verified against full untruncated raw FS.
    const prefix=run(`Y_Sequence.fs('1,4',12)`);
    const arr=prefix.split(',').map(Number);
    arr.push(arr.at(-1)+1);
    const target=arr.slice();target[target.length-1]+=7000000000;
    const upper=arr.slice(0,-1);upper[upper.length-1]++;
    context.saturatedRawUpper=upper;
    const bound=run(`Y_Sequence.fs(saturatedRawUpper.join(','),1).split(',').map(Number)`)[arr.length-1];
    assert.ok(target.at(-1)<=bound);
    const start=arr.join(','),end=target.join(',');
    console.log(`Saturated input: ${start}; max terms ${arr.length}; base 64; raw bound ${bound}`);
    const jump=await measure('Y +7 billion within saturated final column',
        `y_compare_create_worker('advance','${start}',7000000000n,${arr.length},64)`,'y');
    if(jump.done){assert.equal(jump.result.result,end);assert.equal(jump.result.steps,7000000000n)}
    const back=await measure('Y cold count-back over same 7 billion',
        `y_compare_create_worker('count','${start}','${end}',${arr.length},64)`,'y');
    if(back.done)assert.equal(back.result.steps,7000000000n);
})().catch(error=>{console.error(error);process.exitCode=1});
