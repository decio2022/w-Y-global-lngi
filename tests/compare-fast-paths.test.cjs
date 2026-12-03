const { test } = require('node:test');
const assert = require('node:assert/strict');
const { run, context } = require('./helpers/compare-app.cjs');

// Independent oracles: call the original raw Y engine, never the fast array
// expander or the new prefix-only validator.
run(`
function referenceCanonicalFs(seq, n) {
    const skipped = ordinal_walk_is_skipped_tower(seq);
    const raw = Y_Sequence.fs(seq, skipped ? n - 1 : n);
    return skipped ? raw : raw.slice(0, raw.lastIndexOf(','));
}
function referenceStandard(l) {
    if (l.length < 2 || l[0] !== 1 || l.some(n => !Number.isInteger(n) || n <= 0)) return false;
    if (l.length === 2) return true;
    let seq = '1,' + (l[1] + 1), check = 2, safe = 1;
    while (true) {
        const old = seq;
        const expanded = String(Y_Sequence.fs(seq, safe + 1)).split(',').slice(0, check + safe).map(Number);
        if (expanded.length < check + safe) return false;
        const d = expanded[check + safe - 1] - l[check + safe - 1];
        if (!isFinite(d) || d < 0) return false;
        if (d !== 0) {
            expanded[check + safe - 1] = l[check + safe - 1] + 1;
            seq = expanded.join(','); check += safe; safe = 1;
        } else { seq = old; safe++; }
        if (check + safe - 1 >= l.length) return true;
    }
}
`);

// Collect diverse real terminal branches, including high-order intervals.
const samples = run(`(() => {
    const saved = ordinal_walk_tail_upper, seen = new Map();
    try {
        ordinal_walk_tail_upper = (arr, base) => {
            seen.set(arr.join(','), arr.slice());
            return saved(arr, base);
        };
        ordinal_walk_count_steps('1,1', '1,3', 9, 3);
    } finally { ordinal_walk_tail_upper = saved; }
    return Array.from(seen.values()).filter((_, i) => i % 37 === 0).slice(0, 150);
})()`);
for (const seq of ['1,2', '1,2,2', '1,2,3', '1,2,4', '1,2,4,4', '1,2,4,8,8', '1,2,4,5,7,7', '1,3']) {
    samples.push(seq.split(',').map(Number));
}

test('raw prefix expansion and canonical batches match the original Y engine', () => {
    for (const arr of samples) {
        context.input = arr;
        for (const n of [1, 2, 4]) {
            for (const length of [2, arr.length, arr.length + 2]) {
                const result = run(`(() => {
                    const seq = input.join(',');
                    return [ordinal_walk_raw_fs_prefix(seq, ${n}, ${length}),
                        Y_Sequence.fs(seq, ${n}).split(',').slice(0, ${length}).map(Number)];
                })()`);
                assert.deepEqual(result[0], result[1], `raw ${arr}[${n}], length ${length}`);
            }
            assert.equal(run(`ordinal_walk_fs(input.join(','), ${n})`),
                run(`referenceCanonicalFs(input.join(','), ${n})`), `canonical ${arr}[${n}]`);
        }
    }
    // Outside the fast one-dimensional domain, raw prefixes still fall back.
    assert.equal(run(`ordinal_walk_get_mountain([1,3])`), null);
    assert.deepEqual(run(`ordinal_walk_raw_fs_prefix('1,4', 2, 5)`),
        run(`Y_Sequence.fs('1,4', 2).split(',').slice(0,5).map(Number)`));
});

test('terminal bounds match untruncated canonical fundamental sequences', () => {
    let checked = 0;
    for (const arr of samples) {
        context.input = arr;
        for (const base of [2, 3, 7]) {
            const pair = run(`(() => {
                const length = input.length + 1;
                let end, k;
                for (k = 1; k <= ${base}; k++) {
                    end = referenceCanonicalFs(input.join(','), k).split(',').map(Number);
                    if (end.length >= length) break;
                }
                const expected = end[length - 1] - ((k === ${base} && end.length === length) ? 1 : 0);
                return [ordinal_walk_tail_upper(input, ${base}), expected];
            })()`);
            if (pair[0] === null) continue;
            assert.equal(pair[0], pair[1], `tail ${arr}, base ${base}`);
            checked++;
        }
    }
    assert.ok(checked > 300);
});

test('prefix-only standardness agrees with full raw expansion, including invalid words', () => {
    for (let sample = 0; sample < 300; sample++) {
        const arr = sample < samples.length ? samples[sample]
            : [1, 2, 1 + sample % 6, 1 + Math.floor(sample / 6) % 7, 1 + sample % 9];
        context.input = arr;
        assert.equal(run('ordinal_walk_standard(input)'), run('referenceStandard(input)'), String(arr));
    }
});

test('mountain cache is immutable across settings, interleaved jobs and caller mutations', () => {
    assert.equal(run(`(() => {
        const input = [1,2,4,7,10];
        const original = JSON.stringify(ordinal_walk_get_mountain(input));
        input[4] = 9;
        for (const arr of [[1,2,4,7,9], [1,2,4,4], [1,2], [1,2,4,7,10]]) {
            ordinal_walk_fs_batch_arr(arr, 4, 12);
            ordinal_walk_fs_batch_arr(arr, 2, 7, true);
            ordinal_walk_tail_upper(arr, 2);
        }
        return original === JSON.stringify(ordinal_walk_get_mountain([1,2,4,7,10]));
    })()`), true);
});

test('batched higher-order counting retains exact totals with substantially less tree work', () => {
    const count = run(`ordinal_walk_create_counter('1,1','1,3',10,3).step(70000)`);
    assert.equal(count.done, true);
    assert.equal(count.result.steps, 300702n);
    assert.ok(count.work < 70000, 'previous engine needed 165356 subproblems');
    const millions = run(`ordinal_walk_create_counter('1,1','1,3',10,4).step(400000)`);
    assert.equal(millions.done, true);
    assert.equal(millions.result.steps, 5607549n);
    assert.ok(millions.work < 400000, 'previous engine needed 1371543 subproblems');
});
