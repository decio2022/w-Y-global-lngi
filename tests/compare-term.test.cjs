const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {run,context,element,trigger}=require('./helpers/compare-app.cjs');
vm.runInContext(fs.readFileSync(path.join(__dirname,'../compare-term.js'),'utf8'),context);

function search(term,max,base) {
    return run(`ordinal_term_tracker_create_worker(${JSON.stringify(term)},${max},${base}).step(Infinity)`);
}

test('requested example finds the first 10 with ten terms and base ten',()=>{
    const found=search('10',10,10);
    assert.equal(found.result.status,'ok');
    assert.equal(found.result.sequence,'1,2,3,4,5,6,7,8,9,10');
    assert.equal(found.candidates,3045);
    assert.ok(found.work>=found.candidates && found.work<10000);
    assert.equal(search(1,10,10).result.sequence,'1,1');
    for(let term=2;term<=9;term++) {
        assert.equal(search(term,10,10).result.sequence,Array.from({length:term},(_,i)=>i+1).join(','));
    }
});

test('ordered prefix search agrees with literal +1 walks across settings and terms',()=>{
    for(const [max,base,steps] of [[2,2,20],[3,2,300],[3,3,300],[4,2,850],[4,3,1000]]) {
        // Build the reference with successive +1 only; do not use tracker,
        // prefix bounds, or its subtree pruning to decide first occurrences.
        const seen=run(`(()=>{let a=[1,1], seen={};for(let i=0;i<${steps};i++){
            for(const n of a)if(!(n in seen))seen[n]=a.join(',');
            if(a.join(',')==='1,10')break;
            a=ordinal_walk_next(a,${max},${base});
        }return seen;})()`);
        for(const term of Object.keys(seen).map(Number).filter(n=>n<=24)) {
            const actual=search(term,max,base);
            assert.equal(actual.result.status,'ok',`${max}/${base}/${term}`);
            assert.equal(actual.result.sequence,seen[term],`${max}/${base}/${term}`);
        }
    }
    assert.equal(search(10,3,2).result.sequence,'1,4,10');
    assert.equal(search(10,3,3).result.sequence,'1,3,10');
    assert.equal(search(11,2,3).result.status,'not_found');
});

test('next standard term bound agrees with raw standard validation',()=>{
    const prefixes=['1,1','1,2','1,2,1','1,2,2','1,2,3','1,2,4','1,3','1,3,4','1,5','1,9'];
    for(const p of prefixes) {
        const upper=run(`ordinal_term_next_bound([${p}])`);
        assert.ok(Number.isSafeInteger(upper) && upper>=1);
        for(const v of [1,Math.ceil(upper/2),upper]) assert.equal(run(`ordinal_walk_standard([${p},${v}])`),true,`${p}/${v}`);
        assert.equal(run(`ordinal_walk_standard([${p},${upper+1}])`),false,`${p}/${upper+1}`);
    }
});

test('inherited validator state reproduces the original bound for each prefix',()=>{
    for(const seq of ['1,1,1,1','1,2,1,2','1,2,2,2','1,2,3,4,5,6','1,2,4,4','1,3,10,37','1,5,6','1,9,2']) {
        if(!run(`ordinal_walk_standard([${seq}])`)) continue;
        const parts=seq.split(',').map(Number);
        context.termParts=parts;
        const states=run(`(()=>{let frame={prefix:[1]},out=[];for(const v of termParts.slice(1)){
            const state=ordinal_term_child_state(frame,v);const prefix=frame.prefix.concat(v);
            out.push([state.bound,ordinal_term_next_bound(prefix)]);frame={prefix,state};
        }return out;})()`);
        for(const pair of states)assert.equal(pair[0],pair[1],seq);
    }
});

test('job-local FS cache preserves exact results while avoiding repeated expansions',()=>{
    const result=run(`(()=>{
        const oldFs=ordinal_walk_fs, oldMax=maximizeordinal;
        let calls=0;
        try {
            ordinal_walk_fs=(...args)=>{calls++;return oldFs(...args)};
            const fast=ordinal_term_tracker_create_worker('10',10,10).step(Infinity), cached=calls;
            calls=0;
            maximizeordinal=(ord,base,max,cap)=>oldMax(ord,base,max,cap,ordinal_walk_fs);
            const ref=ordinal_term_tracker_create_worker('10',10,10).step(Infinity), uncached=calls;
            return {fast,ref,cached,uncached};
        } finally {ordinal_walk_fs=oldFs;maximizeordinal=oldMax;}
    })()`);
    assert.equal(result.fast.result.sequence,result.ref.result.sequence);
    assert.equal(result.fast.candidates,result.ref.candidates);
    assert.equal(result.fast.work,result.ref.work);
    assert.ok(result.cached*4<result.uncached,`${result.cached} cached versus ${result.uncached} uncached`);
});

test('validation, deadline, budgets, stable completion and interleaved searches',()=>{
    for(const term of ['','0','-1','2.5','1e4','<img>','9007199254740992']) assert.equal(search(term,3,2).result.status,'error');
    for(const [m,b] of [[1,2],[2,1],[2.5,2],[2,NaN]]) assert.equal(search(1,m,b).result.status,'error');
    run(`globalThis.tA=ordinal_term_tracker_create_worker('10',10,10);globalThis.tB=ordinal_term_tracker_create_worker('11',2,2)`);
    assert.equal(run('tA.step(10,ordinal_walk_now()-1).work'),0);
    assert.equal(run('tA.step(0).work'),0);
    assert.equal(run('tA.step(1).done'),false);
    let a,b;
    do { a=run('tA.step(7)'); b=run('tB.step(3)'); } while(!a.done||!b.done);
    assert.equal(a.result.sequence,'1,2,3,4,5,6,7,8,9,10');
    assert.equal(b.result.status,'not_found');
    assert.equal(run('tA.step(1).result.sequence'),a.result.sequence);
});

test('sub-tab, mode switching, rendering, cancellation and keyboard input',()=>{
    run(`ordinal_compare_set_mode('tracker')`);
    assert.equal(element('compare_start_group').hidden,true);
    assert.equal(element('compare_target_group').hidden,true);
    assert.equal(element('compare_steps_group').hidden,true);
    assert.equal(element('compare_tracker_group').hidden,false);
    assert.equal(element('compare_run').textContent,'Find Term');
    assert.equal(element('compare_mode_tracker')['aria-selected'],'true');
    element('compare_term').value='10';element('compare_max_terms').value='3';element('compare_base').value='2';
    run('ordinal_compare_run()');
    assert.match(element('compare_result').innerHTML,/1,4,10/);
    assert.match(element('compare_result').innerHTML,/First reachable sequence containing 10/);
    element('compare_term').value='11';element('compare_max_terms').value='2';
    trigger('compare_term','keydown',{key:'Enter'});
    assert.match(element('compare_result').innerHTML,/does not occur/);
    element('compare_term').value='10';element('compare_max_terms').value='10';element('compare_base').value='10';
    run('ordinal_compare_run()');
    assert.equal(element('compare_cancel').hidden,false);
    assert.match(element('compare_result').innerHTML,/not a step count/);
    trigger('compare_term','input');
    assert.equal(element('compare_cancel').hidden,true);
    run(`ordinal_compare_set_mode('count')`);
    assert.equal(element('compare_start_group').hidden,false);
    assert.equal(element('compare_tracker_group').hidden,true);
    assert.equal(element('compare_target_group').hidden,false);
});

test('asynchronous tracker finishes and cancelled callbacks cannot overwrite later results',async()=>{
    run(`ordinal_compare_set_mode('tracker')`);
    element('compare_term').value='10';element('compare_max_terms').value='10';element('compare_base').value='10';
    run('ordinal_compare_run()');
    const deadline=Date.now()+10000;
    while(!element('compare_cancel').hidden && Date.now()<deadline) await new Promise(r=>setTimeout(r,10));
    assert.equal(element('compare_cancel').hidden,true,'tracker completed');
    assert.match(element('compare_result').innerHTML,/1,2,3,4,5,6,7,8,9,10/);
    assert.match(element('compare_result').innerHTML,/3,045 candidate prefixes examined/);
    assert.match(element('compare_result').innerHTML,/candidates\/s/);
    run('ordinal_compare_run()');
    run('ordinal_compare_cancel(false)');
    element('compare_term').value='11';element('compare_max_terms').value='2';
    run('ordinal_compare_run()');
    assert.match(element('compare_result').innerHTML,/does not occur/);
    await new Promise(r=>setTimeout(r,40));
    assert.match(element('compare_result').innerHTML,/does not occur/);
});

test('page loads the tracker and identifies its starting point and cap',()=>{
    const html=fs.readFileSync(path.join(__dirname,'../main.html'),'utf8');
    assert.match(html,/id="compare_mode_tracker"/);
    assert.match(html,/id="compare_term"/);
    assert.match(html,/starting at 1,1/);
    assert.ok(html.indexOf('src="compare-term.js')>html.indexOf('src="search.js'));
});
