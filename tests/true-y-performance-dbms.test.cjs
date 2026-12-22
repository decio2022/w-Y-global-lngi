const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {run,context,element,trigger} = require('./helpers/compare-app.cjs');
for (const file of ['true-y.js','true-y-ui.js']) vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context);
context.sequence_system = () => element('sequence_system').value === 'Y' ? 'Y' : 'wY';
function runWorker(code) {
    return run(`(()=>{const w=${code};let t;do{t=w.step(8,Infinity)}while(!t.done);return {engine:w.engine,result:t.result}})()`);
}
function resultObject(x) { return JSON.parse(JSON.stringify(x, (_,v) => typeof v === 'bigint' ? v.toString() : v)); }

test('indexed Y count and advance match uncached incremental Y walks and arrays', () => {
    for (const [max, base, count] of [[5,3,20],[7,3,60],[8,3,100],[10,3,100],[64,3,100],[10,2,30],[10,4,80]]) {
        run('true_y_direct_enabled=false;true_y_cache_enabled=false;true_y_clear_caches()');
        const slow = runWorker(`true_y_create_worker('advance','1,1',${count}n,${max},${base},null,true)`);
        const words = Array.from(slow.result.stepArray);
        run('true_y_direct_enabled=true;true_y_cache_enabled=true');
        const fast = runWorker(`true_y_create_worker('advance','1,1',${count}n,${max},${base},null,true)`);
        assert.deepEqual(resultObject(fast.result), resultObject(slow.result), `${max}/${base}`);
        const start = words[Math.floor(words.length/4)], end = words[Math.floor(words.length*3/4)];
        run('true_y_direct_enabled=false;true_y_cache_enabled=false;true_y_clear_caches()');
        const slowCount = runWorker(`true_y_create_worker('count','${start}','${end}',${max},${base},null,true)`);
        run('true_y_direct_enabled=true;true_y_cache_enabled=true');
        const fastCount = runWorker(`true_y_create_worker('count','${start}','${end}',${max},${base},null,true)`);
        assert.deepEqual(resultObject(fastCount.result), resultObject(slowCount.result), `${max}/${base} count`);
    }
});

test('Y index performs large exact counts and advance without producing an array', () => {
    run('true_y_direct_enabled=true;true_y_cache_enabled=true');
    const advance = runWorker(`true_y_create_worker('advance','1,1',1000000n,128,3,null,true)`);
    assert.equal(advance.engine, 'Y hereditary index');
    assert.equal(advance.result.steps, 1000000n); assert.equal(advance.result.stepArray, null);
    const count = runWorker(`true_y_create_worker('count','1,1','${advance.result.result}',128,3,null,true)`);
    assert.equal(count.engine, 'Y hereditary index');
    assert.equal(count.result.steps, 1000000n); assert.equal(count.result.stepArray, null);
    const bounded = runWorker(`true_y_create_worker('advance','1,1',100n,10,3,null,true)`);
    assert.equal(bounded.result.steps, 100n); assert.equal(bounded.result.stepArray.length, 101);
});

test('index is cooperative and unsupported Y ranges use the exact fallback', () => {
    run('true_y_direct_enabled=true;true_y_cache_enabled=true');
    const first = run(`(()=>{globalThis.yIndexedWorker=true_y_create_worker('advance','1,1',100n,64,3,null,true);return {engine:yIndexedWorker.engine, tick:yIndexedWorker.step(2,Infinity)}})()`);
    assert.equal(first.engine, 'Y hereditary index'); assert.equal(first.tick.done,false); assert.equal(first.tick.countedSteps,2n);
    const done = run(`(()=>{let t;do{t=yIndexedWorker.step(10,Infinity)}while(!t.done);return t.result})()`);
    assert.equal(done.steps,100n); assert.equal(done.stepArray.length,101);
    for (const code of [
        `true_y_create_worker('advance','1,3,9',1n,3,3)`,
        `true_y_create_worker('advance','1,1',2n,4,3,5)`,
        `true_y_create_worker('advance','1,1',2n,4,Infinity)`,
        `true_y_create_worker('advance','1,1,1,1',1n,3,3)`
    ]) assert.equal(run(`${code}.engine`), undefined, code);
    assert.equal(run(`true_y_create_worker('advance','1,3,9',1n,3,3).step(Infinity).result.result`),'1,4');
});

test('Y expansion caches are bounded, isolated and return independent arrays', () => {
    run('true_y_clear_caches();true_y_cache_enabled=true');
    assert.equal(run(`true_y_raw('1,4',2).join(',')`),'1,3,9,27');
    run(`globalThis.cachedProbe=true_y_raw('1,4',2); cachedProbe[0]=999`);
    assert.equal(run(`true_y_raw('1,4',2).join(',')`),'1,3,9,27');
    assert.equal(run(`Y_Sequence.fs('1,4',2)`),'1,3,10,37');
    for(let i=0;i<2200;i++) run(`true_y_raw('1,1',${i})`);
    assert.ok(run('true_y_raw_cache.size')<=2048);
    run('true_y_clear_caches()'); assert.equal(run('true_y_raw_cache.size'),0);
});

test('Y DBMS output honors compression and rejects non-round-trippable mountains', () => {
    element('sequence_system').value='Y'; element('true_y_limit_mode').value='normal';
    element('true_y_max_terms').value='10'; element('true_y_base').value='3';
    element('true_y_input_mode').value='Y'; element('true_y_notation').value='DBMS';
    element('true_y_input').value='1,2,4,1'; element('compress_bms').checked=false;
    run('true_y_analyze()');
    assert.equal(element('true_y_analysis_content').textContent,'(0)(1)(2,1)(0)');
    element('compress_bms').checked=true; trigger('compress_bms','change');
    assert.equal(element('true_y_analysis_content').textContent,'()(1)(2,1)()');
    element('compress_bms').checked=false; trigger('compress_bms','change');
    assert.equal(element('true_y_analysis_content').textContent,'(0)(1)(2,1)(0)');
    for (const seq of ['1,3','1,3,9','1,4']) {
        element('true_y_input').value=seq; run('true_y_analyze()');
        assert.equal(element('true_y_analysis_content').textContent,'DBMS unavailable for this Y sequence.');
    }
});

test('Y DBMS compression removes only trailing zero components', () => {
    element('compress_bms').checked=true;
    const formatted = run(`(()=>{const y=Y_to_DBMS, d=dbms_to_wy_array; try {
        Y_to_DBMS=()=>[[0,1,0,2,0,0],[0]]; dbms_to_wy_array=()=>[1,2];
        return true_y_format_dbms('1,2')
    } finally {Y_to_DBMS=y;dbms_to_wy_array=d}})()`);
    assert.equal(formatted,'(0,1,0,2)()');
    element('compress_bms').checked=false;
});

test('Y Compare work rate is clamped and only changes slice budgets', () => {
    element('true_y_compare_speed').value='0.1'; assert.equal(run('true_y_compare_speed()'),0.25);
    element('true_y_compare_speed').value='100'; assert.equal(run('true_y_compare_speed()'),8);
    element('true_y_compare_speed').value='not numeric'; assert.equal(run('true_y_compare_speed()'),1);
});

test('Y and ω-Y expansions agree in exhaustive small indexed depth words', () => {
    const result = run(`(()=>{const words=[];function visit(a){
        if(a.length>=2&&Y_Sequence.cmp(a,[1,2,4])<0&&true_y_standard(a))words.push(a);
        if(a.length>=7)return;
        for(let n=1;n<=Math.min(a.at(-1)+1,4);n++)visit(a.concat(n))
    }visit([1]);for(const a of words)for(let n=1;n<=3;n++) {
        const s=a.join(',');if(Y_Sequence.fs(s,n,'1')!==Y_Sequence.fs(s,n,'1,0')) return {error:s,index:n};
    }return {count:words.length}})()`);
    assert.equal(result.error,undefined); assert.ok(result.count>=150);
});

test('Y completed walk cache reuses exact Y steps, preserves skipped targets and separates settings', () => {
    run('true_y_clear_caches();true_y_cache_enabled=true;true_y_direct_enabled=true');
    const completed = runWorker(`true_y_create_worker('count','1,3,9','1,4',3,3,null,true)`);
    assert.equal(completed.result.steps,1n); assert.deepEqual(Array.from(completed.result.stepArray),['1,3,9','1,4']);
    const cached = runWorker(`true_y_create_worker('count','1,3,9','1,3,9,1',3,3,null,true)`);
    assert.equal(cached.engine,'Y completed walk cache'); assert.equal(cached.result.skippedTarget,true);
    assert.equal(cached.result.result,'1,4'); assert.equal(cached.result.steps,1n);
    const forward = runWorker(`true_y_create_worker('advance','1,3,9',1n,3,3,null,true)`);
    assert.equal(forward.engine,'Y completed walk cache'); assert.deepEqual(Array.from(forward.result.stepArray),['1,3,9','1,4']);
    assert.notEqual(run(`true_y_create_worker('advance','1,3,9',1n,4,3,null,true).engine`),'Y completed walk cache');
    assert.notEqual(run(`true_y_create_worker('advance','1,3,9',1n,3,4,null,true).engine`),'Y completed walk cache');
    run('true_y_clear_caches()');
    const partial = run(`(()=>{const w=true_y_create_worker('advance','1,3',20n,5,3,null,true);return w.step(1,Infinity)})()`);
    assert.equal(partial.done,false); assert.equal(run('true_y_completed_walks.size'),0);
});

test('cached Y cap results respect the 100,000-step array cutoff', () => {
    run('true_y_clear_caches();true_y_cache_enabled=true');
    const first = runWorker(`true_y_create_worker('advance','1,98',10n,2,3,null,true)`);
    assert.equal(first.result.status,'cap'); assert.deepEqual(Array.from(first.result.stepArray),['1,98','1,99','1,100']);
    const cached = runWorker(`true_y_create_worker('advance','1,98',100001n,2,3,null,true)`);
    assert.equal(cached.engine,'Y completed walk cache'); assert.equal(cached.result.status,'cap');
    assert.equal(cached.result.steps,2n); assert.equal(cached.result.stepArray,null);
});

test('Y higher-region optimizations agree with a cold Y-only oracle', () => {
    run('true_y_direct_enabled=false;true_y_cache_enabled=false;true_y_clear_caches()');
    const oracle = runWorker(`true_y_create_worker('count','1,3','1,4',5,3,null,true)`);
    run('true_y_direct_enabled=true;true_y_cache_enabled=true;true_y_clear_caches()');
    const fast = runWorker(`true_y_create_worker('count','1,3','1,4',5,3,null,true)`);
    assert.equal(oracle.result.steps,1671n);
    assert.deepEqual(resultObject(fast.result),resultObject(oracle.result));
    const repeated = runWorker(`true_y_create_worker('count','1,3','1,4',5,3,null,true)`);
    assert.equal(repeated.engine,'Y completed walk cache');
    assert.deepEqual(resultObject(repeated.result),resultObject(oracle.result));
});
