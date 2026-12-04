// Independently reproduce the built-in milestone table using the checked
// WASM FS-tree counter, without consulting the table or high-level cache.
// This can take over a minute; it is not part of the normal test suite.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const wasm = new WebAssembly.Module(fs.readFileSync(path.join(__dirname, '../native/compare-count.wasm')));
const { run } = require('../tests/helpers/compare-app.cjs');
for (const terms of [13, 14, 15]) {
    const w = new WebAssembly.Instance(wasm).exports;
    const input = new Int32Array(w.memory.buffer, w.input(), 36);
    input.set([1, 1]); input.set([1, 3], 18);
    let status = w.init(2, 2, terms, 3, 1);
    const started = performance.now();
    while (status === 0) status = w.step(1000000);
    assert.equal(status, 1, 'kernel must finish without overflow or errors');
    const count = w.count();
    assert.equal(count, run(`ordinal_walk_known_milestones.get(${terms})`));
    console.log(`${terms} terms, base 3: ${count} exact steps (${Math.round(performance.now()-started)} ms)`);
}
