// Optional compiled kernel for the expensive full 1,1 -> 1,3 count and for
// exact +N step selection from 1,1. Failure to fetch/compile it never
// prevents the ordinary exact JS engine.
let ordinal_walk_kernel_module = null
let ordinal_walk_kernel_bytes = null
const ordinal_walk_kernel_ready = (async () => {
    if (typeof WebAssembly === "undefined" || typeof fetch !== "function" ||
        typeof document === "undefined" || !document.currentScript) return false
    try {
        const url = new URL("native/compare-count.wasm", document.currentScript.src)
        const response = await fetch(url)
        if (!response.ok) return false
        // arrayBuffer also works on hosts that don't serve application/wasm.
        const bytes = await response.arrayBuffer()
        ordinal_walk_kernel_bytes = bytes
        ordinal_walk_kernel_module = await WebAssembly.compile(bytes)
        return true
    } catch (_) { return false }
})()

// Injectable so tests can drive the worker pool in-process.
let ordinal_walk_worker_ctor = null
if (typeof Worker === "function") ordinal_walk_worker_ctor = Worker

function ordinal_walk_kernel_envelope(maxTerms, base) {
    return !!ordinal_walk_kernel_module && maxTerms >= 10 && maxTerms <= 15 &&
        (base === 2 || base === 3)
}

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
        get engine() { return js ? "JavaScript" : "compiled" },
        get workBudgetScale() { return 512 },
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
            return { done, used, work: used, val: done ? lowerBound : null, countedSteps: lowerBound }
        },
    }
}

// Exact +N step selection in the compiled kernel. The kernel derives the
// ordered children of each interval exactly like the JS engine, skips
// children whose count lies below the requested rank, and materializes the
// sequence at that rank.
function ordinal_walk_compiled_advancer(lo, hi, rem, base, steps, fallback) {
    if (!ordinal_walk_kernel_envelope(rem, base) || lo.join(",") !== "1,1") return null
    if (typeof steps !== "bigint" || steps <= 0n || steps > 0x7fffffffffffffffn) return null
    let kernel
    try {
        kernel = new WebAssembly.Instance(ordinal_walk_kernel_module).exports
        const input = new Int32Array(kernel.memory.buffer, kernel.input(), 36)
        input.fill(0)
        input.set(lo)
        input.set(hi, 18)
        if (kernel.init_advance(lo.length, hi.length, rem, base, steps, 1) < 0) return null
    } catch (_) { return null }
    let done = false, lowerBound = 0n, js = null, result = null
    return {
        get compiled() { return !js },
        get engine() { return js ? "JavaScript" : "compiled" },
        get workBudgetScale() { return 512 },
        step(budget = Infinity, deadline = Infinity) {
            let used = 0
            if (js) {
                const tick = js.step(budget, deadline)
                return { ...tick, countedSteps: tick.countedSteps > lowerBound ? tick.countedSteps : lowerBound }
            }
            while (!done && used < budget && ordinal_walk_now() < deadline) {
                const count = Math.min(4096, Math.ceil(budget - used))
                let status
                try {
                    const before = kernel.work()
                    status = kernel.advance_step(count)
                    used += Number(kernel.work() - before)
                } catch (_) { status = -1 }
                if (status < 0) {
                    js = fallback()
                    kernel = null
                    return { done: false, used, countedSteps: lowerBound }
                }
                if (status === 1) {
                    const out = new Int32Array(kernel.memory.buffer, kernel.advance_out(), 19)
                    const seq = Array.from(out.slice(1, 1 + out[0])).join(",")
                    result = { status: "ok", start: lo.join(","), result: seq, steps, maxTerms: rem, base }
                    done = true
                } else if (status === 2) {
                    result = {
                        status: "exceeds_cap", start: lo.join(","), result: "1,3", steps,
                        stepsToCap: kernel.advance_cap(), maxTerms: rem, base,
                    }
                    done = true
                }
                lowerBound = kernel.advance_count()
            }
            const counted = done
                ? (result.status === "ok" ? steps : result.stepsToCap)
                : lowerBound
            return { done, used, work: used, val: null, result, countedSteps: counted }
        },
    }
}

// ---- parallel worker pool ----
// The exact interval partition is split into ordered pieces on the main
// thread; workers count pieces independently and the exact total is their
// BigInt sum. +N selection dispatches a rank-selection job for the one piece
// containing the requested step. Every worker runs the same checked kernel;
// any failure falls back to the exact JS engine with the proven lower bound.

const ORDINAL_WALK_WORKER_SOURCE = [
    "let kernel = null",
    "self.onmessage = async event => {",
    "    const m = event.data",
    "    if (m.kind === 'init') {",
    "        try {",
    "            const mod = await WebAssembly.compile(m.bytes)",
    "            kernel = new WebAssembly.Instance(mod).exports",
    "            postMessage({ kind: 'ready' })",
    "        } catch (_) { postMessage({ kind: 'dead' }) }",
    "        return",
    "    }",
    "    if (!kernel) { postMessage({ kind: 'dead' }); return }",
    "    if (m.kind === 'count') {",
    "        try {",
    "            const input = new Int32Array(kernel.memory.buffer, kernel.input(), 36)",
    "            input.fill(0)",
    "            input.set(m.lo, 0)",
    "            input.set(m.hi, 18)",
    "            if (kernel.init(m.lo.length, m.hi.length, m.rem, m.base, m.incl ? 1 : 0) < 0) {",
    "                postMessage({ kind: 'done', id: m.id, failed: true })",
    "                return",
    "            }",
    "            let lastTick = Date.now()",
    "            for (;;) {",
    "                const status = kernel.step(16384)",
    "                const now = Date.now()",
    "                if (now - lastTick > 40) {",
    "                    postMessage({ kind: 'progress', id: m.id, counted: kernel.count() })",
    "                    lastTick = now",
    "                }",
    "                if (status !== 0) {",
    "                    postMessage({ kind: 'done', id: m.id, failed: status < 0,",
    "                        count: status === 1 ? kernel.count() : null })",
    "                    return",
    "                }",
    "            }",
    "        } catch (_) { postMessage({ kind: 'done', id: m.id, failed: true }) }",
    "        return",
    "    }",
    "    if (m.kind === 'select') {",
    "        try {",
    "            const input = new Int32Array(kernel.memory.buffer, kernel.input(), 36)",
    "            input.fill(0)",
    "            input.set(m.lo, 0)",
    "            input.set(m.hi, 18)",
    "            if (kernel.init_advance(m.lo.length, m.hi.length, m.rem, m.base, m.rank, m.incl ? 1 : 0) < 0) {",
    "                postMessage({ kind: 'done', id: m.id, failed: true })",
    "                return",
    "            }",
    "            let lastTick = Date.now()",
    "            for (;;) {",
    "                const status = kernel.advance_step(16384)",
    "                const now = Date.now()",
    "                if (now - lastTick > 40) {",
    "                    postMessage({ kind: 'progress', id: m.id, counted: kernel.advance_count() })",
    "                    lastTick = now",
    "                }",
    "                if (status !== 0) {",
    "                    if (status === 1) {",
    "                        const out = new Int32Array(kernel.memory.buffer, kernel.advance_out(), 19)",
    "                        postMessage({ kind: 'done', id: m.id, failed: false,",
    "                            sequence: Array.from(out.slice(1, 1 + out[0])).join(',') })",
    "                    } else if (status === 2) {",
    "                        postMessage({ kind: 'done', id: m.id, failed: false,",
    "                            cap: kernel.advance_cap(), sequence: null })",
    "                    } else {",
    "                        postMessage({ kind: 'done', id: m.id, failed: true })",
    "                    }",
    "                    return",
    "                }",
    "            }",
    "        } catch (_) { postMessage({ kind: 'done', id: m.id, failed: true }) }",
    "        return",
    "    }",
    "}",
].join("\n")

// Structural, ordered partition of the root interval into ordered pieces via
// the kernel's own child derivation. Pieces form the same exact partition the
// counting DFS uses, so their counts sum exactly to the root count.
function ordinal_walk_split_pieces(startArr, hiArr, maxTerms, base, targetPieces) {
    try {
        const kernel = new WebAssembly.Instance(ordinal_walk_kernel_module).exports
        const input = new Int32Array(kernel.memory.buffer, kernel.input(), 36)
        let level = [{ lo: startArr.slice(), hi: hiArr.slice(), incl: 1 }]
        for (let depth = 0; depth < 26 && level.length < targetPieces; depth++) {
            let grew = false
            const next = []
            for (const piece of level) {
                input.fill(0)
                input.set(piece.lo, 0)
                input.set(piece.hi, 18)
                const n = kernel.children(piece.lo.length, piece.hi.length, maxTerms, base, piece.incl)
                if (n <= 0) {
                    next.push(piece)
                    continue
                }
                const loA = new Int32Array(kernel.memory.buffer, kernel.childlo(), 4 * 19)
                const hiA = new Int32Array(kernel.memory.buffer, kernel.childhi(), 4 * 19)
                const inclA = new Int8Array(kernel.memory.buffer, kernel.childincl(), 4)
                for (let i = 0; i < n; i++) {
                    next.push({
                        lo: Array.from(loA.slice(i * 19 + 1, i * 19 + 1 + loA[i * 19])),
                        hi: Array.from(hiA.slice(i * 19 + 1, i * 19 + 1 + hiA[i * 19])),
                        incl: inclA[i],
                    })
                }
                grew = true
            }
            level = next
            if (!grew) break
        }
        return level.length >= 2 ? level : null
    } catch (_) { return null }
}

function ordinal_walk_parallel_engine(mode, startArr, hiArr, maxTerms, base, steps) {
    if (!ordinal_walk_kernel_module || !ordinal_walk_kernel_bytes ||
        !ordinal_walk_worker_ctor || maxTerms < 10 || maxTerms > 15 || base !== 3) return null
    if (startArr.join(",") !== "1,1" || hiArr.join(",") !== "1,3") return null
    if (mode === "advance" &&
        (typeof steps !== "bigint" || steps <= 0n || steps > 0x7fffffffffffffffn)) return null
    const hardware = (typeof navigator === "object" && navigator &&
        Number(navigator.hardwareConcurrency)) || 2
    // Each worker instance reserves ~65 MiB of fixed linear memory; four
    // workers already clear the 100M accounted-steps/s target with margin.
    const workerCount = Math.max(2, Math.min(4, Math.floor(hardware) || 2))
    const pieceTarget = maxTerms >= 15 ? 4096 : (maxTerms >= 14 ? 1536 : 512)
    const pieces = ordinal_walk_split_pieces(startArr, hiArr, maxTerms, base, pieceTarget)
    if (!pieces) return null

    let workers = [], idle = [], failed = false
    const counts = new Array(pieces.length).fill(null)
    const progress = new Array(pieces.length).fill(0n)
    const jobs = []
    let nextPiece = 0
    let frontier = 0
    let orderedPrefix = 0n
    let targetPiece = -1
    let targetRank = null
    let selectSent = false
    let selectDone = false
    let selectSequence = null
    let disposed = false
    let readyWorkers = 0

    function dispose() {
        if (disposed) return
        disposed = true
        for (const w of workers) {
            try { w.terminate() } catch (_) {}
        }
        workers = []
    }

    for (let i = 0; i < workerCount; i++) {
        let worker
        try {
            if (typeof Blob === "function" && typeof URL !== "undefined" &&
                typeof URL.createObjectURL === "function") {
                const blob = new Blob([ORDINAL_WALK_WORKER_SOURCE], { type: "text/javascript" })
                worker = new ordinal_walk_worker_ctor(URL.createObjectURL(blob))
            } else {
                // Custom injectors (tests, embedded runtimes) get the source.
                worker = new ordinal_walk_worker_ctor(ORDINAL_WALK_WORKER_SOURCE)
            }
        } catch (_) {
            failed = true
            break
        }
        worker.poolIndex = i
        worker.inbox = []
        worker.onmessage = event => { worker.inbox.push(event.data) }
        worker.onerror = () => { worker.inbox.push({ kind: "dead" }) }
        try {
            worker.postMessage({ kind: "init", bytes: ordinal_walk_kernel_bytes.slice(0) })
        } catch (_) {
            failed = true
            try { worker.terminate() } catch (_) {}
            break
        }
        workers.push(worker)
    }
    if (failed || workers.length === 0) {
        dispose()
        return null
    }

    function beginPiece(worker) {
        if (nextPiece >= pieces.length) return
        if (mode === "advance" && targetPiece >= 0) return
        const piece = pieces[nextPiece]
        const id = nextPiece++
        worker.current = id
        worker.postMessage({
            kind: "count",
            id, lo: piece.lo, hi: piece.hi, rem: maxTerms, base, incl: piece.incl,
        })
    }

    function beginSelect(worker) {
        const piece = pieces[targetPiece]
        selectSent = true
        worker.current = "select"
        worker.postMessage({
            kind: "select", id: "select", lo: piece.lo, hi: piece.hi,
            rem: maxTerms, base, rank: targetRank, incl: piece.incl,
        })
    }

    function recordCount() {
        // Advance the ordered frontier; detect the piece containing the rank.
        while (frontier < pieces.length && counts[frontier] !== null) {
            const before = orderedPrefix
            orderedPrefix += counts[frontier]
            if (mode === "advance" && targetPiece < 0 && steps !== null && orderedPrefix >= steps) {
                targetPiece = frontier
                targetRank = steps - before
                if (targetRank <= 0n) {
                    // The rank lands exactly on a piece boundary: the target
                    // sequence is the last one of the previous piece.
                    targetPiece -= 1
                    targetRank = counts[targetPiece]
                }
            }
            frontier++
        }
        if (mode === "advance" && targetPiece < 0 && steps !== null &&
            frontier >= pieces.length && orderedPrefix < steps) {
            // Every piece is below the requested rank: the walk caps first.
            selectDone = true
            selectSequence = null
            targetPiece = pieces.length
        }
    }

    function drain(worker) {
        const inbox = worker.inbox
        worker.inbox = []
        for (const msg of inbox) {
            if (msg.kind === "ready") {
                readyWorkers++
                idle.push(worker)
            } else if (msg.kind === "dead") {
                failed = true
            } else if (msg.kind === "progress") {
                if (typeof msg.id === "number" && counts[msg.id] === null) {
                    progress[msg.id] = msg.counted
                }
            } else if (msg.kind === "done") {
                worker.current = null
                if (msg.failed) {
                    failed = true
                    continue
                }
                if (msg.id === "select") {
                    selectDone = true
                    selectSequence = msg.sequence
                    continue
                }
                counts[msg.id] = msg.count
                progress[msg.id] = msg.count
                recordCount(msg.id)
                idle.push(worker)
            }
        }
    }

    return {
        get compiled() { return true },
        get workerCount() { return workers.length },
        get pieceCount() { return pieces.length },
        dispose,
        step() {
            if (disposed) return { done: true, used: 0, countedSteps: 0n }
            for (const w of workers) drain(w)
            if (failed) {
                dispose()
                return { done: false, used: 0, failed: true, countedSteps: 0n }
            }
            for (const w of workers) {
                if (!idle.includes(w)) continue
                if (mode === "advance" && targetPiece >= 0 && !selectSent && !selectDone) {
                    beginSelect(w)
                } else if (mode === "count" || targetPiece < 0) {
                    beginPiece(w)
                }
            }
            // Exact accounted progress.
            let counted = 0n
            const limit = mode === "advance" && targetPiece >= 0 ? targetPiece : frontier
            for (let i = 0; i < limit; i++) {
                counted += counts[i] !== null ? counts[i] : progress[i]
            }
            if (mode === "advance" && targetPiece >= 0 && !selectDone) counted = orderedPrefix
            let result = null
            let done = false
            if (mode === "count") {
                if (completedCount() === pieces.length) {
                    let total = 0n
                    for (const c of counts) total += c
                    done = true
                    result = {
                        status: "ok", steps: total, start: startArr.join(","),
                        target: hiArr.join(","), effectiveTarget: hiArr.join(","),
                        skippedTarget: false, maxTerms, base,
                    }
                }
            } else if (selectDone) {
                done = true
                if (selectSequence !== null) {
                    result = {
                        status: "ok", start: startArr.join(","), result: selectSequence,
                        steps, maxTerms, base,
                    }
                } else {
                    result = {
                        status: "exceeds_cap", start: startArr.join(","), result: "1,3",
                        steps, stepsToCap: orderedPrefix, maxTerms, base,
                    }
                }
            }
            return { done, used: 0, result, countedSteps: counted }
        },
    }

    function completedCount() {
        let n = 0
        for (const c of counts) if (c !== null) n++
        return n
    }
}

function ordinal_walk_parallel_counter(lo, hi, rem, base, fallback) {
    if (rem < 13 || base !== 3 || lo.join(",") !== "1,1" || hi.join(",") !== "1,3") return null
    const engine = ordinal_walk_parallel_engine("count", lo, hi, rem, base, null)
    if (!engine) return null
    let js = null
    return {
        get compiled() { return !js },
        get engine() { return js ? "JavaScript" : `compiled ×${engine.workerCount}` },
        get workBudgetScale() { return 512 },
        dispose() { engine.dispose() },
        step(budget = Infinity, deadline = Infinity) {
            if (js) return js.step(budget, deadline)
            const tick = engine.step()
            if (tick.failed) {
                js = fallback()
                return { done: false, used: 0, countedSteps: 0n }
            }
            return tick
        },
    }
}

function ordinal_walk_parallel_advancer(lo, hi, rem, base, steps, fallback) {
    if (rem < 13 || base !== 3 || lo.join(",") !== "1,1" || hi.join(",") !== "1,3") return null
    if (typeof steps !== "bigint" || steps < 30000000n) return null
    const engine = ordinal_walk_parallel_engine("advance", lo, hi, rem, base, steps)
    if (!engine) return null
    let js = null
    return {
        get compiled() { return !js },
        get engine() { return js ? "JavaScript" : `compiled ×${engine.workerCount}` },
        get workBudgetScale() { return 512 },
        dispose() { engine.dispose() },
        step(budget = Infinity, deadline = Infinity) {
            if (js) return js.step(budget, deadline)
            const tick = engine.step()
            if (tick.failed) {
                js = fallback()
                return { done: false, used: 0, countedSteps: 0n }
            }
            return tick
        },
    }
}

// ---- search.js entry points ----
// Mirrors of the pure-JS factories. search.js tries these first and falls
// back to the JS engine unchanged when they return null. `jsFactory` rebuilds
// the exact JS worker so any kernel failure swaps in arbitrary-precision JS
// with no observable difference in the result contract.
function ordinal_walk_seq_string_to_array(value) {
    if (typeof value !== "string") return null
    const parts = value.split(",")
    if (parts.length === 0 || parts.length > 18) return null
    const arr = []
    for (const part of parts) {
        const v = Number(part.trim())
        if (!Number.isFinite(v) || v < 0) return null
        arr.push(Math.floor(v))
    }
    return arr
}

function ordinal_walk_create_compiled_counter(startVal, targetVal, maxVal, baseVal, memo, jsFactory) {
    if (!ordinal_walk_kernel_module) return null
    const lo = ordinal_walk_seq_string_to_array(startVal)
    const hi = ordinal_walk_seq_string_to_array(targetVal)
    if (!lo || !hi) return null
    const rem = Math.floor(Number(maxVal))
    const base = Math.floor(Number(baseVal))
    const fallback = () => jsFactory(startVal, targetVal, maxVal, baseVal, memo)
    const parallel = ordinal_walk_parallel_counter(lo, hi, rem, base, fallback)
    if (parallel) return parallel
    return ordinal_walk_compiled_counter(lo, hi, rem, base, fallback)
}

function ordinal_walk_create_compiled_advancer(startVal, stepsVal, maxVal, baseVal, memo, jsFactory) {
    if (!ordinal_walk_kernel_module) return null
    const trimmed = String(stepsVal).trim()
    if (!/^\d+$/.test(trimmed)) return null
    let steps
    try { steps = BigInt(trimmed) } catch (_) { return null }
    if (steps <= 0n) return null
    const lo = ordinal_walk_seq_string_to_array(startVal)
    if (!lo) return null
    const rem = Math.floor(Number(maxVal))
    const base = Math.floor(Number(baseVal))
    const fallback = () => jsFactory(startVal, stepsVal, maxVal, baseVal, memo)
    const parallel = ordinal_walk_parallel_advancer(lo, [1, 3], rem, base, steps, fallback)
    if (parallel) return parallel
    return ordinal_walk_compiled_advancer(lo, [1, 3], rem, base, steps, fallback)
}

// Test/diagnostic accessor for the worker source (the pool normally wraps it
// in a Blob URL, which sandboxed test environments cannot read back).
function ordinal_walk_worker_source() { return ORDINAL_WALK_WORKER_SOURCE }
