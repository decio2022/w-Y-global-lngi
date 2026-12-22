const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {run,context,element}=require('./helpers/compare-app.cjs');
for(const file of ['true-y.js','true-y-ui.js','compare-term.js'])
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context);
context.sequence_system=()=>element('sequence_system').value==='Y'?'Y':'wY';
context.renderer={requestDraw(){}};

test('both active systems accept through 1,100 but reject words past it',()=>{
    assert.equal(run('ORDINAL_WALK_CAP_STR'),'1,100');
    assert.deepEqual(Array.from(run('TRUE_Y_CAP')),[1,100]);
    for(const value of ['1,10','1,10,1','1,11','1,99','1,100']) {
        assert.equal(run(`ordinal_walk_parse_sequence('${value}').ok`),true,`ω-Y ${value}`);
        assert.equal(run(`true_y_parse('${value}').ok`),true,`Y ${value}`);
    }
    for(const value of ['1,101','1,100,1']) {
        assert.equal(run(`ordinal_walk_parse_sequence('${value}').reason`),'above_cap');
        assert.equal(run(`true_y_parse('${value}').ok`),false);
    }
});

test('Analyzer and Visualizer cross the old limit and wrap only at the new one',()=>{
    element('ordinal_limit_mode').value='normal';element('ordinal_walk_max_terms').value='2';element('ordinal_walk_base').value='3';
    element('search_input_mode').value='wY';element('sequence_system').value='wY';
    element('search_input').value='1,10';run('ordinal_walk_restart=false;ordinal_plus_one()');
    assert.equal(element('search_input').value,'1,11');
    element('search_input').value='1,100';run('ordinal_walk_restart=false;ordinal_plus_one()');
    assert.equal(element('search_input').value,'1,1');
    element('sequence_system').value='Y';element('true_y_input_mode').value='Y';element('true_y_limit_mode').value='normal';
    element('true_y_max_terms').value='2';element('true_y_base').value='3';element('true_y_input').value='1,10';
    run('true_y_restart_pending=false;true_y_analyzer_plus_one()');assert.equal(element('true_y_input').value,'1,11');
    element('true_y_input').value='1,100';run('true_y_restart_pending=false;true_y_analyzer_plus_one()');
    assert.equal(element('true_y_input').value,'1,1');
    element('_UPDATEMODE').checked=false;element('input').value='1,99';run('visualizer_plus_one()');
    assert.equal(element('input').value,'1,100');run('visualizer_plus_one()');assert.equal(element('input').value,'1,1');
});

test('both Compare engines reach and stop at 1,100',()=>{
    const count=run(`ordinal_walk_count_steps('1,1','1,100',2,3)`);
    assert.equal(count.status,'ok');assert.equal(count.steps,99n);
    const end=run(`ordinal_walk_advance_steps('1,99',1n,2,3)`);
    assert.equal(end.status,'ok');assert.equal(end.result,'1,100');
    const over=run(`ordinal_walk_advance_steps('1,99',2n,2,3)`);
    assert.equal(over.status,'exceeds_cap');assert.equal(over.stepsToCap,1n);assert.equal(over.result,'1,100');
    const yCount=run(`true_y_create_worker('count','1,99','1,100',2,3,null,true).step(Infinity).result`);
    assert.equal(yCount.status,'ok');assert.equal(yCount.steps,1n);assert.deepEqual(Array.from(yCount.stepArray),['1,99','1,100']);
    const yOver=run(`true_y_create_worker('advance','1,99',2n,2,3,null,true).step(Infinity).result`);
    assert.equal(yOver.status,'cap');assert.equal(yOver.steps,1n);assert.equal(yOver.result,'1,100');
    assert.equal(run(`ordinal_term_tracker_create_worker(100,2,3).step(Infinity).result.sequence`),'1,100');
});

test('high-prefix successor runs agree across Analyzer, Compare and copied arrays',()=>{
    for(const k of [11,20,99]) for(const base of [2,3]) {
        const start=`1,${k}`;
        for(let n=1;n<=base;n++) {
            const target=start+(',1'.repeat(n));
            const next=run(`(()=>{let a=[1,${k}];for(let i=0;i<${n};i++)a=ordinal_walk_next(a,10,${base});return a.join(',')})()`);
            const count=run(`ordinal_walk_count_steps('${start}','${target}',10,${base})`);
            const advance=run(`ordinal_walk_advance_steps('${start}',${n}n,10,${base})`);
            assert.equal(next,target);assert.equal(count.steps,BigInt(n));assert.equal(advance.result,target);
            context.highResult=advance;
            assert.deepEqual(Array.from(run('ordinal_compare_build_step_array(highResult)')),
                Array.from({length:n+1},(_,i)=>`(${start}${',1'.repeat(i)})`));
        }
    }
});

test('successor fast path agrees with the original FS descent in both systems',()=>{
    const original=run('maximizeordinal_base.toString()').replace('if (ordinal_walk_simple_ones(ordArr, base)) return ord','');
    vm.runInContext('globalThis.capReferenceBase = '+original,context);
    for(const k of [2,3,5,7]) for(const base of [2,3,4]) for(let n=1;n<=base+1;n++) {
        const seq=`1,${k}`+(',1'.repeat(n));
        for(const fsExpr of ['ordinal_walk_fs','(s,n)=>true_y_fs(s,n)']) {
            const fast=run(`maximizeordinal_base('${seq}',${base},[1,${k+1}],${fsExpr},true)`);
            const reference=run(`capReferenceBase('${seq}',${base},[1,${k+1}],${fsExpr},true)`);
            assert.equal(fast,reference,`${seq} base ${base} ${fsExpr}`);
        }
    }
});

test('Sum mode retains its independently configured cap, including sums above 101',()=>{
    assert.deepEqual(Array.from(run('true_y_cap(5)')),[1,4]);
    assert.deepEqual(Array.from(run('true_y_cap(150)')),[1,149]);
    assert.equal(run(`true_y_create_worker('advance','1,149',1n,2,3,150).step(Infinity).result.status`),'cap');
    assert.equal(run(`ordinal_walk_advance_steps('1,100',1n,2,3,0,150).result`),'1,101');
    element('ordinal_limit_mode').value='sum';element('ordinal_max_sum').value='150';
    run('ordinal_limit_mode_update_ui()');assert.match(element('ordinal_walk_ceiling').innerHTML,/1,149/);
});
