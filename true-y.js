// Y (1-Y) expansion uses dimension 1, not the ω-Y dimension 1,0.
// Keep this engine independent from ω-Y optimizations, caches and WASM.
const TRUE_Y_CAP = Object.freeze([1, 100])
// Computational safety limits are separate from the user's mathematical limits.
const TRUE_Y_WORK_LIMIT = 200000
function true_y_cap(maxSum = null) { return maxSum === null ? TRUE_Y_CAP : [1, maxSum - 1] }
function true_y_limit(value) {
    if (value === Infinity || /^(?:infinity|inf|∞)$/i.test(String(value).trim())) return Infinity
    const n = Number(value)
    return String(value).trim() !== "" && Number.isSafeInteger(n) && n >= 2 ? n : null
}

// Separate bounded Y-only LRU caches. Results are copied because standardness
// checks edit their local expansion arrays. Exceptions are never cached.
let true_y_cache_enabled = true
const true_y_raw_cache = new Map(), true_y_standard_cache = new Map(), true_y_completed_walks = new Map()
function true_y_cache_put(cache, key, value, limit) {
    if (cache.has(key)) cache.delete(key)
    cache.set(key, value)
    if (cache.size > limit) cache.delete(cache.keys().next().value)
}
function true_y_clear_caches() { true_y_raw_cache.clear(); true_y_standard_cache.clear(); true_y_completed_walks.clear() }
function true_y_raw(seq, n) {
    const key = `${seq}|${n}`
    if (true_y_cache_enabled && true_y_raw_cache.has(key)) {
        const cached = true_y_raw_cache.get(key)
        true_y_raw_cache.delete(key); true_y_raw_cache.set(key, cached)
        return cached.slice()
    }
    const result = Y_Sequence.fs(seq, n, "1")
    const arr = result === "" ? [] : result.split(",").map(Number)
    if (arr.some(x => !Number.isSafeInteger(x) || x <= 0)) throw new Error("Y expansion exceeds safe integer precision.")
    if (true_y_cache_enabled && key.length <= 4096 && arr.length <= 512)
        true_y_cache_put(true_y_raw_cache, key, arr.slice(), 2048)
    return arr
}
function true_y_standard(arr) {
    if (arr.length < 2 || arr[0] !== 1 || arr.some(x => !Number.isSafeInteger(x) || x <= 0)) return false
    if (arr.length === 2) return true
    const key = arr.length <= 512 ? arr.join(",") : ""
    if (true_y_cache_enabled && key.length <= 4096 && key && true_y_standard_cache.has(key)) {
        const cached = true_y_standard_cache.get(key)
        true_y_standard_cache.delete(key); true_y_standard_cache.set(key, cached)
        return cached
    }
    const result = true_y_standard_uncached(arr)
    if (true_y_cache_enabled && key && key.length <= 4096) true_y_cache_put(true_y_standard_cache, key, result, 4096)
    return result
}
function true_y_standard_uncached(arr) {
    let seq = `1,${arr[1] + 1}`, check = 2, safe = 1
    while (check + safe - 1 < arr.length) {
        const expanded = true_y_raw(seq, safe + 1)
        const index = check + safe - 1
        if (expanded.length <= index || expanded[index] < arr[index]) return false
        if (expanded[index] !== arr[index]) {
            expanded[index] = arr[index] + 1
            seq = expanded.slice(0, index + 1).join(",")
            check += safe
            safe = 1
        } else safe++
    }
    return true
}
function true_y_parse(raw, maxSum = null) {
    const text = Array.isArray(raw) ? raw.join(",") : String(raw ?? "").trim()
    if (!/^\d+(\s*,\s*\d+)*$/.test(text)) return { ok: false, reason: "Enter comma-separated positive integers starting with 1." }
    const arr = text.split(",").map(Number)
    if (arr.length < 2 || arr[0] !== 1 || arr.some(x => !Number.isSafeInteger(x) || x < 1))
        return { ok: false, reason: "Enter at least two positive safe-integer terms starting with 1." }
    if (arr.length > TRUE_Y_WORK_LIMIT) return { ok: false, reason: "Y input exceeds the computation resource limit." }
    const cap = true_y_cap(maxSum)
    if (Y_Sequence.cmp(arr, cap) > 0) return { ok: false, reason: `Y walk limit is ${cap.join(",")}.` }
    if (maxSum !== null && ordinal_sequence_sum(arr) > BigInt(maxSum))
        return { ok: false, reason: `Sequence sum exceeds max sum ${maxSum}.` }
    try {
        if (!true_y_standard(arr)) return { ok: false, reason: "Not a standard Y sequence." }
    } catch (e) { return { ok: false, reason: e.message || "Unable to validate Y sequence." } }
    return { ok: true, arr, seq: arr.join(",") }
}
function true_y_parse_notation(raw, maxSum = null) {
    const text = String(raw ?? "").trim()
    if (!text.startsWith("(")) return true_y_parse(raw, maxSum)
    const bms = bms_to_wy(text)
    if (!bms.ok) return { ok: false, reason: "Enter a standard BMS sequence in the supported shared domain below 1,3." }
    return true_y_parse(bms.seq, maxSum)
}
function true_y_settings(max, base, mode = "normal", sum = null) {
    const m = true_y_limit(max), b = true_y_limit(base)
    if (m === null || b === null) return { ok: false, reason: "Maximum terms and Base must be at least 2, or infinity." }
    const maxSum = mode === "sum" ? Number(sum) : null
    if (maxSum !== null && (!Number.isSafeInteger(maxSum) || maxSum < 2))
        return { ok: false, reason: "Max sum must be a safe integer of at least 2." }
    return { ok: true, max: m, base: b, maxSum, cap: true_y_cap(maxSum) }
}
// Match the existing app's canonical indexing while using Y expansion.
function true_y_fs(seq, n) {
    if (n === 0 || Y_Sequence.isSuccessor(seq)) return seq.slice(0, seq.lastIndexOf(","))
    const skipped = Y_Sequence.cmp(seq, [1, 3]) <= 0 && ordinal_walk_is_skipped_tower(seq)
    const raw = true_y_raw(seq, skipped ? n - 1 : n)
    if (!skipped) raw.pop()
    return raw.join(",")
}
function true_y_maximize_terms(arr, max, cap = TRUE_Y_CAP) {
    if (arr.length <= max) return arr
    let carry = arr.slice(0, max)
    while (carry.length >= 2) {
        const candidate = carry.slice()
        candidate[candidate.length - 1]++
        if (Y_Sequence.cmp(candidate, cap) <= 0 && true_y_standard(candidate)) return candidate
        carry.pop()
    }
    return cap.slice()
}
function true_y_maximize_sum(arr, maxSum, cap) {
    if (ordinal_sequence_sum(arr) <= BigInt(maxSum)) return arr
    for (let len = arr.length - 1; len >= 2; len--) {
        const candidate = arr.slice(0, len)
        candidate[len - 1]++
        if (Number.isSafeInteger(candidate[len - 1]) && ordinal_sequence_sum(candidate) <= BigInt(maxSum) &&
            Y_Sequence.cmp(candidate, cap) <= 0 && true_y_standard(candidate)) return candidate
    }
    return cap.slice()
}
function true_y_maximize(seq, base, max, maxSum = null) {
    const cap = true_y_cap(maxSum)
    let cur = Array.isArray(seq) ? seq.join(",") : seq
    for (let iter = 0; iter < 64; iter++) {
        if (Y_Sequence.cmp(cur, cap) >= 0) return cap.join(",")
        let arr = cur.split(",").map(Number)
        arr = true_y_maximize_terms(arr, max, cap)
        if (maxSum !== null) arr = true_y_maximize_sum(arr, maxSum, cap)
        // The existing descent accepts an explicit FS function. Y standardness
        // and term carries above are separately checked with the Y expander.
        let calls = 0
        const guardedFS = (s, n) => {
            if (++calls > 2000) throw new Error("Y base maximization exceeded its resource limit.")
            return true_y_fs(s, n)
        }
        let next = base === Infinity ? arr.join(",") : maximizeordinal_base(arr.join(","), base, cap, guardedFS, true)
        let nextArr = true_y_maximize_terms(next.split(",").map(Number), max, cap)
        if (maxSum !== null) nextArr = true_y_maximize_sum(nextArr, maxSum, cap)
        next = nextArr.join(",")
        if (next === cur) return next
        if (Y_Sequence.cmp(next, cur) < 0) throw new Error("Y maximization failed to preserve order.")
        cur = next
    }
    throw new Error("Y maximization exceeded its work limit.")
}
function true_y_next(arr, max, base, maxSum = null) {
    const cap = true_y_cap(maxSum)
    if (Y_Sequence.cmp(arr, cap) >= 0) return cap.slice()
    const fast = ordinal_walk_high_prefix_interval(arr, 1n, max, base, cap, maxSum, "advance")
    if (fast) return fast.end
    const next = true_y_maximize(arr.concat([1]), base, max, maxSum).split(",").map(Number)
    if (next.length > TRUE_Y_WORK_LIMIT || next.some(x => !Number.isSafeInteger(x)))
        throw new Error("Y result exceeds the supported term limit.")
    if (Y_Sequence.cmp(next, arr) <= 0 || !true_y_standard(next)) throw new Error("Could not safely advance the Y walk.")
    return next
}
// Reuse only walks actually completed by the Y engine under identical limits.
// Entries are bounded and kept separate from the ω-Y caches and WASM.
function true_y_walk_cache_key(settings) { return `${settings.max}|${settings.base}|${settings.maxSum}` }
function true_y_remember_walk(settings, result) {
    const path = result && result.stepArray
    if (!true_y_cache_enabled || !Array.isArray(path) || path.length < 2 || path.length > 10001 ||
        (result.status !== "ok" && result.status !== "cap")) return
    let size = 0
    for (const seq of path) { size += seq.length; if (size > 500000) return }
    const key = `${true_y_walk_cache_key(settings)}|${path[0]}|${path[path.length - 1]}`
    const stored = path.slice(), positions = new Map(stored.map((s, i) => [s, i]))
    if (positions.size !== stored.length) return
    true_y_cache_put(true_y_completed_walks, key, { settings: true_y_walk_cache_key(settings), path: stored, positions }, 4)
}
function true_y_cached_worker(mode, parsed, target, settings, collectSteps) {
    if (!true_y_cache_enabled) return null
    const config = true_y_walk_cache_key(settings)
    const records = Array.from(true_y_completed_walks.entries()).reverse()
    for (const [key, record] of records) {
        if (record.settings !== config) continue
        const start = record.positions.get(parsed.seq)
        if (start === undefined) continue
        const path = record.path, available = path.length - 1 - start
        let end, status = "ok", requested = null
        if (mode === "advance") {
            requested = target.steps
            if (requested <= BigInt(available)) end = start + Number(requested)
            else if (path[path.length - 1] === settings.cap.join(",")) { end = path.length - 1; status = "cap" }
            else continue
        } else {
            let lo = start, hi = path.length
            while (lo < hi) {
                const mid = (lo + hi) >>> 1
                if (Y_Sequence.cmp(path[mid], target.arr) < 0) lo = mid + 1
                else hi = mid
            }
            if (lo >= path.length) continue
            end = lo
        }
        const steps = BigInt(end - start)
        const result = { status, start: parsed.seq, result: path[end], steps, requested,
            target: mode === "count" ? target.seq : null,
            skippedTarget: mode === "count" && Y_Sequence.cmp(path[end], target.arr) > 0 }
        if (collectSteps) result.stepArray = steps <= ORDINAL_COMPARE_COPY_ARRAY_MAX_STEPS &&
            (mode !== "advance" || requested <= ORDINAL_COMPARE_COPY_ARRAY_MAX_STEPS) ? path.slice(start, end + 1) : null
        true_y_completed_walks.delete(key); true_y_completed_walks.set(key, record)
        return { engine: "Y completed walk cache", step() {
            return { done: true, result, countedSteps: steps, current: result.result }
        } }
    }
    return null
}
function true_y_cache_worker(worker, settings, collectSteps) {
    if (!collectSteps) return worker
    let saved = false
    return { get engine() { return worker.engine }, step(budget, deadline) {
        const tick = worker.step(budget, deadline)
        if (tick.done && !saved) { saved = true; true_y_remember_walk(settings, tick.result) }
        return tick
    } }
}
// The hereditary index applies only to the common depth-word region strictly
// below 1,2,4: each upward change is one level, so Y and ω-Y have the same
// ordinary (one-dimensional) mountain and the same bounded hereditary digits.
// The index verifies canonical digits, the base cutoff and *every* intermediate
// term budget. Never use the higher-dimensional ω-Y cache or WASM here.
let true_y_direct_enabled = true
function true_y_direct_worker(mode, parsed, target, settings, collectSteps) {
    if (!true_y_direct_enabled || settings.maxSum !== null || !Number.isSafeInteger(settings.base) ||
        typeof ordinal_walk_make_hereditary_index !== "function" || parsed.arr.length > 4096 ||
        Y_Sequence.cmp(parsed.arr, [1, 2, 4]) >= 0) return null
    const index = ordinal_walk_make_hereditary_index(settings.base)
    if (!index) return null
    const from = index.rank(parsed.arr)
    if (from === null || !index.beforeEpsilon(from)) return null
    // Also enforce the index's output guard for every sequence we might emit.
    const maxTerms = Math.min(settings.max, ORDINAL_WALK_DIRECT_OUTPUT_LIMIT)
    if (parsed.arr.length > maxTerms) return null
    const requested = mode === "advance" ? target.steps : null
    let to = mode === "count" ? index.rank(target.arr) : from + requested
    if (mode === "count" && (target.arr.length > Math.min(maxTerms, 4096) ||
        Y_Sequence.cmp(target.arr, [1, 2, 4]) >= 0)) return null
    if (to === null || to < from) return null

    let contiguous = index.fits(to, maxTerms, from), total = to - from
    if (!contiguous) {
        // Below ε₀, boundedCumulative counts canonical hereditary words that
        // fit the term budget, rather than assuming every rank fits. Limit
        // synchronous index searches; all other cases use the exact fallback.
        if (!Number.isSafeInteger(maxTerms) || maxTerms > 64) return null
        const started = ordinal_walk_now(), maxQueries = 256
        let queries = 0
        const cumulative = n => {
            if (++queries > maxQueries || ordinal_walk_now() - started > 20) return null
            return index.boundedCumulative(n, maxTerms)
        }
        const lower = cumulative(from)
        if (lower === null) return null
        if (mode === "count") {
            if (!index.beforeEpsilon(to)) return null
            const upper = cumulative(to)
            if (upper === null) return null
            total = upper - lower
        } else if (requested === 0n) {
            to = from; total = 0n
        } else {
            const wanted = lower + requested
            let lo = from, hi = to
            for (;;) {
                if (!index.beforeEpsilon(hi) || hi >= ORDINAL_WALK_HEREDITARY_LIMIT) return null
                const count = cumulative(hi)
                if (count === null) return null
                if (count >= wanted) break
                lo = hi
                hi = from + (hi - from) * 2n
            }
            while (lo + 1n < hi) {
                const mid = (lo + hi) >> 1n, count = cumulative(mid)
                if (count === null) return null
                if (count >= wanted) hi = mid
                else lo = mid
            }
            to = hi; total = requested
        }
    }
    let finalSeq = mode === "count" ? target.seq : null
    if (mode === "advance") {
        const end = index.sequence(to)
        if (!end || end.length > maxTerms || Y_Sequence.cmp(end, [1, 2, 4]) >= 0) return null
        finalSeq = end.join(",")
        // Fail closed if an indexed endpoint is not a supported standard Y word.
        if (!true_y_parse(finalSeq).ok) return null
    }
    const arrayWanted = collectSteps && total <= ORDINAL_COMPARE_COPY_ARRAY_MAX_STEPS &&
        (mode !== "advance" || requested <= ORDINAL_COMPARE_COPY_ARRAY_MAX_STEPS)
    // A sparse rank interval would require excessive scanning to build the
    // user-requested array. Keep the incremental Y fallback for that case.
    if (arrayWanted && !contiguous && to - from > total * 16n + 4096n) return null
    const path = arrayWanted ? [parsed.seq] : null
    let doneSteps = 0n, rank = from, current = parsed.seq, result = null
    function finish() {
        result = { status: "ok", start: parsed.seq, result: finalSeq, steps: total, requested,
            target: mode === "count" ? target.seq : null, skippedTarget: false }
        if (collectSteps) result.stepArray = path
    }
    return { engine: contiguous ? "Y hereditary index" : "Y bounded hereditary index", step(budget = Infinity, deadline = Infinity) {
        let used = 0
        if (!result && !path) { doneSteps = total; current = finalSeq; finish() }
        try {
            while (!result && doneSteps < total && used < budget && ordinal_walk_now() < deadline) {
                rank++; used++
                if (rank > to) throw new Error("Y index could not reconstruct the requested walk.")
                if (!contiguous && index.size(rank) > BigInt(maxTerms)) continue
                const next = index.sequence(rank)
                if (!next) throw new Error("Y index output exceeds its resource limit.")
                current = next.join(","); path.push(current); doneSteps++
            }
            if (!result && doneSteps === total) {
                if (current !== finalSeq) throw new Error("Y index endpoint did not match the requested walk.")
                finish()
            }
        } catch (e) { result = { status: "error", message: e.message || "Y index calculation failed." } }
        return { done: !!result, result, countedSteps: doneSteps, current }
    } }
}
// The separated high-prefix block has the same hereditary suffix in both
// systems. Use the bounded proof from search.js, but keep Y results and paths
// independent of ω-Y's counters and caches.
function true_y_high_prefix_worker(mode, parsed, target, settings, collectSteps) {
    const requested = mode === "advance" ? target.steps : null
    const plan = ordinal_walk_high_prefix_interval(parsed.arr, mode === "advance" ? requested : target.arr,
        settings.max, settings.base, settings.cap, settings.maxSum, mode)
    if (!plan) return null
    const finalSeq = plan.end.join(","), total = plan.steps
    const path = collectSteps && total <= ORDINAL_COMPARE_COPY_ARRAY_MAX_STEPS ? [parsed.seq] : null
    let rank = plan.from, doneSteps = 0n, current = parsed.seq, result = null
    function finish() {
        result = { status: "ok", start: parsed.seq, result: finalSeq, steps: total, requested,
            target: mode === "count" ? target.seq : null, skippedTarget: false }
        if (collectSteps) result.stepArray = path
    }
    return { engine: "Y high-prefix hereditary suffix", step(budget = Infinity, deadline = Infinity) {
        let used = 0
        if (!result && !path) { doneSteps = total; current = finalSeq; finish() }
        try {
            while (!result && doneSteps < total && used < budget && ordinal_walk_now() < deadline) {
                rank++; used++
                if (rank > plan.to) throw new Error("Y index could not reconstruct the requested walk.")
                const next = ordinal_walk_high_prefix_value(plan, rank)
                if (!next) continue
                current = next.join(","); path.push(current); doneSteps++
            }
            if (!result && doneSteps === total) {
                if (current !== finalSeq) throw new Error("Y index endpoint did not match the requested walk.")
                finish()
            }
        } catch (e) { result = { status: "error", message: e.message || "Y index calculation failed." } }
        return { done: !!result, result, countedSteps: doneSteps, current }
    } }
}
// Exact incremental fallback for every case not covered by the index above.
function true_y_create_worker(mode, start, targetOrSteps, max, base, maxSum = null, collectSteps = false) {
    const settings = true_y_settings(max, base, maxSum === null ? "normal" : "sum", maxSum)
    const parsed = settings.ok ? true_y_parse_notation(start, maxSum) : { ok: false, reason: settings.reason }
    const target = mode === "count" ? (settings.ok ? true_y_parse_notation(targetOrSteps, maxSum) : parsed) : ordinal_walk_parse_steps(targetOrSteps)
    let result = null, steps = 0n, current = parsed.ok ? parsed.arr : null
    if (!settings.ok || !parsed.ok || !target.ok) result = { status: "error", message: !settings.ok ? settings.reason : !parsed.ok ? parsed.reason : mode === "count" ? target.reason : "Enter a non-negative integer step count." }
    else if (mode === "count" && Y_Sequence.cmp(parsed.arr, target.arr) > 0) result = { status: "error", message: "Target must not be below Start." }
    const requested = mode === "advance" && target.ok ? target.steps : null
    if (!result) {
        const cached = true_y_cached_worker(mode, parsed, target, settings, collectSteps)
        if (cached) return cached
        const high = true_y_high_prefix_worker(mode, parsed, target, settings, collectSteps)
        if (high) return true_y_cache_worker(high, settings, collectSteps)
        const direct = true_y_direct_worker(mode, parsed, target, settings, collectSteps)
        if (direct) return true_y_cache_worker(direct, settings, collectSteps)
    }
    // Record the actual Y walk while resolving it, never by replaying an ω-Y
    // enumerator. Match Compare's 100,000-step clipboard threshold.
    let path = collectSteps && !result && (mode !== "advance" || requested <= ORDINAL_COMPARE_COPY_ARRAY_MAX_STEPS)
        ? [parsed.seq] : null
    function finish(status) {
        result = { status, start: parsed.seq, result: current.join(","), steps,
            requested, target: mode === "count" ? target.seq : null,
            skippedTarget: mode === "count" && Y_Sequence.cmp(current, target.arr) > 0 }
        if (collectSteps) result.stepArray = path
    }
    const worker = { step(budget = Infinity, deadline = Infinity) {
        let used = 0
        try {
            while (!result && used < budget && ordinal_walk_now() < deadline) {
                if (mode === "advance" ? steps >= requested : Y_Sequence.cmp(current, target.arr) >= 0) { finish("ok"); break }
                if (Y_Sequence.cmp(current, settings.cap) >= 0) { finish("cap"); break }
                current = true_y_next(current, settings.max, settings.base, settings.maxSum)
                steps++; used++
                if (path) {
                    if (steps > ORDINAL_COMPARE_COPY_ARRAY_MAX_STEPS) path = null
                    else path.push(current.join(","))
                }
            }
            if (!result && (mode === "advance" ? steps >= requested : Y_Sequence.cmp(current, target.arr) >= 0)) finish("ok")
            else if (!result && Y_Sequence.cmp(current, settings.cap) >= 0) finish("cap")
        } catch (e) { result = { status: "error", message: e.message || "Y calculation failed." } }
        return { done: !!result, result, countedSteps: steps, current: current ? current.join(",") : "" }
    } }
    return true_y_cache_worker(worker, settings, collectSteps)
}
