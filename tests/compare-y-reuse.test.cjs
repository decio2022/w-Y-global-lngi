const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {run,context}=require('./helpers/compare-app.cjs');
vm.runInContext(fs.readFileSync(path.join(__dirname,'../compare-y.js'),'utf8'),context);

function worker(mode,start,value,max=4,base=3,cap='Y_COMPARE_CAP') {
    return run(`y_compare_create_worker('${mode}','${start}','${value}',${max},${base},${cap}).step(Infinity)`);
}

test('completed Y intervals reuse only directed paths; merging starts cannot be subtracted',()=>{
    run(`y_compare_caches.clear(); globalThis.memoY=y_compare_get_cache(3,2,Y_COMPARE_CAP);
        ordinal_walk_remember_interval(memoY,'1,2',[1,4],3,2,5n);
        ordinal_walk_remember_interval(memoY,'1,3',[1,4],3,2,2n);
        ordinal_walk_remember_interval(memoY,'1,2,3',[1,3],3,2,1n);`);
    assert.equal(run(`y_compare_reuse_forward(memoY,'1,2',[1,3],3,2)`),null);
    assert.equal(run(`y_compare_reuse_forward(memoY,'1,2,3',[1,4],3,2)`),3n);
});

test('Y cache reuses exact results and prefixes, isolates caps and settings, and ignores partial work',()=>{
    run('y_compare_caches.clear()');
    const cold=worker('count','1,3','1,4',5,3);
    const warm=worker('count','1,3','1,4',5,3);
    assert.equal(cold.result.steps,1636n);assert.equal(warm.result.steps,cold.result.steps);
    assert.ok(cold.work>20);assert.ok(warm.work<=2);
    const selected=worker('advance','1,3',cold.result.steps,5,3);
    assert.equal(selected.result.result,'1,4');assert.ok(selected.work<=2);
    const isolated=worker('count','1,3','1,4',5,3,'[1,6]');
    assert.ok(isolated.work>20);
    const otherSettings=worker('count','1,3','1,4',5,2);
    assert.ok(otherSettings.work>20);
    run(`y_compare_caches.clear(); globalThis.partialY=y_compare_create_worker('count','1,3','1,4',5,3); partialY.step(20)`);
    assert.ok(run('partialY.step(0).countedSteps')>0n);
    const afterPartial=worker('count','1,3','1,4',5,3);
    assert.ok(afterPartial.work>20);assert.equal(afterPartial.result.steps,cold.result.steps);
    run('y_compare_caches.clear()');
    worker('advance','1,2','0',5,3);
    assert.equal(run(`(ordinal_walk_completed_intervals.get(y_compare_get_cache(5,3,Y_COMPARE_CAP))||[]).length`),0);
});

test('two-term batch matches literal successors for arbitrary starts and skipped targets',()=>{
    for(const base of [2,3,11]) for(const k of [2,3,6,9]) {
        for(const n of [0,1,3,20]) {
            run('y_compare_caches.clear()');
            const actual=worker('advance',`1,${k}`,n,2,base).result;
            let expected=[1,k], steps=0;
            while(steps<n && expected[1]<10) { expected=Array.from(run(`y_compare_next([${expected}],2,${base})`));steps++; }
            assert.equal(actual.result,expected.join(','));assert.equal(actual.steps,BigInt(steps));
            assert.equal(actual.status,steps===n?'ok':'cap');
        }
    }
    for(const base of [2,3,11]) {
        run('y_compare_caches.clear()');
        const actual=worker('count','1,6','1,6,7',2,base).result;
        assert.equal(actual.result,'1,7');assert.equal(actual.steps,1n);assert.equal(actual.skippedTarget,true);
        const longStart=worker('advance','1,6,7',1,2,base).result;
        assert.equal(longStart.result,run(`y_compare_next([1,6,7],2,${base}).join(',')`));
    }
});
