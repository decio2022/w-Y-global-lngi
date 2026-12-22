// UI state for the actual Y sequence. The older strictly increasing ω-Y
// views remain separate and are not used by this selector.
let true_y_clicks = 0n
let true_y_analyzer_job = 0, true_y_analyzer_timer = null
let true_y_compare_job = 0, true_y_compare_timer = null
function true_y_el(id) { return document.getElementById(`true_y_${id}`) }
function true_y_save() { if (typeof saveAllSettings === "function") saveAllSettings() }
function true_y_restore_clicks(value) {
    const p = ordinal_walk_parse_steps(value ?? "0")
    true_y_clicks = p.ok ? p.steps : 0n
    true_y_el("clicks").textContent = `Y +1 clicks: ${ordinal_compare_format_bigint(true_y_clicks)}`
}
function true_y_analyzer_settings() { return true_y_settings(true_y_el("max_terms").value, true_y_el("base").value) }
function true_y_analyzer_cancel(message = false) {
    true_y_analyzer_job++
    if (true_y_analyzer_timer !== null) ordinal_compare_clear_schedule(true_y_analyzer_timer)
    true_y_analyzer_timer = null
    true_y_el("cancel").hidden = true
    true_y_el("plus_one").disabled = false
    if (message) true_y_el("result").textContent = "Cancelled. The sequence was not changed."
}
function true_y_analyze() {
    const parsed = true_y_parse(true_y_el("input").value)
    const settings = true_y_analyzer_settings()
    true_y_el("clicks").textContent = `Y +1 clicks: ${ordinal_compare_format_bigint(true_y_clicks)}`
    true_y_el("result").textContent = !parsed.ok ? parsed.reason : !settings.ok ? settings.reason :
        `Standard Y sequence: ${parsed.seq}. ${parsed.arr.length} terms.` +
        (parsed.seq === "1,10" ? " The next +1 restarts at 1,1." : "")
    return parsed.ok && settings.ok ? parsed : { ok: false, reason: parsed.ok ? settings.reason : parsed.reason }
}
function true_y_analyzer_input_changed() {
    true_y_analyzer_cancel()
    if (typeof visualizer_y_cancel === "function") visualizer_y_cancel()
    true_y_clicks = 0n
    true_y_analyze()
    true_y_save()
}
function true_y_analyzer_reset() {
    true_y_analyzer_cancel()
    if (typeof visualizer_y_cancel === "function") visualizer_y_cancel()
    true_y_el("input").value = "1,1"
    true_y_clicks = 0n
    true_y_analyze(); true_y_save()
}
function true_y_analyzer_plus_one() {
    true_y_analyzer_cancel()
    const parsed = true_y_analyze(), settings = true_y_analyzer_settings()
    if (!parsed.ok) return
    if (parsed.seq === "1,10") {
        true_y_el("input").value = "1,1"
        true_y_clicks++
        true_y_analyze(); true_y_save()
        if (typeof sync_visualizer_with_analyzer === "function") sync_visualizer_with_analyzer()
        return
    }
    const worker = true_y_create_worker("advance", parsed.seq, 1n, settings.max, settings.base)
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
        true_y_el("input").value = tick.result.result
        true_y_clicks += tick.result.steps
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
function true_y_compare_run() {
    true_y_compare_cancel()
    const mode = true_y_el("compare_mode").value === "advance" ? "advance" : "count"
    const worker = true_y_create_worker(mode, true_y_el("compare_start").value,
        true_y_el(mode === "advance" ? "compare_steps" : "compare_target").value,
        true_y_el("compare_max_terms").value, true_y_el("compare_base").value)
    const job = true_y_compare_job
    true_y_el("compare_cancel").hidden = false
    function pump() {
        if (job !== true_y_compare_job) return
        const tick = worker.step(64, ordinal_walk_now() + 8)
        if (!tick.done) {
            true_y_el("compare_result").textContent = `${ordinal_compare_format_bigint(tick.countedSteps)} exact Y steps resolved; current ${tick.current}. Calculating…`
            true_y_compare_timer = ordinal_compare_schedule(pump); return
        }
        true_y_compare_timer = null; true_y_el("compare_cancel").hidden = true
        const res = tick.result
        if (res.status === "error") { true_y_el("compare_result").textContent = res.message; return }
        true_y_el("compare_result").textContent = `${ordinal_compare_format_bigint(res.steps)} Y steps: ${res.start} → ${res.result}.` +
            (res.status === "cap" ? " Reached 1,10 before all requested steps; Compare does not wrap." : "") +
            (res.skippedTarget ? " Target is skipped under these settings; showing the first reached sequence above it." : "")
    }
    pump()
}
function true_y_compare_mode_changed() {
    true_y_compare_cancel()
    const advance = true_y_el("compare_mode").value === "advance"
    true_y_el("compare_target_group").hidden = advance
    true_y_el("compare_steps_group").hidden = !advance
    true_y_save()
}
for (const id of ["input", "max_terms", "base"]) {
    const el = true_y_el(id)
    if (el) el.addEventListener("input", true_y_analyzer_input_changed)
}
for (const id of ["compare_start", "compare_target", "compare_steps", "compare_max_terms", "compare_base"]) {
    const el = true_y_el(id)
    if (el) el.addEventListener("input", () => { true_y_compare_cancel(); true_y_save() })
}
window.addEventListener("DOMContentLoaded", () => { true_y_analyze(); true_y_compare_mode_changed() })

// The base Mt. Fuji uses the same ordinary difference mountain helper as
// the converter; unlike the ω-Y renderer it does not add higher dimensions.
function true_y_mountain_rows(arr) { return calcMountain(arr) }
