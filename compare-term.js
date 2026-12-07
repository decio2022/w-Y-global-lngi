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

// Carry the validator's FS state down the prefix tree. Sibling candidates
// share their parent's expansion; reconstructing it from the root for each
// child would repeat the same raw fundamental-sequence probes.
function ordinal_term_child_state(parent, value) {
    let seq, check, safe
    if (parent.prefix.length === 1) {
        seq = `1,${value + 1}`
        check = 2
        safe = 1
    } else {
        const state = parent.state
        if (value === state.bound) {
            seq = state.seq
            check = state.check
            safe = state.safe + 1
        } else {
            const expanded = state.expanded.slice()
            expanded[state.check + state.safe - 1] = value + 1
            if (!Number.isSafeInteger(expanded[state.check + state.safe - 1]))
                throw new Error("The standardness bound exceeds safe integer precision.")
            seq = expanded.join(",")
            check = state.check + state.safe
            safe = 1
        }
    }
    const expanded = ordinal_walk_raw_fs_prefix(seq, safe + 1, check + safe)
    if (expanded.length < check + safe || !expanded.every(Number.isSafeInteger))
        throw new Error("The standardness bound exceeds safe integer precision.")
    const bound = expanded[check + safe - 1]
    if (!Number.isSafeInteger(bound) || bound < 1)
        throw new Error("The standardness bound exceeds safe integer precision.")
    return { seq, check, safe, expanded, bound }
}

function ordinal_term_tracker_create_worker(rawTerm, rawMax, rawBase) {
    const text = String(rawTerm ?? "").trim()
    const term = /^\d+$/.test(text) ? Number(text) : NaN
    const max = Number(rawMax), base = Number(rawBase)
    let result = null, work = 0, candidates = 0, current = "1,1"
    if (!Number.isSafeInteger(term) || term < 1)
        result = { status: "error", message: "Enter a positive safe-integer term." }
    else if (!Number.isSafeInteger(max) || max < 2)
        result = { status: "error", message: "Maximum terms must be an integer of at least 2." }
    else if (!Number.isSafeInteger(base) || base < 2)
        result = { status: "error", message: "Base must be an integer of at least 2." }
    // Nearby prefixes repeatedly descend through the same fundamental
    // sequences during maximization. Cache only complete, modest-sized FS
    // strings locally to this job; never share partial work or settings.
    const expansions = new Map()
    function cachedFs(sequence, index) {
        const key = `${sequence}|${index}`
        const cached = expansions.get(key)
        if (cached !== undefined) return cached
        const value = ordinal_walk_fs(sequence, index)
        if (key.length <= 4096 && value.length <= 8192) {
            if (expansions.size >= 2048) expansions.delete(expansions.keys().next().value)
            expansions.set(key, value)
        }
        return value
    }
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
                    const value = frame.next++
                    const prefix = frame.prefix.concat(value)
                    current = prefix.join(",")
                    used++; work++; candidates++
                    const rounded = maximizeordinal(prefix, base, max, ORDINAL_WALK_CAP, cachedFs).split(",").map(Number)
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
                    const state = ordinal_term_child_state(frame, value)
                    stack.push({ prefix, next: 1, upper: state.bound, state })
                }
            } catch (e) { result = { status: "error", message: e.message } }
            return { done: !!result, result, work, candidates, current }
        },
    }
}

function ordinal_term_tracker_run(jobId, term, max, base) {
    const output = document.getElementById("compare_result")
    const started = ordinal_walk_now()
    const worker = ordinal_term_tracker_create_worker(term, max, base)
    function finish(res, tick) {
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
        if (res.status !== "error") {
            const elapsed = Math.max(1, ordinal_walk_now() - started)
            const rate = ordinal_compare_format_rate(BigInt(tick.candidates), elapsed)
            output.innerHTML += `<div class="compare-result-meta">${ordinal_compare_format_bigint(BigInt(tick.candidates))} candidate prefixes examined; measured average ${rate} candidates/s. This is not a +1 step count.</div>`
        }
    }
    function progress(tick) {
        if (!output) return
        const rate = ordinal_compare_format_rate(BigInt(tick.candidates), ordinal_walk_now() - started)
        output.innerHTML = `<div class="compare-result-meta">Searching in sequence order: ${ordinal_compare_format_bigint(BigInt(tick.candidates))} candidate prefixes examined; ${rate} candidates/s; current ${ordinal_compare_escape(tick.current)}. This is not a step count.</div>`
    }
    const first = ordinal_compare_slice(worker, true)
    if (first.done) { finish(first.result, first); return first.result }
    if (typeof setTimeout !== "function") {
        const rest = worker.step(Infinity)
        finish(rest.result, rest); return rest.result
    }
    ordinal_compare_set_running(true)
    progress(first)
    function pump() {
        if (jobId !== ordinal_compare_job_id) return
        const tick = ordinal_compare_slice(worker)
        if (tick.done) {
            ordinal_compare_timer = null
            ordinal_compare_set_running(false)
            finish(tick.result, tick)
        } else {
            progress(tick)
            ordinal_compare_timer = ordinal_compare_schedule(pump)
        }
    }
    ordinal_compare_timer = ordinal_compare_schedule(pump)
    return null
}
