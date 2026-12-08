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
