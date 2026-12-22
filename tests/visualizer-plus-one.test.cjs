// Run with: node --test tests/visualizer-plus-one.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { run, context, element } = require('./helpers/compare-app.cjs');

function resetState() {
    element('search_input_mode').value = 'wY';
    run('search_input_mode_update_ui()');
    element('ordinal_limit_mode').value = 'normal';
    element('ordinal_max_sum').value = '3';
    run('ordinal_limit_mode_update_ui()');
    element('ordinal_walk_max_terms').value = '10';
    element('ordinal_walk_base').value = '3';
    element('_UPDATEMODE').checked = false;
    element('search_input').value = '';
    element('input').value = '1,1';
    element('ordinal_copy_status').textContent = '';
    run('searched_ordinal = null; searched_value = null; last_search_input = null; ordinal_walk_restart = false; clicks = 0; ordinal_reset_highest_sum(); ordinal_reset_sum_leaderboard();');
}

function attachMockRenderer() {
    let drawCalls = 0;
    let lastForce = null;
    context.renderer = {
        requestDraw(force) {
            drawCalls++;
            lastForce = force;
        }
    };
    return () => ({ drawCalls, lastForce });
}

test('main.html and style.css expose #visualizer_plus_one inside #mountain with Analyzer button styling', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'main.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');

    const mountainStart = html.indexOf('<div id="mountain"');
    const mountainEnd = html.indexOf('<div id="settings_modal"');
    assert.ok(mountainStart !== -1 && mountainEnd > mountainStart);
    const mountainHtml = html.slice(mountainStart, mountainEnd);

    assert.match(mountainHtml, /<input id="input"[^>]*>\s*<button type="button" id="visualizer_plus_one" onclick="visualizer_plus_one\(\)"/);
    assert.match(css, /#ordinal_plus_one,\s*#visualizer_plus_one\s*\{/);
    assert.match(css, /#ordinal_plus_one:hover,\s*#visualizer_plus_one:hover\s*\{/);
    assert.match(css, /#ordinal_plus_one:active,\s*#visualizer_plus_one:active\s*\{/);
});

test('ordinal_limit_mode_update_ui keeps #visualizer_plus_one tooltip synced with #ordinal_plus_one', () => {
    resetState();
    assert.equal(element('visualizer_plus_one').title, element('ordinal_plus_one').title);
    assert.match(element('visualizer_plus_one').title, /1,100/);

    element('ordinal_limit_mode').value = 'sum';
    element('ordinal_max_sum').value = '7';
    run('ordinal_limit_mode_update_ui()');
    assert.equal(element('visualizer_plus_one').title, element('ordinal_plus_one').title);
    assert.match(element('visualizer_plus_one').title, /1,6/);
    assert.match(element('visualizer_plus_one').title, /max sum/);
});

test('visualizer_plus_one advances Analyzer and syncs #input when _UPDATEMODE is checked', () => {
    resetState();
    const getDrawState = attachMockRenderer();
    element('_UPDATEMODE').checked = true;
    element('input').value = '1,3,4,3';
    element('ordinal_walk_max_terms').value = '4';
    element('ordinal_walk_base').value = '2';

    const expected = ['1,1', '1,2', '1,2,1', '1,2,1,1', '1,2,1,2', '1,2,2'];
    for (let i = 0; i < expected.length; i++) {
        run('visualizer_plus_one()');
        assert.equal(element('search_input').value, expected[i]);
        assert.equal(element('input').value, expected[i]);
        assert.equal(context.searched_ordinal, expected[i]);
        assert.equal(context.clicks, i + 1);
    }

    assert.equal(element('ordinal_copy_status').textContent, 'Copied: (1,2,2)');
    assert.equal(getDrawState().drawCalls, expected.length);
    assert.equal(getDrawState().lastForce, true);
});

test('visualizer_plus_one steps #input independently when _UPDATEMODE is unchecked (Normal mode, max terms, base)', () => {
    resetState();
    const getDrawState = attachMockRenderer();
    element('_UPDATEMODE').checked = false;
    element('search_input').value = '1,4';
    run('search_time(); clicks = 7;');

    element('ordinal_walk_max_terms').value = '4';
    element('ordinal_walk_base').value = '2';
    element('input').value = '1,1';

    const expected = ['1,2', '1,2,1', '1,2,1,1', '1,2,1,2', '1,2,2'];
    for (const seq of expected) {
        run('visualizer_plus_one()');
        assert.equal(element('input').value, seq);
    }

    // Analyzer input and click counter remain untouched when unsynced
    assert.equal(element('search_input').value, '1,4');
    assert.equal(context.clicks, 7);
    assert.equal(element('ordinal_copy_status').textContent, 'Copied: (1,2,2)');
    assert.equal(getDrawState().drawCalls, expected.length);
    assert.equal(getDrawState().lastForce, true);

    // Wraps from 1,100 back to 1,1
    element('input').value = '1,100';
    run('visualizer_plus_one()');
    assert.equal(element('input').value, '1,1');

    // Invalid or non-standard #input resets to 1,1
    element('input').value = '1,3,20';
    run('visualizer_plus_one()');
    assert.equal(element('input').value, '1,1');
});

test('visualizer_plus_one follows Sum mode (1,x-1 ceiling, max terms, base) when unsynced and synced', () => {
    resetState();
    attachMockRenderer();
    element('ordinal_limit_mode').value = 'sum';
    element('ordinal_max_sum').value = '5';
    element('ordinal_walk_max_terms').value = '5';
    element('ordinal_walk_base').value = '3';
    run('ordinal_limit_mode_changed()');

    // Unsynced walk from 1,1 -> 1,1,1 -> 1,2 -> ... -> 1,4 -> 1,1
    element('_UPDATEMODE').checked = false;
    element('input').value = '1,1';
    const unsyncedWalk = [];
    for (let i = 0; i < 12; i++) {
        run('visualizer_plus_one()');
        unsyncedWalk.push(element('input').value);
        if (element('input').value === '1,4') break;
    }
    assert.equal(unsyncedWalk[unsyncedWalk.length - 1], '1,4');

    // Compare against Analyzer's own +1 walk with identical settings
    element('_UPDATEMODE').checked = true;
    element('search_input').value = '1,1';
    run('ordinal_walk_restart = false; search_time(); clicks = 0;');
    const syncedWalk = [];
    for (let i = 0; i < 12; i++) {
        run('visualizer_plus_one()');
        syncedWalk.push(element('input').value);
        if (element('input').value === '1,4') break;
    }
    assert.deepEqual(unsyncedWalk, syncedWalk);

    // Next click wraps from 1,4 -> 1,1 and updates Sum leaderboard when synced
    run('visualizer_plus_one()');
    assert.equal(element('input').value, '1,1');
    assert.equal(element('search_input').value, '1,1');

    // Unsynced sequence exceeding max sum resets to 1,1
    element('_UPDATEMODE').checked = false;
    element('input').value = '1,5';
    run('visualizer_plus_one()');
    assert.equal(element('input').value, '1,1');
});

test('visualizer_plus_one handles BMS input mode both synced and unsynced', () => {
    resetState();
    attachMockRenderer();
    element('search_input_mode').value = 'BMS';
    run('search_input_mode_changed()');
    element('ordinal_walk_max_terms').value = '3';
    element('ordinal_walk_base').value = '2';

    // Synced BMS mode: search_input is BMS, #input is w-Y
    element('_UPDATEMODE').checked = true;
    run('visualizer_plus_one()');
    assert.equal(element('input').value, '1,1');
    assert.equal(element('search_input').value, '(0)(0)');
    run('visualizer_plus_one()');
    assert.equal(element('input').value, '1,2');
    assert.equal(element('search_input').value, '(0)(1)');

    // Unsynced BMS mode: #input holds w-Y, steps via BMS rules and wraps at >= 1,3
    element('_UPDATEMODE').checked = false;
    element('input').value = '1,2';
    run('visualizer_plus_one()');
    assert.equal(element('input').value, '1,2,1');
    element('input').value = '1,3';
    run('visualizer_plus_one()');
    assert.equal(element('input').value, '1,1');
});
