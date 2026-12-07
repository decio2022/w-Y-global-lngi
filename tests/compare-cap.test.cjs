const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { run, context, element } = require('./helpers/compare-app.cjs');

test('1,4 is accepted and higher-dimensional FS stays outside the 1-Y engine', () => {
    assert.equal(run('ORDINAL_WALK_CAP_STR'), '1,4');
    assert.equal(run(`ordinal_walk_parse_sequence('1,4').ok`), true);
    assert.equal(run(`ordinal_walk_parse_sequence('1,3,10').ok`), true);
    assert.equal(run(`ordinal_walk_parse_sequence('1,5').reason`), 'above_cap');
    for (const sequence of ['1,3,2','1,3,10','1,3,10,37','1,4']) {
        for (const n of [1,2,3]) {
            assert.equal(run(`ordinal_walk_fs_batch_arr([${sequence}],${n},10)`), null);
            const expected = run(`Y_Sequence.fs('${sequence}',${n})`);
            assert.deepEqual(Array.from(run(`ordinal_walk_raw_fs_prefix('${sequence}',${n},6)`)), expected.split(',').slice(0,6).map(Number));
            assert.equal(run(`ordinal_walk_fs('${sequence}',${n})`),expected.slice(0,expected.lastIndexOf(',')));
        }
    }
});

test('full 1,4 counts and selection agree with literal walks using raw FS', () => {
    for (const base of [2,3]) {
        for (const max of [3,4]) {
            const literal = run(`(() => {
                const fast = ordinal_walk_fs_batch_arr;
                const higher = ordinal_walk_higher_fs_batch, higherTail = ordinal_walk_higher_tail_upper;
                try {
                    ordinal_walk_higher_fs_batch = null; ordinal_walk_higher_tail_upper = null;
                    // Independent FS implementation: disable the array engine
                    // throughout the literal +1 walk, including below 1,3.
                    ordinal_walk_fs_batch_arr = () => null;
                    const out=['1,1']; let cur=[1,1];
                    while(cur.join(',')!=='1,4') {
                        cur=ordinal_walk_next(cur,${max},${base});out.push(cur.join(','));
                        if(out.length>5000)throw new Error('walk did not reach 1,4');
                    }
                    return out;
                } finally {
                    ordinal_walk_fs_batch_arr=fast;
                    ordinal_walk_higher_fs_batch=higher; ordinal_walk_higher_tail_upper=higherTail;
                }
            })()`);
            const count = run(`ordinal_walk_count_steps('1,1','1,4',${max},${base})`);
            assert.equal(count.steps,BigInt(literal.length-1));
            const oldCap=literal.indexOf('1,3');
            assert.ok(oldCap>0 && oldCap<literal.length-1);
            for(const i of [0,oldCap,oldCap+1,literal.length-2]) {
                const delta=literal.length-1-i;
                assert.equal(run(`ordinal_walk_advance_steps('${literal[i]}',${delta}n,${max},${base}).result`),'1,4');
                const over=run(`ordinal_walk_advance_steps('${literal[i]}',${delta+1}n,${max},${base})`);
                assert.equal(over.status,'exceeds_cap');
                assert.equal(over.result,'1,4');
                assert.equal(over.stepsToCap,BigInt(delta));
            }
            // Exercise ordered large-N selection through the new range too.
            const large=run(`ordinal_walk_create_advancer('1,3',100000n,${max},${base})`);
            assert.equal(large.step(Infinity,-Infinity).work,0);
            let tick;
            do { tick=large.step(7); } while(!tick.done);
            assert.equal(tick.result.status,'exceeds_cap');
            assert.equal(tick.result.result,'1,4');
            assert.equal(tick.countedSteps,BigInt(literal.length-1-oldCap));
        }
    }
    assert.equal(run(`ordinal_walk_next([1,3],3,2).join(',')`),'1,3,1');
    assert.equal(run(`ordinal_walk_next([1,4],3,2).join(',')`),'1,1');
});

test('progress and walk-share denominators target 1,4, not the old milestone', () => {
    assert.ok(run(`ordinal_walk_lngi_percent('1,3')`)<100);
    assert.equal(run(`ordinal_walk_lngi_percent('1,4')`),100);
    element('search_input').value='1,4';
    run('search_time();update_search_progress()');
    assert.match(element('main_lngi_bar').textContent,/100\.000% to 1,4/);
    assert.match(run('document.title'),/→ 1,4/);
    const res=run(`ordinal_walk_count_steps('1,1','1,3',3,2)`);
    context.oldMilestoneResult=res;
    run(`ordinal_compare_fill_full_share(oldMilestoneResult,'count',ordinal_compare_job_id)`);
    const full=run(`ordinal_walk_get_engine_cache(3,2).fullWalkSteps`);
    assert.equal(full,run(`ordinal_walk_count_steps('1,1','1,4',3,2).steps`));
    assert.ok(full>res.steps);
});

test('the compiled 1,3 kernel is never used as a 1,4 full count', () => {
    context.capTestModule=new WebAssembly.Module(fs.readFileSync(path.join(__dirname,'../native/compare-count.wasm')));
    run('ordinal_walk_kernel_module=capTestModule');
    try {
        assert.equal(run(`ordinal_walk_create_counter('1,1','1,4',15,3).engine`),'batched JavaScript');
        const old=run(`ordinal_walk_create_counter('1,1','1,3',10,3)`);
        assert.equal(old.engine,'compiled');
        assert.equal(old.step().result.steps,300702n);
    } finally { run('ordinal_walk_kernel_module=null'); }
});


test('the shipped page visibly identifies the new cap and versions cap-dependent assets', () => {
    const html=fs.readFileSync(path.join(__dirname,'../main.html'),'utf8');
    assert.match(html,/id="compare_walk_limit"[^>]*>Walk limit: <strong>1,4<\/strong>/);
    assert.match(html,/id="ordinal_walk_ceiling">Walk limit: <strong>1,4<\/strong>/);
    assert.match(html,/src="search\.js\?v=cap-1-4-higher-2-y-1-saturated-1-prefix-1-decimal-1-exp308-5"/);
    assert.match(html,/src="lngi\.js\?v=cap-1-4-decimal-1"/);
});
