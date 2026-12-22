const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run, context } = require('./helpers/compare-app.cjs');

test('completed complex advances enable immediate exact repeat and count-back', () => {
    const memo=run('new Map()'); context.advanceMemo=memo;
    const first=run(`ordinal_walk_create_advancer('1,3',1000000n,10,3,advanceMemo).step(Infinity)`);
    assert.equal(first.done,true); assert.equal(first.result.status,'ok');
    assert.equal(first.result.result,'1,3,4,6,10,16,19,10,7,5');
    assert.ok(first.work>10000);
    context.advanceTarget=first.result.result;
    const repeat=run(`ordinal_walk_create_advancer('1,3',1000000n,10,3,advanceMemo).step(1)`);
    const back=run(`ordinal_walk_create_counter('1,3',advanceTarget,10,3,advanceMemo).step(1)`);
    const cold=run(`ordinal_walk_create_counter('1,3',advanceTarget,10,3,new Map()).step(Infinity)`);
    assert.equal(repeat.done,true); assert.equal(repeat.work,0);
    assert.equal(repeat.result.result,first.result.result);
    assert.equal(repeat.countedSteps,1000000n);
    assert.equal(back.done,true); assert.equal(back.work,0);
    assert.equal(back.result.steps,1000000n); assert.equal(back.result.steps,cold.result.steps);
    assert.ok(cold.work>10000);
});

test('completed counts allow exact forward selection at their known step count', () => {
    const r=run(`(() => {
        const memo=new Map();
        const count=ordinal_walk_create_counter('1,3','1,3,2',10,11,memo).step(Infinity);
        const advance=ordinal_walk_create_advancer('1,3',count.result.steps,10,11,memo).step(1);
        return {count,advance};
    })()`);
    assert.equal(r.count.result.steps,60003n);
    assert.equal(r.advance.done,true); assert.equal(r.advance.work,0);
    assert.equal(r.advance.result.result,'1,3,2');
    assert.equal(r.advance.result.steps,r.count.result.steps);
});

test('partial work is never cached and cap reuse reports the real distance', () => {
    const r=run(`(() => {
        const memo=new Map(), a=ordinal_walk_create_advancer('1,3',1000000n,10,3,memo);
        const partial=a.step(1);
        const unavailable=ordinal_walk_completed_advance(memo,'1,3',1000000n,10,3);
        const capMemo=new Map();
        const cap=ordinal_walk_create_advancer('1,98',100000n,2,3,capMemo).step(Infinity);
        const repeat=ordinal_walk_create_advancer('1,98',200000n,2,3,capMemo).step(1);
        const hit=ordinal_walk_create_advancer('1,98',cap.result.stepsToCap,2,3,capMemo).step(1);
        const wrongBase=ordinal_walk_completed_advance(capMemo,'1,98',200000n,2,4);
        const wrongTerms=ordinal_walk_completed_advance(capMemo,'1,98',200000n,3,3);
        return {partial,unavailable,cap,repeat,hit,wrongBase,wrongTerms};
    })()`);
    assert.equal(r.partial.done,false);assert.equal(r.unavailable,null);
    assert.equal(r.cap.result.status,'exceeds_cap');assert.equal(r.cap.result.result,'1,100');
    assert.equal(r.repeat.work,0);assert.equal(r.repeat.result.status,'exceeds_cap');
    assert.equal(r.repeat.result.stepsToCap,r.cap.result.stepsToCap);
    assert.equal(r.repeat.countedSteps,r.cap.result.stepsToCap);
    assert.equal(r.hit.result.status,'ok');assert.equal(r.hit.result.result,'1,100');
    assert.equal(r.wrongBase,null);assert.equal(r.wrongTerms,null);
});

test('non-fixed starts and non-fixed typed targets reuse only actual endpoints', () => {
    const r=run(`(() => {
        const memo=new Map();
        const count=ordinal_walk_create_counter('1,2,3','1,2,4',10,2,memo).step(Infinity);
        const jump=ordinal_walk_create_advancer('1,2,3',count.result.steps,10,2,memo).step(1);
        const cold=ordinal_walk_create_advancer('1,2,3',count.result.steps,10,2,new Map()).step(Infinity);
        return {count,jump,cold};
    })()`);
    assert.equal(r.count.result.skippedTarget,true);
    assert.equal(r.jump.work,0);
    assert.equal(r.jump.result.result,r.count.result.effectiveTarget);
    assert.equal(r.jump.result.result,r.cold.result.result);
});
