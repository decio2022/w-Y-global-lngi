const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run, context, element } = require('./helpers/compare-app.cjs');

test('verified base-3 milestones immediately return exact counts at their precise settings', () => {
    for (const [terms, total] of [[13,81367755n],[14,550653803n],[15,3784390156n]]) {
        const tick = run(`ordinal_walk_create_counter('1,1','1,3',${terms},3,new Map()).step(1)`);
        assert.equal(tick.done,true);
        assert.equal(tick.work,0);
        assert.equal(tick.result.steps,total);
        assert.equal(tick.countedSteps,total);
        assert.equal(tick.result.effectiveTarget,'1,3');
        assert.equal(tick.result.skippedTarget,false);
        assert.equal(tick.result.maxTerms,terms);
        assert.equal(tick.result.base,3);
    }
});

test('known milestone is only reused for the correct interval and settings', () => {
    const result=run(`(() => {
        const total=ordinal_walk_known_milestones.get(15);
        const next=ordinal_walk_next([1,3],15,3).join(',');
        const extended=ordinal_walk_create_counter('1,1',next,15,3,new Map()).step(1);
        const otherStart=ordinal_walk_create_counter('1,3',next,15,3,new Map()).step(1);
        const below=ordinal_walk_create_counter('1,1','1,2,4',15,3,new Map()).step(1);
        const wrongBase=ordinal_walk_create_counter('1,1','1,3',15,2,new Map()).step(1);
        return {total,next,extended,otherStart,below,wrongBase};
    })()`);
    assert.equal(result.next,'1,3,1');
    assert.equal(result.extended.done,true);
    assert.equal(result.extended.result.steps,result.total+1n);
    assert.equal(result.otherStart.result.steps,1n);
    assert.notEqual(result.below.countedSteps,result.total);
    assert.notEqual(result.wrongBase.countedSteps,result.total);
    const beyond=run(`ordinal_walk_create_counter('1,1','1,3,2',13,3,new Map()).step(Infinity)`);
    const suffix=run(`ordinal_walk_create_counter('1,3','1,3,2',13,3,new Map()).step(Infinity)`);
    assert.equal(beyond.result.steps,81367755n+suffix.result.steps);
});

test('counting the previously slow case renders the exact result immediately', () => {
    for (const [id,value] of Object.entries({compare_start:'1,1',compare_target:'1,3',compare_max_terms:'15',compare_base:'3',compare_speed:'1'})) element(id).value=value;
    try {
        const result=run(`ordinal_compare_set_mode('count',false); ordinal_compare_run()`);
        assert.equal(result.steps,3784390156n);
        assert.match(element('compare_result').innerHTML,/3,784,390,156 steps/);
        assert.doesNotMatch(element('compare_result').innerHTML,/Calculating/);
    } finally { run('ordinal_compare_cancel(false)'); }
});
