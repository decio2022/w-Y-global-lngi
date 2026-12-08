const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { run, context } = require('./helpers/compare-app.cjs');
vm.runInContext(fs.readFileSync('compare-y.js', 'utf8'), context);

test('bounded normal and Y counts return an unfinished Infinity sentinel and a proven lower bound', () => {
    for (const factory of [
        "ordinal_walk_create_counter('1,1','1,3',8,3,new Map())",
        "y_compare_create_worker('count','1,2','1,10',5,3)"
    ]) {
        const tick = run(`ordinal_compare_bounded_counter(${factory}, 1).step(Infinity)`);
        assert.equal(tick.done, true);
        assert.equal(tick.result.status, 'bounded');
        assert.equal(tick.result.sentinel.toString(), 'Infinity');
        assert.equal(typeof tick.result.lowerBound, 'bigint');
        assert.ok(tick.result.lowerBound >= 0n);
    }
});

test('completed and invalid results remain exact and the bound is independent of slice size', () => {
    assert.equal(run("ordinal_compare_bounded_counter(ordinal_walk_create_counter('1,1','1,1',4,3),1).step(Infinity).result.steps"), 0n);
    assert.equal(run("ordinal_compare_bounded_counter(y_compare_create_worker('count','bad','1,3',4,3),1).step(Infinity).result.status"), 'error');
    const results = run(`(() => {
        const w = ordinal_compare_bounded_counter(y_compare_create_worker('count','1,2','1,10',5,3), 3);
        const ticks = [];
        do { ticks.push(w.step(1)); } while (!ticks[ticks.length-1].done);
        return ticks;
    })()`);
    assert.equal(results.at(-1).result.status, 'bounded');
    assert.equal(results.at(-1).work, 3);
});
