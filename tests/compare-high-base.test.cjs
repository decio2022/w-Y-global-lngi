const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run, context } = require('./helpers/compare-app.cjs');

function reference(code) {
    return run(`(() => {
        const batch=ordinal_walk_higher_fs_batch, tail=ordinal_walk_higher_tail_upper, terminal=ordinal_walk_tail_upper;
        try {
            ordinal_walk_higher_fs_batch=null;ordinal_walk_higher_tail_upper=null;
            ordinal_walk_tail_upper=(a,b)=>ordinal_walk_arr_cmp(a,[1,3])>0?null:terminal(a,b);
            return ${code};
        } finally {
            ordinal_walk_higher_fs_batch=batch;ordinal_walk_higher_tail_upper=tail;ordinal_walk_tail_upper=terminal;
        }
    })()`);
}

test('large bases use bounded higher-dimensional batches without raw fallback', () => {
    const result=run(`(() => {
        const original=Y_Sequence.fs;let calls=0;
        try {
            Y_Sequence.fs=(...args)=>{calls++;return original(...args)};
            const out=[];
            for(const base of [33,64,1000,1000000000]) {
                const batch=ordinal_walk_get_fs_batch([1,4],base,8);
                out.push({base,batch});
            }
            return {calls,out};
        } finally {Y_Sequence.fs=original;}
    })()`);
    assert.equal(result.calls,0,'do not fall back just because base exceeds 32');
    for(const {batch} of result.out) {
        assert.ok(batch.length<=8,'expansion work depends on requested prefix, not the base');
        assert.ok(batch[batch.length-1].length>=8);
        assert.deepEqual(Array.from(batch[0]),[1,3]);
    }
    assert.equal(run(`ordinal_walk_higher_fs_batch([1,4],64,Infinity)`),null,'unbounded full materialization still declines');
});

test('bounded prefixes at high indices agree with full original raw FS', () => {
    for(const sequence of ['1,4','1,3,3','1,3,10','1,3,10,37']) {
        for(const base of [16,33,64]) {
            const raw=run(`Y_Sequence.fs('${sequence}',${base})`).split(',').map(Number);
            for(const length of [3,6,9]) {
                const actual=run(`ordinal_walk_raw_fs_prefix('${sequence}',${base},${length})`);
                assert.deepEqual(Array.from(actual),raw.slice(0,length),`${sequence}/${base}/${length}`);
                const batch=run(`ordinal_walk_higher_fs_batch([${sequence}],${base},${length})`);
                assert.notEqual(batch,null);
                for(let k=0;k<batch.length;k++) {
                    const expected=run(`Y_Sequence.fs('${sequence}',${k+1})`).split(',').map(Number).slice(0,-1);
                    assert.deepEqual(Array.from(batch[k]),expected.slice(0,batch[k].length));
                }
            }
        }
    }
});

test('base-th endpoint exclusion uses the real base, not the useful-copy budget', () => {
    assert.equal(run(`ordinal_walk_count_steps('1,3','1,4',3,2).steps`),10n);
    for(const base of [16,64,1000000000]) {
        const count=run(`ordinal_walk_count_steps('1,3','1,4',3,${base})`);
        assert.equal(count.steps,11n);
        assert.equal(count.base,base);
        const hit=run(`ordinal_walk_advance_steps('1,3',10n,3,${base})`);
        assert.equal(hit.result,'1,3,10','FS[2] stays included when 2 < actual base');
        assert.equal(hit.base,base);
        assert.equal(run(`ordinal_walk_advance_steps('1,3',11n,3,${base}).result`),'1,4');
    }
});

test('high-base full counts stay equal to the raw reference without altering settings', () => {
    for(const [terms,base] of [[4,8],[5,16],[6,12],[6,64]]) {
        const expected=reference(`ordinal_walk_count_steps('1,3','1,4',${terms},${base})`);
        const actual=run(`ordinal_walk_count_steps('1,3','1,4',${terms},${base})`);
        assert.equal(actual.steps,expected.steps,`${terms}/${base}`);
        assert.equal(actual.maxTerms,terms);
        assert.equal(actual.base,base);
    }
    const large=run(`ordinal_walk_create_counter('1,3','1,4',6,1000000000).step()`);
    assert.equal(large.result.steps,213457n);
    assert.equal(large.result.base,1000000000);
    assert.ok(large.work<2000,'bounded summation must avoid per-predecessor frames');
    assert.equal(run(`ordinal_walk_create_counter('1,3','1,4',8,64).engine`),'batched JavaScript');
});

test('wide terminal blocks preserve open intervals, ordered selection, deadlines and progress', () => {
    const lo='1,3,10,37,1';
    for(const value of [32,33,34,65,100]) {
        const hi=`1,3,10,37,${value}`;
        for(const inclusive of [false,true]) {
            const expected=reference(`ordinal_walk_make_interval_counter([${lo}],[${hi}],${inclusive},6,64,new Map()).step().val`);
            const worker=run(`ordinal_walk_make_interval_counter([${lo}],[${hi}],${inclusive},6,64,new Map())`);
            assert.equal(worker.step(Infinity,-Infinity).used,0);
            let tick,prior=0n;
            do {
                tick=worker.step(3);
                assert.ok(tick.countedSteps>=prior);
                prior=tick.countedSteps;
            }while(!tick.done);
            assert.equal(tick.val,expected,`${hi}/${inclusive}`);
            if(inclusive) {
                const jump=run(`ordinal_walk_advance_steps('${lo}',${expected}n,6,64)`);
                assert.equal(jump.result,hi);
            }
        }
    }
});

test('million-step high-base selection and independent cold count-back remain exact', () => {
    const expected='1,3,7,14,27,50,33,3';
    const worker=run(`ordinal_walk_create_advancer('1,3',1000000n,8,64)`);
    let tick,prior=0n;
    do {
        tick=worker.step(7000);
        assert.ok(tick.countedSteps>=prior);
        prior=tick.countedSteps;
    } while(!tick.done);
    assert.equal(tick.result.result,expected);
    assert.equal(tick.result.base,64);
    assert.equal(tick.countedSteps,1000000n);
    const back=reference(`ordinal_walk_count_steps('1,3','${expected}',8,64)`);
    assert.equal(back.steps,1000000n);
});
