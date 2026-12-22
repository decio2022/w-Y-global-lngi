const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { run, context } = require('./helpers/compare-app.cjs');
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname, '..', 'true-y.js'), 'utf8'), context);

function reference(expr) {
    run('ordinal_walk_high_prefix_enabled = false');
    try { return run(expr); } finally { run('ordinal_walk_high_prefix_enabled = true'); }
}
function strings(value) { return Array.from(value, String); }

test('high-prefix index matches original independent Y and ω-Y next steps under both limit modes', () => {
    let checks = 0;
    for (const k of [5, 8]) for (const max of [4, 5, 6]) for (const base of [2, 3, 4]) {
        for (const sum of [null, 1 + k + 3, 1 + k + 5]) for (const system of ['w', 'y']) {
            const cap = sum === null ? [1, 100] : [1, sum - 1];
            let arr = [1, k];
            for (let i = 0; i < 7; i++) {
                const args = `${JSON.stringify(arr)},${max},${base}`;
                const expr = system === 'w' ? `ordinal_walk_next(${args},${JSON.stringify(cap)},${sum})`
                    : `true_y_next(${args},${sum})`;
                const plan = run(`ordinal_walk_high_prefix_interval(${JSON.stringify(arr)},1n,${max},${base},${JSON.stringify(cap)},${sum},'advance')`);
                if (!plan) break;
                const expected = reference(expr);
                assert.equal(plan.end.join(','), expected.join(','), `${system} ${args} sum=${sum}`);
                assert.equal(run(expr).join(','), expected.join(','));
                arr = Array.from(expected); checks++;
            }
        }
    }
    assert.ok(checks > 400);
});

test('1,58 advances and counts without invoking the expensive maximizers', () => {
    const result = run(`(() => {
        const a=maximizeordinal, b=true_y_maximize;
        maximizeordinal=()=>{throw Error('unexpected ω-Y maximizer')};
        true_y_maximize=()=>{throw Error('unexpected Y maximizer')};
        try {
            const w=ordinal_walk_next([1,58,1,1,1],10,3,[1,100],null);
            const y=true_y_next([1,58,1,1,1],10,3,null);
            const advance=ordinal_walk_create_advancer('1,58',4n,10,3).step(Infinity).result;
            const count=ordinal_walk_count_steps('1,58','1,58,1,2',10,3);
            const yw=true_y_create_worker('advance','1,58',4n,10,3,null,true).step(Infinity).result;
            return {w,y,advance,count,yw};
        } finally { maximizeordinal=a; true_y_maximize=b }
    })()`);
    assert.equal(result.w.join(','), '1,58,1,2');
    assert.equal(result.y.join(','), '1,58,1,2');
    assert.equal(result.advance.result, '1,58,1,2');
    assert.equal(result.count.steps, 4n);
    assert.equal(result.yw.steps, 4n);
    assert.deepEqual(strings(result.yw.stepArray), ['1,58','1,58,1','1,58,1,1','1,58,1,1,1','1,58,1,2']);
    context.prefixResult = result.advance;
    assert.deepEqual(strings(run('ordinal_compare_build_step_array(prefixResult)')),
        ['(1,58)','(1,58,1)','(1,58,1,1)','(1,58,1,1,1)','(1,58,1,2)']);
});

test('bounded intervals count and reconstruct sparse sum-limited walks', () => {
    const w = run(`ordinal_walk_create_advancer('1,58',5n,5,3,null,null,64).step(Infinity).result`);
    const y = run(`true_y_create_worker('advance','1,58',5n,5,3,64,true).step(Infinity).result`);
    assert.equal(w.result, y.result);
    const target = w.result;
    assert.equal(run(`ordinal_walk_count_steps('1,58','${target}',5,3,0,64).steps`), 5n);
    assert.equal(run(`true_y_create_worker('count','1,58','${target}',5,3,64,true).step(Infinity).result.steps`), 5n);
    let seq = [1,58];
    const path = ['1,58'];
    for (let i=0;i<5;i++) {
        seq=Array.from(reference(`true_y_next(${JSON.stringify(seq)},5,3,64)`)); path.push(seq.join(','));
    }
    assert.deepEqual(strings(y.stepArray),path);
    context.prefixSumResult=w;
    assert.deepEqual(strings(run('ordinal_compare_build_step_array(prefixSumResult)')),path.map(x=>`(${x})`));
});

test('unsupported intervals and cap boundaries stay on original path', () => {
    for (const expr of [
        `ordinal_walk_high_prefix_interval([1,58],1n,60,3,[1,100],null,'advance')`,
        `ordinal_walk_high_prefix_interval([1,100],1n,10,3,[1,100],null,'advance')`,
        `ordinal_walk_high_prefix_interval([1,58,2],1n,10,3,[1,100],null,'advance')`,
        `ordinal_walk_high_prefix_interval([1,58],1n,10,3,[1,58],59,'advance')`,
        `ordinal_walk_high_prefix_interval([1,58],[1,59],10,3,[1,100],null,'count')`,
    ]) assert.equal(run(expr), null, expr);
    assert.equal(run(`ordinal_walk_next([1,100],10,3,[1,100],null).join(',')`),'1,1');
    assert.equal(run(`true_y_next([1,100],10,3,null).join(',')`),'1,100');
});
