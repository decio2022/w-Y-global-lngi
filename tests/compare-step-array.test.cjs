// Run with: node --test tests/compare-step-array.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run, context, element } = require('./helpers/compare-app.cjs');

function resetStepForwardDefaults() {
    element('compare_limit_mode').value = 'normal';
    element('compare_max_sum').value = '3';
    run('ordinal_compare_limit_mode_update_ui()');
    element('compare_max_terms').value = '10';
    element('compare_base').value = '3';
    element('compare_start').value = '1,1';
    element('compare_steps').value = '3';
    run('ordinal_compare_set_mode("advance", false)');
}

test('Step Forward builds and auto-copies the sequence array when Steps <= 1000, and skips above 1000', () => {
    resetStepForwardDefaults();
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
        // Basic Normal-mode walk (Steps = 3 -> 4 elements including Start)
        element('compare_max_terms').value = '3';
        element('compare_base').value = '3';
        element('compare_start').value = '1,1';
        element('compare_steps').value = '3';
        const res3 = run('ordinal_compare_run()');
        assert.equal(res3.status, 'ok');
        assert.equal(res3.result, '1,2,1');
        const expected3 = ['(1,1)', '(1,1,1)', '(1,2)', '(1,2,1)'];
        assert.deepEqual(JSON.parse(copied[copied.length - 1]), expected3);
        assert.deepEqual(Array.from(run('ordinal_compare_last_step_array')), expected3);
        assert.match(element('compare_result').innerHTML, /Copied array \(4 sequences\) to clipboard/);
        assert.match(element('compare_result').innerHTML, /Copy array \(4\)/);

        // Steps = 0 -> single-element array of Start
        element('compare_steps').value = '0';
        const res0 = run('ordinal_compare_run()');
        assert.equal(res0.status, 'ok');
        assert.deepEqual(JSON.parse(copied[copied.length - 1]), ['(1,1)']);

        // Boundary Steps = 1000 -> 1001-element array built and copied
        element('compare_max_terms').value = '10';
        element('compare_base').value = '3';
        element('compare_start').value = '1,1';
        element('compare_steps').value = '1000';
        const res1000 = run('ordinal_compare_run()');
        assert.equal(res1000.status, 'ok');
        assert.equal(res1000.result, '1,2,3,4,4,2,3,2,1,2');
        const arr1000 = JSON.parse(copied[copied.length - 1]);
        assert.equal(arr1000.length, 1001);
        assert.equal(arr1000[0], '(1,1)');
        assert.equal(arr1000[arr1000.length - 1], '(1,2,3,4,4,2,3,2,1,2)');

        // Steps = 1001 -> does NOT build array or touch clipboard
        const countBefore = copied.length;
        element('compare_steps').value = '1001';
        const res1001 = run('ordinal_compare_run()');
        assert.equal(res1001.status, 'ok');
        assert.equal(copied.length, countBefore);
        assert.equal(run('ordinal_compare_last_step_array'), null);
        assert.doesNotMatch(element('compare_result').innerHTML, /Copy array/);

        // Exceeds cap within Steps <= 1000 -> array stops at cap
        element('compare_max_terms').value = '2';
        element('compare_base').value = '2';
        element('compare_start').value = '1,8';
        element('compare_steps').value = '50';
        const resCap = run('ordinal_compare_run()');
        assert.equal(resCap.status, 'exceeds_cap');
        assert.deepEqual(JSON.parse(copied[copied.length - 1]), ['(1,8)', '(1,9)', '(1,10)']);

        // Sum mode within Steps <= 1000
        element('compare_limit_mode').value = 'sum';
        element('compare_max_sum').value = '5';
        element('compare_max_terms').value = '4';
        element('compare_base').value = '2';
        run('ordinal_compare_limit_mode_changed()');
        element('compare_start').value = '1,1';
        element('compare_steps').value = '4';
        const resSum = run('ordinal_compare_run()');
        assert.equal(resSum.status, 'ok');
        assert.equal(resSum.result, '1,2,2');
        assert.deepEqual(JSON.parse(copied[copied.length - 1]), ['(1,1)', '(1,2)', '(1,2,1)', '(1,2,1,1)', '(1,2,2)']);

        // execCommand fallback + manual Copy array button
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
        assert.deepEqual(JSON.parse(execCopied), ['(1,1)', '(1,2)', '(1,2,1)']);
        execCopied = '';
        assert.equal(run('ordinal_compare_copy_last_array()'), true);
        assert.deepEqual(JSON.parse(execCopied), ['(1,1)', '(1,2)', '(1,2,1)']);
    } finally {
        context.navigator = origNav;
        context.document.body = origBody;
        context.document.execCommand = origExec;
    }
});
