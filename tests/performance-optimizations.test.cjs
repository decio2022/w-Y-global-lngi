const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { run, context, element } = require('./helpers/compare-app.cjs');

vm.runInContext(fs.readFileSync(path.join(__dirname, '../compare-term.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../compare-y.js'), 'utf8'), context);

test('visualizer and ui use on-demand scheduling without a 16ms background spinloop', () => {
    const visualizerSrc = fs.readFileSync(path.join(__dirname, '../visualizer.js'), 'utf8');
    const uiSrc = fs.readFileSync(path.join(__dirname, '../ui.js'), 'utf8');
    assert.ok(!visualizerSrc.includes('drawIntervalLoopFunc'));
    assert.ok(!/setInterval\s*\(\s*drawIntervalLoopFunc/.test(visualizerSrc));
    assert.match(visualizerSrc, /scheduleDraw/);
    assert.match(uiSrc, /renderer\.requestDraw\(true\)/);
});

test('lngi.js initializes panelRenderCache before renderAnalysisPanels and throttles saveMisc', () => {
    const lngiSrc = fs.readFileSync(path.join(__dirname, '../lngi.js'), 'utf8');
    const cacheDecl = lngiSrc.indexOf('const panelRenderCache');
    const renderFn = lngiSrc.indexOf('function renderAnalysisPanels');
    assert.ok(cacheDecl !== -1 && renderFn !== -1 && cacheDecl < renderFn);
    assert.match(lngiSrc, /panelRenderCache\.clear\(\)/);
    assert.match(lngiSrc, /saveMisc/);
    assert.match(lngiSrc, /pagehide/);
    assert.match(lngiSrc, /shoRevealed/);
    assert.match(lngiSrc, /!Number\.isFinite\(player_time\)/);
});

test('search_time uses prefix FS without breaking valid or invalid sequences', () => {
    const origLog = context.console.log;
    let logCount = 0;
    context.console.log = () => { logCount++; };
    try {
        element('search_input').value = '1,2,4,8,16,32,64';
        run('search_time()');
        assert.match(element('search_result').innerHTML, /Achievement day:/);
        assert.equal(logCount, 0);

        element('search_input').value = '1,2,5';
        run('search_time()');
        assert.ok(!/Achievement day:/.test(element('search_result').innerHTML));
    } finally {
        context.console.log = origLog;
    }
});

test('Sum-mode CNF drop and memo cap stay exact against brute-force Sum walks', () => {
    for (const [maxSum, maxTerms, base] of [[12, 10, 3], [16, 10, 3], [17, 6, 2]]) {
        const expected = run(`(() => {
            let cur = [1, 1], steps = 0n;
            const cap = [1, ${maxSum} - 1];
            while (ordinal_walk_arr_cmp(cur, cap) < 0) {
                cur = ordinal_walk_next(cur, ${maxTerms}, ${base}, cap, ${maxSum});
                steps++;
            }
            return steps;
        })()`);
        const counted = run(`ordinal_walk_count_steps('1,1', '1,' + (${maxSum} - 1), ${maxTerms}, ${base}, 0, ${maxSum}).steps`);
        assert.equal(counted, expected, `maxSum=${maxSum} maxTerms=${maxTerms} base=${base}`);
    }
});

test('Term Tracker Sum-mode pruning matches unpruned exhaustive Sum walk', () => {
    for (const [maxSum, term, maxTerms, base, increasing] of [
        [15, 8, 10, 3, false],
        [18, 9, 10, 3, false],
        [18, 10, 6, 2, false],
        [17, 6, 6, 3, true],
    ]) {
        const expected = run(`(() => {
            let cur = ${increasing} ? [1, 2] : [1, 1];
            const cap = [1, ${maxSum} - 1];
            while (ordinal_walk_arr_cmp(cur, cap) <= 0) {
                if ((!${increasing} || cur.every((v, i) => i === 0 || v > cur[i - 1])) && cur.includes(${term})) {
                    return cur.join(',');
                }
                if (ordinal_walk_arr_cmp(cur, cap) === 0) break;
                cur = ordinal_walk_next(cur, ${maxTerms}, ${base}, cap, ${maxSum});
            }
            return null;
        })()`);
        const actual = run(`ordinal_term_tracker_create_worker('${term}', ${maxTerms}, ${base}, '', ${increasing}, ${maxSum}).step(Infinity).result`);
        assert.equal(actual.status, expected ? 'ok' : 'not_found', `${maxSum}/${term}/${maxTerms}/${base}`);
        assert.equal(actual.sequence ?? null, expected);
    }
});

test('Y Compare interval counter count and advance (>256n) round-trip cleanly including skipped targets', () => {
    const stepWalk = run(`(() => {
        const out = ['1,2'];
        let cur = [1, 2];
        for (let i = 0; i < 320; i++) {
            cur = y_compare_next(cur, 4, 3);
            out.push(cur.join(','));
        }
        return out;
    })()`);
    for (const idx of [256, 257, 275, 300, 320]) {
        const adv = run(`y_compare_create_worker('advance', '1,2', '${idx}', 4, 3).step(Infinity).result`);
        assert.equal(adv.status, 'ok');
        assert.equal(adv.result, stepWalk[idx], `advance ${idx}`);
        const cnt = run(`y_compare_create_worker('count', '1,2', '${stepWalk[idx]}', 4, 3).step(Infinity).result`);
        assert.equal(cnt.status, 'ok');
        assert.equal(cnt.steps, BigInt(idx), `count ${idx}`);
    }
    for (const [m, b, target] of [[3, 3, '1,2,3,4'], [4, 2, '1,2,4'], [4, 3, '1,2,4,8'], [4, 3, '1,2,3,4,5']]) {
        const expected = run(`(() => {
            let cur = [1, 2], n = 0n;
            const t = [${target}];
            while (ordinal_walk_arr_cmp(cur, t) < 0) {
                cur = y_compare_next(cur, ${m}, ${b});
                n++;
            }
            return { result: cur.join(','), steps: n };
        })()`);
        const actual = run(`y_compare_create_worker('count', '1,2', '${target}', ${m}, ${b}).step(Infinity).result`);
        assert.equal(actual.skippedTarget, true, `${m}/${b}/${target}`);
        assert.equal(actual.result, expected.result);
        assert.equal(actual.steps, expected.steps);
    }
});
