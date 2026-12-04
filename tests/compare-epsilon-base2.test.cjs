const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run } = require('./helpers/compare-app.cjs');

// Independent coefficient DP: the forests below the base-2 epsilon tower
// correspond to 27 ternary digits. At base 2 the excluded tower and ε₀
// both maximize to 1,3. A digit at position i costs one root plus
// the size of i's hereditary ternary representation. This does not call the
// production CNF index, interval proof, or hereditary size function.
function epsilonCount(terms) {
    function size(n) {
        let result=0;
        for(let i=0;n;i++,n=Math.floor(n/3)) result+=(n%3)*(1+size(i));
        return result;
    }
    let hist=[1n];
    for(let i=0;i<27;i++) {
        const weight=1+size(i), next=Array(hist.length+2*weight).fill(0n);
        for(let k=0;k<hist.length;k++) for(let d=0;d<=2;d++) next[k+d*weight]+=hist[k];
        hist=next;
    }
    assert.equal(hist.length-1,378);
    return hist.slice(0,terms+1).reduce((a,b)=>a+b,0n)-2n;
}

test('base-2 epsilon counts work for large arbitrary term budgets without a lookup table', () => {
    for (const terms of [200,256,257,300,377,378,400,1000,1000000]) {
        const tick=run(`ordinal_walk_create_counter('1,1','1,2,4',${terms},2).step(20)`);
        assert.equal(tick.done,true,`budget ${terms}`);
        assert.equal(tick.result.steps,epsilonCount(terms),`budget ${terms}`);
        assert.equal(tick.countedSteps,tick.result.steps);
        assert.equal(tick.result.effectiveTarget,'1,3');
        assert.equal(tick.result.skippedTarget,true);
        if(terms>=378)assert.equal(tick.work,0);
    }
    assert.equal(epsilonCount(378),3n**27n-2n);
});

test('saturated coefficient index preserves inclusive and open interval counts', () => {
    for (const terms of [257,300,377,378,400,1000]) {
        const original=run(`ordinal_walk_make_cnf_index(${terms},2)`);
        for(const [lo,hi] of [['1,1','1,2,4'],['1,2','1,2,3,3'],['1,2,3,1','1,2,4']]) {
            for(const inclusive of [true,false]) {
                const actual=run(`ordinal_walk_cnf_interval([${lo}],[${hi}],${inclusive},${terms},2,new Map())`);
                const expected=original.cumulative(hi.split(',').map(Number),inclusive)-original.cumulative(lo.split(',').map(Number),true);
                assert.equal(actual,expected,`${terms}: ${lo} -> ${hi}, inclusive=${inclusive}`);
            }
        }
    }
});

test('later targets reuse the exact 1,3 prefix for arbitrary valid starts', () => {
    for (const terms of [257,300,377,378,1000]) {
        for (const [start,subtract] of [['1,1',0n],['1,1,1',0n],['1,2',1n]]) {
            const tick=run(`ordinal_walk_create_counter('${start}','1,3,1',${terms},2,new Map()).step(2)`);
            assert.equal(tick.done,true,`${start}, ${terms}`);
            assert.equal(tick.result.steps,epsilonCount(terms)-subtract+1n);
            assert.equal(tick.result.effectiveTarget,'1,3,1');
        }
    }
    assert.equal(run(`ordinal_walk_next([1,3],300,2).join(',')`),'1,3,1');
    assert.equal(run(`ordinal_walk_next([1,2,4],300,2).join(',')`),'1,3');
});

test('direct epsilon boundary handles exact advances and respects the term budget', () => {
    const steps=3n**27n-2n;
    const direct=run(`ordinal_walk_create_advancer('1,1',${steps}n,378,2).step(1)`);
    assert.equal(direct.done,true);assert.equal(direct.work,0);
    assert.equal(direct.result.result,'1,3');assert.equal(direct.result.steps,steps);
    const last=run(`ordinal_walk_make_hereditary_index(2).sequence(3n**27n-1n)`);
    assert.equal(last.length,378);
    assert.equal(run(`ordinal_walk_next([${Array.from(last).join(',')}],378,2).join(',')`),'1,3');
    assert.equal(run(`ordinal_walk_direct_advance([1,1],${steps}n,377,2)`),null);
    assert.equal(run(`ordinal_walk_direct_count([1,1],[1,3],377,2)`),null);
    assert.equal(run(`ordinal_walk_direct_count([1,1],[1,3],378,2)`),steps);
    assert.equal(run(`ordinal_walk_direct_count([1,1],[1,2,4],378,2)`),null);
    assert.equal(run(`ordinal_walk_direct_advance([1,1],${steps+1n}n,378,2)`),null);
    // Base 3 has a much larger excluded tower; it must not use base-2's index.
    assert.equal(run(`ordinal_walk_direct_count([1,1],[1,2,4],1000,3)`),null);
});
