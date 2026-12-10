// Run with: node --test tests/analyzer-bms-mode.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { run, context, element } = require('./helpers/compare-app.cjs');

vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'compare-term.js'), 'utf8'), context);

function setMode(mode) {
    element('search_input_mode').value = mode;
    run('search_input_mode_changed()');
}

function searchInMode(mode, input) {
    element('search_input_mode').value = mode;
    element('search_input').value = input;
    run('search_time(); update_search_progress()');
}

test('Analyzer tab ships input mode selector between w-Y sequence and BMS with parentheses', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'main.html'), 'utf8');
    assert.match(html, /id="search_input_mode"/);
    assert.match(html, /<option value="wY">[^<]*Y sequence<\/option>/);
    assert.match(html, /<option value="BMS">BMS \(parentheses\)<\/option>/);
});

test('w-Y sequence mode continues to work normally beyond 1,3 and rejects BMS syntax', () => {
    for (const seq of ['1,2,4', '1,3', '1,3,4,3', '1,4', '1,10']) {
        searchInMode('wY', seq);
        assert.equal(run('searched_ordinal'), seq, seq);
        assert.match(element('search_result').innerHTML, /Achievement day:/, seq);
    }
    searchInMode('wY', '1,500');
    assert.equal(run('searched_ordinal'), '1,500');
    searchInMode('wY', '1,9007199254740991');
    assert.equal(run('searched_ordinal'), '1,9007199254740991');

    for (const bms of ['(0,0,0)(1,1,1)(2,2,0)', '()(1,1,1)(2,2)']) {
        searchInMode('wY', bms);
        assert.equal(run('searched_ordinal'), null);
        assert.equal(run('searched_value'), null);
    }
});

test('BMS mode only recognizes BMS with parentheses and relates to w-Y sequences below 1,3', () => {
    const validCases = [
        ['()', '1,1', 2, '1'],
        ['(0)', '1,1', 2, '1'],
        ['(0,0,0)', '1,1', 2, '1'],
        ['(0)(0)', '1,1', null, '1,1'],
        ['()()', '1,1', null, '1,1'],
        ['(0)(1)', '1,2', null, '1,2'],
        ['()(1)', '1,2', null, '1,2'],
        ['(0,0,0)(1,0,0)', '1,2', null, '1,2'],
        ['(0)(1)(2)', '1,2,3', null, '1,2,3'],
        ['()(1)(2)', '1,2,3', null, '1,2,3'],
        ['(0,0)(1,1)', '1,2,4', null, '1,2,4'],
        ['()(1,1)', '1,2,4', null, '1,2,4'],
        ['(0,0,0)(1,1,1)', '1,2,4,8', null, '1,2,4,8'],
        ['()(1,1,1)', '1,2,4,8', null, '1,2,4,8'],
        ['(0,0,0)(1,1,1)(2,2,0)', '1,2,4,8,13', null, '1,2,4,8,13'],
        ['()(1,1,1)(2,2)', '1,2,4,8,13', null, '1,2,4,8,13'],
        ['(0,0,0)(1,1,1)(2,2)', '1,2,4,8,13', null, '1,2,4,8,13'],
        [' ( 0 , 0 , 0 ) ( 1 , 1 , 1 ) ( 2 , 2 , 0 ) ', '1,2,4,8,13', null, '1,2,4,8,13'],
        ['(0,0)(1,1)(2,2)', '1,2,4,7', null, '1,2,4,7'],
        ['(0,0,0)(1,1,1)(2,2,1)', '1,2,4,8,14', null, '1,2,4,8,14'],
        ['(0,0,0)(1,1,1)(2,2,2)', '1,2,4,8,15', null, '1,2,4,8,15'],
        ['(0,0,0,0)(1,1,1,1)', '1,2,4,8,16', null, '1,2,4,8,16'],
        ['(0,0,0)(1,1,1)(2,1,0)(1,1,1)', '1,2,4,8,11,8', null, '1,2,4,8,11,8'],
        ['(0,0,0,0,0,0,0,0,0,0)(1,1,1,1,1,1,1,1,1,1)', '1,2,4,8,16,32,64,128,256,512,1024', null, '1,2,4,8,16,32,64,128,256,512,1024'],
    ];

    for (const [bms, expectedOrd, expectedVal, expectedLabel] of validCases) {
        searchInMode('BMS', bms);
        assert.equal(run('searched_ordinal'), expectedOrd, bms);
        assert.equal(run(`Y_Sequence.cmp('${expectedOrd}', '1,3') < 0`), true, bms);
        assert.ok(element('search_result').innerHTML.includes(`<b>${expectedLabel}</b>`), bms);
        assert.equal(element('main_lngi_Content').textContent, expectedOrd, bms);
        if (expectedVal !== null) {
            assert.equal(run('searched_value'), expectedVal, bms);
        } else {
            const actualVal = run('searched_value');
            const directVal = run(`search_time('${expectedOrd}')[0]`);
            assert.equal(actualVal, directVal, bms);
        }
    }

    const rejected = [
        '',
        '1,2,4',
        '1,3',
        '1,10',
        'Limit',
        '(0,0)(1,1',
        '(0,0))(1,1)',
        '(0,0),(1,1)',
        '(0,,1)',
        '(-1,0)',
        '(0,1.5)',
        '(1)',
        '(0)(2)',
        '(0,0)(1,2)',
        '(0,0,0)(1,1,0)(2,2,1)',
        '(0,0,0)(1,1,1)(2,1,1)(3,2,1)',
        '(0,0,0)(1,1,1)(2,1,1)(3,2,0)',
        '(0,1)(1,1)',
        `(${Array(55).fill(0).join(',')})(${Array(55).fill(1).join(',')})`,
    ];

    for (const bad of rejected) {
        searchInMode('BMS', bad);
        assert.equal(run('searched_ordinal'), null, `should reject: ${bad}`);
        assert.equal(run('searched_value'), null, `should reject: ${bad}`);
    }
});

test('BMS mode +1 walk advances in BMS below 1,3 and wraps before 1,3, and helpers bridge w-Y', () => {
    element('ordinal_walk_max_terms').value = '10';
    element('ordinal_walk_base').value = '3';
    context.compress_BMS = { checked: false };
    searchInMode('BMS', '(0)(0)');
    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '(0)(0)(0)');
    assert.equal(run('searched_ordinal'), '1,1,1');
    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '(0)(1)');
    assert.equal(run('searched_ordinal'), '1,2');

    // Compressed BMS formatting on +1
    context.compress_BMS = { checked: true };
    searchInMode('BMS', '()()');
    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '()()()');
    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '()(1)');

    // Advancing from (0,0,0)(1,1,1) = 1,2,4,8 at base 3 would maximize to 1,3 -> wraps to 1,1 BMS
    context.compress_BMS = { checked: false };
    searchInMode('BMS', '(0,0,0)(1,1,1)');
    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '(0)(0)');
    assert.equal(run('searched_ordinal'), '1,1');

    // Max terms in BMS mode counts BMS columns, not w-Y terms!
    // With max_terms=2, base=10, (0)(0) walks through 2-column BMS expressions even though w-Y length exceeds 2:
    element('ordinal_walk_max_terms').value = '2';
    element('ordinal_walk_base').value = '10';
    searchInMode('BMS', '(0)(0)');
    for (const [expectedBms, expectedWy] of [
        ['(0)(1)', '1,2'],
        ['(0,0)(1,1)', '1,2,4'],
        ['(0,0,0)(1,1,1)', '1,2,4,8'],
        ['(0,0,0,0)(1,1,1,1)', '1,2,4,8,16'],
    ]) {
        run('ordinal_plus_one()');
        assert.equal(element('search_input').value, expectedBms);
        assert.equal(run('searched_ordinal'), expectedWy);
    }

    // Whereas in w-Y mode with max_terms=2, base=10, 1,2 maximizes to 1,3 instead of 1,2,4:
    searchInMode('wY', '1,2');
    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '1,3');

    // With max_terms=3, base=10 in BMS mode, walk stays within 3 BMS columns across 4- and 5-term w-Y sequences:
    element('ordinal_walk_max_terms').value = '3';
    element('ordinal_walk_base').value = '10';
    searchInMode('BMS', '(0,0)(1,1)');
    for (const expectedBms of [
        '(0,0)(1,1)(0,0)',
        '(0,0)(1,1)(1,0)',
        '(0,0)(1,1)(1,1)',
        '(0,0)(1,1)(2,0)',
        '(0,0)(1,1)(2,1)',
        '(0,0)(1,1)(2,2)',
        '(0,0,0)(1,1,1)',
        '(0,0,0)(1,1,1)(0,0,0)',
    ]) {
        run('ordinal_plus_one()');
        assert.equal(element('search_input').value, expectedBms);
    }
    searchInMode('BMS', '(0,0,0)(1,1,1)(2,1,1)');
    for (const expectedBms of [
        '(0,0,0)(1,1,1)(2,2,0)',
        '(0,0,0)(1,1,1)(2,2,1)',
        '(0,0,0)(1,1,1)(2,2,2)',
        '(0,0,0,0)(1,1,1,1)',
    ]) {
        run('ordinal_plus_one()');
        assert.equal(element('search_input').value, expectedBms);
    }

    // Over-length BMS input carries within max BMS columns:
    searchInMode('BMS', '(0,0,0)(1,1,1)(2,2,0)(3,3,0)');
    run('ordinal_plus_one()');
    assert.equal(element('search_input').value, '(0,0,0)(1,1,1)(2,2,1)');

    // Restore settings for helper checks below
    element('ordinal_walk_max_terms').value = '10';
    element('ordinal_walk_base').value = '3';

    // Compare & Term Tracker helpers receive the related w-Y sequence
    searchInMode('BMS', '(0,0,0)(1,1,1)(2,2,0)');
    run(`ordinal_compare_use_analyzer('start')`);
    assert.equal(element('compare_start').value, '1,2,4,8,13');
    assert.equal(run('ordinal_term_copy_analyzer()'), true);
    assert.equal(element('compare_tracker_after').value, '1,2,4,8,13');

    // Opening a w-Y sequence from Compare switches Analyzer back to w-Y mode
    run(`ordinal_compare_open_in_analyzer('1,3')`);
    assert.equal(element('search_input_mode').value, 'wY');
    assert.equal(element('search_input').value, '1,3');
    assert.equal(run('searched_ordinal'), '1,3');

    // Switching to BMS leaves '1,3' rejected until valid BMS is entered
    setMode('BMS');
    assert.equal(run('searched_ordinal'), null);
    assert.match(element('search_result').textContent, /valid BMS sequence/);
});

test('ui.js saves and restores search_input_mode cleanly', () => {
    const els = new Map();
    const listeners = new Map();
    const storage = new Map();
    function el(id) {
        if (['mile_date', 'mile_month', 'mile_year'].includes(id)) return null;
        if (!els.has(id)) {
            els.set(id, {
                id, value: '', style: {}, hidden: false, checked: false,
                classList: { toggle() {} },
                addEventListener(type, fn) { listeners.set(`${id}:${type}`, fn); },
            });
        }
        return els.get(id);
    }
    const ctx = vm.createContext({
        console: { log() {}, warn() {}, error() {} }, Date, Math, Number,
        document: { getElementById: el, querySelector: () => ({ style: {} }), querySelectorAll: () => [], addEventListener() {}, body: { style: {} } },
        window: { addEventListener() {} },
        localStorage: { getItem: k => storage.get(k) || null, setItem: (k, v) => storage.set(k, String(v)) },
        setInterval() {},
        search_input_mode_update_ui() {},
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'ui.js'), 'utf8'), ctx);
    el('search_input_mode').value = 'BMS';
    vm.runInContext('saveAllSettings()', ctx);
    assert.equal(JSON.parse(storage.get('lngi_app_settings')).search_input_mode, 'BMS');
    el('search_input_mode').value = 'wY';
    vm.runInContext('loadAllSettings()', ctx);
    assert.equal(el('search_input_mode').value, 'BMS');
});
