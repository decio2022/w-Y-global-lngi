// Run with: node tests/massive-2-shifted-ocf.test.js
// Verifies the massive custom extension of 2-shifted OCF:
// - below 1,2,4,8,13 it is identical to the original 2-shifted OCF (connection)
// - in [1,2,4,8,13, 1,2,4,8,16) it continues the OCF cardinal/collapsing style
//   (no DBMS/BMS matrix subscripts, no raw Y-sequence dumps) with custom
//   higher letters and symbols (Π, Ξ, X, R, Θ, Λ, Δ, Σ, Φ, ℧, Ϝ, ⟐, ...)
//   formatted like the original: subscript cardinals (Letter<sub>ω</sub>),
//   comma collapsing brackets (Letter(a,b), like I(a,b)), plain ψ(...),
//   and overflow ranks folded into the subscript (Letter<sub>rank,ω</sub>)
//   instead of '@' or angle brackets
// - lower-order additive tails (+1, +ω, +ψ(Ω), ...) connect directly to Conv_BMS_OCF
// - distinct untrimmed 3-row BMS ordinals in the gap produce distinct OCF strings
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

const baseSettings = { yTerms: 0, bmsTerms: 0, compress: false, format: true };
function conv(ord, mode, settings = baseSettings) {
    worker.onmessage({ data: { key: mode, ord, mode, settings } });
    return reply.label;
}

const ORIGINAL = '2-shifted OCF';
const MASSIVE = 'Massive 2-shifted OCF';

// 1. Connection: below 1,2,4,8,13 the massive mode is bit-for-bit identical to the original.
for (const ord of [
    '1',
    '1,2,3',
    '1,2,4,8',
    '1,2,4,8,11,15',
    '1,2,4,8,12',
    '1,2,4,8,12,16',
    '1,2,4,8,12,16,16',
    '1,2,4,8,12,16,17',
    '1,2,4,8,12,16,20',
    '1,2,4,8,12,16,20,24'
]) {
    assert.equal(conv(ord, MASSIVE), conv(ord, ORIGINAL), `connection failed for ${ord}`);
}

// 2. Smooth continuation past ψ(I_ω) -> ψ(M_ω) -> ψ(K_ω) -> ψ(U_ω) into custom OCF tiers
//    across [1,2,4,8,13, 1,2,4,8,16), with no matrix subscripts.
const expectedMilestones = [
    ['1,2,4,8,13', 'ψ(Π<sub>ω</sub>)'],
    ['1,2,4,8,13,13', 'ψ(Π<sub>ω</sub><sup>2</sup>)'],
    ['1,2,4,8,13,19', 'ψ(Ξ<sub>ω</sub>)'],
    ['1,2,4,8,13,20', 'ψ(Π(W,0))'],
    ['1,2,4,8,14', 'ψ(X<sub>ω</sub>)'],
    ['1,2,4,8,14,14', 'ψ(X<sub>ω</sub><sup>2</sup>)'],
    ['1,2,4,8,14,15', 'ψ(X<sub>ω<sup>ω</sup></sub>)'],
    ['1,2,4,8,14,21', 'ψ(X(Ξ,0))'],
    ['1,2,4,8,14,22', 'ψ(R<sub>ω</sub>)'],
    ['1,2,4,8,14,22,14', 'ψ(R<sub>ω</sub>X<sub>ω</sub>)'],
    ['1,2,4,8,14,22,22', 'ψ(R<sub>ω<sup>2</sup></sub>)'],
    ['1,2,4,8,14,22,32', 'ψ(Θ<sub>ω</sub>)'],
    ['1,2,4,8,14,22,32,44', 'ψ(Λ<sub>ω</sub>)'],
    ['1,2,4,8,15', 'ψ(Δ<sub>ω</sub>)'],
    ['1,2,4,8,15,22,23', 'ψ(Δ(Δ<sub>2</sub>,0))'],
    ['1,2,4,8,15,22,29,29', 'ψ(Δ(Δ(Δ,Δ),0))'],
    ['1,2,4,8,15,25', 'ψ(Σ<sub>ω</sub>)'],
    ['1,2,4,8,15,25,38', 'ψ(Φ<sub>ω</sub>)'],
    ['1,2,4,8,15,26', 'ψ(℧<sub>ω</sub>)'],
    ['1,2,4,8,15,26,42', 'ψ(Ϝ<sub>ω</sub>)'],
    ['1,2,4,8,15,26,42,64', 'ψ(⟐<sub>ω</sub>)']
];

for (const [ord, expected] of expectedMilestones) {
    assert.equal(conv(ord, ORIGINAL), ord, `original should cap at ${ord}`);
    const actual = conv(ord, MASSIVE);
    assert.equal(actual, expected, `unexpected massive OCF output for ${ord}`);
    assert.ok(!actual.includes('(0)(1'), `massive output for ${ord} must not use matrix subscripts`);
    // Original-style formatting: comma brackets, subscript ranks, plain psi.
    assert.ok(!actual.includes('@'), `massive output for ${ord} must not use '@'`);
    assert.ok(!actual.includes('⟨') && !actual.includes('⟩'), `massive output for ${ord} must not use angle brackets`);
    assert.ok(!actual.includes('ψ<sub>0</sub>'), `massive output for ${ord} must not use psi<sub>0</sub>`);
}

// Overflow ranks fold into the subscript like the original (Letter<sub>rank,ω</sub>),
// e.g. the 6th fundamental-sequence step past 1,2,4,8,15 is X<sub>1,ω</sub>.
assert.equal(
    conv(vm.runInContext('Y_Sequence.fs("1,2,4,8,15", 6)', worker), MASSIVE),
    'ψ(X<sub>1,ω</sub>)'
);

// 3. Lower-order additive roots and inner terms match Conv_BMS_OCF conventions.
assert.equal(conv('1,2,4,8,13,1', MASSIVE), 'ψ(Π<sub>ω</sub>)+1');
assert.equal(conv('1,2,4,8,13,1,1', MASSIVE), 'ψ(Π<sub>ω</sub>)+2');
assert.equal(conv('1,2,4,8,13,1,2', MASSIVE), 'ψ(Π<sub>ω</sub>)+ω');
assert.equal(conv('1,2,4,8,13,1,2,4', MASSIVE), 'ψ(Π<sub>ω</sub>)+ψ(Ω)');
assert.equal(conv('1,2,4,8,13,2', MASSIVE), 'ψ(Π<sub>ω</sub>+1)');
assert.equal(conv('1,2,4,8,13,4', MASSIVE), 'ψ(Π<sub>ω</sub>+Ω)');

// 4. Does not collide with earlier pre-1,2,4,8,13 outputs (e.g. 1,2,4,8,11,15 = ψ(Ω_{ω+1}))
//    and is injective across milestones + fundamental-sequence expansions in the gap.
const belowSample = conv('1,2,4,8,11,15', MASSIVE);
assert.equal(belowSample, 'ψ(Ω<sub>ω+1</sub>)');

const gapSet = new Set(expectedMilestones.map(([o]) => o));
for (let k = 1; k <= 8; k++) {
    gapSet.add(vm.runInContext(`Y_Sequence.fs("1,2,4,8,16", ${k})`, worker));
    gapSet.add(vm.runInContext(`Y_Sequence.fs("1,2,4,8,15", ${k})`, worker));
    gapSet.add(vm.runInContext(`Y_Sequence.fs("1,2,4,8,14", ${k})`, worker));
}
const gapOutputs = [...gapSet].map(ord => conv(ord, MASSIVE));
assert.ok(!gapOutputs.includes(belowSample), 'gap outputs must not collide with ψ(Ω_{ω+1})');
assert.equal(new Set(gapOutputs).size, gapOutputs.length, 'massive outputs in the gap must be distinct');

// 5. BMS_Terms trimming delegates sub-threshold prefixes cleanly back to Conv_BMS_OCF.
assert.equal(
    conv('1,2,4,8,13', MASSIVE, { yTerms: 0, bmsTerms: 2, compress: false, format: true }),
    'ψ(Ω<sub>ω</sub>)'
);

// 6. Handoff: at/above 1,2,4,8,16 both modes return the raw Y-sequence.
for (const ord of ['1,2,4,8,16', '1,2,4,8,16,26']) {
    assert.equal(conv(ord, MASSIVE), ord, `massive should hand off at ${ord}`);
    assert.equal(conv(ord, ORIGINAL), ord, `original should return raw at ${ord}`);
}

console.log('Massive 2-shifted OCF tests passed');
