// +N steps probe at the confirmed hard settings, mirroring the Compare tab's
// advance dispatch (compiled kernel first, exact JS fallback unchanged).
// node scripts/probe-advance.cjs [steps] [terms] [base] [--js] [--pool]
//   default: compiled kernel (single-threaded in Node)
//   --pool:  the parallel worker pool, driven through an in-process Worker shim
//   --js:    the original pure-JS selector for comparison
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { performance } = require('node:perf_hooks');
const { run, context } = require('../tests/helpers/compare-app.cjs');
context.performance = performance;
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const steps = args[0] || '100000000';
const terms = Number(args[1] || 15);
const base = Number(args[2] || 3);
const useJs = process.argv.includes('--js');
const usePool = process.argv.includes('--pool');
context.benchmarkModule = new WebAssembly.Module(fs.readFileSync(path.join(__dirname, '../native/compare-count.wasm')));
run('ordinal_walk_kernel_module = benchmarkModule');
if (usePool) {
    const moduleBytes = fs.readFileSync(path.join(__dirname, '../native/compare-count.wasm'));
    const source = run('ordinal_walk_worker_source()');
    class ShimWorker {
        constructor() {
            const self = { onmessage: null };
            const sandbox = vm.createContext({
                self,
                postMessage: m => queueMicrotask(() => { if (this.onmessage) this.onmessage({ data: m }) }),
                WebAssembly,
            });
            vm.runInContext(source, sandbox);
            this.deliver = m => queueMicrotask(() => { if (self.onmessage) self.onmessage({ data: m }) });
        }
        postMessage(m) { this.deliver(m); }
        terminate() {}
    }
    context.kernelBytes = moduleBytes.buffer.slice(moduleBytes.byteOffset, moduleBytes.byteOffset + moduleBytes.byteLength);
    context.ShimWorker = ShimWorker;
    run('ordinal_walk_kernel_bytes = kernelBytes; ordinal_walk_worker_ctor = ShimWorker');
}
(async () => {
    const start = performance.now();
    const worker = useJs
        ? run(`ordinal_walk_create_advancer('1,1','${steps}',${terms},${base})`)
        : run(`ordinal_walk_create_compiled_advancer('1,1','${steps}',${terms},${base},null,ordinal_walk_create_advancer)`)
            || run(`ordinal_walk_create_advancer('1,1','${steps}',${terms},${base})`);
    const deadline = start + (useJs ? 5000 : 60000);
    let tick;
    do {
        tick = worker.step(1e9, deadline);
        if (performance.now() >= deadline) break;
        await new Promise(r => setImmediate(r));
    } while (!tick.done);
    const elapsed = performance.now() - start;
    const counted = tick.countedSteps ?? 0n;
    console.log(`advance +${steps}, ${terms} terms, base ${base}: engine=${worker.engine} done=${tick.done} counted=${counted} in ${elapsed.toFixed(0)} ms`);
    if (elapsed > 0) console.log(`${(Number(counted) * 1000 / elapsed).toLocaleString('en-US', { maximumFractionDigits: 0 })} steps/s`);
    if (tick.done && tick.result) console.log(`result=${JSON.stringify(tick.result, (k, v) => typeof v === 'bigint' ? String(v) : v).slice(0, 200)}`);
    if (typeof worker.dispose === 'function') worker.dispose();
})();
