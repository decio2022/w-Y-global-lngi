const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { run, context, element } = require('./helpers/compare-app.cjs');

// Disable ONLY the new higher-dimensional optimizations, retaining the original
// raw Y_Sequence.fs path as an independent reference. No precomputed answers.
function reference(code) {
    return run(`(() => {
        const batch = ordinal_walk_higher_fs_batch, tail = ordinal_walk_higher_tail_upper;
        const terminal = ordinal_walk_tail_upper;
        try {
            ordinal_walk_higher_fs_batch = null; ordinal_walk_higher_tail_upper = null;
            ordinal_walk_tail_upper = (a,b) => ordinal_walk_arr_cmp(a,[1,3]) > 0 ? null : terminal(a,b);
            return ${code};
        } finally {
            ordinal_walk_higher_fs_batch=batch; ordinal_walk_higher_tail_upper=tail;
            ordinal_walk_tail_upper=terminal;
        }
    })()`);
}
const samples = reference(`(() => {
    const saved=ordinal_walk_get_fs_batch, seen=new Map();
    try {
        ordinal_walk_get_fs_batch=(a,b,m)=>{
            if(ordinal_walk_arr_cmp(a,[1,3])>0)seen.set(a.join(','),a.slice());
            return saved(a,b,m);
        };
        ordinal_walk_count_steps('1,3','1,4',6,3);
    } finally { ordinal_walk_get_fs_batch=saved; }
    return Array.from(seen.values()).filter((_,i)=>i%7===0).slice(0,160);
})()`);
samples.push([1,4],[1,3,10,37],[1,3,10,37,151],[1,3,3],[1,3,10,10]);
// Probe the newly allowed roots and their actual raw fundamental sequences.
for (let k=5;k<=10;k++) samples.push([1,k]);
for (const k of [6,10]) samples.push(run(`Y_Sequence.fs('1,${k}',2)`).split(',').map(Number));

function raw(sequence, n) {
    return run(`Y_Sequence.fs('${sequence}',${n})`).split(',').map(Number);
}

test('higher-dimensional batches match original raw FS across bases and prefix limits', () => {
    let checked=0;
    for(const arr of samples) {
        context.higherInput=arr;
        for(const base of [2,3,5]) {
            const all=Array.from({length:base},(_,i)=>raw(arr.join(','),i+1));
            for(const limit of [arr.length-1,arr.length+1,arr.length+4,Infinity]) {
                for(const rawMode of [true,false]) {
                    const batch=run(`ordinal_walk_higher_fs_batch(higherInput,${base},${limit},${rawMode})`);
                    // Resource/unsafe-number guards may decline to the oracle.
                    if(batch===null)continue;
                    assert.ok(batch.length>0 && batch.length<=base);
                    for(let k=0;k<batch.length;k++) {
                        const expected=rawMode?all[k]:all[k].slice(0,-1);
                        const actual=Array.from(batch[k]);
                        assert.deepEqual(actual,expected.slice(0,actual.length),`${arr}/${base}/${limit}/${rawMode}/${k}`);
                        if(actual.length<expected.length)assert.ok(actual.length>=limit);
                        if(limit===Infinity)assert.equal(actual.length,expected.length);
                    }
                    if(limit===Infinity)assert.equal(batch.length,base);
                    else assert.ok(batch.length===base || batch[batch.length-1].length>=limit);
                    checked++;
                }
            }
        }
    }
    assert.ok(checked>2500,'exercise many successful expansions, not just fallback');
});

test('general terminal bounds agree with full untruncated raw expansions', () => {
    let checked=0;
    for(const arr of samples) {
        context.higherInput=arr;
        for(const base of [2,3,5]) {
            const actual=run(`ordinal_walk_tail_upper(higherInput,${base})`);
            if(actual===null)continue;
            let term,k;
            for(k=1;k<=base;k++) {
                term=raw(arr.join(','),k).slice(0,-1);
                if(term.length>=arr.length+1)break;
            }
            assert.ok(term.length>=arr.length+1);
            const expected=term[arr.length]-(k===base && term.length===arr.length+1?1:0);
            assert.equal(actual,expected,`${arr}/${base}`);
            checked++;
        }
    }
    assert.ok(checked>200);
});

test('private mountain reuse survives interleaved settings, caller mutation and fallbacks', () => {
    const before=run(`ordinal_walk_higher_fs_batch([1,3,10,37],3,20)`);
    const snapshot=JSON.stringify(before);
    for(const arr of samples.slice(0,60)) {
        context.higherInput=arr;
        for(const base of [2,4]) {
            run(`ordinal_walk_higher_fs_batch(higherInput,${base},5,true)`);
            run(`ordinal_walk_higher_tail_upper(higherInput,${base})`);
        }
    }
    assert.equal(run(`ordinal_walk_higher_fs_batch([1,4],33,Infinity)`),null);
    assert.equal(run(`ordinal_walk_higher_fs_batch([1,4],32,Infinity)`),null,'unsafe numeric reconstruction declines');
    assert.equal(run(`ordinal_walk_higher_fs_batch([1,101],3,10)`),null);
    assert.equal(run(`ordinal_walk_higher_fs_batch([1,2],3,10)`),null);
    assert.equal(JSON.stringify(before),snapshot,'later jobs cannot mutate returned terms');
    before[0][0]=999;
    assert.equal(JSON.stringify(run(`ordinal_walk_higher_fs_batch([1,3,10,37],3,20)`)),snapshot);
    const input=[1,3,10,37];context.higherInput=input;
    run(`ordinal_walk_higher_fs_batch(higherInput,3,20)`);
    input[3]=36;
    run(`ordinal_walk_higher_fs_batch(higherInput,2,6)`);
    assert.equal(JSON.stringify(run(`ordinal_walk_higher_fs_batch([1,3,10,37],3,20)`)),snapshot);
});

test('full counts above 1,3 stay exact against the original path across sizes and bases', () => {
    for(const base of [2,3,4]) {
        for(const max of [3,4,5,6]) {
            const expected=reference(`ordinal_walk_count_steps('1,3','1,4',${max},${base})`);
            const actual=run(`ordinal_walk_count_steps('1,3','1,4',${max},${base})`);
            assert.equal(actual.steps,expected.steps,`${max}/${base}`);
        }
    }
    assert.equal(run(`ordinal_walk_count_steps('1,3','1,4',6,3).steps`),181639n);
});

test('one-million-step higher-dimensional lookups and cold count-backs stay exact', () => {
    for(const [start,max,expected] of [
        ['1,3',8,'1,3,7,14,27,52,33,29'],
        ['1,3,2',15,'1,3,2,1,2,4,7,4,6,8,8,7,8,3,1'],
    ]) {
        const worker=run(`ordinal_walk_create_advancer('${start}',1000000n,${max},3)`);
        let tick,prior=0n;
        do {
            tick=worker.step(10000);
            assert.ok(tick.countedSteps>=prior);
            assert.ok(tick.countedSteps<=1000000n);
            prior=tick.countedSteps;
        } while(!tick.done);
        assert.equal(tick.result.status,'ok');
        assert.equal(tick.result.result,expected);
        assert.equal(tick.countedSteps,1000000n);
        const back=run(`ordinal_walk_create_counter('${start}','${expected}',${max},3).step()`);
        assert.equal(back.result.steps,1000000n);
        assert.equal(back.countedSteps,1000000n);
    }
});

test('browser loads higher-dimensional batching before the counter', () => {
    const html=fs.readFileSync(path.join(__dirname,'../main.html'),'utf8');
    const batch=html.indexOf('src="compare-higher.js?v=higher-3"');
    assert.ok(batch>=0 && batch<html.indexOf('src="search.js'));
});


test('higher-dimensional count UI exposes the active path and remains cancellable', () => {
    try {
        for(const [id,value] of Object.entries({compare_start:'1,3,2',compare_target:'1,4',compare_max_terms:'15',compare_base:'3',compare_speed:'1'}))element(id).value=value;
        run(`ordinal_compare_set_mode('count');ordinal_compare_run()`);
        assert.match(element('compare_result').innerHTML,/batched JavaScript engine/);
        assert.match(element('compare_result').innerHTML,/steps counted/);
        assert.equal(element('compare_cancel').hidden,false);
        const job=run('ordinal_compare_job_id');
        run('ordinal_compare_cancel(false)');
        assert.ok(run('ordinal_compare_job_id')>job);
        assert.equal(run('ordinal_compare_timer'),null);
    } finally { run('ordinal_compare_cancel(false)'); }
});
