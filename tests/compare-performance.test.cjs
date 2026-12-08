const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run, context } = require('./helpers/compare-app.cjs');

test('bulk CNF counts and selects agree with literal +1 walks across bases and sizes', () => {
    for (const base of [2, 3, 4, 7]) {
        for (const max of [5, 7, 8]) {
            // Independent oracle: actually press +1, without any compare helpers.
            const walk = run(`(() => {
                const out = ['1,1'];
                let cur = [1,1];
                while (Y_Sequence.cmp(cur.join(','), '1,2,4') < 0) {
                    cur = ordinal_walk_next(cur, ${max}, ${base});
                    out.push(cur.join(','));
                }
                return out;
            })()`);
            const last = walk.length - 1;
            for (let sample = 0; sample < 12; sample++) {
                const i = Math.floor(sample * last / 12);
                const j = Math.min(last, i + 1 + (sample * 17) % (last - i));
                const res = run(`ordinal_walk_count_steps('${walk[i]}', '${walk[j]}', ${max}, ${base})`);
                assert.equal(res.steps, BigInt(j - i), `count ${base}/${max}: ${i}->${j}`);
                const adv = run(`ordinal_walk_advance_steps('${walk[i]}', ${j - i}n, ${max}, ${base})`);
                assert.equal(adv.result, walk[j], `select ${base}/${max}: ${i}+${j-i}`);
            }
        }
    }
});

test('bulk ranks handle open boundaries, zero, non-fixed starts and additive prefixes', () => {
    const walk = run(`(() => {
        const out = ['']; let cur = [];
        do { cur = ordinal_walk_next(cur, 8, 3); out.push(cur.join(',')); }
        while (cur.join(',') !== '1,2,4');
        return out;
    })()`);
    // A literal fixed-point list tests the public bulk primitive independently
    // of the counter's choice to enable the shortcut for a particular interval.
    for (let sample = 0; sample < 60; sample++) {
        const i = sample * 13 % (walk.length - 1);
        const j = Math.min(walk.length - 1, i + 1 + sample * 7 % (walk.length - i - 1));
        context.lo = walk[i] ? walk[i].split(',').map(Number) : [];
        context.hi = walk[j].split(',').map(Number);
        for (const inclusive of [false, true]) {
            assert.equal(run(`ordinal_walk_cnf_interval(lo, hi, ${inclusive}, 8, 3, new Map())`),
                BigInt(j - i - (inclusive ? 0 : 1)));
        }
    }
    // The base-th epsilon tower must be excluded, not mistaken for a fixed CNF.
    assert.equal(run(`ordinal_walk_count_steps('1,2,3,4,5', '1,2,4', 50, 3).steps`), 1n);
    assert.equal(run(`ordinal_walk_count_steps('1,2,3,4,5,1', '1,2,4', 50, 3).steps`), 1n);
    // A large finite, non-fixed start must not be rounded before ranking.
    assert.equal(run(`ordinal_walk_count_steps('1,1,1,1', '1,2,2', 50, 3).steps`), 13n);
    const adv = run(`ordinal_walk_advance_steps('1,2,2,1', 150n, 20, 3)`);
    assert.equal(run(`ordinal_walk_count_steps('1,2,2,1', '${adv.result}', 20, 3).steps`), 150n);
});

test('trillion-step lookups and counts above Number.MAX_SAFE_INTEGER stay exact', () => {
    // Cold memo; the fast count must finish without traversing a single FS node.
    const count = run(`ordinal_walk_create_counter('1,1', '1,2,4', 60, 3).step(1)`);
    assert.equal(count.done, true);
    assert.equal(count.work, 0);
    assert.equal(count.result.steps, 42863925628988350n);
    for (const [max, base, steps] of [
        [50, 3, '1000000000000'],
        [60, 3, '10000000000000000'],
        [40, 10, '1000000000000'],
        [20, 1000000000, '1000000'],
    ]) {
        const tick = run(`ordinal_walk_create_advancer('1,1', ${steps}n, ${max}, ${base}).step(500)`);
        assert.equal(tick.done, true);
        assert.equal(tick.result.status, 'ok');
        const back = run(`ordinal_walk_create_counter('1,1', '${tick.result.result}', ${max}, ${base}).step(500)`);
        assert.equal(back.done, true);
        assert.equal(back.result.steps, BigInt(steps));
    }
});

test('higher-order intervals and large term budgets retain exact chunkable fallback', () => {
    const expected = [[8, 8696n], [9, 49788n], [10, 300702n]];
    for (const [max, steps] of expected) {
        assert.equal(run(`ordinal_walk_count_steps('1,1', '1,3', ${max}, 3).steps`), steps);
    }
    assert.equal(run(`ordinal_walk_cnf_interval([1,1], [1,3], true, 30, 3, new Map())`), null);
    assert.equal(run(`ordinal_walk_cnf_interval([1,1], [1,2,3], true, 257, 3, new Map())`), 254n);
    assert.equal(run(`ordinal_walk_cnf_interval([1,1], [1,2,4], true, 1001, 3, new Map())`), null);
    // The deadline is checked before any fallback node is expanded. Resuming
    // after a yield must not change either a counter or an advancer's answer.
    for (const factory of [
        `ordinal_walk_create_counter('1,1','1,3',8,3)`,
        `ordinal_walk_create_advancer('1,2,4',1000n,10,3)`,
    ]) {
        const result = run(`(() => {
            const a = ${factory};
            const paused = a.step(Infinity, -Infinity);
            let tick;
            do { tick = a.step(17); } while (!tick.done);
            return { paused, result: tick.result, expected: (${factory}).step().result };
        })()`);
        assert.equal(result.paused.done, false);
        assert.equal(result.paused.work, 0);
        assert.deepEqual(result.result, result.expected);
    }
});

test('generating functions match a saturated base-digit identity and isolate cached settings', () => {
    // At base 2 there are nine possible exponents below ω² (two ternary
    // digits). With at least 72 terms all 3^9 coefficient combinations fit.
    // This closed-form oracle is independent of generating-function ranking.
    assert.equal(run(`ordinal_walk_count_steps('1,1', '1,2,3,3', 72, 2).steps`), 3n ** 9n - 2n);
    const results = run(`(() => {
        const memo = new Map();
        return [[10,3], [8,7], [10,2], [10,3]].map(([m,b]) => {
            const cached = ordinal_walk_cnf_interval([1,1], [1,2,4], true, m, b, memo);
            const cold = ordinal_walk_cnf_interval([1,1], [1,2,4], true, m, b, new Map());
            return [cached, cold];
        });
    })()`);
    for (const [cached, cold] of results) assert.equal(cached, cold);
});


test('epsilon counts use the exact generating-function fast path up to 1000 terms', () => {
    for (const base of [3, 4, 10]) {
        const small = run(`ordinal_walk_create_counter('1,1','1,2,4',256,${base},new Map()).step(1)`);
        const extended = run(`ordinal_walk_create_counter('1,1','1,2,4',257,${base},new Map()).step(1)`);
        const large = run(`ordinal_walk_create_counter('1,1','1,2,4',1000,${base},new Map()).step(1)`);
        assert.equal(extended.done, true);
        assert.equal(large.done, true);
        assert.equal(large.work, 0);
        assert.ok(extended.result.steps >= small.result.steps);
        assert.ok(large.result.steps >= extended.result.steps);
        assert.equal(large.result.steps, run(`ordinal_walk_make_cnf_index(1000,${base}).cumulative([1,2,4],true) - ordinal_walk_make_cnf_index(1000,${base}).cumulative([1,1],true)`));
    }
});
