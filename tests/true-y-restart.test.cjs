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
context.update_page = () => {};
function setup() {
    element('sequence_system').value = 'Y';
    element('true_y_input_mode').value = 'Y';
    element('true_y_input').value = '1,3,9';
    element('true_y_limit_mode').value = 'normal';
    element('true_y_max_sum').value = '5';
    element('true_y_max_terms').value = '3';
    element('true_y_base').value = '3';
    element('true_y_compare_limit_mode').value = 'normal';
    element('true_y_compare_max_terms').value = '3';
    element('true_y_compare_base').value = '3';
    element('true_y_compare_max_sum').value = '5';
    element('_UPDATEMODE').checked = false;
    run('true_y_analyzer_cancel();visualizer_y_cancel();true_y_restart_pending=false;true_y_restore_clicks(7)');
}

test('editing Y input, maximum terms or base restarts on the next +1 only', () => {
    for (const [id, value] of [['true_y_input', '1,2'], ['true_y_max_terms', '4'], ['true_y_base', '4']]) {
        setup(); element(id).value = value; trigger(id, 'input');
        const shown = id === 'true_y_input' ? value : '1,3,9';
        assert.equal(element('true_y_input').value, shown);
        assert.equal(run('true_y_restart_pending'), true);
        assert.equal(run('true_y_clicks'), 0n);
        assert.match(element('true_y_result').textContent, /next \+1 will restart at 1,1/i);
        assert.equal(run('true_y_analyze().seq'), shown);
        run('true_y_analyzer_plus_one()');
        assert.equal(element('true_y_input').value, '1,1');
        assert.equal(run('true_y_clicks'), 1n);
        assert.equal(run('true_y_restart_pending'), false);
        run('true_y_analyzer_plus_one()');
        assert.equal(element('true_y_input').value, '1,1,1');
        assert.equal(run('true_y_clicks'), 2n);
    }
});

test('invalid edited input still restarts, while invalid settings preserve the pending restart', () => {
    setup(); element('true_y_input').value = 'not valid'; trigger('true_y_input', 'input');
    assert.equal(run('true_y_analyze().ok'), false);
    run('true_y_analyzer_plus_one()'); assert.equal(element('true_y_input').value, '1,1');
    setup(); element('true_y_base').value = '1'; trigger('true_y_base', 'input');
    run('true_y_analyzer_plus_one()');
    assert.equal(element('true_y_input').value, '1,3,9'); assert.equal(run('true_y_restart_pending'), true);
    element('true_y_base').value = 'infinity'; trigger('true_y_base', 'input');
    run('true_y_analyzer_plus_one()'); assert.equal(element('true_y_input').value, '1,1');
});

test('BMS Analyzer restarts and copies in BMS; synced Visualizer follows the same restart', () => {
    setup(); const old = context.navigator, copied = [];
    context.navigator = { clipboard: { writeText(text) { copied.push(text); return Promise.resolve(); } } };
    try {
        element('true_y_input_mode').value = 'BMS'; element('true_y_input').value = '(0)(1)';
        trigger('true_y_input', 'input'); element('_UPDATEMODE').checked = true;
        run('visualizer_plus_one()');
        assert.equal(element('true_y_input').value, '(0)(0)');
        assert.equal(element('input').value, '1,1'); assert.equal(copied.at(-1), '(0)(0)');
        run('visualizer_plus_one()');
        assert.equal(element('true_y_input').value, '(0)(0)(0)');
        assert.equal(element('input').value, '1,1,1');
    } finally { context.navigator = old; }
});

test('unsynced Visualizer and Y Compare keep stepping independently of the Analyzer restart', () => {
    setup(); element('true_y_input').value = '1,3,9'; trigger('true_y_input', 'input');
    element('input').value = '1,3,9'; run('visualizer_plus_one()');
    assert.equal(element('input').value, '1,4'); assert.equal(element('true_y_input').value, '1,3,9');
    assert.equal(run('true_y_restart_pending'), true);
    assert.equal(run(`true_y_create_worker('count','1,3,9','1,4',3,3).step(Infinity).result.steps`), 1n);
    run('true_y_analyzer_plus_one()'); assert.equal(element('true_y_input').value, '1,1');
});

test('edits cancel pending work and cannot be overwritten by a stale scheduled result', () => {
    setup();
    run(`globalThis.oldYWorker = true_y_create_worker;globalThis.oldYSchedule = ordinal_compare_schedule;
         globalThis.oldYClear = ordinal_compare_clear_schedule;globalThis.queuedY = [];
         true_y_create_worker = () => ({step: () => ({done:false})});
         ordinal_compare_schedule = fn => {queuedY.push(fn); return queuedY.length};ordinal_compare_clear_schedule = () => {}`);
    try {
        run('true_y_analyzer_plus_one()'); assert.equal(run('queuedY.length'), 1);
        element('true_y_input').value = '1,2'; trigger('true_y_input', 'input');
        run('queuedY[0]()'); assert.equal(element('true_y_input').value, '1,2');
        assert.equal(run('true_y_restart_pending'), true);
        run('true_y_analyzer_plus_one()'); assert.equal(element('true_y_input').value, '1,1');
        assert.equal(run('true_y_restart_pending'), false);
    } finally {
        run('true_y_analyzer_cancel();true_y_create_worker=oldYWorker;ordinal_compare_schedule=oldYSchedule;ordinal_compare_clear_schedule=oldYClear');
    }
});

test('opening a Compare result marks a restart; explicit reset clears it', () => {
    setup(); run(`true_y_compare_open('1,4')`);
    assert.equal(element('true_y_input').value, '1,4'); assert.equal(run('true_y_restart_pending'), true);
    run('true_y_analyzer_plus_one()'); assert.equal(element('true_y_input').value, '1,1');
    element('true_y_base').value = '4'; trigger('true_y_base', 'input');
    run('true_y_analyzer_reset()'); assert.equal(run('true_y_restart_pending'), false);
    run('true_y_analyzer_plus_one()'); assert.equal(element('true_y_input').value, '1,1,1');
});
