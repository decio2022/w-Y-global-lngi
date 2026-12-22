var tt = 0
const analysisContainer = document.getElementById("analysis_container");
let st = (1782316800000 + 23 * 3600000) + 864 * 1000
// Continuous simulated time uses break_eternity Decimals. Real browser clocks,
// array indexes and the still-exact ordinal engines remain native integers.
var timeSpeed = new Decimal(1);
var timeOffset = new Decimal(0);
var virtualElapsed = new Decimal(Date.now() - st);
var lastRealTime = Date.now();

// Reject partial garbage which Decimal's permissive parser would accept.
// Support ordinary decimals, scientific notation, and repeated-e layers.
function parse_time_decimal(raw) {
    const text = String(raw ?? "").trim()
    if (!text) return new Decimal(0)
    if (!/^[+-]?(?:(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+(?:\.\d+)?)?|e{1,5}[+-]?\d+(?:\.\d+)?)$/i.test(text)) return null
    const value = new Decimal(text)
    return value.isFinite() ? value : null
}

function loadMisc() {
    try {
        const savedMisc = localStorage.getItem("lngi_app_misc");
        if (savedMisc) {
            const misc = JSON.parse(savedMisc);
            if (typeof misc.time === "number" && !isNaN(misc.time)) {
                player_time = misc.time;
            }
        }
    } catch (e) {
        console.error("Failed to load saved time:", e);
    }
}

// Load saved state immediately on page start
loadMisc();
var mpage = 0;

const speedInput = document.getElementById("input_timeSpeed");
const offsetInput = document.getElementById("input_timeOffset");

function resettime() {
    virtualElapsed = new Decimal(Date.now() - st)
    lastRealTime = Date.now()
    timeOffset = new Decimal(0)
    timeSpeed = new Decimal(1)
    speedInput.value = "1";
    offsetInput.value = "0";
    speedInput.setAttribute("aria-invalid", "false")
    offsetInput.setAttribute("aria-invalid", "false")
}

function revert_time_to_start() {
    // Cancel the current virtual elapsed time, including any speed changes.
    timeOffset = new Decimal(virtualElapsed).neg()
    if (offsetInput) offsetInput.value = timeOffset.div(1000).toString()
}

if (speedInput && offsetInput) {
    speedInput.addEventListener("input", function () {
        const val = parse_time_decimal(speedInput.value)
        const valid = val !== null && val.gte(0)
        speedInput.setAttribute("aria-invalid", String(!valid))
        if (valid) timeSpeed = val
    });

    offsetInput.addEventListener("input", function () {
        const val = parse_time_decimal(offsetInput.value)
        offsetInput.setAttribute("aria-invalid", String(val === null))
        if (val !== null) timeOffset = val.mul(1000)
    });
}
function formatSeconds(totalSeconds) {
    const value = new Decimal(totalSeconds)
    if (!value.isFinite()) return "Time unavailable"
    if (value.lte(0)) return "0 seconds";
    // Remainders of very large layered values are not meaningful at Decimal's
    // precision. Display a compact approximate year count instead of Infinity.
    if (value.gte(1e15)) return `approximately ${value.div(86400 * 365).toString()} years`;
    let s = value.toNumber();
    const years = Math.floor(s / (86400*365)); s %= (86400*365);
    const days = Math.floor(s / 86400); s %= 86400;
    const hours = Math.floor(s / 3600); s %= 3600;
    const minutes = Math.floor(s / 60); s %= 60;
    const seconds = s;
    const p = (val, unit) => val > 0 ? `${val} ${unit}${val > 1 ? 's' : ''}` : null;
    const parts = [
        p(years, 'year'),
        p(days, 'day'),
        p(hours, 'hour'),
        p(minutes, 'minute'),
        p(seconds.toFixed(2), 'second')
    ];

    return parts.filter(Boolean).join(' ');
}

let main_lngi_render_key = null
let y_visualizer_last_input = null
let y_visualizer_last_parsed = null
function current_y_analyzer_sequence() {
    const input = document.getElementById("true_y_input")
    const raw = input ? String(input.value ?? "") : ""
    const key = raw + "|" + (typeof true_y_is_bms === "function" && true_y_is_bms())
    if (key !== y_visualizer_last_input) {
        y_visualizer_last_input = key
        y_visualizer_last_parsed = typeof true_y_read_input === "function" ? true_y_read_input() : null
    }
    return y_visualizer_last_parsed && y_visualizer_last_parsed.ok ? y_visualizer_last_parsed.seq : null
}
function update_main_lngi_bar() {
    const isY = typeof sequence_system === "function" && sequence_system() === "Y"
    const progress = document.getElementById("bar/flexbox")
    if (progress) { progress.hidden = isY; progress.style.display = isY ? "none" : "" }
    const heading = document.getElementById("site_heading")
    if (heading) heading.textContent = isY ? "Termiunsfinity's Y walk" : "Termiunsfinity's ω-Y LNGI"
    if (isY) {
        const seq = current_y_analyzer_sequence() || "Invalid Y sequence"
        const content = document.getElementById("main_lngi_Content")
        if (content) content.textContent = seq
        document.title = `Y sequence: ${seq}`
        // Do not show ω-Y timeline percentages as Y walk progress.
        main_lngi_render_key = null
        return
    }
    const sequence = analysis_sequence()
    const value = analysis_value()
    const key = JSON.stringify([sequence, value])
    if (key === main_lngi_render_key) return
    main_lngi_render_key = key

    const clamped = Math.max(2, Math.min(ORDINAL_WALK_LNGI_CEILING, value))
    const percent = (clamped - 2) / (ORDINAL_WALK_LNGI_CEILING - 2) * 100
    const mainBar = document.getElementById("main_lngi_bar")
    if (mainBar) {
        mainBar.style.width = `${percent}%`
        mainBar.style.backgroundColor = `hsl(${percent},90%,70%)`
        mainBar.textContent = `${percent.toFixed(3)}% to ${ORDINAL_WALK_CAP_STR} (final milestone)`
        if (mainBar.parentElement) mainBar.parentElement.setAttribute("aria-label", mainBar.textContent)
    }
    const contentEl = document.getElementById("main_lngi_Content")
    if (contentEl) contentEl.textContent = sequence
    document.title = `ω-Y LNGI: ${sequence} → ${ORDINAL_WALK_CAP_STR}`
}

var super_list = []


function ntl(value, maxTerms = 0) {
    super_list = []
    const input = new Decimal(value)
    const whole = input.floor()
    var ord = `1,${Decimal.max(1, whole).toString()}`
    if (input.gt(20)) return [ord, input.toNumber(), 0]
    var truncated = false
    var steps = 0
    var m = new Decimal(1).sub(input.sub(input.trunc()))
    while (ord.length < 100 && ord.split(",").at(-1) < 1e8 && steps < 53) {
        super_list = super_list.concat([[ord, steps, m.toNumber()]])
        if (m.lte(1e-14)) break
        var exp = 0
        while (m.lte(1)) {
            steps = steps + 1
            m = m.mul(2)
            exp = exp + 1
        }
        var base = Y_Sequence.fs(ord, exp).split(",")
        var ordl = ord.split(",").length
        const next = base.slice(0, ordl + exp - 1).join(",")
        if (maxTerms && next.split(",").length > maxTerms) {
            truncated = true
            break
        }
        ord = next
        m = m.sub(1)
        if (ord.split(",").at(-1) == 1) {
            ord = ord.split(",");
            ord.pop();
            ord = ord.join(",");
            super_list.push([ord, steps, m.toNumber()]);
            steps = 69
            break;
        }
    }
    if (steps == 53) {
        ord = ord.split(",");
        ord.pop();
        ord = ord.join(",");
    }
    return [ord, m.toNumber(), exp, truncated]
}

function num_to_lngi(value, maxTerms = 0) {
    const m = new Decimal(value)
    const whole = m.trunc()
    return ntl(whole.add(0.5).add(m.sub(whole).mul(0.5)), maxTerms)
}

//1,3,4,2,5,6 => 4.007999420166016
//1,3,4,3 => 4.008056640625

const upg1 = 3.00000003846372
const upg2 = 3.00137462840000

const exp = 13.036562
const spd = 0.002001

function get_time_decimal(t) {
    return new Decimal(t).div(864000).add(1).log10().div(2).add(2)
}

function get_time_inv_decimal(n) {
    return Decimal.pow(10, new Decimal(n).sub(2).mul(2)).sub(1).mul(864000)
}

// Existing Date/number callers retain their original API. The live clock
// uses the Decimal variants so enormous times are not coerced to Infinity.
function get_time(t) {
    return get_time_decimal(t).toNumber()
}

function get_time_inv(n) {
    return get_time_inv_decimal(n).toNumber()
}

// Date only supports ±8.64e15 ms; keep larger Decimal durations visible.
function format_achievement_time(value, milliseconds = false) {
    const elapsed = get_time_inv_decimal(value)
    const timestamp = elapsed.add(st)
    if (!timestamp.isFinite() || timestamp.abs().gt(8640000000000000)) {
        return `Beyond calendar range (elapsed approximately ${elapsed.div(1000).toString()} seconds)`
    }
    const t = timestamp.toNumber()
    return new Date(t).toLocaleString() + (milliseconds ? ` <small><i>${(t % 1000).toFixed(3)}ms</i></small>` : "")
}

//converts a ω-Y sequence for display, never letting a notation's range stop the app
function safe_convert(ord, mode) {
    try {
        return convert_From_wY(ord, mode)
    } catch (e) {
        console.warn(`Can't convert ${ord} to ${mode}:`, e)
        return ord
    }
}

//The sequence the analysis part converts: the one searched in the Search tab,
//falling back to 1,1 when no (valid) sequence has been searched
function analysis_sequence() {
    return (typeof searched_ordinal == "string" && searched_ordinal != "") ? searched_ordinal : "1,1"
}

//The value of the searched ordinal (the value of 1,1 is 2)
function analysis_value() {
    return (typeof searched_value == "number" && isFinite(searched_value)) ? searched_value : 2
}

let shoRevealed = false
let lastMiscSaveTime = 0
let lastRenderedTimeHtml = ""
let lastRenderedTpsText = ""
const panelRenderCache = new Map()
const tpsElCache = document.getElementById("tps")
const timeElCache = document.getElementById("time")

function renderAnalysisPanels() {
    panelRenderCache.clear();
    analysisContainer.innerHTML = "";

    analysisPanels.forEach((panel) => {
        const card = document.createElement("div");
        card.className = "card resizable analysis-panel";
        card.id = panel.id; // Assign ID to prevent scraping all cards on property change
        card.style.flexBasis = `calc(${panel.width}% - ${(100 - panel.width) / 100 * 15}px)`;
        card.style.backgroundColor = `hsl(${panel.hue}, 85%, 82%)`;
        
        if (panel.height) {
            card.style.height = panel.height;
        }

        card.innerHTML = `
            <div class="analysis-header">
                <button class="remove">Remove</button>
                Width
                <select class="width">
                    <option value="33.33333333333">33%</option>
                    <option value="50">50%</option>
                    <option value="66.66666666666">66%</option>
                    <option value="100">100%</option>
                </select>
                Notation
                <select class="notation">
                    <option value="wY">ω-Y</option>
                    <option value="DBMS">DBMS</option>
                    <div class="SHO">
                        <option value="BMS">BMS</option>
                        <option value="2-shifted OCF">2-shifted OCF</option>
                        <option value="cOCF">cOCF</option>
                        <option value="EcOCF">Extended cOCF</option>
                        <option value="BcOCF">Bufed cOCF</option>
                        <option value="PMS">PMS</option>
                        <option value="AMS">AMS</option>
                        <option value="0Y">0-Y</option>
                        <option value="Vulcaniz">Vulcaniz</option>
                    </div>
                </select>
            </div>
            <div class="analysis-content"></div>
            <div class="resize-handle"></div>
        `;

        card.querySelector(".width").value = panel.width;
        card.querySelector(".notation").value = panel.notation;

        panel.element = card.querySelector(".analysis-content");

        // Action Handlers
        card.querySelector(".remove").onclick = () => {
            // Safe removal: update model array, then safely purge element from the DOM
            const index = analysisPanels.findIndex(p => p.id === panel.id);
            if (index !== -1) {
                analysisPanels.splice(index, 1);
            }
            card.remove(); // Removes node instantly without rebuilding the entire pane layout!
        };

        card.querySelector(".width").onchange = e => {
            panel.width = Number(e.target.value);
            card.style.flexBasis = `calc(${panel.width}% - ${(100 - panel.width) / 100 * 15}px)`;
        };

        card.querySelector(".notation").onchange = e => {
            panel.notation = e.target.value;
        };

        analysisContainer.appendChild(card);
        makeResizable(card, panel);
    });
}

document.getElementById("analysis_add").onclick = () => {
    analysisPanels.push({
        id: "panel_" + Math.random().toString(36).substr(2, 9),
        notation: document.getElementById("analysis_add_type").value,
        width: 50,
        hue: Math.floor(Math.random() * 360),
        height: "150px"
    });
    renderAnalysisPanels();
};

renderAnalysisPanels();


var tps = 0
var last_tick = Date.now()
let sync_mountain = document.getElementById("_UPDATEMODE")

// Sync the visualizer with the last valid main Analyzer input, not the clock.
// Invalid/empty Analyzer input pauses sync instead of overwriting the drawing.
function sync_visualizer_with_analyzer() {
    const status = document.getElementById("visualizer_sync_status")
    const setStatus = text => { if (status && status.textContent !== text) status.textContent = text }
    if (!sync_mountain || !sync_mountain.checked) {
        setStatus("")
        return
    }
    let seq = typeof searched_ordinal === "string" ? searched_ordinal : null
    if (typeof sequence_system === "function" && sequence_system() === "Y") {
        seq = current_y_analyzer_sequence()
    }
    if (!seq) {
        setStatus("Sync paused: enter a valid sequence in Analyzer.")
        return
    }
    const input = document.getElementById("input")
    if (input && input.value !== seq) {
        input.value = seq
        if (typeof renderer !== "undefined" && renderer && typeof renderer.requestDraw === "function") renderer.requestDraw(true)
    }
    setStatus("Synced with Analyzer.")
}

function getAnalysisRenderKey(panel, analysisSeq) {
    const compressBms = typeof compress_BMS !== "undefined" && compress_BMS ? !!compress_BMS.checked : false
    const formatCocf = typeof format_cOCF !== "undefined" && format_cOCF ? !!format_cOCF.checked : false
    const yTerms = typeof Y_Terms !== "undefined" && Y_Terms ? Y_Terms.valueAsNumber : ""
    const bmsTerms = typeof BMS_Terms !== "undefined" && BMS_Terms ? BMS_Terms.valueAsNumber : ""
    const limitMode = typeof ordinal_limit_mode === "function" ? ordinal_limit_mode() : "normal"
    const maxSum = limitMode === "sum" && typeof ordinal_walk_max_sum === "function" ? ordinal_walk_max_sum() : ""
    return `${analysisSeq}|${panel.notation}|${compressBms ? 1 : 0}|${formatCocf ? 1 : 0}|${yTerms}|${bmsTerms}|${limitMode}|${maxSum}`
}

if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    window.addEventListener("pagehide", () => {
        if (typeof saveMisc === "function") saveMisc()
    })
}

function update() {
    var now = Date.now();
    tps = 1000 / Math.max(1, now - last_tick);
    last_tick = now;
    var deltaRealTime = now - lastRealTime;
    lastRealTime = now;
    virtualElapsed = new Decimal(virtualElapsed).add(new Decimal(timeSpeed).mul(deltaRealTime));
    const elapsed = virtualElapsed.add(timeOffset)
    simulatedTime = elapsed.add(st);
    const currentValue = get_time_decimal(Decimal.max(0, elapsed))

    if (!shoRevealed && currentValue.gt(4)) {
        const q = document.getElementsByClassName("SHO")
        for (let i = 0; i < q.length; i++) {
            q[i].hidden = false
        }
        shoRevealed = true
    }

    const tpsText = `${tps.toFixed(1)} tps`
    if (tpsElCache && tpsText !== lastRenderedTpsText) {
        tpsElCache.textContent = tpsText
        lastRenderedTpsText = tpsText
    }
    //if the browser restored a typed search after the page loaded, catch up with it
    const search_input_el = document.getElementById("search_input")
    if (search_input_el && typeof search_time == "function" && search_input_el.value != last_search_input) {
        search_time()
    }
    update_main_lngi_bar()
    if (page == 3) sync_visualizer_with_analyzer()
    if (page == 2) {
        //the analysis part shows the sequence searched in the Search tab (1,1 if there's none)
        const analysis_seq = analysis_sequence();
        analysisPanels.forEach(panel => {
            if (!panel.element) return
            const renderKey = getAnalysisRenderKey(panel, analysis_seq)
            if (panelRenderCache.get(panel.id) === renderKey) return
            let txt = "";
            switch (panel.notation) {
                case "wY":
                    txt = "<i>" + analysis_seq + "</i>";
                    break;
                default:
                    //a searched sequence can leave a notation's range, never let that stop the app
                    txt = safe_convert(analysis_seq, panel.notation);
                    break;
            }
            panel.element.innerHTML = txt;
            panelRenderCache.set(panel.id, renderKey)
        })
    };



    
    const modifiedElapsedSeconds = Decimal.max(0, elapsed.div(1000));
    let timeStatusText = "";
    const trueElapsedSeconds = Math.max(0, (now - st) / 1000);
    const diff = modifiedElapsedSeconds.sub(trueElapsedSeconds);
    if (diff.abs().gt(0.1) || new Decimal(timeSpeed).sub(1).abs().gt(0.001)) {
        if (diff.gt(0)) {
            timeStatusText = ` <b style="color: red;">(forwarded ${formatSeconds(diff.abs())})</b>`;
        } else if (diff.lt(0)) {
            timeStatusText = ` <b style="color: blue;">(backwarded ${formatSeconds(diff.abs())})</b>`;
        }
    }
    const timeHtml =
        `Time elapsed: ${formatSeconds(modifiedElapsedSeconds)}${timeStatusText}
        <br><small>You spent ${formatSeconds(player_time)} on this tab (${(player_time / (trueElapsedSeconds) * 100).toFixed(5)}% of the actual runtime)</small>`;
    if (timeElCache && timeHtml !== lastRenderedTimeHtml) {
        timeElCache.innerHTML = timeHtml;
        lastRenderedTimeHtml = timeHtml;
    }



    // update_milestones(mpage) removed

    if (tps>1) player_time += 1 / tps
    if (!Number.isFinite(player_time)) {
        player_time = 0
    }

    

    if (now - lastMiscSaveTime >= 1000) {
        saveMisc()
        lastMiscSaveTime = now
    }
    requestAnimationFrame(update);
}
