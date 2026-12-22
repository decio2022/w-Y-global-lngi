const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { run, context, element } = require('./helpers/compare-app.cjs');

test('1,100 is accepted while above-cap input and one-dimensional shortcuts remain restricted', () => {
    assert.equal(run('ORDINAL_WALK_CAP_STR'), '1,100');
    for (const seq of ['1,4','1,5','1,9','1,10','1,11','1,100']) assert.equal(run(`ordinal_walk_parse_sequence('${seq}').ok`),true);
    for (const seq of ['1,101','1,100,1']) assert.equal(run(`ordinal_walk_parse_sequence('${seq}').reason`),'above_cap');
    for (const sequence of ['1,3,2','1,3,10','1,4','1,5','1,7','1,10']) {
        for (const n of [1,2,3]) {
            assert.equal(run(`ordinal_walk_fs_batch_arr([${sequence}],${n},10)`), null);
            const expected=run(`Y_Sequence.fs('${sequence}',${n})`);
            assert.deepEqual(Array.from(run(`ordinal_walk_raw_fs_prefix('${sequence}',${n},6)`)),expected.split(',').slice(0,6).map(Number));
            assert.equal(run(`ordinal_walk_fs('${sequence}',${n})`),expected.slice(0,expected.lastIndexOf(',')));
        }
    }
});

// Independent original raw-FS maximizer and literal +1 walk, rooted at 1,10.
run(`function referenceCap10(max,base,start='1,1',limit=100000) {
    function fs(s,n) {
        if(n===0)return s.slice(0,s.lastIndexOf(','));
        const successor=Y_Sequence.isSuccessor(s);
        const skipped=!successor&&ordinal_walk_is_skipped_tower(s);
        const raw=Y_Sequence.fs(s,skipped?n-1:n);
        return successor||skipped?raw:raw.slice(0,raw.lastIndexOf(','));
    }
    function baseCeil(s) {
        let cur='1,10';
        for(let guard=0;guard<20000;guard++) {
            if(Y_Sequence.cmp(s,cur)>=0)return cur;
            let next=null;
            for(let n=0;n<=base;n++) {
                const f=fs(cur,n),c=Y_Sequence.cmp(f,s);
                if(c>=0){if(n===base&&c===0)return cur;next=f;break;}
            }
            if(next===null)return cur;
            cur=next;
        }
        throw Error('reference base guard');
    }
    function maximize(s) {
        for(let guard=0;guard<100;guard++) {
            const old=s;let a=s.split(',').map(Number);
            if(a.length>max) {
                a=a.slice(0,max);
                while(a.length>=2) { a[a.length-1]++; if(ordinal_walk_standard(a))break; a.pop(); }
                s=a.join(',');
            }
            s=baseCeil(s);
            if(s===old)return s;
        }
        throw Error('reference maximize guard');
    }
    const out=[start];let cur=start;
    for(let i=0;i<limit;i++) {
        if(cur==='1,10')return out;
        cur=maximize(cur+',1');out.push(cur);
    }
    return out;
}`);

test('full 1,10 counts and selection agree with independent literal raw-FS walks', () => {
    for(const [max,base] of [[2,2],[2,3],[3,2],[3,3]]) {
        const literal=Array.from(run(`referenceCap10(${max},${base})`));
        const last=literal.length-1;
        assert.equal(literal[last],'1,10','reference reached the cap');
        const count=run(`ordinal_walk_count_steps('1,1','1,10',${max},${base},0,new Map())`);
        assert.equal(count.status,'ok');assert.equal(count.steps,BigInt(last),`${max}/${base}`);
        const oldCap=literal.indexOf('1,4');assert.ok(oldCap>0 && oldCap<last);
        for(const i of [0,oldCap,last-2]) {
            const delta=last-i;
            const hit=run(`ordinal_walk_advance_steps('${literal[i]}',${delta}n,${max},${base})`);
            assert.equal(hit.status,'ok');assert.equal(hit.result,'1,10');
            const over=run(`ordinal_walk_advance_steps('${literal[i]}',${delta+1}n,${max},${base})`);
            assert.equal(over.status,'ok');assert.equal(over.result,run(`ordinal_walk_next([1,10],${max},${base}).join(',')`));
        }
        for(const i of [0,oldCap,oldCap+1,last-2]) {
            assert.equal(run(`ordinal_walk_next([${literal[i]}],${max},${base}).join(',')`),literal[i+1]);
        }
    }
    assert.equal(run(`ordinal_walk_next([1,4],3,2).join(',')`),'1,4,1');
    assert.equal(run(`ordinal_walk_next([1,10],3,2).join(',')`),'1,10,1');
    assert.equal(run(`ordinal_walk_next([1,100],3,2).join(',')`),'1,1');
});

test('higher-region intervals and selections agree with raw-FS successors', () => {
    for(const start of ['1,5','1,7','1,9']) {
        const path=Array.from(run(`referenceCap10(4,2,'${start}',24)`));
        assert.equal(path.length,25);
        for(const n of [1,7,24]) {
            const count=run(`ordinal_walk_create_counter('${start}','${path[n]}',4,2,new Map()).step(Infinity)`);
            assert.equal(count.result.steps,BigInt(n));
            const advanced=run(`ordinal_walk_create_advancer('${start}',${n}n,4,2,new Map()).step(Infinity)`);
            assert.equal(advanced.result.result,path[n]);
        }
    }
});

test('progress and exact walk-share denominators target the new cap', () => {
    assert.ok(run(`ordinal_walk_lngi_percent('1,4')`)<100);
    assert.ok(run(`ordinal_walk_lngi_percent('1,10')`)<100);
    assert.equal(run(`ordinal_walk_lngi_percent('1,100')`),100);
    element('search_input').value='1,100';run('search_time();update_main_lngi_bar()');
    assert.match(element('main_lngi_bar').textContent,/100\.000% to 1,100/);
    assert.match(run('document.title'),/→ 1,100/);
    context.oldMilestoneResult=run(`ordinal_walk_count_steps('1,1','1,4',2,2)`);
    run(`ordinal_compare_fill_full_share(oldMilestoneResult,'count',ordinal_compare_job_id)`);
    const full=run(`ordinal_walk_get_engine_cache(2,2).fullWalkSteps`);
    assert.equal(full,run(`ordinal_walk_count_steps('1,1','1,100',2,2).steps`));
    assert.ok(full>context.oldMilestoneResult.steps);
});

test('compiled 1,3 kernel is never used as the full 1,10 count', () => {
    context.capTestModule=new WebAssembly.Module(fs.readFileSync(path.join(__dirname,'../native/compare-count.wasm')));
    run('ordinal_walk_kernel_module=capTestModule');
    try {
        assert.equal(run(`ordinal_walk_create_counter('1,1','1,10',15,3).engine`),'batched JavaScript');
        const old=run(`ordinal_walk_create_counter('1,1','1,3',10,3)`);
        assert.equal(old.engine,'compiled');assert.equal(old.step().result.steps,300702n);
    } finally {run('ordinal_walk_kernel_module=null');}
});

test('page visibly identifies the new cap and versions cap-dependent assets', () => {
    const html=fs.readFileSync(path.join(__dirname,'../main.html'),'utf8');
    assert.match(html,/id="compare_walk_limit"[^>]*>Walk limit: <strong>1,100<\/strong>/);
    assert.match(html,/id="ordinal_walk_ceiling">Walk limit: <strong>1,100<\/strong>/);
    assert.match(html,/src="search\.js\?v=cap-100-fast-prefix-1"/);
    assert.match(html,/src="lngi\.js\?v=analyzer-visualizer-sync-1"/);
});
