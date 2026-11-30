// Run with: node tests/massive-2-shifted-ocf.test.js
// Verifies the massive custom extension of 2-shifted OCF:
// - below 1,2,4,8,13 it is identical to the original 2-shifted OCF (connection)
// - at exactly 1,2,4,8,13 it returns the original printer's limit value
// - in the gap (1,2,4,8,13, 1,2,4,8,16) it returns psi(Omega_{...}) in the same
//   form as the original, but with new massive letters/symbols in the subscript
// - at/above 1,2,4,8,16 it falls back to the raw Y-sequence (handoff to cOCF)
// - the original 2-shifted OCF mode is unchanged (still caps at 1,2,4,8,13)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync('conv.js', 'utf8');
const workerInputs = { Y_Terms: { valueAsNumber: 0 }, BMS_Terms: { valueAsNumber: 0 } };
const worker = { console, addEventListener() {}, document: { getElementById: id => workerInputs[id] }, window: null };
worker.self = worker;
worker.window = worker;
vm.createContext(worker);
worker.importScripts = () => vm.runInContext(code, worker);
let reply;
worker.postMessage = value => { reply = value; };
vm.runInContext(fs.readFileSync('progress-conversion-worker.js', 'utf8'), worker);
const settings = { yTerms: 0, bmsTerms: 0, compress: false, format: true };
function conv(ord, mode) {
    worker.onmessage({ data: { key: mode, ord, mode, settings } });
    return reply.label;
}
const ORIGINAL = '2-shifted OCF';
const MASSIVE = 'Massive 2-shifted OCF';

// Connection: below 1,2,4,8,13 the massive mode is identical to the original.
for (const ord of ['1,2,3', '1,2,4,8', '1,2,4,8,12', '1,2,4,8,12,16,17']) {
    assert.equal(conv(ord, MASSIVE), conv(ord, ORIGINAL), `connection failed for ${ord}`);
}

// Continuity at the boundary: exactly 1,2,4,8,13 gives the original printer's
// limit value psi(Omega_{omega+1}), while the original mode itself caps and
// returns the raw Y-sequence there.
assert.equal(conv('1,2,4,8,13', ORIGINAL), '1,2,4,8,13');
assert.equal(conv('1,2,4,8,13', MASSIVE), 'ψ(Ω<sub>ω+1</sub>)');

// Gap: original returns raw Y, massive returns psi(Omega_{omega+1+...}) in the
// same form as the original, but with new massive letters in the subscript
// (no DBMS-matrix subscript).
const gap = ['1,2,4,8,13,13', '1,2,4,8,13,19', '1,2,4,8,13,20', '1,2,4,8,14', '1,2,4,8,15'];
const gapOutputs = gap.map(ord => conv(ord, MASSIVE));
for (let i = 0; i < gap.length; i++) {
    assert.equal(conv(gap[i], ORIGINAL), gap[i], `original should cap at ${gap[i]}`);
    assert.notEqual(gapOutputs[i], gap[i], `massive should convert ${gap[i]}`);
    assert.ok(gapOutputs[i].startsWith('ψ(Ω<sub>ω+1+'), `massive output for ${gap[i]} should start like the original: ${gapOutputs[i]}`);
    assert.ok(gapOutputs[i].includes('Η'), `massive output for ${gap[i]} should contain a new massive letter`);
    assert.ok(!gapOutputs[i].includes('(0)(1)(2,1)'), `massive output for ${gap[i]} should not use a DBMS subscript`);
}
// Injective in the gap (up to trimming): distinct Y give distinct outputs.
assert.equal(new Set(gapOutputs).size, gapOutputs.length, 'massive outputs in the gap should be distinct');

// Handoff: at/above 1,2,4,8,16 both modes return the raw Y-sequence.
for (const ord of ['1,2,4,8,16', '1,2,4,8,16,26']) {
    assert.equal(conv(ord, MASSIVE), ord, `massive should hand off at ${ord}`);
    assert.equal(conv(ord, ORIGINAL), ord, `original should return raw at ${ord}`);
}

console.log('Massive 2-shifted OCF tests passed');
