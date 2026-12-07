// Exact Y Compare cold versus repeated completed-interval reuse.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {performance}=require('node:perf_hooks');
const {run,context}=require('../tests/helpers/compare-app.cjs');
vm.runInContext(fs.readFileSync(path.join(__dirname,'../compare-y.js'),'utf8'),context);
run('y_compare_caches.clear()');
function measure(code) {
    const start=performance.now(), tick=run(code), ms=performance.now()-start;
    if(!tick.done || tick.result.status!=='ok') throw Error('benchmark did not complete');
    return {ms:Number(ms.toFixed(3)),work:tick.work,steps:String(tick.result.steps),result:tick.result.result};
}
const count=`y_compare_create_worker('count','1,3','1,4',5,3).step(Infinity)`;
const cold=measure(count),warm=measure(count);
const advance=measure(`y_compare_create_worker('advance','1,3',${cold.steps}n,5,3).step(Infinity)`);
console.log(JSON.stringify({settings:{maxTerms:5,base:3},cold,warm,advance},null,2));
