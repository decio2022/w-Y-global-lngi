// Isolated strictly-increasing Y walk. Never change the Analyzer/omega-Y cap,
// memo tables, compiled domain, or progress denominators.
const Y_COMPARE_CAP = Object.freeze([1, 10])
let y_compare_mode = "count"
let y_compare_job = 0
let y_compare_timer = null

// Separate settings-scoped exact caches: Y totals never mix with omega-Y.
const y_compare_caches = new Map()
function y_compare_get_cache(maxTerms, base, cap) {
    const key = cap.join(',') + '|' + maxTerms + '|' + base
    let memo = y_compare_caches.get(key)
    if (memo) y_compare_caches.delete(key)
    else {
        if (y_compare_caches.size >= 4) y_compare_caches.delete(y_compare_caches.keys().next().value)
        memo = new Map()
    }
    y_compare_caches.set(key, memo)
    return memo
}

// Typed starts need not be fixed points for the current settings. Distinct
// starts can merge into the same walk, so subtracting two paths at a shared
// endpoint could falsely claim that one start reaches the other. Only follow
// completed intervals in their forward direction.
function y_compare_reuse_forward(memo, start, target, maxTerms, base) {
    const entries = ordinal_walk_completed_intervals.get(memo) || []
    const goal = target.join(',')
    const queue = [{ node: start, steps: 0n }], seen = new Set([start])
    for (let i = 0; i < queue.length; i++) {
        const current = queue[i]
        if (current.node === goal) return current.steps
        for (const entry of entries) {
            if (entry.start !== current.node || entry.maxTerms !== maxTerms || entry.base !== base) continue
            const end = entry.end.join(',')
            if (seen.has(end) || ordinal_walk_arr_cmp(entry.end, target) > 0) continue
            seen.add(end)
            queue.push({ node: end, steps: current.steps + entry.steps })
        }
    }
    return null
}

function y_compare_parse(raw, cap = Y_COMPARE_CAP) {
    const text = Array.isArray(raw) ? raw.join(",") : String(raw ?? "").trim()
    if (!/^\d+(\s*,\s*\d+)*$/.test(text)) return { ok: false, reason: "Enter comma-separated positive integers." }
    const arr = text.split(",").map(Number)
    if (arr.length < 2 || arr[0] !== 1 || !arr.every(Number.isSafeInteger))
        return { ok: false, reason: "Start with 1 and use at least two safe positive integers." }
    if (arr.some((n, i) => i > 0 && n <= arr[i - 1]))
        return { ok: false, reason: "Each term must be at least 1 higher than the previous term." }
    if (ordinal_walk_arr_cmp(arr, cap) > 0)
        return { ok: false, reason: `This Y walk has a cap of ${cap.join(',')}.` }
    if (!ordinal_walk_standard(arr)) return { ok: false, reason: "Not a standard Y sequence." }
    return { ok: true, arr, seq: arr.join(",") }
}

// Least increasing standard fixed point >= input. Carry over whole invalid
// prefix subtrees, not over every non-increasing omega-Y successor. Yield
// between probes so even skipped ranges can be cancelled without fake steps.
function* y_compare_ceiling(input, maxTerms, base, cap = Y_COMPARE_CAP) {
    let arr = input.slice()
    while (true) {
        yield
        if (ordinal_walk_arr_cmp(arr, cap) >= 0) return cap.slice()
        if (arr.length > maxTerms) {
            arr = arr.slice(0, maxTerms)
            arr[arr.length - 1]++
        }
        const bad = arr.findIndex((n, i) => i > 0 && n <= arr[i - 1])
        if (bad >= 0) {
            arr = arr.slice(0, bad + 1)
            arr[bad] = arr[bad - 1] + 1
        }
        if (!arr.every(Number.isSafeInteger)) throw new Error("Y expansion exceeded safe integer precision.")
        if (!ordinal_walk_standard(arr)) {
            arr.pop()
            if (arr.length < 2) return cap.slice()
            arr[arr.length - 1]++
            continue
        }
        const raised = maximizeordinal(arr, base, maxTerms, cap).split(",").map(Number)
        if (ordinal_walk_arr_cmp(raised, arr) < 0) throw new Error("Y maximization failed to preserve order.")
        if (ordinal_walk_arr_cmp(raised, arr) === 0) return arr
        arr = raised
    }
}

function* y_compare_next_generator(arr, maxTerms, base, cap = Y_COMPARE_CAP) {
    if (ordinal_walk_arr_cmp(arr, cap) >= 0) return cap.slice()
    return yield* y_compare_ceiling(arr.concat(arr[arr.length - 1] + 1), maxTerms, base, cap)
}

function y_compare_next(arr, maxTerms, base, cap = Y_COMPARE_CAP) {
    const generator = y_compare_next_generator(arr, maxTerms, base, cap)
    let tick
    do { tick = generator.next() } while (!tick.done)
    return tick.value
}

// Follow the actual bounded FS partition to the saturated final-column leaf.
// All ancestors participate, so a base-th ancestor endpoint cannot be skipped.
// A terminal integer interval contains only increasing words when its prefix
// is increasing and the lower endpoint is the current increasing word.
function y_compare_saturated_run(arr, maxTerms, base, cap = Y_COMPARE_CAP) {
    if (arr.length !== maxTerms || arr.length < 3 ||
        ordinal_walk_arr_cmp(arr, cap) >= 0) return null
    let hi = cap.slice(), inclusive = true
    for (let guard = 0; guard < 10000; guard++) {
        const common = ordinal_walk_lcp_len(arr, hi)
        if (common >= arr.length) return arr[arr.length - 1]
        if (common === arr.length - 1) {
            const upper = hi[common] - (hi.length === arr.length && !inclusive ? 1 : 0)
            return Number.isSafeInteger(upper) && upper >= arr[common] ? upper : null
        }
        if (ordinal_walk_arr_cmp(arr, hi) >= 0) return null
        const pre = hi.slice(0, -1)
        if (ordinal_walk_arr_cmp(arr, pre) <= 0) { hi = pre; inclusive = true; continue }
        const last = hi.length - 1
        // Exact n=1 prefix shortcut, as in base maximization. It also avoids
        // materializing irrelevant high-cap expansions for a lower input.
        if (arr.length > hi.length && arr[last] < hi[last] - 1) {
            hi = pre.concat(arr[last] + 1); inclusive = true; continue
        }
        const down = pre.concat(hi[last] - 1)
        if (ordinal_walk_arr_cmp(arr, down) < 0) { hi = down; inclusive = true; continue }
        const batch = ordinal_walk_get_fs_batch(hi, base, maxTerms)
        let child = null
        for (let i = 0; i < batch.length; i++) {
            if (ordinal_walk_arr_cmp(arr, batch[i]) <= 0) {
                child = batch[i]; inclusive = i + 1 < base; break
            }
        }
        if (!child || !child.every(Number.isSafeInteger)) return null
        hi = child
    }
    return null // Resource guard declines to the original exact step engine.
}

function y_compare_resolve_selection(sel, effBase) {
    if (sel.sequence) return sel.sequence
    const lcp = ordinal_walk_lcp_len(sel.lo, sel.hi)
    if (lcp === sel.rem - 1) {
        let loVal = sel.lo.length > lcp ? sel.lo[lcp] : 0
        if (lcp > 0 && sel.hi[lcp - 1] > loVal) loVal = sel.hi[lcp - 1]
        return sel.prefix.concat(sel.hi.slice(0, lcp), [loVal + Number(sel.remaining)])
    }
    if (sel.hi.length === sel.rem - 1 && lcp === sel.rem - 2) {
        let low = sel.lo.length > lcp ? sel.lo[lcp] : 0
        if (lcp > 0 && sel.hi[lcp - 1] > low) low = sel.hi[lcp - 1]
        const high = sel.hi[lcp]
        let rem = sel.remaining
        const cand = sel.hi.slice()
        for (let value = low + 1; value <= high; value++) {
            let upper = 0
            if (value > 1) {
                cand[lcp] = value
                upper = ordinal_walk_tail_upper(cand, effBase)
            }
            let subtract = value === low + 1 && sel.lo.length >= sel.rem ? sel.lo[sel.rem - 1] : 0
            if (value - 1 > subtract) subtract = value - 1
            const tailCount = BigInt(Math.max(0, upper - subtract))
            if (rem <= tailCount) {
                cand[lcp] = value - 1
                return sel.prefix.concat(cand, [subtract + Number(rem)])
            }
            rem -= tailCount
            if (value < high || sel.incl) {
                if (rem === 1n) {
                    cand[lcp] = value
                    return sel.prefix.concat(cand)
                }
                rem--
            }
        }
    }
    return sel.prefix.concat(sel.hi)
}

function y_compare_ceiling_sync(input, maxTerms, base, cap = Y_COMPARE_CAP) {
    const generator = y_compare_ceiling(input, maxTerms, base, cap)
    let tick
    do { tick = generator.next() } while (!tick.done)
    return tick.value
}

// Incremental Y enumeration with exact saturated-column skips. It remains
// separate from omega-Y DP totals, which include non-increasing words.
function y_compare_create_worker(mode, start, targetOrSteps, maxTerms, base, cap = Y_COMPARE_CAP) {
    const parsed = y_compare_parse(start, cap)
    let error = parsed.ok ? null : `Start: ${parsed.reason}`
    const target = mode === "advance" ? ordinal_walk_parse_steps(targetOrSteps) : y_compare_parse(targetOrSteps, cap)
    if (!target.ok) error ||= mode === "advance" ? "Enter a non-negative integer number of steps (for example 1e308; exponent at most 4096)." : `Target: ${target.reason}`
    const max = Number(maxTerms), effBase = Number(base)
    if (!Number.isSafeInteger(max) || max < 2) error ||= "Maximum terms must be an integer of at least 2."
    if (!Number.isSafeInteger(effBase) || effBase < 2) error ||= "Base must be an integer of at least 2."
    if (!error && mode !== "advance" && ordinal_walk_arr_cmp(parsed.arr, target.arr) > 0)
        error = "Target must not be below Start."
    let current = parsed.arr, steps = 0n, baseSteps = 0n, work = 0, pending = null, intervalCounter = null, result = null, checkedCache = false, countTargetArr = null
    const useIntervalCounter = !error && (mode !== "advance" || target.steps > 256n)
    const memo = error ? null : y_compare_get_cache(max, effBase, cap)
    const finish = (status, message) => {
        result = { status, message, start: parsed.seq, target: mode === "advance" ? null : target.seq,
            result: current ? current.join(",") : null, steps, maxTerms: max, base: effBase,
            requested: mode === "advance" && target.ok ? target.steps : null,
            skippedTarget: mode !== "advance" && target.ok && current ? ordinal_walk_arr_cmp(current, target.arr) > 0 : false }
        if (memo && steps > 0n && (status === "ok" || status === "cap")) {
            ordinal_walk_remember_interval(memo, parsed.seq, current, max, effBase, steps)
        }
    }
    if (error) finish("error", error)
    return {
        engine: "strictly increasing Y",
        step(budget = 256, deadline = Infinity) {
            if (!result) {
                let used = 0
                try {
                    while (used < budget && ordinal_walk_now() < deadline) {
                        if (mode === "advance" ? steps === target.steps : ordinal_walk_arr_cmp(current, target.arr) >= 0) {
                            finish("ok"); break
                        }
                        if (ordinal_walk_arr_cmp(current, cap) >= 0) { finish("cap"); break }
                        if (mode === "count" && !countTargetArr) {
                            countTargetArr = y_compare_ceiling_sync(target.arr, max, effBase, cap)
                        }
                        if (!checkedCache) {
                            checkedCache = true
                            let known = null
                            if (mode === "advance") {
                                const entries = ordinal_walk_completed_intervals.get(memo) || []
                                for (const entry of entries) {
                                    if (entry.start !== parsed.seq || entry.maxTerms !== max || entry.base !== effBase ||
                                        entry.steps > target.steps) continue
                                    if (!known || entry.steps > known.steps) known = entry
                                }
                            } else {
                                const exact = y_compare_reuse_forward(memo, parsed.seq, countTargetArr, max, effBase)
                                if (exact !== null) known = { end: countTargetArr, steps: exact }
                                else known = ordinal_walk_completed_prefix(memo, parsed.seq, countTargetArr, max, effBase)
                            }
                            if (known && known.steps > 0n) {
                                current = known.end.slice()
                                steps = known.steps
                                baseSteps = known.steps
                                used++; work++
                                continue
                            }
                        }
                        if (!pending && !intervalCounter) {
                            // At a two-term limit, each retained successor is
                            // [1,k+1]. Batch the whole proven integer interval.
                            if (max === 2 && current.length === 2) {
                                const end = mode === "advance" ? cap[1] :
                                    Math.min(cap[1], target.arr[1] + (target.arr.length > 2 ? 1 : 0))
                                let jump = BigInt(end - current[1])
                                if (mode === "advance" && jump > target.steps - steps) jump = target.steps - steps
                                if (jump > 0n) {
                                    current = [1, current[1] + Number(jump)]
                                    steps += jump
                                    baseSteps += jump
                                    used++; work++
                                    continue
                                }
                            }
                            const upper = y_compare_saturated_run(current, max, effBase, cap)
                            if (upper !== null) {
                                const last = current.length - 1
                                let end = upper
                                if (mode !== "advance" && target.arr.length === current.length &&
                                    ordinal_walk_lcp_len(current, target.arr) >= last) end = Math.min(end, target.arr[last])
                                let jump = BigInt(end - current[last])
                                if (mode === "advance" && jump > target.steps - steps) jump = target.steps - steps
                                if (jump > 0n) {
                                    current = current.slice()
                                    current[last] += Number(jump)
                                    steps += jump
                                    baseSteps += jump
                                    used++; work++
                                    continue
                                }
                            }
                        }
                        if (useIntervalCounter) {
                            if (!intervalCounter) {
                                intervalCounter = mode === "advance"
                                    ? ordinal_walk_make_interval_counter(current, cap, true, max, effBase, memo, null, target.steps - baseSteps, null, true)
                                    : ordinal_walk_make_interval_counter(current, countTargetArr, true, max, effBase, memo, null, null, null, true)
                            }
                            const tick = intervalCounter.step(Math.max(1, budget - used), deadline)
                            const tickWork = tick.used > 0 ? tick.used : 1
                            used += tickWork
                            work += tickWork
                            steps = baseSteps + tick.countedSteps
                            if (!tick.done) break
                            if (mode === "advance") {
                                if (tick.selection) {
                                    current = y_compare_resolve_selection(tick.selection, effBase)
                                    steps = target.steps
                                    finish("ok")
                                } else {
                                    current = cap.slice()
                                    finish("cap")
                                }
                            } else {
                                current = countTargetArr.slice()
                                finish("ok")
                            }
                            break
                        }
                        if (!pending) {
                            pending = y_compare_next_generator(current, max, effBase, cap)
                        }
                        const tick = pending.next()
                        used++; work++
                        if (tick.done) {
                            if (ordinal_walk_arr_cmp(tick.value, current) <= 0) throw new Error("Y walk did not advance.")
                            current = tick.value
                            steps++
                            pending = null
                        }
                    }
                } catch (e) { finish("error", e.message) }
            }
            return { done: !!result, result, work, countedSteps: steps, current: current ? current.join(",") : null }
        },
    }
}

function y_compare_el(id) { return document.getElementById(`y_compare_${id}`) }
function y_compare_cancel(message = true) {
    y_compare_job++
    if (y_compare_timer !== null) ordinal_compare_clear_schedule(y_compare_timer)
    y_compare_timer = null
    y_compare_el("cancel").hidden = true
    if (message) y_compare_el("result").textContent = "Cancelled. No completed result was recorded."
}
function y_compare_set_mode(mode, save = true) {
    y_compare_cancel(false)
    y_compare_mode = mode === "advance" ? "advance" : "count"
    y_compare_el("target_group").hidden = y_compare_mode !== "count"
    y_compare_el("steps_group").hidden = y_compare_mode !== "advance"
    for (const name of ["count", "advance"]) {
        const button = y_compare_el(`mode_${name}`)
        button.classList.toggle("active", name === y_compare_mode)
        button.setAttribute("aria-selected", String(name === y_compare_mode))
    }
    y_compare_el("run").textContent = y_compare_mode === "advance" ? "Step Forward" : "Compare"
    if (save && typeof saveAllSettings === "function") saveAllSettings()
}
function y_compare_swap() {
    y_compare_cancel(false)
    const start = y_compare_el("start"), target = y_compare_el("target")
    const value = start.value
    start.value = target.value
    target.value = value
    if (typeof saveAllSettings === "function") saveAllSettings()
}
function y_compare_sync() {
    y_compare_cancel(false)
    const usingY = typeof sequence_system === "function" && sequence_system() === "Y"
    y_compare_el("max_terms").value = usingY ? y_analyzer_el("max_terms").value : String(ordinal_walk_limit())
    y_compare_el("base").value = usingY ? y_analyzer_el("base").value : String(ordinal_walk_base_limit())
    if (typeof saveAllSettings === "function") saveAllSettings()
}
function y_compare_run() {
    y_compare_cancel(false)
    const job = y_compare_job, mode = y_compare_mode, started = ordinal_walk_now()
    const worker = y_compare_create_worker(mode, y_compare_el("start").value,
        y_compare_el(mode === "advance" ? "steps" : "target").value,
        y_compare_el("max_terms").value, y_compare_el("base").value)
    const output = y_compare_el("result")
    y_compare_el("cancel").hidden = false
    function pump() {
        if (job !== y_compare_job) return
        const speed = Math.min(8, Math.max(0.25, Number(y_compare_el("speed").value) || 1))
        const tick = worker.step(Math.ceil(256 * speed), ordinal_walk_now() + 8 * speed)
        const fmt = ordinal_compare_format_bigint
        if (tick.done) {
            y_compare_timer = null
            y_compare_el("cancel").hidden = true
            const res = tick.result
            if (res.status === "error") { output.textContent = res.message; return }
            const cap = res.status === "cap" ? ` Reached the Y-only cap ${Y_COMPARE_CAP.join(',')} before all requested steps; no wraparound.` : ""
            const skipped = res.skippedTarget ? " Target is skipped by the current Base / Maximum terms settings; showing the first reached sequence above it." : ""
            const rate = ordinal_compare_format_rate(res.steps, ordinal_walk_now() - started)
            output.textContent = `${fmt(res.steps)} Y steps: ${res.start} → ${res.result}.${cap}${skipped} Maximum terms ${res.maxTerms}; Base ${res.base}. Measured average: ${rate} accounted Y steps/s (includes bulk skips and cached results).`
            return
        }
        const rate = ordinal_compare_format_rate(tick.countedSteps, ordinal_walk_now() - started)
        output.textContent = `${fmt(tick.countedSteps)} Y steps resolved; current sequence ${tick.current}; ${rate} accounted Y steps/s (includes bulk skips and cached results). Calculating…`
        y_compare_timer = ordinal_compare_schedule(pump)
    }
    pump()
}
for (const id of ["start", "target", "steps", "max_terms", "base", "speed"]) {
    const el = y_compare_el(id)
    if (el) {
        el.addEventListener("keydown", event => { if (event.key === "Enter") y_compare_run() })
        if (id !== "speed") el.addEventListener("input", () => y_compare_cancel(false))
    }
}
