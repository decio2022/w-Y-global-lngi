const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { run, context, element, trigger } = require('./helpers/compare-app.cjs');
for (const file of ['true-y.js', 'true-y-ui.js'])
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
context.sequence_system = () => element('sequence_system').value === 'Y' ? 'Y' : 'wY';
context.renderer = { requestDraw() {} };
function setup() {
    element('sequence_system').value = 'Y';
    element('true_y_input_mode').value = 'Y';
    element('true_y_input').value = '1,1';
    element('true_y_limit_mode').value = 'sum';
    element('true_y_max_sum').value = '5';
    element('true_y_max_terms').value = '4';
    element('true_y_base').value = '2';
    element('_UPDATEMODE').checked = false;
    element('ordinal_limit_mode').value = 'sum';
    element('ordinal_max_sum').value = '5';
    run('true_y_analyzer_cancel();visualizer_y_cancel();true_y_restart_pending=false;true_y_restore_clicks(0);true_y_reset_sum_run();ordinal_reset_sum_leaderboard();true_y_analyze()');
}
const yEntries = () => JSON.parse(run(`JSON.stringify(true_y_get_sorted_leaderboard().map(e=>({sum:Number(e.sum),count:e.count})))`));

test('Y Sum leaderboard counts completed +1 clicks and shows the highest Y sum', () => {
    setup(); trigger('true_y_input', 'input');
    assert.deepEqual(yEntries(), []);
    assert.equal(element('true_y_highest_sum_result').textContent, 'Highest sum: 2 (sequence: 1,1)');
    const sums = [];
    for (let i = 0; i < 9; i++) {
        run('true_y_analyzer_plus_one()');
        sums.push(Number(run('ordinal_sequence_sum(true_y_read_input().arr)')));
    }
    assert.deepEqual(sums, [2,3,4,5,5,4,5,5,2]);
    assert.equal(run('true_y_clicks'), 9n);
    assert.deepEqual(yEntries(), [{sum:5,count:4},{sum:4,count:2},{sum:2,count:2},{sum:3,count:1}]);
    assert.match(element('leaderboard_summary').textContent, /Max sum: 5 · \+1 clicks: 9 · Total counted sums: 9/);
    assert.equal(element('leaderboard-heading').textContent, 'Y Sum Leaderboard');
    assert.match(element('leaderboard_list').innerHTML, /#1.*5.*4/);
    assert.equal(element('true_y_highest_sum_result').textContent, 'Highest sum: 5 (sequence: 1,2,1,1)');
});

test('manual edits start a new Y run; copy and unsynced Compare and Visualizer do not count', () => {
    setup(); run('true_y_analyzer_plus_one();true_y_analyzer_plus_one()'); assert.equal(yEntries().length, 2);
    element('true_y_input').value = '1,3'; trigger('true_y_input', 'input');
    assert.deepEqual(yEntries(), []); assert.equal(run('true_y_clicks'), 0n);
    assert.equal(element('true_y_highest_sum_result').textContent, 'Highest sum: 4 (sequence: 1,3)');
    run('true_y_analyzer_copy()');
    element('input').value = '1,1'; run('visualizer_plus_one()');
    run(`true_y_create_worker('advance','1,1',3n,4,2,5).step(Infinity)`);
    assert.deepEqual(yEntries(), []);
    run('true_y_analyzer_plus_one()'); assert.deepEqual(yEntries(), [{sum:2,count:1}]);
    assert.equal(element('true_y_highest_sum_result').textContent, 'Highest sum: 2 (sequence: 1,1)');
    element('_UPDATEMODE').checked = true; run('visualizer_plus_one()');
    assert.deepEqual(yEntries(), [{sum:3,count:1},{sum:2,count:1}]);
    element('true_y_base').value = '3'; trigger('true_y_base', 'input'); assert.deepEqual(yEntries(), []);
    element('true_y_max_terms').value = '3'; trigger('true_y_max_terms', 'input'); assert.deepEqual(yEntries(), []);
});

test('Y and ω-Y leaderboard data and reset controls are independent', () => {
    setup();
    run('ordinal_sum_leaderboard = new Map([["4", 8]]); clicks = 8; true_y_analyzer_plus_one()');
    assert.deepEqual(yEntries(), [{sum:3,count:1}]);
    assert.match(element('leaderboard_summary').textContent, /Total counted sums: 1/);
    element('sequence_system').value = 'wY'; run('ordinal_render_leaderboard()');
    assert.equal(element('leaderboard-heading').textContent, 'ω-Y Sum Leaderboard');
    assert.match(element('leaderboard_summary').textContent, /Total counted sums: 8/);
    run('sum_leaderboard_reset_active()');
    assert.equal(run('ordinal_sum_leaderboard.size'), 0); assert.equal(run('true_y_sum_leaderboard.size'), 1);
    element('sequence_system').value = 'Y'; run('ordinal_render_leaderboard()');
    assert.match(element('leaderboard_summary').textContent, /Total counted sums: 1/);
    run('ordinal_sum_leaderboard = new Map([["4", 8]]); sum_leaderboard_reset_active()');
    assert.equal(run('ordinal_sum_leaderboard.size'), 1); assert.equal(run('true_y_sum_leaderboard.size'), 0);
    assert.equal(run('true_y_clicks'), 1n);
    assert.match(element('leaderboard_list').innerHTML, /No sums counted yet/);
});

test('Y sum state round trips, validates saved entries and preserves first highest sequence', () => {
    setup(); for (let i = 0; i < 5; i++) run('true_y_analyzer_plus_one()');
    const saved = run('JSON.stringify(true_y_export_sum_state())');
    const expected = yEntries(), peak = element('true_y_highest_sum_result').textContent;
    run('true_y_reset_sum_run()'); context.savedYStats = JSON.parse(saved);
    run('true_y_restore_sum_state(savedYStats);true_y_analyze();ordinal_render_leaderboard()');
    assert.deepEqual(yEntries(), expected); assert.equal(element('true_y_highest_sum_result').textContent, peak);
    context.savedYStats = { leaderboard: {'2':2, '6':8, bad:1, '4':-1, '5':2.5}, highest:'999', sequence:'1,4' };
    run('true_y_restore_sum_state(savedYStats)');
    assert.deepEqual(yEntries(), [{sum:2,count:2}]); assert.equal(run('true_y_sum_highest'), null);
    element('true_y_limit_mode').value = 'normal'; run('true_y_restore_sum_state(savedYStats);true_y_analyze()');
    assert.deepEqual(yEntries(), []); assert.equal(element('true_y_highest_sum_result').hidden, true);
});

test('BMS mode counts Y sums and displays the highest BMS sequence', () => {
    setup(); element('true_y_input_mode').value = 'BMS'; element('true_y_input').value = '(0)(0)';
    trigger('true_y_input', 'input');
    assert.equal(element('true_y_highest_sum_result').textContent, 'Highest sum: 2 (sequence: (0)(0) (1,1))');
    run('true_y_analyzer_plus_one();true_y_analyzer_plus_one()');
    assert.deepEqual(yEntries(), [{sum:3,count:1},{sum:2,count:1}]);
    assert.equal(element('true_y_highest_sum_result').textContent, 'Highest sum: 3 (sequence: (0)(1) (1,2))');
});

test('cancelled and invalid Y work never adds leaderboard entries', () => {
    setup();
    run(`globalThis.leaderOldWorker = true_y_create_worker; globalThis.leaderOldSchedule = ordinal_compare_schedule;
         globalThis.leaderOldClear = ordinal_compare_clear_schedule; globalThis.leaderQueue = [];
         true_y_create_worker = () => ({step: () => ({done:false})});
         ordinal_compare_schedule = fn => {leaderQueue.push(fn);return leaderQueue.length}; ordinal_compare_clear_schedule = () => {}`);
    try {
        run('true_y_analyzer_plus_one()'); assert.equal(run('leaderQueue.length'), 1);
        run('true_y_analyzer_cancel(true); leaderQueue[0]()');
        assert.deepEqual(yEntries(), []); assert.equal(run('true_y_clicks'), 0n);
        element('true_y_base').value = '1'; trigger('true_y_base', 'input');
        run('true_y_analyzer_plus_one()'); assert.deepEqual(yEntries(), []);
    } finally {
        run('true_y_analyzer_cancel();true_y_create_worker=leaderOldWorker;ordinal_compare_schedule=leaderOldSchedule;ordinal_compare_clear_schedule=leaderOldClear');
    }
});

test('navigation shows a leaderboard for the active system only in its Sum mode', () => {
    const els = new Map(), listeners = new Map();
    const el = id => {
        if (!els.has(id)) els.set(id, { value:'', hidden:false, checked:false, style:{},
            classList:{ add(){}, remove(){}, toggle(){} }, setAttribute(){},
            addEventListener(type,fn){listeners.set(`${id}:${type}`,fn)} });
        return els.get(id);
    };
    const ctx = vm.createContext({ console, Date, Math, Number, setInterval(){},
        document:{getElementById:el,querySelectorAll:()=>[],addEventListener(){},documentElement:{style:{setProperty(){}}}},
        window:{addEventListener(){}}, localStorage:{getItem(){return null},setItem(){}},
        ordinal_limit_mode:()=>el('ordinal_limit_mode').value, ordinal_render_leaderboard(){} });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../ui.js'), 'utf8'), ctx);
    el('sequence_system').value = 'Y'; el('true_y_limit_mode').value = 'normal';
    vm.runInContext('set_sequence_system("Y",false)',ctx); assert.equal(el('btn_leaderboard').hidden,true);
    el('true_y_limit_mode').value = 'sum'; vm.runInContext('update_page()',ctx);
    assert.equal(el('btn_leaderboard').hidden,false); listeners.get('btn_leaderboard:click')();
    assert.equal(el('leaderboard-mode').hidden,false);
    el('ordinal_limit_mode').value = 'sum'; vm.runInContext('set_sequence_system("wY",false)',ctx);
    assert.equal(el('leaderboard-mode').hidden,false);
    vm.runInContext('set_sequence_system("Y",false)',ctx); assert.equal(el('leaderboard-mode').hidden,false);
    el('true_y_limit_mode').value = 'normal'; vm.runInContext('update_page()',ctx);
    assert.equal(el('btn_leaderboard').hidden,true); assert.equal(el('leaderboard-mode').hidden,true);
    assert.equal(el('true-y-analyzer-mode').hidden,false);
});
