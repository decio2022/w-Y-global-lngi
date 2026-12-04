const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run, context } = require('./helpers/compare-app.cjs');

test('direct additive counts agree with literal bounded walks across bases and terms', () => {
    for (const base of [2,3,4,7]) for(const terms of [6,10,16]) {
        const walk=run(`(() => {let a=[1,3], out=[a.join(',')]; for(let k=0;k<200;k++) {a=ordinal_walk_next(a,${terms},${base});out.push(a.join(','));}return out;})()`);
        let successes=0;
        for (let i=0;i<150;i+=7) for(let j=i+1;j<Math.min(i+24,walk.length);j+=5) {
            const lo=walk[i].split(',').map(Number), hi=walk[j].split(',').map(Number);
            context.addLo=lo; context.addHi=hi;
            const direct=run(`ordinal_walk_direct_additive_count(addLo,addHi,${terms},${base})`);
            if(direct!==null) { successes++; assert.equal(direct,BigInt(j-i),`${base}/${terms}: ${walk[i]} -> ${walk[j]}`); }
            const tick=run(`ordinal_walk_create_counter('${walk[i]}','${walk[j]}',${terms},${base}).step(Infinity)`);
            assert.equal(tick.result.steps,BigInt(j-i));
        }
        assert.ok(successes>0,`expected some proven intervals for ${base}/${terms}`);
    }
});

test('additive proof agrees with walks near ancestor base cutoffs', () => {
    for (const base of [2,3,4]) for(const terms of [8,12]) for (const start of ['1,2','1,2,2','1,3,2','1,2,4']) {
        const walk=run(`(() => {let a=[${start}],out=[a.join(',')];for(let i=0;i<100;i++){a=ordinal_walk_next(a,${terms},${base});out.push(a.join(','));}return out})()`);
        for(let i=1;i<75;i+=9) for(let j=i+1;j<Math.min(101,i+18);j+=4) {
            context.addLo=walk[i].split(',').map(Number);context.addHi=walk[j].split(',').map(Number);
            const direct=run(`ordinal_walk_direct_additive_count(addLo,addHi,${terms},${base})`);
            if(direct!==null) assert.equal(direct,BigInt(j-i),`${base}/${terms} ${walk[i]} -> ${walk[j]}`);
        }
    }
});

test('large common-prefix counts work beyond the old bounded polynomial cutoff', () => {
    for (const base of [3,4,7]) {
        const index=run(`ordinal_walk_make_hereditary_index(${base})`);
        const amount=10n**10n;
        const suffix=Array.from(index.sequence(amount+2n));
        const terms=Number(index.maxPrefixSize(amount+2n))+2;
        assert.ok(terms>256);
        context.addTarget='1,3,'+suffix.join(',');
        const tick=run(`ordinal_walk_create_counter('1,3,1,1',addTarget,${terms},${base}).step(1)`);
        assert.equal(tick.done,true);assert.equal(tick.work,0);
        assert.equal(tick.result.steps,amount);
        assert.equal(tick.result.skippedTarget,false);
        // Independent bounded-CNF polynomial at this suffix length, where it
        // fits under the original 256-term cutoff; use a smaller interval.
        const smaller=1000000n;
        const a=Array.from(index.sequence(smaller+2n));
        context.addShort=a;
        assert.equal(run(`ordinal_walk_cnf_interval([1,1],addShort,true,256,${base},new Map())`),smaller);
        context.addTarget='1,3,'+a.join(',');
        assert.equal(run(`ordinal_walk_create_counter('1,3,1,1',addTarget,${terms},${base}).step(1).result.steps`),smaller);
    }
});

test('unfixed targets are maximized before any additive shortcut', () => {
    const result=run(`ordinal_walk_create_counter('1,2,1,2,1,2,1,1,1','1,2,1,2,1,2,1,2',150,3).step(Infinity)`);
    assert.equal(result.result.skippedTarget,true);
    assert.equal(result.result.effectiveTarget,'1,2,2');
    assert.equal(result.result.steps,1n);
    assert.equal(run(`ordinal_walk_next([1,2,1,2,1,2,1,1,1],150,3).join(',')`),'1,2,2');
});
