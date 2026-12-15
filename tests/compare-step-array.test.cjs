// Run with: node --test tests/compare-step-array.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run, context, element } = require('./helpers/compare-app.cjs');

function resetCompareDefaults() {
    element('compare_limit_mode').value = 'normal';
    element('compare_max_sum').value = '3';
    run('ordinal_compare_limit_mode_update_ui()');
    element('compare_max_terms').value = '10';
    element('compare_base').value = '3';
    element('compare_start').value = '1,1';
    element('compare_target').value = '1,2';
    element('compare_steps').value = '3';
    run('ordinal_compare_set_mode("advance", false)');
}

async function runCompareAsync() {
    const syncRes = run('ordinal_compare_run()');
    if (syncRes !== null) return syncRes;
    while (!element('compare_cancel').hidden) {
        await new Promise(resolve => setTimeout(resolve, 10));
    }
    return null;
}

test('Step Forward and Count Steps build and auto-copy the newline-separated sequence array up to 100,000 steps', async () => {
    resetCompareDefaults();
    const copied = [];
    const origNav = context.navigator;
    const origBody = context.document.body;
    const origExec = context.document.execCommand;
    context.navigator = {
        clipboard: {
            writeText(text) {
                copied.push(text);
                return Promise.resolve();
            },
        },
    };

    try {
        // 1. Step Forward Normal-mode walk (Steps = 3 -> 4 elements including Start)
        element('compare_max_terms').value = '3';
        element('compare_base').value = '3';
        element('compare_start').value = '1,1';
        element('compare_steps').value = '3';
        const res3 = run('ordinal_compare_run()');
        assert.equal(res3.status, 'ok');
        assert.equal(res3.result, '1,2,1');
        const expected3 = ['(1,1)', '(1,1,1)', '(1,2)', '(1,2,1)'];
        assert.equal(copied[copied.length - 1], '="(1,1)"\n="(1,1,1)"\n="(1,2)"\n="(1,2,1)"');
        assert.deepEqual(Array.from(run('ordinal_compare_last_step_array')), expected3);
        assert.match(element('compare_result').innerHTML, /=&quot;\(1,1\)&quot;/);
        assert.match(element('compare_result').innerHTML, /Copied 4 sequences to clipboard/);
        assert.match(element('compare_result').innerHTML, /Copy array \(4\)/);

        // Steps = 0 -> single-element array of Start
        element('compare_steps').value = '0';
        const res0 = run('ordinal_compare_run()');
        assert.equal(res0.status, 'ok');
        assert.equal(copied[copied.length - 1], '="(1,1)"');

        // Steps = 1000 still works
        element('compare_max_terms').value = '10';
        element('compare_base').value = '3';
        element('compare_start').value = '1,1';
        element('compare_steps').value = '1000';
        const res1000 = run('ordinal_compare_run()');
        assert.equal(res1000.status, 'ok');
        assert.equal(res1000.result, '1,2,3,4,4,2,3,2,1,2');
        const arr1000 = copied[copied.length - 1].split('\n');
        assert.equal(arr1000.length, 1001);

        // Boundary Steps = 100,000 -> 100,001-element array built and copied
        element('compare_steps').value = '100000';
        await runCompareAsync();
        assert.match(element('compare_result').innerHTML, /1,2,4,7,8,10,12,8,5,3/);
        const arr100k = copied[copied.length - 1].split('\n');
        assert.equal(arr100k.length, 100001);
        assert.equal(arr100k[0], '="(1,1)"');
        assert.equal(arr100k[arr100k.length - 1], '="(1,2,4,7,8,10,12,8,5,3)"');
        assert.match(element('compare_result').innerHTML, /Copy array \(100001\)/);
        assert.match(element('compare_result').innerHTML, /more sequences; full 100,001 in clipboard/);

        // Steps = 100,001 -> does NOT build array or touch clipboard
        const countBefore = copied.length;
        element('compare_steps').value = '100001';
        await runCompareAsync();
        assert.equal(copied.length, countBefore);
        assert.equal(run('ordinal_compare_last_step_array'), null);
        assert.doesNotMatch(element('compare_result').innerHTML, /Copy array/);

        // Exceeds cap within Steps <= 100,000 -> array stops at cap
        element('compare_max_terms').value = '2';
        element('compare_base').value = '2';
        element('compare_start').value = '1,8';
        element('compare_steps').value = '50';
        const resCap = run('ordinal_compare_run()');
        assert.equal(resCap.status, 'exceeds_cap');
        assert.equal(copied[copied.length - 1], '="(1,8)"\n="(1,9)"\n="(1,10)"');

        // 2. Count Steps in Normal mode
        run('ordinal_compare_set_mode("count", false)');
        element('compare_max_terms').value = '3';
        element('compare_base').value = '3';
        element('compare_start').value = '1,1';
        element('compare_target').value = '1,2,1';
        const cnt3 = run('ordinal_compare_run()');
        assert.equal(cnt3.status, 'ok');
        assert.equal(cnt3.steps, 3n);
        assert.equal(copied[copied.length - 1], '="(1,1)"\n="(1,1,1)"\n="(1,2)"\n="(1,2,1)"');
        assert.match(element('compare_result').innerHTML, /Copied 4 sequences to clipboard/);
        assert.match(element('compare_result').innerHTML, /Copy array \(4\)/);

        // Count Steps: same sequence (0 steps)
        element('compare_start').value = '1,2';
        element('compare_target').value = '1,2';
        const cntSame = run('ordinal_compare_run()');
        assert.equal(cntSame.status, 'same');
        assert.equal(copied[copied.length - 1], '="(1,2)"');
        assert.match(element('compare_result').innerHTML, /Copy array \(1\)/);

        // Count Steps: skipped target lands on effectiveTarget
        element('compare_start').value = '1,1';
        element('compare_target').value = '1,1,1,1';
        const cntSkipped = run('ordinal_compare_run()');
        assert.equal(cntSkipped.status, 'ok');
        assert.equal(cntSkipped.skippedTarget, true);
        assert.equal(cntSkipped.effectiveTarget, '1,2');
        assert.equal(copied[copied.length - 1], '="(1,1)"\n="(1,1,1)"\n="(1,2)"');

        // Count Steps: start_greater does not copy
        const beforeGreater = copied.length;
        element('compare_start').value = '1,2,1';
        element('compare_target').value = '1,2';
        const cntGreater = run('ordinal_compare_run()');
        assert.equal(cntGreater.status, 'start_greater');
        assert.equal(copied.length, beforeGreater);
        assert.equal(run('ordinal_compare_last_step_array'), null);

        // Count Steps at exact 100,000 boundary and 100,001 boundary
        element('compare_max_terms').value = '10';
        element('compare_base').value = '3';
        element('compare_start').value = '1,1';
        element('compare_target').value = '1,2,4,7,8,10,12,8,5,3';
        await runCompareAsync();
        assert.match(element('compare_result').innerHTML, /100,000 steps/);
        const cntArr100k = copied[copied.length - 1].split('\n');
        assert.equal(cntArr100k.length, 100001);
        assert.equal(cntArr100k[cntArr100k.length - 1], '="(1,2,4,7,8,10,12,8,5,3)"');

        const beforeOverCnt = copied.length;
        element('compare_target').value = '1,2,4,7,8,10,12,8,5,4';
        await runCompareAsync();
        assert.match(element('compare_result').innerHTML, /100,001 steps/);
        assert.equal(copied.length, beforeOverCnt);
        assert.equal(run('ordinal_compare_last_step_array'), null);

        // 3. Sum mode in both Step Forward and Count Steps
        element('compare_limit_mode').value = 'sum';
        element('compare_max_sum').value = '5';
        element('compare_max_terms').value = '4';
        element('compare_base').value = '2';
        run('ordinal_compare_limit_mode_changed()');
        element('compare_start').value = '1,1';
        element('compare_target').value = '1,2,2';
        const resCntSum = run('ordinal_compare_run()');
        assert.equal(resCntSum.status, 'ok');
        assert.equal(resCntSum.steps, 4n);
        assert.equal(copied[copied.length - 1], '="(1,1)"\n="(1,2)"\n="(1,2,1)"\n="(1,2,1,1)"\n="(1,2,2)"');

        run('ordinal_compare_set_mode("advance", false)');
        element('compare_steps').value = '4';
        const resAdvSum = run('ordinal_compare_run()');
        assert.equal(resAdvSum.status, 'ok');
        assert.equal(resAdvSum.result, '1,2,2');
        assert.equal(copied[copied.length - 1], '="(1,1)"\n="(1,2)"\n="(1,2,1)"\n="(1,2,1,1)"\n="(1,2,2)"');

        // 4. execCommand fallback + manual Copy array button
        context.navigator = undefined;
        let execCopied = '';
        context.document.body = {
            appendChild(node) { this._node = node; },
            removeChild() { this._node = null; },
        };
        context.document.execCommand = cmd => {
            if (cmd !== 'copy') return false;
            execCopied = context.document.body._node ? context.document.body._node.value : '';
            return true;
        };
        element('compare_steps').value = '2';
        run('ordinal_compare_run()');
        assert.equal(execCopied, '="(1,1)"\n="(1,2)"\n="(1,2,1)"');
        execCopied = '';
        assert.equal(run('ordinal_compare_copy_last_array()'), true);
        assert.equal(execCopied, '="(1,1)"\n="(1,2)"\n="(1,2,1)"');
    } finally {
        context.navigator = origNav;
        context.document.body = origBody;
        context.document.execCommand = origExec;
    }
});

test('array entry formulas have no whitespace between equals and opening quote', () => {
    const formatted = run('ordinal_compare_format_step_array(["(1,2,4)", "(1,2,5)"])');
    assert.equal(formatted, '="(1,2,4)"\n="(1,2,5)"');
    assert.doesNotMatch(formatted, /=\s+"/);
});
