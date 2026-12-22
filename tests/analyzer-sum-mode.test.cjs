// Run with: node --test tests/analyzer-sum-mode.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { run, context, element } = require('./helpers/compare-app.cjs');

function resetAnalyzerDefaults() {
    element('search_input_mode').value = 'wY';
    run('search_input_mode_update_ui()');
    element('ordinal_limit_mode').value = 'normal';
    element('ordinal_max_sum').value = '3';
    run('ordinal_limit_mode_update_ui()');
    element('ordinal_walk_max_terms').value = '10';
    element('ordinal_walk_base').value = '3';
    run('ordinal_walk_restart = false; clicks = 0;');
}

test('Analyzer tab ships limit mode selector, max sum input, and sum readout while keeping 1,100 default', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'main.html'), 'utf8');
    assert.match(html, /id="ordinal_walk_ceiling">Walk limit: <strong>1,100<\/strong><\/span>/);
    assert.match(html, /<select id="ordinal_limit_mode" onchange="ordinal_limit_mode_changed\(\)">/);
    assert.match(html, /<option value="normal">Normal \(1,100\)<\/option>/);
    assert.match(html, /<option value="sum">Sum \(1,x-1\)<\/option>/);
    assert.match(html, /<input id="ordinal_max_sum" type="number" min="2" step="1" value="3"/);
    assert.match(html, /id="ordinal_sum_result"/);
});

test('Analyzer computes and displays term sum in Normal mode and BMS mode without overflow', () => {
    resetAnalyzerDefaults();

    element('search_input').value = '1,2,4';
    run('search_time()');
    assert.equal(element('ordinal_sum_result').textContent, 'Sum: 1 + 2 + 4 = 7');

    element('search_input').value = '1';
    run('search_time()');
    assert.equal(element('ordinal_sum_result').textContent, 'Sum: 1');

    // Exact BigInt sum beyond Number.MAX_SAFE_INTEGER
    element('search_input').value = '1,9007199254740991';
    run('search_time()');
    assert.equal(
        element('ordinal_sum_result').textContent,
        'Sum: 1 + 9007199254740991 = 9,007,199,254,740,992'
    );

    // Invalid or non-standard input clears the sum readout
    element('search_input').value = '1,3,20';
    run('search_time()');
    assert.equal(element('search_result').innerHTML, 'Not standard.');
    assert.equal(element('ordinal_sum_result').textContent, '');

    // BMS mode displays the sum of the related w-Y sequence
    element('search_input_mode').value = 'BMS';
    run('search_input_mode_changed()');
    element('search_input').value = '(0,0)(1,1)';
    run('search_time()');
    assert.equal(context.searched_ordinal, '1,2,4');
    assert.equal(element('ordinal_sum_result').textContent, 'Sum: 1 + 2 + 4 = 7');
});

test('Sum mode validates sequences against sum <= x and rejects sequences exceeding x', () => {
    resetAnalyzerDefaults();
    element('ordinal_limit_mode').value = 'sum';
    element('ordinal_max_sum').value = '3';
    run('ordinal_limit_mode_changed()');

    assert.equal(element('ordinal_max_sum_wrap').hidden, false);
    assert.match(element('ordinal_walk_ceiling').innerHTML, /1,2.*max sum 3/);

    for (const seq of ['1', '1,1', '1,1,1', '1,2']) {
        element('search_input').value = seq;
        run('ordinal_walk_restart = false; search_time()');
        assert.ok(context.searched_ordinal !== null, `Expected ${seq} to be valid for x=3`);
        assert.match(element('ordinal_sum_result').textContent, /\(max sum: 3\)$/);
    }

    for (const seq of ['1,1,1,1', '1,2,1', '1,3', '1,4']) {
        element('search_input').value = seq;
        run('ordinal_walk_restart = false; search_time()');
        assert.equal(context.searched_ordinal, null, `Expected ${seq} to be rejected for x=3`);
        assert.match(element('search_result').textContent, /Sum \d+ exceeds max sum 3 \(limit 1,2\)\./);
        assert.match(element('ordinal_sum_result').textContent, /\(exceeds max sum 3\)$/);
    }
});

test('Sum mode +1 walk ends at 1,x-1 for any x >= 2 and wraps back to 1,1', () => {
    resetAnalyzerDefaults();

    for (const x of [2, 3, 4, 5, 11]) {
        element('ordinal_limit_mode').value = 'sum';
        element('ordinal_max_sum').value = String(x);
        run('ordinal_limit_mode_changed()');

        run('ordinal_plus_one()');
        assert.equal(element('search_input').value, '1,1');

        const visited = ['1,1'];
        for (let step = 0; step < 500; step++) {
            run('ordinal_plus_one()');
            const cur = element('search_input').value;
            if (cur === '1,1') break;
            visited.push(cur);
            const sum = cur.split(',').map(Number).reduce((a, b) => a + b, 0);
            assert.ok(sum <= x, `Sum of ${cur} (${sum}) exceeded x=${x}`);
        }

        assert.equal(visited[visited.length - 1], `1,${x - 1}`);
        if (x === 3) {
            assert.deepEqual(visited, ['1,1', '1,1,1', '1,2']);
        }
    }

    // Values of x > 11 raise the limit above 1,10 to 1,x-1
    element('ordinal_limit_mode').value = 'sum';
    element('ordinal_max_sum').value = '15';
    run('ordinal_limit_mode_changed()');
    assert.match(element('ordinal_walk_ceiling').innerHTML, /1,14.*max sum 15/);

    element('search_input').value = '1,13,1';
    run('ordinal_walk_restart = false; search_time()');
    assert.equal(context.searched_ordinal, '1,13,1');
    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '1,14');
    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '1,1');

    element('search_input').value = '1,15';
    run('ordinal_walk_restart = false; search_time()');
    assert.equal(context.searched_ordinal, null);
});

test('Sum mode interacts cleanly with BMS mode and max terms', () => {
    resetAnalyzerDefaults();
    element('search_input_mode').value = 'BMS';
    run('search_input_mode_changed()');
    element('ordinal_limit_mode').value = 'sum';
    element('ordinal_max_sum').value = '3';
    run('ordinal_limit_mode_changed()');

    element('search_input').value = '(0)(0)';
    run('ordinal_walk_restart = false; search_time()');
    assert.equal(context.searched_ordinal, '1,1');
    assert.equal(element('ordinal_sum_result').textContent, 'Sum: 1 + 1 = 2 (max sum: 3)');

    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '(0)(0)(0)');
    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '(0)(1)');
    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '(0)(0)');

    // BMS sequence whose related w-Y sequence exceeds max sum 3 is rejected
    element('search_input').value = '(0,0)(1,1)';
    run('ordinal_walk_restart = false; search_time()');
    assert.equal(context.searched_ordinal, null);
    assert.match(element('search_result').textContent, /Sum 7 exceeds max sum 3/);
});

test('ui.js saves and restores ordinal_limit_mode and ordinal_max_sum cleanly', () => {
    const els = new Map();
    const storage = new Map();
    function el(id) {
        if (['mile_date', 'mile_month', 'mile_year'].includes(id)) return null;
        if (!els.has(id)) {
            els.set(id, {
                id, value: '', style: {}, hidden: false, checked: false,
                classList: { toggle() {} },
                addEventListener() {},
            });
        }
        return els.get(id);
    }
    let uiUpdated = 0;
    const ctx = vm.createContext({
        console: { log() {}, warn() {}, error() {} }, Date, Math, Number,
        document: { getElementById: el, querySelector: () => ({ style: {} }), querySelectorAll: () => [], addEventListener() {}, body: { style: {} } },
        window: { addEventListener() {} },
        localStorage: { getItem: k => storage.get(k) || null, setItem: (k, v) => storage.set(k, String(v)) },
        setInterval() {},
        search_input_mode_update_ui() {},
        ordinal_limit_mode_update_ui() { uiUpdated++; },
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'ui.js'), 'utf8'), ctx);
    el('ordinal_limit_mode').value = 'sum';
    el('ordinal_max_sum').value = '6';
    vm.runInContext('saveAllSettings()', ctx);
    const saved = JSON.parse(storage.get('lngi_app_settings'));
    assert.equal(saved.ordinal_limit_mode, 'sum');
    assert.equal(saved.ordinal_max_sum, 6);

    el('ordinal_limit_mode').value = 'normal';
    el('ordinal_max_sum').value = '3';
    vm.runInContext('loadAllSettings()', ctx);
    assert.equal(el('ordinal_limit_mode').value, 'sum');
    assert.equal(String(el('ordinal_max_sum').value), '6');
    assert.ok(uiUpdated >= 1);
});

test('Compare opener resets Sum mode to Normal when opened sequence exceeds maxSum', () => {
    resetAnalyzerDefaults();
    element('ordinal_limit_mode').value = 'sum';
    element('ordinal_max_sum').value = '6';
    run('ordinal_limit_mode_changed()');

    // Opening a sequence from Compare whose sum exceeds maxSum=6 switches back to normal mode cleanly
    run('ordinal_compare_open_in_analyzer("1,10")');
    assert.equal(element('ordinal_limit_mode').value, 'normal');
    assert.equal(element('search_input').value, '1,10');
    assert.equal(context.searched_ordinal, '1,10');
    assert.equal(element('ordinal_sum_result').textContent, 'Sum: 1 + 10 = 11');
});

test('DBMS notation becomes w-Y sequence after 1,5 in Sum mode only', () => {
    resetAnalyzerDefaults();
    context.compress_BMS = { checked: true };

    // Normal mode continues converting to DBMS after 1,5
    element('ordinal_limit_mode').value = 'normal';
    run('ordinal_limit_mode_changed()');
    assert.equal(run('convert_From_wY("1,5", "DBMS")'), '()(1,,1,,,1,,,,1)');
    assert.equal(run('convert_From_wY("1,5,1", "DBMS")'), '()(1,,1,,,1,,,,1)()');
    assert.equal(run('convert_From_wY("1,6", "DBMS")'), '()(1,,1,,,1,,,,1,,,,,1)');

    // Sum mode keeps DBMS up to 1,5 and returns the w-Y sequence after 1,5
    element('ordinal_limit_mode').value = 'sum';
    element('ordinal_max_sum').value = '15';
    run('ordinal_limit_mode_changed()');

    assert.equal(run('convert_From_wY("1,2", "DBMS")'), '()(1)');
    assert.equal(run('convert_From_wY("1,4", "DBMS")'), '()(1,,1,,,1)');
    assert.equal(run('convert_From_wY("1,5", "DBMS")'), '()(1,,1,,,1,,,,1)');

    for (const seq of ['1,5,1', '1,5,2', '1,6', '1,10']) {
        element('search_input').value = seq;
        run('ordinal_walk_restart = false; search_time()');
        assert.equal(run('analysis_sequence()'), seq);
        assert.equal(run('safe_convert(analysis_sequence(), "DBMS")'), seq);
    }
});

test('Analyzer +1 copies each new sequence formatted by mode, wrapping w-Y sequences in parentheses', () => {
    resetAnalyzerDefaults();
    const copied = [];
    const origNav = context.navigator;
    context.navigator = {
        clipboard: {
            writeText(text) {
                copied.push(text);
                return Promise.resolve();
            },
        },
    };
    try {
        // w-Y Normal mode: 1,2,3 + 1 at maxTerms=3, base=3 -> 1,2,4, copied as "(1,2,4)"
        element('ordinal_walk_max_terms').value = '3';
        element('ordinal_walk_base').value = '3';
        element('search_input').value = '1,2,3';
        run('ordinal_walk_restart = false; search_time()');
        run('ordinal_plus_one()');
        assert.equal(element('search_input').value, '1,2,4');
        assert.equal(copied[copied.length - 1], '(1,2,4)');
        assert.equal(element('ordinal_copy_status').textContent, 'Copied: (1,2,4)');

        // w-Y Sum mode: copies each step with parentheses and wraps at 1,x-1 -> (1,1)
        element('ordinal_limit_mode').value = 'sum';
        element('ordinal_max_sum').value = '3';
        element('ordinal_walk_base').value = '3';
        run('ordinal_limit_mode_changed()');
        run('ordinal_plus_one()');
        assert.equal(copied[copied.length - 1], '(1,1)');
        run('ordinal_plus_one()');
        assert.equal(copied[copied.length - 1], '(1,1,1)');
        run('ordinal_plus_one()');
        assert.equal(copied[copied.length - 1], '(1,2)');
        run('ordinal_plus_one()');
        assert.equal(copied[copied.length - 1], '(1,1)');

        // BMS mode: copies parenthesized BMS notation directly without double wrapping
        const prevCompress = context.compress_BMS;
        context.compress_BMS = { checked: false };
        element('search_input_mode').value = 'BMS';
        run('search_input_mode_changed()');
        element('search_input').value = '(0)(0)';
        run('ordinal_walk_restart = false; search_time()');
        run('ordinal_plus_one()');
        assert.equal(element('search_input').value, '(0)(0)(0)');
        assert.equal(copied[copied.length - 1], '(0)(0)(0)');
        run('ordinal_plus_one()');
        assert.equal(element('search_input').value, '(0)(1)');
        assert.equal(copied[copied.length - 1], '(0)(1)');
        assert.equal(element('ordinal_copy_status').textContent, 'Copied: (0)(1)');
        context.compress_BMS = prevCompress;

        // execCommand fallback when navigator.clipboard is unavailable
        context.navigator = undefined;
        let execCopied = '';
        let execCmd = '';
        context.document.body = {
            appendChild(node) { this._node = node; },
            removeChild() { this._node = null; },
        };
        context.document.execCommand = cmd => {
            execCmd = cmd;
            execCopied = context.document.body._node ? context.document.body._node.value : '';
            return true;
        };
        element('search_input_mode').value = 'wY';
        run('search_input_mode_changed()');
        element('ordinal_limit_mode').value = 'normal';
        run('ordinal_limit_mode_changed()');
        element('search_input').value = '1,1';
        run('ordinal_walk_restart = false; search_time()');
        run('ordinal_plus_one()');
        assert.equal(execCmd, 'copy');
        assert.equal(execCopied, '(1,1,1)');
    } finally {
        context.navigator = origNav;
        delete context.document.body;
        delete context.document.execCommand;
    }
});

test('Sum mode tracks highest sum reached and its sequence on the right side of the sum readout', () => {
    resetAnalyzerDefaults();
    const html = fs.readFileSync(path.join(__dirname, '..', 'main.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
    assert.match(html, /class="ordinal-sum-row"[\s\S]*id="ordinal_sum_result"[\s\S]*id="ordinal_highest_sum_result"/);
    assert.match(css, /\.ordinal-highest-sum[\s\S]*margin-left:\s*auto/);

    // Hidden in Normal mode
    assert.equal(element('ordinal_highest_sum_result').hidden, true);
    assert.equal(element('ordinal_highest_sum_result').textContent, '');

    // Enabled in Sum mode: tracks highest sum and first sequence that reached it
    element('ordinal_limit_mode').value = 'sum';
    element('ordinal_max_sum').value = '5';
    element('ordinal_walk_max_terms').value = '4';
    element('ordinal_walk_base').value = '2';
    run('ordinal_limit_mode_changed()');

    element('search_input').value = '1,1';
    run('ordinal_walk_restart = false; search_time()');
    assert.equal(element('ordinal_highest_sum_result').hidden, false);
    assert.equal(element('ordinal_sum_result').textContent, 'Sum: 1 + 1 = 2 (max sum: 5)');
    assert.equal(element('ordinal_highest_sum_result').textContent, 'Highest sum: 2 (sequence: 1,1)');

    // 1,1 -> 1,2 (sum 3) -> 1,2,1 (sum 4) -> 1,2,1,1 (sum 5)
    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '1,2');
    assert.equal(element('ordinal_highest_sum_result').textContent, 'Highest sum: 3 (sequence: 1,2)');

    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '1,2,1');
    assert.equal(element('ordinal_highest_sum_result').textContent, 'Highest sum: 4 (sequence: 1,2,1)');

    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '1,2,1,1');
    assert.equal(element('ordinal_highest_sum_result').textContent, 'Highest sum: 5 (sequence: 1,2,1,1)');

    // Tie at sum 5 (1,2,2) and later lower-sum sequences (1,3 -> sum 4, wrap to 1,1 -> sum 2) keep 1,2,1,1
    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '1,2,2');
    assert.equal(element('ordinal_highest_sum_result').textContent, 'Highest sum: 5 (sequence: 1,2,1,1)');

    while (element('search_input').value !== '1,4') {
        run('ordinal_plus_one()');
    }
    assert.equal(element('ordinal_highest_sum_result').textContent, 'Highest sum: 5 (sequence: 1,2,1,1)');

    // Wrap around from 1,4 back to 1,1 keeps the peak for the walk
    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '1,1');
    assert.equal(element('ordinal_highest_sum_result').textContent, 'Highest sum: 5 (sequence: 1,2,1,1)');

    // Persists and restores peak via ordinal_walk_save / ordinal_walk_restore
    run('ordinal_walk_save()');
    run('ordinal_reset_highest_sum()');
    assert.equal(element('ordinal_highest_sum_result').textContent, 'Highest sum: —');
    run('ordinal_walk_restore()');
    assert.equal(element('ordinal_highest_sum_result').textContent, 'Highest sum: 5 (sequence: 1,2,1,1)');

    // Typing a sequence exceeding maxSum does not record a peak
    element('search_input').value = '1,5';
    run('ordinal_walk_restart = false; search_time()');
    assert.equal(element('ordinal_highest_sum_result').textContent, 'Highest sum: —');

    // BMS + Sum mode tracks BMS and w-Y sequence
    const prevCompress = context.compress_BMS;
    context.compress_BMS = { checked: false };
    element('search_input_mode').value = 'BMS';
    run('search_input_mode_changed()');
    element('ordinal_max_sum').value = '3';
    element('ordinal_walk_max_terms').value = '10';
    element('ordinal_walk_base').value = '3';
    run('ordinal_limit_mode_changed()');
    element('search_input').value = '(0)(0)';
    run('ordinal_walk_restart = false; search_time()');
    assert.equal(element('ordinal_highest_sum_result').textContent, 'Highest sum: 2 (sequence: (0)(0) (1,1))');
    run('ordinal_plus_one()');
    assert.equal(element('ordinal_highest_sum_result').textContent, 'Highest sum: 3 (sequence: (0)(0)(0) (1,1,1))');
    context.compress_BMS = prevCompress;

    // Switching back to Normal mode hides the tracker
    element('search_input_mode').value = 'wY';
    run('search_input_mode_changed()');
    element('ordinal_limit_mode').value = 'normal';
    run('ordinal_limit_mode_changed()');
    assert.equal(element('ordinal_highest_sum_result').hidden, true);
    assert.equal(element('ordinal_highest_sum_result').textContent, '');
});

test('Leaderboard tab shows only in Sum mode and counts sums only when clicks increase', () => {
    resetAnalyzerDefaults();
    const html = fs.readFileSync(path.join(__dirname, '..', 'main.html'), 'utf8');
    assert.match(html, /id="btn_leaderboard"[^>]*hidden/);
    assert.match(html, /id="leaderboard-mode"/);
    assert.match(html, /id="leaderboard_list"/);

    // Normal mode hides Leaderboard button
    assert.equal(element('btn_leaderboard').hidden, true);

    // Switching to Sum mode reveals Leaderboard button and starts empty
    element('ordinal_limit_mode').value = 'sum';
    element('ordinal_max_sum').value = '5';
    element('ordinal_walk_max_terms').value = '4';
    element('ordinal_walk_base').value = '2';
    run('ordinal_limit_mode_changed()');
    assert.equal(element('btn_leaderboard').hidden, false);

    // Changing input manually resets clicks to 0 and must NOT count into leaderboard
    element('search_input').value = '1,1';
    run('ordinal_walk_restart = false; search_time()');
    assert.equal(run('ordinal_get_sorted_leaderboard().length'), 0);
    assert.match(element('leaderboard_list').innerHTML, /No sums counted yet/);

    element('search_input').value = '1,2';
    run('search_time()');
    assert.equal(run('ordinal_get_sorted_leaderboard().length'), 0);

    // Walk full cycle from 1,1 with +1 (each press increases clicks):
    // 1,1 -> 1,2 (3) -> 1,2,1 (4) -> 1,2,1,1 (5) -> 1,2,2 (5) -> 1,3 (4) -> 1,3,1 (5) -> 1,4 (5) -> wraps 1,1 (2)
    element('search_input').value = '1,1';
    run('ordinal_walk_restart = false; clicks = 0; search_time()');
    const seenSums = [];
    for (let i = 0; i < 8; i++) {
        run('ordinal_plus_one()');
        seenSums.push(Number(run('ordinal_sequence_sum(searched_ordinal.split(",").map(Number))')));
    }
    assert.deepEqual(seenSums, [3, 4, 5, 5, 4, 5, 5, 2]);
    assert.equal(run('clicks'), 8);

    const sorted = JSON.parse(run('JSON.stringify(ordinal_get_sorted_leaderboard().map(e => ({ sum: Number(e.sum), count: e.count })))'));
    assert.deepEqual(sorted, [
        { sum: 5, count: 4 },
        { sum: 4, count: 2 },
        { sum: 3, count: 1 },
        { sum: 2, count: 1 },
    ]);
    assert.match(element('leaderboard_summary').textContent, /\+1 clicks: 8 .* Total counted sums: 8/);
    assert.match(element('leaderboard_list').innerHTML, /#1.*5.*4/);

    // Persist and restore leaderboard via localStorage
    run('ordinal_walk_save()');
    run('ordinal_reset_sum_leaderboard()');
    assert.equal(run('ordinal_get_sorted_leaderboard().length'), 0);
    run('ordinal_walk_restore()');
    assert.equal(run('ordinal_get_sorted_leaderboard().length'), 4);
    assert.equal(run('ordinal_get_sorted_leaderboard()[0].count'), 4);

    // Manual edit of input clears/does not count into leaderboard
    element('search_input').value = '1,3';
    run('search_time()');
    assert.equal(run('ordinal_get_sorted_leaderboard().length'), 0);

    // ui.js shows Leaderboard only in Sum mode and bounces page=12 back to page=2 in Normal mode
    const uiEls = new Map();
    const uiListeners = new Map();
    function uiEl(id) {
        if (!uiEls.has(id)) {
            uiEls.set(id, {
                id, value: '', style: {}, hidden: false, checked: false,
                setAttribute(k, v) { this[k] = v; },
                classList: { toggle() {} },
                addEventListener(type, fn) { uiListeners.set(`${id}:${type}`, fn); },
            });
        }
        return uiEls.get(id);
    }
    let currentLimitMode = 'normal';
    const uiCtx = vm.createContext({
        console: { log() {}, warn() {}, error() {} },
        Date, Math, Number, String, JSON, Object, Array,
        document: {
            getElementById: uiEl,
            querySelector: () => ({ style: {} }),
            querySelectorAll: () => [],
            addEventListener() {},
            body: { style: {} },
        },
        window: { addEventListener() {} },
        localStorage: { getItem: () => null, setItem() {} },
        ordinal_limit_mode: () => currentLimitMode,
        ordinal_render_leaderboard() {},
        update_milestone_display() {},
        update_milestone_countdown() {},
        setInterval() {},
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'ui.js'), 'utf8'), uiCtx);
    vm.runInContext('update_page()', uiCtx);
    assert.equal(uiEl('btn_leaderboard').hidden, true);
    uiListeners.get('btn_leaderboard:click')();
    assert.equal(vm.runInContext('page', uiCtx), 2, 'cannot open Leaderboard in Normal mode');

    currentLimitMode = 'sum';
    vm.runInContext('update_page()', uiCtx);
    assert.equal(uiEl('btn_leaderboard').hidden, false);
    uiListeners.get('btn_leaderboard:click')();
    assert.equal(vm.runInContext('page', uiCtx), 12);
    assert.equal(uiEl('leaderboard-mode').hidden, false);

    currentLimitMode = 'normal';
    vm.runInContext('update_page()', uiCtx);
    assert.equal(vm.runInContext('page', uiCtx), 2);
    assert.equal(uiEl('leaderboard-mode').hidden, true);
    assert.equal(uiEl('btn_leaderboard').hidden, true);
});

test('Step Forward Open in Analyzer always updates Analyzer clicks and Sum leaderboard', () => {
    resetAnalyzerDefaults();

    // 1) Normal mode: Start 1,1 + 14 steps -> Open 1,2,2 in Analyzer sets clicks = 14
    element('ordinal_limit_mode').value = 'normal';
    run('ordinal_limit_mode_changed()');
    element('compare_limit_mode').value = 'normal';
    run('ordinal_compare_limit_mode_changed()');
    run(`ordinal_compare_set_mode('advance')`);
    element('compare_start').value = '1,1';
    element('compare_steps').value = '14';
    element('compare_max_terms').value = '10';
    element('compare_base').value = '3';
    run('ordinal_compare_run()');
    const onclickMatch = element('compare_result').innerHTML.match(/onclick="(ordinal_compare_open_in_analyzer\([^"]+\))"/);
    assert.ok(onclickMatch, 'Step Forward renders Open in Analyzer onclick');
    run(onclickMatch[1].replace(/&quot;/g, '"'));
    assert.equal(element('search_input').value, '1,2,2');
    assert.equal(run('clicks'), 14);
    assert.equal(element('ordinal_walk_clicks').textContent, 'clicks: 14');

    // 2) Continuing from Analyzer's current sequence (1,2,2 at clicks=14) with +5 steps -> clicks = 19
    run(`ordinal_compare_use_analyzer('start')`);
    run(`ordinal_compare_sync_analyzer()`);
    element('compare_steps').value = '5';
    run('ordinal_compare_run()');
    const landedNext = element('compare_result').innerHTML.match(/After \+5 steps/) &&
        element('compare_result').innerHTML.match(/onclick="(ordinal_compare_open_in_analyzer\([^"]+\))"/);
    assert.ok(landedNext);
    run(landedNext[1].replace(/&quot;/g, '"'));
    assert.equal(run('clicks'), 19);
    assert.equal(element('ordinal_walk_clicks').textContent, 'clicks: 19');

    // 3) Exceeds-cap Step Forward updates clicks to stepsToCap
    element('compare_start').value = '1,1';
    element('compare_steps').value = '100';
    element('compare_max_terms').value = '2';
    element('compare_base').value = '2';
    run('ordinal_compare_run()');
    const capMatch = element('compare_result').innerHTML.match(/onclick="(ordinal_compare_open_in_analyzer\([^"]+\))"/);
    assert.ok(capMatch);
    run(capMatch[1].replace(/&quot;/g, '"'));
    assert.equal(element('search_input').value, '1,100');
    assert.equal(run('clicks'), 99);
    assert.equal(element('ordinal_walk_clicks').textContent, 'clicks: 99');

    // 4) Sum mode Step Forward updates clicks AND records the newly shown sum in Leaderboard
    element('ordinal_limit_mode').value = 'sum';
    element('ordinal_max_sum').value = '5';
    element('ordinal_walk_max_terms').value = '4';
    element('ordinal_walk_base').value = '2';
    run('ordinal_limit_mode_changed()');
    element('search_input').value = '1,1';
    run('ordinal_walk_restart = false; clicks = 0; search_time()');

    element('compare_limit_mode').value = 'sum';
    element('compare_max_sum').value = '5';
    run('ordinal_compare_limit_mode_changed()');
    element('compare_start').value = '1,1';
    element('compare_steps').value = '3';
    element('compare_max_terms').value = '4';
    element('compare_base').value = '2';
    run('ordinal_compare_run()');
    const sumOpenMatch = element('compare_result').innerHTML.match(/onclick="(ordinal_compare_open_in_analyzer\([^"]+\))"/);
    assert.ok(sumOpenMatch);
    run(sumOpenMatch[1].replace(/&quot;/g, '"'));
    assert.equal(element('search_input').value, '1,2,1,1');
    assert.equal(run('clicks'), 3);
    assert.equal(element('ordinal_walk_clicks').textContent, 'clicks: 3');
    assert.deepEqual(
        JSON.parse(run('JSON.stringify(ordinal_get_sorted_leaderboard().map(e => ({ sum: Number(e.sum), count: e.count })))')),
        [{ sum: 5, count: 1 }]
    );
});

test('page load and refresh default to the visible Analyzer tab', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'main.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
    assert.match(html, /<div id="future-milestone">/);
    assert.match(css, /#future-milestone\[hidden\]\s*\{\s*display:\s*none;/);

    const uiEls = new Map();
    const docListeners = new Map();
    function uiEl(id) {
        if (!uiEls.has(id)) {
            uiEls.set(id, {
                id, value: '', style: {}, hidden: id === 'future-milestone', checked: false,
                setAttribute(k, v) { this[k] = v; },
                classList: { toggle() {} },
                addEventListener() {},
            });
        }
        return uiEls.get(id);
    }
    const uiCtx = vm.createContext({
        console: { log() {}, warn() {}, error() {} },
        Date, Math, Number, String, JSON, Object, Array,
        document: {
            getElementById: uiEl,
            querySelector: () => ({ style: {} }),
            querySelectorAll: () => [],
            addEventListener(type, fn) {
                if (!docListeners.has(type)) docListeners.set(type, []);
                docListeners.get(type).push(fn);
            },
            body: { style: {} },
        },
        window: { addEventListener() {} },
        localStorage: { getItem: () => null, setItem() {} },
        ordinal_limit_mode: () => 'normal',
        ordinal_render_leaderboard() {},
        setInterval() {},
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'ui.js'), 'utf8'), uiCtx);
    assert.equal(vm.runInContext('page', uiCtx), 2);
    assert.equal(uiEl('future-milestone').hidden, false);
    assert.equal(uiEl('future-milestone').style.display, 'flex');

    // Simulate DOMContentLoaded even if page was changed beforehand
    vm.runInContext('page = 1;', uiCtx);
    for (const fn of docListeners.get('DOMContentLoaded') || []) fn();
    assert.equal(vm.runInContext('page', uiCtx), 2);
    assert.equal(uiEl('future-milestone').hidden, false);
    assert.equal(uiEl('future-milestone').style.display, 'flex');
});

test('Count Steps Open in Analyzer also updates Analyzer clicks and Sum leaderboard', () => {
    resetAnalyzerDefaults();

    // 1) Normal mode Count Steps: 1,1 -> 1,2,2 (14 steps) sets clicks = 14
    element('ordinal_limit_mode').value = 'normal';
    run('ordinal_limit_mode_changed()');
    element('compare_limit_mode').value = 'normal';
    run('ordinal_compare_limit_mode_changed()');
    run(`ordinal_compare_set_mode('count')`);
    element('compare_start').value = '1,1';
    element('compare_target').value = '1,2,2';
    element('compare_max_terms').value = '10';
    element('compare_base').value = '3';
    run('ordinal_compare_run()');
    const onclickMatch = element('compare_result').innerHTML.match(/onclick="(ordinal_compare_open_in_analyzer\([^"]+\))"/);
    assert.ok(onclickMatch, 'Count Steps renders Open in Analyzer onclick');
    run(onclickMatch[1].replace(/&quot;/g, '"'));
    assert.equal(element('search_input').value, '1,2,2');
    assert.equal(run('clicks'), 14);
    assert.equal(element('ordinal_walk_clicks').textContent, 'clicks: 14');

    // 2) Continuing from Analyzer's current sequence (1,2,2 at clicks=14) -> 1,2,3 (47 steps) -> clicks = 61
    run(`ordinal_compare_use_analyzer('start')`);
    run(`ordinal_compare_sync_analyzer()`);
    element('compare_target').value = '1,2,3';
    run('ordinal_compare_run()');
    const nextMatch = element('compare_result').innerHTML.match(/onclick="(ordinal_compare_open_in_analyzer\([^"]+\))"/);
    assert.ok(nextMatch);
    run(nextMatch[1].replace(/&quot;/g, '"'));
    assert.equal(element('search_input').value, '1,2,3');
    assert.equal(run('clicks'), 61);
    assert.equal(element('ordinal_walk_clicks').textContent, 'clicks: 61');

    // 3) Sum mode Count Steps updates clicks and records newly shown sum in Leaderboard
    element('ordinal_limit_mode').value = 'sum';
    element('ordinal_max_sum').value = '5';
    element('ordinal_walk_max_terms').value = '4';
    element('ordinal_walk_base').value = '2';
    run('ordinal_limit_mode_changed()');
    element('search_input').value = '1,1';
    run('ordinal_walk_restart = false; clicks = 0; search_time()');

    element('compare_limit_mode').value = 'sum';
    element('compare_max_sum').value = '5';
    run('ordinal_compare_limit_mode_changed()');
    element('compare_start').value = '1,1';
    element('compare_target').value = '1,2,1,1';
    element('compare_max_terms').value = '4';
    element('compare_base').value = '2';
    run('ordinal_compare_run()');
    const sumCountMatch = element('compare_result').innerHTML.match(/onclick="(ordinal_compare_open_in_analyzer\([^"]+\))"/);
    assert.ok(sumCountMatch);
    run(sumCountMatch[1].replace(/&quot;/g, '"'));
    assert.equal(element('search_input').value, '1,2,1,1');
    assert.equal(run('clicks'), 3);
    assert.equal(element('ordinal_walk_clicks').textContent, 'clicks: 3');
    assert.deepEqual(
        JSON.parse(run('JSON.stringify(ordinal_get_sorted_leaderboard().map(e => ({ sum: Number(e.sum), count: e.count })))')),
        [{ sum: 5, count: 1 }]
    );
});





