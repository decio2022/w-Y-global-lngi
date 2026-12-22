const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {run,context,element,trigger}=require('./helpers/compare-app.cjs');
vm.runInContext(fs.readFileSync(path.join(__dirname,'../compare-y.js'),'utf8'),context);
for(const mode of ['count','advance']) element(`y_compare_mode_${mode}`).setAttribute=function(k,v){this[k]=v};
const finish=(mode,start,value,max=4,base=3)=>run(`y_compare_create_worker('${mode}','${start}','${value}',${max},${base}).step(Infinity).result`);

// Literal original omega-Y successor walk with a local 1,10 root. No Y next,
// Y ceiling, optimized batching, or shared maximization implementation.
run(`function yTestReference(max,base,end='1,10',start='1,2') {
    const rawPrefix=ordinal_walk_raw_fs_prefix;
    ordinal_walk_raw_fs_prefix=(s,n,l)=>Y_Sequence.fs(s,n).split(',').slice(0,l).map(Number);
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
                while(a.length>=2) {
                    a[a.length-1]++;
                    if(ordinal_walk_standard(a))break;
                    a.pop();
                }
                s=a.join(',');
            }
            s=baseCeil(s);
            if(s===old)return s;
        }
        throw Error('reference maximize guard');
    }
    try {
        let cur=start;const out=[cur];
        for(let i=0;i<100000;i++) {
            if(Y_Sequence.cmp(cur,end)>=0)return out;
            const next=maximize(cur+',1');
            if(Y_Sequence.cmp(next,cur)<=0)throw Error('reference order');
            cur=next;
            const a=cur.split(',').map(Number);
            if(a.every((v,i)=>i===0||v>a[i-1]))out.push(cur);
        }
        throw Error('reference walk guard');
    } finally {ordinal_walk_raw_fs_prefix=rawPrefix;}
}`);

test('Y follows the requested four-term example with each arrow counting once',()=>{
    const expected=['1,2','1,2,3','1,2,3,4','1,2,4'];
    for(let i=0;i<expected.length;i++) {
        const advanced=finish('advance','1,2',i);
        assert.equal(advanced.status,'ok');assert.equal(advanced.result,expected[i]);assert.equal(advanced.steps,BigInt(i));
        const counted=finish('count','1,2',expected[i]);
        assert.equal(counted.steps,BigInt(i));assert.equal(counted.result,expected[i]);
    }
});

test('strict increase, standardness, numeric safety and Y-only ceiling are validated',()=>{
    assert.equal(run(`y_compare_parse('1,3,9,8').ok`),false);
    assert.equal(run(`y_compare_parse('1,3,9,9').ok`),false);
    assert.equal(run(`y_compare_parse('1,3,9,10').ok`),true);
    for(const value of ['1,1','2,3','1','1,2.5','1,0','1,2,5','1,11','1,10,11','1,9007199254740992'])
        assert.equal(run(`y_compare_parse('${value}').ok`),false,value);
    for(const value of ['1,4','1,5','1,6','1,7','1,8','1,9','1,10','1,6,7']) assert.equal(run(`y_compare_parse('${value}').ok`),true);
    assert.equal(run(`ordinal_walk_parse_sequence('1,11').ok`),true);
    assert.equal(run(`ORDINAL_WALK_CAP_STR`),'1,100');
    assert.equal(run(`ordinal_walk_next([1,100],4,3).join(',')`),'1,1');
    assert.equal(run(`maximizeordinal('1,101',3,4)`),'1,100');
    assert.equal(finish('count','1,3','1,2').status,'error');
    assert.equal(finish('advance','1,2','-1').status,'error');
    assert.equal(finish('advance','1,2','1',1).status,'error');
    assert.equal(finish('advance','1,2','1',4,1).status,'error');
});

test('Y counts and selection agree with an independent literal raw-FS walk through 1,10',()=>{
    for(const [max,base,end] of [[2,2,'1,10'],[2,3,'1,10'],[3,2,'1,10'],[3,3,'1,10'],[4,2,'1,3']]) {
        const expected=Array.from(run(`yTestReference(${max},${base},'${end}')`));
        let current='1,2';
        for(let i=1;i<expected.length;i++) {
            current=run(`y_compare_next([${current}],${max},${base}).join(',')`);
            assert.equal(current,expected[i],`${max}/${base} step ${i}`);
        }
        const counted=finish('count','1,2',end,max,base);
        assert.equal(counted.status,'ok');assert.equal(counted.steps,BigInt(expected.length-1));
        const selected=finish('advance','1,2',expected.length-1,max,base);
        assert.equal(selected.result,expected.at(-1));assert.equal(selected.steps,counted.steps);
    }
});

test('arbitrary starts, skipped targets, exact BigInt cap exhaustion and interleaved settings',()=>{
    assert.equal(finish('count','1,3,9,10','1,3,9,10').steps,0n);
    const skipped=finish('count','1,2','1,2,3,4',3,3);
    assert.equal(skipped.result,'1,2,4');assert.equal(skipped.skippedTarget,true);assert.equal(skipped.steps,2n);
    const cap=finish('advance','1,2','900719925474099300000',2,3);
    assert.equal(cap.status,'cap');assert.equal(cap.result,'1,10');assert.equal(cap.steps,8n);
    assert.equal(cap.requested,900719925474099300000n);
    assert.equal(finish('advance','1,10','0').status,'ok');
    assert.equal(finish('advance','1,10','1').status,'cap');
    assert.equal(finish('advance','1,6','1',2).result,'1,7');
    assert.equal(finish('advance','1,9','1',2).result,'1,10');
    run(`globalThis.yA=y_compare_create_worker('advance','1,2',10n,4,3);globalThis.yB=y_compare_create_worker('advance','1,2',10n,3,2)`);
    let a,b;
    do {a=run('yA.step(1)');b=run('yB.step(2)')}while(!a.done||!b.done);
    assert.equal(a.result.result,finish('advance','1,2','10',4,3).result);
    assert.equal(b.result.result,finish('advance','1,2','10',3,2).result);
});

test('worker deadlines and budgets yield between probes; progress counts only Y steps',()=>{
    run(`y_compare_caches.clear();globalThis.yDeadline=y_compare_create_worker('advance','1,2',20n,4,3)`);
    const expired=run('yDeadline.step(100,ordinal_walk_now()-1)');
    assert.equal(expired.done,false);assert.equal(expired.work,0);assert.equal(expired.countedSteps,0n);
    let last=0n,tick;
    do {
        tick=run('yDeadline.step(1)');
        assert.ok(tick.countedSteps>=last);assert.ok(tick.countedSteps<=20n);last=tick.countedSteps;
    }while(!tick.done);
    assert.equal(tick.result.steps,20n);assert.ok(tick.work>20);
});

test('Y controls switch modes, run, sync, and cancel queued work independently',()=>{
    element('y_compare_start').value='1,2';element('y_compare_target').value='1,2,4';
    element('y_compare_steps').value='3';element('y_compare_max_terms').value='4';
    element('y_compare_base').value='3';element('y_compare_speed').value='1';
    run(`y_compare_set_mode('advance')`);
    assert.equal(element('y_compare_target_group').hidden,true);assert.equal(element('y_compare_steps_group').hidden,false);
    run('y_compare_run()');assert.match(element('y_compare_result').textContent,/3 Y steps: 1,2 → 1,2,4/);
    run(`y_compare_set_mode('count');y_compare_run()`);
    assert.match(element('y_compare_result').textContent,/3 Y steps/);
    element('ordinal_walk_max_terms').value='7';element('ordinal_walk_base').value='5';run('y_compare_sync()');
    assert.equal(element('y_compare_max_terms').value,'7');assert.equal(element('y_compare_base').value,'5');
    element('y_compare_steps').value='1000000000000000000';element('y_compare_max_terms').value='6';
    run(`y_compare_set_mode('advance');y_compare_run();y_compare_cancel()`);
    const cancelled=element('y_compare_result').textContent;
    assert.match(cancelled,/Cancelled/);assert.equal(element('y_compare_cancel').hidden,true);
    run(`y_compare_set_mode('count')`);
    element('y_compare_start').value='1,3,9,8';run('y_compare_run()');
    assert.match(element('y_compare_result').textContent,/higher than/);
    assert.equal(element('y_compare_cancel').hidden,true);
    trigger('y_compare_start','input');
});

test('page ships a separately wired Y tab, scoped cap, settings, and accessible status',()=>{
    const html=fs.readFileSync(path.join(__dirname,'../main.html'),'utf8');
    const ui=fs.readFileSync(path.join(__dirname,'../ui.js'),'utf8');
    assert.match(html,/id="btn_y_compare">Y Compare/);
    assert.match(html,/id="y-compare-mode" hidden/);
    assert.match(html,/Y Compare walk limit: <strong>1,10/);
    assert.match(html,/id="compare_walk_limit"[^>]*>Walk limit: <strong>1,100/);
    assert.match(html,/id="y_compare_result"[^>]*role="status"/);
    assert.ok(html.indexOf('src="compare-y.js')>html.indexOf('src="search.js'));
    assert.match(ui,/page = 9;/);assert.match(ui,/getElementById\("y-compare-mode"\)/);
    for(const key of ['mode','start','target','steps','max_terms','base','speed'])assert.ok(ui.includes(`settings.y_compare_${key}`));
});

test('Y navigation and saved settings round-trip without changing original Compare',()=>{
    const els=new Map(),listeners=new Map(),storage=new Map();
    function el(id) {
        if(['mile_date','mile_month','mile_year'].includes(id))return null;
        if(!els.has(id))els.set(id,{id,value:'',style:{},checked:false,hidden:false,
            classList:{toggle(){}},setAttribute(){},
            addEventListener(type,fn){listeners.set(`${id}:${type}`,fn)}});
        return els.get(id);
    }
    const ctx=vm.createContext({console:{log(){},warn(){},error(){}},Date,Math,Number,
        document:{getElementById:el,querySelector:()=>({style:{}}),querySelectorAll:()=>[],addEventListener(){},body:{style:{}}},
        window:{addEventListener(){}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v))},
        setInterval(){},update_search_progress(){},update_milestone_display(){},update_milestone_countdown(){},
        ordinal_compare_clear_schedule(){},
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../ui.js'),'utf8'),ctx);
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../compare-y.js'),'utf8'),ctx);
    listeners.get('btn_y_compare:click')();
    assert.equal(el('y-compare-mode').hidden,false);assert.equal(el('y-compare-mode').style.display,'flex');
    assert.equal(el('compare-mode').hidden,true);assert.equal(el('future-milestone').hidden,true);
    listeners.get('btn_compare:click')();
    assert.equal(el('true-y-compare-mode').hidden,false);assert.equal(el('compare-mode').hidden,true);
    el('sequence_system').value='wY';listeners.get('sequence_system:change')();
    assert.equal(el('y-compare-mode').hidden,true);assert.equal(el('compare-mode').hidden,false);
    const values={start:'1,3,9,10',target:'1,6',steps:'1,000',max_terms:'5',base:'4',speed:'2'};
    el('compare_start').value='1,1';el('compare_target').value='1,4';
    for(const [key,value]of Object.entries(values))el(`y_compare_${key}`).value=value;
    vm.runInContext(`y_compare_set_mode('advance');saveAllSettings()`,ctx);
    for(const key of Object.keys(values))el(`y_compare_${key}`).value='';
    vm.runInContext(`y_compare_set_mode('count',false);loadAllSettings()`,ctx);
    assert.equal(vm.runInContext('y_compare_mode',ctx),'advance');
    assert.equal(el('y_compare_target_group').hidden,true);
    for(const [key,value]of Object.entries(values))assert.equal(el(`y_compare_${key}`).value,value);
    assert.equal(el('compare_start').value,'1,1');assert.equal(el('compare_target').value,'1,4');
    vm.runInContext('attachAutoSaveListeners()',ctx);
    el('y_compare_steps').value='2500';listeners.get('y_compare_steps:input')();
    assert.equal(JSON.parse(storage.get('lngi_app_settings')).y_compare_steps,'2500');
});

test('a cancelled queued Y callback cannot overwrite a later result',()=>{
    run(`globalThis.yOldSchedule=ordinal_compare_schedule;globalThis.yOldClear=ordinal_compare_clear_schedule;
        globalThis.yQueued=[];ordinal_compare_schedule=callback=>{yQueued.push(callback);return yQueued.length};
        ordinal_compare_clear_schedule=()=>{};`);
    try {
        element('y_compare_start').value='1,2';element('y_compare_steps').value='10000000000000';
        element('y_compare_max_terms').value='6';element('y_compare_base').value='3';
        run(`y_compare_set_mode('advance');y_compare_run()`);
        assert.ok(run('yQueued.length')>0);
        run('y_compare_cancel()');
        const cancelled=element('y_compare_result').textContent;
        run('yQueued[0]()');
        assert.equal(element('y_compare_result').textContent,cancelled);
    } finally {
        run('y_compare_cancel(false);ordinal_compare_schedule=yOldSchedule;ordinal_compare_clear_schedule=yOldClear');
    }
});
