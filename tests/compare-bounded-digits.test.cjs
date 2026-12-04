const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run, context } = require('./helpers/compare-app.cjs');

// Independent, deliberately straightforward digit DP. It iterates each
// possible coefficient rather than using the production sliding window.
function slowCount(n, base, budget) {
    const B=BigInt(base)+1n, digits=[];
    while(n>0n) {digits.push(Number(n%B));n/=B;}
    function size(n) {
        let sum=0;
        for(let i=0;n;i++,n=Math.floor(n/(base+1))) sum+=(n%(base+1))*(1+size(i));
        return sum;
    }
    let loose=new Map(), tight=0;
    for(let i=digits.length-1;i>=0;i--) {
        const w=1+size(i), next=new Map();
        const add=(k,v)=>next.set(k,(next.get(k)||0n)+v);
        for(const [cost,count] of loose) for(let d=0;d<=base && cost+d*w<=budget;d++) add(cost+d*w,count);
        if(tight!==null) {
            for(let d=0;d<digits[i] && tight+d*w<=budget;d++) add(tight+d*w,1n);
            tight=tight+digits[i]*w<=budget?tight+digits[i]*w:null;
        }
        loose=next;
    }
    let total=tight===null?0n:1n;
    for(const count of loose.values())total+=count;
    return total;
}

test('bounded digit counts match brute-force forests at small bases and budgets', () => {
    for(const base of [2,3,4,7,25]) {
        const index=run(`ordinal_walk_make_hereditary_index(${base})`);
        function size(n) {let t=0;for(let i=0;n;i++,n=Math.floor(n/(base+1)))t+=(n%(base+1))*(1+size(i));return t;}
        for(let budget=0;budget<=20;budget++) {
            let expected=0n;
            for(let n=0;n<450;n++) {
                if(size(n)<=budget)expected++;
                if(n%17===0 || n===449) assert.equal(index.boundedCumulative(BigInt(n),budget),expected,`${base}/${budget}/${n}`);
            }
        }
    }
});

test('bounded counts agree with the separate CNF polynomial and honor epsilon boundaries', () => {
    for(const base of [2,3,4,7]) {
        const index=run(`ordinal_walk_make_hereditary_index(${base})`);
        for(const n of [20n,75n,300n,1000n,5000n]) for(const terms of [8,12,20,32]) {
            const target=index.sequence(n);
            if(!target || target.length>terms || !index.beforeEpsilon(n))continue;
            context.digitTarget=Array.from(target);
            const actual=run(`ordinal_walk_bounded_direct_count([1,1],digitTarget,${terms},${base})`);
            const reference=run(`ordinal_walk_cnf_interval([1,1],digitTarget,true,${terms},${base},new Map())`);
            assert.equal(actual,reference,`${base}/${terms}/${n}`);
        }
    }
    assert.equal(run(`ordinal_walk_bounded_direct_count([1,1],[1,2,4],300,2)`),null);
    assert.equal(run(`ordinal_walk_bounded_direct_count([1,1,1,1],[1,2],300,3)`),null);
    assert.equal(run(`ordinal_walk_make_hereditary_index(3).boundedCumulative(10n**33n,10001)`),null);
});

test('bounded exact e33-scale counts work across bases without raising the term budget', () => {
    for(const base of [3,4,7,31,63]) {
        const index=run(`ordinal_walk_make_hereditary_index(${base})`);
        const n=10n**33n+2n, terms=Number(index.size(n));
        assert.ok(base<terms);
        assert.ok(index.maxPrefixSize(n)>BigInt(terms));
        const target=Array.from(index.sequence(n));
        context.digitSeq=target.join(',');
        const tick=run(`ordinal_walk_create_counter('1,1',digitSeq,${terms},${base}).step(1)`);
        assert.equal(tick.done,true,`base ${base}`);
        assert.equal(tick.work,0);
        const expected=slowCount(n,base,terms)-slowCount(2n,base,terms);
        assert.equal(tick.result.steps,expected,`base ${base}`);
        assert.ok(expected<10n**33n);
        assert.equal(tick.result.maxTerms,terms);
    }
});
