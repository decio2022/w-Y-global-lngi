const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run, context, element, trigger } = require('./helpers/compare-app.cjs');

test('work-rate multiplier is bounded, defaults safely and scales the actual slice budget', () => {
    const originalClock = run('ordinal_walk_now');
    context.clock = () => 1000;
    context.probe = { step: (budget, deadline) => ({ budget, deadline }) };
    try {
        run('ordinal_walk_now = clock');
        for (const [value, speed] of [['',1], ['abc',1], ['Infinity',1], ['-2',1], ['0',1], ['0.1',0.25], ['0.5',0.5], ['1',1], ['4',4], ['99',8]]) {
            element('compare_speed').value = value;
            assert.equal(run('ordinal_compare_speed()'), speed);
            for (const first of [true, false]) {
                const tick = run(`ordinal_compare_slice(probe, ${first})`);
                assert.equal(tick.budget, Math.floor((first ? 2500 : 8000) * speed));
                assert.equal(tick.deadline, 1000 + 8 * speed);
            }
        }
    } finally {
        context.savedClock = originalClock;
        run('ordinal_walk_now = savedClock');
        element('compare_speed').value = '1';
    }
});

test('100-million-step lookup and count stay exact at different work rates', () => {
    const expected = '1,2,3,4,3,4,3,4,3,2,1,2,3,4,3,4,3,3,3,2,3,2,2,1,2,2,1,1,1';
    for (const speed of [0.25, 1, 4, 8]) {
        element('compare_speed').value = String(speed);
        const worker = run(`ordinal_walk_create_advancer('1,1',100000000n,30,3)`);
        context.activeWorker = worker;
        let tick, previous = 0n, slices = 0;
        do {
            tick = run('ordinal_compare_slice(activeWorker)');
            assert.ok(tick.countedSteps >= previous);
            assert.ok(tick.countedSteps <= 100000000n);
            previous = tick.countedSteps;
            assert.ok(++slices < 1000, 'bounded fast-path regression');
        } while (!tick.done);
        assert.equal(tick.result.status, 'ok');
        assert.equal(tick.result.steps, 100000000n);
        assert.equal(tick.result.result, expected);
        assert.equal(tick.countedSteps, 100000000n);
        assert.ok(tick.work < 500, 'must skip branches, not enumerate 100 million sequences');
        const back = run(`ordinal_walk_create_counter('1,1','${expected}',30,3).step(500)`);
        assert.equal(back.done, true);
        assert.equal(back.result.steps, 100000000n);
        assert.equal(back.countedSteps, back.result.steps);
    }
    element('compare_speed').value = '1';
});

test('work-rate changes apply to the next slice without cancelling the running job', () => {
    const original = run('ordinal_walk_create_counter');
    context.pending = { step: () => ({ done: false, result: null, work: 5, countedSteps: 42n }) };
    try {
        element('compare_start').value = '1,1';
        element('compare_target').value = '1,3';
        element('compare_max_terms').value = '10';
        element('compare_base').value = '5';
        element('compare_speed').value = '1';
        run('ordinal_walk_create_counter = () => pending; ordinal_compare_set_mode("count"); ordinal_compare_run()');
        const job = run('ordinal_compare_job_id');
        element('compare_speed').value = '4';
        trigger('compare_speed', 'input');
        trigger('compare_speed', 'change');
        assert.equal(run('ordinal_compare_job_id'), job);
        assert.equal(element('compare_cancel').hidden, false);
        assert.equal(run('ordinal_compare_speed()'), 4);
        assert.match(element('compare_result').innerHTML, /42 steps counted/);
        assert.match(element('compare_result').innerHTML, /steps\/s/);
        assert.doesNotMatch(element('compare_result').innerHTML, /168 steps counted/);
    } finally {
        run('ordinal_compare_cancel(false)');
        context.originalCounter = original;
        run('ordinal_walk_create_counter = originalCounter');
        element('compare_speed').value = '1';
    }
});
