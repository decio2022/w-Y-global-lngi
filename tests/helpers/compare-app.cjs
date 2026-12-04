// Minimal browser environment for comparison correctness tests and benchmarks.
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '..', '..');
const elements = new Map();
const listeners = new Map();
function element(id) {
    if (!elements.has(id)) {
        const classes = new Set();
        elements.set(id, {
            value: '0', style: {}, hidden: false, textContent: '', innerHTML: '',
            classList: {
                add: c => classes.add(c),
                remove: c => classes.delete(c),
                toggle: (c, force) => force === undefined
                    ? (classes.has(c) ? (classes.delete(c), false) : (classes.add(c), true))
                    : (force ? (classes.add(c), true) : (classes.delete(c), false)),
                contains: c => classes.has(c),
            },
            parentElement: { setAttribute() {} },
            setAttribute(name, value) { this[name] = String(value); },
            addEventListener(type, fn) {
                const key = `${id}:${type}`;
                if (!listeners.has(key)) listeners.set(key, []);
                listeners.get(key).push(fn);
            },
            appendChild() {},
        });
    }
    return elements.get(id);
}
function trigger(id, type, event) {
    for (const fn of listeners.get(`${id}:${type}`) || []) fn(event);
}
const storage = new Map();
const context = vm.createContext({
    console: { log() {}, warn() {}, error() {} }, Date, Math, Number, setTimeout, clearTimeout,
    document: { getElementById: element, createElement: () => element(Math.random()),
        querySelectorAll: () => [], getElementsByClassName: () => [] },
    window: { addEventListener() {} },
    localStorage: {
        getItem(k) { return storage.has(k) ? storage.get(k) : null; },
        setItem(k, v) { storage.set(k, String(v)); },
    },
    analysisPanels: [], page: 1, scratch_bar_display: 'wY', player_time: 0,
});
for (const file of ['vendor/break_eternity.min.js', 'conv.js', 'compare-kernel.js', 'compare-higher.js', 'search.js', 'lngi.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
}
function run(code) { return vm.runInContext(code, context); }
function search(sequence) {
    element('search_input').value = sequence;
    run('search_time(); update_search_progress()');
}


module.exports = { run, context, element, trigger };
