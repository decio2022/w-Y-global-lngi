// Y (1-Y) expansion uses dimension 1, not the ω-Y dimension 1,0.
// Keep this engine independent from ω-Y optimizations, caches and WASM.
const TRUE_Y_CAP = Object.freeze([1, 10])
// Computational safety limits are separate from the user's mathematical limits.
const TRUE_Y_WORK_LIMIT = 200000
function true_y_cap(maxSum = null) { return maxSum === null ? TRUE_Y_CAP : [1, maxSum - 1] }
function true_y_limit(value) {
    if (value === Infinity || /^(?:infinity|inf|∞)$/i.test(String(value).trim())) return Infinity
    const n = Number(value)
    return String(value).trim() !== "" && Number.isSafeInteger(n) && n >= 2 ? n : null
}

function true_y_raw(seq, n) {
    const result = Y_Sequence.fs(seq, n, "1")
    const arr = result === "" ? [] : result.split(",").map(Number)
    if (arr.some(x => !Number.isSafeInteger(x) || x <= 0)) throw new Error("Y expansion exceeds safe integer precision.")
    return arr
}
function true_y_standard(arr) {
    if (arr.length < 2 || arr[0] !== 1 || arr.some(x => !Number.isSafeInteger(x) || x <= 0)) return false
    if (arr.length === 2) return true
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
    const next = true_y_maximize(arr.concat([1]), base, max, maxSum).split(",").map(Number)
    if (next.length > TRUE_Y_WORK_LIMIT || next.some(x => !Number.isSafeInteger(x)))
        throw new Error("Y result exceeds the supported term limit.")
    if (Y_Sequence.cmp(next, arr) <= 0 || !true_y_standard(next)) throw new Error("Could not safely advance the Y walk.")
    return next
}
// Deliberately incremental. Exact steps are never estimated; cancellation and
// browser yielding happen between +1 operations. No ω-Y bulk results are reused.
function true_y_create_worker(mode, start, targetOrSteps, max, base, maxSum = null, collectSteps = false) {
    const settings = true_y_settings(max, base, maxSum === null ? "normal" : "sum", maxSum)
    const parsed = settings.ok ? true_y_parse_notation(start, maxSum) : { ok: false, reason: settings.reason }
    const target = mode === "count" ? (settings.ok ? true_y_parse_notation(targetOrSteps, maxSum) : parsed) : ordinal_walk_parse_steps(targetOrSteps)
    let result = null, steps = 0n, current = parsed.ok ? parsed.arr : null
    if (!settings.ok || !parsed.ok || !target.ok) result = { status: "error", message: !settings.ok ? settings.reason : !parsed.ok ? parsed.reason : mode === "count" ? target.reason : "Enter a non-negative integer step count." }
    else if (mode === "count" && Y_Sequence.cmp(parsed.arr, target.arr) > 0) result = { status: "error", message: "Target must not be below Start." }
    const requested = mode === "advance" && target.ok ? target.steps : null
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
    return { step(budget = Infinity, deadline = Infinity) {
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
}
