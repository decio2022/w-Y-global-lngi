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
    let arr, check, safe
    if (parent.prefix.length === 1) {
        arr = [1, value + 1]
        check = 2
        safe = 1
    } else {
        const state = parent.state
        if (value === state.bound) {
            arr = state.arr || (state.arr = state.seq.split(",").map(Number))
            check = state.check
            safe = state.safe + 1
        } else {
            arr = state.expanded.slice(0, state.check + state.safe)
            arr[state.check + state.safe - 1] = value + 1
            if (!Number.isSafeInteger(arr[state.check + state.safe - 1]))
                throw new Error("The standardness bound exceeds safe integer precision.")
            check = state.check + state.safe
            safe = 1
        }
    }
    const expanded = ordinal_walk_raw_fs_prefix_arr(arr, safe + 1, check + safe)
    if (expanded.length < check + safe || !expanded.every(Number.isSafeInteger))
        throw new Error("The standardness bound exceeds safe integer precision.")
    const bound = expanded[check + safe - 1]
    if (!Number.isSafeInteger(bound) || bound < 1)
        throw new Error("The standardness bound exceeds safe integer precision.")
    return { arr, check, safe, expanded, bound }
}

// Array form of the same bounded maximization used by Compare. The tracker
// invokes it for many nearby standard prefixes; retaining FS results as arrays
// avoids repeatedly parsing the same expansion in comparisons.
function ordinal_term_maximize(input, base, max, getFs, cap = ORDINAL_WALK_CAP, maxSum = null) {
    let cur = input.slice()
    if (ordinal_walk_arr_cmp(cur, cap) >= 0) return cap.slice()
    for (let iter = 0; iter < 64; iter++) {
        let next = cur.length > max ? maximizeordinal_terms(cur, max, cap) : cur
        if (maxSum !== null && ordinal_sequence_sum(next) > BigInt(maxSum)) {
            next = maximizeordinal_sum(next, maxSum, cap)
        }
        const ord = next
        let hi = cap.slice(), guard = 0
        while (ordinal_walk_arr_cmp(ord, hi) < 0 && guard++ < 10000) {
            const length = hi.length, value = hi[length - 1]
            if (value <= 1) { hi = hi.slice(0, -1); continue }
            const pre = hi.slice(0, -1)
            if (ordinal_walk_arr_cmp(pre, ord) >= 0) {
                while (pre.length > 1 && ordinal_walk_arr_cmp(pre.slice(0, -1), ord) >= 0) pre.pop()
                hi = pre
                continue
            }
            if (base >= 2) {
                if (ord.length === length) { hi = ord; continue }
                if (ord[length - 1] < value - 1) {
                    hi = pre.concat(ord[length - 1] + 1)
                    continue
                }
            }
            let child = null
            const sequence = hi.join(',')
            for (let n = 1; n <= base; n++) {
                const x = getFs(sequence, n)
                if (!x.every(Number.isSafeInteger)) return null // fall back to original maximizer
                const c = ordinal_walk_arr_cmp(x, ord)
                if (c >= 0) {
                    if (n === base && c === 0) { child = hi; break }
                    child = x
                    break
                }
            }
            if (!child || child === hi) break
            hi = child
        }
        next = hi
        if (next.length > max) next = maximizeordinal_terms(next, max, cap)
        if (maxSum !== null && ordinal_sequence_sum(next) > BigInt(maxSum)) {
            next = maximizeordinal_sum(next, maxSum, cap)
        }
        if (ordinal_walk_arr_cmp(next, cur) === 0) return cur
        cur = next
    }
    return cur
}

// Standardness bounds depend only on the prefix, not on Base, Maximum terms,
// or the search boundary. Retain a bounded set of completed immutable states
// across jobs; partial traversal and maximization results are never shared.
const ordinal_term_prefix_states = new Map()
const ORDINAL_TERM_PREFIX_CACHE_LIMIT = 2048
const ORDINAL_TERM_PREFIX_CACHE_BYTES = 2 * 1024 * 1024
let ordinal_term_prefix_cache_bytes = 0

function ordinal_term_cache_state(key, state) {
    // Include string and numeric-array storage, and an allowance for objects.
    const seqLen = state.seq ? state.seq.length : (state.arr ? state.arr.length * 3 : 0)
    const bytes = 256 + 2 * (key.length + seqLen) + 8 * state.expanded.length
    if (bytes > ORDINAL_TERM_PREFIX_CACHE_BYTES) return
    while (ordinal_term_prefix_states.size >= ORDINAL_TERM_PREFIX_CACHE_LIMIT ||
           ordinal_term_prefix_cache_bytes + bytes > ORDINAL_TERM_PREFIX_CACHE_BYTES) {
        const first = ordinal_term_prefix_states.keys().next().value
        ordinal_term_prefix_cache_bytes -= ordinal_term_prefix_states.get(first).bytes
        ordinal_term_prefix_states.delete(first)
    }
    if (!state.seq && state.arr) state.seq = state.arr.join(",")
    ordinal_term_prefix_states.set(key, { state, bytes })
    ordinal_term_prefix_cache_bytes += bytes
}

function ordinal_term_tracker_create_worker(rawTerm, rawMax, rawBase, rawAfter = "", increasingOnly = false, maxSum = null) {
    const text = String(rawTerm ?? "").trim()
    const term = /^\d+$/.test(text) ? Number(text) : NaN
    const max = Number(rawMax), base = Number(rawBase)
    let effMaxSum = null
    if (maxSum !== null && maxSum !== undefined) {
        const n = Math.floor(Number(maxSum))
        effMaxSum = isFinite(n) && n >= 2 ? Math.min(Number.MAX_SAFE_INTEGER, n) : NaN
    }
    const cap = Number.isSafeInteger(effMaxSum) ? [1, effMaxSum - 1] : ORDINAL_WALK_CAP
    const capStr = cap.join(",")
    const afterText = String(rawAfter ?? "").trim()
    const afterOpts = Number.isSafeInteger(effMaxSum) ? { cap, maxSum: effMaxSum } : null
    const after = afterText ? ordinal_walk_parse_sequence(afterText, null, afterOpts) : null
    let result = null, work = 0, candidates = 0, current = increasingOnly ? [1, 2] : [1, 1]
    if (!Number.isSafeInteger(term) || term < 1)
        result = { status: "error", message: "Enter a positive safe-integer term." }
    else if (!Number.isSafeInteger(max) || max < 2)
        result = { status: "error", message: "Maximum terms must be an integer of at least 2." }
    else if (!Number.isSafeInteger(base) || base < 2)
        result = { status: "error", message: "Base must be an integer of at least 2." }
    else if (effMaxSum !== null && !Number.isSafeInteger(effMaxSum))
        result = { status: "error", message: "Max sum must be an integer of at least 2." }
    else if (after && !after.ok)
        result = { status: "error", message: after.reason === "above_cap"
            ? `Start-after sequence exceeds the walk limit ${capStr}.`
            : after.reason === "above_sum"
              ? `Start-after sequence exceeds max sum ${effMaxSum} (limit ${capStr}).`
              : "Start-after must be a standard sequence of positive safe integers at or below the walk limit." }
    const lower = after && after.ok ? after.arr : null
    const afterSeq = after && after.ok ? after.seq : null
    if (!result && lower && ordinal_walk_arr_cmp(lower, cap) === 0)
        result = { status: "not_found", term, maxTerms: max, base, after: afterSeq, maxSum: effMaxSum, capStr }
    // Nearby prefixes repeatedly descend through the same fundamental
    // sequences during maximization. Cache only complete, modest-sized FS
    // strings locally to this job; never share partial work or settings.
    const expansions = new Map()
    function cachedFs(sequence, index) {
        const key = `${sequence}|${index}`
        const cached = expansions.get(key)
        if (cached !== undefined) return cached
        const text = ordinal_walk_fs(sequence, index)
        const value = text.split(',').map(Number)
        if (key.length <= 4096 && text.length <= 8192) {
            if (expansions.size >= 2048) expansions.delete(expansions.keys().next().value)
            expansions.set(key, value)
        }
        return value
    }
    // Each frame lists the children of an already validated prefix in numeric
    // order. Preorder is exactly the lexicographic order of sequences.
    const rootNext = Math.max(increasingOnly ? 2 : 1, lower ? lower[1] : 1)
    const rootCanSkip = max === 2 && term !== 1
    const rootSumSkip = effMaxSum !== null && term !== 1 && 1 + term >= effMaxSum
    const rootSkip = rootCanSkip || rootSumSkip
    const rootMaxBeforeTerm = effMaxSum !== null && term !== 1 ? effMaxSum - 1 - term : Infinity
    let rootUpper = rootSkip ? Math.min(cap[1], term) : cap[1]
    if (effMaxSum !== null && term !== 1) {
        const rootLim = term <= cap[1] && 1 + term <= effMaxSum ? Math.max(rootMaxBeforeTerm, term) : rootMaxBeforeTerm
        if (rootLim < rootUpper) rootUpper = rootLim
    }
    const stack = result ? [] : [{ prefix: [1], sum: 1, hasTerm: term === 1,
        next: rootSkip && rootNext <= term ? term : rootNext,
        upper: rootUpper,
        maxBeforeTerm: rootMaxBeforeTerm }]
    return {
        engine: "ordered prefix search",
        step(budget = 256, deadline = Infinity) {
            let used = 0
            try {
                while (!result && used < budget && ordinal_walk_now() < deadline) {
                    const frame = stack[stack.length - 1]
                    if (!frame) {
                        result = { status: "not_found", term, maxTerms: max, base, after: afterSeq, maxSum: effMaxSum, capStr }
                        break
                    }
                    if (frame.next > frame.upper) { stack.pop(); used++; work++; continue }
                    const value = frame.next++
                    if (effMaxSum !== null && !frame.hasTerm && value > frame.maxBeforeTerm && value !== term) {
                        if (value < term && frame.upper >= term) frame.next = term
                        continue
                    }
                    const prefix = frame.prefix.concat(value)
                    current = prefix
                    used++; work++; candidates++
                    const prefixSum = effMaxSum !== null ? frame.sum + value : 0
                    if (effMaxSum !== null && prefixSum > effMaxSum) continue
                    const relation = lower ? ordinal_walk_arr_cmp(prefix, lower) : 1
                    const containsLower = lower && prefix.length <= lower.length &&
                        prefix.every((v, i) => v === lower[i])
                    // Entire lexicographic prefix subtrees before the lower
                    // bound can be skipped; descendants of the bound remain.
                    if (relation < 0 && !containsLower) continue
                    const hasTerm = frame.hasTerm || value === term
                    const matches = hasTerm && relation > 0
                    // No strictly increasing descendant can introduce a term
                    // below its last value if it is not already in the prefix.
                    if (increasingOnly && !hasTerm && value > term) continue
                    const belowCap = cap.length === 2 && prefix.length >= 2
                        ? (prefix.length === 2 ? value < cap[1] : prefix[1] < cap[1])
                        : ordinal_walk_arr_cmp(prefix, cap) < 0
                    const canDescend = prefix.length < max &&
                        (effMaxSum === null || (prefixSum < effMaxSum && (hasTerm || prefixSum + term <= effMaxSum))) &&
                        belowCap
                    if (!matches && !canDescend) continue
                    // Defer reachability maximization on non-matching prefixes:
                    // preorder visits prefixes in exact lexicographic order,
                    // and every matching candidate is still checked with exact
                    // maximization before it can be accepted.
                    if (matches || (effMaxSum === null && base < max)) {
                        const rounded = ordinal_term_maximize(prefix, base, max, cachedFs, cap, effMaxSum) ??
                            maximizeordinal(prefix, base, max, cap, ordinal_walk_fs, effMaxSum).split(",").map(Number)
                        if (!rounded.every(Number.isSafeInteger) || ordinal_walk_arr_cmp(rounded, prefix) < 0)
                            throw new Error("Could not safely maximize a candidate prefix.")
                        const fixed = ordinal_walk_arr_cmp(rounded, prefix) === 0
                        if (fixed && matches) {
                            result = { status: "ok", term, sequence: prefix.join(","), maxTerms: max, base, after: afterSeq, maxSum: effMaxSum, capStr }
                            break
                        }
                        // Only prune when maximization passes the whole subtree.
                        const inside = rounded.length > prefix.length &&
                            prefix.every((v, i) => rounded[i] === v)
                        if (!fixed && !inside) continue
                    }
                    if (!canDescend) continue
                    // No safe strictly larger child can follow MAX_SAFE_INTEGER.
                    if (increasingOnly && value === Number.MAX_SAFE_INTEGER) continue
                    const canCachePrefix = ordinal_term_prefix_states.size < ORDINAL_TERM_PREFIX_CACHE_LIMIT || prefix.length <= 4
                    const key = canCachePrefix ? prefix.join(',') : null
                    const cached = key !== null ? ordinal_term_prefix_states.get(key) : undefined
                    const state = cached ? cached.state : ordinal_term_child_state(frame, value)
                    if (key !== null && !cached) ordinal_term_cache_state(key, state)
                    // A non-increasing prefix cannot have an increasing
                    // descendant, so never enumerate that entire subtree.
                    let next = Math.max(increasingOnly ? value + 1 : 1,
                        containsLower && prefix.length < lower.length ? lower[prefix.length] : 1)
                    let upper = state.bound
                    let maxBeforeTerm = Infinity
                    if (effMaxSum !== null) {
                        const remSum = effMaxSum - prefixSum
                        if (remSum < upper) upper = remSum
                        if (!hasTerm) {
                            maxBeforeTerm = remSum - term
                            const childLim = term <= upper && term <= remSum ? Math.max(maxBeforeTerm, term) : maxBeforeTerm
                            if (childLim < upper) upper = childLim
                        }
                    }
                    // At the length limit, a prefix without the wanted term
                    // can match only when its final child equals that term.
                    // Other children have no descendants and can be skipped.
                    if (prefix.length === max - 1 && !prefix.includes(term)) {
                        if (next <= term) next = term
                        upper = Math.min(upper, term)
                    }
                    if (effMaxSum !== null && !hasTerm && prefixSum + term === effMaxSum) {
                        if (next <= term) next = term
                        upper = Math.min(upper, term)
                    }
                    stack.push({ prefix, sum: prefixSum, hasTerm, next, upper, maxBeforeTerm, state })
                }
            } catch (e) { result = { status: "error", message: e.message } }
            return { done: !!result, result, work, candidates, current: current.join(',') }
        },
    }
}

function ordinal_term_copy_analyzer(errorId = "compare_result", parseOpts = null) {
    ordinal_compare_cancel(false)
    const input = document.getElementById("search_input")
    const raw = typeof ordinal_analyzer_wy_input === "function"
        ? ordinal_analyzer_wy_input()
        : (input ? input.value : "")
    const opts = parseOpts || (typeof ordinal_compare_parse_opts === "function" ? ordinal_compare_parse_opts() : null)
    const capStr = opts && opts.cap ? opts.cap.join(",") : ORDINAL_WALK_CAP_STR
    const parsed = ordinal_walk_parse_sequence(raw, null, opts)
    if (!parsed.ok) {
        const message = document.getElementById(errorId)
        if (message) message.textContent = parsed.reason === "above_cap"
            ? `Analyzer sequence exceeds the walk limit ${capStr}.`
            : parsed.reason === "above_sum"
              ? `Analyzer sequence exceeds max sum ${parsed.maxSum} (limit ${capStr}).`
              : "Enter a standard Analyzer sequence before starting Term Tracker."
        return false
    }
    const after = document.getElementById("compare_tracker_after")
    if (after) after.value = parsed.seq
    if (typeof saveAllSettings === "function") saveAllSettings()
    return true
}

function ordinal_term_open_after_analyzer() {
    const analyzerOpts = (typeof ordinal_limit_mode === "function" && ordinal_limit_mode() === "sum")
        ? { cap: [1, ordinal_walk_max_sum() - 1], maxSum: ordinal_walk_max_sum() }
        : null
    if (!ordinal_term_copy_analyzer("search_result", analyzerOpts)) return
    ordinal_compare_sync_analyzer()
    ordinal_compare_set_mode("tracker")
    if (typeof update_page === "function") { page = 8; update_page() }
}

function ordinal_term_tracker_run(jobId, term, max, base, after = "", increasingOnly = false, maxSum = null) {
    const output = document.getElementById("compare_result")
    const started = ordinal_walk_now()
    const worker = ordinal_term_tracker_create_worker(term, max, base, after, increasingOnly, maxSum)
    function finish(res, tick) {
        if (!output) return
        const capStr = res.capStr || ORDINAL_WALK_CAP_STR
        const sumMeta = res.maxSum != null ? `, Max sum: ${res.maxSum} (limit ${capStr})` : ""
        if (res.status === "error") {
            output.innerHTML = `<div class="compare-result-error">${ordinal_compare_escape(res.message)}</div>`
        } else if (res.status === "not_found") {
            const range = res.after ? `after ${ordinal_compare_escape(res.after)}` : `from ${increasingOnly ? "1,2" : "1,1"}`
            const walk = increasingOnly ? "strictly increasing walk" : "walk"
            output.innerHTML = `<div class="compare-result-note">Term ${res.term} does not occur in the ${walk} ${range} through ${capStr} with Maximum terms ${res.maxTerms} and Base ${res.base}${sumMeta}.</div>`
        } else {
            const seq = ordinal_compare_escape(res.sequence)
            const range = res.after ? `after ${ordinal_compare_escape(res.after)}` : `starting at ${increasingOnly ? "1,2" : "1,1"}`
            const kind = increasingOnly ? "strictly increasing sequence" : "sequence"
            output.innerHTML = `<div class="compare-result-header"><div class="compare-result-steps">${seq}</div>` +
                `<div class="compare-result-meta">First reachable ${kind} containing ${res.term}, ${range} (Maximum terms: ${res.maxTerms}, Base: ${res.base}${sumMeta}).</div></div>` +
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
