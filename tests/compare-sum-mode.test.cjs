// Run with: node --test tests/compare-sum-mode.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { run, context, element } = require('./helpers/compare-app.cjs');

vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'compare-term.js'), 'utf8'), context);

function resetCompareDefaults() {
    element('compare_limit_mode').value = 'normal';
    element('compare_max_sum').value = '3';
    run('ordinal_compare_limit_mode_update_ui()');
    element('compare_max_terms').value = '10';
    element('compare_base').value = '3';
    element('compare_start').value = '1,1';
    element('compare_target').value = '1,2';
    element('compare_steps').value = '1';
    element('compare_term').value = '2';
    element('compare_tracker_after').value = '';
    element('compare_tracker_increasing').checked = false;
    run('ordinal_compare_set_mode("count", false)');
}

function bruteWalk(maxTerms, base, maxSum) {
    const cap = [1, maxSum - 1];
    const seqs = ['1,1'];
    let cur = [1, 1];
    while (cur.join(',') !== cap.join(',')) {
        cur = context.ordinal_walk_next(cur, maxTerms, base, cap, maxSum);
        seqs.push(cur.join(','));
    }
    return seqs;
}

test('Compare tab ships limit mode selector and max sum input while preserving 1,100 default', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'main.html'), 'utf8');
    assert.match(html, /id="compare_walk_limit" class="compare-help">Walk limit: <strong>1,100<\/strong>/);
    assert.match(html, /<select id="compare_limit_mode" onchange="ordinal_compare_limit_mode_changed\(\)">/);
    assert.match(html, /<option value="normal">Normal \(1,100\)<\/option>/);
    assert.match(html, /<option value="sum">Sum \(1,x-1\)<\/option>/);
    assert.match(html, /<input id="compare_max_sum" type="number" min="2" step="1" value="3"/);
});

test('ui.js saves and restores compare_limit_mode and compare_max_sum cleanly', () => {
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
    let compareUiUpdated = 0;
    const ctx = vm.createContext({
        console: { log() {}, warn() {}, error() {} }, Date, Math, Number,
        document: { getElementById: el, querySelector: () => ({ style: {} }), querySelectorAll: () => [], addEventListener() {}, body: { style: {} } },
        window: { addEventListener() {} },
        localStorage: { getItem: k => storage.get(k) || null, setItem: (k, v) => storage.set(k, String(v)) },
        setInterval() {},
        search_input_mode_update_ui() {},
        ordinal_limit_mode_update_ui() {},
        ordinal_compare_limit_mode_update_ui() { compareUiUpdated++; },
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'ui.js'), 'utf8'), ctx);
    el('compare_limit_mode').value = 'sum';
    el('compare_max_sum').value = '8';
    vm.runInContext('saveAllSettings()', ctx);
    const saved = JSON.parse(storage.get('lngi_app_settings'));
    assert.equal(saved.compare_limit_mode, 'sum');
    assert.equal(saved.compare_max_sum, 8);

    el('compare_limit_mode').value = 'normal';
    el('compare_max_sum').value = '3';
    vm.runInContext('loadAllSettings()', ctx);
    assert.equal(el('compare_limit_mode').value, 'sum');
    assert.equal(String(el('compare_max_sum').value), '8');
    assert.ok(compareUiUpdated >= 1);
});

test('Compare Sum mode UI previews, validation, walk share, and Analyzer syncing work together', async () => {
    resetCompareDefaults();

    element('compare_limit_mode').value = 'sum';
    element('compare_max_sum').value = '5';
    run('ordinal_compare_limit_mode_changed()');

    assert.equal(element('compare_max_sum_wrap').hidden, false);
    assert.match(element('compare_walk_limit').innerHTML, /1,4.*max sum 5/);

    // Live previews show sum and reject sequences exceeding maxSum
    element('compare_start').value = '1,1';
    element('compare_target').value = '1,2,3';
    run('ordinal_compare_update_previews()');
    assert.match(element('compare_start_preview').innerHTML, /Sum: 1 \+ 1 = 2.*to 1,4/);
    assert.match(element('compare_target_preview').innerHTML, /Sum 6 exceeds max sum 5 \(limit 1,4\)/);

    const errRes = run('ordinal_compare_run()');
    assert.equal(errRes.status, 'invalid_target');
    assert.equal(errRes.reason, 'above_sum');
    assert.match(element('compare_result').innerHTML, /Target sequence sum exceeds max sum 5 \(limit 1,4\)\./);

    // Valid target <= maxSum = 5 renders steps, Max sum metadata, and full walk share to 1,4
    element('compare_target').value = '1,3';
    const okRes = run('ordinal_compare_run()');
    assert.equal(okRes.status, 'ok');
    assert.equal(okRes.maxSum, 5);
    assert.match(element('compare_result').innerHTML, /Max sum: 5 \(limit 1,4\)/);
    assert.match(element('compare_share_slot').textContent, /1,1 → 1,4/);

    // Sum mode with x > 11 raises walk limit above 1,10 (e.g., x=15 -> 1,14)
    element('compare_max_sum').value = '15';
    element('compare_max_terms').value = '4';
    element('compare_base').value = '2';
    run('ordinal_compare_limit_mode_changed()');
    element('compare_start').value = '1,1';
    element('compare_target').value = '1,14';
    let bigRes = run('ordinal_compare_run()');
    if (bigRes === null) {
        await new Promise(resolve => {
            const poll = () => {
                if (element('compare_cancel').hidden) resolve();
                else setTimeout(poll, 10);
            };
            setTimeout(poll, 10);
        });
    } else {
        assert.equal(bigRes.status, 'ok');
    }
    assert.equal(run('ordinal_walk_lngi_percent("1,14", [1, 14])'), 100);
    assert.match(element('compare_result').innerHTML, /274 steps/);
    assert.match(element('compare_result').innerHTML, /Ordinal progress \(1,1 → 1,14\): 0% → 100%/);
    assert.match(element('compare_share_slot').textContent, /100% of 274 total steps \(1,1 → 1,14\)/);

    // Sync from Analyzer copies limit mode and max sum
    element('ordinal_limit_mode').value = 'sum';
    element('ordinal_max_sum').value = '6';
    element('ordinal_walk_max_terms').value = '4';
    element('ordinal_walk_base').value = '2';
    run('ordinal_limit_mode_update_ui()');
    run('ordinal_compare_sync_analyzer()');
    assert.equal(element('compare_limit_mode').value, 'sum');
    assert.equal(element('compare_max_sum').value, '6');
    assert.equal(element('compare_max_terms').value, '4');
    assert.equal(element('compare_base').value, '2');

    // Term Tracker "Open in Tracker after" preserves Analyzer Sum mode
    element('search_input_mode').value = 'wY';
    element('search_input').value = '1,3';
    run('ordinal_walk_restart = false; search_time()');
    run('ordinal_term_open_after_analyzer()');
    assert.equal(element('compare_tracker_after').value, '1,3');
    element('compare_term').value = '4';
    run('ordinal_compare_run()');
    assert.match(element('compare_result').innerHTML, /1,4/);
});

test('Compare Count Steps, Step Forward, and Term Tracker agree with brute-force Sum walks', () => {
    for (const maxSum of [2, 3, 4, 5, 6, 7]) {
        for (const maxTerms of [2, 3, 4, 6, 10]) {
            for (const base of [2, 3, 4]) {
                const walk = bruteWalk(maxTerms, base, maxSum);
                const capStr = `1,${maxSum - 1}`;

                const full = context.ordinal_walk_count_steps('1,1', capStr, maxTerms, base, 0, maxSum);
                assert.equal(full.status, maxSum === 2 ? 'same' : 'ok');
                assert.equal(full.steps, BigInt(walk.length - 1));

                const idxs = [0, 1, Math.floor(walk.length / 2), walk.length - 1]
                    .filter((v, i, a) => v >= 0 && v < walk.length && a.indexOf(v) === i);
                for (const i of idxs) {
                    for (const j of idxs) {
                        if (j < i) continue;
                        const cnt = context.ordinal_walk_count_steps(walk[i], walk[j], maxTerms, base, 0, maxSum);
                        assert.equal(cnt.status, i === j ? 'same' : 'ok');
                        if (i !== j) assert.equal(cnt.steps, BigInt(j - i));

                        const adv = context.ordinal_walk_advance_steps(walk[i], String(j - i), maxTerms, base, 0, maxSum);
                        assert.equal(adv.status, 'ok');
                        assert.equal(adv.result, walk[j]);
                    }
                }

                const over = context.ordinal_walk_advance_steps(walk[0], String(walk.length), maxTerms, base, 0, maxSum);
                assert.equal(over.status, 'exceeds_cap');
                assert.equal(over.stepsToCap, BigInt(walk.length - 1));

                const terms = new Set();
                for (const s of walk) for (const t of s.split(',').map(Number)) terms.add(t);
                terms.add(maxSum + 1);
                for (const term of terms) {
                    for (const inc of [false, true]) {
                        const expected = walk.find(s => {
                            const arr = s.split(',').map(Number);
                            if (!arr.includes(term)) return false;
                            if (!inc) return true;
                            for (let k = 1; k < arr.length; k++) if (arr[k] <= arr[k - 1]) return false;
                            return true;
                        }) || null;
                        const tick = context.ordinal_term_tracker_create_worker(
                            String(term), maxTerms, base, '', inc, maxSum
                        ).step(Infinity);
                        assert.equal(tick.done, true);
                        if (expected === null) {
                            assert.equal(tick.result.status, 'not_found');
                        } else {
                            assert.equal(tick.result.status, 'ok');
                            assert.equal(tick.result.sequence, expected);
                        }
                    }
                }
            }
        }
    }
});

test('Sum mode handles chunked steps, cache isolation, skipped targets, and Step Forward / Tracker UI', () => {
    resetCompareDefaults();
    element('compare_limit_mode').value = 'sum';
    element('compare_max_sum').value = '11';
    element('compare_max_terms').value = '10';
    element('compare_base').value = '3';
    run('ordinal_compare_limit_mode_changed()');

    // Match verified x=11 walk length (241 sequences => 240 steps)
    const count11 = context.ordinal_walk_count_steps('1,1', '1,10', 10, 3, 0, 11);
    assert.equal(count11.steps, 240n);

    // Chunked stepping agrees with single-shot execution
    const w = context.ordinal_walk_create_counter('1,1', '1,10', 10, 3, null, 11);
    let tick;
    do { tick = w.step(3); } while (!tick.done);
    assert.equal(tick.result.steps, 240n);

    const aw = context.ordinal_walk_create_advancer('1,1', '120', 10, 3, null, null, 11);
    let atick;
    do { atick = aw.step(3); } while (!atick.done);
    assert.equal(atick.result.status, 'ok');
    const rem = context.ordinal_walk_count_steps(atick.result.result, '1,10', 10, 3, 0, 11);
    assert.equal(120n + rem.steps, 240n);

    // Shared memo isolation between Normal mode and different maxSum values
    const sharedMemo = new Map();
    const cNorm = context.ordinal_walk_create_counter('1,1', '1,2,3', 10, 3, sharedMemo, null).step(Infinity).result;
    const cSum7 = context.ordinal_walk_create_counter('1,1', '1,2,3', 10, 3, sharedMemo, 7).step(Infinity).result;
    const cSum8 = context.ordinal_walk_create_counter('1,1', '1,2,3', 10, 3, sharedMemo, 8).step(Infinity).result;
    assert.ok(cSum7.steps < cSum8.steps && cSum8.steps < cNorm.steps);

    // Skipped targets (both base-skipped and maxTerms-skipped) in Sum mode
    const skipBase = context.ordinal_walk_count_steps('1,1', '1,1,1', 4, 2, 0, 6);
    assert.equal(skipBase.status, 'ok');
    assert.equal(skipBase.skippedTarget, true);
    assert.equal(skipBase.effectiveTarget, '1,2');
    assert.equal(skipBase.steps, 1n);

    const skipLen = context.ordinal_walk_count_steps('1,1', '1,2,1,1', 3, 2, 0, 6);
    assert.equal(skipLen.status, 'ok');
    assert.equal(skipLen.skippedTarget, true);
    assert.equal(skipLen.effectiveTarget, '1,2,2');
    assert.equal(skipLen.steps, 3n);

    // Step Forward UI in Sum mode (both ok and exceeds_cap)
    element('compare_max_sum').value = '6';
    element('compare_max_terms').value = '4';
    element('compare_base').value = '2';
    run('ordinal_compare_limit_mode_changed()');
    run('ordinal_compare_set_mode("advance", false)');
    element('compare_start').value = '1,1';
    element('compare_steps').value = '5';
    const advOk = run('ordinal_compare_run()');
    assert.equal(advOk.status, 'ok');
    assert.equal(advOk.result, '1,2,2');
    assert.match(element('compare_result').innerHTML, /1,2,2.*Max sum: 6 \(limit 1,5\)/);

    element('compare_steps').value = '100';
    const advOver = run('ordinal_compare_run()');
    assert.equal(advOver.status, 'exceeds_cap');
    assert.match(element('compare_result').innerHTML, /1,5 \(walk limit reached\)/);

    // Term Tracker UI with after sequence in Sum mode
    run('ordinal_compare_set_mode("tracker", false)');
    element('compare_term').value = '3';
    element('compare_tracker_after').value = '1,3';
    run('ordinal_compare_run()');
    assert.match(element('compare_result').innerHTML, /1,3,1/);
});

test('Sum mode with maxSum = 25 completes Count Steps, Step Forward, and Term Tracker quickly without blowing up FS', () => {
    const full = context.ordinal_walk_count_steps('1,1', '1,24', 10, 3, 0, 25);
    assert.equal(full.status, 'ok');
    assert.equal(full.steps, 179818n);

    const advCap = context.ordinal_walk_advance_steps('1,1', '179818', 10, 3, 0, 25);
    assert.equal(advCap.status, 'ok');
    assert.equal(advCap.result, '1,24');

    const advOver = context.ordinal_walk_advance_steps('1,1', '179819', 10, 3, 0, 25);
    assert.equal(advOver.status, 'exceeds_cap');
    assert.equal(advOver.stepsToCap, 179818n);

    // High base (20) across 1,7 -> 1,9 stops FS expansion once child exceeds remaining sum
    const highBase = context.ordinal_walk_count_steps('1,7', '1,9', 10, 20, 0, 25);
    assert.equal(highBase.status, 'ok');
    assert.equal(highBase.steps, 30550n);

    // Term Tracker sum-reachability pruning finds 1,24 and rejects 25 quickly
    const trk24 = context.ordinal_term_tracker_create_worker('24', 10, 3, '', false, 25).step(Infinity).result;
    assert.equal(trk24.status, 'ok');
    assert.equal(trk24.sequence, '1,24');

    const trk25 = context.ordinal_term_tracker_create_worker('25', 10, 3, '', false, 25).step(Infinity).result;
    assert.equal(trk25.status, 'not_found');
});

