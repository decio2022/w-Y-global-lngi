const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run } = require('./helpers/compare-app.cjs');

test('hereditary rank/unrank agrees with literal walks, including arbitrary starts', () => {
    for (const base of [2, 3, 4, 7]) {
        const result = run(`(() => {
            const index = ordinal_walk_make_hereditary_index(${base});
            let cur = [];
            for (let n = 0; n < 600; n++) {
                if (index.rank(cur) !== BigInt(n)) return ['rank', n, cur];
                if (index.sequence(BigInt(n)).join(',') !== cur.join(',')) return ['sequence', n];
                if (index.size(BigInt(n)) !== BigInt(cur.length)) return ['size', n];
                if (n % 47 === 0) {
                    const direct = ordinal_walk_direct_advance(cur, 23n, 200, ${base});
                    let expected = cur;
                    for (let k = 0; k < 23; k++) expected = ordinal_walk_next(expected, 200, ${base});
                    if (direct.join(',') !== expected.join(',')) return ['advance', n];
                }
                cur = ordinal_walk_next(cur, 200, ${base});
            }
            return null;
        })()`);
        assert.equal(result, null, `base ${base}: ${JSON.stringify(result)}`);
    }
});

test('prefix-size proof checks every preceding index, not just output length', () => {
    for (const base of [2, 3, 7]) {
        const result = run(`(() => {
            const index = ordinal_walk_make_hereditary_index(${base});
            let maximum = 0n;
            for (let n = 0n; n < 1000n; n++) {
                const size = index.size(n);
                if (size > maximum) maximum = size;
                if (index.maxPrefixSize(n) !== maximum) return n;
            }
            return null;
        })()`);
        assert.equal(result, null);
    }
    // The output fits 129 terms but some preceding terms do not. Using the
    // untruncated rank here would silently change the requested walk.
    assert.equal(run(`ordinal_walk_direct_advance([1,1],100000000n,129,3)`), null);
    assert.equal(run(`ordinal_walk_make_hereditary_index(3).maxPrefixSize(100000002n)`), 183n);
    const bounded = run(`ordinal_walk_create_advancer('1,1',100000000n,129,3).step(500)`);
    assert.equal(bounded.done, true);
    assert.equal(run(`ordinal_walk_direct_count([1,1],[${bounded.result.result}],129,3)`), null);
    const back = run(`ordinal_walk_create_counter('1,1','${bounded.result.result}',129,3).step(500)`);
    assert.equal(back.result.steps, 100000000n);
});

test('interval-size proof matches brute-force maxima and literal bounded walks', () => {
    for (const base of [2,3,4,7,20]) {
        const result = run(`(() => {
            const index=ordinal_walk_make_hereditary_index(${base});
            for (let lo=0;lo<400;lo+=7) {
                let max=0n;
                for (let hi=lo;hi<Math.min(600,lo+100);hi++) {
                    const size=index.size(BigInt(hi)); if (size>max) max=size;
                    if(index.maxIntervalSize(BigInt(lo),BigInt(hi))!==max) return ['max',lo,hi];
                    if (hi>lo && hi%31===0 && index.maxPrefixSize(BigInt(hi))>max && index.fits(BigInt(hi),Number(max),BigInt(lo))) {
                        let current=index.sequence(BigInt(lo));
                        for(let j=lo;j<hi;j++) current=ordinal_walk_next(current,Number(max),${base});
                        const direct=ordinal_walk_direct_advance(index.sequence(BigInt(lo)),BigInt(hi-lo),Number(max),${base});
                        if (!direct || current.join(',')!==direct.join(',')) return ['walk',lo,hi];
                    }
                }
            }
            return null;
        })()`);
        assert.equal(result,null,`base ${base}: ${JSON.stringify(result)}`);
    }
});

test('direct rank and selection also apply at smaller term limits when proven safe', () => {
    for (const [base,terms,steps] of [[2,18,100],[3,36,1000],[4,66,10000],[7,117,100000]]) {
        const tick=run(`ordinal_walk_create_advancer('1,1',${steps},${terms},${base}).step(1)`);
        assert.equal(tick.done,true); assert.equal(tick.work,0);
        assert.equal(tick.result.steps,BigInt(steps));
        const bounded=run(`ordinal_walk_cnf_interval([1,1],[${tick.result.result}],true,${terms},${base},new Map())`);
        assert.equal(bounded,BigInt(steps));
        const back=run(`ordinal_walk_create_counter('1,1','${tick.result.result}',${terms},${base}).step(1)`);
        assert.equal(back.done,true); assert.equal(back.work,0); assert.equal(back.result.steps,bounded);
    }
    // Smaller budgets are not silently raised; decline if the interval fails.
    assert.equal(run(`ordinal_walk_direct_advance([1,1],1000n,35,3)`),null);
});

test('100-million direct lookup independently matches bounded polynomial counts', () => {
    for (const terms of [200, 1000, 1000000]) {
        const tick = run(`ordinal_walk_create_advancer('1,1',100000000n,${terms},3).step(1)`);
        assert.equal(tick.done, true);
        assert.equal(tick.result.status, 'ok');
        assert.equal(tick.result.maxTerms, terms);
        assert.equal(tick.countedSteps, 100000000n);
        assert.equal(tick.work, 0);
        // Independent algorithm: length-bounded generating functions, NOT the
        // new public direct-count shortcut (which would be a circular test).
        const bounded = run(`ordinal_walk_cnf_interval([1,1],[${tick.result.result}],true,200,3,new Map())`);
        assert.equal(bounded, 100000000n);
        const back = run(`ordinal_walk_create_counter('1,1','${tick.result.result}',${terms},3).step(1)`);
        assert.equal(back.result.steps, bounded);
        assert.equal(back.countedSteps, bounded);
    }
});

test('direct indexing declines epsilon cutoff, non-fixed words and oversized work', () => {
    assert.equal(run(`ordinal_walk_direct_count([1,1],[1,2,4],200,3)`), null);
    assert.equal(run(`ordinal_walk_direct_advance([1,2,3,4,5],1n,200,3)`), null);
    assert.equal(run(`ordinal_walk_direct_advance([1,1,1,1],1n,200,3)`), null);
    assert.equal(run(`ordinal_walk_direct_advance([1,2,4],1n,200,3)`), null);
    assert.equal(run(`ordinal_walk_direct_advance([1,1],1n << 2049n,1000000,3)`), null);
    assert.equal(run(`ordinal_walk_direct_count([1,2],[1,1],200,3)`), null);
    assert.equal(run(`ordinal_walk_make_hereditary_index(3).sequence(4n**4097n-1n)`), null);
    // Too many coefficients, invalid forests, and unsafe bases never receive
    // a guessed rank; the original engine remains authoritative.
    assert.equal(run(`ordinal_walk_make_hereditary_index(3).rank([1,3])`), null);
    assert.equal(run(`ordinal_walk_make_hereditary_index(Number.MAX_SAFE_INTEGER+1)`), null);
});
