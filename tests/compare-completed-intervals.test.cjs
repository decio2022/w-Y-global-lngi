const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { run, context } = require('./helpers/compare-app.cjs');

test('extending a higher-order comparison reuses only the completed exact prefix', () => {
    const result = run(`(() => {
        const memo = new Map();
        const first = ordinal_walk_create_counter('1,3,4','1,3,5',9,3,memo).step(Infinity);
        const extended = ordinal_walk_create_counter('1,3,4','1,3,5,1',9,3,memo).step(Infinity);
        const cold = ordinal_walk_create_counter('1,3,4','1,3,5,1',9,3,new Map()).step(Infinity);
        const again = ordinal_walk_create_counter('1,3,4','1,3,5,1',9,3,memo).step(Infinity);
        return { first, extended, cold, again };
    })()`);
    assert.equal(result.first.result.steps, 164771n);
    assert.equal(result.extended.result.steps, 164772n);
    assert.equal(result.extended.result.steps, result.cold.result.steps);
    assert.equal(result.extended.countedSteps, result.extended.result.steps);
    assert.ok(result.cold.work > 10000);
    assert.ok(result.extended.work < 10, 'reuse the proven prefix instead of recounting it');
    assert.equal(result.again.result.steps, result.extended.result.steps);
    assert.equal(result.again.work, 0);
});

test('a compiled count can be extended above 1,3 without recounting its prefix', () => {
    context.completedIntervalModule = new WebAssembly.Module(
        fs.readFileSync(path.join(__dirname, '../native/compare-count.wasm')));
    const r = run(`(() => {
        const old = ordinal_walk_kernel_module;
        try {
            ordinal_walk_kernel_module = completedIntervalModule;
            const memo = new Map();
            const first = ordinal_walk_create_counter('1,1','1,3',10,3,memo).step(Infinity);
            // Clone the ordinary DP memo but not the separate completed-prefix
            // cache: this is the previous engine after the same compiled run.
            const withoutPrefix = new Map(memo);
            const warm = ordinal_walk_create_counter('1,1','1,3,1',10,3,memo).step(Infinity);
            const previous = ordinal_walk_create_counter('1,1','1,3,1',10,3,withoutPrefix).step(Infinity);
            return {first, warm, previous};
        } finally { ordinal_walk_kernel_module = old; }
    })()`);
    assert.equal(r.first.result.steps, 300702n);
    assert.equal(r.warm.result.steps, 300703n);
    assert.equal(r.warm.result.steps, r.previous.result.steps);
    assert.equal(r.warm.work, 0);
    assert.ok(r.previous.work > 50000);
});

test('cached prefixes preserve incremental progress, skipped targets and non-fixed starts', () => {
    const result = run(`(() => {
        const memo = new Map();
        const a = ordinal_walk_create_counter('1,3,4','1,3,5',8,3,memo).step(Infinity);
        const w = ordinal_walk_create_counter('1,3,4','1,3,6',8,3,memo);
        const paused = w.step(0);
        let tick, previous = paused.countedSteps, monotone = true;
        do { tick = w.step(4); if (tick.countedSteps < previous) monotone = false; previous = tick.countedSteps; } while (!tick.done);
        const cold = ordinal_walk_create_counter('1,3,4','1,3,6',8,3,new Map()).step(Infinity);
        const nonfixedMemo = new Map();
        const n1 = ordinal_walk_create_counter('1,3,4,1,1,1','1,3,5',4,2,nonfixedMemo).step(Infinity);
        const n2 = ordinal_walk_create_counter('1,3,4,1,1,1','1,3,6,1,1,1',4,2,nonfixedMemo).step(Infinity);
        const nCold = ordinal_walk_create_counter('1,3,4,1,1,1','1,3,6,1,1,1',4,2,new Map()).step(Infinity);
        return {a, paused, tick, cold, monotone, n1, n2, nCold};
    })()`);
    assert.equal(result.paused.done, false);
    assert.ok(result.paused.countedSteps >= result.a.result.steps);
    assert.ok(result.monotone);
    assert.equal(result.tick.result.steps, result.cold.result.steps);
    assert.equal(result.tick.countedSteps, result.cold.result.steps);
    assert.equal(result.n2.result.steps, result.nCold.result.steps);
    assert.equal(result.n2.result.effectiveTarget, result.nCold.result.effectiveTarget);
    assert.equal(result.n2.result.skippedTarget, result.nCold.result.skippedTarget);
});

test('partial jobs never publish a completed prefix; entries are scoped and bounded', () => {
    const r = run(`(() => {
        const memo = new Map();
        const w = ordinal_walk_create_counter('1,3,4','1,3,5',8,3,memo);
        const partial = w.step(1);
        const before = ordinal_walk_completed_prefix(memo,'1,3,4',[1,3,6],8,3);
        const finished = w.step(Infinity);
        const valid = ordinal_walk_completed_prefix(memo,'1,3,4',[1,3,6],8,3);
        const wrongBase = ordinal_walk_completed_prefix(memo,'1,3,4',[1,3,6],8,2);
        const wrongTerms = ordinal_walk_completed_prefix(memo,'1,3,4',[1,3,6],7,3);
        const wrongStart = ordinal_walk_completed_prefix(memo,'1,3,3',[1,3,6],8,3);
        const earlier = ordinal_walk_completed_prefix(memo,'1,3,4',[1,3,4,1],8,3);
        for (let i=0;i<40;i++) ordinal_walk_remember_interval(memo,'1,3,4',[1,3,4,i+1],8,3,BigInt(i));
        return {partial, before, finished, valid, wrongBase, wrongTerms, wrongStart, earlier,
            size: ordinal_walk_completed_intervals.get(memo).length};
    })()`);
    assert.equal(r.partial.done, false);
    assert.equal(r.before, null);
    assert.equal(r.valid.steps, r.finished.result.steps);
    assert.equal(r.wrongBase, null);
    assert.equal(r.wrongTerms, null);
    assert.equal(r.wrongStart, null);
    assert.equal(r.earlier, null);
    assert.equal(r.size, 32);
});

test('reused ranges agree with fresh exact counts for multiple bases and term limits', () => {
    for (const base of [2, 3, 4]) for (const max of [4, 5, 6]) {
        const values = run(`(() => {
            const memo=new Map(), out=[];
            for (const target of ['1,3,4','1,3,4,1','1,3,5','1,3,6','1,4']) {
                const warm=ordinal_walk_create_counter('1,3',target,${max},${base},memo).step(Infinity);
                const cold=ordinal_walk_create_counter('1,3',target,${max},${base},new Map()).step(Infinity);
                out.push([warm.result.steps,cold.result.steps,warm.result.effectiveTarget,cold.result.effectiveTarget]);
            }
            return out;
        })()`);
        for (const [warm, cold, end, coldEnd] of values) {
            assert.equal(warm, cold, `base ${base}, terms ${max}`);
            assert.equal(end, coldEnd);
        }
    }
});
