// Find the first occurrence of a term in the ordinary bounded omega-Y walk.
// The traversal enumerates standard prefixes in sequence order, without
// enumerating all earlier walk steps. It never uses omega-Y step totals.

// Largest standard next term for this prefix, using the same raw-FS bounds as
// ordinal_walk_standard. Every integer from 1 through this bound is valid.
function ordinal_term_next_bound(prefix) {
    let seq = `1,${prefix[1] + 1}`, check = 2, safe = 1
    while (true) {
        const expanded = ordinal_walk_raw_fs_prefix(seq, safe + 1, check + safe)
        if (expanded.length < check + safe || !expanded.every(Number.isSafeInteger))
            throw new Error("The standardness bound exceeds safe integer precision.")
        const index = check + safe - 1, bound = expanded[index]
        if (index >= prefix.length) return bound
        const d = bound - prefix[index]
        if (d < 0) throw new Error("Internal non-standard prefix.")
        if (d !== 0) {
            expanded[index] = prefix[index] + 1
            if (!Number.isSafeInteger(expanded[index])) throw new Error("The standardness bound exceeds safe integer precision.")
            seq = expanded.join(",")
            check += safe
            safe = 1
        } else safe++
    }
}

function ordinal_term_tracker_create_worker(rawTerm, rawMax, rawBase) {
    const text = String(rawTerm ?? "").trim()
    const term = /^\d+$/.test(text) ? Number(text) : NaN
    const max = Number(rawMax), base = Number(rawBase)
    let result = null, work = 0, current = "1,1"
    if (!Number.isSafeInteger(term) || term < 1)
        result = { status: "error", message: "Enter a positive safe-integer term." }
    else if (!Number.isSafeInteger(max) || max < 2)
        result = { status: "error", message: "Maximum terms must be an integer of at least 2." }
    else if (!Number.isSafeInteger(base) || base < 2)
        result = { status: "error", message: "Base must be an integer of at least 2." }
    // Each frame lists the children of an already validated prefix in numeric
    // order. Preorder is exactly the lexicographic order of sequences.
    const stack = result ? [] : [{ prefix: [1], next: 1, upper: ORDINAL_WALK_CAP[1] }]
    return {
        engine: "ordered prefix search",
        step(budget = 256, deadline = Infinity) {
            let used = 0
            try {
                while (!result && used < budget && ordinal_walk_now() < deadline) {
                    const frame = stack[stack.length - 1]
                    if (!frame) {
                        result = { status: "not_found", term, maxTerms: max, base }
                        break
                    }
                    if (frame.next > frame.upper) { stack.pop(); used++; work++; continue }
                    const prefix = frame.prefix.concat(frame.next++)
                    current = prefix.join(",")
                    used++; work++
                    const rounded = maximizeordinal(prefix, base, max).split(",").map(Number)
                    if (!rounded.every(Number.isSafeInteger) || ordinal_walk_arr_cmp(rounded, prefix) < 0)
                        throw new Error("Could not safely maximize a candidate prefix.")
                    const fixed = ordinal_walk_arr_cmp(rounded, prefix) === 0
                    if (fixed && prefix.includes(term)) {
                        result = { status: "ok", term, sequence: current, maxTerms: max, base }
                        break
                    }
                    // Maximization is the least reachable fixed point at or
                    // above prefix. If it lies beyond the prefix subtree, no
                    // member of that subtree can be a reachable walk sequence.
                    const inside = rounded.length > prefix.length &&
                        prefix.every((value, i) => rounded[i] === value)
                    if ((!fixed && !inside) || prefix.length >= max ||
                        ordinal_walk_arr_cmp(prefix, ORDINAL_WALK_CAP) >= 0) continue
                    const upper = ordinal_term_next_bound(prefix)
                    if (!Number.isSafeInteger(upper) || upper < 1)
                        throw new Error("The standardness bound exceeds safe integer precision.")
                    stack.push({ prefix, next: 1, upper })
                }
            } catch (e) { result = { status: "error", message: e.message } }
            return { done: !!result, result, work, current }
        },
    }
}

function ordinal_term_tracker_run(jobId, term, max, base) {
    const output = document.getElementById("compare_result")
    const worker = ordinal_term_tracker_create_worker(term, max, base)
    function finish(res) {
        if (!output) return
        if (res.status === "error") {
            output.innerHTML = `<div class="compare-result-error">${ordinal_compare_escape(res.message)}</div>`
        } else if (res.status === "not_found") {
            output.innerHTML = `<div class="compare-result-note">Term ${res.term} does not occur in the walk from 1,1 through ${ORDINAL_WALK_CAP_STR} with Maximum terms ${res.maxTerms} and Base ${res.base}.</div>`
        } else {
            const seq = ordinal_compare_escape(res.sequence)
            output.innerHTML = `<div class="compare-result-header"><div class="compare-result-steps">${seq}</div>` +
                `<div class="compare-result-meta">First reachable sequence containing ${res.term}, starting at 1,1 (Maximum terms: ${res.maxTerms}, Base: ${res.base}).</div></div>` +
                `<div class="compare-result-actions"><button type="button" class="compare-helper-btn" onclick="ordinal_compare_open_in_analyzer('${seq}')">Open ${seq} in Analyzer</button></div>`
        }
    }
    function progress(tick) {
        if (output) output.innerHTML = `<div class="compare-result-meta">Searching prefixes in sequence order: ${ordinal_compare_format_bigint(BigInt(tick.work))} examined; current ${ordinal_compare_escape(tick.current)}. This is not a step count.</div>`
    }
    const first = ordinal_compare_slice(worker, true)
    if (first.done) { finish(first.result); return first.result }
    if (typeof setTimeout !== "function") {
        const rest = worker.step(Infinity)
        finish(rest.result); return rest.result
    }
    ordinal_compare_set_running(true)
    progress(first)
    function pump() {
        if (jobId !== ordinal_compare_job_id) return
        const tick = ordinal_compare_slice(worker)
        if (tick.done) {
            ordinal_compare_timer = null
            ordinal_compare_set_running(false)
            finish(tick.result)
        } else {
            progress(tick)
            ordinal_compare_timer = ordinal_compare_schedule(pump)
        }
    }
    ordinal_compare_timer = ordinal_compare_schedule(pump)
    return null
}
