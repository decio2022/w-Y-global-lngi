// Separate Y Analyzer state; it uses the same ceiling as Y Compare.
// Never write search_input, omega-Y progress, or its walk click counter.
const Y_ANALYZER_CAP = Y_COMPARE_CAP
let y_analyzer_job = 0
let y_analyzer_timer = null
let y_analyzer_clicks = 0n
// Highest term in the current run, including its starting sequence.
let y_analyzer_highest_term = null

function y_analyzer_el(id) { return document.getElementById(`y_analyzer_${id}`) }
function y_analyzer_save() {
    if (typeof saveAllSettings === "function") saveAllSettings()
}
function y_analyzer_settings() {
    const max = Number(y_analyzer_el("max_terms").value)
    const base = Number(y_analyzer_el("base").value)
    return Number.isSafeInteger(max) && max >= 2 && Number.isSafeInteger(base) && base >= 2
        ? { ok: true, max, base }
        : { ok: false, reason: "Maximum terms and Base must be integers of at least 2." }
}
function y_analyzer_cancel(message = true) {
    y_analyzer_job++
    if (y_analyzer_timer !== null) ordinal_compare_clear_schedule(y_analyzer_timer)
    y_analyzer_timer = null
    y_analyzer_el("cancel").hidden = true
    y_analyzer_el("plus_one").disabled = false
    if (message) y_analyzer_el("result").textContent = "Cancelled. The sequence was not changed."
}
function y_analyzer_update_clicks() {
    y_analyzer_el("clicks").textContent = `Y +1 clicks: ${ordinal_compare_format_bigint(y_analyzer_clicks)}`
}
function y_analyzer_update_highest() {
    const el = y_analyzer_el("highest_term")
    if (el) el.textContent = `Highest term in this run: ${y_analyzer_highest_term === null ? "—" : y_analyzer_highest_term}`
}
function y_analyzer_restore_highest(value) {
    // Treat missing/corrupt legacy saved values as unset; analysis below will
    // initialize the peak from the currently saved valid sequence.
    y_analyzer_highest_term = typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : null
    y_analyzer_update_highest()
}

function y_analyzer_analyze() {
    const parsed = y_compare_parse(y_analyzer_el("input").value, Y_ANALYZER_CAP)
    const result = y_analyzer_el("result")
    const details = y_analyzer_el("details")
    const notation = y_analyzer_el("notation_result")
    details.textContent = ""
    notation.textContent = ""
    y_analyzer_update_clicks()
    if (!parsed.ok) {
        result.textContent = parsed.reason.replace("Y Compare has a separate cap", "Y Analyzer has a cap")
        return parsed
    }
    const largest = parsed.arr[parsed.arr.length - 1]
    y_analyzer_highest_term = Math.max(y_analyzer_highest_term ?? 0, largest)
    y_analyzer_update_highest()
    const settings = y_analyzer_settings()
    if (!settings.ok) { result.textContent = settings.reason; return settings }
    result.textContent = `Valid strictly increasing standard Y sequence: ${parsed.seq}.` +
        (parsed.seq === Y_ANALYZER_CAP.join(",") ? " Y ceiling reached; +1 stops here." : "")
    const gaps = parsed.arr.slice(1).map((value, i) => value - parsed.arr[i])
    details.textContent = `${parsed.arr.length} terms. Consecutive differences: ${gaps.join(", ")}. ` +
        `Maximum terms ${settings.max}; Base ${settings.base}.` +
        (parsed.arr.length > settings.max ? " This input exceeds Maximum terms; +1 will carry to a sequence within the limit." : "")
    y_analyzer_render_notation(parsed.seq)
    return parsed
}

// Use the same notation converters as the original Analyzer. Out-of-domain
// conversions must not imply that an echoed Y word is a successful conversion.
function y_analyzer_render_notation(seq) {
    const output = y_analyzer_el("notation_result")
    const mode = y_analyzer_el("notation").value
    if (mode === "Y") { output.textContent = seq; return }
    if (!["DBMS", "BMS", "EcOCF"].includes(mode)) {
        output.textContent = "Choose a supported notation."
        return
    }
    try {
        const converted = String(convert_From_wY(seq, mode))
        const displayedInput = trimStringList(seq, document.getElementById("Y_Terms").valueAsNumber)
        if (!converted || converted === seq || converted === displayedInput) {
            output.textContent = `${mode} conversion is not available for this sequence. Y: ${seq}`
        } else if (mode === "EcOCF") {
            // Converter-generated ordinal markup, never raw input HTML.
            output.innerHTML = converted
        } else {
            output.textContent = converted
        }
    } catch (_) { output.textContent = `${mode} conversion is not available for this sequence. Y: ${seq}` }
}

function y_analyzer_input_changed(sequenceChanged = false) {
    if (typeof visualizer_y_cancel === "function") visualizer_y_cancel()
    y_analyzer_cancel(false)
    y_analyzer_clicks = 0n
    if (sequenceChanged) {
        y_analyzer_highest_term = null
        y_analyzer_update_highest()
    }
    y_analyzer_analyze()
    y_analyzer_save()
}
function y_analyzer_reset() {
    y_analyzer_cancel(false)
    y_analyzer_el("input").value = "1,2"
    y_analyzer_clicks = 0n
    y_analyzer_highest_term = null
    y_analyzer_analyze()
    y_analyzer_save()
}
function y_analyzer_restore_clicks(value) {
    const parsed = ordinal_walk_parse_steps(value ?? "0")
    y_analyzer_clicks = parsed.ok ? parsed.steps : 0n
    y_analyzer_update_clicks()
}

function y_analyzer_plus_one() {
    y_analyzer_cancel(false)
    const parsed = y_analyzer_analyze()
    if (!parsed.ok || parsed.seq === Y_ANALYZER_CAP.join(",")) return
    const settings = y_analyzer_settings()
    const worker = y_compare_create_worker("advance", parsed.seq, 1n, settings.max, settings.base, Y_ANALYZER_CAP)
    const job = y_analyzer_job
    y_analyzer_el("plus_one").disabled = true
    y_analyzer_el("cancel").hidden = false
    function pump() {
        if (job !== y_analyzer_job) return
        const tick = worker.step(128, ordinal_walk_now() + 8)
        if (tick.done) {
            y_analyzer_timer = null
            y_analyzer_el("plus_one").disabled = false
            y_analyzer_el("cancel").hidden = true
            if (tick.result.status === "error") {
                y_analyzer_el("result").textContent = tick.result.message
                return
            }
            y_analyzer_el("input").value = tick.result.result
            y_analyzer_clicks += tick.result.steps
            y_analyzer_analyze()
            y_analyzer_save()
            if (typeof sequence_system === "function" && sequence_system() === "Y" &&
                typeof sync_visualizer_with_analyzer === "function") sync_visualizer_with_analyzer()
            return
        }
        y_analyzer_el("result").textContent = "Finding the next strictly increasing Y sequence…"
        y_analyzer_timer = ordinal_compare_schedule(pump)
    }
    pump()
}

function y_analyzer_use_compare(which) {
    y_analyzer_cancel(false)
    const parsed = y_analyzer_analyze()
    if (!parsed.ok) return
    y_compare_cancel(false)
    y_compare_el(which === "target" ? "target" : "start").value = parsed.seq
    y_compare_el("max_terms").value = y_analyzer_el("max_terms").value
    y_compare_el("base").value = y_analyzer_el("base").value
    y_compare_el("result").textContent = "Sequence and settings copied from Y Analyzer. Choose a mode and run."
    page = 9
    update_page()
    y_analyzer_save()
}

for (const id of ["input", "max_terms", "base"]) {
    const el = y_analyzer_el(id)
    if (!el) continue
    el.addEventListener("input", () => y_analyzer_input_changed(id === "input"))
    el.addEventListener("keydown", event => {
        if (event.key === "Enter") { y_analyzer_cancel(false); y_analyzer_analyze() }
    })
}
if (y_analyzer_el("notation")) y_analyzer_el("notation").addEventListener("change", () => {
    y_analyzer_analyze()
    y_analyzer_save()
})
window.addEventListener("DOMContentLoaded", () => y_analyzer_analyze())
