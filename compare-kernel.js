// Optional compiled kernel for the expensive full 1,1 -> 1,3 count.
// Failure to fetch/compile it never prevents the ordinary exact JS engine.
let ordinal_walk_kernel_module = null
const ordinal_walk_kernel_ready = (async () => {
    if (typeof WebAssembly === "undefined" || typeof fetch !== "function" ||
        typeof document === "undefined" || !document.currentScript) return false
    try {
        const url = new URL("native/compare-count.wasm?v=saturated-1", document.currentScript.src)
        const response = await fetch(url)
        if (!response.ok) return false
        // arrayBuffer also works on hosts that don't serve application/wasm.
        ordinal_walk_kernel_module = await WebAssembly.compile(await response.arrayBuffer())
        return true
    } catch (_) { return false }
})()

function ordinal_walk_compiled_counter(lo, hi, rem, base, fallback) {
    // Deliberately restrict production dispatch to verified full-walk inputs.
    // Other endpoints, bases, term budgets and +N selection keep the JS engine.
    if (!ordinal_walk_kernel_module || rem < 10 || rem > 15 ||
        (base !== 2 && base !== 3) || lo.join(",") !== "1,1" || hi.join(",") !== "1,3") return null
    let kernel
    try {
        kernel = new WebAssembly.Instance(ordinal_walk_kernel_module).exports
        const input = new Int32Array(kernel.memory.buffer, kernel.input(), 36)
        input.set(lo)
        input.set(hi, 18)
        if (kernel.init(lo.length, hi.length, rem, base, 1) < 0) return null
    } catch (_) { return null }
    let done = false, lowerBound = 0n, js = null
    return {
        get compiled() { return !js },
        step(budget = Infinity, deadline = Infinity) {
            let used = 0
            if (js) {
                const tick = js.step(budget, deadline)
                return { ...tick, countedSteps: tick.countedSteps > lowerBound ? tick.countedSteps : lowerBound }
            }
            while (!done && used < budget && ordinal_walk_now() < deadline) {
                const count = Math.min(4096, Math.ceil(budget - used))
                let status, counted
                try {
                    const before = kernel.work()
                    status = kernel.step(count)
                    used += Number(kernel.work() - before)
                    counted = kernel.count()
                } catch (_) {
                    // A runtime trap also leaves the proven JS fallback usable.
                    status = -1
                }
                if (status < 0) {
                    // Checked integer overflow/resource limits restart with
                    // arbitrary-precision JS, never wrap or approximate.
                    js = fallback()
                    kernel = null
                    return { done: false, used, countedSteps: lowerBound }
                }
                lowerBound = counted
                done = status === 1
            }
            return { done, used, val: done ? lowerBound : null, countedSteps: lowerBound }
        },
    }
}
