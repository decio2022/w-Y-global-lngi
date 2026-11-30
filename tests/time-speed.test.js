// Run with: node tests/time-speed.test.js
// Verifies the time-speed controls:
// - main.html exposes a typed input + Apply button in the top-row card and
//   in the Time Control panel (the panel input is no longer hidden)
// - lngi.js keeps milestoneMulti/timeSpeed in sync via setTimeSpeed(), syncs
//   the display span without destroying the card's input/button, ignores
//   invalid text instead of zeroing the clock, and clamps negatives to 0
// - ui.js persists timeSpeed alongside milestoneMulti
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('main.html', 'utf8');
const lngi = fs.readFileSync('lngi.js', 'utf8');
const ui = fs.readFileSync('ui.js', 'utf8');
const css = fs.readFileSync('style.css', 'utf8');

// 1. HTML: top-row card has display span + typed input + Apply button.
assert.ok(html.includes('id="timeSpeedDisplay"'), 'top card must show the current speed');
assert.ok(html.includes('id="timeSpeedInput"'), 'top card must have a typed speed input');
assert.ok(html.includes('id="applyTimeSpeedBtn"'), 'top card must have an Apply button');

// 2. HTML: Time Control panel speed input is visible (not hidden) with Apply.
assert.ok(html.includes('id="input_timeSpeed"'), 'panel must keep the speed input');
assert.ok(html.includes('id="applyTimeSpeedBtnPanel"'), 'panel must have an Apply button');
const panelSpeedDiv = html.slice(html.indexOf('id="input_timeSpeed"') - 200, html.indexOf('id="input_timeSpeed"'));
assert.ok(!panelSpeedDiv.includes('hidden'), 'panel speed input must not be hidden');

// 3. HTML: +1/-1 buttons go through setTimeSpeed so the UI stays in sync.
assert.ok(html.includes('setTimeSpeed(milestoneMulti+1)'), '+1 button must use setTimeSpeed');
assert.ok(html.includes('setTimeSpeed(milestoneMulti-1)'), '-1 button must use setTimeSpeed');

// 4. lngi.js: setTimeSpeed/sync/apply helpers exist and the frame loop no
//    longer rewrites the whole card (which would destroy the input/button).
assert.ok(lngi.includes('function setTimeSpeed'), 'setTimeSpeed must exist');
assert.ok(lngi.includes('function syncTimeSpeedUI'), 'syncTimeSpeedUI must exist');
assert.ok(lngi.includes('function applyTimeSpeedFrom'), 'applyTimeSpeedFrom must exist');
assert.ok(!lngi.includes('setHTML($("milestoneMulti")'), 'update() must not overwrite the speed card');
assert.ok(lngi.includes('setText($("timeSpeedDisplay")'), 'update() must refresh only the display span');
assert.ok(lngi.includes('timeSpeed = milestoneMulti'), 'loadMisc must keep the alias in sync');

// 5. ui.js: timeSpeed is persisted with milestoneMulti.
assert.ok(ui.includes('timeSpeed: timeSpeed'), 'saveMisc must persist timeSpeed');

// 6. CSS: the speed card lays out display + input + button.
assert.ok(css.includes('#milestoneMulti'), 'speed card must be styled');
assert.ok(css.includes('#timeSpeedInput'), 'speed input must be styled');
assert.ok(css.includes('#applyTimeSpeedBtn'), 'Apply button must be styled');

// 7. Functional: setTimeSpeed keeps both variables + DOM in sync.
const start = lngi.indexOf('function setTimeSpeed');
const end = lngi.indexOf('function loadMisc');
const snippet = lngi.slice(start, end);
assert.ok(snippet.length > 0, 'could not extract time-speed helpers');

function makeEl() {
    return { value: '1', textContent: '', listeners: {}, addEventListener(ev, fn) { this.listeners[ev] = fn; } };
}
const display = makeEl();
const topInput = makeEl();
const panelInput = makeEl();
const byId = { timeSpeedDisplay: display, timeSpeedInput: topInput, input_timeSpeed: panelInput };
const context = {
    milestoneMulti: 1,
    timeSpeed: 1,
    document: {
        activeElement: null,
        getElementById: id => byId[id] || null
    }
};
vm.createContext(context);
vm.runInContext('var milestoneMulti = 1; var timeSpeed = 1;', context);
vm.runInContext(snippet, context);

assert.equal(vm.runInContext('setTimeSpeed(5)', context), true);
assert.equal(vm.runInContext('milestoneMulti', context), 5);
assert.equal(vm.runInContext('timeSpeed', context), 5);
assert.equal(display.textContent, '5');
assert.equal(topInput.value, '5');
assert.equal(panelInput.value, '5');

// Invalid text is rejected and restores the last good value.
topInput.value = 'abc';
assert.equal(vm.runInContext('applyTimeSpeedFrom("timeSpeedInput")', context), false);
assert.equal(vm.runInContext('milestoneMulti', context), 5);
assert.equal(topInput.value, '5');

// Negative speeds clamp to 0 instead of running the clock backwards.
assert.equal(vm.runInContext('setTimeSpeed(-3)', context), true);
assert.equal(vm.runInContext('milestoneMulti', context), 0);
assert.equal(display.textContent, '0');

// Fractional speeds (e.g. 0.5x) work, and typing in an input is not overwritten.
context.document.activeElement = topInput;
topInput.value = '2.';
vm.runInContext('syncTimeSpeedUI()', context);
assert.equal(topInput.value, '2.', 'sync must not overwrite the focused input');
assert.equal(panelInput.value, '0', 'sync must still update the unfocused input');

console.log('Time speed tests passed');
