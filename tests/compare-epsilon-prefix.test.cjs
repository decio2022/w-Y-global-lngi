const {test} = require('node:test');
const assert = require('node:assert/strict');
const {run} = require('./helpers/compare-app.cjs');

test('large higher-order counts start with the proven exact epsilon prefix', () => {
    for (const base of [3,4]) for (const max of [257,1000]) {
        const prefix = run(`ordinal_walk_create_counter('1,1','1,2,4',${max},${base},new Map()).step(1).result.steps`);
        const tick = run(`ordinal_walk_create_counter('1,1','1,3',${max},${base},new Map()).step(0)`);
        assert.equal(tick.done, false);
        assert.equal(tick.work, 0);
        assert.ok(tick.countedSteps >= prefix);
        const next = run(`ordinal_walk_next([1,2,4],${max},${base}).join(',')`);
        const whole = run(`ordinal_walk_create_counter('1,1','${next}',${max},${base},new Map()).step(10)`);
        assert.equal(whole.done, true);
        assert.equal(whole.result.steps, prefix + 1n);
    }
});

test('base two uses its own landing point rather than caching an unreachable epsilon', () => {
    const prefix = run(`ordinal_walk_create_counter('1,1','1,3',300,2,new Map()).step(1).result.steps`);
    const total = run(`ordinal_walk_create_counter('1,1','1,3,1',300,2,new Map()).step(2).result.steps`);
    assert.equal(total, prefix + 1n);
});

test('25-term base-3 comparison accounts for epsilon prefix before the remaining traversal', () => {
    const prefix = run("ordinal_walk_create_counter('1,1','1,2,4',25,3,new Map()).step(1).result.steps");
    assert.equal(prefix, 27091839n);
    const tick = run("ordinal_walk_create_counter('1,1','1,3',25,3,new Map()).step(0)");
    assert.equal(tick.done, false);
    assert.equal(tick.work, 0);
    assert.ok(tick.countedSteps >= prefix);
});

test('extended prefix shortcut matches the independent interval traversal for varied starts', () => {
    for (const base of [3,4]) for (const max of [6,8]) {
        for (const start of ['1,1','1,1,1,1','1,2','1,2,2','1,2,3']) {
            const actual = run(`ordinal_walk_create_counter('${start}','1,3',${max},${base},new Map()).step(Infinity)`);
            const reference = run(`ordinal_walk_make_interval_counter([${start}],[1,3],true,${max},${base},new Map()).step(Infinity)`);
            assert.equal(actual.result.steps,reference.val,`${start} / ${max} / ${base}`);
        }
    }
});

// Independent bounded coefficient DP for the 16 base-3 hereditary exponents
// below 1,2,3,3; does not use the production CNF rank implementation.
function base3IntervalOracle(max) {
    function size(n) {
        let sum=0;
        for (let i=0;n;i++,n=Math.floor(n/4)) sum+=(n%4)*(1+size(i));
        return sum;
    }
    let hist=Array(max+1).fill(0n); hist[0]=1n;
    for (let i=0;i<16;i++) {
        const weight=1+size(i), next=Array(max+1).fill(0n);
        for (let j=0;j<=max;j++) for (let d=0;d<=3 && j+d*weight<=max;d++)
            next[j+d*weight]+=hist[j];
        hist=next;
    }
    // Exclude zero and the two forests at or below 1,1,1.
    return hist.reduce((a,b)=>a+b,0n)-3n;
}

test('extended below-epsilon ranks agree with an independent bounded coefficient DP', () => {
    for (const max of [257,300,1000]) {
        const count=run(`ordinal_walk_cnf_interval([1,1,1],[1,2,3,3],true,${max},3,new Map())`);
        assert.equal(count,base3IntervalOracle(max));
        const tick=run(`ordinal_walk_create_counter('1,1,1','1,2,3,3',${max},3,new Map()).step(1)`);
        assert.equal(tick.done,true);
        assert.equal(tick.result.steps,count);
    }
});

test('extended rank declines oversized endpoints, budgets and higher-order intervals', () => {
    assert.equal(run(`ordinal_walk_cnf_interval([1,1],[1,2,4],true,1001,3,new Map())`),null);
    assert.equal(run(`ordinal_walk_cnf_interval([1,1],[1,3],true,257,3,new Map())`),null);
    assert.equal(run(`ordinal_walk_cnf_interval([1,1],Array(17).fill(1),true,257,3,new Map())`),null);
});
