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

// Array form of the same bounded maximization used by Compare. The tracker
// invokes it for many nearby standard prefixes; retaining FS results as arrays
// avoids repeatedly parsing the same expansion in comparisons.
function ordinal_term_maximize(input, base, max, getFs) {
    const cap = ORDINAL_WALK_CAP
    let cur = input.slice()
    if (ordinal_walk_arr_cmp(cur, cap) >= 0) return cap.slice()
    for (let iter = 0; iter < 64; iter++) {
        let next = cur.length > max ? maximizeordinal_terms(cur, max, cap) : cur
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
    const bytes = 256 + 2 * (key.length + state.seq.length) + 8 * state.expanded.length
    if (bytes > ORDINAL_TERM_PREFIX_CACHE_BYTES) return
    while (ordinal_term_prefix_states.size >= ORDINAL_TERM_PREFIX_CACHE_LIMIT ||
           ordinal_term_prefix_cache_bytes + bytes > ORDINAL_TERM_PREFIX_CACHE_BYTES) {
        const first = ordinal_term_prefix_states.keys().next().value
        ordinal_term_prefix_cache_bytes -= ordinal_term_prefix_states.get(first).bytes
        ordinal_term_prefix_states.delete(first)
    }
    ordinal_term_prefix_states.set(key, { state, bytes })
    ordinal_term_prefix_cache_bytes += bytes
}

// Completed ordered searches prove no earlier matching sequence exists.
// Cache only successful/exhausted results, never errors or partial searches.
const ordinal_term_completed_searches = []
const ORDINAL_TERM_COMPLETED_LIMIT = 128
function ordinal_term_reuse_search(term, max, base, increasingOnly, lower) {
    for (let i = ordinal_term_completed_searches.length - 1; i >= 0; i--) {
        const entry = ordinal_term_completed_searches[i]
        if (entry.term !== term || entry.maxTerms !== max || entry.base !== base || entry.increasingOnly !== increasingOnly) continue
        // A search starting earlier also proves the answer for any later
        // boundary strictly before its first result (or through the cap).
        if (entry.lower && (!lower || ordinal_walk_arr_cmp(lower, entry.lower) < 0)) continue
        if (entry.sequence && lower && ordinal_walk_arr_cmp(lower, entry.sequence) >= 0) continue
        return { status: entry.sequence ? "ok" : "not_found", term, maxTerms: max, base,
            after: lower ? lower.join(',') : null, ...(entry.sequence ? { sequence: entry.sequence.join(',') } : {}) }
    }
    return null
}
function ordinal_term_remember_search(result, increasingOnly, lower) {
    if (result.status !== "ok" && result.status !== "not_found") return
    if ((lower && lower.length > 512) || (result.sequence && result.sequence.length > 4096)) return
    if (ordinal_term_completed_searches.length >= ORDINAL_TERM_COMPLETED_LIMIT) ordinal_term_completed_searches.shift()
    ordinal_term_completed_searches.push({ term: result.term, maxTerms: result.maxTerms, base: result.base,
        increasingOnly, lower: lower ? lower.slice() : null,
        sequence: result.sequence ? result.sequence.split(',').map(Number) : null })
}

function ordinal_term_tracker_create_worker(rawTerm, rawMax, rawBase, rawAfter = "", increasingOnly = false) {
    const text = String(rawTerm ?? "").trim()
    const term = ordinal_compare_parse_term(text)
    const max = Number(rawMax), base = Number(rawBase)
    const afterText = String(rawAfter ?? "").trim()
    const after = afterText ? ordinal_walk_parse_sequence(afterText) : null
    let result = null, work = 0, candidates = 0, current = increasingOnly ? [1, 2] : [1, 1]
    if (!Number.isSafeInteger(term) || term < 1)
        result = { status: "error", message: "Enter a positive safe-integer term." }
    else if (!Number.isSafeInteger(max) || max < 2)
        result = { status: "error", message: "Maximum terms must be an integer of at least 2." }
    else if (!Number.isSafeInteger(base) || base < 2)
        result = { status: "error", message: "Base must be an integer of at least 2." }
    else if (after && !after.ok)
        result = { status: "error", message: after.reason === "above_cap"
            ? `Start-after sequence exceeds the walk limit ${ORDINAL_WALK_CAP_STR}.`
            : "Start-after must be a standard sequence of positive safe integers at or below the walk limit." }
    const lower = after && after.ok ? after.arr : null
    const afterSeq = after && after.ok ? after.seq : null
    if (!result && lower && ordinal_walk_arr_cmp(lower, ORDINAL_WALK_CAP) === 0)
        result = { status: "not_found", term, maxTerms: max, base, after: afterSeq }
    if (!result) result = ordinal_term_reuse_search(term, max, base, increasingOnly, lower)
    let remembered = !!result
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
    const stack = result ? [] : [{ prefix: [1],
        next: rootCanSkip && rootNext <= term ? term : rootNext,
        upper: rootCanSkip ? Math.min(ORDINAL_WALK_CAP[1], term) : ORDINAL_WALK_CAP[1] }]
    return {
        engine: "ordered prefix search",
        step(budget = 256, deadline = Infinity) {
            let used = 0
            try {
                while (!result && used < budget && ordinal_walk_now() < deadline) {
                    const frame = stack[stack.length - 1]
                    if (!frame) {
                        result = { status: "not_found", term, maxTerms: max, base, after: afterSeq }
                        break
                    }
                    if (frame.next > frame.upper) { stack.pop(); used++; work++; continue }
                    const value = frame.next++
                    const prefix = frame.prefix.concat(value)
                    current = prefix
                    used++; work++; candidates++
                    const relation = lower ? ordinal_walk_arr_cmp(prefix, lower) : 1
                    const containsLower = lower && prefix.length <= lower.length &&
                        prefix.every((value, i) => value === lower[i])
                    // Entire lexicographic prefix subtrees before the lower
                    // bound can be skipped; descendants of the bound remain.
                    if (relation < 0 && !containsLower) continue
                    const hasTerm = prefix.includes(term)
                    const matches = hasTerm && relation > 0
                    // No strictly increasing descendant can introduce a term
                    // below its last value if it is not already in the prefix.
                    if (increasingOnly && !hasTerm && value > term) continue
                    // With a base at least as large as the term budget, defer
                    // reachability checks for non-matches. This may visit extra
                    // standard prefixes but never skips a possible match. A
                    // matching prefix is still checked with exact maximization.
                    if (matches || base < max) {
                        const rounded = ordinal_term_maximize(prefix, base, max, cachedFs) ??
                            maximizeordinal(prefix, base, max).split(",").map(Number)
                        if (!rounded.every(Number.isSafeInteger) || ordinal_walk_arr_cmp(rounded, prefix) < 0)
                            throw new Error("Could not safely maximize a candidate prefix.")
                        const fixed = ordinal_walk_arr_cmp(rounded, prefix) === 0
                        if (fixed && matches) {
                            result = { status: "ok", term, sequence: prefix.join(","), maxTerms: max, base, after: afterSeq }
                            break
                        }
                        // Only prune when maximization passes the whole subtree.
                        const inside = rounded.length > prefix.length &&
                            prefix.every((value, i) => rounded[i] === value)
                        if (!fixed && !inside) continue
                    }
                    if (prefix.length >= max || ordinal_walk_arr_cmp(prefix, ORDINAL_WALK_CAP) >= 0) continue
                    // No safe strictly larger child can follow MAX_SAFE_INTEGER.
                    if (increasingOnly && value === Number.MAX_SAFE_INTEGER) continue
                    const key = prefix.join(',')
                    const cached = ordinal_term_prefix_states.get(key)
                    const state = cached ? cached.state : ordinal_term_child_state(frame, value)
                    if (!cached) ordinal_term_cache_state(key, state)
                    // A non-increasing prefix cannot have an increasing
                    // descendant, so never enumerate that entire subtree.
                    let next = Math.max(increasingOnly ? value + 1 : 1,
                        containsLower && prefix.length < lower.length ? lower[prefix.length] : 1)
                    let upper = state.bound
                    // At the length limit, a prefix without the wanted term
                    // can match only when its final child equals that term.
                    // Other children have no descendants and can be skipped.
                    if (prefix.length === max - 1 && !prefix.includes(term)) {
                        if (next <= term) next = term
                        upper = Math.min(upper, term)
                    }
                    stack.push({ prefix, next, upper, state })
                }
            } catch (e) { result = { status: "error", message: e.message } }
            if (result && !remembered) {
                ordinal_term_remember_search(result, increasingOnly, lower)
                remembered = true
            }
            return { done: !!result, result, work, candidates, current: current.join(',') }
        },
    }
}

function ordinal_term_copy_analyzer(errorId = "compare_result") {
    ordinal_compare_cancel(false)
    const input = document.getElementById("search_input")
    const parsed = ordinal_walk_parse_sequence(input ? input.value : "")
    if (!parsed.ok) {
        const message = document.getElementById(errorId)
        if (message) message.textContent = parsed.reason === "above_cap"
            ? `Analyzer sequence exceeds the walk limit ${ORDINAL_WALK_CAP_STR}.`
            : "Enter a standard Analyzer sequence before starting Term Tracker."
        return false
    }
    const after = document.getElementById("compare_tracker_after")
    if (after) after.value = parsed.seq
    if (typeof saveAllSettings === "function") saveAllSettings()
    return true
}

function ordinal_term_open_after_analyzer() {
    if (!ordinal_term_copy_analyzer("search_result")) return
    ordinal_compare_sync_analyzer()
    ordinal_compare_set_mode("tracker")
    if (typeof update_page === "function") { page = 8; update_page() }
}

function ordinal_term_tracker_run(jobId, term, max, base, after = "", increasingOnly = false) {
    const output = document.getElementById("compare_result")
    const started = ordinal_walk_now()
    const worker = ordinal_term_tracker_create_worker(term, max, base, after, increasingOnly)
    function finish(res, tick) {
        if (!output) return
        if (res.status === "error") {
            output.innerHTML = `<div class="compare-result-error">${ordinal_compare_escape(res.message)}</div>`
        } else if (res.status === "not_found") {
            const range = res.after ? `after ${ordinal_compare_escape(ordinal_compare_format_sequence(res.after))}` : `from ${increasingOnly ? "1,2" : "1,1"}`
            const walk = increasingOnly ? "strictly increasing walk" : "walk"
            output.innerHTML = `<div class="compare-result-note">Term ${ordinal_compare_format_integer(res.term)} does not occur in the ${walk} ${range} through ${ORDINAL_WALK_CAP_STR} with Maximum terms ${res.maxTerms} and Base ${res.base}.</div>`
        } else {
            const seq = ordinal_compare_escape(ordinal_compare_format_sequence(res.sequence))
            const rawSeq = ordinal_compare_escape(res.sequence)
            const range = res.after ? `after ${ordinal_compare_escape(ordinal_compare_format_sequence(res.after))}` : `starting at ${increasingOnly ? "1,2" : "1,1"}`
            const kind = increasingOnly ? "strictly increasing sequence" : "sequence"
            output.innerHTML = `<div class="compare-result-header"><div class="compare-result-steps">${seq}</div>` +
                `<div class="compare-result-meta">First reachable ${kind} containing ${ordinal_compare_format_integer(res.term)}, ${range} (Maximum terms: ${res.maxTerms}, Base: ${res.base}).</div></div>` +
                `<div class="compare-result-actions"><button type="button" class="compare-helper-btn" onclick="ordinal_compare_open_in_analyzer('${rawSeq}')">Open ${seq} in Analyzer</button></div>`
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
        output.innerHTML = `<div class="compare-result-meta">Searching in sequence order: ${ordinal_compare_format_bigint(BigInt(tick.candidates))} candidate prefixes examined; ${rate} candidates/s; current ${ordinal_compare_escape(ordinal_compare_format_sequence(tick.current))}. This is not a step count.</div>`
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
