// node scripts/benchmark-term-tracker.cjs [--previous]
// Compare the exact same query and work, in UI-sized slices with event-loop yields.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const {performance}=require('node:perf_hooks');
const root=path.join(__dirname,'..');
const previous=process.argv.includes('--previous');
const source=file=>previous?execFileSync('git',['show',`16dc77d:${file}`],{cwd:root,encoding:'utf8'}):fs.readFileSync(path.join(root,file),'utf8');
const read=fs.readFileSync;
let app;
try {
    const old=previous?source('search.js'):null;
    if(previous)fs.readFileSync=function(file,...args){
        return typeof file==='string'&&path.resolve(file)===path.join(root,'search.js')
            ? (args[0]==='utf8'?old:Buffer.from(old)) : read.call(this,file,...args);
    };
    app=require('../tests/helpers/compare-app.cjs');
} finally {fs.readFileSync=read;}
const {run,context,element}=app;
context.performance=performance;
vm.runInContext(source('compare-term.js'),context);
// Each call corresponds to a candidate prefix, regardless of stack-pop work.
run(`globalThis.benchmarkCandidates=0;const benchmarkMaximize=maximizeordinal;
     maximizeordinal=function(...args){benchmarkCandidates++;return benchmarkMaximize(...args)}`);
element('compare_speed').value='1';
async function measure() {
    run('benchmarkCandidates=0');
    const started=performance.now();
    context.benchmarkTracker=run(`ordinal_term_tracker_create_worker('10',10,10)`);
    let tick;
    do {
        tick=run('ordinal_compare_slice(benchmarkTracker)');
        if(!tick.done)await new Promise(resolve=>setImmediate(resolve));
    } while(!tick.done);
    const ms=performance.now()-started;
    if(tick.result.sequence!=='1,2,3,4,5,6,7,8,9,10')throw Error('wrong result');
    const candidates=run('benchmarkCandidates');
    return {ms,candidates,work:tick.work};
}
(async()=>{
    const rows=[];
    for(let i=0;i<5;i++)rows.push(await measure());
    console.log(previous?'Previous implementation':'Current implementation');
    for(const [i,r] of rows.entries()) console.log(`Run ${i+1}: ${r.ms.toFixed(2)} ms; ${r.candidates} candidates; ${r.work} total work units; ${Math.round(r.candidates*1000/r.ms).toLocaleString('en-US')} candidates/s`);
    const sorted=rows.map(r=>r.ms).sort((a,b)=>a-b),median=sorted[2];
    console.log(`Median: ${median.toFixed(2)} ms; ${Math.round(rows[0].candidates*1000/median).toLocaleString('en-US')} candidates/s`);
})().catch(e=>{console.error(e);process.exitCode=1});
