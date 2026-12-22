const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { run, context, element, trigger } = require('./helpers/compare-app.cjs');
for (const file of ['true-y.js', 'true-y-ui.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
}
context.sequence_system = () => element('sequence_system').value === 'Y' ? 'Y' : 'wY';
context.renderer = { requestDraw() {} };
function setup() {
    element('sequence_system').value = 'Y';
    element('true_y_input').value = '1,3,9';
    element('true_y_max_terms').value = '3';
    element('true_y_base').value = '3';
    element('ordinal_walk_max_terms').value = '7';
    element('ordinal_walk_base').value = '5';
    element('search_input').value = '1,2,2';
    element('input').value = '1,3,9';
    element('_UPDATEMODE').checked = false;
    run(`searched_ordinal='1,2,2';searched_value=3.25;clicks=7;true_y_analyzer_cancel();true_y_restore_clicks(0);visualizer_y_cancel()`);
}

test('Y expansion is distinct from ω-Y and does not require increasing terms', () => {
    // The repository expander includes one additional trailing column.
    assert.equal(run(`Y_Sequence.fs('1,4',2,'1')`), '1,3,9,27');
    assert.equal(run(`Y_Sequence.fs('1,4',2)`), '1,3,10,37');
    assert.equal(run(`Y_Sequence.fs('1,3,3',2,'1')`), '1,3,2,5,4,9,8');
    assert.equal(run(`true_y_parse('1,3,9').ok`), true);
    assert.equal(run(`true_y_parse('1,3,10').ok`), false);
    assert.equal(run(`ordinal_walk_parse_sequence('1,3,10').ok`), true);
    assert.equal(run(`true_y_parse('1,3,9,1').ok`), true);
});

test('Y +1 and Compare use Y standardness at the 1,3,9 boundary', () => {
    setup();
    assert.equal(run(`true_y_next([1,3,9],3,3).join(',')`), '1,4');
    assert.equal(run(`true_y_next([1,3,9],4,3).join(',')`), '1,3,9,1');
    const adv = run(`true_y_create_worker('advance','1,3,9',1n,3,3).step(Infinity).result`);
    const cnt = run(`true_y_create_worker('count','1,3,9','1,4',3,3).step(Infinity).result`);
    assert.equal(adv.result, '1,4'); assert.equal(cnt.steps, 1n);
    run('true_y_analyzer_plus_one()');
    assert.equal(element('true_y_input').value, '1,4');
    assert.equal(run('true_y_clicks'), 1n);
    assert.equal(element('search_input').value, '1,2,2'); assert.equal(run('clicks'), 7);
});

test('Y maximization agrees with an independently structured literal FS descent', () => {
    run(`function yLiteralMax(s,base,max) {
        for(let guard=0;guard<64;guard++) {
            const old=s; let a=s.split(',').map(Number);
            if(a.length>max) {
                a=a.slice(0,max);
                while(a.length>=2) {
                    a[a.length-1]++;
                    if(Y_Sequence.cmp(a,TRUE_Y_CAP)<=0 && true_y_standard(a))break;
                    a.pop();
                }
                if(a.length<2)return '1,10';
                s=a.join(',');
            }
            let hi='1,10';
            for(let g=0;g<10000 && Y_Sequence.cmp(s,hi)<0;g++) {
                let child=null;
                for(let n=0;n<=base;n++) {
                    const term=true_y_fs(hi,n), c=Y_Sequence.cmp(term,s);
                    if(c>=0) { child=n===base && c===0 ? hi : term; break; }
                }
                if(child===null || child===hi)break;
                hi=child;
            }
            s=hi; if(s===old)return s;
        }
        throw Error('reference guard');
    }`);
    for (const max of [2, 3, 4]) for (const base of [2, 3]) {
        let cur = '1,1';
        for (let i = 0; i < 60 && cur !== '1,10'; i++) {
            const expected = run(`yLiteralMax('${cur},1',${base},${max})`);
            const next = run(`true_y_next([${cur}],${max},${base}).join(',')`);
            assert.equal(next, expected, `${max}/${base}, ${cur}`); cur = next;
        }
    }
});

test('Y visualizer sync and independent stepping use Y settings and preserve ω-Y', () => {
    setup(); element('_UPDATEMODE').checked = true;
    run('sync_visualizer_with_analyzer();visualizer_plus_one()');
    assert.equal(element('input').value, '1,4');
    assert.equal(element('true_y_input').value, '1,4');
    assert.equal(run('true_y_clicks'), 1n);
    element('_UPDATEMODE').checked = false; element('input').value = '1,3,9';
    run('visualizer_plus_one()'); assert.equal(element('input').value, '1,4');
    assert.equal(element('true_y_input').value, '1,4'); assert.equal(run('true_y_clicks'), 1n);
    element('input').value = '1,3,10'; run('visualizer_plus_one()');
    assert.equal(element('input').value, '1,3,10'); assert.match(element('visualizer_walk_status').textContent, /standard Y/);
    element('input').value = '1,10'; run('visualizer_plus_one()'); assert.equal(element('input').value, '1,1');
    assert.equal(element('search_input').value, '1,2,2'); assert.equal(run('clicks'), 7);
});

test('pending independent Y work cannot overwrite edits or a mode switch', () => {
    setup();
    run(`globalThis.oldYWorker=true_y_create_worker;globalThis.oldYSchedule=ordinal_compare_schedule;
        globalThis.oldYClear=ordinal_compare_clear_schedule;globalThis.queuedY=[];
        ordinal_compare_schedule=fn=>{queuedY.push(fn);return queuedY.length}; ordinal_compare_clear_schedule=()=>{};
        true_y_create_worker=()=>({step:()=>({done:false})});`);
    try {
        run('visualizer_plus_one()'); assert.equal(run('queuedY.length'), 1);
        element('input').value = '1,3'; trigger('input', 'input'); run('queuedY[0]()');
        assert.equal(element('input').value, '1,3');
        run('visualizer_plus_one()'); element('true_y_base').value = '4'; trigger('true_y_base', 'input');
        run('queuedY[1]()'); assert.equal(element('input').value, '1,3');
        run('visualizer_plus_one()'); element('sequence_system').value = 'wY'; run('visualizer_y_cancel(); queuedY[2]()');
        assert.equal(element('input').value, '1,3');
    } finally { run('visualizer_y_cancel();true_y_create_worker=oldYWorker;ordinal_compare_schedule=oldYSchedule;ordinal_compare_clear_schedule=oldYClear'); }
});

test('Y mode hides ω-Y timeline progress and exposes honest visualization limits', () => {
    setup(); run('update_main_lngi_bar()');
    assert.equal(element('bar/flexbox').hidden, true);
    assert.equal(element('main_lngi_Content').textContent, '1,3,9');
    element('sequence_system').value = 'wY'; run('update_main_lngi_bar()');
    assert.equal(element('bar/flexbox').hidden, false); assert.equal(element('main_lngi_Content').textContent, '1,2,2');
    const html = fs.readFileSync(path.join(__dirname, '../main.html'), 'utf8');
    assert.match(html, /value="Y">Y sequence/); assert.match(html, /recursive diagonal layers are not shown/);
});

test('global selector routes navigation, persists and restores independent settings', () => {
    const els = new Map(), listeners = new Map(), storage = new Map();
    const el = id => {
        if (!els.has(id)) els.set(id, { value: '', style: {}, hidden: false, checked: false,
            classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {},
            addEventListener(type, fn) { listeners.set(`${id}:${type}`, fn); } });
        return els.get(id);
    };
    const docEvents = new Map();
    const ctx = vm.createContext({ console, Date, Math, Number, setInterval() {},
        document: { getElementById: el, querySelectorAll: () => [],
            addEventListener(type, fn) { docEvents.set(type, fn); }, documentElement: { style: { setProperty() {} } } },
        window: { addEventListener() {} },
        localStorage: { getItem(k) { return storage.get(k) || null }, setItem(k, v) { storage.set(k, String(v)) } }
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../ui.js'), 'utf8'), ctx);
    el('search_input').value = '1,2,2'; el('true_y_input').value = '1,3,9';
    el('compare_start').value = '1,1'; el('true_y_compare_start').value = '1,3,9';
    el('sequence_system').value = 'Y'; listeners.get('sequence_system:change')();
    assert.equal(el('true-y-analyzer-mode').hidden, false);
    listeners.get('btn_compare:click')(); assert.equal(el('true-y-compare-mode').hidden, false);
    el('sequence_system').value = 'wY'; listeners.get('sequence_system:change')();
    assert.equal(el('compare-mode').hidden, false);
    listeners.get('btn_search:click')(); assert.equal(el('future-milestone').hidden, false);
    assert.equal(el('search_input').value, '1,2,2'); assert.equal(el('true_y_input').value, '1,3,9');
    assert.equal(el('compare_start').value, '1,1'); assert.equal(el('true_y_compare_start').value, '1,3,9');
    el('sequence_system').value = 'Y'; listeners.get('sequence_system:change')();
    assert.equal(JSON.parse(storage.get('lngi_app_settings')).sequence_system, 'Y');
    el('sequence_system').value = 'wY'; el('true_y_input').value = '';
    docEvents.get('DOMContentLoaded')();
    assert.equal(el('sequence_system').value, 'Y'); assert.equal(el('true_y_input').value, '1,3,9');
    assert.equal(el('true-y-analyzer-mode').hidden, false);
});

test('Y Compare supports cancellation, caps, skipped targets and validation', () => {
    setup();
    const cap = run(`true_y_create_worker('advance','1,9',1000n,2,3).step(Infinity).result`);
    assert.equal(cap.status, 'cap'); assert.equal(cap.result, '1,10'); assert.equal(cap.steps, 1n);
    const zero = run(`true_y_create_worker('advance','1,10',0n,2,3).step(Infinity).result`);
    assert.equal(zero.status, 'ok'); assert.equal(zero.steps, 0n);
    const skipped = run(`true_y_create_worker('count','1,3,9','1,3,9,1',3,3).step(Infinity).result`);
    assert.equal(skipped.result, '1,4'); assert.equal(skipped.skippedTarget, true);
    const invalid = run(`true_y_create_worker('count','1,3,9','1,3,10',3,3).step(Infinity).result`);
    assert.equal(invalid.status, 'error'); assert.match(invalid.message, /standard Y/);
    assert.equal(run(`true_y_settings(33,3).ok`), false);
    assert.equal(run(`true_y_settings(4,17).ok`), false);
    assert.equal(run(`true_y_parse('1,3,1000001').ok`), false);
    assert.deepEqual(JSON.parse(run(`JSON.stringify(true_y_mountain_rows([1,3,9]).map(row=>row.map(cell=>cell.value)))`)), [[1,3,9],[2,6],[4]]);
});
