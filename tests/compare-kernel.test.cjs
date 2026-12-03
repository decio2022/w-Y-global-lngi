const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { run, context, element, trigger } = require('./helpers/compare-app.cjs');
const moduleBytes = fs.readFileSync(path.join(__dirname, '../native/compare-count.wasm'));
const compiledModule = new WebAssembly.Module(moduleBytes);
function install(enabled = true) {
    context.testKernelModule = enabled ? compiledModule : null;
    run('ordinal_walk_kernel_module = testKernelModule');
}
function init(w, lo, hi, rem, base = 3, incl = true) {
    const input = new Int32Array(w.memory.buffer, w.input(), 36);
    input.fill(0); input.set(lo); input.set(hi, 18);
    return w.init(lo.length, hi.length, rem, base, Number(incl));
}
function count(w, lo, hi, rem, base = 3, incl = true) {
    let status = init(w, lo, hi, rem, base, incl);
    while (!status) status = w.step(10000);
    assert.equal(status, 1);
    return w.count();
}

test('compiled full counts match the independent JS path across bases and term budgets', () => {
    const w = new WebAssembly.Instance(compiledModule).exports;
    for (const base of [2, 3]) {
        for (let rem = 4; rem <= 11; rem++) {
            const reference = run(`ordinal_walk_count_steps('1,1','1,3',${rem},${base})`);
            assert.equal(count(w, [1,1], [1,3], rem, base), reference.steps, `${rem}/${base}`);
        }
    }
    // Independently measured by the original JS full counter (about 6.6 s).
    assert.equal(count(w,[1,1],[1,3],12,3),12254592n);
    assert.equal(w.init(2, 2, 16, 3, 1), -1, 'unsupported budgets fail closed');
});

test('compiled FS terms match raw Y_Sequence.fs, including tricky skipped towers', () => {
    const w = new WebAssembly.Instance(compiledModule).exports;
    const examples = run(`(() => {
        const out = new Map(); const orig = ordinal_walk_get_fs_batch;
        try {
            ordinal_walk_get_fs_batch = (a,b,m) => { out.set(a.join(','), a.slice()); return orig(a,b,m); };
            ordinal_walk_count_steps('1,1','1,3',9,3);
        } finally { ordinal_walk_get_fs_batch = orig; }
        return Array.from(out.values()).filter((_,i) => i%7===0).slice(0,250);
    })()`);
    examples.push([1,2,4,6,6], [1,2,4,4], [1,2,4,8,8], [1,2,4,5,7,7]);
    for (const arr of examples) {
        context.testArray = arr;
        for (const base of [2, 3]) {
            const expected = run(`(() => {
                const seq = testArray.join(','), skipped = ordinal_walk_is_skipped_tower(seq);
                const out = [];
                for (let k=1; k<=${base}; k++) {
                    const raw = Y_Sequence.fs(seq, skipped ? k-1 : k);
                    const term = skipped ? raw : raw.slice(0,raw.lastIndexOf(','));
                    const a = term.split(',').map(Number); out.push(a);
                    if(a.length>=15)break;
                }
                return out;
            })()`);
            new Int32Array(w.memory.buffer, w.input(), 36).set(arr);
            const n = w.debugfs(arr.length, 15, base);
            const buffer = new Int32Array(w.memory.buffer, w.debugout(), 57);
            const actual = Array.from({ length: n }, (_,i) =>
                Array.from(buffer.slice(i*19+1, i*19+1+buffer[i*19])));
            // C bounds materialization to the requested prefix plus two cells.
            for (let i=0;i<n;i++) assert.deepEqual(actual[i], Array.from(expected[i]).slice(0,actual[i].length), `${arr}/${base}/${i}`);
            assert.equal(n, expected.length);
        }
    }
});

test('sampled higher-order intervals at 15 terms match JS, including open boundaries', () => {
    const w = new WebAssembly.Instance(compiledModule).exports;
    const examples = run(`(() => {
        const out = []; const orig = ordinal_walk_tail_upper;
        try {
            let calls=0;
            ordinal_walk_tail_upper = (a,b) => { if(a.length>=8 && ++calls%7===0 && out.length<50)out.push(a.slice()); return orig(a,b); };
            ordinal_walk_create_counter('1,1','1,3',15,3).step(80000);
        } finally { ordinal_walk_tail_upper=orig; }
        return out;
    })()`);
    assert.ok(examples.length >= 20);
    for (const hi of examples) {
        const lo = hi.slice(); lo[lo.length-1]--;
        for (const incl of [true, false]) {
            const reference = run(`ordinal_walk_make_interval_counter([${lo}],[${hi}],${incl},15,3,new Map()).step().val`);
            assert.equal(count(w,lo,hi,15,3,incl),reference,`${lo} -> ${hi}/${incl}`);
        }
    }
});

test('compiled jobs preserve deadlines, actual progress, settings and independent state', () => {
    install();
    try {
        const a = run(`ordinal_walk_create_counter('1,1','1,3',11,3)`);
        const b = run(`ordinal_walk_create_counter('1,1','1,3',10,2)`);
        assert.equal(a.engine, 'compiled');
        assert.equal(a.workBudgetScale, 512);
        assert.equal(a.step(Infinity,-Infinity).work,0);
        assert.equal(a.step(0.5).work,1);
        assert.equal(run(`ordinal_walk_create_counter('1,1','1,3',16,3).engine`),'JavaScript');
        assert.equal(run(`ordinal_walk_create_counter('1,1','1,3',10,4).engine`),'JavaScript');
        let ta, tb, prior=0n;
        do {
            ta=a.step(5000);
            tb=b.step(5000);
            assert.ok(ta.countedSteps>=prior);
            assert.ok(ta.countedSteps<=1890402n);
            prior=ta.countedSteps;
        } while (!ta.done || !tb.done);
        assert.equal(ta.result.steps,1890402n);
        assert.equal(ta.result.maxTerms,11);
        assert.equal(ta.result.base,3);
        install(false);
        assert.equal(tb.result.steps,run(`ordinal_walk_count_steps('1,1','1,3',10,2).steps`));
        assert.equal(run(`ordinal_walk_create_counter('1,1','1,3',15,3).engine`),'JavaScript');
    } finally { install(false); }
});

test('late kernel loading upgrades a running job without decreasing progress', () => {
    install(false);
    const worker=run(`ordinal_walk_create_counter('1,1','1,3',10,3)`);
    const first=worker.step(1000);
    assert.equal(worker.engine,'JavaScript');
    assert.equal(first.done,false);
    install();
    try {
        let tick, prior=first.countedSteps;
        do {
            tick=worker.step(1000);
            assert.ok(tick.countedSteps>=prior);
            prior=tick.countedSteps;
        } while(!tick.done);
        assert.equal(worker.engine,'compiled');
        assert.equal(tick.result.steps,300702n);
    } finally { install(false); }
});

test('the actual 15-term UI uses the compiled path and remains cancellable', () => {
    const html=fs.readFileSync(path.join(__dirname,'../main.html'),'utf8');
    assert.ok(html.indexOf('src="compare-kernel.js"') < html.indexOf('src="search.js"'));
    assert.match(html,/src="compare-kernel.js"/);
    install();
    try {
        for(const [id,value] of Object.entries({compare_start:'1,1',compare_target:'1,3',compare_max_terms:'15',compare_base:'3',compare_speed:'1'}))element(id).value=value;
        run(`ordinal_compare_set_mode('count');ordinal_compare_run()`);
        assert.match(element('compare_result').innerHTML,/compiled engine/);
        assert.equal(element('compare_cancel').hidden,false);
        const job=run('ordinal_compare_job_id');
        element('compare_speed').value='4';trigger('compare_speed','change');
        assert.equal(run('ordinal_compare_job_id'),job);
        run('ordinal_compare_cancel(false)');
        assert.ok(run('ordinal_compare_job_id')>job);
        assert.equal(run('ordinal_compare_timer'),null);
    } finally { run('ordinal_compare_cancel(false)');install(false);element('compare_speed').value='1'; }
});

test('kernel download/compile failures resolve to a normal JS fallback', async () => {
    const vm=require('node:vm');
    const source=fs.readFileSync(path.join(__dirname,'../compare-kernel.js'),'utf8');
    for(const fails of [false,true]){
        let fetched;
        const sandbox=vm.createContext({URL,WebAssembly,
            document:{currentScript:{src:'https://example.test/app/compare-kernel.js'}},
            fetch:async url=>{
                fetched=String(url);
                if(fails)throw new Error('offline');
                return {ok:true,arrayBuffer:async()=>moduleBytes.buffer.slice(moduleBytes.byteOffset,moduleBytes.byteOffset+moduleBytes.byteLength)};
            },
        });
        vm.runInContext(source,sandbox);
        assert.equal(await vm.runInContext('ordinal_walk_kernel_ready',sandbox),!fails);
        assert.equal(fetched,'https://example.test/app/native/compare-count.wasm');
        assert.equal(vm.runInContext('ordinal_walk_kernel_module!==null',sandbox),!fails);
    }
});

test('checked kernel failures restart exact JS without regressing proven progress', () => {
    const original=run('WebAssembly');
    let used=0n, calls=0;
    const memory=new WebAssembly.Memory({initial:1});
    context.mockWasm={Instance:class {
        constructor(){this.exports={memory,input:()=>0,init:()=>0,
            work:()=>used,count:()=>42n,step:()=>{used++;return ++calls===1?0:-1;}};}
    }};
    install();
    try{
        context.WebAssembly=context.mockWasm;
        const backend=run(`ordinal_walk_compiled_counter([1,1],[1,3],15,3,()=>({
            step:()=>({done:false,used:1,countedSteps:10n})
        }))`);
        assert.equal(backend.step(1).countedSteps,42n);
        assert.equal(backend.step(1).countedSteps,42n);
        assert.equal(backend.compiled,false);
        assert.equal(backend.step(1).countedSteps,42n);
    }finally{context.WebAssembly=original;install(false);}
});

test('compiled +N selection matches the exact JS selector across ranks and cap boundaries', () => {
    const w = new WebAssembly.Instance(compiledModule).exports;
    const select = (rem, base, rank) => {
        const input = new Int32Array(w.memory.buffer, w.input(), 36);
        input.fill(0); input.set([1,1], 0); input.set([1,3], 18);
        assert.equal(w.init_advance(2, 2, rem, base, BigInt(rank), 1), 0, `init ${rem}/${base}/${rank}`);
        let status;
        do { status = w.advance_step(100000); } while (status === 0);
        if (status === 1) {
            const out = new Int32Array(w.memory.buffer, w.advance_out(), 19);
            return { ok: true, seq: Array.from(out.slice(1, 1 + out[0])).join(',') };
        }
        assert.equal(status, 2, `status ${rem}/${base}/${rank}`);
        return { ok: false, cap: w.advance_cap() };
    };
    for (const base of [2, 3]) {
        for (let rem = 6; rem <= 10; rem++) {
            const total = count(w, [1,1], [1,3], rem, base);
            for (const rank of [1, 2, 3, 5, 17, Number(total/3n), Number(total/2n), Number(total)-1,
                                Number(total), Number(total)+1, Number(total)*3+7]) {
                const got = select(rem, base, rank);
                const reference = run(`ordinal_walk_advance_steps('1,1','${rank}',${rem},${base})`);
                if (reference.status === 'ok') {
                    assert.equal(got.ok, true, `${rem}/${base}/${rank} should materialize`);
                    assert.equal(got.seq, reference.result, `${rem}/${base}/${rank}`);
                } else {
                    assert.equal(reference.status, 'exceeds_cap', `${rem}/${base}/${rank} js status`);
                    assert.equal(got.ok, false, `${rem}/${base}/${rank} should cap`);
                    assert.equal(got.cap, reference.stepsToCap, `${rem}/${base}/${rank} cap`);
                }
            }
        }
    }
    // Heavy ranks verified against the JS engine during development; the
    // expected sequences are pinned to keep the suite fast.
    assert.equal(select(12, 3, 5000000).seq, '1,2,4,7,10,12,15,13,9,11,8,7');
    assert.equal(select(12, 3, 12254591).seq, '1,2,4,7,11,15,19,22,26,30,34,37');
    assert.equal(select(12, 3, 12254592).seq, '1,3');
    assert.equal(select(12, 3, 12254593).cap, 12254592n);
    assert.equal(select(15, 3, 1000000).seq, '1,2,4,5,3,5,5,3,2,4,3,4,3,3,3');
    assert.equal(select(15, 3, 100000000).seq, '1,2,4,7,6,7,9,7,5,6,4,2,4,6,4');
});

test('parallel worker pool counts and selects exactly', async () => {
    const vm = require('node:vm');
    const source = run('ordinal_walk_worker_source()');
    class ShimWorker {
        constructor() {
            const self = { onmessage: null };
            const sandbox = vm.createContext({
                self,
                // Worker -> engine replies go to the engine's handler.
                postMessage: m => queueMicrotask(() => { if (this.onmessage) this.onmessage({ data: m }) }),
                WebAssembly,
            });
            vm.runInContext(source, sandbox);
            this.deliver = m => queueMicrotask(() => { if (self.onmessage) self.onmessage({ data: m }) });
        }
        postMessage(m) { this.deliver(m); }
        terminate() { this.terminated = true; }
    }
    install();
    context.kernelBytes = moduleBytes.buffer.slice(moduleBytes.byteOffset, moduleBytes.byteOffset + moduleBytes.byteLength);
    context.ShimWorker = ShimWorker;
    run('ordinal_walk_kernel_bytes = kernelBytes; ordinal_walk_worker_ctor = ShimWorker');
    try {
        // Exact 13-term full count through the pool.
        const counter = run(`ordinal_walk_parallel_counter([1,1],[1,3],13,3,()=>null)`);
        assert.ok(counter, 'pool counter dispatches');
        assert.match(counter.engine, /^compiled ×\d+$/);
        let tick;
        do { tick = counter.step(); await new Promise(r => setImmediate(r)); } while (!tick.done);
        assert.equal(tick.result.steps, 81367755n, '13-term pool count');
        counter.dispose();

        // Rank selection across a piece boundary: rank = exact count of the
        // first depth-1 child [1,1 -> pre], a prefix boundary of the deep split.
        const w = new WebAssembly.Instance(compiledModule).exports;
        const pre = [1,2,4,7,11,15,19,22,26,30,34,37];
        const boundary = count(w, [1,1], pre, 13, 3);
        const suffix = run(`ordinal_walk_count_steps('${pre.join(',')}', '1,3', 13, 3)`);
        assert.equal(suffix.status, 'ok');
        assert.equal(boundary, 81367755n - suffix.steps, 'partition sanity');
        const advancer = run(`ordinal_walk_parallel_advancer([1,1],[1,3],13,3,${boundary}n,()=>null)`);
        assert.ok(advancer, 'pool advancer dispatches at the boundary rank');
        do { tick = advancer.step(); await new Promise(r => setImmediate(r)); } while (!tick.done);
        // Reference: the single-threaded kernel selector, itself verified
        // against the JS engine across ranks and cap boundaries above.
        const input = new Int32Array(w.memory.buffer, w.input(), 36);
        input.fill(0); input.set([1,1], 0); input.set([1,3], 18);
        assert.equal(w.init_advance(2, 2, 13, 3, boundary, 1), 0);
        let status;
        do { status = w.advance_step(400000); } while (status === 0);
        assert.equal(status, 1);
        const out = new Int32Array(w.memory.buffer, w.advance_out(), 19);
        const expected = Array.from(out.slice(1, 1 + out[0])).join(',');
        assert.equal(tick.result.result, expected, 'boundary-rank redirect lands on the right sequence');
        advancer.dispose();
    } finally {
        run('ordinal_walk_worker_ctor = null; ordinal_walk_kernel_bytes = null');
        install(false);
    }
});

test('parallel engine falls back to the exact JS engine when workers die', async () => {
    install();
    context.kernelBytes = moduleBytes.buffer.slice(moduleBytes.byteOffset, moduleBytes.byteOffset + moduleBytes.byteLength);
    context.DeadWorker = class {
        constructor() {}
        postMessage(m) { if (m.kind === 'init') queueMicrotask(() => this.onerror()); }
        terminate() {}
    };
    run('ordinal_walk_kernel_bytes = kernelBytes; ordinal_walk_worker_ctor = DeadWorker');
    try {
        const counter = run(`ordinal_walk_parallel_counter([1,1],[1,3],13,3,()=>({
            step: () => ({ done: false, used: 0, countedSteps: 0n }),
        }))`);
        assert.ok(counter, 'pool counter is created');
        let tick = counter.step();
        assert.equal(tick.done, false, 'first slice starts the pool');
        await new Promise(r => setImmediate(r));
        tick = counter.step();
        assert.equal(counter.engine, 'JavaScript', 'dead workers swap in the JS engine');
        assert.ok(tick.countedSteps >= 0n);
        counter.dispose();
    } finally {
        run('ordinal_walk_worker_ctor = null; ordinal_walk_kernel_bytes = null');
        install(false);
    }
});

test('advance mode UI dispatches the compiled selector and renders the sequence', async () => {
    install();
    try {
        for (const [id, value] of Object.entries({
            compare_start: '1,1', compare_steps: '1000000',
            compare_max_terms: '15', compare_base: '3', compare_speed: '1',
        })) element(id).value = value;
        run(`ordinal_compare_set_mode('advance'); ordinal_compare_run()`);
        const deadline = Date.now() + 15000;
        while (Date.now() < deadline) {
            const html = element('compare_result').innerHTML;
            if (html.includes('compare-result-steps')) break;
            await new Promise(r => setTimeout(r, 25));
        }
        const html = element('compare_result').innerHTML;
        assert.match(html, /compare-result-steps/);
        assert.match(html, /1,2,4,5,3,5,5,3,2,4,3,4,3,3,3/);
        assert.match(html, /After \+1,000,000 steps/);
    } finally {
        run('ordinal_compare_cancel(false)');
        install(false);
        run(`ordinal_compare_set_mode('count')`);
    }
});
