// Y (1-Y) expansion uses dimension 1, not the ω-Y dimension 1,0.
// Keep this engine independent from ω-Y optimizations, caches and WASM.
const TRUE_Y_CAP = Object.freeze([1, 10])
const TRUE_Y_MAX_TERMS = 32
const TRUE_Y_MAX_BASE = 16
const TRUE_Y_MAX_VALUE = 1000000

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
function true_y_parse(raw) {
    const text = Array.isArray(raw) ? raw.join(",") : String(raw ?? "").trim()
    if (!/^\d+(\s*,\s*\d+)*$/.test(text)) return { ok: false, reason: "Enter comma-separated positive integers starting with 1." }
    const arr = text.split(",").map(Number)
    if (arr.length < 2 || arr[0] !== 1 || arr.some(x => !Number.isSafeInteger(x) || x < 1))
        return { ok: false, reason: "Enter at least two positive safe-integer terms starting with 1." }
    if (arr.length > TRUE_Y_MAX_TERMS || arr.some(x => x > TRUE_Y_MAX_VALUE))
        return { ok: false, reason: `Y inputs support at most ${TRUE_Y_MAX_TERMS} terms and values up to ${TRUE_Y_MAX_VALUE}.` }
    if (Y_Sequence.cmp(arr, TRUE_Y_CAP) > 0) return { ok: false, reason: "Y walk limit is 1,10." }
    try {
        if (!true_y_standard(arr)) return { ok: false, reason: "Not a standard Y sequence." }
    } catch (e) { return { ok: false, reason: e.message || "Unable to validate Y sequence." } }
    return { ok: true, arr, seq: arr.join(",") }
}
function true_y_settings(max, base) {
    const m = Number(max), b = Number(base)
    if (!Number.isSafeInteger(m) || m < 2 || m > TRUE_Y_MAX_TERMS ||
        !Number.isSafeInteger(b) || b < 2 || b > TRUE_Y_MAX_BASE)
        return { ok: false, reason: `Y requires Maximum terms 2–${TRUE_Y_MAX_TERMS} and Base 2–${TRUE_Y_MAX_BASE}.` }
    return { ok: true, max: m, base: b }
}
// Match the existing app's canonical indexing while using Y expansion.
function true_y_fs(seq, n) {
    if (n === 0 || Y_Sequence.isSuccessor(seq)) return seq.slice(0, seq.lastIndexOf(","))
    const skipped = Y_Sequence.cmp(seq, [1, 3]) <= 0 && ordinal_walk_is_skipped_tower(seq)
    const raw = true_y_raw(seq, skipped ? n - 1 : n)
    if (!skipped) raw.pop()
    return raw.join(",")
}
function true_y_maximize_terms(arr, max) {
    if (arr.length <= max) return arr
    let carry = arr.slice(0, max)
    while (carry.length >= 2) {
        const candidate = carry.slice()
        candidate[candidate.length - 1]++
        if (Y_Sequence.cmp(candidate, TRUE_Y_CAP) <= 0 && true_y_standard(candidate)) return candidate
        carry.pop()
    }
    return TRUE_Y_CAP.slice()
}
function true_y_maximize(seq, base, max) {
    let cur = Array.isArray(seq) ? seq.join(",") : seq
    for (let iter = 0; iter < 64; iter++) {
        if (Y_Sequence.cmp(cur, TRUE_Y_CAP) >= 0) return TRUE_Y_CAP.join(",")
        let arr = cur.split(",").map(Number)
        arr = true_y_maximize_terms(arr, max)
        // The existing descent accepts an explicit FS function. Y standardness
        // and term carries above are separately checked with the Y expander.
        let next = maximizeordinal_base(arr.join(","), base, TRUE_Y_CAP, true_y_fs)
        next = true_y_maximize_terms(next.split(",").map(Number), max).join(",")
        if (next === cur) return next
        if (Y_Sequence.cmp(next, cur) < 0) throw new Error("Y maximization failed to preserve order.")
        cur = next
    }
    throw new Error("Y maximization exceeded its work limit.")
}
function true_y_next(arr, max, base) {
    if (Y_Sequence.cmp(arr, TRUE_Y_CAP) >= 0) return TRUE_Y_CAP.slice()
    const next = true_y_maximize(arr.concat([1]), base, max).split(",").map(Number)
    if (next.length > TRUE_Y_MAX_TERMS || next.some(x => !Number.isSafeInteger(x) || x > TRUE_Y_MAX_VALUE))
        throw new Error("Y result exceeds the supported term limit.")
    if (Y_Sequence.cmp(next, arr) <= 0 || !true_y_standard(next)) throw new Error("Could not safely advance the Y walk.")
    return next
}
// Deliberately incremental. Exact steps are never estimated; cancellation and
// browser yielding happen between +1 operations. No ω-Y bulk results are reused.
function true_y_create_worker(mode, start, targetOrSteps, max, base) {
    const settings = true_y_settings(max, base), parsed = true_y_parse(start)
    const target = mode === "count" ? true_y_parse(targetOrSteps) : ordinal_walk_parse_steps(targetOrSteps)
    let result = null, steps = 0n, current = parsed.ok ? parsed.arr : null
    if (!settings.ok || !parsed.ok || !target.ok) result = { status: "error", message: !settings.ok ? settings.reason : !parsed.ok ? parsed.reason : mode === "count" ? target.reason : "Enter a non-negative integer step count." }
    else if (mode === "count" && Y_Sequence.cmp(parsed.arr, target.arr) > 0) result = { status: "error", message: "Target must not be below Start." }
    const requested = mode === "advance" && target.ok ? target.steps : null
    function finish(status) {
        result = { status, start: parsed.seq, result: current.join(","), steps,
            requested, target: mode === "count" ? target.seq : null,
            skippedTarget: mode === "count" && Y_Sequence.cmp(current, target.arr) > 0 }
    }
    return { step(budget = Infinity, deadline = Infinity) {
        let used = 0
        try {
            while (!result && used < budget && ordinal_walk_now() < deadline) {
                if (mode === "advance" ? steps >= requested : Y_Sequence.cmp(current, target.arr) >= 0) { finish("ok"); break }
                if (Y_Sequence.cmp(current, TRUE_Y_CAP) >= 0) { finish("cap"); break }
                current = true_y_next(current, settings.max, settings.base)
                steps++; used++
            }
            if (!result && (mode === "advance" ? steps >= requested : Y_Sequence.cmp(current, target.arr) >= 0)) finish("ok")
            else if (!result && Y_Sequence.cmp(current, TRUE_Y_CAP) >= 0) finish("cap")
        } catch (e) { result = { status: "error", message: e.message || "Y calculation failed." } }
        return { done: !!result, result, countedSteps: steps, current: current ? current.join(",") : "" }
    } }
}
