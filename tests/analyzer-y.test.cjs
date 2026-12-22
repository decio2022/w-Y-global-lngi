const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {run,context,element,trigger}=require('./helpers/compare-app.cjs');
context.dbmsToBms=context.window.dbmsToBms;
context.bmsToDbms=context.window.bmsToDbms;
context.compress_BMS={checked:false};
context.format_cOCF={checked:true};
for(const name of ['compare-y.js','analyzer-y.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',name),'utf8'),context);
function setup(input='1,2',max='4',base='3') {
    element('y_analyzer_input').value=input;
    element('y_analyzer_max_terms').value=max;
    element('y_analyzer_base').value=base;
    element('y_analyzer_notation').value='Y';
    run('y_analyzer_cancel(false);y_analyzer_restore_clicks(0);y_analyzer_restore_highest(null);y_analyzer_analyze()');
}

test('Y Analyzer follows the Y +1 example and counts clicks separately',()=>{
    setup();
    for(const [i,expected]of ['1,2,3','1,2,3,4','1,2,4'].entries()) {
        run('y_analyzer_plus_one()');
        assert.equal(element('y_analyzer_input').value,expected);
        assert.match(element('y_analyzer_highest_term').textContent,new RegExp(`: ${[3,4,4][i]}$`));
        assert.match(element('y_analyzer_clicks').textContent,new RegExp(`clicks: ${i+1}$`));
        assert.match(element('y_analyzer_result').textContent,/Valid strictly increasing/);
        assert.equal(element('y_analyzer_cancel').hidden,true);
        assert.equal(element('y_analyzer_plus_one').disabled,false);
    }
    assert.equal(element('y_analyzer_notation_result').textContent,'1,2,4');
    assert.match(element('y_analyzer_details').textContent,/3 terms.*differences: 1, 2/);
    run('y_analyzer_reset()');
    assert.equal(element('y_analyzer_input').value,'1,2');
    assert.match(element('y_analyzer_clicks').textContent,/clicks: 0$/);
});

test('Y analysis validates strict increase, standardness, settings and its own ceiling',()=>{
    for(const invalid of ['1,3,9,8','1,3,9,9','1,2,5','1,11','1,10,11','<img src=x>']) {
        setup(invalid);run('y_analyzer_plus_one()');
        assert.equal(element('y_analyzer_input').value,invalid);
        assert.doesNotMatch(element('y_analyzer_result').textContent,/Valid strictly/);
        assert.equal(element('y_analyzer_details').textContent,'');
        assert.equal(element('y_analyzer_notation_result').textContent,'');
    }
    setup('1,3,9,10');assert.match(element('y_analyzer_result').textContent,/Valid strictly/);
    setup('1,5');assert.match(element('y_analyzer_result').textContent,/Valid strictly/);
    setup('1,2','1','3');assert.match(element('y_analyzer_result').textContent,/integers of at least 2/);
    setup('1,2','4','2.5');assert.match(element('y_analyzer_result').textContent,/integers of at least 2/);
    for(const seq of ['1,6','1,7','1,8','1,9','1,10','1,6,7']) {
        setup(seq);assert.match(element('y_analyzer_result').textContent,/Valid strictly/,seq);
    }
    setup('1,6','2','2');
    for (const next of ['1,7','1,8','1,9','1,10']) {
        run('y_analyzer_plus_one()');assert.equal(element('y_analyzer_input').value,next);
    }
    assert.match(element('y_analyzer_clicks').textContent,/clicks: 4$/);
    assert.match(element('y_analyzer_result').textContent,/ceiling reached/);
    run('y_analyzer_plus_one()');assert.equal(element('y_analyzer_input').value,'1,10');
    assert.match(element('y_analyzer_clicks').textContent,/clicks: 4$/);
});

test('Y Analyzer +1 agrees with Y Compare for higher-region starts and settings',()=>{
    for(const [sequence,max,base] of [['1,6',2,2],['1,6,7',2,3],['1,7',3,2],['1,8',2,3],['1,9',4,3]]) {
        setup(sequence,String(max),String(base));
        const expected=run(`y_compare_create_worker('advance','${sequence}',1n,${max},${base}).step(Infinity).result`);
        run('y_analyzer_plus_one()');
        assert.equal(element('y_analyzer_input').value,expected.result,sequence);
        assert.match(element('y_analyzer_clicks').textContent,/clicks: 1$/);
    }
});

test('editing input or limits resets only Y clicks, and length overflow carries correctly',()=>{
    setup();run('y_analyzer_plus_one()');
    element('y_analyzer_input').value='1,2,3,4';trigger('y_analyzer_input','input');
    assert.match(element('y_analyzer_clicks').textContent,/clicks: 0$/);
    element('y_analyzer_max_terms').value='3';trigger('y_analyzer_max_terms','input');
    assert.equal(element('y_analyzer_input').value,'1,2,3,4');
    assert.match(element('y_analyzer_details').textContent,/exceeds Maximum terms/);
    run('y_analyzer_plus_one()');assert.equal(element('y_analyzer_input').value,'1,2,4');
    run(`y_analyzer_restore_clicks('900719925474099300000')`);
    assert.match(element('y_analyzer_clicks').textContent,/900,719,925,474,099,300,000/);
    element('y_analyzer_base').value='2';trigger('y_analyzer_base','input');
    assert.match(element('y_analyzer_clicks').textContent,/clicks: 0$/);
    run(`y_analyzer_restore_clicks('corrupt')`);assert.equal(run('y_analyzer_clicks'),0n);
});

test('highest term tracks completed results and resets only for a new sequence or reset',()=>{
    setup('1,3,9,10,11','2','2');
    assert.match(element('y_analyzer_highest_term').textContent,/: 11$/);
    run('y_analyzer_plus_one()');assert.equal(element('y_analyzer_input').value,'1,4');
    assert.match(element('y_analyzer_highest_term').textContent,/: 11$/);
    element('y_analyzer_base').value='3';trigger('y_analyzer_base','input');
    element('y_analyzer_max_terms').value='4';trigger('y_analyzer_max_terms','input');
    assert.match(element('y_analyzer_highest_term').textContent,/: 11$/);
    element('y_analyzer_input').value='1,3';trigger('y_analyzer_input','input');
    assert.match(element('y_analyzer_highest_term').textContent,/: 3$/);
    element('y_analyzer_input').value='bad';trigger('y_analyzer_input','input');
    assert.match(element('y_analyzer_highest_term').textContent,/: —$/);
    element('y_analyzer_input').value='1,6,7';trigger('y_analyzer_input','input');
    assert.match(element('y_analyzer_highest_term').textContent,/: 7$/);
    run('y_analyzer_reset()');assert.match(element('y_analyzer_highest_term').textContent,/: 2$/);
});

test('Y Analyzer leaves omega-Y input, progress, counts and Compare state untouched',()=>{
    element('search_input').value='1,2,2';element('compare_start').value='1,1';element('y_compare_start').value='1,3';
    run(`searched_ordinal='1,2,2';searched_value=3.25`);
    const clickState=run('clicks');
    setup();run('y_analyzer_plus_one();y_analyzer_reset()');
    assert.equal(element('search_input').value,'1,2,2');
    assert.equal(element('compare_start').value,'1,1');assert.equal(element('y_compare_start').value,'1,3');
    assert.equal(run('searched_ordinal'),'1,2,2');assert.equal(run('searched_value'),3.25);
    assert.equal(run('clicks'),clickState);
    assert.equal(run('ORDINAL_WALK_CAP_STR'),'1,100');
});

test('notation views use the converter and report unavailable conversions without stale output',()=>{
    setup('1,2,4');
    element('Y_Terms').valueAsNumber=0;element('BMS_Terms').valueAsNumber=0;
    for(const mode of ['DBMS','BMS']) {
        element('y_analyzer_notation').value=mode;trigger('y_analyzer_notation','change');
        const expected=run(`String(convert_From_wY('1,2,4','${mode}'))`);
        assert.equal(element('y_analyzer_notation_result').textContent,expected);
    }
    setup('1,2,4');element('y_analyzer_notation').value='EcOCF';run('y_analyzer_analyze()');
    assert.equal(element('y_analyzer_notation_result').innerHTML,run(`String(convert_From_wY('1,2,4','EcOCF'))`));
    element('Y_Terms').valueAsNumber=2;
    setup('1,6');element('y_analyzer_notation').value='BMS';run('y_analyzer_analyze()');
    assert.match(element('y_analyzer_notation_result').textContent,/not available/);
    element('Y_Terms').valueAsNumber=0;
    setup('1,6');element('y_analyzer_notation').value='BMS';run('y_analyzer_analyze()');
    assert.match(element('y_analyzer_notation_result').textContent,/not available.*1,6/);
    setup('1,2,4');
    run(`globalThis.yAnalyzerOriginalConvert=convert_From_wY;convert_From_wY=()=>{throw Error('unsupported')}`);
    try {
        element('y_analyzer_notation').value='DBMS';run('y_analyzer_analyze()');
        assert.match(element('y_analyzer_notation_result').textContent,/not available.*1,2,4/);
    }finally{run('convert_From_wY=yAnalyzerOriginalConvert')}
});

test('cancel and input edits invalidate pending +1 work before it changes the sequence',()=>{
    setup();
    run(`globalThis.yAnalyzerOldWorker=y_compare_create_worker;globalThis.yAnalyzerOldSchedule=ordinal_compare_schedule;
        globalThis.yAnalyzerOldClear=ordinal_compare_clear_schedule;globalThis.yAnalyzerQueue=[];
        ordinal_compare_schedule=fn=>{yAnalyzerQueue.push(fn);return yAnalyzerQueue.length};ordinal_compare_clear_schedule=()=>{};
        y_compare_create_worker=()=>({step:()=>({done:false,countedSteps:0n})});`);
    try {
        run('y_analyzer_plus_one()');assert.equal(element('y_analyzer_plus_one').disabled,true);
        assert.match(element('y_analyzer_highest_term').textContent,/: 2$/);
        assert.ok(run('yAnalyzerQueue.length')>0);
        run('y_analyzer_cancel()');const cancelled=element('y_analyzer_result').textContent;
        run('yAnalyzerQueue[0]()');assert.equal(element('y_analyzer_result').textContent,cancelled);
        assert.equal(element('y_analyzer_input').value,'1,2');assert.equal(element('y_analyzer_plus_one').disabled,false);
        run('y_analyzer_plus_one()');
        element('y_analyzer_input').value='1,3';trigger('y_analyzer_input','input');
        run('yAnalyzerQueue[1]()');assert.equal(element('y_analyzer_input').value,'1,3');
        assert.match(element('y_analyzer_highest_term').textContent,/: 3$/);
        assert.match(element('y_analyzer_result').textContent,/Valid strictly/);
    }finally{run(`y_analyzer_cancel(false);y_compare_create_worker=yAnalyzerOldWorker;
        ordinal_compare_schedule=yAnalyzerOldSchedule;ordinal_compare_clear_schedule=yAnalyzerOldClear`)}
});

test('valid Y sequences and settings transfer only to the requested Y Compare field',()=>{
    setup('1,3,9,10','5','4');element('y_compare_target').value='1,6';
    context.update_page=()=>{};
    run(`y_analyzer_use_compare('start')`);
    assert.equal(element('y_compare_start').value,'1,3,9,10');assert.equal(element('y_compare_target').value,'1,6');
    assert.equal(element('y_compare_max_terms').value,'5');assert.equal(element('y_compare_base').value,'4');
    assert.equal(context.page,9);
    setup('1,5');run(`y_analyzer_use_compare('target')`);
    assert.equal(element('y_compare_target').value,'1,5');
    setup('1,3,9,8');run(`y_analyzer_use_compare('target')`);
    assert.equal(element('y_compare_target').value,'1,5');
});

test('Y Analyzer ships its own accessible panel, controls and script after Y Compare',()=>{
    const html=fs.readFileSync(path.join(__dirname,'../main.html'),'utf8');
    assert.match(html,/id="btn_y_analyzer">Y Analyzer/);
    assert.match(html,/id="y-analyzer-mode" hidden/);
    assert.match(html,/id="y_analyzer_result"[^>]*role="status"/);
    for(const id of ['input','max_terms','base','plus_one','cancel','notation','clicks','highest_term'])assert.ok(html.includes(`id="y_analyzer_${id}"`));
    assert.match(html,/ceiling of <strong>1,10<\/strong>/);
    assert.match(html,/stops at 1,10/);
    assert.ok(html.indexOf('src="analyzer-y.js')>html.indexOf('src="compare-y.js'));
});

test('Y Analyzer navigation, saved settings and exact clicks restore independently',()=>{
    const els=new Map(),listeners=new Map(),storage=new Map();
    function el(id) {
        if(['mile_date','mile_month','mile_year'].includes(id))return null;
        if(!els.has(id))els.set(id,{id,value:'',style:{},hidden:false,checked:false,classList:{toggle(){}},
            addEventListener(type,fn){listeners.set(`${id}:${type}`,fn)}});
        return els.get(id);
    }
    const ctx=vm.createContext({console:{log(){},warn(){},error(){}},Date,Math,Number,
        document:{getElementById:el,querySelector:()=>({style:{}}),querySelectorAll:()=>[],addEventListener(){},body:{style:{}}},
        window:{addEventListener(){}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v))},
        setInterval(){},update_search_progress(){},update_milestone_display(){},update_milestone_countdown(){},
        ordinal_compare_clear_schedule(){},ordinal_compare_format_bigint:String,Y_COMPARE_CAP:[1,10],
        y_compare_parse:(value,cap)=>run(`y_compare_parse(${JSON.stringify(value)},${JSON.stringify(cap)})`),
        ordinal_walk_parse_steps:value=>run(`ordinal_walk_parse_steps(${JSON.stringify(value)})`),
    });
    for(const file of ['ui.js','analyzer-y.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),ctx);
    const fields={input:'1,3,9,10',max_terms:'5',base:'4',notation:'Y'};
    for(const [key,value]of Object.entries(fields))el(`y_analyzer_${key}`).value=value;
    el('search_input').value='1,2,2';el('compare_start').value='1,1';el('y_compare_start').value='1,3';
    listeners.get('btn_y_analyzer:click')();
    assert.equal(el('y-analyzer-mode').hidden,false);assert.equal(el('y-analyzer-mode').style.display,'flex');
    assert.equal(el('future-milestone').hidden,true);assert.equal(el('compare-mode').hidden,true);assert.equal(el('y-compare-mode').hidden,true);
    assert.match(el('y_analyzer_result').textContent,/Valid strictly/);
    listeners.get('btn_search:click')();
    assert.equal(el('true-y-analyzer-mode').hidden,false);assert.equal(el('future-milestone').hidden,true);
    el('sequence_system').value='wY';listeners.get('sequence_system:change')();
    assert.equal(el('y-analyzer-mode').hidden,true);assert.equal(el('future-milestone').hidden,false);
    vm.runInContext(`y_analyzer_restore_clicks('900719925474099300000');y_analyzer_restore_highest(50);saveAllSettings()`,ctx);
    for(const key of Object.keys(fields))el(`y_analyzer_${key}`).value='';
    vm.runInContext('y_analyzer_restore_clicks(0);y_analyzer_restore_highest(null);loadAllSettings()',ctx);
    for(const [key,value]of Object.entries(fields))assert.equal(el(`y_analyzer_${key}`).value,value);
    assert.equal(vm.runInContext('y_analyzer_clicks',ctx),900719925474099300000n);
    assert.equal(vm.runInContext('y_analyzer_highest_term',ctx),50);
    assert.match(el('y_analyzer_highest_term').textContent,/: 50$/);
    // Legacy or corrupt saves initialize from the valid restored input.
    let saved=JSON.parse(storage.get('lngi_app_settings'));delete saved.y_analyzer_highest_term;
    storage.set('lngi_app_settings',JSON.stringify(saved));vm.runInContext('loadAllSettings()',ctx);
    assert.equal(vm.runInContext('y_analyzer_highest_term',ctx),10);
    saved.y_analyzer_highest_term='corrupt';storage.set('lngi_app_settings',JSON.stringify(saved));
    vm.runInContext('loadAllSettings()',ctx);assert.equal(vm.runInContext('y_analyzer_highest_term',ctx),10);
    assert.equal(el('search_input').value,'1,2,2');assert.equal(el('compare_start').value,'1,1');assert.equal(el('y_compare_start').value,'1,3');
    vm.runInContext('attachAutoSaveListeners()',ctx);
    el('y_analyzer_input').value='1,5';listeners.get('y_analyzer_input:input')();
    assert.equal(JSON.parse(storage.get('lngi_app_settings')).y_analyzer_input,'1,5');
});
