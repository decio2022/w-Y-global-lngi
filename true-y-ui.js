// UI state for the actual Y sequence. The older strictly increasing ω-Y
// views remain separate and are not used by this selector.
let true_y_clicks = 0n
// User edits restart the next +1, while the edited sequence remains analyzable.
let true_y_restart_pending = false
let true_y_analyzer_job = 0, true_y_analyzer_timer = null
let true_y_compare_job = 0, true_y_compare_timer = null
let true_y_compare_last_step_array = null
let true_y_analyzer_copy_generation = 0, true_y_compare_copy_generation = 0
function true_y_el(id) { return document.getElementById(`true_y_${id}`) }
function true_y_save() { if (typeof saveAllSettings === "function") saveAllSettings() }
function true_y_restore_clicks(value) {
    const p = ordinal_walk_parse_steps(value ?? "0")
    true_y_clicks = p.ok ? p.steps : 0n
    true_y_el("clicks").textContent = `Y +1 clicks: ${ordinal_compare_format_bigint(true_y_clicks)}`
}
// Y Sum statistics are independent from the ω-Y walk and its storage.
let true_y_sum_leaderboard = new Map()
let true_y_sum_highest = null, true_y_sum_highest_seq = ""
function true_y_export_sum_state() {
    return { leaderboard: Object.fromEntries(true_y_sum_leaderboard),
        highest: true_y_sum_highest === null ? null : String(true_y_sum_highest), sequence: true_y_sum_highest_seq }
}
function true_y_restore_sum_state(state) {
    true_y_sum_leaderboard = new Map()
    true_y_sum_highest = null; true_y_sum_highest_seq = ""
    const settings = true_y_analyzer_settings()
    if (!settings.ok || settings.maxSum === null || !state || typeof state !== "object") return
    if (state.leaderboard && typeof state.leaderboard === "object" && !Array.isArray(state.leaderboard)) {
        for (const [sum, count] of Object.entries(state.leaderboard)) {
            if (/^\d+$/.test(sum) && BigInt(sum) <= BigInt(settings.maxSum) &&
                Number.isSafeInteger(count) && count > 0) true_y_sum_leaderboard.set(String(BigInt(sum)), count)
        }
    }
    if (typeof state.highest === "string" && /^\d+$/.test(state.highest) && typeof state.sequence === "string") {
        const parsed = true_y_parse(state.sequence, settings.maxSum)
        if (parsed.ok && ordinal_sequence_sum(parsed.arr) === BigInt(state.highest)) {
            true_y_sum_highest = BigInt(state.highest); true_y_sum_highest_seq = parsed.seq
        }
    }
}
function true_y_get_sorted_leaderboard() { return ordinal_sort_sum_leaderboard(true_y_sum_leaderboard) }
function true_y_render_leaderboard() {
    const settings = true_y_analyzer_settings()
    ordinal_render_leaderboard_data(settings.ok && settings.maxSum !== null,
        settings.ok ? settings.maxSum : null, true_y_get_sorted_leaderboard(), true_y_clicks, true)
}
function true_y_reset_sum_leaderboard(saveAfter = false) {
    true_y_sum_leaderboard = new Map()
    if (typeof ordinal_render_leaderboard === "function") ordinal_render_leaderboard()
    if (saveAfter) true_y_save()
}
function true_y_reset_sum_run() {
    true_y_sum_leaderboard = new Map()
    true_y_sum_highest = null; true_y_sum_highest_seq = ""
}
function true_y_record_current_sum() {
    const settings = true_y_analyzer_settings()
    if (!settings.ok || settings.maxSum === null) return
    const parsed = true_y_read_input(settings.maxSum)
    if (!parsed.ok) return
    const key = String(ordinal_sequence_sum(parsed.arr))
    true_y_sum_leaderboard.set(key, (true_y_sum_leaderboard.get(key) || 0) + 1)
    if (typeof ordinal_render_leaderboard === "function") ordinal_render_leaderboard()
}
function true_y_render_highest_sum(parsed, settings) {
    const el = true_y_el("highest_sum_result")
    if (!el) return
    const isSum = true_y_el("limit_mode").value === "sum"
    el.hidden = !isSum
    if (!isSum) { el.textContent = ""; return }
    if (settings.ok && parsed.ok) {
        const sum = ordinal_sequence_sum(parsed.arr)
        if (true_y_sum_highest === null || sum > true_y_sum_highest) {
            true_y_sum_highest = sum; true_y_sum_highest_seq = parsed.seq
        }
    }
    const bms = true_y_sum_highest !== null && true_y_is_bms() ? true_y_display_input(true_y_sum_highest_seq) : null
    const displayed = bms === null ? true_y_sum_highest_seq : `${bms} (${true_y_sum_highest_seq})`
    el.textContent = true_y_sum_highest === null ? "Highest sum: —" :
        `Highest sum: ${ordinal_compare_format_bigint(true_y_sum_highest)} (sequence: ${displayed})`
}
function true_y_analyzer_settings() {
    return true_y_settings(true_y_el("max_terms").value, true_y_el("base").value,
        true_y_el("limit_mode").value, true_y_el("max_sum").value)
}
function true_y_compare_settings() {
    return true_y_settings(true_y_el("compare_max_terms").value, true_y_el("compare_base").value,
        true_y_el("compare_limit_mode").value, true_y_el("compare_max_sum").value)
}
function true_y_is_bms() { return true_y_el("input_mode").value === "BMS" }
function true_y_read_input(maxSum = null) {
    const raw = true_y_el("input").value
    if (!true_y_is_bms()) return true_y_parse(raw, maxSum)
    const converted = bms_to_wy(raw)
    if (!converted.ok) return { ok: false, reason: "Enter a standard BMS sequence in the supported shared domain below 1,3." }
    return true_y_parse(converted.seq, maxSum)
}
function true_y_display_input(seq) {
    if (!true_y_is_bms()) return seq
    if (Y_Sequence.cmp(seq, [1, 3]) >= 0) return null
    try {
        const bms = wy_to_bms_string(seq), roundtrip = bms_to_wy(bms)
        return roundtrip.ok && roundtrip.seq === seq ? bms : null
    } catch (_) { return null }
}
function true_y_input_mode_changed() {
    const input = true_y_el("input"), isBms = true_y_is_bms()
    if (isBms) {
        const parsed = true_y_parse(input.value)
        if (parsed.ok) {
            const display = true_y_display_input(parsed.seq)
            if (display !== null) input.value = display
        }
        input.placeholder = "e.g. (0)(1)"
    } else {
        const converted = bms_to_wy(input.value)
        if (converted.ok) input.value = converted.seq
        input.placeholder = "e.g. 1,3,9"
    }
    true_y_analyzer_input_changed()
}
function true_y_limit_changed() {
    const settings = true_y_analyzer_settings(), sum = true_y_el("limit_mode").value === "sum"
    true_y_el("max_sum_wrap").hidden = !sum
    true_y_el("sum_jump_wrap").hidden = !sum
    true_y_el("ceiling").textContent = settings.ok ? `Walk limit: ${settings.cap.join(",")}` : "Walk limit: invalid settings"
    true_y_analyzer_input_changed()
    if (typeof update_page === "function") update_page()
    if (typeof ordinal_limit_mode_update_ui === "function") ordinal_limit_mode_update_ui()
}
function true_y_compare_limit_changed() {
    const settings = true_y_compare_settings(), sum = true_y_el("compare_limit_mode").value === "sum"
    true_y_el("compare_max_sum_wrap").hidden = !sum
    true_y_el("compare_ceiling").textContent = settings.ok ? `Walk limit: ${settings.cap.join(",")}. The Y walk stops at the limit in Compare.` : "Walk limit: invalid settings"
    true_y_compare_cancel(); true_y_save()
}
// Copy the input notation, matching ω-Y: Y sequences are parenthesized,
// while BMS input is copied as already-parenthesized columns.
function true_y_analyzer_copy() {
    const settings = true_y_analyzer_settings()
    const parsed = settings.ok ? true_y_read_input(settings.maxSum) : { ok: false, reason: settings.reason }
    const status = true_y_el("copy_status")
    if (!parsed.ok) { status.textContent = parsed.reason; return false }
    const text = ordinal_format_copied_sequence(true_y_el("input").value, true_y_is_bms())
    const generation = ++true_y_analyzer_copy_generation
    const report = copied => {
        if (generation === true_y_analyzer_copy_generation) status.textContent = copied
            ? `Copied: ${text}` : `Could not copy automatically; select and copy: ${text}`
    }
    const copied = ordinal_copy_to_clipboard(text, report)
    report(copied)
    return copied
}
function true_y_analyzer_cancel(message = false) {
    true_y_analyzer_job++
    if (true_y_analyzer_timer !== null) ordinal_compare_clear_schedule(true_y_analyzer_timer)
    true_y_analyzer_timer = null
    true_y_el("cancel").hidden = true
    true_y_el("plus_one").disabled = false
    if (message) true_y_el("result").textContent = "Cancelled. The sequence was not changed."
}
// The ordinary DBMS converter is reversible only in its shared domain. Above
// it (for example 1,3 versus 1,2), formatting its raw mountain would silently
// report a different sequence. Do not substitute the ω-Y higher converter.
function true_y_format_dbms(seq) {
    const matrix = Y_to_DBMS(seq)
    const decoded = dbms_to_wy_array(matrix)
    if (!decoded || decoded.join(",") !== seq) return null
    const option = typeof compress_BMS !== "undefined" && compress_BMS ? compress_BMS : document.getElementById("compress_bms")
    return matrix.map(col => {
        let end = col.length
        if (option && option.checked) while (end > 0 && col[end - 1] === 0) end--
        return `(${col.slice(0, end).join(",")})`
    }).join("")
}
function true_y_analyze() {
    const settings = true_y_analyzer_settings()
    const parsed = settings.ok ? true_y_read_input(settings.maxSum) : { ok: false, reason: settings.reason }
    true_y_el("clicks").textContent = `Y +1 clicks: ${ordinal_compare_format_bigint(true_y_clicks)}`
    if (settings.ok) true_y_el("ceiling").textContent = `Walk limit: ${settings.cap.join(",")}`
    true_y_el("result").textContent = !parsed.ok ? parsed.reason : !settings.ok ? settings.reason :
        `Standard Y sequence: ${parsed.seq}. ${parsed.arr.length} terms.` +
        (!true_y_restart_pending && Y_Sequence.cmp(parsed.arr, settings.cap) === 0 ? " The next +1 restarts at 1,1." : "")
    if (true_y_restart_pending) true_y_el("result").textContent += " The next +1 will restart at 1,1."
    true_y_el("sum_result").textContent = parsed.ok ? ordinal_format_sum(parsed.arr, settings.maxSum) : ""
    true_y_render_highest_sum(parsed, settings)
    let notation = parsed.ok ? parsed.seq : "Invalid Y sequence"
    if (parsed.ok && true_y_el("notation").value === "BMS") {
        try {
            const bms = wy_to_bms_string(parsed.seq), roundtrip = bms_to_wy(bms)
            notation = roundtrip.ok && roundtrip.seq === parsed.seq ? bms : "BMS unavailable for this sequence."
        } catch (_) { notation = "BMS unavailable for this sequence." }
    } else if (parsed.ok && true_y_el("notation").value === "DBMS") {
        try { notation = true_y_format_dbms(parsed.seq) || "DBMS unavailable for this Y sequence." }
        catch (_) { notation = "DBMS unavailable for this Y sequence." }
    }
    true_y_el("analysis_content").textContent = notation
    return parsed.ok && settings.ok ? parsed : { ok: false, reason: parsed.ok ? settings.reason : parsed.reason }
}
function true_y_analyzer_input_changed(restart = false) {
    true_y_analyzer_cancel()
    if (restart) true_y_restart_pending = true
    if (typeof visualizer_y_cancel === "function") visualizer_y_cancel()
    true_y_clicks = 0n
    true_y_reset_sum_run()
    true_y_analyzer_copy_generation++
    true_y_el("copy_status").textContent = ""
    true_y_analyze()
    if (typeof ordinal_render_leaderboard === "function") ordinal_render_leaderboard()
    true_y_save()
}
function true_y_analyzer_reset() {
    true_y_analyzer_cancel()
    true_y_analyzer_copy_generation++
    true_y_el("copy_status").textContent = ""
    if (typeof visualizer_y_cancel === "function") visualizer_y_cancel()
    true_y_el("input").value = true_y_display_input("1,1") || "1,1"
    true_y_clicks = 0n
    true_y_restart_pending = false
    true_y_reset_sum_run()
    true_y_analyze(); if (typeof ordinal_render_leaderboard === "function") ordinal_render_leaderboard(); true_y_save()
}
function true_y_analyzer_plus_one() {
    true_y_analyzer_cancel()
    const parsed = true_y_analyze(), settings = true_y_analyzer_settings()
    if (!settings.ok) return
    // Restart on the next click even if the newly entered sequence is invalid;
    // invalid settings must be corrected before a walk can start.
    if (true_y_restart_pending || (parsed.ok && Y_Sequence.cmp(parsed.arr, settings.cap) >= 0)) {
        if (true_y_restart_pending) true_y_reset_sum_run()
        true_y_el("input").value = true_y_display_input("1,1") || "1,1"
        true_y_restart_pending = false
        true_y_clicks++
        true_y_record_current_sum()
        true_y_analyzer_copy()
        true_y_analyze(); true_y_save()
        if (typeof sync_visualizer_with_analyzer === "function") sync_visualizer_with_analyzer()
        return
    }
    if (!parsed.ok) return
    const worker = true_y_create_worker("advance", parsed.seq, 1n, settings.max, settings.base, settings.maxSum)
    const job = true_y_analyzer_job
    true_y_el("plus_one").disabled = true; true_y_el("cancel").hidden = false
    function pump() {
        if (job !== true_y_analyzer_job) return
        const tick = worker.step(1, ordinal_walk_now() + 8)
        if (!tick.done) {
            true_y_el("result").textContent = "Finding the next Y sequence…"
            true_y_analyzer_timer = ordinal_compare_schedule(pump); return
        }
        true_y_analyzer_timer = null; true_y_el("plus_one").disabled = false; true_y_el("cancel").hidden = true
        if (tick.result.status === "error") { true_y_el("result").textContent = tick.result.message; return }
        // Apply the Analyzer-only shortcut after the exact ordinary +1, without
        // changing Compare or an independently stepped Visualizer.
        let resultSeq = tick.result.result
        const jumpThreshold = settings.maxSum !== null ? ordinal_sum_jump_threshold("true_y") : null
        if (jumpThreshold !== null) {
            const ordinary = resultSeq.split(",").map(Number)
            resultSeq = ordinal_sum_jump_last(parsed.arr, ordinary, settings.max, settings.maxSum, true, jumpThreshold,
                true_y_standard,
                candidate => true_y_maximize(candidate, settings.base, settings.max, settings.maxSum) === candidate.join(","),
                true_y_is_bms() ? candidate => true_y_display_input(candidate.join(",")) !== null : null).join(",")
        }
        // BMS conversion is available only on the converter's shared domain.
        const displayed = true_y_display_input(resultSeq)
        if (displayed === null && Y_Sequence.cmp(resultSeq, [1, 3]) < 0) {
            true_y_el("result").textContent = "The next Y sequence cannot be represented by the supported BMS converter; switch to Y input."
            return
        }
        if (displayed === null) true_y_el("input").value = true_y_display_input("1,1")
        else true_y_el("input").value = displayed
        true_y_analyzer_copy()
        true_y_clicks += tick.result.steps
        true_y_record_current_sum()
        true_y_analyze(); true_y_save()
        if (typeof sync_visualizer_with_analyzer === "function") sync_visualizer_with_analyzer()
    }
    pump()
}
function true_y_compare_cancel(message = false) {
    true_y_compare_job++
    if (true_y_compare_timer !== null) ordinal_compare_clear_schedule(true_y_compare_timer)
    true_y_compare_timer = null
    true_y_el("compare_cancel").hidden = true
    if (message) true_y_el("compare_result").textContent = "Cancelled. No completed result was recorded."
}
function true_y_compare_sync() {
    true_y_compare_cancel()
    true_y_el("compare_max_terms").value = true_y_el("max_terms").value
    true_y_el("compare_base").value = true_y_el("base").value
    true_y_el("compare_limit_mode").value = true_y_el("limit_mode").value
    true_y_el("compare_max_sum").value = true_y_el("max_sum").value
    true_y_compare_limit_changed()
    true_y_save()
}
function true_y_use_compare(which) {
    const parsed = true_y_analyze()
    if (!parsed.ok) return
    true_y_compare_cancel(); true_y_compare_sync()
    true_y_el(which === "target" ? "compare_target" : "compare_start").value = parsed.seq
    true_y_el("compare_result").textContent = "Sequence and settings copied from Y Analyzer."
    page = 14; update_page(); true_y_save()
}
function true_y_compare_use_analyzer(which) {
    const parsed = true_y_analyze()
    if (!parsed.ok) return
    true_y_compare_cancel()
    true_y_el(which === "target" ? "compare_target" : "compare_start").value = parsed.seq
    true_y_save()
}
function true_y_compare_swap() {
    true_y_compare_cancel()
    const start = true_y_el("compare_start"), target = true_y_el("compare_target")
    const old = start.value; start.value = target.value; target.value = old
    true_y_save()
}
function true_y_compare_set_mode(mode) {
    true_y_el("compare_mode").value = mode === "advance" ? "advance" : "count"
    true_y_compare_mode_changed()
}
function true_y_compare_open(seq) {
    true_y_analyzer_cancel()
    if (typeof visualizer_y_cancel === "function") visualizer_y_cancel()
    true_y_restart_pending = true
    true_y_reset_sum_run()
    true_y_analyzer_copy_generation++
    true_y_el("copy_status").textContent = ""
    for (const name of ["max_terms", "base", "limit_mode", "max_sum"]) true_y_el(name).value = true_y_el(`compare_${name}`).value
    true_y_el("max_sum_wrap").hidden = true_y_el("limit_mode").value !== "sum"
    true_y_el("sum_jump_wrap").hidden = true_y_el("limit_mode").value !== "sum"
    true_y_el("input").value = true_y_display_input(seq) || seq
    if (true_y_is_bms() && true_y_display_input(seq) === null) true_y_el("input_mode").value = "Y"
    true_y_clicks = 0n; true_y_analyze()
    if (typeof ordinal_render_leaderboard === "function") ordinal_render_leaderboard()
    true_y_save()
    page = 13; update_page()
}
function true_y_compare_copy_status(array, copied, generation) {
    if (typeof document === "undefined" || !document || generation !== true_y_compare_copy_generation || true_y_compare_last_step_array !== array) return
    const status = true_y_el("compare_array_copy_status")
    if (status) status.textContent = copied
        ? `Copied ${array.length} ${array.length === 1 ? "sequence" : "sequences"} to clipboard.`
        : `Generated ${array.length} ${array.length === 1 ? "sequence" : "sequences"}; click Copy array or copy from below.`
}
function true_y_compare_copy_last_array() {
    if (!Array.isArray(true_y_compare_last_step_array) || !true_y_compare_last_step_array.length) return false
    const array = true_y_compare_last_step_array, generation = ++true_y_compare_copy_generation
    const report = copied => true_y_compare_copy_status(array, copied, generation)
    const copied = ordinal_copy_to_clipboard(ordinal_compare_format_step_array(array), report)
    report(copied)
    return copied
}
function true_y_compare_array_html(array, copied) {
    if (!Array.isArray(array) || !array.length) return ""
    const head = 500, tail = 100
    const preview = array.length > head + tail
        ? array.slice(0, head).join("\n") + `\n... (${(array.length - head - tail).toLocaleString("en-US")} more sequences; full ${array.length.toLocaleString("en-US")} available via Copy array) ...\n` + array.slice(-tail).join("\n")
        : ordinal_compare_format_step_array(array)
    const status = copied ? `Copied ${array.length} ${array.length === 1 ? "sequence" : "sequences"} to clipboard.`
        : `Generated ${array.length} ${array.length === 1 ? "sequence" : "sequences"}; copy from below or click Copy array.`
    return `<div class="compare-array-box"><div class="compare-help" id="true_y_compare_array_copy_status" role="status">${ordinal_compare_escape(status)}</div>` +
        `<pre class="compare-array-preview">${ordinal_compare_escape(preview)}</pre></div>`
}
function true_y_compare_speed() {
    const value = Number(true_y_el("compare_speed").value)
    return Number.isFinite(value) && value > 0 ? Math.max(0.25, Math.min(8, value)) : 1
}
function true_y_compare_run() {
    true_y_compare_cancel()
    true_y_compare_last_step_array = null
    true_y_compare_copy_generation++
    const mode = true_y_el("compare_mode").value === "advance" ? "advance" : "count"
    const settings = true_y_compare_settings()
    if (!settings.ok) { true_y_el("compare_result").textContent = settings.reason; return }
    const worker = true_y_create_worker(mode, true_y_el("compare_start").value,
        true_y_el(mode === "advance" ? "compare_steps" : "compare_target").value,
        settings.max, settings.base, settings.maxSum, true)
    const job = true_y_compare_job
    true_y_el("compare_cancel").hidden = false
    function pump() {
        if (job !== true_y_compare_job) return
        const speed = true_y_compare_speed()
        const tick = worker.step(Math.max(1, Math.floor(64 * speed)), ordinal_walk_now() + 8 * speed)
        if (!tick.done) {
            true_y_el("compare_result").textContent = `${ordinal_compare_format_bigint(tick.countedSteps)} exact Y steps resolved; current ${tick.current}. Calculating… (work rate ×${speed}${worker.engine ? `; ${worker.engine}` : ""})`
            true_y_compare_timer = ordinal_compare_schedule(pump); return
        }
        true_y_compare_timer = null; true_y_el("compare_cancel").hidden = true
        const res = tick.result, out = true_y_el("compare_result")
        if (res.status === "error") { out.textContent = res.message; return }
        const esc = ordinal_compare_escape, num = ordinal_compare_format_bigint(res.steps)
        true_y_compare_last_step_array = Array.isArray(res.stepArray)
            ? res.stepArray.map(seq => ordinal_format_copied_sequence(seq, false)) : null
        const array = true_y_compare_last_step_array, generation = ++true_y_compare_copy_generation
        const copied = array
            ? ordinal_copy_to_clipboard(ordinal_compare_format_step_array(array), ok => true_y_compare_copy_status(array, ok, generation)) : false
        const copyButton = true_y_compare_last_step_array
            ? `<button type="button" class="compare-helper-btn" onclick="true_y_compare_copy_last_array()">Copy array (${true_y_compare_last_step_array.length})</button>` : ""
        const arrayHtml = true_y_compare_array_html(true_y_compare_last_step_array, copied)
        const row = (label, seq) => `<div class="compare-result-row"><span class="compare-result-row-label">${label}</span><span class="compare-result-seq">${esc(seq)}</span></div>`
        out.innerHTML = `<div class="compare-result-header"><div class="compare-result-steps">${num} ${res.steps === 1n ? "step" : "steps"}</div>` +
            `<div class="compare-result-meta">Maximum terms: ${esc(String(settings.max))}, Base: ${esc(String(settings.base))}` +
            (settings.maxSum === null ? "" : `, Max sum: ${settings.maxSum}`) + `</div></div>` +
            `<div class="compare-result-grid">${row("Start", res.start)}` +
            (mode === "count" ? row("Target", res.target) : "") + row(mode === "count" && !res.skippedTarget ? "Reached" : "Lands on", res.result) + `</div>` +
            (res.status === "cap" ? `<div class="compare-result-note">Reached ${esc(settings.cap.join(","))} before all requested steps; Compare does not wrap.</div>` : "") +
            (res.skippedTarget ? `<div class="compare-result-note">Target is skipped under these settings; showing the first reached sequence above it.</div>` : "") +
            `<div class="compare-result-actions"><button type="button" class="compare-helper-btn" onclick="true_y_compare_open('${res.result}')">Open ${esc(res.result)} in Analyzer</button>${copyButton}</div>` +
            arrayHtml
    }
    pump()
}
function true_y_compare_mode_changed() {
    true_y_compare_cancel()
    const advance = true_y_el("compare_mode").value === "advance"
    true_y_el("compare_target_group").hidden = advance
    true_y_el("compare_steps_group").hidden = !advance
    true_y_el("compare_run").textContent = advance ? "Step Forward" : "Compare"
    for (const mode of ["count", "advance"]) {
        const tab = true_y_el(`compare_tab_${mode}`), active = (mode === "advance") === advance
        tab.classList.toggle("active", active); tab.setAttribute("aria-selected", String(active))
    }
    true_y_save()
}
for (const id of ["input", "max_terms", "base", "max_sum"]) {
    const el = true_y_el(id)
    if (el) el.addEventListener("input", () => true_y_analyzer_input_changed(id !== "max_sum"))
}
for (const id of ["compare_start", "compare_target", "compare_steps", "compare_max_terms", "compare_base", "compare_max_sum"]) {
    const el = true_y_el(id)
    if (el) el.addEventListener("input", () => { true_y_compare_limit_changed() })
}
for (const id of ["sum_jump_enabled", "sum_jump_threshold"]) {
    const el = true_y_el(id)
    if (el) el.addEventListener("input", () => { true_y_analyzer_cancel(); true_y_save() })
}
const trueYCompareSpeed = true_y_el("compare_speed")
if (trueYCompareSpeed) trueYCompareSpeed.addEventListener("input", true_y_save)
const trueYCompression = document.getElementById("compress_bms")
if (trueYCompression) trueYCompression.addEventListener("change", () => {
    if (typeof sequence_system !== "function" || sequence_system() === "Y") true_y_analyze()
})
window.addEventListener("DOMContentLoaded", () => {
    const sum = true_y_el("limit_mode").value === "sum", settings = true_y_analyzer_settings()
    true_y_el("max_sum_wrap").hidden = !sum
    true_y_el("sum_jump_wrap").hidden = !sum
    if (settings.ok) true_y_el("ceiling").textContent = `Walk limit: ${settings.cap.join(",")}`
    true_y_analyze(); true_y_compare_limit_changed(); true_y_compare_mode_changed()
})

// The base Mt. Fuji uses the same ordinary difference mountain helper as
// the converter; unlike the ω-Y renderer it does not add higher dimensions.
function true_y_mountain_rows(arr) { return calcMountain(arr) }
