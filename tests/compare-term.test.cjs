const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {run,context,element,trigger}=require('./helpers/compare-app.cjs');
vm.runInContext(fs.readFileSync(path.join(__dirname,'../compare-term.js'),'utf8'),context);
element('compare_tracker_after').value='';

function search(term,max,base,after='',increasing=false) {
    return run(`ordinal_term_tracker_create_worker(${JSON.stringify(term)},${max},${base},${JSON.stringify(after)},${increasing}).step(Infinity)`);
}

test('requested example finds the first 10 with ten terms and base ten',()=>{
    const found=search('10',10,10);
    assert.equal(found.result.status,'ok');
    assert.equal(found.result.sequence,'1,2,3,4,5,6,7,8,9,10');
    assert.equal(found.candidates,1204);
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

test('start-after searches strictly after the boundary, including non-fixed inputs',()=>{
    for(const [max,base] of [[2,2],[3,2],[3,3]]) {
        const walk=Array.from(run(`(()=>{const out=['1,1'];let cur=[1,1];
            while(cur.join(',')!=='1,10'){cur=ordinal_walk_next(cur,${max},${base});out.push(cur.join(','));}
            return out;})()`));
        const boundaries=[walk[0],walk[1],walk[3],walk[Math.floor(walk.length/2)],walk.at(-2),walk.at(-1),'1,2,1,1','1,3,1,1'];
        for(const after of boundaries) for(const term of [1,2,3,4,5,10,11,999]) {
            const ref=walk.find(seq=>run(`Y_Sequence.cmp('${seq}','${after}')>0`) && seq.split(',').map(Number).includes(term));
            const result=search(term,max,base,after).result;
            assert.equal(result.status,ref?'ok':'not_found',`${max}/${base}/${term} after ${after}`);
            if(ref)assert.equal(result.sequence,ref,`${max}/${base}/${term} after ${after}`);
            assert.equal(result.after,after);
        }
    }
    assert.equal(search(2,3,2,'1,2').result.sequence,'1,2,1');
    assert.equal(search(10,3,2,'1,10').result.status,'not_found');
    for(const invalid of ['1,11','1,10,1','1,0','1,2,5','bad'])
        assert.equal(search(2,3,2,invalid).result.status,'error',invalid);
});

test('strictly increasing mode agrees with independent literal walks, including arbitrary boundaries',()=>{
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../compare-y.js'),'utf8'),context);
    for(const [max,base,steps] of [[2,2,20],[3,2,1200],[3,3,1200],[4,2,1200],[4,3,1200]]) {
        // Reference comes from the ordinary +1 walk, filtered afterward; it
        // never uses the tracker, its bounds, or Y's optimized ceiling.
        const walk=Array.from(run(`(()=>{const out=[];let a=[1,1];for(let i=0;i<${steps};i++){
            if(a.every((v,j)=>j===0||v>a[j-1]))out.push(a.join(','));
            if(a.join(',')==='1,10')break;a=ordinal_walk_next(a,${max},${base});
        }return out;})()`));
        for (const after of ['', '1,2', '1,2,1', '1,2,3', '1,3,2']) {
            for (const term of [1,2,3,4,5,6,10,11,999]) {
                const expected=walk.find(s=>(!after||run(`Y_Sequence.cmp('${s}','${after}')>0`))&&s.split(',').map(Number).includes(term));
                if(!expected && walk.at(-1)!=='1,10')continue; // reference is intentionally bounded
                const actual=search(term,max,base,after,true).result;
                assert.equal(actual.status,expected?'ok':'not_found',`${max}/${base}/${term}/${after}`);
                if(expected)assert.equal(actual.sequence,expected,`${max}/${base}/${term}/${after}`);
            }
        }
        // Cross-check the separate Y walk on several steps in the same prefix.
        let cur='1,2';
        for(const expected of walk.slice(1,20)) {
            cur=run(`y_compare_next([${cur}],${max},${base}).join(',')`);
            assert.equal(cur,expected,`${max}/${base}`);
        }
    }
    assert.equal(search(1,4,3,'',true).result.sequence,'1,2');
    assert.equal(search(2,4,3,'1,3',false).result.sequence,'1,3,1,2');
    assert.equal(search(2,4,3,'1,3',true).result.status,'not_found');
    assert.equal(search(4,4,3,'1,3,2',false).result.sequence,'1,3,2,4');
    assert.equal(search(4,4,3,'1,3,2',true).result.sequence,'1,3,4');
    assert.equal(search(4,4,3,'1,2,4,2',true).result.sequence,'1,2,4,5');
    assert.equal(search(10,2,2,'1,10',true).result.status,'not_found');
    assert.equal(search(11,2,2,'',true).result.status,'not_found');
    assert.equal(search(2,3,2,'1,11',true).result.status,'error');
});

test('lower-bound seeking skips early prefix subtrees and preserves deadlines',()=>{
    const full=search(10,3,3), later=search(10,3,3,'1,3,9');
    assert.equal(full.result.sequence,'1,3,10');assert.equal(later.result.sequence,'1,3,10');
    assert.ok(later.candidates<full.candidates);
    run(`globalThis.seekWorker=ordinal_term_tracker_create_worker(10,3,3,'1,3,9')`);
    assert.equal(run('seekWorker.step(1,ordinal_walk_now()-1).candidates'),0);
    let tick;do{tick=run('seekWorker.step(1)')}while(!tick.done);
    assert.equal(tick.result.sequence,'1,3,10');
});

test('final-column skips preserve results for starts, limits and targets',()=>{
    const source=fs.readFileSync(path.join(__dirname,'../compare-term.js'),'utf8');
    const section=source.slice(source.indexOf('function ordinal_term_tracker_create_worker('),source.indexOf('function ordinal_term_copy_analyzer('));
    vm.runInContext(section.replace('function ordinal_term_tracker_create_worker(', 'function ordinal_term_no_leaf_skip(')
        .replace('const rootCanSkip = max === 2 && term !== 1','const rootCanSkip = false')
        .replace('if (prefix.length === max - 1 && !prefix.includes(term)) {','if (false) {'),context);
    for(const [max,base,term,after] of [[2,2,2,''],[2,2,11,''],[3,2,10,'1,3'],[3,3,10,'1,3,9'],[3,3,999,'1,9'],[4,2,8,''],[4,3,10,'1,2'],[5,3,10,'1,2,3']]) {
        run('ordinal_term_completed_searches.length=0');
        const fast=search(term,max,base,after);
        run('ordinal_term_completed_searches.length=0');
        const ref=run(`ordinal_term_no_leaf_skip(${term},${max},${base},'${after}').step(Infinity)`);
        assert.equal(fast.result.status,ref.result.status,`${max}/${base}/${term}/${after}`);
        assert.equal(fast.result.sequence,ref.result.sequence,`${max}/${base}/${term}/${after}`);
        assert.ok(fast.candidates<=ref.candidates);
    }
    run('ordinal_term_completed_searches.length=0');
    const fast=search(10,10,10);
    run('ordinal_term_completed_searches.length=0');
    const ref=run(`ordinal_term_no_leaf_skip(10,10,10).step(Infinity)`);
    assert.equal(fast.result.sequence,ref.result.sequence);
    assert.equal(fast.candidates,1204);assert.equal(ref.candidates,3045);
});

test('bounded standard-prefix cache reuses only immutable completed bounds across jobs',()=>{
    const result=run(`(()=>{const old=ordinal_term_child_state;let calls=0;
        try{ordinal_term_completed_searches.length=0;ordinal_term_prefix_states.clear();ordinal_term_prefix_cache_bytes=0;ordinal_term_child_state=(...a)=>{calls++;return old(...a)};
            const cold=ordinal_term_tracker_create_worker(10,10,10).step(Infinity);const coldCalls=calls;
            calls=0;ordinal_term_completed_searches.length=0;const warm=ordinal_term_tracker_create_worker(10,10,10).step(Infinity);const warmCalls=calls;
            const other=ordinal_term_tracker_create_worker(10,6,3,'1,2').step(Infinity);
            return {cold,warm,coldCalls,warmCalls,other,size:ordinal_term_prefix_states.size,bytes:ordinal_term_prefix_cache_bytes};
        }finally{ordinal_term_child_state=old;ordinal_term_prefix_states.clear();ordinal_term_prefix_cache_bytes=0;}
    })()`);
    assert.ok(result.coldCalls>1000);assert.equal(result.warmCalls,0);
    assert.equal(result.cold.result.sequence,result.warm.result.sequence);
    assert.equal(result.cold.candidates,result.warm.candidates);
    assert.ok(result.size<=2048);assert.ok(result.bytes<=2*1024*1024);
    const independent=search(10,6,3,'1,2');
    assert.equal(result.other.result.sequence,independent.result.sequence);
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
        const oldFs=ordinal_walk_fs, oldFast=ordinal_term_maximize;
        let calls=0;
        try {
            ordinal_term_completed_searches.length=0;
            ordinal_walk_fs=(...args)=>{calls++;return oldFs(...args)};
            const fast=ordinal_term_tracker_create_worker('10',6,3).step(Infinity), cached=calls;
            calls=0;
            ordinal_term_completed_searches.length=0;
            ordinal_term_maximize=()=>null; // force original uncached maximization
            const ref=ordinal_term_tracker_create_worker('10',6,3).step(Infinity), uncached=calls;
            return {fast,ref,cached,uncached};
        } finally {ordinal_walk_fs=oldFs;ordinal_term_maximize=oldFast;}
    })()`);
    assert.equal(result.fast.result.sequence,result.ref.result.sequence);
    assert.equal(result.fast.candidates,result.ref.candidates);
    assert.equal(result.fast.work,result.ref.work);
    assert.ok(result.cached*4<result.uncached,`${result.cached} cached versus ${result.uncached} uncached`);
});

test('array maximizer matches the original for standard prefixes across bases',()=>{
    let checked=0;
    for(const [max,base] of [[3,2],[3,3],[4,2],[4,3],[4,4],[5,3],[5,5]]) {
        const answer=run(`(()=>{
            const stack=[{prefix:[1],next:1,upper:3}], memo=new Map();let n=0;
            const fs=(s,k)=>{const key=s+'|'+k;if(!memo.has(key))memo.set(key,ordinal_walk_fs(s,k).split(',').map(Number));return memo.get(key)};
            while(stack.length && n<1200) {
                const f=stack.at(-1);if(f.next>f.upper){stack.pop();continue}
                const v=f.next++,p=f.prefix.concat(v);
                const a=ordinal_term_maximize(p,${base},${max},fs);
                const b=maximizeordinal(p,${base},${max});
                if(a!==null && a.join(',')!==b)return {n,bad:[p.join(','),a.join(','),b]};
                n++;
                if(p.length<${max}) {const state=ordinal_term_child_state(f,v);stack.push({prefix:p,next:1,upper:state.bound,state});}
            }
            return {n,bad:null};
        })()`);
        assert.equal(answer.bad,null,`${max}/${base}: ${JSON.stringify(answer.bad)}`);
        checked+=answer.n;
    }
    assert.ok(checked>2800);
    assert.equal(run(`ordinal_term_maximize([1,2,3,4],2,4,()=>[1,Number.MAX_SAFE_INTEGER+1])`),null);
});

test('deferred high-base reachability checks agree with always-check original search',()=>{
    const source=fs.readFileSync(path.join(__dirname,'../compare-term.js'),'utf8');
    const section=source.slice(source.indexOf('function ordinal_term_tracker_create_worker('),source.indexOf('function ordinal_term_tracker_run('));
    vm.runInContext(section.replace('function ordinal_term_tracker_create_worker(', 'function ordinal_term_reference_worker(')
        .replace('if (matches || base < max)', 'if (true)'),context);
    for(const [max,base,terms] of [[2,2,[1,2,10,11]], [3,3,[1,3,5,10,17,40,999]], [4,4,[2,4,7,10,12]], [4,7,[3,6,10,12]]]) {
        for(const term of terms) {
            const actual=search(term,max,base).result;
            const reference=run(`(()=>{const saved=ordinal_term_maximize;try{ordinal_term_maximize=()=>null;
                return ordinal_term_reference_worker(${term},${max},${base}).step(Infinity).result;
            }finally{ordinal_term_maximize=saved}})()`);
            assert.equal(actual.status,reference.status,`${max}/${base}/${term}`);
            assert.equal(actual.sequence,reference.sequence,`${max}/${base}/${term}`);
        }
    }
});

test('validation, deadline, budgets, stable completion and interleaved searches',()=>{
    for(const term of ['','0','-1','2.5','1e100','<img>','9007199254740992']) assert.equal(search(term,3,2).result.status,'error');
    for(const [m,b] of [[1,2],[2,1],[2.5,2],[2,NaN]]) assert.equal(search(1,m,b).result.status,'error');
    run(`ordinal_term_completed_searches.length=0;globalThis.tA=ordinal_term_tracker_create_worker('10',10,10);globalThis.tB=ordinal_term_tracker_create_worker('11',2,2)`);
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
    element('search_input').value='1,3';
    run('ordinal_term_copy_analyzer()');
    assert.equal(element('compare_tracker_after').value,'1,3');
    element('compare_term').value='2';
    run('ordinal_compare_run()');
    assert.match(element('compare_result').innerHTML,/after 1,3/);
    assert.match(element('compare_result').innerHTML,/1,3,2/);
    element('compare_max_terms').value='4';element('compare_base').value='3';
    element('compare_term').value='4';element('compare_tracker_after').value='1,3,2';
    run('ordinal_compare_run()');assert.match(element('compare_result').innerHTML,/1,3,2,4/);
    element('compare_tracker_increasing').checked=true;trigger('compare_tracker_increasing','input');
    run('ordinal_compare_run()');
    assert.match(element('compare_result').innerHTML,/First reachable strictly increasing sequence/);
    assert.match(element('compare_result').innerHTML,/1,3,4/);
    element('compare_term').value='2';run('ordinal_compare_run()');
    assert.match(element('compare_result').innerHTML,/does not occur in the strictly increasing walk/);
    element('compare_tracker_increasing').checked=false;trigger('compare_tracker_increasing','input');
    element('compare_tracker_after').value='';
    element('compare_term').value='11';element('compare_max_terms').value='2';
    trigger('compare_term','keydown',{key:'Enter'});
    assert.match(element('compare_result').innerHTML,/does not occur/);
    element('compare_term').value='100';element('compare_max_terms').value='10';element('compare_base').value='3';
    run('ordinal_compare_run()');
    assert.equal(element('compare_cancel').hidden,false);
    assert.match(element('compare_result').innerHTML,/not a step count/);
    element('compare_tracker_increasing').checked=true;
    trigger('compare_tracker_increasing','input');
    assert.equal(element('compare_cancel').hidden,true);
    element('compare_tracker_increasing').checked=false;trigger('compare_tracker_increasing','input');
    element('compare_tracker_after').value='1,2';
    trigger('compare_tracker_after','input');
    assert.equal(element('compare_cancel').hidden,true);
    element('compare_tracker_after').value='';
    run(`ordinal_compare_set_mode('count')`);
    assert.equal(element('compare_start_group').hidden,false);
    assert.equal(element('compare_tracker_group').hidden,true);
    assert.equal(element('compare_target_group').hidden,false);
});

test('Analyzer shortcut copies the sequence and settings into the tracker',()=>{
    context.update_page=()=>{};
    element('search_input').value='1,3,9';
    element('ordinal_walk_max_terms').value='3';element('ordinal_walk_base').value='3';
    run('page=2;ordinal_term_open_after_analyzer()');
    assert.equal(run('page'),8);
    assert.equal(run('ordinal_compare_mode'),'tracker');
    assert.equal(element('compare_tracker_after').value,'1,3,9');
    assert.equal(element('compare_max_terms').value,'3');assert.equal(element('compare_base').value,'3');
    element('compare_term').value='10';run('ordinal_compare_run()');
    assert.match(element('compare_result').innerHTML,/1,3,10/);
    assert.match(element('compare_result').innerHTML,/after 1,3,9/);
    element('search_input').value='1,11';run('page=2;ordinal_term_open_after_analyzer()');
    assert.equal(run('page'),2);
    assert.match(element('search_result').textContent,/exceeds the walk limit/);
    assert.equal(element('compare_tracker_after').value,'1,3,9');
    element('compare_tracker_after').value='';
});

test('asynchronous tracker finishes and cancelled callbacks cannot overwrite later results',async()=>{
    run(`ordinal_term_completed_searches.length=0; ordinal_compare_set_mode('tracker')`);
    element('compare_term').value='10';element('compare_max_terms').value='10';element('compare_base').value='10';
    run('ordinal_compare_run()');
    const deadline=Date.now()+10000;
    while(!element('compare_cancel').hidden && Date.now()<deadline) await new Promise(r=>setTimeout(r,10));
    assert.equal(element('compare_cancel').hidden,true,'tracker completed');
    assert.match(element('compare_result').innerHTML,/1,2,3,4,5,6,7,8,9,10/);
    assert.match(element('compare_result').innerHTML,/1,204 candidate prefixes examined/);
    assert.match(element('compare_result').innerHTML,/candidates\/s/);
    element('compare_term').value='100';element('compare_base').value='3';
    run('ordinal_compare_run()');
    assert.equal(element('compare_cancel').hidden,false);
    element('compare_tracker_increasing').checked=true;trigger('compare_tracker_increasing','input');
    assert.equal(element('compare_cancel').hidden,true);
    element('compare_term').value='11';element('compare_max_terms').value='2';
    run('ordinal_compare_run()');
    assert.match(element('compare_result').innerHTML,/does not occur/);
    await new Promise(r=>setTimeout(r,40));
    assert.match(element('compare_result').innerHTML,/does not occur in the strictly increasing walk/);
    element('compare_tracker_increasing').checked=false;trigger('compare_tracker_increasing','input');
});

test('page loads the tracker and identifies its starting point and cap',()=>{
    const html=fs.readFileSync(path.join(__dirname,'../main.html'),'utf8');
    assert.match(html,/id="compare_mode_tracker"/);
    assert.match(html,/id="compare_term"/);
    assert.match(html,/id="compare_tracker_increasing" type="checkbox"/);
    assert.match(html,/Strictly increasing sequences only/);
    assert.match(html,/starting at 1,1/);
    assert.ok(html.indexOf('src="compare-term.js')>html.indexOf('src="search.js'));
});
