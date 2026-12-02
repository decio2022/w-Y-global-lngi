// Run with: node tests/lngi-range.test.js
// Verifies the LNGI range (start / finish / time between) feature:
// - main.html exposes start + finish inputs, a duration amount + unit, and
//   Apply / Clear buttons; the card is exempt from click-to-pause
// - typing never moves the clock; only Apply does
// - Apply jumps to the start sequence, runs to the finish in the chosen
//   duration (scaled by the time speed) and stops exactly at the finish
// - once finished, the clock holds there (resuming re-pauses) until the
//   range is changed or cleared
// - invalid input shows an error and leaves the clock alone
// - ui.js persists the range and loadMisc restores it
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('main.html', 'utf8');
const lngi = fs.readFileSync('lngi.js', 'utf8');
const ui = fs.readFileSync('ui.js', 'utf8');
const conv = fs.readFileSync('conv.js', 'utf8');

// 1. Markup.
for (const id of ['lngiRangeCard', 'rangeStartInput', 'rangeEndInput', 'rangeDurationInput',
    'rangeDurationUnit', 'applyRangeBtn', 'clearRangeBtn', 'rangeStatus', 'rangeError']) {
    assert.ok(html.includes(`id="${id}"`), `main.html must contain #${id}`);
}
assert.ok(lngi.includes('"#lngiRangeCard"'), 'range card must not toggle pause on click');
assert.ok(ui.includes('lngiRange:'), 'saveMisc must persist the range');
// Inputs only apply on button/Enter — no live "input" listeners on them.
assert.ok(!/rangeStartInput[^;]*addEventListener\("input"/.test(lngi));

// 2. Build a sandbox with the real timeline, Y_Sequence and range code.
const ySeq = conv.slice(conv.indexOf('class Y_Sequence'), conv.indexOf('let Lim_BMS_in_Yseq'));
const timeline = lngi.slice(lngi.indexOf('const NTL_MAX_LAST_TERM'), lngi.indexOf('function renderAnalysisPanels'));
const range = lngi.slice(lngi.indexOf('// --- LNGI range'), lngi.indexOf('function loadMisc'));
const loadMisc = lngi.slice(lngi.indexOf('function loadMisc'), lngi.indexOf('// Load saved state immediately'));
assert.ok(ySeq.length && timeline.length && range.length && loadMisc.length, 'extraction failed');

function el(value = '') {
    return { value, textContent: '', hidden: true, listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } };
}
const byId = {
    rangeStartInput: el(), rangeEndInput: el(), rangeDurationInput: el('60'), rangeDurationUnit: el('s'),
    rangeStatus: el(), rangeError: el()
};
const storage = {};
const ctx = {
    console, Math, Number, isFinite, parseFloat, JSON,
    milestoneMulti: 1, timeSpeed: 1, timeOffset: 0, virtualElapsed: 1, pause: 3, player_time: 0,
    current_main_sequence: '1,2,5', super_list: [],
    localStorage: { getItem: k => storage[k] || null, setItem: (k, v) => { storage[k] = String(v); } },
    document: { activeElement: null, getElementById: id => byId[id] || null },
    setText: (e, t) => { if (e) e.textContent = t; },
    formatSeconds: s => `${s.toFixed(2)}s`,
    isPaused: () => ctx.pause % 2 === 0,
    updatePauseIndicator: () => {},
    syncTimeSpeedUI: () => {}
};
vm.createContext(ctx);
vm.runInContext(`${ySeq}; globalThis.Y_Sequence = Y_Sequence;`, ctx);
vm.runInContext(timeline, ctx);
vm.runInContext(range + '\n' + loadMisc, ctx);
// `let`/`const` don't become context properties; mirror pause/clock via var.
const run = code => vm.runInContext(code, ctx);
const sim = () => run('virtualElapsed + timeOffset');
const seqAt = t => run(`num_to_lngi(get_time(${t}))[0]`);

// 3. Ordinal → time matches the known timeline values.
assert.equal(run("rangeOrdinalToU('1,3')"), 4);
assert.equal(run("rangeOrdinalToU('1,3,9')"), 4.25);
assert.equal(run("rangeOrdinalToTime('1,3')"), 14039725 * 86400000);
assert.equal(run("rangeOrdinalToTime('1,3,9')"), 28990125 * 86400000);
assert.equal(run("parseRangeOrdinal(' 1, 3 ,9 ')"), '1,3,9');
assert.equal(run("parseRangeOrdinal('2,3')"), null);
assert.equal(run("parseRangeOrdinal('1,0,3')"), null);
assert.equal(run("parseRangeOrdinal('abc')"), null);
assert.equal(run("parseRangeDuration('2', 'm')"), 120000);
assert.equal(run("parseRangeDuration('0', 's')"), null);

// 4. Typing alone does nothing.
byId.rangeStartInput.value = '1,3';
byId.rangeEndInput.value = '1,3,9';
byId.rangeDurationInput.value = '60';
byId.rangeDurationUnit.value = 's';
assert.equal(run('lngiRange'), null);
assert.equal(run('virtualElapsed'), 1);

// 5. Invalid input → error, clock untouched.
byId.rangeEndInput.value = '1,2';
assert.equal(run('applyLngiRange()'), false);
assert.equal(byId.rangeError.hidden, false);
assert.match(byId.rangeError.textContent, /after Start/);
assert.equal(run('virtualElapsed'), 1);
byId.rangeEndInput.value = '1,3,9';
byId.rangeDurationInput.value = '-5';
assert.equal(run('applyLngiRange()'), false);
assert.match(byId.rangeError.textContent, /positive/);
byId.rangeDurationInput.value = '60';

// 6. Apply: jump to the start (paused clock resumes), show 1,3.
ctx.pause = 2; // paused
assert.equal(run('applyLngiRange()'), true);
assert.equal(byId.rangeError.hidden, true);
assert.equal(ctx.pause % 2, 1, 'Apply should start the run');
const startT = 14039725 * 86400000, endT = 28990125 * 86400000;
assert.equal(sim(), startT);
assert.equal(seqAt(sim()), '1,3');
assert.match(byId.rangeStatus.textContent, /1,3 → 1,3,9: 0\.0%/);

// 7. Halfway after 30 s at 1×, still inside the range.
run('advanceClock(30000)');
assert.ok(Math.abs(sim() - (startT + endT) / 2) < 1, 'half the duration → half the span');
assert.equal(run('lngiRange.finished'), false);
run('syncRangeUI()');
assert.match(byId.rangeStatus.textContent, /50\.0%/);

// 8. Time speed scales the run: at 2×, 15 s more reaches the finish.
ctx.milestoneMulti = 2;
run('advanceClock(15000)');
assert.equal(sim(), endT, 'clock clamps exactly to the finish');
assert.equal(run('lngiRange.finished'), true);
assert.equal(ctx.pause % 2, 0, 'clock pauses at the finish');
assert.equal(seqAt(sim()), '1,3,9');
assert.match(byId.rangeStatus.textContent, /Finished — stopped at 1,3,9/);
ctx.milestoneMulti = 1;

// 9. It stays at the finish: more frames, and even resuming, don't move it.
run('advanceClock(100000)');
assert.equal(sim(), endT);
ctx.pause += 1; // user clicks to resume
run('advanceClock(100000)');
assert.equal(sim(), endT);
assert.equal(ctx.pause % 2, 0, 'resuming at the finish re-pauses');
assert.notEqual(run('lngiRange'), null);

// 10. Persist + restore the finished range.
storage.lngi_app_misc = JSON.stringify({
    virtualElapsed: ctx.virtualElapsed, timeOffset: ctx.timeOffset, milestoneMulti: 1, pause: ctx.pause,
    lngiRange: JSON.parse(JSON.stringify(run('lngiRange')))
});
run('lngiRange = null');
byId.rangeStartInput.value = byId.rangeEndInput.value = '';
run('loadMisc()');
assert.equal(run('lngiRange.endOrdinal'), '1,3,9');
assert.equal(run('lngiRange.finished'), true);
assert.equal(byId.rangeStartInput.value, '1,3');
assert.equal(byId.rangeEndInput.value, '1,3,9');
assert.equal(sim(), endT);

// 11. Re-Apply (changing it) runs again; Clear returns to the normal clock.
byId.rangeDurationInput.value = '1';
byId.rangeDurationUnit.value = 'm';
assert.equal(run('applyLngiRange()'), true);
assert.equal(sim(), startT);
assert.equal(run('lngiRange.durationMs'), 60000);
run('clearLngiRange()');
assert.equal(run('lngiRange'), null);
const before = ctx.virtualElapsed;
ctx.pause = 3;
run('advanceClock(1000)');
assert.equal(ctx.virtualElapsed - before, 1000, 'without a range the clock runs at milestoneMulti');
assert.match(byId.rangeStatus.textContent, /No range/);

// 12. Jumping outside the range (e.g. Virtual Elapsed search) cancels it.
assert.equal(run('applyLngiRange()'), true);
ctx.timeOffset = 1e16;
run('advanceClock(16)');
assert.equal(run('lngiRange'), null);

// 13. "Use current" fills the input without applying.
ctx.timeOffset = 0;
run("fillRangeInputFromCurrent('rangeStartInput')");
assert.equal(byId.rangeStartInput.value, '1,2,5');
assert.equal(run('lngiRange'), null);

console.log('LNGI range tests passed');
