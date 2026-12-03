// Run from any directory: node scripts/benchmark-compare.cjs
// Measures the engine (not DOM rendering), with a fresh memo per operation.
const { performance } = require('node:perf_hooks');
const { run } = require('../tests/helpers/compare-app.cjs');
const assert = require('node:assert/strict');

function measure(label, code, describe) {
    const start = performance.now();
    const result = run(code);
    const elapsed = performance.now() - start;
    console.log(`${label}: ${elapsed.toFixed(2)} ms; ${describe(result)}`);
    return result;
}

measure('Count 1,1 → ε_0 (60 terms, base 3)',
    `ordinal_walk_create_counter('1,1','1,2,4',60,3).step(500)`, r => {
        assert.equal(r.done, true);
        assert.equal(r.result.steps, 42863925628988350n);
        return `${r.result.steps} exact steps, ${r.work} FS subproblems`;
    });
const adv = measure('Advance +1 trillion (50 terms, base 3)',
    `ordinal_walk_create_advancer('1,1',1000000000000n,50,3).step(500)`, r => {
        assert.equal(r.done, true);
        assert.equal(r.result.status, 'ok');
        return `${r.work} FS subproblems, ${r.result.result.split(',').length} output terms`;
    });
measure('Count back to the trillion-step result',
    `ordinal_walk_count_steps('1,1','${adv.result.result}',50,3)`, r => {
        assert.equal(r.steps, 1000000000000n);
        return `${r.steps} exact steps`;
    });
measure('Higher-order fallback: full 1,1 → 1,3 (10 terms, base 3)',
    `ordinal_walk_create_counter('1,1','1,3',10,3).step()`, r => {
        assert.equal(r.result.steps, 300702n);
        assert.ok(r.work < 70000);
        return `${r.result.steps} exact steps, ${r.work} FS subproblems`;
    });

if (process.argv.includes('--extended')) {
    for (const [terms, base, steps] of [[10, 4, 5607549n], [11, 3, 1890402n]]) {
        measure(`Higher-order full walk (${terms} terms, base ${base})`,
            `ordinal_walk_create_counter('1,1','1,3',${terms},${base}).step()`, r => {
                assert.equal(r.result.steps, steps);
                return `${r.result.steps} exact steps, ${r.work} FS subproblems`;
            });
    }
}

if (process.argv.includes('--ten-million')) {
    const tenMillion = measure('Advance exactly 10 million (10 terms, base 5, cold memo)',
        `ordinal_walk_create_advancer('1,1',10000000n,10,5).step()`, r => {
            assert.equal(r.result.status, 'ok');
            assert.equal(r.result.result, '1,2,4,8,16,28,33,26,37,33');
            assert.equal(r.countedSteps, 10000000n);
            return `${r.countedSteps} actual steps resolved; ${r.work} internal subproblems`;
        });
    measure('Count exactly 10 million back (10 terms, base 5, cold memo)',
        `ordinal_walk_create_counter('1,1','${tenMillion.result.result}',10,5).step()`, r => {
            assert.equal(r.result.steps, 10000000n);
            assert.equal(r.countedSteps, r.result.steps);
            return `${r.countedSteps} actual steps counted; ${r.work} internal subproblems`;
        });
}

if (process.argv.includes('--hundred-million')) {
    const hundredMillion = measure('Advance exactly 100 million (30 terms, base 3, cold memo)',
        `ordinal_walk_create_advancer('1,1',100000000n,30,3).step(500)`, r => {
            assert.equal(r.done, true);
            assert.equal(r.result.status, 'ok');
            assert.equal(r.countedSteps, 100000000n);
            assert.equal(r.result.result, '1,2,3,4,3,4,3,4,3,2,1,2,3,4,3,4,3,3,3,2,3,2,2,1,2,2,1,1,1');
            return `${r.countedSteps} actual steps; ${r.work} internal subproblems (CNF fast path)`;
        });
    measure('Count exactly 100 million back (30 terms, base 3, cold memo)',
        `ordinal_walk_create_counter('1,1','${hundredMillion.result.result}',30,3).step(500)`, r => {
            assert.equal(r.done, true);
            assert.equal(r.result.steps, 100000000n);
            assert.equal(r.countedSteps, r.result.steps);
            return `${r.countedSteps} actual steps counted`;
        });
}

// Time-box difficult cases instead of implying that the easy CNF example
// demonstrates universal throughput. Construction time is included.
if (process.argv.includes('--hundred-million-matrix')) {
    let missed = 0;
    for (const [terms, base] of [[129,3], [200,3], [1000,3], [10,5], [11,4], [12,4]]) {
        const start = performance.now();
        const worker = run(`ordinal_walk_create_advancer('1,1',100000000n,${terms},${base})`);
        const deadline = run('ordinal_walk_now()') + Math.max(0, 3000 - (performance.now() - start));
        const result = worker.step(Infinity, deadline);
        const elapsed = performance.now() - start;
        const completed = result.done && result.result.status === 'ok';
        const met = completed && elapsed <= 3000;
        if (!met) missed++;
        console.log(`${met ? 'PASS' : 'MISS'} +100 million / ${terms} terms / base ${base}: ` +
            `${elapsed.toFixed(2)} ms; ${result.countedSteps} accounted steps; ` +
            `${result.work} internal subproblems; ${result.done ? result.result.status : 'unfinished'}`);
        if (completed) {
            assert.equal(result.countedSteps, 100000000n);
            if (terms <= 256 && base === 3) {
                const check = run(`ordinal_walk_cnf_interval([1,1],[${result.result.result}],true,${terms},${base},new Map())`);
                assert.equal(check, 100000000n);
            }
        }
    }
    console.log(`3-second target: ${missed === 0 ? 'all cases passed' : `${missed} case(s) still missed the target`}.`);
    if (missed) process.exitCode = 1;
}
