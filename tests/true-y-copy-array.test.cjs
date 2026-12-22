const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { run, context, element, trigger } = require('./helpers/compare-app.cjs');
for (const file of ['true-y.js', 'true-y-ui.js'])
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
context.sequence_system = () => element('sequence_system').value === 'Y' ? 'Y' : 'wY';
context.renderer = { requestDraw() {} };
function setup() {
    element('sequence_system').value = 'Y';
    element('true_y_input_mode').value = 'Y';
    element('true_y_limit_mode').value = 'normal';
    element('true_y_max_sum').value = '5';
    element('true_y_max_terms').value = '3';
    element('true_y_base').value = '3';
    element('true_y_input').value = '1,3,9';
    element('true_y_compare_limit_mode').value = 'normal';
    element('true_y_compare_max_sum').value = '5';
    element('true_y_compare_max_terms').value = '3';
    element('true_y_compare_base').value = '3';
    element('true_y_compare_start').value = '1,1';
    element('true_y_compare_target').value = '1,2,1';
    element('true_y_compare_steps').value = '3';
    element('true_y_compare_mode').value = 'advance';
    run('true_y_restart_pending=false;true_y_analyzer_cancel();true_y_compare_cancel();true_y_restore_clicks(0)');
}
function clipboard() {
    const old = context.navigator, copied = [];
    context.navigator = { clipboard: { writeText(text) { copied.push(text); return Promise.resolve(); } } };
    return { copied, restore: () => { context.navigator = old; } };
}

test('Y Analyzer copies +1, wraparound and explicit copies in Y and BMS notation', () => {
    setup(); const clip = clipboard();
    try {
        run('true_y_analyzer_plus_one()');
        assert.equal(element('true_y_input').value, '1,4');
        assert.equal(clip.copied.at(-1), '(1,4)');
        assert.equal(element('true_y_copy_status').textContent, 'Copied: (1,4)');
        element('true_y_input').value = '1,100'; run('true_y_analyzer_plus_one()');
        assert.equal(clip.copied.at(-1), '(1,1)');
        element('true_y_input').value = '1,2'; run('true_y_analyzer_copy()');
        assert.equal(clip.copied.at(-1), '(1,2)');
        element('true_y_input_mode').value = 'BMS'; run('true_y_input_mode_changed()');
        assert.equal(element('true_y_input').value, '(0)(1)');
        run('true_y_analyzer_copy()'); assert.equal(clip.copied.at(-1), '(0)(1)');
        run('true_y_analyzer_plus_one()');
        assert.equal(clip.copied.at(-1), '(0)(1)(0)');
        const before = clip.copied.length;
        element('true_y_input').value = 'invalid';
        assert.equal(run('true_y_analyzer_copy()'), false);
        assert.equal(clip.copied.length, before);
        assert.match(element('true_y_copy_status').textContent, /standard BMS/);
    } finally { clip.restore(); }
});

test('Y Compare auto-copies and displays the exact Y array for both modes', () => {
    setup(); const clip = clipboard();
    try {
        run('true_y_compare_run()');
        const expected = '(1,1)\n(1,1,1)\n(1,2)\n(1,2,1)';
        assert.equal(clip.copied.at(-1), expected);
        assert.deepEqual(Array.from(run('true_y_compare_last_step_array')), expected.split('\n'));
        assert.match(element('true_y_compare_result').innerHTML, /Copy array \(4\)/);
        assert.match(element('true_y_compare_result').innerHTML, /Copied 4 sequences to clipboard/);
        assert.equal(run('true_y_compare_copy_last_array()'), true);
        assert.equal(clip.copied.at(-1), expected);
        assert.match(element('true_y_compare_array_copy_status').textContent, /Copied 4 sequences/);
        element('true_y_compare_mode').value = 'count'; run('true_y_compare_run()');
        assert.equal(clip.copied.at(-1), expected);
        element('true_y_compare_start').value = '1,3,9';
        element('true_y_compare_target').value = '1,3,9,1';
        run('true_y_compare_run()');
        assert.equal(clip.copied.at(-1), '(1,3,9)\n(1,4)');
        assert.match(element('true_y_compare_result').innerHTML, /Target is skipped/);
        element('true_y_compare_target').value = '1,3,9'; run('true_y_compare_run()');
        assert.equal(clip.copied.at(-1), '(1,3,9)');
        element('true_y_compare_start').value = '(0)(1)'; element('true_y_compare_target').value = '(0)(1)(0)';
        run('true_y_compare_run()'); assert.equal(clip.copied.at(-1), '(1,2)\n(1,2,1)');
    } finally { clip.restore(); }
});

test('Y Compare handles zero, sum cap, over-limit requests and invalid input', () => {
    setup(); const clip = clipboard();
    try {
        element('true_y_compare_steps').value = '0'; run('true_y_compare_run()');
        assert.equal(clip.copied.at(-1), '(1,1)');
        element('true_y_compare_limit_mode').value = 'sum';
        element('true_y_compare_max_sum').value = '5';
        element('true_y_compare_start').value = '1,3'; element('true_y_compare_max_terms').value = '2';
        element('true_y_compare_steps').value = '50'; run('true_y_compare_run()');
        assert.equal(clip.copied.at(-1), '(1,3)\n(1,4)');
        assert.match(element('true_y_compare_result').innerHTML, /Reached 1,4/);
        const before = clip.copied.length;
        element('true_y_compare_steps').value = '100001'; run('true_y_compare_run()');
        assert.equal(clip.copied.length, before);
        assert.equal(run('true_y_compare_last_step_array'), null);
        element('true_y_compare_steps').value = 'not a number'; run('true_y_compare_run()');
        assert.equal(clip.copied.length, before);
        assert.equal(run('true_y_compare_last_step_array'), null);
    } finally { clip.restore(); }
});

test('Y array threshold is exactly 100,000 steps and does not retain larger walks', () => {
    setup();
    run(`globalThis.realYNext = true_y_next; true_y_direct_enabled = false; true_y_cache_enabled = false; true_y_next = () => [1,1]`);
    try {
        const arr = run(`true_y_create_worker('advance','1,1',100000n,3,3,null,true).step(Infinity).result.stepArray`);
        assert.equal(arr.length, 100001); assert.equal(arr[0], '1,1'); assert.equal(arr.at(-1), '1,1');
        assert.equal(run(`true_y_create_worker('advance','1,1',100001n,3,3,null,true).step(Infinity).result.stepArray`), null);
        run(`globalThis.fakeYSteps = 0; true_y_next = () => ++fakeYSteps > 100000 ? [1,2] : [1,1]`);
        assert.equal(run(`true_y_create_worker('count','1,1','1,2',3,3,null,true).step(Infinity).result.stepArray`), null);
    } finally { run('true_y_next = realYNext; true_y_direct_enabled = true; true_y_cache_enabled = true'); }
});

test('copy failure offers fallback, and cancellation never copies a partial array', () => {
    setup(); const old = context.navigator; context.navigator = undefined;
    try {
        assert.equal(run('true_y_analyzer_copy()'), false);
        assert.match(element('true_y_copy_status').textContent, /Could not copy automatically/);
        element('true_y_compare_steps').value = '0'; run('true_y_compare_run()');
        assert.match(element('true_y_compare_result').innerHTML, /copy from below or click Copy array/);
        const clip = clipboard();
        run(`globalThis.oldYWorker = true_y_create_worker; globalThis.oldYScheduler = ordinal_compare_schedule;
             globalThis.oldYClearer = ordinal_compare_clear_schedule; globalThis.yQueued = [];
             true_y_create_worker = () => ({step: () => ({done:false, countedSteps:1n, current:'1,1,1'})});
             ordinal_compare_schedule = fn => {yQueued.push(fn); return yQueued.length}; ordinal_compare_clear_schedule = () => {}`);
        try {
            run('true_y_compare_run()'); assert.equal(run('yQueued.length'), 1);
            run('true_y_compare_cancel(true);yQueued[0]()');
            assert.equal(clip.copied.length, 0);
            assert.equal(run('true_y_compare_last_step_array'), null);
        } finally {
            run('true_y_create_worker=oldYWorker;ordinal_compare_schedule=oldYScheduler;ordinal_compare_clear_schedule=oldYClearer');
            clip.restore();
        }
    } finally { context.navigator = old; }
});

test('Y Analyzer and Y Compare support the execCommand clipboard fallback', () => {
    setup();
    const nav = context.navigator, body = context.document.body, exec = context.document.execCommand;
    context.navigator = undefined;
    let copied = '';
    context.document.body = { appendChild(node) { this.node = node; }, removeChild() { this.node = null; } };
    context.document.execCommand = command => {
        if (command !== 'copy') return false;
        copied = context.document.body.node.value; return true;
    };
    try {
        assert.equal(run('true_y_analyzer_copy()'), true); assert.equal(copied, '(1,3,9)');
        run('true_y_compare_run()'); assert.equal(copied, '(1,1)\n(1,1,1)\n(1,2)\n(1,2,1)');
        copied = ''; assert.equal(run('true_y_compare_copy_last_array()'), true);
        assert.equal(copied, '(1,1)\n(1,1,1)\n(1,2)\n(1,2,1)');
    } finally { context.navigator = nav; context.document.body = body; context.document.execCommand = exec; }
});

test('Y Compare truncates the preview, not the actual copied array', () => {
    setup(); const clip = clipboard();
    try {
        run(`globalThis.previewArray = Array.from({length: 601}, (_,i) => '(1,' + i + ')');
            true_y_compare_last_step_array = previewArray`);
        const html = run('true_y_compare_array_html(previewArray, false)');
        assert.match(html, /1 more sequences/);
        assert.match(html, /\(1,0\)/); assert.match(html, /\(1,600\)/);
        assert.doesNotMatch(html, /\(1,500\)/);
        run('true_y_compare_copy_last_array()');
        assert.equal(clip.copied.at(-1).split('\n').length, 601);
        assert.match(clip.copied.at(-1), /\(1,500\)/);
    } finally { clip.restore(); }
});

test('Y copy status reports asynchronous clipboard rejection and ignores stale failures', async () => {
    setup(); const old = context.navigator; let reject;
    context.navigator = { clipboard: { writeText: () => new Promise((_, fail) => { reject = fail; }) } };
    try {
        run('true_y_analyzer_copy()');
        assert.match(element('true_y_copy_status').textContent, /Copied/);
        reject(new Error('blocked')); await new Promise(resolve => setImmediate(resolve));
        assert.match(element('true_y_copy_status').textContent, /Could not copy automatically/);
        run('true_y_analyzer_copy()');
        element('true_y_input').value = '1,2'; trigger('true_y_input', 'input');
        reject(new Error('blocked')); await new Promise(resolve => setImmediate(resolve));
        assert.equal(element('true_y_copy_status').textContent, '');
        element('true_y_compare_steps').value = '0'; run('true_y_compare_run()');
        reject(new Error('blocked')); await new Promise(resolve => setImmediate(resolve));
        assert.match(element('true_y_compare_array_copy_status').textContent, /Generated 1 sequence/);
    } finally { context.navigator = old; }
});

test('Y Visualizer wrap copies BMS format when its Analyzer is in BMS mode', () => {
    setup(); const clip = clipboard();
    try {
        element('true_y_input_mode').value = 'BMS'; element('true_y_limit_mode').value = 'sum';
        element('true_y_max_sum').value = '2'; element('_UPDATEMODE').checked = false;
        element('input').value = '1,1'; run('visualizer_plus_one()');
        assert.equal(element('input').value, '1,1'); assert.equal(clip.copied.at(-1), '(0)(0)');
    } finally { clip.restore(); }
});
