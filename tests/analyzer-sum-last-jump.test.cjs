const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {run, context, element, trigger} = require('./helpers/compare-app.cjs');
for (const file of ['true-y.js','true-y-ui.js']) vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context);
context.sequence_system = () => element('sequence_system').value === 'Y' ? 'Y' : 'wY';
context.renderer = {requestDraw(){}};

function setup(system, {sum=130, base=100, terms=10, threshold=50, enabled=true, input='1,3,9,27', mode='sum'}={}) {
    element('sequence_system').value=system;
    element('_UPDATEMODE').checked=false;
    if (system==='Y') {
        for (const [k,v] of Object.entries({input_mode:'Y',input,limit_mode:mode,max_sum:sum,max_terms:terms,base,sum_jump_threshold:threshold})) element('true_y_'+k).value=String(v);
        element('true_y_sum_jump_enabled').checked=enabled;
        run('true_y_analyzer_cancel();true_y_restart_pending=false;true_y_clicks=0n;true_y_reset_sum_run()');
    } else {
        for (const [k,v] of Object.entries({search_input_mode:'wY',search_input:input,ordinal_limit_mode:mode,ordinal_max_sum:sum,ordinal_walk_max_terms:terms,ordinal_walk_base:base,ordinal_sum_jump_threshold:threshold})) element(k).value=String(v);
        element('ordinal_sum_jump_enabled').checked=enabled;
        run('ordinal_walk_restart=false;clicks=0;ordinal_reset_sum_leaderboard()');
    }
}
const step = system => run(system==='Y' ? 'true_y_analyzer_plus_one()' : 'ordinal_plus_one()');
const output = system => element(system==='Y'?'true_y_input':'search_input').value;

test('both systems jump to the standard maximum or the largest term fitting Max sum', () => {
    for (const system of ['wY','Y']) for (const [sum, expected] of [[130,'1,3,9,27,81'],[100,'1,3,9,27,60'],[60,'1,3,9,27,20'],[41,'1,3,9,27,1']]) {
        setup(system,{sum}); step(system);
        assert.equal(output(system),expected,`${system}, max sum ${sum}`);
        const clicks = run(system==='Y'?'true_y_clicks':'clicks'); assert.equal(Number(clicks),1);
        const count = run(system==='Y'?`true_y_sum_leaderboard.get('${sum===130?121:sum}')`:`ordinal_sum_leaderboard.get('${sum===130?121:sum}')`);
        assert.equal(count,1,`${system} counts the resulting sum once`);
    }
});

test('jump requires a strict threshold, an enabled checkbox and Sum mode', () => {
    for (const system of ['wY','Y']) for (const options of [
        {threshold:81}, {threshold:82}, {threshold:0}, {threshold:'bad'}, {enabled:false}, {mode:'normal'}
    ]) {
        setup(system,options); step(system); assert.equal(output(system),'1,3,9,27,1',`${system} ${JSON.stringify(options)}`);
    }
    for (const system of ['wY','Y']) { setup(system,{threshold:80}); step(system); assert.equal(output(system),'1,3,9,27,81'); }
});

test('term limits and Base maximization are never bypassed', () => {
    for (const system of ['wY','Y']) {
        setup(system,{terms:4}); step(system);
        assert.notEqual(output(system),'1,3,9,27,81'); assert.ok(output(system).split(',').length<=4);
        setup(system,{base:system==='Y'?4:3}); step(system);
        assert.equal(output(system),'1,3,9,27,1');
        setup(system,{base:system==='Y'?4:3,sum:100}); step(system);
        assert.equal(output(system),'1,3,9,27,60');
    }
});

test('existing restart, cap and BMS representations remain valid', () => {
    setup('Y'); run('true_y_restart_pending=true'); step('Y'); assert.equal(output('Y'),'1,1');
    setup('wY'); run('ordinal_walk_restart=true'); step('wY'); assert.equal(output('wY'),'1,1');
    for (const system of ['wY','Y']) {
        setup(system,{sum:130,input:'1,129'}); step(system); assert.equal(output(system),'1,1');
    }
    for (const system of ['wY','Y']) {
        setup(system,{sum:20,input:'1,2',threshold:1});
        const display=run(`wy_to_bms_string('1,2')`);
        element(system==='Y'?'true_y_input_mode':'search_input_mode').value='BMS';
        element(system==='Y'?'true_y_input':'search_input').value=display;
        step(system);
        const text=output(system); assert.match(text,/^\(/);
        context.jumpBmsOutput=text; assert.equal(run('bms_to_wy(jumpBmsOutput).ok'),true);
    }
});

test('Compare and an unsynced Visualizer retain ordinary stepping', () => {
    for (const system of ['wY','Y']) {
        setup(system); element('input').value='1,3,9,27';
        run('visualizer_plus_one()'); assert.equal(element('input').value,'1,3,9,27,1');
        if (system==='Y') assert.equal(run(`true_y_create_worker('advance','1,3,9,27',1n,10,100,130).step(Infinity).result.result`),'1,3,9,27,1');
        else assert.equal(run(`ordinal_walk_next([1,3,9,27],10,100,[1,129],130).join(',')`),'1,3,9,27,1');
    }
});

test('Sum-only controls toggle visibility without restarting the Y walk', () => {
    setup('Y'); run('true_y_limit_changed()'); assert.equal(element('true_y_sum_jump_wrap').hidden,false);
    element('true_y_limit_mode').value='normal'; run('true_y_limit_changed()'); assert.equal(element('true_y_sum_jump_wrap').hidden,true);
    setup('wY'); run('ordinal_limit_mode_update_ui()'); assert.equal(element('ordinal_sum_jump_wrap').hidden,false);
    element('ordinal_limit_mode').value='normal'; run('ordinal_limit_mode_update_ui()'); assert.equal(element('ordinal_sum_jump_wrap').hidden,true);
    setup('Y'); trigger('true_y_sum_jump_threshold','input'); assert.equal(run('true_y_restart_pending'),false);
});

test('synced Visualizer uses the Analyzer shortcut and counts a single click', () => {
    for (const system of ['wY','Y']) {
        setup(system); element('_UPDATEMODE').checked=true;
        run('visualizer_plus_one()');
        assert.equal(output(system),'1,3,9,27,81');
        assert.equal(Number(run(system==='Y'?'true_y_clicks':'clicks')),1);
    }
});

test('last-term binary search matches exhaustive standardness for small prefixes', () => {
    const result = run(`(()=>{
        let checked=0;
        for (const standard of [ordinal_walk_standard,true_y_standard]) {
            for (let a=1;a<=4;a++) for(let b=1;b<=12;b++) for(let c=1;c<=12;c++) {
                const prefix=[1,a,b,c]; if (!standard(prefix) || !standard(prefix.concat(1))) continue;
                const budget=50, remaining=budget-prefix.reduce((x,y)=>x+y,0);
                if(remaining<1) continue;
                let greatest=0;
                for(let n=1;n<=remaining;n++) if(standard(prefix.concat(n))) greatest=n;
                const trigger=standard(prefix.concat(3));
                const expected=trigger ? Math.max(1,greatest) : 1;
                const actual=ordinal_sum_jump_last(prefix,prefix.concat(1),10,budget,true,2,standard,()=>true).at(-1);
                if(actual!==expected)return {prefix,actual,expected};
                checked++;
            }
        }
        return {checked}
    })()`);
    assert.equal(result.actual,undefined,JSON.stringify(result)); assert.ok(result.checked>300);
});
