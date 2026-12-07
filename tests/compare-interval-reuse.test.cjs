const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run, context } = require('./helpers/compare-app.cjs');

test('completed high-base endpoint counts give exact arbitrary subintervals immediately', () => {
    const r=run(`(() => {
        const memo=new Map();
        const left=ordinal_walk_create_counter('1,3','1,3,2',10,11,memo).step(Infinity);
        const right=ordinal_walk_create_counter('1,3','1,3,4',10,11,memo).step(Infinity);
        const warm=ordinal_walk_create_counter('1,3,2','1,3,4',10,11,memo).step(1);
        const cold=ordinal_walk_create_counter('1,3,2','1,3,4',10,11,new Map()).step(Infinity);
        return {left,right,warm,cold};
    })()`);
    assert.equal(r.left.result.steps,60003n);
    assert.equal(r.right.result.steps,1300271n);
    assert.equal(r.warm.done,true); assert.equal(r.warm.work,0);
    assert.equal(r.warm.result.steps,1240268n);
    assert.equal(r.warm.result.steps,r.right.result.steps-r.left.result.steps);
    assert.equal(r.warm.result.steps,r.cold.result.steps);
    assert.ok(r.cold.work>10000);
});

test('fast results are cached and can be combined across a shared exact origin', () => {
    const result=run(`(() => {
        const memo=new Map();
        const a=ordinal_walk_create_counter('1,1','1,2',50,11,memo).step(1);
        const b=ordinal_walk_create_counter('1,1','1,2,1',50,11,memo).step(1);
        const c=ordinal_walk_reuse_interval(memo,[1,2],[1,2,1],50,11);
        const again=ordinal_walk_create_counter('1,2','1,2,1',50,11,memo).step(1);
        return {a,b,c,again};
    })()`);
    assert.equal(result.a.work,0); assert.equal(result.b.work,0);
    assert.equal(result.c,1n); assert.equal(result.again.result.steps,1n);
});

test('reuse requires matching settings, common origin, and completed reachable endpoints', () => {
    const r=run(`(() => {
        const memo=new Map();
        ordinal_walk_remember_interval(memo,'1,3',[1,3,2],10,11,60003n);
        ordinal_walk_remember_interval(memo,'1,3',[1,3,4],10,11,1300271n);
        const valid=ordinal_walk_reuse_interval(memo,[1,3,2],[1,3,4],10,11);
        const wrongBase=ordinal_walk_reuse_interval(memo,[1,3,2],[1,3,4],10,12);
        const wrongTerms=ordinal_walk_reuse_interval(memo,[1,3,2],[1,3,4],9,11);
        const missing=ordinal_walk_reuse_interval(memo,[1,3,3],[1,3,4],10,11);
        const mixed=new Map();
        ordinal_walk_remember_interval(mixed,'1,3',[1,3,2],10,11,60003n);
        ordinal_walk_remember_interval(mixed,'1,2',[1,3,4],10,11,1300271n);
        const unrelated=ordinal_walk_reuse_interval(mixed,[1,3,2],[1,3,4],10,11);
        const partialMemo=new Map(), worker=ordinal_walk_create_counter('1,3','1,3,4',10,11,partialMemo);
        const tick=worker.step(1);
        const partial=ordinal_walk_reuse_interval(partialMemo,[1,3,2],[1,3,4],10,11);
        return {valid,wrongBase,wrongTerms,missing,unrelated,partial,tick};
    })()`);
    assert.equal(r.valid,1240268n);
    for(const k of ['wrongBase','wrongTerms','missing','unrelated','partial'])assert.equal(r[k],null,k);
    assert.equal(r.tick.done,false);
});

test('connected completed intervals are added and subtracted without recounting', () => {
    const r=run(`(() => {
        const memo=new Map();
        const ab=ordinal_walk_create_counter('1,3,1','1,3,2',10,11,memo).step(Infinity);
        const bc=ordinal_walk_create_counter('1,3,2','1,3,3',10,11,memo).step(Infinity);
        const ac=ordinal_walk_create_counter('1,3,1','1,3,3',10,11,memo).step(1);
        const cold=ordinal_walk_create_counter('1,3,1','1,3,3',10,11,new Map()).step(Infinity);
        return {ab,bc,ac,cold};
    })()`);
    assert.equal(r.ac.done,true); assert.equal(r.ac.work,0);
    assert.equal(r.ac.result.steps,r.ab.result.steps+r.bc.result.steps);
    assert.equal(r.ac.result.steps,r.cold.result.steps);
});

test('a non-fixed origin cannot be reused as an unmaximized target', () => {
    const r=run(`(() => {
        const memo=new Map();
        ordinal_walk_create_counter('1,2,3','1,3',10,2,memo).step(Infinity);
        ordinal_walk_create_counter('1,2,4','1,3',10,2,memo).step(Infinity);
        const shortcut=ordinal_walk_reuse_interval(memo,[1,2,3],[1,2,4],10,2);
        const result=ordinal_walk_create_counter('1,2,3','1,2,4',10,2,memo).step(Infinity);
        return {shortcut,result};
    })()`);
    assert.equal(r.shortcut,null);
    assert.equal(r.result.result.skippedTarget,true);
    assert.equal(r.result.result.effectiveTarget,'1,3');
});

test('cache reuse preserves skipped target and the actual effective endpoint', () => {
    const r=run(`(() => {
        const memo=new Map();
        const a=ordinal_walk_create_counter('1,1','1,2',3,11,memo).step(Infinity);
        const b=ordinal_walk_create_counter('1,1','1,3',3,11,memo).step(Infinity);
        const skipped=ordinal_walk_create_counter('1,2','1,2,4,1',3,11,memo).step(1);
        const cold=ordinal_walk_create_counter('1,2','1,2,4,1',3,11,new Map()).step(Infinity);
        return {a,b,skipped,cold};
    })()`);
    assert.equal(r.skipped.done,true);
    assert.equal(r.skipped.work,0);
    assert.equal(r.skipped.result.skippedTarget,true);
    assert.equal(r.skipped.result.effectiveTarget,r.cold.result.effectiveTarget);
    assert.equal(r.skipped.result.steps,r.cold.result.steps);
});
