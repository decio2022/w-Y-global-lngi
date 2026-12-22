const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run, context, element } = require('./helpers/compare-app.cjs');

test('count progress reports actual BigInt steps, not internal subproblems', () => {
    const c = run(`ordinal_walk_create_counter('1,1','1,3',8,3)`);
    let before = 0n, tick;
    do {
        tick = c.step(31);
        assert.ok(tick.countedSteps >= before);
        assert.ok(tick.countedSteps <= 8696n);
        before = tick.countedSteps;
    } while (!tick.done);
    assert.equal(tick.countedSteps, tick.result.steps);
    assert.equal(tick.countedSteps, 8696n);
    assert.notEqual(BigInt(tick.work), tick.countedSteps);
    const bulk = run(`ordinal_walk_create_counter('1,1','1,2,4',60,3).step(1)`);
    assert.equal(bulk.countedSteps, 42863925628988350n);
    assert.equal(bulk.work, 0);
    assert.equal(run(`ordinal_walk_create_advancer('1,1',0n,5,3).step().countedSteps`), 0n);
    assert.equal(run(`ordinal_walk_create_counter('1,1','1,1',5,3).step().countedSteps`), 0n);
});

test('single-pass selection agrees with literal walks, handles warm caches and the cap', () => {
    const walk = run(`(() => {
        const out = ['1,1']; let cur = [1,1];
        while (cur.join(',') !== '1,10') {
            cur = ordinal_walk_next(cur,3,2); out.push(cur.join(','));
        }
        return out;
    })()`);
    for (const start of [0, 5, 19, walk.length - 1]) {
        for (const delta of [...new Set([1, 2, 7, Math.max(1, walk.length - start - 1), walk.length - start, walk.length - start + 1])]) {
            context.from = walk[start];
            context.delta = BigInt(delta);
            const memo = run('new Map()');
            context.memo = memo;
            // Prime exact subtree counts: selection must descend through a
            // cached interval containing N, not count its whole size as skipped.
            run(`ordinal_walk_create_counter(from,'1,10',3,2,memo).step()`);
            const selector = run(`ordinal_walk_create_selector(from,from.split(',').map(Number),delta,3,2,memo,[1,10])`);
            let tick, previous = 0n;
            do {
                tick = selector.step(3);
                assert.ok(tick.countedSteps >= previous);
                assert.ok(tick.countedSteps <= BigInt(delta));
                previous = tick.countedSteps;
            } while (!tick.done);
            if (start + delta < walk.length) {
                assert.equal(tick.result.status, 'ok');
                assert.equal(tick.result.result, walk[start + delta]);
                assert.equal(tick.countedSteps, BigInt(delta));
            } else {
                assert.equal(tick.result.status, 'exceeds_cap');
                assert.equal(tick.countedSteps, BigInt(walk.length - 1 - start));
                assert.equal(tick.result.stepsToCap, tick.countedSteps);
            }
            assert.deepEqual(selector.step(), tick, 'completed worker must remain stable');
        }
    }
});

test('ordered selection preserves non-fixed starts and additive-prefix restoration', () => {
    for (const start of ['1,1,1,1', '1,2,2,1', '1,2,4']) {
        for (const delta of [1, 2, 7, 50]) {
            context.start = start;
            const expected = run(`(() => {
                let seq = start.split(',').map(Number);
                for (let i = 0; i < ${delta}; i++) seq = ordinal_walk_next(seq,8,3);
                return seq.join(',');
            })()`);
            const tick = run(`ordinal_walk_create_selector(start,start.split(',').map(Number),${delta}n,8,3,new Map()).step()`);
            assert.equal(tick.result.status, 'ok');
            assert.equal(tick.result.result, expected);
            assert.equal(tick.countedSteps, BigInt(delta));
        }
    }
});

test('10-million-step lookup is exact, monotonic and chunkable with a cold cache', () => {
    const worker = run(`ordinal_walk_create_advancer('1,1',10000000n,10,5)`);
    const paused = worker.step(Infinity, -Infinity);
    assert.equal(paused.done, false);
    assert.equal(paused.countedSteps, 0n);
    let tick, previous = 0n, work = 0;
    do {
        tick = worker.step(4096);
        assert.ok(tick.countedSteps >= previous);
        assert.ok(tick.countedSteps <= 10000000n);
        assert.ok(tick.work >= work);
        previous = tick.countedSteps;
        work = tick.work;
    } while (!tick.done);
    assert.equal(tick.result.status, 'ok');
    assert.equal(tick.result.result, '1,2,4,8,16,28,33,26,37,33');
    assert.equal(tick.result.steps, 10000000n);
    assert.equal(tick.countedSteps, 10000000n);
    assert.ok(tick.work < 550000, 'selection should skip counted intervals rather than walk ten million times');
    assert.deepEqual(worker.step(), tick);
    const back = run(`ordinal_walk_create_counter('1,1','${tick.result.result}',10,5).step()`);
    assert.equal(back.result.steps, 10000000n);
    assert.equal(back.countedSteps, back.result.steps);
});

test('progress UI uses actual counts and does not relabel work as steps', () => {
    const originals = run(`({ counter: ordinal_walk_create_counter, advance: ordinal_walk_create_advancer })`);
    try {
        element('compare_start').value = '1,1';
        element('compare_target').value = '1,3';
        element('compare_steps').value = '10,000,000';
        element('compare_max_terms').value = '10';
        element('compare_base').value = '5';
        run(`ordinal_walk_create_counter = ordinal_walk_create_advancer = () => ({
            step() { return { done: false, result: null, work: 123456789, countedSteps: 42n }; }
        }); ordinal_compare_set_mode('count'); ordinal_compare_run();`);
        assert.match(element('compare_result').innerHTML, /At least 42 steps counted/);
        assert.doesNotMatch(element('compare_result').innerHTML, /subproblems|123,456,789/);
        run(`ordinal_compare_set_mode('advance'); ordinal_compare_run()`);
        assert.match(element('compare_result').innerHTML, /42 \/ 10,000,000 steps resolved/);
        assert.doesNotMatch(element('compare_result').innerHTML, /subproblems|123,456,789/);
    } finally {
        run('ordinal_compare_cancel(false)');
        context.savedCounter = originals.counter;
        context.savedAdvance = originals.advance;
        run('ordinal_walk_create_counter = savedCounter; ordinal_walk_create_advancer = savedAdvance');
    }
});

test('message scheduling removes nested timeout delays and remains cancellable', () => {
    const queue = [];
    context.MessageChannel = class {
        constructor() {
            this.port1 = {};
            this.port2 = { postMessage: id => queue.push(() => this.port1.onmessage({ data: id })) };
        }
    };
    try {
        run(`var dispatchCount = 0;
            var cancelledTask = ordinal_compare_schedule(() => dispatchCount += 100);
            ordinal_compare_clear_schedule(cancelledTask);
            ordinal_compare_schedule(() => dispatchCount++);`);
        assert.equal(queue.length, 2);
        while (queue.length) queue.shift()();
        assert.equal(run('dispatchCount'), 1);
        assert.equal(run('ordinal_compare_tasks.size'), 0);
    } finally {
        delete context.MessageChannel;
        run('ordinal_compare_channel = null; ordinal_compare_tasks.clear()');
    }
});
