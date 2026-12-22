function getMostRemarkable(startTime, endTime) {

    if (endTime < st)
        return "Too early!";

    const ub = get_time(endTime - st);
    const lb = get_time(startTime - st);

    let int = 1;

    while (Math.floor(ub * int) / int == Math.floor(lb * int) / int)
        int *= 2;

    const x = Math.floor(ub * int) / int;
    const ord = num_to_lngi(x)[0];

    return {
        value: x,
        ordinal: ord,
        time: new Date(get_time_inv(x) + st)
    };
}

function updateDay() {

    const d = new Date(document.getElementById("mile_date").value);

    if (isNaN(d)) {
        document.getElementById("day_result").innerHTML = "...";
        return;
    }

    d.setHours(0, 0, 0, 0);

    const r = getMostRemarkable(
        d.getTime(),
        d.getTime() + 86400000
    );

    if (typeof r == "string") {
        document.getElementById("day_result").innerHTML = r;
        return;
    }

    document.getElementById("day_result").innerHTML =
        `The most remarkable ordinal in this day is
        <b>${r.ordinal}</b><br>
        at ${r.time.toLocaleTimeString()}`;
}

function updateMonth(){

    const s=document.getElementById("mile_month").value;

    if(!s){
        document.getElementById("month_result").innerHTML="...";
        return;
    }

    const [y,m]=s.split("-").map(Number);

    const start=new Date(y,m-1,1);
    const end=new Date(y,m,1);

    const r=getMostRemarkable(start.getTime(),end.getTime());

    if(typeof r=="string"){
        document.getElementById("month_result").innerHTML=r;
        return;
    }

    document.getElementById("month_result").innerHTML=
        `The most remarkable ordinal in this month is
        <b>${r.ordinal}</b><br>
        ${r.time.toLocaleString()}`;
}

function updateYear() {

    const y = Number(document.getElementById("mile_year").value);

    if (!y) {
        document.getElementById("year_result").innerHTML = "...";
        return;
    }

    const start = new Date(y, 0, 1);
    const end = new Date(y + 1, 0, 1);

    const r = getMostRemarkable(start.getTime(), end.getTime());

    if (typeof r == "string") {
        document.getElementById("year_result").innerHTML = r;
        return;
    }

    document.getElementById("year_result").innerHTML =
        `The most remarkable ordinal in ${y} is
        <b>${r.ordinal}</b><br>
        ${r.time.toLocaleString()}`;
}

function changeDay(n) {

    const e = document.getElementById("mile_date");

    const d = new Date(e.value);

    d.setDate(d.getDate() + n);

    e.valueAsDate = d;

    updateDay();
}

function changeMonth(n) {

    const e = document.getElementById("mile_month");

    const d = new Date(e.value + "-01");

    d.setMonth(d.getMonth() + n);

    e.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

    updateMonth();
}

function changeYear(n) {

    const e = document.getElementById("mile_year");

    e.value = Number(e.value) + n;

    updateYear();
}

function enableHold(button, callback) {
    let timeout, interval;

    function start(e) {
        e.preventDefault();

        callback(); 

        timeout = setTimeout(() => {
            interval = setInterval(callback, 1);
        }, 400);
    }

    function stop() {
        clearTimeout(timeout);
        clearInterval(interval);
    }

    button.addEventListener("mousedown", start);
    button.addEventListener("touchstart", start, { passive: false });

    button.addEventListener("mouseup", stop);
    button.addEventListener("mouseleave", stop);
    button.addEventListener("touchend", stop);
    button.addEventListener("touchcancel", stop);
}

function initializeMilestoneInputs() {
    if (!document.getElementById("mile_date")) return;

    const now = new Date();

    
    mile_date.valueAsDate = now;

    
    mile_month.value =
        `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    
    mile_year.value = now.getFullYear();

    
    updateDay();
    updateMonth();
    updateYear();
}

//as it turns out this is problematic
window.addEventListener("DOMContentLoaded", initializeMilestoneInputs);

document.querySelectorAll("[data-day]").forEach(btn => {
    const step = Number(btn.dataset.day);
    enableHold(btn, () => changeDay(step));
});

document.querySelectorAll("[data-month]").forEach(btn => {
    const step = Number(btn.dataset.month);
    enableHold(btn, () => changeMonth(step));
});

document.querySelectorAll("[data-year]").forEach(btn => {
    const step = Number(btn.dataset.year);
    enableHold(btn, () => changeYear(step));
});





//the ω-Y sequence that was last searched in the Search tab
//(the analysis part shows it, falling back to 1,1 when it's null)
var searched_ordinal = null
//its value, used by the search progress tab (the value of 1,1 is 2)
var searched_value = null

//the text of the search box that search_time() last looked at, so the app can
//notice when the browser restores a typed value after a reload
var last_search_input = null

function search_input_mode() {
    const el = document.getElementById("search_input_mode")
    return el && el.value === "BMS" ? "BMS" : "wY"
}

function search_input_mode_update_ui() {
    const input = document.getElementById("search_input")
    const maxEl = document.getElementById("ordinal_walk_max_terms")
    if (search_input_mode() === "BMS") {
        if (input) {
            input.placeholder = "e.g. (0,0,0)(1,1,1)(2,2,0)"
            input.title = "Enter a BMS sequence with parentheses (relates to an existing ω-Y sequence below 1,3)"
        }
        if (maxEl) {
            maxEl.title = "Maximum number of BMS terms (columns) for +1 (at least 2). Automatically maximizes when exceeded, and restarts when changed."
        }
    } else {
        if (input) {
            input.placeholder = "e.g. 1,2,4"
            input.title = "The analysis part shows this ordinal (1,1 when nothing valid is searched)"
        }
        if (maxEl) {
            maxEl.title = "Maximum number of ω-Y terms for +1 (at least 2). Automatically maximizes when exceeded, and restarts when changed."
        }
    }
}

function ordinal_limit_mode() {
    const el = document.getElementById("ordinal_limit_mode")
    return el && el.value === "sum" ? "sum" : "normal"
}

function ordinal_walk_max_sum() {
    const el = document.getElementById("ordinal_max_sum")
    const raw = el ? String(el.value ?? "").trim() : ""
    const n = raw === "" ? 3 : Number(raw)
    if (!isFinite(n)) return 3
    return Math.min(Number.MAX_SAFE_INTEGER, Math.max(2, Math.floor(n)))
}

function ordinal_active_cap() {
    if (ordinal_limit_mode() === "sum") {
        return [1, ordinal_walk_max_sum() - 1]
    }
    return ORDINAL_WALK_CAP
}

function ordinal_sequence_sum(arr) {
    let sum = 0n
    for (let i = 0; i < arr.length; i++) {
        sum += BigInt(arr[i])
    }
    return sum
}

let ordinal_sum_highest = null
let ordinal_sum_highest_seq = ""
let ordinal_plus_one_updating = false
let ordinal_sum_leaderboard = new Map()

function ordinal_reset_highest_sum() {
    ordinal_sum_highest = null
    ordinal_sum_highest_seq = ""
    ordinal_render_highest_sum()
}

function ordinal_reset_sum_leaderboard(saveAfter = false) {
    ordinal_sum_leaderboard = new Map()
    ordinal_render_leaderboard()
    if (saveAfter) ordinal_walk_save()
}

function ordinal_record_leaderboard_sum(seqSum, render = true) {
    if (ordinal_limit_mode() !== "sum" || seqSum === null || seqSum === undefined) return
    const sumBig = typeof seqSum === "bigint" ? seqSum : BigInt(seqSum)
    if (sumBig > BigInt(ordinal_walk_max_sum())) return
    const key = sumBig.toString()
    ordinal_sum_leaderboard.set(key, (ordinal_sum_leaderboard.get(key) || 0) + 1)
    if (render) ordinal_render_leaderboard()
}

function ordinal_sort_sum_leaderboard(leaderboard) {
    const entries = []
    for (const [sumStr, count] of leaderboard.entries()) {
        if (!/^\d+$/.test(sumStr) || typeof count !== "number" || !isFinite(count) || count <= 0) continue
        entries.push({ sum: BigInt(sumStr), count })
    }
    entries.sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count
        return b.sum > a.sum ? 1 : (b.sum < a.sum ? -1 : 0)
    })
    return entries
}
function ordinal_get_sorted_leaderboard() { return ordinal_sort_sum_leaderboard(ordinal_sum_leaderboard) }

function ordinal_render_leaderboard() {
    const isY = typeof sequence_system === "function" && sequence_system() === "Y"
    const title = document.getElementById("leaderboard-heading")
    const help = document.getElementById("leaderboard_help")
    if (title) title.textContent = isY ? "Y Sum Leaderboard" : "ω-Y Sum Leaderboard"
    if (help) help.textContent = isY
        ? "Counts term sums from Y Analyzer +1 clicks in the current Sum mode run. Editing the input starts a new run."
        : "Counts term sums shown during the current ω-Y Analyzer Sum mode run when +1 clicks increase."
    if (isY) {
        if (typeof true_y_render_leaderboard === "function") true_y_render_leaderboard()
        return
    }
    ordinal_render_leaderboard_data(ordinal_limit_mode() === "sum", ordinal_walk_max_sum(), ordinal_get_sorted_leaderboard(), clicks)
}
function sum_leaderboard_reset_active() {
    if (typeof sequence_system === "function" && sequence_system() === "Y") {
        if (typeof true_y_reset_sum_leaderboard === "function") true_y_reset_sum_leaderboard(true)
    } else ordinal_reset_sum_leaderboard(true)
}
function ordinal_render_leaderboard_data(isSum, maxSum, entries, clickCount, isY = false) {
    const summaryEl = document.getElementById("leaderboard_summary")
    const listEl = document.getElementById("leaderboard_list")
    if (!summaryEl && !listEl) return
    if (!isSum) {
        if (summaryEl) summaryEl.textContent = ""
        if (listEl) listEl.innerHTML = ""
        return
    }
    let totalShown = 0
    for (const item of entries) totalShown += item.count
    if (summaryEl) {
        summaryEl.textContent = `Max sum: ${maxSum} · +1 clicks: ${ordinal_compare_format_bigint(clickCount)} · Total counted sums: ${ordinal_compare_format_bigint(totalShown)}`
    }
    if (!listEl) return
    if (entries.length === 0) {
        listEl.innerHTML = `<div class="leaderboard-empty">No sums counted yet in this run. Click +1 in Analyzer${isY ? "" : " (or open a Compare result)"} to count sums.</div>`
        return
    }
    const topCount = entries[0].count
    let rowsHtml = ""
    for (let i = 0; i < entries.length; i++) {
        const entry = entries[i]
        const sharePct = totalShown > 0 ? ((entry.count / totalShown) * 100).toFixed(1) : "0.0"
        const barPct = topCount > 0 ? ((entry.count / topCount) * 100).toFixed(2) : "0"
        rowsHtml +=
            `<tr class="leaderboard-row">` +
            `<td>#${i + 1}</td>` +
            `<td><strong>${ordinal_compare_format_bigint(entry.sum)}</strong></td>` +
            `<td>${ordinal_compare_format_bigint(entry.count)}</td>` +
            `<td>${sharePct}%</td>` +
            `<td><div class="leaderboard-bar-track"><div class="leaderboard-bar-fill" style="width: ${barPct}%;"></div></div></td>` +
            `</tr>`
    }
    listEl.innerHTML =
        `<table class="leaderboard-table">` +
        `<thead><tr><th>Rank</th><th>Sum</th><th>Times shown</th><th>Share</th><th>Distribution</th></tr></thead>` +
        `<tbody>${rowsHtml}</tbody>` +
        `</table>`
}

function ordinal_render_highest_sum() {
    const el = document.getElementById("ordinal_highest_sum_result")
    if (!el) return
    const isSum = ordinal_limit_mode() === "sum"
    el.hidden = !isSum
    if (!isSum) {
        el.textContent = ""
        return
    }
    el.textContent = ordinal_sum_highest === null
        ? "Highest sum: —"
        : `Highest sum: ${ordinal_compare_format_bigint(ordinal_sum_highest)} (sequence: ${ordinal_sum_highest_seq})`
}

function ordinal_record_sum_peak(arr, seqSum, bmsMatched = false) {
    if (ordinal_limit_mode() !== "sum" || !Array.isArray(arr) || arr.length < 2) {
        ordinal_render_highest_sum()
        return
    }
    const maxSum = ordinal_walk_max_sum()
    if (seqSum > BigInt(maxSum)) {
        ordinal_render_highest_sum()
        return
    }
    if (ordinal_sum_highest === null || seqSum > ordinal_sum_highest) {
        ordinal_sum_highest = seqSum
        const wyStr = arr.join(",")
        ordinal_sum_highest_seq = bmsMatched ? `${wy_to_bms_string(wyStr)} (${wyStr})` : wyStr
    }
    ordinal_render_highest_sum()
}

function ordinal_format_sum(arr, maxSum = null, exceeded = false) {
    const total = ordinal_sequence_sum(arr)
    const totalStr = ordinal_compare_format_bigint(total)
    const expr = arr.length <= 12
        ? (arr.length === 1 ? String(arr[0]) : `${arr.join(" + ")} = ${totalStr}`)
        : `${totalStr} (${arr.length} terms)`
    if (maxSum === null) return `Sum: ${expr}`
    return exceeded
        ? `Sum: ${expr} (exceeds max sum ${maxSum})`
        : `Sum: ${expr} (max sum: ${maxSum})`
}

function ordinal_limit_mode_update_ui() {
    const isSum = ordinal_limit_mode() === "sum"
    const maxSum = ordinal_walk_max_sum()
    const wrap = document.getElementById("ordinal_max_sum_wrap")
    if (wrap) wrap.hidden = !isSum
    const jumpWrap = document.getElementById("ordinal_sum_jump_wrap")
    if (jumpWrap) jumpWrap.hidden = !isSum
    const ceiling = document.getElementById("ordinal_walk_ceiling")
    if (ceiling) {
        ceiling.innerHTML = isSum
            ? `Walk limit: <strong>1,${maxSum - 1}</strong> (max sum ${maxSum})`
            : `Walk limit: <strong>${ORDINAL_WALK_CAP_STR}</strong>`
    }
    const plusBtn = document.getElementById("ordinal_plus_one")
    const visPlusBtn = document.getElementById("visualizer_plus_one")
    const capStr = isSum ? `1,${maxSum - 1}` : ORDINAL_WALK_CAP_STR
    const plusTitle = `Add +1 (successor) to the ω-Y sequence and automatically maximize when the base limit${isSum ? ", max sum," : ""} or maximum terms limit is reached. After ${capStr}, start again at 1,1.`
    if (plusBtn) plusBtn.title = plusTitle
    if (visPlusBtn) visPlusBtn.title = typeof sequence_system === "function" && sequence_system() === "Y"
        ? "Advance using Y expansion rules and Y Analyzer settings. Restarts at 1,1 after the active Y limit." : plusTitle
    const isY = typeof sequence_system === "function" && sequence_system() === "Y"
    const yLimitMode = document.getElementById("true_y_limit_mode")
    const activeSum = isY ? !!yLimitMode && yLimitMode.value === "sum" : isSum
    const leaderboardBtn = document.getElementById("btn_leaderboard")
    if (leaderboardBtn) {
        const showLeaderboard = activeSum
        leaderboardBtn.hidden = !showLeaderboard
        leaderboardBtn.style.display = showLeaderboard ? "" : "none"
    }
    if (!activeSum && typeof page !== "undefined" && page === 12 && typeof update_page === "function") {
        page = isY ? 13 : 2
        update_page()
    }
    ordinal_render_highest_sum()
    ordinal_render_leaderboard()
}

function ordinal_limit_mode_changed() {
    ordinal_reset_highest_sum()
    ordinal_reset_sum_leaderboard()
    ordinal_limit_mode_update_ui()
    clicks = 0
    ordinal_walk_restart = true
    ordinal_walk_show_clicks()
    try {
        localStorage.setItem("lngi_ordinal_limit_mode", ordinal_limit_mode())
        localStorage.setItem("lngi_ordinal_max_sum", String(ordinal_walk_max_sum()))
    } catch (e) {}
    ordinal_walk_save()
    search_time()
    if (typeof saveAllSettings === "function") saveAllSettings()
}

function bms_strip_zero_rows(matrix) {
    let maxRow = 1
    for (const col of matrix) {
        for (let r = col.length - 1; r >= 1; r--) {
            if (col[r] > 0) {
                maxRow = Math.max(maxRow, r + 1)
                break
            }
        }
    }
    return matrix.map(col => {
        const copy = col.slice(0, maxRow)
        while (copy.length < maxRow) copy.push(0)
        return copy
    })
}

function parse_bms_parentheses(raw) {
    const s = String(raw ?? "").trim()
    if (!s) return { ok: false, reason: "empty" }
    let i = 0
    const cols = []
    while (i < s.length) {
        while (i < s.length && /\s/.test(s[i])) i++
        if (i >= s.length) break
        if (s[i] !== "(") return { ok: false, reason: "syntax" }
        const close = s.indexOf(")", i + 1)
        if (close === -1) return { ok: false, reason: "syntax" }
        const inner = s.slice(i + 1, close).trim()
        if (inner === "") {
            cols.push([0])
        } else {
            const parts = inner.split(",")
            const col = []
            for (const p of parts) {
                const pt = p.trim()
                if (!/^\d+$/.test(pt)) return { ok: false, reason: "syntax" }
                const n = Number(pt)
                if (!Number.isSafeInteger(n)) return { ok: false, reason: "safe_integer" }
                col.push(n)
            }
            cols.push(col)
        }
        i = close + 1
    }
    if (cols.length === 0) return { ok: false, reason: "empty" }
    return { ok: true, cols }
}

function dbms_to_wy_array(dbms) {
    const cols = dbms.length
    const maxRows = Math.max(1, ...dbms.map(c => c.length)) + 1
    const active = []
    const val = Array.from({ length: cols }, () => [])
    const parent = Array.from({ length: cols }, () => [])
    for (let h = 0; h < maxRows; h++) {
        active[h] = []
        for (let i = 0; i < cols; i++) {
            if (h === 0 || (dbms[i][h - 1] || 0) > 0) active[h].push(i)
        }
    }
    for (let h = 0; h < maxRows; h++) {
        for (const i of active[h]) {
            const d = dbms[i][h] || 0
            if (d === 0) {
                parent[i][h] = -1
            } else if (h === 0) {
                let p = i - 1
                while (p >= 0 && (dbms[p][0] || 0) >= d) p--
                parent[i][0] = p
            } else {
                let c = parent[i][h - 1]
                while (c !== -1 && (dbms[c][h - 1] || 0) > 0 && (dbms[c][h] || 0) >= d) {
                    c = parent[c][h - 1]
                }
                parent[i][h] = (c !== -1 && (dbms[c][h - 1] || 0) > 0) ? c : -1
            }
        }
    }
    for (let h = maxRows - 1; h >= 0; h--) {
        for (const i of active[h]) {
            if (parent[i][h] === -1) {
                val[i][h] = 1
            } else {
                const p = parent[i][h]
                const sum = (val[i][h + 1] ?? 1) + val[p][h]
                if (!Number.isSafeInteger(sum)) return null
                val[i][h] = sum
            }
        }
    }
    return active[0].map(i => val[i][0])
}

function bms_validate_matrix(matrix) {
    const stripped = bms_strip_zero_rows(matrix)
    if (stripped.length === 0 || stripped[0].some(v => v !== 0)) return { ok: false, reason: "non_standard" }

    const toDbms = typeof bmsToDbms === "function" ? bmsToDbms
        : (typeof window !== "undefined" && typeof window.bmsToDbms === "function" ? window.bmsToDbms : null)
    const toBms = typeof dbmsToBms === "function" ? dbmsToBms
        : (typeof window !== "undefined" && typeof window.dbmsToBms === "function" ? window.dbmsToBms : null)
    if (!toDbms || !toBms || typeof Y_to_DBMS !== "function") return { ok: false, reason: "non_standard" }

    let dbms
    try {
        dbms = toDbms(stripped)
    } catch (e) {
        return { ok: false, reason: "non_standard" }
    }
    const arr = dbms_to_wy_array(dbms)
    if (!arr) return { ok: false, reason: "safe_integer" }
    if (arr.length === 0 || arr[0] !== 1 || arr.some(v => !Number.isSafeInteger(v) || v <= 0)) {
        return { ok: false, reason: "non_standard" }
    }
    if (arr.length >= 2 && !ordinal_walk_standard(arr)) {
        return { ok: false, reason: "non_standard" }
    }
    if (Y_Sequence.cmp(arr, [1, 3]) >= 0) {
        return { ok: false, reason: "above_bms_limit" }
    }
    const seq = arr.join(",")
    let roundBms
    try {
        roundBms = bms_strip_zero_rows(toBms(Y_to_DBMS(seq)))
    } catch (e) {
        return { ok: false, reason: "non_standard" }
    }
    if (roundBms.length !== stripped.length) return { ok: false, reason: "non_standard" }
    for (let i = 0; i < stripped.length; i++) {
        if (roundBms[i].length !== stripped[i].length) return { ok: false, reason: "non_standard" }
        for (let j = 0; j < stripped[i].length; j++) {
            if (roundBms[i][j] !== stripped[i][j]) return { ok: false, reason: "non_standard" }
        }
    }
    return { ok: true, seq, arr, bms: stripped }
}

function bms_to_wy(raw) {
    const parsed = parse_bms_parentheses(raw)
    if (!parsed.ok) return parsed
    return bms_validate_matrix(parsed.cols)
}

function bms_maximize_terms(bms, maxCols) {
    const stripped = bms_strip_zero_rows(bms)
    if (stripped.length <= maxCols) return bms_validate_matrix(stripped)
    const H = stripped[0].length
    for (let len = maxCols; len >= 2; len--) {
        const prefix = stripped.slice(0, len)
        const last = prefix[len - 1]
        for (let r = H - 1; r >= 0; r--) {
            const candLast = last.slice()
            candLast[r]++
            for (let z = r + 1; z < H; z++) candLast[z] = 0
            const cand = prefix.slice(0, len - 1).concat([candLast])
            const res = bms_validate_matrix(cand)
            if (res.ok) return res
        }
        if (len === 2) {
            const cand = [Array(H + 1).fill(0), Array(H + 1).fill(1)]
            const res = bms_validate_matrix(cand)
            if (res.ok) return res
        }
    }
    return { ok: false, reason: "above_bms_limit" }
}

function bms_maximize_ordinal(
    seq,
    base = ordinal_walk_base_limit(),
    maxCols = ordinal_walk_limit(),
    cap = ordinal_active_cap(),
    maxSum = ordinal_limit_mode() === "sum" ? ordinal_walk_max_sum() : null
) {
    const toBms = typeof dbmsToBms === "function" ? dbmsToBms
        : (typeof window !== "undefined" && typeof window.dbmsToBms === "function" ? window.dbmsToBms : null)
    const effCols = Math.max(2, Math.floor(Number(maxCols) || 2))
    const effBase = Math.max(1, Math.floor(Number(base) || 2))
    let cur = Array.isArray(seq) ? seq.join(",") : String(seq).trim()
    if (!cur || Y_Sequence.cmp(cur, [1, 3]) >= 0 || Y_Sequence.cmp(cur, cap) > 0) return [1, 1]

    for (let iter = 0; iter < 64; iter++) {
        if (Y_Sequence.cmp(cur, [1, 3]) >= 0 || Y_Sequence.cmp(cur, cap) > 0) return [1, 1]
        const curBms = bms_strip_zero_rows(toBms(Y_to_DBMS(cur)))
        let next = cur
        if (curBms.length > effCols) {
            const raised = bms_maximize_terms(curBms, effCols)
            if (!raised.ok) return [1, 1]
            next = raised.seq
        }
        if (maxSum !== null) {
            const nextArr = next.split(",").map(Number)
            if (ordinal_sequence_sum(nextArr) > BigInt(maxSum)) {
                next = maximizeordinal_sum(nextArr, maxSum, cap).join(",")
            }
        }
        next = maximizeordinal_base(next, effBase, cap, ordinal_walk_fs)
        if (Y_Sequence.cmp(next, [1, 3]) >= 0 || Y_Sequence.cmp(next, cap) > 0) return [1, 1]
        const nextBms = bms_strip_zero_rows(toBms(Y_to_DBMS(next)))
        if (nextBms.length > effCols) {
            const raised = bms_maximize_terms(nextBms, effCols)
            if (!raised.ok) return [1, 1]
            next = raised.seq
        }
        if (maxSum !== null) {
            const nextArr = next.split(",").map(Number)
            if (ordinal_sequence_sum(nextArr) > BigInt(maxSum)) {
                next = maximizeordinal_sum(nextArr, maxSum, cap).join(",")
            }
        }
        if (Y_Sequence.cmp(next, [1, 3]) >= 0 || Y_Sequence.cmp(next, cap) > 0) return [1, 1]
        if (next === cur) return cur.split(",").map(Number)
        cur = next
    }
    return cur.split(",").map(Number)
}

function wy_to_bms_string(seq) {
    const toBms = typeof dbmsToBms === "function" ? dbmsToBms
        : (typeof window !== "undefined" && typeof window.dbmsToBms === "function" ? window.dbmsToBms : null)
    const bms = bms_strip_zero_rows(toBms(Y_to_DBMS(seq)))
    const compressed = typeof compress_BMS !== "undefined" && compress_BMS && compress_BMS.checked
    if (!compressed) return bms.map(col => `(${col.join(",")})`).join("")
    return bms.map(col => {
        const trimmed = col.join(",").replace(/(,?0)+$/, "")
        return `(${trimmed})`
    }).join("")
}

function ordinal_analyzer_wy_input() {
    const input = document.getElementById("search_input")
    const raw = input ? input.value : ""
    if (search_input_mode() === "BMS") {
        const res = bms_to_wy(raw)
        return res.ok ? res.seq : ""
    }
    return raw
}

function search_input_mode_changed() {
    search_input_mode_update_ui()
    clicks = 0
    ordinal_walk_restart = false
    ordinal_reset_sum_leaderboard()
    ordinal_walk_show_clicks()
    try { localStorage.setItem("lngi_search_input_mode", search_input_mode()) } catch (e) {}
    ordinal_walk_save()
    search_time()
    if (typeof saveAllSettings === "function") saveAllSettings()
}

function search_time(x = document.getElementById("search_input").value) {
    //only a call coming from the Search tab input itself (no argument passed)
    //updates the sequence shown in the analysis part
    var fromSearchTab = arguments.length == 0
    last_search_input = document.getElementById("search_input").value
    if (fromSearchTab) {
        searched_ordinal = null
        searched_value = null
        if (!ordinal_plus_one_updating) {
            ordinal_sum_highest = null
            ordinal_sum_highest_seq = ""
            ordinal_sum_leaderboard = new Map()
            ordinal_render_leaderboard()
        }
    }

    var t = String(x ?? "").trim()
    var r = ""
    const sumEl = document.getElementById("ordinal_sum_result")
    const clearSum = () => {
        if (sumEl) sumEl.textContent = ""
        if (fromSearchTab) ordinal_render_highest_sum()
    }

    if (fromSearchTab) {
        localStorage.setItem("lngi_searched_input", t)
        localStorage.setItem("lngi_search_input_mode", search_input_mode())
    }

    var bmsMatched = false
    var l
    if (fromSearchTab && search_input_mode() === "BMS") {
        const bmsRes = bms_to_wy(t)
        if (!bmsRes.ok) {
            const msg = bmsRes.reason === "empty"
                ? "Please insert a BMS sequence!"
                : bmsRes.reason === "safe_integer"
                    ? "Related ω-Y sequence terms exceed the current safe-integer limit."
                    : bmsRes.reason === "above_bms_limit"
                        ? "BMS sequences only relate to ω-Y sequences below 1,3."
                        : bmsRes.reason === "non_standard"
                            ? "Not a standard BMS sequence."
                            : "Please insert a valid BMS sequence with parentheses (e.g. (0,0,0)(1,1,1)(2,2,0) or ()(1,1,1)(2,2))!"
            document.getElementById("search_result").textContent = msg
            clearSum()
            return [0, 0]
        }
        bmsMatched = true
        l = bmsRes.arr
    } else {
        if (t == "") {
            //null sequence: the analysis part falls back to 1,1
            if (fromSearchTab) {
                document.getElementById("search_result").innerHTML = "Please insert ordinal!"
                clearSum()
            }
            return [0, 0]
        }

        if (t[0] != 1) {
            r = "Please insert valid ordinal starting with 1!"
            document.getElementById("search_result").innerHTML = r
            clearSum()
            return [0, 0]
        }

        //every term has to be a positive integer, otherwise the sequence is invalid
        l = t.split(",").map(p => p.trim())

        if (l.some(p => !/^-?\d+$/.test(p))) {
            document.getElementById("search_result").innerHTML = "Please insert a valid ordinal!"
            clearSum()
            return [0, 0]
        }

        l = l.map(Number)

        if (l.some(p => p <= 0)) {
            document.getElementById("search_result").innerHTML = `Don't put zero or negative values in!`
            clearSum()
            return [0, 0]
        }
        // The sequence expansion engine still uses native exact integer terms.
        // Never silently round a larger decimal into a different sequence.
        if (l.some(p => !Number.isSafeInteger(p))) {
            document.getElementById("search_result").textContent = "Sequence terms exceed the current safe-integer limit."
            clearSum()
            return [0, 0]
        }
    }

    const isSumMode = fromSearchTab && ordinal_limit_mode() === "sum"
    const maxSum = isSumMode ? ordinal_walk_max_sum() : null
    const seqSum = ordinal_sequence_sum(l)
    const checkSumMode = () => {
        if (isSumMode && seqSum > BigInt(maxSum)) {
            document.getElementById("search_result").textContent =
                `Sum ${ordinal_compare_format_bigint(seqSum)} exceeds max sum ${maxSum} (limit 1,${maxSum - 1}).`
            if (sumEl) sumEl.textContent = ordinal_format_sum(l, maxSum, true)
            ordinal_render_highest_sum()
            return false
        }
        return true
    }

    if (l.length == 1) {
        if (!checkSumMode()) return [0, 0]
        document.getElementById("search_result").innerHTML = bmsMatched
            ? `Related &omega;-Y sequence: <b>1</b><br>This lngi starts at 1,1 :3`
            : `This lngi starts at 1,1 :3`
        if (sumEl) sumEl.textContent = ordinal_format_sum(l, maxSum, false)
        if (fromSearchTab) {
            searched_ordinal = "1,1"
            searched_value = 2
            ordinal_render_highest_sum()
        }
        return [0, 0]
    }

    var seq = `1,${l[1] + 1}`
    var r = l[1] + 1
    var i = 1

    if (l.length == 2) {
        if (!checkSumMode()) return [0, 0]
        document.getElementById("search_result").innerHTML =
            (bmsMatched ? `Related &omega;-Y sequence: <b>${l.join(",")}</b><br>` : "") +
            `Achievement day:<br>${format_achievement_time(r)}`
        if (sumEl) sumEl.textContent = ordinal_format_sum(l, maxSum, false)
        if (fromSearchTab) {
            searched_ordinal = l.join(",")
            searched_value = r
            if (isSumMode) ordinal_record_sum_peak(l, seqSum, bmsMatched)
            else ordinal_render_highest_sum()
        }
        return [r, 1]
    }

    var check = 2
    var safe = 1
    while (i > 1e-14) {
        //step one: expand
        var aseq = seq
        var expanded
        try {
            expanded = ordinal_walk_raw_fs_prefix(seq, safe + 1, check + safe)
        } catch (e) {
            document.getElementById("search_result").innerHTML = `Not standard.`
            clearSum()
            return [0, 0]
        }
        if (expanded.length < check + safe) {
            document.getElementById("search_result").innerHTML = `Not standard.`
            clearSum()
            return [0, 0]
        }
        //now we do the thing
        var d = expanded[check + safe - 1] - l[check + safe - 1]
        if (!isFinite(d) || d < 0) {
            //invalid (non standard) sequence: the analysis part falls back to 1,1
            document.getElementById("search_result").innerHTML = `Not standard.`
            clearSum()
            return [0, 0]
        }
        i =  i / (2 ** (d + 1)); r += i

        //ready for next iteration
        if (d != 0) {
            expanded[check + safe - 1] = l[check + safe - 1] + 1
            seq = expanded.join(",")
            check += safe
            safe = 1
        } else {
            seq = aseq
            safe++
        }
        if (l.length == check + safe - 1) {
            break
        }

        //another case we have to care abt is
        //when fs is 0...
    }
    if (!checkSumMode()) return [0, 0]
    if (fromSearchTab) {
        searched_ordinal = l.join(",")
        searched_value = r
        if (isSumMode) ordinal_record_sum_peak(l, seqSum, bmsMatched)
        else ordinal_render_highest_sum()
    }
    document.getElementById("search_result").innerHTML =
        (bmsMatched ? `Related &omega;-Y sequence: <b>${l.join(",")}</b><br>` : "") +
        `Achievement day:<br>${format_achievement_time(r, true)}`
    if (sumEl) sumEl.textContent = ordinal_format_sum(l, maxSum, false)
    return [r,-Math.log2(i)]
}

//the search box is restored and re-read here, because browsers bring back what was
//typed only after the page loaded, which used to leave the app showing 1,1
window.addEventListener("DOMContentLoaded", () => {
    const modeEl = document.getElementById("search_input_mode")
    const savedMode = localStorage.getItem("lngi_search_input_mode")
    if (modeEl && (savedMode === "wY" || savedMode === "BMS")) modeEl.value = savedMode
    search_input_mode_update_ui()
    const limitModeEl = document.getElementById("ordinal_limit_mode")
    const savedLimitMode = localStorage.getItem("lngi_ordinal_limit_mode")
    if (limitModeEl && (savedLimitMode === "normal" || savedLimitMode === "sum")) limitModeEl.value = savedLimitMode
    const maxSumEl = document.getElementById("ordinal_max_sum")
    const savedMaxSum = localStorage.getItem("lngi_ordinal_max_sum")
    if (maxSumEl && savedMaxSum !== null && savedMaxSum !== "") maxSumEl.value = savedMaxSum
    ordinal_limit_mode_update_ui()
    if (typeof update_page === "function") update_page()
    const input = document.getElementById("search_input")
    const saved = localStorage.getItem("lngi_searched_input")
    if (input && saved) input.value = saved
    search_time()
    //pick the +1 walk back up where it was left (sequence and click count)
    ordinal_walk_restore()
})

// ---------------------------------------------------------------------------
// The "+1" button next to the input ordinal.
//
// Each press takes the successor (+1, i.e. appending ",1") of the current
// standard ω-Y sequence and automatically maximizes it whenever either:
//   · a fundamental-sequence step from the ceiling reaches the configured base, OR
//   · the sequence exceeds the configured maximum number of ω-Y terms.
//
// 1,100 is the Normal-mode ceiling: the next press wraps back to 1,1.
//
// For example, with base 3 and 10 terms:
//   1,1 → 1,1,1 → 1,2 → 1,2,1 → 1,2,1,1 → 1,2,1,1,1 → 1,2,1,2 → …
//   → 1,2,1,2,1,2,1,1,1 (ω3+3) → 1,2,2 (ω^2) → …
// And with base 10 and 5 terms:
//   1,1 → 1,1,1 → 1,1,1,1 → 1,1,1,1,1 → 1,2 → … → 1,2,1,1,1 → 1,2,1,2 → …
//
// The sequence the button left behind (already saved as the searched input) and
// the number of clicks that got there are kept across reloads. Changing either
// the maximum number of terms or the base resets the click counter and starts
// the walk over at 1,1.
// ---------------------------------------------------------------------------

//the highest sequence the button ever reaches (also the Limit ceiling for maximization)
const ORDINAL_WALK_CAP = [1, 100]
const ORDINAL_WALK_CAP_STR = ORDINAL_WALK_CAP.join(",")
const ORDINAL_WALK_LNGI_CEILING = ORDINAL_WALK_CAP[1] + 1
// The pure-array mountain and compiled kernel are still restricted to 1-Y.
// Raising the walk ceiling must not silently widen their mathematical domain.
const ORDINAL_WALK_1D_CAP = [1, 3]

//the term limit and base the walk currently runs with, so a change restarts it at 1,1
var ordinal_walk_max = null
var ordinal_walk_base = null

//set when the maximum terms or base changed: the next press then starts over at 1,1
//instead of continuing the sequence that is already in the box
var ordinal_walk_restart = false

//How many times "+1" was pressed to reach the sequence that is saved: it counts
//from 0 whenever the walk (re)starts at 1,1, is kept when you leave and come
//back, and goes back to 0 when the maximum number of terms or base changes.
var clicks = 0

//where `clicks` and the sequence it belongs to are kept between visits
const ORDINAL_WALK_SAVE_KEY = "lngi_ordinal_walk"

//The +1 walk's own term limit (pathmaxlength). Values below 2 use a minimum of
//2 terms, since the walk starts at 1,1.
function ordinal_walk_limit() {
    const el = document.getElementById("ordinal_walk_max_terms")
    const n = el ? Number(el.value) : 2
    return isFinite(n) ? Math.max(2, Math.floor(n)) : 2
}

//The +1 walk's base for automatic maximization. Values below 2 clamp to 2;
//blank or missing defaults to 3.
function ordinal_walk_base_limit() {
    const el = document.getElementById("ordinal_walk_base")
    const raw = el ? String(el.value ?? "").trim() : ""
    const n = raw === "" ? 3 : Number(raw)
    return isFinite(n) ? Math.max(2, Math.floor(n)) : 3
}

//show the counter next to the walk settings (it is only a readout of `clicks`)
function ordinal_walk_show_clicks() {
    const el = document.getElementById("ordinal_walk_clicks")
    if (el) el.textContent = `clicks: ${ordinal_compare_format_bigint(clicks)}`
}

//keep `clicks` together with the sequence it counts to, so the pair survives a
//reload (the sequence itself is already saved as lngi_searched_input)
function ordinal_walk_save() {
    const input = document.getElementById("search_input")
    const leaderboardObj = {}
    for (const [sumKey, countVal] of ordinal_sum_leaderboard.entries()) {
        leaderboardObj[String(sumKey)] = countVal
    }
    try {
        localStorage.setItem(ORDINAL_WALK_SAVE_KEY, JSON.stringify({
            input: String(input ? input.value : "").trim(),
            clicks: typeof clicks === "bigint" ? clicks.toString() : clicks,
            max: ordinal_walk_limit(),
            base: ordinal_walk_base_limit(),
            limitMode: ordinal_limit_mode(),
            maxSum: ordinal_walk_max_sum(),
            highestSum: ordinal_sum_highest !== null ? ordinal_sum_highest.toString() : null,
            highestSumSeq: ordinal_sum_highest_seq || "",
            sumLeaderboard: leaderboardObj
        }))
    } catch (e) {
        console.log("could not save the +1 walk state", e)
    }
}

//count `n` more clicks, show it and save it
function ordinal_walk_add_click(n = 1) {
    const nBig = typeof n === "bigint" ? n : BigInt(Math.floor(n))
    const curBig = typeof clicks === "bigint" ? clicks : BigInt(Math.floor(clicks || 0))
    const nextBig = curBig + nBig
    clicks = nextBig <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(nextBig) : nextBig
    ordinal_walk_show_clicks()
    ordinal_walk_save()
}

//true when a is at most b, in ω-Y order
function ordinal_walk_le(a, b) {
    return Y_Sequence.cmp(a.join(","), b.join(",")) <= 0
}

// Raw FS prefixes are enough for validation/progress. Stop expanding once
// that prefix is known; later copies only append columns. Fall back outside
// the supported one-dimensional domain.
function ordinal_walk_raw_fs_prefix_arr(arr, n, length, seqStr = null) {
    if (n >= 1) {
        const unit = ordinal_walk_unit_fs_batch(arr, n, length, true)
        if (unit) return unit[unit.length - 1].slice(0, length)
        if (ordinal_walk_arr_cmp(arr, ORDINAL_WALK_1D_CAP) <= 0) {
            const batch = ordinal_walk_fs_batch_arr(arr, n, length, true)
            if (batch) return batch[batch.length - 1].slice(0, length)
        }
    }
    if (typeof ordinal_walk_higher_fs_batch === "function") {
        const general = ordinal_walk_higher_fs_batch(arr, n, length, true)
        if (general) return general[general.length - 1]
    }
    const seq = seqStr !== null ? seqStr : arr.join(",")
    return String(Y_Sequence.fs(seq, n)).split(",").slice(0, length).map(Number)
}

function ordinal_walk_raw_fs_prefix(seq, n, length) {
    const arr = seq.split(",").map(Number)
    return ordinal_walk_raw_fs_prefix_arr(arr, n, length, seq)
}

//Standardness of a ω-Y sequence, mirroring the check inside search_time() but
//without touching the page: expand `1,(second term + 1)` and compare term by
//term — a term bigger than the expansion allows means the sequence isn't standard.
function ordinal_walk_standard(l) {
    if (l.length < 2) return false
    if (l[0] != 1 || l.some(p => !Number.isInteger(p) || p <= 0)) return false
    if (l.length == 2) return true

    var seq = `1,${l[1] + 1}`
    var check = 2
    var safe = 1

    while (true) {
        var aseq = seq
        var expanded
        try {
            expanded = ordinal_walk_raw_fs_prefix(seq, safe + 1, check + safe)
        } catch (e) {
            return false
        }
        //the expansion has to be long enough to cover the term being checked
        if (expanded.length < check + safe) return false

        var d = expanded[check + safe - 1] - l[check + safe - 1]
        if (!isFinite(d) || d < 0) return false

        if (d != 0) {
            expanded[check + safe - 1] = l[check + safe - 1] + 1
            seq = expanded.join(",")
            check += safe
            safe = 1
        } else {
            seq = aseq
            safe++
        }

        if (check + safe - 1 >= l.length) return true
    }
}

//Detect ω-Y limit sequences whose Y_Sequence.fs skips height 1 by decrementing
//straight into a height-2 tower (e.g. ε_1 = 1,2,4,4 has raw fs(0) = 1,2,4,3 =
//ω^ω^(ε_0+1), and generally every ε_{α+1} = 1,2,4,4 / 1,2,4,4,4 / 1,2,4,5,4 /
//1,2,4,6,4 / 1,2,4,5,7,7, as well as higher power-of-2 towers like 1,2,4,8,8).
//In the 1-Y difference mountain (< 1,3), these are precisely the limit
//sequences whose final column has a descending power-of-2 difference chain
//[2^k, ..., 2, 1] of height >= 3 (k >= 1), bad-part length >= 2, and a fresh
//ascent at the bad root b (a[b - 1] < a[b]).
function ordinal_walk_is_skipped_tower(seq) {
    const a = seq.split(",").map(Number)
    if (ordinal_walk_arr_cmp(a, ORDINAL_WALK_1D_CAP) > 0) return false
    if (a.length < 4 || a[a.length - 1] < 4) return false

    let cur = a.map(v => ({ v, p: -1 }))
    const col = [a[a.length - 1]]
    let prevRow = null

    while (true) {
        const next = new Array(cur.length)
        let any = false
        for (let i = 0; i < cur.length; i++) {
            if (cur[i].v <= 1) {
                next[i] = { v: 0, p: -1 }
                continue
            }
            let p = -1
            for (let j = i - 1; j >= 0; j--) {
                if (cur[j].v > 0 && cur[j].v < cur[i].v) {
                    if (!prevRow) {
                        p = j
                        break
                    }
                    let anc = cur[i].p
                    while (anc !== -1 && anc > j) anc = prevRow[anc].p
                    if (anc === j) {
                        p = j
                        break
                    }
                }
            }
            if (p === -1) {
                next[i] = { v: 0, p: -1 }
            } else {
                next[i] = { v: cur[i].v - cur[p].v, p }
                any = true
            }
        }
        if (!any || next[next.length - 1].v === 0) break
        col.push(next[next.length - 1].v)
        prevRow = cur
        cur = next
    }

    if (col.length < 3 || col[col.length - 1] !== 1) return false
    for (let i = col.length - 2; i >= 1; i--) {
        if (col[i] !== col[i + 1] * 2) return false
    }

    const b = prevRow[prevRow.length - 1].p
    if (b <= 0 || a.length - 1 - b < 2) return false
    return a[b - 1] < a[b]
}

//Canonical fundamental-sequence term of a ω-Y sequence for base maximization.
//Y_Sequence.fs always leaves the decremented final column at the end of every
//limit expansion (e.g. fs("1,2", 2) = "1,1,1,1" = 4 instead of 3,
//fs("1,2,2", 2) = "1,2,1,2,1,2,1" = ω3+1 instead of ω3, and
//fs("1,2,3", 3) = "1,2,2,2,2,2" = ω^5 instead of ω^4). Dropping that extra
//final term on limit sequences yields the canonical FS terms:
//  ω[0..3] = 1, 2, 3, 4
//  ω^2[0..3] = ω, ω2, ω3, ω4
//  ω^ω[0..3] = ω, ω^2, ω^3, ω^4
//  ε_0[0..3] = ω, ω^ω, ω^(ω^ω), ω^^4
//For skipped-tower limits such as ε_1 (1,2,4,4), raw Y_Sequence.fs(seq, n - 1)
//already gives the canonical height-(n+1) tower (e.g. ε_1[1..3] = ω^ω^(ε_0+1),
//ω^ω^ω^(ε_0+1), ω^ω^ω^ω^(ε_0+1)), matching ε_0[n] = ω^^(n+1) so that
//ω^ω^ω^ω^(ε_0+1) maximizes directly to ε_1 at base 3.
function ordinal_walk_fs(seq, n) {
    if (n >= 1) {
        const arr = seq.split(",").map(Number)
        if (ordinal_walk_arr_cmp(arr, ORDINAL_WALK_1D_CAP) <= 0) {
            const batch = ordinal_walk_fs_batch_arr(arr, n, Infinity)
            if (batch) return batch[batch.length - 1].join(",")
        }
    }
    if (n >= 1 && typeof ordinal_walk_higher_fs_batch === "function") {
        const general = ordinal_walk_higher_fs_batch(seq.split(",").map(Number), n)
        if (general) return general[general.length - 1].join(",")
    }
    if (!Y_Sequence.isSuccessor(seq)) {
        if (n <= 0) {
            const idx = seq.lastIndexOf(",")
            if (idx !== -1) return seq.slice(0, idx)
        } else if (ordinal_walk_is_skipped_tower(seq)) {
            return Y_Sequence.fs(seq, n - 1)
        }
        const raw = Y_Sequence.fs(seq, n)
        const idx = raw.lastIndexOf(",")
        return idx !== -1 ? raw.slice(0, idx) : raw
    }
    return Y_Sequence.fs(seq, n)
}

//Descend from the supplied ceiling (default 1,100) via canonical ω-Y FS and
//return `currentordinal` once `ord` reaches its `base`-th FS term
//(`ord >= ordinal_walk_fs(currentordinal, base)`).
//For example, at base 3:
//  ω[3] = 4 (1,1,1,1) → 3 stays 3; 4 maximizes to ω (1,2).
//  ω^2[3] = ω4 → ω3+1, ω3+2, ω3+3 stay; ω3+4 maximizes to ω^2 (1,2,2).
//  ω^ω[3] = ω^4 (1,2,2,2,2) → ω^3 stays; ω^4 maximizes to ω^ω (1,2,3).
//  ε_0[3] = ω^^4 (1,2,3,4,5) → ω^^3 stays; ω^^4 maximizes to ε_0 (1,2,4).
//Uses the exact properties that ordinal_walk_fs([pre, v], 0) === [pre] and
//ordinal_walk_fs([pre, v], 1) always starts with [pre, v - 1] to fast-skip
//exact n=0 and (for base >= 2) n=1 descent chains in O(1).
function ordinal_walk_simple_ones(arr, base) {
    return Number.isSafeInteger(base) && base >= 2 && arr.length >= 2 &&
        arr[0] === 1 && Number.isSafeInteger(arr[1]) && arr[1] >= 2 &&
        arr.length - 2 <= base && arr.slice(2).every(value => value === 1)
}
function maximizeordinal_base(ord, base, cap = ORDINAL_WALK_CAP, fs = ordinal_walk_fs, strictWorkLimit = false) {
    const capStr = cap.join(",")
    if (base <= 0) return capStr
    if (Y_Sequence.cmp(ord, capStr) >= 0) return capStr

    const ordArr = ord.split(",").map(Number)
    // Above 1,2, an initial run of at most `base` successor ones after
    // [1,k] is already base-maximal: the next cutoff [1,k,1,2] has a
    // base-th fundamental sequence strictly beyond that run. This is common
    // when starting above the old 1,10 ceiling and avoids expanding a huge
    // ancestor mountain just to establish that the successor is fixed.
    if (ordinal_walk_simple_ones(ordArr, base)) return ord
    let currentordinal = capStr
    let guard = 0

    while (guard < 10000) {
        const curArr = currentordinal.split(",").map(Number)
        if (Y_Sequence.cmp(ordArr, curArr) >= 0) break
        guard++
        const L = curArr.length
        const v = curArr[L - 1]

        //successor (v <= 1): predecessor is curArr[0..L-2]
        if (v <= 1) {
            currentordinal = curArr.slice(0, -1).join(",")
            continue
        }

        //check n=0: ordinal_walk_fs(currentordinal, 0) === curArr[0..L-2]
        let cmp0 = 0
        const minPre = Math.min(L - 1, ordArr.length)
        for (let i = 0; i < minPre; i++) {
            if (curArr[i] < ordArr[i]) { cmp0 = -1; break }
            if (curArr[i] > ordArr[i]) { cmp0 = 1; break }
        }
        if (cmp0 === 0) {
            if (L - 1 < ordArr.length) cmp0 = -1
            else if (L - 1 > ordArr.length) cmp0 = 1
        }

        //when curArr[0..L-2] >= ord, collapse consecutive n=0 pops
        if (cmp0 >= 0) {
            let popTo = L - 1
            while (popTo > 1) {
                let c = 0
                const ml = Math.min(popTo - 1, ordArr.length)
                for (let i = 0; i < ml; i++) {
                    if (curArr[i] < ordArr[i]) { c = -1; break }
                    if (curArr[i] > ordArr[i]) { c = 1; break }
                }
                if (c === 0) {
                    if (popTo - 1 < ordArr.length) c = -1
                    else if (popTo - 1 > ordArr.length) c = 1
                }
                if (c >= 0) popTo--
                else break
            }
            currentordinal = curArr.slice(0, popTo).join(",")
            continue
        }

        //now curArr[0..L-2] < ord < curArr[0..L-1], so ord shares prefix
        //curArr[0..L-2], has length >= L, and satisfies ordArr[L-1] < v.
        //For base >= 2, ordinal_walk_fs([pre, k], 1) always begins with
        //[pre, k - 1], so n=1 (< base) + n=0 pops collapse straight down:
        if (base >= 2) {
            if (ordArr.length === L) {
                currentordinal = ord
                continue
            }
            if (ordArr[L - 1] < v - 1) {
                curArr[L - 1] = ordArr[L - 1] + 1
                currentordinal = curArr.join(",")
                continue
            }
        }

        //ordinal_walk_fs(currentordinal, 0) < ord: search n = 1..base for first fs >= ord.
        //If ord >= ordinal_walk_fs(currentordinal, base), maximize straight to currentordinal.
        let nextOrd = null
        for (let n = 1; n <= base; n++) {
            const x = fs(currentordinal, n)
            const c = Y_Sequence.cmp(x, ordArr)
            if (c >= 0) {
                if (n === base && c === 0) {
                    return currentordinal
                }
                nextOrd = x
                break
            }
        }

        if (nextOrd === null) {
            return currentordinal
        }

        currentordinal = nextOrd
    }

    if (strictWorkLimit && guard >= 10000 && Y_Sequence.cmp(ord, currentordinal) < 0)
        throw new Error("Y base maximization exceeded its resource limit.")
    return currentordinal
}

//Smallest standard ω-Y sequence >= `seq` with at most `maxTerms` terms.
//Y Analyzer can supply its own separate cap.
function maximizeordinal_terms(seq, maxTerms, cap = ORDINAL_WALK_CAP) {
    if (seq.length <= maxTerms) return seq
    var carry = seq.slice(0, maxTerms)
    while (carry.length >= 2) {
        const raised = carry.slice()
        raised[raised.length - 1]++
        if (ordinal_walk_le(raised, cap) && ordinal_walk_standard(raised)) {
            return raised
        }
        carry.pop()
    }
    return cap.slice()
}

function maximizeordinal_sum(seq, maxSum, cap = [1, maxSum - 1]) {
    const maxBig = BigInt(maxSum)
    if (ordinal_sequence_sum(seq) <= maxBig && ordinal_walk_le(seq, cap)) return seq
    for (let len = seq.length - 1; len >= 2; len--) {
        const raised = seq.slice(0, len)
        raised[raised.length - 1]++
        if (ordinal_sequence_sum(raised) <= maxBig && ordinal_walk_le(raised, cap) && ordinal_walk_standard(raised)) {
            return raised
        }
    }
    return cap.slice()
}

//Maximize `ord` upward until it satisfies the `base` limit, the
//`pathmaxlength` (maximum ω-Y terms) limit, and (when provided) `maxSum`,
//staying below the supplied cap. The default ω-Y ceiling is 1,100.
function maximizeordinal(
    ord,
    base = ordinal_walk_base_limit(),
    pathmaxlength = ordinal_walk_limit(),
    cap = ORDINAL_WALK_CAP,
    fs = ordinal_walk_fs,
    maxSum = null
) {
    const capStr = cap.join(",")
    let cur = Array.isArray(ord) ? ord.join(",") : String(ord).trim()
    if (!cur || Y_Sequence.cmp(cur, capStr) >= 0) return capStr

    const maxTerms = Math.max(2, Math.floor(Number(pathmaxlength) || 2))
    const effBase = Math.max(1, Math.floor(Number(base) || 2))

    for (let iter = 0; iter < 64; iter++) {
        let arr = cur.split(",").map(Number)
        if (arr.length > maxTerms) {
            arr = maximizeordinal_terms(arr, maxTerms, cap)
        }
        if (maxSum !== null && ordinal_sequence_sum(arr) > BigInt(maxSum)) {
            arr = maximizeordinal_sum(arr, maxSum, cap)
        }
        let next = maximizeordinal_base(arr.join(","), effBase, cap, fs)
        let nextArr = next.split(",").map(Number)
        if (nextArr.length > maxTerms) {
            nextArr = maximizeordinal_terms(nextArr, maxTerms, cap)
        }
        if (maxSum !== null && ordinal_sequence_sum(nextArr) > BigInt(maxSum)) {
            nextArr = maximizeordinal_sum(nextArr, maxSum, cap)
        }
        next = nextArr.join(",")
        if (next === cur) return cur
        cur = next
    }

    return cur
}

//the sequence after `seq`: take the successor (+1, appending 1) and
//automatically maximize if either the base limit, max sum, or terms limit is reached.
//After the active walk limit, wrap back to 1,1.
function ordinal_walk_next(
    seq,
    max = ordinal_walk_limit(),
    base = ordinal_walk_base_limit(),
    cap = ordinal_active_cap(),
    maxSum = ordinal_limit_mode() === "sum" ? ordinal_walk_max_sum() : null
) {
    if (Y_Sequence.cmp(seq, cap) >= 0) {
        return [1, 1]
    }
    const fast = ordinal_walk_high_prefix_interval(seq, 1n, max, base, cap, maxSum, "advance")
    if (fast) return fast.end
    const succ = seq.concat([1])
    return maximizeordinal(succ, base, max, cap, ordinal_walk_fs, maxSum).split(",").map(Number)
}

//what the input currently holds, or null when it isn't a sequence the walk can
//continue from (empty, malformed, non-standard or already past the active walk cap)
function ordinal_walk_current() {
    const t = String(document.getElementById("search_input").value ?? "").trim()
    const isSum = ordinal_limit_mode() === "sum"
    const maxSum = isSum ? ordinal_walk_max_sum() : null
    const cap = ordinal_active_cap()
    if (search_input_mode() === "BMS") {
        const res = bms_to_wy(t)
        if (!res.ok || res.arr.length < 2 || !ordinal_walk_le(res.arr, cap)) return null
        if (isSum && ordinal_sequence_sum(res.arr) > BigInt(maxSum)) return null
        return res.arr
    }
    if (!/^\d+(\s*,\s*\d+)*$/.test(t)) return null
    const l = t.split(",").map(p => Number(p.trim()))
    if (l.length < 2 || !ordinal_walk_le(l, cap)) return null
    if (isSum && ordinal_sequence_sum(l) > BigInt(maxSum)) return null
    return ordinal_walk_standard(l) ? l : null
}

//the "+1" button: take the successor and auto-maximize under the current
//maximum terms, base, and limit-mode settings.
let ordinal_last_copied_sequence = ""

function ordinal_format_copied_sequence(seqStr, bmsMode = search_input_mode() === "BMS") {
    const text = String(seqStr ?? "").trim()
    if (!text) return ""
    if (bmsMode) return text
    return `(${text})`
}

function ordinal_copy_exec_command(text) {
    try {
        if (typeof document === "undefined" || !document.body ||
            typeof document.createElement !== "function" ||
            typeof document.execCommand !== "function") {
            return false
        }
        const area = document.createElement("textarea")
        area.value = text
        area.setAttribute("readonly", "")
        area.style.position = "fixed"
        area.style.top = "-9999px"
        area.style.left = "-9999px"
        area.style.opacity = "0"
        document.body.appendChild(area)
        const prevActive = document.activeElement
        if (typeof area.focus === "function") area.focus()
        if (typeof area.select === "function") area.select()
        const ok = !!document.execCommand("copy")
        document.body.removeChild(area)
        if (prevActive && typeof prevActive.focus === "function") prevActive.focus()
        return ok
    } catch (e) {
        return false
    }
}

function ordinal_copy_to_clipboard(text, onResult = null) {
    ordinal_last_copied_sequence = text
    const report = ok => { if (typeof onResult === "function") onResult(ok); return ok }
    if (!text) return report(false)
    try {
        if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
            Promise.resolve(navigator.clipboard.writeText(text)).then(
                () => report(true),
                () => report(ordinal_copy_exec_command(text))
            )
            return true
        }
    } catch (e) {}
    return report(ordinal_copy_exec_command(text))
}

// Analyzer-only Sum-mode shortcut. Perform the ordinary +1 and any carry
// first, then change only its final term. Two-term words are deliberately
// excluded: their second term has no finite standardness maximum. Never turn
// a restart/wrap into a jump or exceed the term and sum budgets.
function ordinal_sum_jump_last(current, next, maxTerms, maxSum, enabled, threshold, standard, fixed, representable = null) {
    if (!enabled || !Number.isSafeInteger(threshold) || threshold < 1 || threshold >= Number.MAX_SAFE_INTEGER ||
        !Array.isArray(current) || !Array.isArray(next) || next.length < 3 || next.length > maxTerms ||
        Y_Sequence.cmp(next, current) <= 0) return next
    const prefix = next.slice(0, -1)
    try {
        // This test deliberately ignores Max sum: the trigger refers to the
        // unrestricted mathematical maximum, even when that cannot fit.
        if (!standard(prefix.concat(threshold + 1))) return next
        const remaining = BigInt(maxSum) - ordinal_sequence_sum(prefix)
        if (remaining < 1n || remaining > BigInt(Number.MAX_SAFE_INTEGER)) return next
        // For a fixed standard prefix, admissible positive final terms form
        // a downward-closed interval; find its upper end under Max sum.
        let lo = 1, hi = Number(remaining)
        while (lo < hi) {
            const mid = lo + Math.ceil((hi - lo) / 2)
            if (standard(prefix.concat(mid))) lo = mid
            else hi = mid - 1
        }
        if (lo <= next[next.length - 1]) return next
        const candidate = prefix.concat(lo)
        if (!standard(candidate) || !fixed(candidate) || (representable && !representable(candidate))) return next
        return candidate
    } catch (_) {
        // The optional shortcut must not change a valid ordinary +1 into an
        // approximation if validation or expansion exceeds resource limits.
        return next
    }
}
function ordinal_sum_jump_threshold(prefix) {
    const enabled = document.getElementById(`${prefix}_sum_jump_enabled`)
    const input = document.getElementById(`${prefix}_sum_jump_threshold`)
    if (!enabled || !enabled.checked || !input || !/^[0-9]+$/.test(String(input.value).trim())) return null
    const value = Number(input.value)
    return Number.isSafeInteger(value) && value >= 1 ? value : null
}
function ordinal_plus_one() {
    const input = document.getElementById("search_input")
    const max = ordinal_walk_limit()
    const base = ordinal_walk_base_limit()
    const isSum = ordinal_limit_mode() === "sum"
    const maxSum = isSum ? ordinal_walk_max_sum() : null
    const cap = ordinal_active_cap()
    //Continue from the sequence that is in the box (restored, typed or walked),
    //unless a changed term limit, base, or limit mode already asks for a fresh start.
    const current = ordinal_walk_restart ? null : ordinal_walk_current()
    const startingFresh = ordinal_walk_restart || current === null
    if (startingFresh) {
        ordinal_sum_highest = null
        ordinal_sum_highest_seq = ""
        ordinal_sum_leaderboard = new Map()
    }
    const bmsMode = search_input_mode() === "BMS"
    let next = bmsMode
        ? (current
            ? (Y_Sequence.cmp(current, cap) >= 0 ? [1, 1] : bms_maximize_ordinal(current.concat([1]), base, max, cap, maxSum))
            : [1, 1])
        : (current ? ordinal_walk_next(current, max, base, cap, maxSum) : [1, 1])
    const jumpThreshold = isSum ? ordinal_sum_jump_threshold("ordinal") : null
    if (jumpThreshold !== null) {
        next = ordinal_sum_jump_last(current, next, max, maxSum, true, jumpThreshold,
            ordinal_walk_standard,
            candidate => bmsMode
                ? bms_maximize_ordinal(candidate, base, max, cap, maxSum).join(",") === candidate.join(",")
                : maximizeordinal(candidate.join(","), base, max, cap, ordinal_walk_fs, maxSum) === candidate.join(","),
            bmsMode ? candidate => {
                const decoded = bms_to_wy(wy_to_bms_string(candidate.join(",")))
                return decoded.ok && decoded.seq === candidate.join(",")
            } : null)
    }

    ordinal_walk_max = max
    ordinal_walk_base = base
    ordinal_walk_restart = false
    const displayedNext = bmsMode ? wy_to_bms_string(next.join(",")) : next.join(",")
    input.value = displayedNext
    const copyText = ordinal_format_copied_sequence(displayedNext, bmsMode)
    ordinal_copy_to_clipboard(copyText)
    const copyStatusEl = document.getElementById("ordinal_copy_status")
    if (copyStatusEl) copyStatusEl.textContent = copyText ? `Copied: ${copyText}` : ""
    //same path as typing it: refreshes the result, the analysis part and the saved input
    ordinal_plus_one_updating = true
    try {
        search_time()
    } finally {
        ordinal_plus_one_updating = false
    }
    if (isSum && searched_ordinal !== null) {
        ordinal_record_leaderboard_sum(ordinal_sequence_sum(searched_ordinal.split(",").map(Number)), false)
    }
    ordinal_walk_add_click(1)
    if (isSum) ordinal_render_leaderboard()
}

// The independent Visualizer walk is cancellable and never changes either
// Analyzer. In synced mode the Y Analyzer owns the operation and click count.
let visualizer_y_job = 0
let visualizer_y_timer = null
function visualizer_y_cancel() {
    visualizer_y_job++
    if (visualizer_y_timer !== null) ordinal_compare_clear_schedule(visualizer_y_timer)
    visualizer_y_timer = null
    const status = document.getElementById("visualizer_walk_status")
    if (status) status.textContent = ""
}
function visualizer_y_plus_one() {
    visualizer_y_cancel()
    const sync = document.getElementById("_UPDATEMODE")
    if (sync && sync.checked) {
        true_y_analyzer_plus_one()
        if (typeof sync_visualizer_with_analyzer === "function") sync_visualizer_with_analyzer()
        return
    }
    const input = document.getElementById("input")
    const status = document.getElementById("visualizer_walk_status")
    if (!input) return
    const original = String(input.value ?? "")
    const settings = true_y_analyzer_settings()
    const parsed = settings.ok ? true_y_parse(original.replace(/[\u25ae\u25af]/g, "").trim(), settings.maxSum) : { ok: false, reason: settings.reason }
    if (!parsed.ok || !settings.ok) {
        if (status) status.textContent = parsed.ok ? settings.reason : parsed.reason
        return
    }
    if (Y_Sequence.cmp(parsed.arr, settings.cap) >= 0) {
        input.value = "1,1"
        const displayed = true_y_is_bms() ? true_y_display_input(input.value) : input.value
        const copyText = ordinal_format_copied_sequence(displayed, true_y_is_bms())
        ordinal_copy_to_clipboard(copyText)
        if (status) status.textContent = "Y sequence: 1,1 (restarted)"
        if (typeof renderer !== "undefined" && renderer && typeof renderer.requestDraw === "function") renderer.requestDraw(true)
        return
    }
    const worker = true_y_create_worker("advance", parsed.seq, 1n, settings.max, settings.base, settings.maxSum)
    const job = visualizer_y_job
    function pump() {
        if (job !== visualizer_y_job || input.value !== original ||
            (sync && sync.checked) || (typeof sequence_system === "function" && sequence_system() !== "Y")) return
        const tick = worker.step(128, ordinal_walk_now() + 8)
        if (!tick.done) {
            if (status) status.textContent = "Finding the next Y sequence…"
            visualizer_y_timer = ordinal_compare_schedule(pump)
            return
        }
        visualizer_y_timer = null
        if (tick.result.status === "error") {
            if (status) status.textContent = tick.result.message
            return
        }
        input.value = true_y_is_bms() && Y_Sequence.cmp(tick.result.result, [1, 3]) >= 0 ? "1,1" : tick.result.result
        const displayed = true_y_is_bms() ? true_y_display_input(input.value) : input.value
        const copyText = ordinal_format_copied_sequence(displayed, true_y_is_bms())
        ordinal_copy_to_clipboard(copyText)
        if (status) status.textContent = `Y sequence: ${input.value}`
        if (typeof renderer !== "undefined" && renderer && typeof renderer.requestDraw === "function") renderer.requestDraw(true)
    }
    pump()
}
const visualizerYInput = document.getElementById("input")
if (visualizerYInput) visualizerYInput.addEventListener("input", visualizer_y_cancel)
const visualizerYSync = document.getElementById("_UPDATEMODE")
if (visualizerYSync) visualizerYSync.addEventListener("change", visualizer_y_cancel)

function visualizer_plus_one() {
    if (typeof sequence_system === "function" && sequence_system() === "Y") {
        visualizer_y_plus_one()
        return
    }
    const syncEl = document.getElementById("_UPDATEMODE")
    if (syncEl && syncEl.checked) {
        ordinal_plus_one()
        if (typeof sync_visualizer_with_analyzer === "function") {
            sync_visualizer_with_analyzer()
        }
        return
    }

    const visInput = document.getElementById("input")
    if (!visInput) return

    const max = ordinal_walk_limit()
    const base = ordinal_walk_base_limit()
    const isSum = ordinal_limit_mode() === "sum"
    const maxSum = isSum ? ordinal_walk_max_sum() : null
    const cap = ordinal_active_cap()
    const bmsMode = search_input_mode() === "BMS"

    const raw = String(visInput.value ?? "").replace(/[\u25ae\u25af]/g, "").trim()
    let cur = null
    if (raw && /^\d+(\s*,\s*\d+)*$/.test(raw)) {
        const arr = raw.split(",").map(s => Number(s.trim()))
        if (
            arr.length >= 2 &&
            arr.every(n => Number.isSafeInteger(n) && n > 0) &&
            ordinal_walk_le(arr, cap) &&
            (!isSum || ordinal_sequence_sum(arr) <= BigInt(maxSum)) &&
            (!bmsMode || Y_Sequence.cmp(arr, [1, 3]) < 0) &&
            ordinal_walk_standard(arr)
        ) {
            cur = arr
        }
    }

    let next
    if (bmsMode) {
        if (cur === null) {
            next = [1, 1]
        } else if (Y_Sequence.cmp(cur, cap) >= 0 || Y_Sequence.cmp(cur, [1, 3]) >= 0) {
            next = [1, 1]
        } else {
            next = bms_maximize_ordinal(cur.concat([1]), base, max, cap, maxSum)
        }
    } else {
        next = cur === null ? [1, 1] : ordinal_walk_next(cur, max, base, cap, maxSum)
    }

    const nextSeq = next.join(",")
    visInput.value = nextSeq

    const displayedNext = bmsMode ? wy_to_bms_string(nextSeq) : nextSeq
    const copyText = ordinal_format_copied_sequence(displayedNext, bmsMode)
    ordinal_copy_to_clipboard(copyText)
    const copyStatusEl = document.getElementById("ordinal_copy_status")
    if (copyStatusEl) copyStatusEl.textContent = copyText ? `Copied: ${copyText}` : ""

    if (typeof renderer !== "undefined" && renderer && typeof renderer.requestDraw === "function") {
        renderer.requestDraw(true)
    }
}

//brought back after a reload: the saved sequence is continued instead of being
//thrown away, and the saved click count comes with it
function ordinal_walk_restore() {
    const input = document.getElementById("search_input")
    const saved_input = String(input ? input.value : "").trim()
    const max = ordinal_walk_limit()
    const base = ordinal_walk_base_limit()
    const limitMode = ordinal_limit_mode()
    const maxSum = ordinal_walk_max_sum()

    clicks = 0

    var saved = null
    try {
        saved = JSON.parse(localStorage.getItem(ORDINAL_WALK_SAVE_KEY) || "null")
    } catch (e) {
        saved = null
    }

    const savedLimitMode = saved && saved.limitMode === "sum" ? "sum" : "normal"
    const limitMatches = savedLimitMode === limitMode && (limitMode !== "sum" || saved.maxSum === maxSum)

    //the count only belongs to this sequence seen under this term limit, base, and limit mode
    const hasSavedClicks = saved && (
        (typeof saved.clicks === "number" && isFinite(saved.clicks) && saved.clicks >= 0) ||
        (typeof saved.clicks === "string" && /^\d+$/.test(saved.clicks))
    )
    if (hasSavedClicks && String(saved.input ?? "").trim() === saved_input && saved.max === max && saved.base === base && limitMatches) {
        if (typeof saved.clicks === "string") {
            const cBig = BigInt(saved.clicks)
            clicks = cBig <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(cBig) : cBig
        } else {
            clicks = Math.floor(saved.clicks)
        }
        if (limitMode === "sum" && typeof saved.highestSum === "string" && /^\d+$/.test(saved.highestSum) && saved.highestSumSeq) {
            const restoredPeak = BigInt(saved.highestSum)
            if (restoredPeak <= BigInt(maxSum) && (ordinal_sum_highest === null || restoredPeak >= ordinal_sum_highest)) {
                ordinal_sum_highest = restoredPeak
                ordinal_sum_highest_seq = String(saved.highestSumSeq)
            }
        }
        if (limitMode === "sum" && saved.sumLeaderboard && typeof saved.sumLeaderboard === "object") {
            ordinal_sum_leaderboard = new Map()
            for (const [sumKey, countVal] of Object.entries(saved.sumLeaderboard)) {
                if (/^\d+$/.test(sumKey) && BigInt(sumKey) <= BigInt(maxSum) &&
                    typeof countVal === "number" && Number.isSafeInteger(countVal) && countVal > 0) {
                    ordinal_sum_leaderboard.set(sumKey, countVal)
                }
            }
        }
    }

    //nothing forces a restart: pressing +1 continues the restored sequence
    //instead of starting over at 1,1
    ordinal_walk_max = max
    ordinal_walk_base = base
    ordinal_walk_restart = false

    ordinal_walk_show_clicks()
    ordinal_render_highest_sum()
    ordinal_render_leaderboard()
}

//typing a sequence by hand drops the walk's progress: no click got there. The
//typed sequence is what the next press continues from.
const searchInputEl = document.getElementById("search_input")
if (searchInputEl) searchInputEl.addEventListener("input", () => {
    clicks = 0
    ordinal_walk_max = ordinal_walk_limit()
    ordinal_walk_base = ordinal_walk_base_limit()
    ordinal_walk_restart = false
    ordinal_reset_sum_leaderboard()
    const copyStatusEl = document.getElementById("ordinal_copy_status")
    if (copyStatusEl) copyStatusEl.textContent = ""
    ordinal_walk_show_clicks()
    ordinal_walk_save()
})

//a new maximum number of terms restarts the walk at 1,1, so the count starts over
const ordinalWalkLimitEl = document.getElementById("ordinal_walk_max_terms")
if (ordinalWalkLimitEl) ordinalWalkLimitEl.addEventListener("input", () => {
    const max = ordinal_walk_limit()
    //typing something the walk can't use (1, or nothing) isn't a real change
    if (max === ordinal_walk_max) return
    ordinal_walk_restart = true
    clicks = 0
    ordinal_walk_max = max
    ordinal_reset_sum_leaderboard()
    ordinal_walk_show_clicks()
    ordinal_walk_save()
})

//a new base restarts the walk at 1,1, so the count starts over
const ordinalWalkBaseEl = document.getElementById("ordinal_walk_base")
if (ordinalWalkBaseEl) ordinalWalkBaseEl.addEventListener("input", () => {
    const base = ordinal_walk_base_limit()
    if (base === ordinal_walk_base) return
    ordinal_walk_restart = true
    clicks = 0
    ordinal_walk_base = base
    ordinal_reset_sum_leaderboard()
    ordinal_walk_show_clicks()
    ordinal_walk_save()
})

//changing max sum updates the 1,x-1 limit, restarts the +1 walk, and re-validates
const ordinalMaxSumEl = document.getElementById("ordinal_max_sum")
if (ordinalMaxSumEl) ordinalMaxSumEl.addEventListener("input", () => {
    ordinal_reset_highest_sum()
    ordinal_reset_sum_leaderboard()
    ordinal_limit_mode_update_ui()
    ordinal_walk_restart = true
    clicks = 0
    ordinal_walk_show_clicks()
    try { localStorage.setItem("lngi_ordinal_max_sum", String(ordinal_walk_max_sum())) } catch (e) {}
    ordinal_walk_save()
    search_time()
})

// --- Comparison mode: exact +1 step counter & step-forward lookup ---
// Lexical bindings on hot helpers avoid repeated global-object lookups in the
// FS loop. Keep them mutable so diagnostic hooks can still instrument them.

let ordinal_walk_arr_cmp = function(a, b) {
    const n = a.length < b.length ? a.length : b.length
    for (let i = 0; i < n; i++) {
        if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1
    }
    return a.length === b.length ? 0 : (a.length < b.length ? -1 : 1)
}

let ordinal_walk_lcp_len = function(a, b) {
    const n = a.length < b.length ? a.length : b.length
    let i = 0
    while (i < n && a[i] === b[i]) i++
    return i
}

function ordinal_walk_parse_sequence(raw, proofBase = null, opts = null) {
    const t = Array.isArray(raw) ? raw.join(",") : String(raw ?? "").trim()
    if (!t) return { ok: false, reason: "empty" }
    if (!/^\d+(\s*,\s*\d+)*$/.test(t)) return { ok: false, reason: "malformed" }
    const arr = t.split(",").map(p => Number(p.trim()))
    if (arr.length < 2 || !arr.every(n => Number.isSafeInteger(n) && n >= 1)) {
        return { ok: false, reason: "malformed" }
    }
    const maxSum = opts && opts.maxSum != null ? opts.maxSum : null
    const cap = opts && opts.cap ? opts.cap : (maxSum !== null ? [1, maxSum - 1] : ORDINAL_WALK_CAP)
    if (!ordinal_walk_le(arr, cap)) return { ok: false, reason: "above_cap" }
    // A successful hereditary rank proves a canonical CNF forest below ε₀;
    // that proves standardness without thousands of repeated FS expansions.
    // Inconclusive cases still use the original independent validator.
    let proven = false
    const b = Number(proofBase)
    if (arr.length > 512 && Number.isSafeInteger(b) && b >= 2 &&
        arr.length <= ORDINAL_WALK_DIRECT_OUTPUT_LIMIT) {
        const index = ordinal_walk_make_hereditary_index(b)
        proven = index !== null && index.rank(arr) !== null
    }
    if (!proven && !ordinal_walk_standard(arr)) return { ok: false, reason: "non_standard" }
    if (maxSum !== null) {
        const sum = ordinal_sequence_sum(arr)
        if (sum > BigInt(maxSum)) {
            return { ok: false, reason: "above_sum", sum, maxSum }
        }
    }
    return { ok: true, seq: arr.join(","), arr }
}

function ordinal_walk_parse_steps(raw) {
    if (typeof raw === "bigint") {
        return raw >= 0n ? { ok: true, steps: raw } : { ok: false, reason: "negative" }
    }
    const t = String(raw ?? "").trim().replace(/[\s,_]+/g, "")
    if (!t) return { ok: false, reason: "empty" }
    try {
        if (/^\d+$/.test(t)) return { ok: true, steps: BigInt(t) }
        // Parse scientific notation as decimal digits, not through Number or
        // Decimal: their approximations can change an exact +1 step count.
        // Bound materialization so an input like 1e999999999 cannot freeze UI.
        const match = /^((?:\d+(?:\.\d*)?|\.\d+))?[eE]\+?(\d+)$/.exec(t)
        if (!match) return { ok: false, reason: "malformed" }
        const exponent = Number(match[2])
        if (!Number.isSafeInteger(exponent) || exponent > 4096) return { ok: false, reason: "too_large" }
        const parts = (match[1] === undefined ? "1" : match[1]).split(".")
        const integer = parts[0] || "0", fraction = parts[1] || ""
        let digits = integer + fraction
        const shift = exponent - fraction.length
        if (shift < 0) {
            const cut = -shift
            if (cut > digits.length || !/^0*$/.test(digits.slice(-cut))) return { ok: false, reason: "malformed" }
            digits = digits.slice(0, -cut) || "0"
        } else {
            digits += "0".repeat(shift)
        }
        return { ok: true, steps: BigInt(digits) }
    } catch (e) {
        return { ok: false, reason: "malformed" }
    }
}

function ordinal_compare_format_bigint(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",")
}

// Decimal is used for the measured rate, which can exceed Number's range.
// The underlying step count remains exact BigInt and is never multiplied by
// the work-rate control. Approximation is explicitly marked in the UI.
function ordinal_compare_format_rate(steps, elapsedMs) {
    const ms = Number.isFinite(elapsedMs) ? Math.max(1, elapsedMs) : 1
    if (typeof Decimal === "function") {
        const rate = new Decimal(steps.toString()).mul(1000).div(ms)
        return `≈${rate.toString()}`
    }
    return ordinal_compare_format_bigint(steps * 1000n / BigInt(Math.max(1, Math.ceil(ms))))
}

function ordinal_compare_format_ratio_pct(num, den) {
    if (den <= 0n || num <= 0n) return "0%"
    if (num >= den) return "100%"
    const scaled = (num * 1000000n) / den
    if (scaled === 0n) return "< 0.0001%"
    if (scaled >= 10000n) return (Number(scaled / 100n) / 100).toFixed(2) + "%"
    if (scaled >= 100n) return (Number(scaled / 10n) / 1000).toFixed(3) + "%"
    return (Number(scaled) / 10000).toFixed(4) + "%"
}

function ordinal_compare_escape(s) {
    return String(s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
}

// Adjacent FS-tree branches usually differ only in their final column. Keep
// one immutable mountain so their common prefix (including reference links)
// is built once. This cache is independent of base and output truncation.
let ordinal_walk_last_mountain = null
const ORDINAL_WALK_MOUNTAIN_CACHE_TERMS = 512

let ordinal_walk_get_mountain = function(arr) {
    const previous = ordinal_walk_last_mountain
    const shared = previous ? ordinal_walk_lcp_len(previous.arr, arr) : 0
    const v = previous ? previous.v.slice(0, shared) : []
    const pc = previous ? previous.pc.slice(0, shared) : []
    const pr = previous ? previous.pr.slice(0, shared) : []
    const refC = previous ? previous.refC.slice(0, shared) : []
    const refR = previous ? previous.refR.slice(0, shared) : []
    for (let i = shared; i < arr.length; i++) {
        const v0 = arr[i]
        let p0 = -1
        if (v0 > 1) {
            for (let j = i - 1; j >= 0; j--) {
                if (arr[j] < v0) { p0 = j; break }
            }
        }
        const vc = [v0], pcc = [p0], prc = [0]
        let r = 0
        while (vc[r] > 1) {
            const parentCol = pcc[r], parentRow = prc[r]
            if (parentCol < 0 || parentRow !== r) return null
            const diff = vc[r] - v[parentCol][parentRow]
            let curCol = parentCol, curRow = parentRow
            if (v[curCol].length > curRow + 1) curRow++
            while (curCol >= 0 && v[curCol][curRow] >= diff) {
                const nc = pc[curCol][curRow], nr = pr[curCol][curRow]
                curCol = nc
                curRow = nr
            }
            vc.push(diff)
            pcc.push(curCol)
            prc.push(curRow)
            r++
        }
        v[i] = vc
        pc[i] = pcc
        pr[i] = prc
        const rc = [], rr = []
        for (let row = 0; row < vc.length; row++) {
            if (row === 0 && v0 <= 1) {
                rc[row] = -1
                rr[row] = 0
            } else if (pcc[row] >= 0 && prc[row] === row) {
                rc[row] = pcc[row]
                rr[row] = row
            } else {
                const hpc = pcc[row - 1], hpr = prc[row - 1]
                if (hpc >= 0 && v[hpc].length > hpr + 1 && hpr + 1 <= row) {
                    let tc = hpc, tr = hpr + 1
                    while (tr === row) {
                        const ntc = refC[tc][tr], ntr = refR[tc][tr]
                        tc = ntc
                        tr = ntr
                    }
                    rc[row] = tc
                    rr[row] = tr
                } else {
                    rc[row] = hpc
                    rr[row] = hpr
                }
            }
        }
        refC[i] = rc
        refR[i] = rr
    }
    const mountain = { arr: arr.slice(), v, pc, pr, refC, refR }
    if (arr.length <= ORDINAL_WALK_MOUNTAIN_CACHE_TERMS) ordinal_walk_last_mountain = mountain
    return mountain
}

//Fast pure-array 1D Y-sequence batch expander for sequences <= 1,3.
//Computes [ordinal_walk_fs(arr, 1), ..., ordinal_walk_fs(arr, maxK)] in a single
//mountain pass, stopping early once output length >= maxLen and capping column
//expansion at maxLen + 1. Returns null to fall back to ordinal_walk_fs if a
//higher-dimensional case is ever encountered. In raw mode, preserve the final
//column and use the unshifted Y_Sequence.fs index (for prefix validation).
let ordinal_walk_fs_batch_arr = function(arr, maxK, maxLen, raw = false) {
    if (ordinal_walk_arr_cmp(arr, ORDINAL_WALK_1D_CAP) > 0) return null
    const L = arr.length
    if (L === 0 || arr[L - 1] <= 1) {
        return [arr.slice(0, -1)]
    }
    const unit = ordinal_walk_unit_fs_batch(arr, maxK, maxLen, raw)
    if (unit) return unit
    if (L === 2 && arr[0] === 1 && arr[1] === 3) {
        const out = []
        for (let k = 1; k <= maxK; k++) {
            const r = new Array(Math.min(k + (raw ? 2 : 1), maxLen))
            let val = 1
            for (let i = 0; i < r.length; i++) {
                r[i] = val
                val *= 2
            }
            out.push(r)
            if (r.length >= maxLen) break
        }
        return out
    }

    const mountain = ordinal_walk_get_mountain(arr)
    if (!mountain) return null
    const v = mountain.v.slice(), pc = mountain.pc.slice(), pr = mountain.pr.slice()
    const refC = mountain.refC.slice(), refR = mountain.refR.slice()
    // Only the final source column is modified by expansion. Copy-on-write
    // keeps cached prefix columns safe across interleaved/cancelled jobs.
    for (const rows of [v, pc, pr, refC, refR]) rows[L - 1] = rows[L - 1].slice()

    const lastV = v[L - 1]
    let topR = lastV.length - 1
    if (lastV[topR] === 1) topR--
    const bCol = pc[L - 1][topR], bRow = pr[L - 1][topR]
    if (bCol < 0 || bRow !== topR || lastV[topR] - v[bCol][bRow] > 1) return null

    const badLen = (L - 1) - bCol
    let skippedTower = false
    if (!raw && lastV.length >= 3 && lastV[lastV.length - 1] === 1 && badLen >= 2) {
        let pow2 = true
        for (let i = lastV.length - 2; i >= 1; i--) {
            if (lastV[i] !== lastV[i + 1] * 2) { pow2 = false; break }
        }
        if (pow2) skippedTower = ordinal_walk_is_skipped_tower(arr.join(","))
    }

    const no = new Array(L), id = new Array(L)
    let nextId = 0
    for (let i = 0; i < L; i++) {
        const len = v[i].length
        const nc = new Array(len), ic = new Array(len)
        for (let r = 0; r < len; r++) {
            if (i === bCol) nc[r] = r + 1
            else if (i < bCol || (v[i][0] <= 1 && r === 0)) nc[r] = 0
            else nc[r] = no[refC[i][r]][refR[i][r]]
            if (i > bCol) ic[r] = nextId++
            if (i === bCol || i === L - 1) ic[r] = nc[r]
        }
        no[i] = nc
        id[i] = ic
    }

    if (topR < v[L - 1].length - 1) {
        v[L - 1].pop()
        pc[L - 1].pop()
        pr[L - 1].pop()
        refC[L - 1].pop()
        refR[L - 1].pop()
        no[L - 1].pop()
        id[L - 1].pop()
        const oldPc = pc[L - 1][topR], oldPr = pr[L - 1][topR]
        pc[L - 1][topR] = pc[oldPc][oldPr]
        pr[L - 1][topR] = pr[oldPc][oldPr]
    }
    for (let r = 0; r < v[L - 1].length; r++) v[L - 1][r]--
    const bNo = no[bCol][bRow]
    for (let r = bNo; r < v[bCol].length; r++) {
        v[L - 1].push(v[bCol][r])
        pc[L - 1].push(pc[bCol][r])
        pr[L - 1].push(pr[bCol][r])
        refC[L - 1].push(bCol)
        refR[L - 1].push(r)
        no[L - 1].push(no[bCol][r])
        id[L - 1].push(no[bCol][r])
    }

    const out = []
    const mv = v.slice(), mid = id.slice()
    const row0 = new Array(L)
    for (let c = 0; c < L; c++) row0[c] = mv[c][0]

    if (skippedTower) {
        const r0 = row0.slice()
        out.push(r0)
        if (r0.length >= maxLen || maxK === 1) return out
    }

    const totalCopies = skippedTower ? maxK - 1 : maxK
    const colCap = maxLen + 1
    for (let copyIdx = 0; copyIdx < totalCopies; copyIdx++) {
        let hitCap = false
        for (let srcCol = bCol + 1; srcCol <= L - 1; srcCol++) {
            if (row0.length >= colCap + (skippedTower ? 0 : 1)) { hitCap = true; break }
            const newColIdx = mv.length
            const srcLen = v[srcCol].length
            const colV = [], colId = [], colPC = [], colPR = []
            for (let sr = 0; sr < srcLen; sr++) {
                let curPC = pc[srcCol][sr], curPR = pr[srcCol][sr]
                if (v[srcCol][sr] <= 1 && sr > 0) {
                    let tc = refC[srcCol][sr], tr = refR[srcCol][sr]
                    while (tc >= 0 && v[tc][tr] > 1) {
                        const ntc = refC[tc][tr], ntr = refR[tc][tr]
                        tc = ntc
                        tr = ntr
                    }
                    curPC = tc
                    curPR = tr
                }
                const minRow = colV.length
                let maxRow = sr
                if (no[srcCol][sr] > 0) {
                    const rc = refC[srcCol][sr] + badLen * (copyIdx + 1)
                    const refId = id[refC[srcCol][sr]][refR[srcCol][sr]]
                    let rIdx = 0
                    const targetIds = mid[rc]
                    while (rIdx + 1 < targetIds.length && targetIds[rIdx + 1] <= refId) rIdx++
                    maxRow = rIdx + (sr - refR[srcCol][sr])
                }
                const shiftedPC = curPC >= bCol ? newColIdx + curPC - srcCol : curPC
                for (let rr = minRow; rr <= maxRow; rr++) {
                    colV.push(v[srcCol][sr])
                    colId.push(id[srcCol][sr])
                    colPC.push(shiftedPC)
                    if (shiftedPC >= 0) {
                        const pLen = mv[shiftedPC].length
                        colPR.push(rr < pLen ? rr : pLen - 1)
                    } else {
                        colPR.push(0)
                    }
                }
            }
            for (let rr = colV.length - 2; rr >= 0; rr--) {
                colV[rr] = colV[rr + 1] + mv[colPC[rr]][colPR[rr]]
            }
            mv.push(colV)
            mid.push(colId)
            row0.push(colV[0])
        }
        const res = (raw || skippedTower) ? row0.slice() : row0.slice(0, row0.length - 1)
        out.push(res)
        if (hitCap || res.length >= maxLen) break
    }
    return out
}

// At the penultimate term budget, counting only needs the first column
// copied by an FS expansion, not a whole batch of expanded sequences. Rebuild
// that one value from the last/source columns and their cached references.
let ordinal_walk_tail_upper = function(arr, base) {
    // A final value one above its nearest smaller parent has just two
    // mountain cells, even when earlier columns are higher-dimensional.
    // The first copied column is then known without building any mountain.
    const lastIndex = arr.length - 1
    for (let root = lastIndex - 1; root >= 0; root--) {
        if (arr[root] >= arr[lastIndex]) continue
        if (arr[lastIndex] - arr[root] === 1) {
            const unit = lastIndex - root === 1
            return (unit ? arr[root] : arr[root + 1]) - (unit && base === 2 ? 1 : 0)
        }
        break
    }
    if (ordinal_walk_arr_cmp(arr, ORDINAL_WALK_1D_CAP) > 0) {
        if (typeof ordinal_walk_higher_tail_upper === "function") {
            return ordinal_walk_higher_tail_upper(arr, base)
        }
        const length = arr.length + 1
        const batch = typeof ordinal_walk_higher_fs_batch === "function"
            ? ordinal_walk_higher_fs_batch(arr, base, length) : null
        if (!batch) return null
        const last = batch[batch.length - 1]
        if (last.length < length) return null
        // A base-th endpoint of exactly the length budget maximizes upward;
        // longer endpoints contribute the entire known next-column range.
        return last[length - 1] - (batch.length === base && last.length === length ? 1 : 0)
    }
    const mountain = ordinal_walk_get_mountain(arr)
    if (!mountain) return null
    const { v, pc, pr, refC, refR } = mountain
    const last = arr.length - 1
    const lastV = v[last]
    let top = lastV.length - 1
    if (lastV[top] === 1) top--
    if (top < 0) return null
    const root = pc[last][top], rootRow = pr[last][top]
    if (root < 0 || rootRow !== top || lastV[top] - v[root][rootRow] > 1) return null
    // A difference of one makes the decremented last column identical to
    // the root. The first copied column therefore keeps its original value.
    if (lastV.length === 2 && lastV[1] === 1) {
        const unitBadPart = last - root === 1
        return (unitBadPart ? arr[root] : arr[root + 1]) - (unitBadPart && base === 2 ? 1 : 0)
    }

    function label(col, row) {
        while (col > root) {
            if (row === 0 && v[col][row] <= 1) return 0
            const nextCol = refC[col][row], nextRow = refR[col][row]
            col = nextCol
            row = nextRow
        }
        return col === root ? row + 1 : 0
    }

    // The decremented final column, with the bad root's upper rows attached.
    const lv = lastV.slice(0, top + 1).map(n => n - 1)
    const lpc = pc[last].slice(0, top + 1), lpr = pr[last].slice(0, top + 1)
    const lrc = refC[last].slice(0, top + 1), lrr = refR[last].slice(0, top + 1)
    const labels = []
    for (let r = 0; r <= top; r++) labels.push(label(last, r))
    if (top < lastV.length - 1) {
        const parent = lpc[top], row = lpr[top]
        lpc[top] = pc[parent][row]
        lpr[top] = pr[parent][row]
    }
    for (let r = rootRow + 1; r < v[root].length; r++) {
        lv.push(v[root][r])
        lpc.push(pc[root][r])
        lpr.push(pr[root][r])
        lrc.push(root)
        lrr.push(r)
        labels.push(r + 1)
    }

    // The first source is immediately after the bad root. Its nonzero
    // reference labels therefore point to that root, whose shifted copy is
    // the modified last column. No other copied-column IDs are needed.
    const source = root + 1
    const sv = source === last ? lv : v[source]
    const spc = source === last ? lpc : pc[source]
    const spr = source === last ? lpr : pr[source]
    const src = source === last ? lrc : refC[source]
    const srr = source === last ? lrr : refR[source]
    let rows = 0, sum = 0, previousParent = 0, bottom = 0
    for (let r = 0; r < sv.length; r++) {
        let parent = spc[r], parentRow = spr[r]
        if (sv[r] <= 1 && r > 0) {
            parent = src[r]
            parentRow = srr[r]
            while (parent >= 0 && v[parent][parentRow] > 1) {
                const nextCol = refC[parent][parentRow], nextRow = refR[parent][parentRow]
                parent = nextCol
                parentRow = nextRow
            }
        }
        let endRow = r
        const no = source === last ? labels[r] : label(source, r)
        if (no > 0) {
            const refId = srr[r] + 1
            let index = 0
            while (index + 1 < labels.length && labels[index + 1] <= refId) index++
            endRow = index + r - srr[r]
        }
        const shiftedParent = parent >= root ? last + 1 + parent - source : parent
        const pv = shiftedParent === last ? lv : v[shiftedParent]
        for (; rows <= endRow; rows++) {
            sum += previousParent
            // The bottom cell's parent is not used by reconstruction.
            previousParent = pv ? pv[Math.min(rows, pv.length - 1)] : 0
            bottom = sv[r]
        }
    }
    const firstCopied = bottom + sum
    // With bad-part length one, FS[2] is exactly the length-budget endpoint.
    // At base 2 that endpoint is excluded because it maximizes to arr itself.
    return firstCopied - (last - root === 1 && base === 2 ? 1 : 0)
}

// A unit difference to the nearest smaller parent restores the root column
// exactly when decremented. Its FS repeats [root value, intervening columns]
// without changing any values. The two-cell raw difference column makes this
// independent of higher-dimensional ancestry or skipped-tower conventions.
function ordinal_walk_unit_fs_batch(arr, base, limit, raw = false) {
    const length = arr.length
    if (length < 2) return null
    let root = length - 2
    while (root >= 0 && arr[root] >= arr[length - 1]) root--
    if (root < 0 || arr[length - 1] !== arr[root] + 1) return null
    const width = length - 1 - root
    const out = []
    for (let k = 1; k <= base; k++) {
        const size = Math.min(length - 1 + k * width + (raw ? 1 : 0), Number.isFinite(limit) ? limit + (raw ? 2 : 1) : Infinity)
        const term = arr.slice(0, Math.min(size, length - 1))
        while (term.length < size) term.push(arr[root + (term.length - (length - 1)) % width])
        out.push(term)
        if (term.length >= limit) break
    }
    return out
}

let ordinal_walk_get_fs_batch = function(hiArr, effBase, maxLen) {
    const unit = ordinal_walk_unit_fs_batch(hiArr, effBase, maxLen)
    if (unit) return unit
    const fast = ordinal_walk_fs_batch_arr(hiArr, effBase, maxLen)
    if (fast) return fast
    const general = typeof ordinal_walk_higher_fs_batch === "function"
        ? ordinal_walk_higher_fs_batch(hiArr, effBase, maxLen) : null
    if (general) return general
    const s = hiArr.join(",")
    const out = []
    for (let k = 1; k <= effBase; k++) {
        const r = ordinal_walk_fs(s, k).split(",").map(Number)
        out.push(r)
        if (r.length >= maxLen) break
    }
    return out
}

//Bounded LRU cache of DP memos & full 1,1 -> 1,100 step totals per (maxTerms, base).
const ordinal_walk_engine_caches = new Map()
const ORDINAL_WALK_MAX_MEMO = 150000

// Completed exact intervals can be reused when the same start is compared
// against a later target. Scope entries to the existing settings-specific
// memo, but also key by settings in case a caller supplies its own memo.
// Partial/cancelled work is never recorded here.
const ordinal_walk_completed_intervals = new WeakMap()
const ORDINAL_WALK_COMPLETED_LIMIT = 32

// Exact cold-start milestones calculated by the checked WASM interval counter.
// Reproduce with scripts/verify-compare-milestones.cjs. These are scoped to
// 1,1 -> 1,3 at base 3 and the listed term budgets; never use them for the full walk.
const ordinal_walk_known_milestones = new Map([
    [13, 81367755n], [14, 550653803n], [15, 3784390156n],
])

function ordinal_walk_completed_prefix(memo, start, target, maxTerms, base, maxSum = null) {
    const entries = ordinal_walk_completed_intervals.get(memo)
    if (!entries) return null
    let best = null
    for (const entry of entries) {
        if (entry.start !== start || entry.maxTerms !== maxTerms || entry.base !== base ||
            (entry.maxSum ?? null) !== maxSum ||
            ordinal_walk_arr_cmp(entry.end, target) > 0) continue
        if (!best || ordinal_walk_arr_cmp(entry.end, best.end) > 0) best = entry
    }
    return best
}

// Completed intervals form a small graph of exact rank differences. Add or
// subtract edges to connect arbitrary previously seen starts and targets.
// Before maximization, reuse a target only if it was a reached endpoint, not
// merely a typed (possibly non-fixed) start of an earlier calculation.
function ordinal_walk_reuse_interval(memo, startArr, targetArr, maxTerms, base, maxSum = null) {
    const entries = ordinal_walk_completed_intervals.get(memo)
    if (!entries) return null
    const edges = []
    const start = startArr.join(','), target = targetArr.join(',')
    let reachedTarget = false
    for (const entry of entries) {
        if (entry.maxTerms !== maxTerms || entry.base !== base || (entry.maxSum ?? null) !== maxSum) continue
        const end = entry.end.join(',')
        if (end === target) reachedTarget = true
        edges.push({ start: entry.start, end, steps: entry.steps })
    }
    if (!reachedTarget) return null
    const queue = [{ node: start, steps: 0n }]
    const visited = new Set([start])
    for (let i = 0; i < queue.length; i++) {
        const current = queue[i]
        if (current.node === target && current.steps >= 0n) return current.steps
        for (const edge of edges) {
            const forward = edge.start === current.node
            if (!forward && edge.end !== current.node) continue
            const next = forward ? edge.end : edge.start
            if (visited.has(next)) continue
            visited.add(next)
            queue.push({ node: next, steps: current.steps + (forward ? edge.steps : -edge.steps) })
        }
    }
    return null
}

// A completed count or advance also identifies its exact endpoint. Reuse it
// for a later identical +N request, or a request known to exceed the cap.
function ordinal_walk_completed_advance(memo, start, steps, maxTerms, base, cap = ORDINAL_WALK_CAP, maxSum = null) {
    const entries = ordinal_walk_completed_intervals.get(memo)
    if (!entries) return null
    for (const entry of entries) {
        if (entry.start !== start || entry.maxTerms !== maxTerms || entry.base !== base ||
            (entry.maxSum ?? null) !== maxSum) continue
        if (entry.steps === steps) return { status: "ok", end: entry.end }
        if (entry.steps < steps && ordinal_walk_arr_cmp(entry.end, cap) === 0) {
            return { status: "exceeds_cap", end: entry.end, stepsToCap: entry.steps }
        }
    }
    return null
}

function ordinal_walk_remember_interval(memo, start, end, maxTerms, base, steps, maxSum = null) {
    // Avoid retaining exceptionally large user inputs in the bounded cache.
    if (end.length > 512 || start.length > 4096) return
    let entries = ordinal_walk_completed_intervals.get(memo)
    if (!entries) ordinal_walk_completed_intervals.set(memo, entries = [])
    const index = entries.findIndex(e => e.start === start && e.maxTerms === maxTerms &&
        e.base === base && (e.maxSum ?? null) === maxSum && ordinal_walk_arr_cmp(e.end, end) === 0)
    if (index >= 0) entries.splice(index, 1)
    if (entries.length >= ORDINAL_WALK_COMPLETED_LIMIT) entries.shift()
    entries.push({ start, end: end.slice(), maxTerms, base, maxSum, steps })
}

function ordinal_walk_get_engine_cache(effMax, effBase, capStr = ORDINAL_WALK_CAP_STR, maxSum = null) {
    const key = capStr + "|" + (maxSum === null ? "" : maxSum) + "|" + effMax + "|" + effBase
    let entry = ordinal_walk_engine_caches.get(key)
    if (entry) {
        ordinal_walk_engine_caches.delete(key)
        ordinal_walk_engine_caches.set(key, entry)
        return entry
    }
    if (ordinal_walk_engine_caches.size >= 4) {
        const oldest = ordinal_walk_engine_caches.keys().next().value
        ordinal_walk_engine_caches.delete(oldest)
    }
    entry = { memo: new Map(), fullWalkSteps: null, fullWalkSkipped: false }
    ordinal_walk_engine_caches.set(key, entry)
    return entry
}

// Below ε_0, a Y sequence is the preorder depth word of a Cantor-normal-
// form forest. Base maximization bounds every hereditary coefficient by base.
// Instead of visiting those forests, count them by size with generating
// functions. If a[j] exponents have size j, the forest polynomial is
//   product_j (1 + x^(j+1) + ... + x^(base*(j+1)))^a[j].
// Its logarithmic derivative gives all coefficients in quadratic time, even
// when the number of represented sequences is far beyond Number precision.
const ordinal_walk_cnf_indexes = new WeakMap()
const ORDINAL_WALK_CNF_MAX_TERMS = 256
// At base 2 all fixed forests strictly below ε₀ have at most 378 terms:
// the excluded hereditary tower has index 3^(3^3), and its predecessor
// has all 27 ternary digits set to 2, yielding exactly 378 terms.
const ORDINAL_WALK_BASE2_EPSILON_INDEX = 3n ** 27n
const ORDINAL_WALK_BASE2_CNF_SATURATION = 378

function ordinal_walk_make_cnf_index(maxTerms, base) {
    const ranks = new Map()
    const products = new Map()
    const zero = () => new Array(maxTerms + 1).fill(0n)
    // Keep the coefficient budget bounded when supporting larger term limits.
    const maxEntries = Math.min(256, Math.max(16, Math.floor(32768 / (maxTerms + 1))))

    function product(hist) {
        const sums = zero()
        for (let w = 1; w <= maxTerms; w++) {
            const a = hist[w - 1]
            if (a === 0n) continue
            const contribution = BigInt(w) * a
            for (let n = w; n <= maxTerms; n += w) sums[n] += contribution
            // Avoid multiplying a potentially very large base unless it fits.
            if (base < maxTerms / w) {
                const bw = (base + 1) * w
                for (let n = bw; n <= maxTerms; n += bw) {
                    sums[n] -= BigInt(base + 1) * contribution
                }
            }
        }
        const out = zero()
        out[0] = 1n
        for (let n = 1; n <= maxTerms; n++) {
            let sum = 0n
            for (let k = 1; k <= n; k++) sum += sums[k] * out[n - k]
            out[n] = sum / BigInt(n)
        }
        return out
    }

    // Histograms count strictly smaller hereditary CNFs, including zero.
    // They are independent of a caller's prefix, and can be shared by all
    // interval counters used during rank/select descent.
    function rank(arr) {
        const key = arr.join(',')
        const cached = ranks.get(key)
        if (cached) return cached
        const hist = zero()
        let offset = 0
        let fixed = true
        for (let i = 0; i < arr.length;) {
            let end = i + 1
            while (end < arr.length && arr[end] > 1) end++
            const exponent = arr.slice(i + 1, end).map(v => v - 1)
            const expKey = exponent.join(',')
            const weight = end - i
            let count = 1
            let next = end
            while (next + weight <= arr.length) {
                let same = true
                for (let j = 0; j < weight; j++) {
                    if (arr[next + j] !== arr[i + j]) { same = false; break }
                }
                if (!same) break
                count++
                next += weight
            }
            const sub = rank(exponent)
            let lower = products.get(expKey)
            if (!lower) {
                lower = product(sub.hist)
                if (products.size < maxEntries) products.set(expKey, lower)
            }
            const maxDigit = sub.fixed ? Math.min(count - 1, base) : 0
            for (let digit = 0; digit <= maxDigit && offset + digit * weight <= maxTerms; digit++) {
                const shift = offset + digit * weight
                for (let n = 0; n + shift <= maxTerms; n++) hist[n + shift] += lower[n]
            }
            if (!sub.fixed || count > base) { fixed = false; break }
            offset += count * weight
            i = next
            if (offset > maxTerms) {
                // Equality cannot contribute within this term budget.
                fixed = false
                break
            }
        }
        const result = { hist, fixed }
        if (ranks.size < maxEntries) ranks.set(key, result)
        return result
    }

    // ε_0[base] is the tower of height base+1. That tower itself is
    // excluded (it maximizes to ε_0). When its height exceeds the size
    // budget, no forest we can represent can reach the bound.
    let ceiling = null
    function belowEpsilon() {
        if (!ceiling) {
            if (base + 2 <= maxTerms) {
                ceiling = rank(Array.from({ length: base + 2 }, (_, i) => i + 1)).hist
            } else {
                // Unrestricted-height forests: coefficient n only depends
                // on exponent sizes < n, so solve the Euler transform online.
                const hist = zero()
                const sums = zero()
                hist[0] = 1n
                for (let n = 1; n <= maxTerms; n++) {
                    const contribution = BigInt(n) * hist[n - 1]
                    for (let k = n; k <= maxTerms; k += n) sums[k] += contribution
                    if (base < maxTerms / n) {
                        const bn = (base + 1) * n
                        for (let k = bn; k <= maxTerms; k += bn) sums[k] -= BigInt(base + 1) * contribution
                    }
                    let sum = 0n
                    for (let k = 1; k <= n; k++) sum += sums[k] * hist[n - k]
                    hist[n] = sum / BigInt(n)
                }
                ceiling = hist
            }
        }
        return ceiling
    }

    const tower = base + 2 <= maxTerms
        ? Array.from({ length: base + 2 }, (_, i) => i + 1) : null
    function cumulative(arr, inclusive) {
        const epsilon = arr.length === 3 && arr[0] === 1 && arr[1] === 2 && arr[2] === 4
        const clamped = epsilon || (tower && ordinal_walk_arr_cmp(arr, tower) >= 0)
        const r = clamped ? null : rank(arr)
        const hist = clamped ? belowEpsilon() : r.hist
        let total = 0n
        for (const n of hist) total += n
        if (inclusive && ((epsilon && maxTerms >= 3) || (!clamped && r.fixed && arr.length <= maxTerms))) total++
        return total
    }
    return { cumulative }
}

function ordinal_walk_cnf_interval(lo, hi, inclusive, maxTerms, base, memo) {
    // Keep polynomial memory bounded. For base 2, budgets beyond 378 do
    // not add any fixed points below ε₀, so use that saturated budget.
    if (base === 2 && maxTerms > ORDINAL_WALK_CNF_MAX_TERMS) {
        maxTerms = Math.min(maxTerms, ORDINAL_WALK_BASE2_CNF_SATURATION)
    } else if (maxTerms > ORDINAL_WALK_CNF_MAX_TERMS) return null
    if (lo.length > 512) return null
    const epsilon = [1, 2, 4]
    if (ordinal_walk_arr_cmp(hi, epsilon) > 0) return null
    // A depth word may only rise by one. ε_0 is the one special endpoint.
    for (const arr of [lo, hi]) {
        if (ordinal_walk_arr_cmp(arr, epsilon) === 0) continue
        for (let i = 0; i < arr.length; i++) {
            if (arr[i] > (i === 0 ? 1 : arr[i - 1] + 1)) return null
        }
    }
    let indexes = ordinal_walk_cnf_indexes.get(memo)
    if (!indexes) {
        indexes = new Map()
        ordinal_walk_cnf_indexes.set(memo, indexes)
    }
    const key = maxTerms + '|' + base
    let index = indexes.get(key)
    if (!index) {
        index = ordinal_walk_make_cnf_index(maxTerms, base)
        if (indexes.size >= 8) indexes.delete(indexes.keys().next().value)
        indexes.set(key, index)
    }
    return index.cumulative(hi, inclusive) - index.cumulative(lo, true)
}

let ordinal_walk_now = function() {
    return typeof performance !== "undefined" ? performance.now() : Date.now()
}

function ordinal_walk_sum_prefix(arr, len = arr.length) {
    let sum = 0
    for (let i = 0; i < len; i++) {
        sum += arr[i]
        if (sum > 9007199254740991) {
            let big = BigInt(sum - arr[i])
            for (let j = i; j < len; j++) big += BigInt(arr[j])
            return big
        }
    }
    return BigInt(sum)
}

function ordinal_walk_is_strictly_increasing(arr, len = arr.length) {
    if (len === 0) return false
    if (arr[0] !== 1) return false
    for (let i = 1; i < len; i++) {
        if (arr[i] <= arr[i - 1]) return false
    }
    return true
}

//Internal chunkable FS-tree interval counter shared by both step counting and
//reverse "+N steps" descent. When `stopAt` (BigInt) is provided, aborts early
//as soon as the lower bound `runningMin >= stopAt` without corrupting `memo`.
let ordinal_walk_make_interval_counter = function(loArr, hiArr, inclHi, remMax, effBase, memo, stopAt = null, selectAt = null, remSum = null, strictIncreasing = false) {
    let remaining = selectAt
    let selection = null
    const initRemSum = remSum === null ? null : (typeof remSum === "bigint" ? remSum : BigInt(remSum))
    const EPSILON_ARR = [1, 2, 4]
    function memoSet(k, v) {
        if (k === null) return
        if (memo.size >= ORDINAL_WALK_MAX_MEMO) return
        memo.set(k, v)
    }
    function cachedTailUpper(candArr) {
        return ordinal_walk_tail_upper(candArr, effBase)
    }
    function cachedFsBatch(arr, maxLen) {
        return ordinal_walk_get_fs_batch(arr, effBase, maxLen)
    }

    function prepare(lo, hi, incl, rem, prefix = [], curRemSum = initRemSum) {
        const result = prepareCount(lo, hi, incl, rem, prefix, curRemSum)
        if (selectAt !== null && typeof result === "bigint" && remaining <= result) {
            selection = { lo, hi, incl, rem, remSum: curRemSum, prefix, remaining }
        }
        return result
    }

    function prepareCount(lo, hi, incl, rem, prefix, curRemSum) {
        while (true) {
            if (rem <= 0 || (curRemSum !== null && curRemSum <= 0n)) return 0n
            if (curRemSum !== null && curRemSum < BigInt(rem)) {
                rem = Number(curRemSum)
            }
            if (strictIncreasing) {
                // Clamp hi down at its first non-increasing term: no strictly
                // increasing sequence <= hi can extend past that violation.
                let hiBad = -1
                if (hi.length > 0 && hi[0] !== 1) return 0n
                for (let i = 1; i < hi.length; i++) {
                    if (hi[i] <= hi[i - 1]) { hiBad = i; break }
                }
                if (hiBad !== -1) {
                    hi = hi.slice(0, hiBad)
                    incl = true
                    continue
                }
                // Clamp lo up at its first non-increasing term: strictly
                // increasing sequences > lo must exceed [lo[0..k-1], lo[k-1]].
                let loBad = -1
                for (let i = 1; i < lo.length; i++) {
                    if (lo[i] <= lo[i - 1]) { loBad = i; break }
                }
                if (loBad !== -1 && (lo.length > loBad + 1 || lo[loBad] < lo[loBad - 1])) {
                    lo = lo.slice(0, loBad).concat([lo[loBad - 1]])
                }
            }
            if (ordinal_walk_arr_cmp(lo, hi) >= 0) return 0n

            const lcp = ordinal_walk_lcp_len(lo, hi)
            if (lcp >= rem) return 0n
            if (strictIncreasing && lcp >= 1 && hi.length > lcp && hi[lcp] <= hi[lcp - 1]) {
                return 0n
            }
            if (curRemSum !== null) {
                const lcpSum = lcp > 0 ? ordinal_walk_sum_prefix(hi, lcp) : 0n
                if (lcpSum >= curRemSum) return 0n
                const maxTail = curRemSum - lcpSum
                if (maxTail < BigInt(rem - lcp)) rem = lcp + Number(maxTail)
                if (hi.length > lcp) {
                    const hiAtLcp = BigInt(hi[lcp])
                    if (hiAtLcp > maxTail) {
                        hi = hi.slice(0, lcp).concat([Number(maxTail)])
                        incl = true
                        continue
                    }
                    if (hiAtLcp === maxTail && hi.length > lcp + 1) {
                        hi = hi.slice(0, lcp + 1)
                        incl = true
                        continue
                    }
                }
                // Below ε₀ (1,2,4), every depth word has arr[i] <= i + 1, so any
                // sequence of length <= rem has sum <= rem*(rem+1)/2.
                if (!strictIncreasing && rem <= 4096) {
                    const cmpEps = ordinal_walk_arr_cmp(hi, EPSILON_ARR)
                    if (cmpEps < 0 || (cmpEps === 0 && curRemSum >= 7n)) {
                        const maxPossibleCnfSum = BigInt((rem * (rem + 1)) >> 1)
                        if (maxPossibleCnfSum <= curRemSum) {
                            curRemSum = null
                        }
                    }
                }
            }

            //O(1) leaf count when lo and hi agree on the first rem - 1 terms:
            //every standard [prefix, k] < hi is fixed under effBase >= 2.
            if (lcp === rem - 1) {
                let loVal = lo.length > lcp ? lo[lcp] : 0
                if (strictIncreasing && lcp > 0 && hi[lcp - 1] > loVal) loVal = hi[lcp - 1]
                const hiVal = hi[lcp]
                let upper = (hi.length === rem && !incl) ? hiVal - 1 : hiVal
                if (curRemSum !== null) {
                    const preSum = ordinal_walk_sum_prefix(hi, lcp)
                    const remForLast = curRemSum - preSum
                    if (remForLast <= 0n) return 0n
                    if (remForLast < BigInt(upper)) upper = Number(remForLast)
                }
                return upper > loVal ? BigInt(upper - loVal) : 0n
            }

            //Additive prefix invariance: entries starting at 1 have no parent
            //in the prefix, so the prefix only reduces the remaining term budget.
            if (!strictIncreasing) {
                let stripP = -1
                for (let p = Math.min(lcp, hi.length - 1); p >= 1; p--) {
                    if (hi[p] === 1 && (lo.length === p || lo[p] === 1)) {
                        stripP = p
                        break
                    }
                }
                if (stripP !== -1) {
                    if (curRemSum !== null) {
                        curRemSum -= ordinal_walk_sum_prefix(hi, stripP)
                        if (curRemSum <= 0n) return 0n
                    }
                    if (selectAt !== null) prefix = prefix.concat(hi.slice(0, stripP))
                    lo = lo.slice(stripP)
                    hi = hi.slice(stripP)
                    rem -= stripP
                    continue
                }
            }

            // Batch nearby penultimate-column buckets without building a
            // stack frame and FS tree for each predecessor. The bounded run
            // keeps a single prepare() call short enough for UI time slicing.
            if (hi.length === rem - 1 && lcp === rem - 2) {
                let low = lo.length > lcp ? lo[lcp] : 0
                if (strictIncreasing && lcp > 0 && hi[lcp - 1] > low) low = hi[lcp - 1]
                const high = hi[lcp]
                if (high - low > 32) {
                    // Partition large terminal ranges into bounded sum blocks
                    // instead of constructing an FS frame for each predecessor.
                    // Explicit ordered children preserve selection and progress.
                    const mid = hi.slice()
                    mid[lcp] = low + 32
                    return {
                        key: null, acc: 0n, idx: 0, prefix,
                        children: [[lo, mid, true, rem, curRemSum], [mid, hi, incl, rem, curRemSum]],
                    }
                }
                if (high - low > 1 && high - low <= 32) {
                    const candidate = hi.slice()
                    const basePreSum = curRemSum !== null ? ordinal_walk_sum_prefix(hi, lcp) : 0n
                    let total = 0n, supported = true
                    for (let value = low + 1; value <= high; value++) {
                        if (curRemSum !== null && basePreSum + BigInt(value - 1) >= curRemSum) break
                        let upper = 0
                        if (value > 1) {
                            candidate[lcp] = value
                            upper = cachedTailUpper(candidate)
                            if (upper === null) { supported = false; break }
                        }
                        if (curRemSum !== null) {
                            const remForTail = curRemSum - basePreSum - BigInt(value - 1)
                            if (remForTail < BigInt(upper)) upper = Number(remForTail)
                        }
                        let subtract = value === low + 1 && lo.length >= rem ? lo[rem - 1] : 0
                        if (strictIncreasing && value - 1 > subtract) subtract = value - 1
                        const countSelf = (value < high || incl) && (curRemSum === null || basePreSum + BigInt(value) <= curRemSum)
                        total += BigInt(Math.max(0, upper - subtract)) + (countSelf ? 1n : 0n)
                    }
                    if (supported) return total
                }
            }

            //O(1)-FS leaf shortcut at length rem - 1 when lo starts with [pre, v - 1].
            if (hi.length === rem - 1 && hi[hi.length - 1] >= 2 && lcp === rem - 2) {
                const v = hi[rem - 2]
                const loTail = lo.length >= rem - 1 ? lo[rem - 2] : 0
                if (loTail === v - 1) {
                    const upper = cachedTailUpper(hi)
                    if (upper !== null) {
                        let loVal = lo.length >= rem ? lo[rem - 1] : 0
                        if (strictIncreasing && v - 1 > loVal) loVal = v - 1
                        let effUpper = upper
                        let hiOk = incl
                        if (curRemSum !== null) {
                            const preSum = ordinal_walk_sum_prefix(hi, rem - 2)
                            const remForLast = curRemSum - preSum - BigInt(v - 1)
                            if (remForLast <= 0n) effUpper = 0
                            else if (remForLast < BigInt(effUpper)) effUpper = Number(remForLast)
                            if (preSum + BigInt(v) > curRemSum) hiOk = false
                        }
                        const sub = effUpper > loVal ? BigInt(effUpper - loVal) : 0n
                        return sub + (hiOk ? 1n : 0n)
                    }
                }
            }

            if (!strictIncreasing && curRemSum === null && rem - lcp >= 5) {
                const bulk = ordinal_walk_cnf_interval(lo, hi, incl, rem, effBase, memo)
                if (bulk !== null) return bulk
            }

            const canMemo = hi.length < rem - 1 && (curRemSum === null || hi.length <= 5)
            const key = canMemo
                ? (lo.join(",") + "|" + hi.join(",") + "|" + (incl ? "1" : "0") + "|" + rem + (curRemSum !== null ? "|" + curRemSum : "") + (strictIncreasing ? "|S" : ""))
                : null
            if (key !== null) {
                const cached = memo.get(key)
                // A cached interval containing the requested rank cannot be
                // skipped: descend through it, reusing its children's totals.
                if (cached !== undefined && (selectAt === null || cached < remaining)) return cached
            }

            const pre = hi.slice(0, -1)
            if (pre.length > 0 && ordinal_walk_arr_cmp(lo, pre) < 0) {
                return {
                    key, acc: 0n, idx: 0, prefix,
                    children: [
                        [lo, pre, true, rem, curRemSum],
                        [pre, hi, incl, rem, curRemSum],
                    ],
                }
            }

            const hiAllowed = incl && hi.length <= rem &&
                (curRemSum === null || ordinal_walk_sum_prefix(hi, hi.length) <= curRemSum) &&
                (!strictIncreasing || ordinal_walk_is_strictly_increasing(hi, hi.length))
            const vLast = hi[hi.length - 1]
            if (vLast <= 1) {
                const val = hiAllowed ? 1n : 0n
                memoSet(key, val)
                return val
            }

            const stepDown = pre.concat([vLast - 1])
            if (ordinal_walk_arr_cmp(lo, stepDown) < 0) {
                return {
                    key, acc: 0n, idx: 0, prefix,
                    children: [
                        [lo, stepDown, true, rem, curRemSum],
                        [stepDown, hi, incl, rem, curRemSum],
                    ],
                }
            }

            let fsMaxLen = rem
            if (curRemSum !== null) {
                const stepDownSum = ordinal_walk_sum_prefix(pre, pre.length) + BigInt(vLast - 1)
                const remAfterStepDown = curRemSum - stepDownSum
                if (remAfterStepDown <= 0n) {
                    const val = hiAllowed ? 1n : 0n
                    memoSet(key, val)
                    return val
                }
                if (BigInt(hi.length) + remAfterStepDown < BigInt(fsMaxLen)) {
                    fsMaxLen = hi.length + Number(remAfterStepDown)
                }
            }

            let batch = curRemSum !== null && effBase > 1
                ? ordinal_walk_get_fs_batch(hi, 1, fsMaxLen)
                : cachedFsBatch(hi, fsMaxLen)
            function fsExceedsSum(childArr) {
                return curRemSum !== null &&
                    childArr.length > hi.length &&
                    childArr[hi.length - 1] === vLast - 1 &&
                    ordinal_walk_sum_prefix(childArr, hi.length + 1) > curRemSum
            }
            if (curRemSum !== null && effBase > 1 && batch.length === 1 && !fsExceedsSum(batch[0])) {
                if (effBase > 2) {
                    batch = ordinal_walk_get_fs_batch(hi, 2, fsMaxLen)
                    if (batch.length === 2 && !fsExceedsSum(batch[1])) {
                        batch = cachedFsBatch(hi, fsMaxLen)
                    }
                } else {
                    batch = cachedFsBatch(hi, fsMaxLen)
                }
            }
            const children = []
            let prevChild = pre
            for (let i = 0; i < batch.length; i++) {
                const childArr = batch[i]
                const k = i + 1
                if (ordinal_walk_arr_cmp(lo, childArr) < 0) {
                    const subLo = ordinal_walk_arr_cmp(lo, prevChild) > 0 ? lo : prevChild
                    children.push([subLo, childArr, k < effBase, rem, curRemSum])
                }
                if (fsExceedsSum(childArr)) break
                prevChild = childArr
            }
            const baseAcc = hiAllowed ? 1n : 0n
            if (children.length === 0) {
                memoSet(key, baseAcc)
                return baseAcc
            }
            return {
                key, acc: selectAt === null ? baseAcc : 0n, idx: 0, children, prefix,
                self: selectAt !== null && baseAcc > 0n ? prefix.concat(hi) : null,
            }
        }
    }

    const stack = []
    let finalVal = null
    let exceeded = false
    let runningMin = 0n
    const init = prepare(loArr, hiArr, inclHi, remMax, [], initRemSum)
    if (typeof init === "bigint") {
        finalVal = init
        if (selectAt !== null && !selection) remaining -= init
        if (stopAt !== null && init >= stopAt) exceeded = true
    } else {
        runningMin = init.acc
        if (stopAt !== null && runningMin >= stopAt) {
            exceeded = true
            finalVal = runningMin
        } else {
            stack.push(init)
        }
    }

    return {
        step(budget = Infinity, deadline = Infinity) {
            let used = 0
            while (!selection && stack.length > 0 && used < budget) {
                if ((used & 63) === 0 && ordinal_walk_now() >= deadline) break
                used++
                const top = stack[stack.length - 1]
                if (top.idx >= top.children.length) {
                    // The interval's upper endpoint follows all FS children
                    // in ordinal order; do not count it ahead of those children.
                    if (top.self) {
                        if (remaining === 1n) {
                            selection = { sequence: top.self }
                            break
                        }
                        remaining--
                        runningMin++
                        top.acc++
                        top.self = null
                    }
                    memoSet(top.key, top.acc)
                    stack.pop()
                    if (stack.length > 0) {
                        stack[stack.length - 1].acc += top.acc
                    } else {
                        finalVal = top.acc
                        if (stopAt !== null && finalVal >= stopAt) exceeded = true
                    }
                    continue
                }
                const ch = top.children[top.idx++]
                const res = prepare(ch[0], ch[1], ch[2], ch[3], top.prefix, ch[4])
                if (selection) break
                if (typeof res === "bigint") {
                    if (selectAt !== null) remaining -= res
                    top.acc += res
                    runningMin += res
                    if (stopAt !== null && runningMin >= stopAt) {
                        exceeded = true
                        stack.length = 0
                        return { done: true, exceeded: true, val: runningMin, used, countedSteps: runningMin }
                    }
                } else {
                    runningMin += res.acc
                    if (stopAt !== null && runningMin >= stopAt) {
                        exceeded = true
                        stack.length = 0
                        return { done: true, exceeded: true, val: runningMin, used, countedSteps: runningMin }
                    }
                    stack.push(res)
                }
            }
            const countedSteps = selectAt !== null ? selectAt - remaining : (finalVal ?? runningMin)
            if (selection) return { done: true, selection, used, countedSteps }
            if (stack.length === 0) {
                return { done: true, exceeded, val: finalVal, used, countedSteps }
            }
            return { done: false, exceeded: false, val: null, used, countedSteps }
        },
    }
}

// In an untruncated hereditary base B=base+1 walk below ε_0, replacing
// ω with B maps each fixed point to its natural-number index. We can use this
// index directly ONLY after proving that every point in the requested interval
// fits the term budget. This avoids work on many bounded intervals without
// ignoring the user's length limit or altering their settings.
// A bounded 2048-bit index can cover 10^308 without unbounded exponentiation.
// The output still has a hard term limit; larger requests use the exact fallback.
const ORDINAL_WALK_HEREDITARY_LIMIT = 1n << 2048n
const ORDINAL_WALK_DIRECT_OUTPUT_LIMIT = 65536

function ordinal_walk_make_hereditary_index(base) {
    if (!Number.isSafeInteger(base) || base < 2) return null
    const B = BigInt(base) + 1n
    const limit = ORDINAL_WALK_HEREDITARY_LIMIT
    const sizes = new Map([[0n, 0n]])
    function powCapped(exponent, cap) {
        let value = 1n, power = B
        while (exponent > 0n) {
            if (exponent & 1n) {
                value *= power
                if (value >= cap) return cap
            }
            exponent >>= 1n
            if (exponent > 0n) {
                power *= power
                if (power > cap) power = cap
            }
        }
        return value
    }
    function rank(arr) {
        if (arr.length > ORDINAL_WALK_DIRECT_OUTPUT_LIMIT) return null
        function forest(from, to, depth) {
            // Arbitrarily deep user words can overflow the JS call stack.
            if (depth > 128) return null
            let value = 0n, previous = null, coefficient = 0
            for (let i = from; i < to;) {
                if (arr[i] !== depth) return null
                let end = i + 1
                while (end < to && arr[end] > depth) end++
                const exponent = forest(i + 1, end, depth + 1)
                if (exponent === null || (previous !== null && exponent > previous)) return null
                coefficient = exponent === previous ? coefficient + 1 : 1
                if (coefficient > base) return null
                previous = exponent
                value += powCapped(exponent, limit)
                if (value >= limit) return null
                i = end
            }
            return value
        }
        return forest(0, arr.length, 1)
    }
    function size(n) {
        const cached = sizes.get(n)
        if (cached !== undefined) return cached
        let total = 0n, index = 0n
        for (let rest = n; rest > 0n; rest /= B, index++) {
            total += (rest % B) * (1n + size(index))
        }
        sizes.set(n, total)
        return total
    }
    function maxPrefixSize(n) {
        const digits = [], lower = [0n]
        for (let rest = n; rest > 0n; rest /= B) digits.push(rest % B)
        for (let i = 0; i < digits.length; i++) {
            lower.push(lower[i] + BigInt(base) * (1n + size(BigInt(i))))
        }
        let maximum = 0n, prefix = 0n
        // A smaller leading digit permits every lower digit to be maximal.
        // Consider every first differing digit, then equality with n itself.
        for (let i = digits.length - 1; i >= 0; i--) {
            const weight = 1n + size(BigInt(i))
            if (digits[i] > 0n) {
                const candidate = prefix + (digits[i] - 1n) * weight + lower[i]
                if (candidate > maximum) maximum = candidate
            }
            prefix += digits[i] * weight
        }
        return prefix > maximum ? prefix : maximum
    }
    // Maximize the weighted hereditary digit sum on an inclusive interval.
    // Tight lower/upper digit flags are sufficient: for each flag transition,
    // a maximal digit is optimal since all digit weights are positive.
    function maxIntervalSize(lo, hi) {
        const low = [], high = []
        for (let n = lo; n > 0n; n /= B) low.push(n % B)
        for (let n = hi; n > 0n; n /= B) high.push(n % B)
        let states = new Map([[3, 0n]])
        for (let i = high.length - 1; i >= 0; i--) {
            const l = low[i] || 0n, h = high[i]
            const weight = 1n + size(BigInt(i)), next = new Map()
            for (const [flags, prefix] of states) {
                const min = flags & 1 ? l : 0n
                const max = flags & 2 ? h : B - 1n
                if (min > max) continue
                // Endpoints and their neighbors cover every possible pair of
                // tightness flags without iterating over a potentially huge base.
                for (const d of [min, max, min + 1n, max - 1n]) {
                    if (d < min || d > max) continue
                    const newFlags = ((flags & 1) && d === l ? 1 : 0) |
                        ((flags & 2) && d === h ? 2 : 0)
                    const value = prefix + d * weight
                    if (!next.has(newFlags) || value > next.get(newFlags)) next.set(newFlags, value)
                }
            }
            states = next
        }
        let maximum = 0n
        for (const value of states.values()) if (value > maximum) maximum = value
        return maximum
    }
    function beforeEpsilon(n) {
        let tower = 1n
        const cap = n + 1n
        for (let height = 0; height <= base; height++) {
            tower = powCapped(tower, cap)
            if (tower >= cap) return true
        }
        return false
    }
    function fits(n, terms, from = 0n) {
        if (n >= limit || from > n || !beforeEpsilon(n)) return false
        const budget = BigInt(terms)
        return maxPrefixSize(n) <= budget || maxIntervalSize(from, n) <= budget
    }
    // Count hereditary indices <= n whose weighted digit sum fits the budget.
    // A digit at position i costs 1 + size(i) terms per coefficient. The
    // loose-prefix convolution uses a sliding window, independent of base.
    function boundedCumulative(n, terms) {
        const digits = []
        for (let rest = n; rest > 0n; rest /= B) digits.push(Number(rest % B))
        if (!Number.isSafeInteger(terms) || terms < 0 || terms > 10000 ||
            digits.length * (terms + 1) > 250000) return null
        let loose = new Array(terms + 1).fill(0n), tight = 0
        for (let i = digits.length - 1; i >= 0; i--) {
            const weight = Number(1n + size(BigInt(i)))
            const span = base >= Math.floor(terms / weight) ? terms + 1 : (base + 1) * weight
            const next = new Array(terms + 1).fill(0n)
            for (let k = 0; k <= terms; k++) {
                next[k] = loose[k] + (k >= weight ? next[k - weight] : 0n) -
                    (k >= span ? loose[k - span] : 0n)
            }
            if (tight !== null) {
                const maxDigit = Math.min(digits[i] - 1, Math.floor((terms - tight) / weight))
                for (let d = 0; d <= maxDigit; d++) next[tight + d * weight] += 1n
                const remaining = terms - tight
                tight = digits[i] > Math.floor(remaining / weight) ? null : tight + digits[i] * weight
            }
            loose = next
        }
        let count = tight === null ? 0n : 1n
        for (const value of loose) count += value
        return count
    }
    function sequence(n) {
        if (size(n) > BigInt(ORDINAL_WALK_DIRECT_OUTPUT_LIMIT)) return null
        function forest(value, depth) {
            const digits = []
            for (let rest = value; rest > 0n; rest /= B) digits.push(Number(rest % B))
            const out = []
            for (let i = digits.length - 1; i >= 0; i--) {
                if (!digits[i]) continue
                const block = [depth]
                for (const term of forest(BigInt(i), depth + 1)) block.push(term)
                // Avoid argument-count limits when building large outputs.
                for (let k = 0; k < digits[i]; k++) {
                    for (const term of block) out.push(term)
                }
            }
            return out
        }
        return forest(n, 1)
    }
    return { rank, size, maxPrefixSize, maxIntervalSize, beforeEpsilon, fits, boundedCumulative, sequence }
}

// In the additive block [1,k,1,...], with k greater than the remaining
// term budget, the suffix's parent links cannot reach the k column. Its
// below-epsilon hereditary forest is therefore independent of [1,k] for both
// Y and ω-Y. Keep this restricted to fixed canonical suffixes, bounded output,
// and intervals that stay in that block; all other inputs use the normal walk.
let ordinal_walk_high_prefix_enabled = true
const ORDINAL_WALK_HIGH_PREFIX_SCAN_LIMIT = 4096
function ordinal_walk_high_prefix_plan(start, maxTerms, base, cap, maxSum = null) {
    if (!ordinal_walk_high_prefix_enabled || !Array.isArray(start) || start.length < 2 ||
        start[0] !== 1 || !Number.isSafeInteger(start[1]) || start[1] < 4 ||
        !Number.isSafeInteger(base) || base < 2 || !Number.isSafeInteger(maxTerms) ||
        maxTerms <= 2 || maxTerms < start.length || maxTerms - 2 >= start[1] || maxTerms > ORDINAL_WALK_DIRECT_OUTPUT_LIMIT ||
        (maxSum !== null && (!Number.isSafeInteger(maxSum) || maxSum < 2 || ordinal_sequence_sum(start) > BigInt(maxSum))) ||
        !Array.isArray(cap) || cap.length !== 2 || cap[0] !== 1 || cap[1] <= start[1]) return null
    const tail = start.slice(2), index = ordinal_walk_make_hereditary_index(base)
    if (!index || (tail.length && tail[0] !== 1)) return null
    const from = index.rank(tail)
    if (from === null || !index.beforeEpsilon(from)) return null
    const reconstructed = index.sequence(from)
    if (!reconstructed || reconstructed.length !== tail.length || reconstructed.some((v, i) => v !== tail[i])) return null
    return { index, from, prefix: start.slice(0, 2), terms: maxTerms - 2,
        maxSum: maxSum === null ? null : BigInt(maxSum) }
}
function ordinal_walk_high_prefix_value(plan, rank) {
    if (!plan.index.beforeEpsilon(rank) || plan.index.size(rank) > BigInt(plan.terms)) return null
    const tail = plan.index.sequence(rank)
    if (!tail) return null
    const value = plan.prefix.concat(tail)
    if (plan.maxSum !== null && ordinal_sequence_sum(value) > plan.maxSum) return null
    return value
}
// Resolve an exact bounded interval, or decline when its proof/work limit is
// unavailable. Sparse scans filter both maximum terms and maximum sum.
function ordinal_walk_high_prefix_interval(start, targetOrSteps, maxTerms, base, cap, maxSum, mode) {
    const plan = ordinal_walk_high_prefix_plan(start, maxTerms, base, cap, maxSum)
    if (!plan) return null
    let to, requested = null
    if (mode === "count") {
        const target = targetOrSteps
        if (!Array.isArray(target) || target[0] !== 1 || target[1] !== plan.prefix[1] ||
            target.length > maxTerms || (target.length > 2 && target[2] !== 1)) return null
        to = plan.index.rank(target.slice(2))
        if (to === null || to < plan.from) return null
        const end = ordinal_walk_high_prefix_value(plan, to)
        if (!end || end.length !== target.length || end.some((v, i) => v !== target[i])) return null
    } else {
        requested = targetOrSteps
        if (typeof requested !== "bigint" || requested < 0n) return null
        to = plan.from + requested
    }
    if (plan.maxSum === null && plan.index.fits(to, plan.terms, plan.from)) {
        const end = ordinal_walk_high_prefix_value(plan, to)
        return end ? { ...plan, to, end, steps: to - plan.from, contiguous: true } : null
    }
    let rank = plan.from, steps = 0n, end = start
    const deadline = ordinal_walk_now() + 15
    for (let probes = 0; probes < ORDINAL_WALK_HIGH_PREFIX_SCAN_LIMIT; probes++) {
        if (mode === "count" ? rank === to : steps === requested)
            return { ...plan, to: rank, end, steps, contiguous: false }
        if (ordinal_walk_now() >= deadline) return null
        rank++
        if (!plan.index.beforeEpsilon(rank)) return null
        const value = ordinal_walk_high_prefix_value(plan, rank)
        if (value) { end = value; steps++ }
    }
    if (mode === "count" ? rank === to : steps === requested)
        return { ...plan, to: rank, end, steps, contiguous: false }
    return null
}
function ordinal_walk_direct_advance(start, steps, maxTerms, base) {
    const index = ordinal_walk_make_hereditary_index(base)
    if (!index || start.length > maxTerms) return null
    const from = index.rank(start)
    if (from === null) return null
    const to = from + steps
    // At base 2 the first excluded tower fits in the index limit. Both
    // the tower and ε₀ maximize to 1,3. Only take this boundary if every
    // intervening hereditary forest fits the actual requested budget.
    if (base === 2 && to === ORDINAL_WALK_BASE2_EPSILON_INDEX && maxTerms >= 2 &&
        index.fits(to - 1n, maxTerms, from)) return [1, 3]
    if (!index.fits(to, maxTerms, from)) return null
    return index.sequence(to)
}

function ordinal_walk_direct_count(start, target, maxTerms, base) {
    const index = ordinal_walk_make_hereditary_index(base)
    if (!index || start.length > maxTerms || target.length > maxTerms) return null
    const from = index.rank(start)
    if (from === null) return null
    if (base === 2 && target.length === 2 && target[0] === 1 && target[1] === 3 &&
        index.fits(ORDINAL_WALK_BASE2_EPSILON_INDEX - 1n, maxTerms, from)) {
        return ORDINAL_WALK_BASE2_EPSILON_INDEX - from
    }
    const to = index.rank(target)
    if (to === null || to < from || !index.fits(to, maxTerms, from)) return null
    return to - from
}

// If some hereditary points exceed the term budget, count only the points
// that fit instead of assuming an untruncated interval. Restrict this to the
// proven below-ε₀ fixed-point domain and a bounded synchronous DP workload.
function ordinal_walk_bounded_direct_count(start, target, maxTerms, base) {
    const index = ordinal_walk_make_hereditary_index(base)
    if (!index || start.length > maxTerms || target.length > maxTerms) return null
    const from = index.rank(start), to = index.rank(target)
    if (from === null || to === null || to < from || !index.beforeEpsilon(to)) return null
    const upper = index.boundedCumulative(to, maxTerms)
    if (upper === null) return null
    const lower = index.boundedCumulative(from, maxTerms)
    return lower === null ? null : upper - lower
}

// The existing interval traversal strips a common additive prefix when the
// next root is 1. Apply the hereditary index to the same interval after the
// endpoint has been maximized, so ancestor base cutoffs cannot be skipped.
function ordinal_walk_direct_additive_count(start, target, maxTerms, base) {
    if (start.length > maxTerms || target.length > maxTerms) return null
    const shared = ordinal_walk_lcp_len(start, target)
    // Keep prefix validation bounded; decline longer prefixes rather than
    // blocking the UI or guessing whether they are fixed.
    const end = Math.min(shared, target.length - 1, 64)
    for (let p = 2; p <= end; p++) {
        if (target[p] !== 1 || (start.length !== p && start[p] !== 1)) continue
        const prefix = target.slice(0, p).join(',')
        if (maximizeordinal(prefix, base, maxTerms) !== prefix) continue
        const remaining = maxTerms - p
        const count = ordinal_walk_direct_count(start.slice(p), target.slice(p), remaining, base) ??
            (remaining > ORDINAL_WALK_CNF_MAX_TERMS
                ? ordinal_walk_bounded_direct_count(start.slice(p), target.slice(p), remaining, base) : null)
        if (count !== null) return count
    }
    return null
}

function ordinal_walk_finished_worker(result) {
    const tick = { done: true, result, work: 0, countedSteps: result.steps }
    return { step() { return tick } }
}

function ordinal_walk_finished_counter(result, memo, targetArr) {
    ordinal_walk_remember_interval(memo, result.start, targetArr, result.maxTerms, result.base, result.steps, result.maxSum ?? null)
    return ordinal_walk_finished_worker(result)
}

//Create an incremental, exact BigInt step counter for the +1 walk from `start`
//to `target` under `maxTerms`, `base`, and optional `maxSum`. Because
//`maximizeordinal` is order-preserving, every +1 step moves to the exact next
//valid fixed point in ordinal order, so the step count equals the number of
//valid fixed points X in (start, maximizeordinal(target, base, maxTerms, cap, fs, maxSum)]
//with length <= maxTerms (and sum <= maxSum when Sum mode is active).
function ordinal_walk_create_counter(start, target, maxTerms = ordinal_walk_limit(), base = ordinal_walk_base_limit(), sharedMemo = null, maxSum = null) {
    let effMaxSum = null
    let cap = ORDINAL_WALK_CAP
    if (maxSum !== null && maxSum !== undefined) {
        const n = Math.floor(Number(maxSum))
        if (!isFinite(n) || n < 2) {
            return {
                step() {
                    return { done: true, result: { status: "invalid_max_sum" }, work: 0, countedSteps: 0n }
                },
            }
        }
        effMaxSum = Math.min(Number.MAX_SAFE_INTEGER, n)
        cap = [1, effMaxSum - 1]
    }
    const parseOpts = effMaxSum !== null ? { cap, maxSum: effMaxSum } : null
    const parsedStart = ordinal_walk_parse_sequence(start, base, parseOpts)
    if (!parsedStart.ok) {
        return {
            step() {
                return { done: true, result: { status: "invalid_start", reason: parsedStart.reason, maxSum: effMaxSum }, work: 0, countedSteps: 0n }
            },
        }
    }
    const parsedTarget = ordinal_walk_parse_sequence(target, base, parseOpts)
    if (!parsedTarget.ok) {
        return {
            step() {
                return { done: true, result: { status: "invalid_target", reason: parsedTarget.reason, maxSum: effMaxSum }, work: 0, countedSteps: 0n }
            },
        }
    }

    const effMax = Math.floor(Number(maxTerms))
    if (!isFinite(effMax) || effMax < 2) {
        return {
            step() {
                return { done: true, result: { status: "invalid_max_terms" }, work: 0, countedSteps: 0n }
            },
        }
    }
    const effBase = Math.floor(Number(base))
    if (!isFinite(effBase) || effBase < 2) {
        return {
            step() {
                return { done: true, result: { status: "invalid_base" }, work: 0, countedSteps: 0n }
            },
        }
    }

    const startStr = parsedStart.seq
    const targetStr = parsedTarget.seq
    const cmpST = ordinal_walk_arr_cmp(parsedStart.arr, parsedTarget.arr)
    if (cmpST === 0) {
        return {
            step() {
                return {
                    done: true,
                    result: {
                        status: "same",
                        steps: 0n,
                        start: startStr,
                        target: targetStr,
                        effectiveTarget: targetStr,
                        skippedTarget: false,
                        maxTerms: effMax,
                        base: effBase,
                        maxSum: effMaxSum,
                    },
                    work: 0,
                    countedSteps: 0n,
                }
            },
        }
    }
    if (cmpST > 0) {
        return {
            step() {
                return {
                    done: true,
                    result: {
                        status: "start_greater",
                        steps: null,
                        start: startStr,
                        target: targetStr,
                        maxTerms: effMax,
                        base: effBase,
                        maxSum: effMaxSum,
                    },
                    work: 0,
                    countedSteps: 0n,
                }
            },
        }
    }

    const startArr = parsedStart.arr
    const memo = sharedMemo || new Map()
    const highInterval = ordinal_walk_high_prefix_interval(startArr, parsedTarget.arr, effMax, effBase, cap, effMaxSum, "count")
    if (highInterval) return ordinal_walk_finished_counter({
        status: "ok", steps: highInterval.steps, start: startStr, target: targetStr,
        effectiveTarget: targetStr, skippedTarget: false, maxTerms: effMax, base: effBase, maxSum: effMaxSum,
    }, memo, parsedTarget.arr)
    const reused = ordinal_walk_reuse_interval(memo, startArr, parsedTarget.arr, effMax, effBase, effMaxSum)
    if (reused !== null) return ordinal_walk_finished_counter({
        status: "ok", steps: reused, start: startStr, target: targetStr,
        effectiveTarget: targetStr, skippedTarget: false, maxTerms: effMax, base: effBase, maxSum: effMaxSum,
    }, memo, parsedTarget.arr)
    if (effMaxSum === null) {
        // A successful direct proof establishes that the original target is
        // already fixed, so avoid costly maximization of very long outputs.
        const direct = ordinal_walk_direct_count(startArr, parsedTarget.arr, effMax, effBase) ??
            (effMax > ORDINAL_WALK_CNF_MAX_TERMS
                ? ordinal_walk_bounded_direct_count(startArr, parsedTarget.arr, effMax, effBase) : null)
        if (direct !== null) return ordinal_walk_finished_counter({
            status: "ok", steps: direct, start: startStr, target: targetStr,
            effectiveTarget: targetStr, skippedTarget: false, maxTerms: effMax, base: effBase, maxSum: null,
        }, memo, parsedTarget.arr)
    }
    const effTargetStr = maximizeordinal(targetStr, effBase, effMax, cap, ordinal_walk_fs, effMaxSum)
    const skippedTarget = effTargetStr !== targetStr
    const targetArr = effTargetStr.split(",").map(Number)
    const reusedTarget = ordinal_walk_reuse_interval(memo, startArr, targetArr, effMax, effBase, effMaxSum)
    if (reusedTarget !== null) return ordinal_walk_finished_counter({
        status: "ok", steps: reusedTarget, start: startStr, target: targetStr,
        effectiveTarget: effTargetStr, skippedTarget, maxTerms: effMax, base: effBase, maxSum: effMaxSum,
    }, memo, targetArr)
    if (effMaxSum === null && skippedTarget) {
        const direct = ordinal_walk_direct_count(startArr, targetArr, effMax, effBase) ??
            (effMax > ORDINAL_WALK_CNF_MAX_TERMS
                ? ordinal_walk_bounded_direct_count(startArr, targetArr, effMax, effBase) : null)
        if (direct !== null) return ordinal_walk_finished_counter({
            status: "ok", steps: direct, start: startStr, target: targetStr,
            effectiveTarget: effTargetStr, skippedTarget, maxTerms: effMax, base: effBase, maxSum: null,
        }, memo, targetArr)
    }
    const additive = effMaxSum === null ? ordinal_walk_direct_additive_count(startArr, targetArr, effMax, effBase) : null
    if (additive !== null) return ordinal_walk_finished_counter({
        status: "ok", steps: additive, start: startStr, target: targetStr,
        effectiveTarget: effTargetStr, skippedTarget, maxTerms: effMax, base: effBase, maxSum: null,
    }, memo, targetArr)
    let cached = ordinal_walk_completed_prefix(memo, startStr, targetArr, effMax, effBase, effMaxSum)
    const epsilon = [1, 2, 4]
    // At base 2 ε₀ and everything through 1,3 maximize to 1,3. For large
    // budgets, count the fixed CNF forests below ε₀ plus that actual landing
    // point, then reuse it for later targets. Do not cache ε₀ as reachable.
    if (effMaxSum === null && effBase === 2 && effMax > ORDINAL_WALK_CNF_MAX_TERMS &&
        ordinal_walk_arr_cmp(startArr, epsilon) < 0 && ordinal_walk_arr_cmp(targetArr, ORDINAL_WALK_1D_CAP) >= 0 &&
        (!cached || ordinal_walk_arr_cmp(cached.end, ORDINAL_WALK_1D_CAP) < 0)) {
        const prefix = ordinal_walk_direct_count(startArr, ORDINAL_WALK_1D_CAP, effMax, effBase) ??
            ordinal_walk_cnf_interval(startArr, epsilon, true, effMax, effBase, memo)
        if (prefix !== null) cached = { end: ORDINAL_WALK_1D_CAP, steps: prefix }
    }
    const known = effMaxSum === null && startStr === "1,1" && effBase === 3 &&
        ordinal_walk_arr_cmp(targetArr, ORDINAL_WALK_1D_CAP) >= 0
        ? ordinal_walk_known_milestones.get(effMax) : undefined
    if (known !== undefined && (!cached || ordinal_walk_arr_cmp(cached.end, ORDINAL_WALK_1D_CAP) < 0)) {
        cached = { end: ORDINAL_WALK_1D_CAP, steps: known }
    }
    if (cached && ordinal_walk_arr_cmp(cached.end, targetArr) === 0) {
        return ordinal_walk_finished_counter({
            status: "ok", steps: cached.steps, start: startStr, target: targetStr,
            effectiveTarget: effTargetStr, skippedTarget, maxTerms: effMax, base: effBase, maxSum: effMaxSum,
        }, memo, targetArr)
    }
    const offset = cached ? cached.steps : 0n
    const countStart = cached ? cached.end : startArr
    // A completed interval ends at a maximized (therefore reachable) target.
    // Counts are additive across that boundary, even for an unmaximized start.
    // Keep the optional full-walk kernel on its original verified domain only.
    const fallback = () => ordinal_walk_make_interval_counter(countStart, targetArr, true, effMax, effBase, memo, null, null, effMaxSum)
    const tryCompiled = () => effMaxSum === null && !cached && typeof ordinal_walk_compiled_counter === "function"
        ? ordinal_walk_compiled_counter(startArr, targetArr, effMax, effBase, fallback) : null
    const compiled = tryCompiled()
    let sub = compiled || fallback()
    let attempted = !!compiled || !!cached || effMaxSum !== null, proven = offset, work = 0

    return {
        get workBudgetScale() { return sub.compiled ? 8 : 1 },
        get engine() {
            if (sub.compiled) return "compiled"
            return typeof ordinal_walk_higher_fs_batch === "function" && Number.isSafeInteger(effBase) && effMax <= 128 &&
                ordinal_walk_arr_cmp(targetArr, ORDINAL_WALK_1D_CAP) > 0
                ? "batched JavaScript" : "JavaScript"
        },
        step(budget = Infinity, deadline = Infinity) {
            // Loading is optional and non-blocking. A job started before the
            // module arrived can upgrade on its next slice; keep the proven
            // progress lower bound while the faster engine catches up.
            if (!attempted) {
                const ready = tryCompiled()
                if (ready) { sub = ready; attempted = true }
            }
            const tick = sub.step(budget, deadline)
            work += tick.used
            if (offset + tick.countedSteps > proven) proven = offset + tick.countedSteps
            if (tick.done) {
                const steps = offset + tick.val
                ordinal_walk_remember_interval(memo, startStr, targetArr, effMax, effBase, steps, effMaxSum)
                return {
                    done: true,
                    result: {
                        status: "ok",
                        steps,
                        start: startStr,
                        target: targetStr,
                        effectiveTarget: effTargetStr,
                        skippedTarget,
                        maxTerms: effMax,
                        base: effBase,
                        maxSum: effMaxSum,
                    },
                    work,
                    countedSteps: steps,
                }
            }
            return { done: false, result: null, work, countedSteps: proven }
        },
    }
}

//Synchronous helper returning the exact step count result object.
function ordinal_walk_count_steps(start, target, maxTerms = ordinal_walk_limit(), base = ordinal_walk_base_limit(), maxWork = 0, maxSum = null) {
    const memo = maxSum instanceof Map ? maxSum : null
    const effMaxSum = maxSum instanceof Map ? null : maxSum
    const counter = ordinal_walk_create_counter(start, target, maxTerms, base, memo, effMaxSum)
    const tick = counter.step(maxWork > 0 ? maxWork : Infinity)
    if (!tick.done) {
        return { status: "limit_exceeded", work: tick.work, countedSteps: tick.countedSteps }
    }
    return tick.result
}

// Select a large step index in one ordered traversal. Completed left-hand
// intervals are skipped once; unlike repeated stopAt probes, their partial
// counts are never thrown away and recomputed at every ancestor.
function ordinal_walk_create_selector(start, startArr, steps, maxTerms, base, memo, cap = ORDINAL_WALK_CAP, maxSum = null) {
    const capStr = cap.join(",")
    const counter = ordinal_walk_make_interval_counter(startArr, cap, true, maxTerms, base, memo, null, steps, maxSum)
    let selectorWork = 0, skipped = 0n, descent = null, result = null, descentWork = 0
    function finish(sequence, stepsToCap = null) {
        result = {
            status: stepsToCap === null ? "ok" : "exceeds_cap",
            start, result: sequence, steps, maxTerms, base, maxSum,
        }
        if (stepsToCap !== null) result.stepsToCap = stepsToCap
        ordinal_walk_remember_interval(memo, start, sequence.split(',').map(Number), maxTerms, base,
            stepsToCap === null ? steps : stepsToCap, maxSum)
    }
    return {
        step(budget = Infinity, deadline = Infinity) {
            if (!result && !descent) {
                const tick = counter.step(budget, deadline)
                selectorWork += tick.used
                skipped = tick.countedSteps
                if (tick.done) {
                    if (!tick.selection) finish(capStr, tick.val)
                    else if (tick.selection.sequence) finish(tick.selection.sequence.join(","))
                    else {
                        descent = ordinal_walk_create_advancer(start, tick.selection.remaining, maxTerms, base, memo, tick.selection, maxSum)
                    }
                }
                budget -= tick.used
            }
            let countedSteps = skipped
            if (descent && !result) {
                const tick = descent.step(Math.max(0, budget), deadline)
                descentWork = tick.work
                countedSteps += tick.countedSteps
                if (tick.done) {
                    if (tick.result.status === "ok") finish(tick.result.result)
                    else finish(capStr, skipped + tick.result.stepsToCap)
                }
            }
            if (result) countedSteps = result.status === "ok" ? steps : result.stepsToCap
            return { done: result !== null, result, work: selectorWork + descentWork, countedSteps }
        },
    }
}

//Create an incremental, exact "+N steps" advancer: starting from `start`, find
//the exact sequence reached after `steps` presses of `+1` under `maxTerms`,
//`base`, and optional `maxSum` (without walking step-by-step).
function ordinal_walk_create_advancer(start, steps, maxTerms = ordinal_walk_limit(), base = ordinal_walk_base_limit(), sharedMemo = null, range = null, maxSum = null) {
    let effMaxSum = null
    let cap = ORDINAL_WALK_CAP
    if (maxSum !== null && maxSum !== undefined) {
        const n = Math.floor(Number(maxSum))
        if (!isFinite(n) || n < 2) {
            return {
                step() {
                    return { done: true, result: { status: "invalid_max_sum" }, work: 0, countedSteps: 0n }
                },
            }
        }
        effMaxSum = Math.min(Number.MAX_SAFE_INTEGER, n)
        cap = [1, effMaxSum - 1]
    }
    const capStr = cap.join(",")
    const parseOpts = effMaxSum !== null ? { cap, maxSum: effMaxSum } : null
    const parsedStart = ordinal_walk_parse_sequence(start, base, parseOpts)
    if (!parsedStart.ok) {
        return {
            step() {
                return { done: true, result: { status: "invalid_start", reason: parsedStart.reason, maxSum: effMaxSum }, work: 0, countedSteps: 0n }
            },
        }
    }
    const parsedSteps = ordinal_walk_parse_steps(steps)
    if (!parsedSteps.ok) {
        return {
            step() {
                return { done: true, result: { status: "invalid_steps", reason: parsedSteps.reason }, work: 0, countedSteps: 0n }
            },
        }
    }

    const effMax = Math.floor(Number(maxTerms))
    if (!isFinite(effMax) || effMax < 2) {
        return {
            step() {
                return { done: true, result: { status: "invalid_max_terms" }, work: 0, countedSteps: 0n }
            },
        }
    }
    const effBase = Math.floor(Number(base))
    if (!isFinite(effBase) || effBase < 2) {
        return {
            step() {
                return { done: true, result: { status: "invalid_base" }, work: 0, countedSteps: 0n }
            },
        }
    }

    const startStr = parsedStart.seq
    const targetSteps = parsedSteps.steps
    if (targetSteps === 0n) {
        return {
            step() {
                return {
                    done: true,
                    result: {
                        status: "ok",
                        start: startStr,
                        result: startStr,
                        steps: 0n,
                        maxTerms: effMax,
                        base: effBase,
                        maxSum: effMaxSum,
                    },
                    work: 0,
                    countedSteps: 0n,
                }
            },
        }
    }

    const memo = sharedMemo || new Map()
    if (!range) {
        const highInterval = ordinal_walk_high_prefix_interval(parsedStart.arr, targetSteps, effMax, effBase, cap, effMaxSum, "advance")
        if (highInterval) {
            ordinal_walk_remember_interval(memo, startStr, highInterval.end, effMax, effBase, targetSteps, effMaxSum)
            return ordinal_walk_finished_worker({ status: "ok", start: startStr, result: highInterval.end.join(","),
                steps: targetSteps, maxTerms: effMax, base: effBase, maxSum: effMaxSum })
        }
    }
    if (!range && effMaxSum === null && ordinal_walk_simple_ones(parsedStart.arr, effBase)) {
        const room = Math.min(effBase - (parsedStart.arr.length - 2), effMax - parsedStart.arr.length)
        if (room > 0 && targetSteps <= BigInt(room)) {
            const end = parsedStart.arr.concat(Array(Number(targetSteps)).fill(1))
            if (ordinal_walk_arr_cmp(end, cap) < 0) {
                ordinal_walk_remember_interval(memo, startStr, end, effMax, effBase, targetSteps, null)
                return ordinal_walk_finished_worker({ status: "ok", start: startStr, result: end.join(","),
                    steps: targetSteps, maxTerms: effMax, base: effBase, maxSum: null })
            }
        }
    }
    if (!range) {
        const cached = ordinal_walk_completed_advance(memo, startStr, targetSteps, effMax, effBase, cap, effMaxSum)
        if (cached) {
            const result = { status: cached.status, start: startStr, result: cached.end.join(','),
                steps: targetSteps, maxTerms: effMax, base: effBase, maxSum: effMaxSum }
            if (cached.status === "exceeds_cap") result.stepsToCap = cached.stepsToCap
            const tick = { done: true, result, work: 0,
                countedSteps: cached.status === "ok" ? targetSteps : cached.stepsToCap }
            return { step() { return tick } }
        }
        if (effMaxSum === null) {
            const direct = ordinal_walk_direct_advance(parsedStart.arr, targetSteps, effMax, effBase)
            if (direct !== null) {
                ordinal_walk_remember_interval(memo, startStr, direct, effMax, effBase, targetSteps, null)
                return ordinal_walk_finished_worker({
                    status: "ok", start: startStr, result: direct.join(","), steps: targetSteps,
                    maxTerms: effMax, base: effBase, maxSum: null,
                })
            }
        }
    }
    // Small jumps benefit from early probes; large jumps avoid repeated
    // ancestor probes with a single pass. `range` is an internal leaf handoff.
    if (!range && targetSteps >= 100000n) {
        return ordinal_walk_create_selector(startStr, parsedStart.arr, targetSteps, effMax, effBase, memo, cap, effMaxSum)
    }
    let totalWork = 0
    let prefix = range ? range.prefix : []
    let loArr = range ? range.lo : parsedStart.arr
    let hiArr = range ? range.hi : cap.slice()
    let inclHi = range ? range.incl : true
    let remMax = range ? range.rem : effMax
    let remSum = range ? (range.remSum ?? null) : (effMaxSum !== null ? BigInt(effMaxSum) : null)
    let remK = targetSteps
    let consumed = 0n
    let pendingChildren = null
    let pendingIdx = 0
    let pendingHasSelf = false
    let activeSub = null
    let doneResult = null

    function finishOk(seqArr) {
        doneResult = {
            status: "ok",
            start: startStr,
            result: seqArr.join(","),
            steps: targetSteps,
            maxTerms: effMax,
            base: effBase,
            maxSum: effMaxSum,
        }
        if (!range) ordinal_walk_remember_interval(memo, startStr, seqArr, effMax, effBase, targetSteps, effMaxSum)
    }

    function finishCap(stepsToCap) {
        doneResult = {
            status: "exceeds_cap",
            start: startStr,
            result: capStr,
            steps: targetSteps,
            stepsToCap,
            maxTerms: effMax,
            base: effBase,
            maxSum: effMaxSum,
        }
        if (!range) ordinal_walk_remember_interval(memo, startStr, cap, effMax, effBase, stepsToCap, effMaxSum)
    }

    function advanceDescent() {
        while (true) {
            if (remMax <= 0 || (remSum !== null && remSum <= 0n) || ordinal_walk_arr_cmp(loArr, hiArr) >= 0) {
                finishCap(consumed)
                return
            }
            if (remSum !== null && remSum < BigInt(remMax)) {
                remMax = Number(remSum)
            }
            const lcp = ordinal_walk_lcp_len(loArr, hiArr)
            if (lcp >= remMax) {
                finishCap(consumed)
                return
            }
            if (lcp === remMax - 1) {
                const loVal = loArr.length > lcp ? loArr[lcp] : 0
                const hiVal = hiArr[lcp]
                let upper = (hiArr.length === remMax && !inclHi) ? hiVal - 1 : hiVal
                if (remSum !== null) {
                    const preSum = ordinal_sequence_sum(hiArr.slice(0, lcp))
                    const remForLast = remSum - preSum
                    if (remForLast <= 0n) upper = 0
                    else if (remForLast < BigInt(upper)) upper = Number(remForLast)
                }
                const cnt = upper > loVal ? BigInt(upper - loVal) : 0n
                if (remK <= cnt) {
                    finishOk(prefix.concat(hiArr.slice(0, lcp), [loVal + Number(remK)]))
                } else {
                    finishCap(consumed + cnt)
                }
                return
            }
            let stripP = -1
            for (let p = Math.min(lcp, hiArr.length - 1); p >= 1; p--) {
                if (hiArr[p] === 1 && (loArr.length === p || loArr[p] === 1)) {
                    stripP = p
                    break
                }
            }
            if (stripP !== -1) {
                if (remSum !== null) {
                    remSum -= ordinal_sequence_sum(hiArr.slice(0, stripP))
                    if (remSum <= 0n) {
                        finishCap(consumed)
                        return
                    }
                }
                prefix = prefix.concat(hiArr.slice(0, stripP))
                loArr = loArr.slice(stripP)
                hiArr = hiArr.slice(stripP)
                remMax -= stripP
                continue
            }
            if (hiArr.length === remMax - 1 && hiArr[hiArr.length - 1] >= 2 && lcp === remMax - 2) {
                const v = hiArr[remMax - 2]
                const loTail = loArr.length >= remMax - 1 ? loArr[remMax - 2] : 0
                if (loTail === v - 1) {
                    const upper = ordinal_walk_tail_upper(hiArr, effBase)
                    if (upper !== null) {
                        const loVal = loArr.length >= remMax ? loArr[remMax - 1] : 0
                        let effUpper = upper
                        let hiOk = inclHi
                        if (remSum !== null) {
                            const preSum = ordinal_sequence_sum(hiArr.slice(0, remMax - 2))
                            const remForLast = remSum - preSum - BigInt(v - 1)
                            if (remForLast <= 0n) effUpper = 0
                            else if (remForLast < BigInt(effUpper)) effUpper = Number(remForLast)
                            if (preSum + BigInt(v) > remSum) hiOk = false
                        }
                        const sub = effUpper > loVal ? BigInt(effUpper - loVal) : 0n
                        const totalHere = sub + (hiOk ? 1n : 0n)
                        if (remK <= sub) {
                            finishOk(prefix.concat(hiArr.slice(0, remMax - 2), [v - 1, loVal + Number(remK)]))
                        } else if (remK <= totalHere) {
                            finishOk(prefix.concat(hiArr))
                        } else {
                            finishCap(consumed + totalHere)
                        }
                        return
                    }
                }
            }

            const pre = hiArr.slice(0, -1)
            if (pre.length > 0 && ordinal_walk_arr_cmp(loArr, pre) < 0) {
                pendingChildren = [[loArr, pre, true, remMax, remSum], [pre, hiArr, inclHi, remMax, remSum]]
                pendingIdx = 0
                pendingHasSelf = false
                activeSub = ordinal_walk_make_interval_counter(loArr, pre, true, remMax, effBase, memo, remK, null, remSum)
                return
            }
            const hiAllowed = inclHi && hiArr.length <= remMax && (remSum === null || ordinal_sequence_sum(hiArr) <= remSum)
            const vLast = hiArr[hiArr.length - 1]
            if (vLast <= 1) {
                const cnt = hiAllowed ? 1n : 0n
                if (remK <= cnt) finishOk(prefix.concat(hiArr))
                else finishCap(consumed + cnt)
                return
            }
            const stepDown = pre.concat([vLast - 1])
            if (ordinal_walk_arr_cmp(loArr, stepDown) < 0) {
                pendingChildren = [[loArr, stepDown, true, remMax, remSum], [stepDown, hiArr, inclHi, remMax, remSum]]
                pendingIdx = 0
                pendingHasSelf = false
                activeSub = ordinal_walk_make_interval_counter(loArr, stepDown, true, remMax, effBase, memo, remK, null, remSum)
                return
            }
            const batch = ordinal_walk_get_fs_batch(hiArr, effBase, remMax)
            const children = []
            let prevChild = pre
            for (let i = 0; i < batch.length; i++) {
                const childArr = batch[i]
                const k = i + 1
                if (ordinal_walk_arr_cmp(loArr, childArr) < 0) {
                    const subLo = ordinal_walk_arr_cmp(loArr, prevChild) > 0 ? loArr : prevChild
                    children.push([subLo, childArr, k < effBase, remMax, remSum])
                }
                prevChild = childArr
            }
            pendingHasSelf = hiAllowed
            if (children.length === 0) {
                if (pendingHasSelf && remK === 1n) finishOk(prefix.concat(hiArr))
                else finishCap(consumed + (pendingHasSelf ? 1n : 0n))
                return
            }
            pendingChildren = children
            pendingIdx = 0
            const c0 = children[0]
            activeSub = ordinal_walk_make_interval_counter(c0[0], c0[1], c0[2], c0[3], effBase, memo, remK, null, c0[4])
            return
        }
    }

    return {
        step(budget = Infinity, deadline = Infinity) {
            let remBudget = budget
            while (doneResult === null && remBudget > 0) {
                if (ordinal_walk_now() >= deadline) break
                if (!activeSub) {
                    advanceDescent()
                    if (doneResult !== null) break
                }
                const tick = activeSub.step(remBudget, deadline)
                totalWork += tick.used
                remBudget -= Math.max(1, tick.used)
                if (!tick.done) break

                const ch = pendingChildren[pendingIdx]
                if (tick.exceeded || remK <= tick.val) {
                    loArr = ch[0]
                    hiArr = ch[1]
                    inclHi = ch[2]
                    remMax = ch[3]
                    remSum = ch[4]
                    pendingChildren = null
                    activeSub = null
                } else {
                    remK -= tick.val
                    consumed += tick.val
                    pendingIdx++
                    if (pendingIdx < pendingChildren.length) {
                        const nxt = pendingChildren[pendingIdx]
                        if (!pendingHasSelf && pendingIdx === pendingChildren.length - 1) {
                            loArr = nxt[0]
                            hiArr = nxt[1]
                            inclHi = nxt[2]
                            remMax = nxt[3]
                            remSum = nxt[4]
                            pendingChildren = null
                            activeSub = null
                        } else {
                            activeSub = ordinal_walk_make_interval_counter(nxt[0], nxt[1], nxt[2], nxt[3], effBase, memo, remK, null, nxt[4])
                        }
                    } else {
                        if (pendingHasSelf && remK === 1n) finishOk(prefix.concat(hiArr))
                        else finishCap(consumed + (pendingHasSelf ? 1n : 0n))
                    }
                }
            }
            return doneResult !== null
                ? { done: true, result: doneResult, work: totalWork,
                    countedSteps: doneResult.status === "ok" ? targetSteps : doneResult.stepsToCap }
                : { done: false, result: null, work: totalWork, countedSteps: consumed }
        },
    }
}

//Synchronous helper returning the exact "+N steps" result object.
function ordinal_walk_advance_steps(start, steps, maxTerms = ordinal_walk_limit(), base = ordinal_walk_base_limit(), maxWork = 0, maxSum = null) {
    const memo = maxSum instanceof Map ? maxSum : null
    const effMaxSum = maxSum instanceof Map ? null : maxSum
    const advancer = ordinal_walk_create_advancer(start, steps, maxTerms, base, memo, null, effMaxSum)
    const tick = advancer.step(maxWork > 0 ? maxWork : Infinity)
    if (!tick.done) {
        return { status: "limit_exceeded", work: tick.work, countedSteps: tick.countedSteps }
    }
    return tick.result
}

//Pure, side-effect-free LNGI numeric value in [2, ceiling] for a standard ω-Y
//sequence <= cap (matches search_time() without mutating Analyzer DOM).
function ordinal_walk_lngi_value(seqOrArr, cap = ORDINAL_WALK_CAP) {
    const ceiling = (Array.isArray(cap) && cap.length >= 2 ? cap[1] : ORDINAL_WALK_CAP[1]) + 1
    const l = Array.isArray(seqOrArr) ? seqOrArr : String(seqOrArr).split(",").map(Number)
    if (l.length < 2) return 2
    let r = l[1] + 1
    if (l.length === 2) return Math.max(2, Math.min(ceiling, r))
    let seq = `1,${l[1] + 1}`
    let i = 1
    let check = 2
    let safe = 1
    while (i > 1e-14) {
        const aseq = seq
        const expanded = ordinal_walk_raw_fs_prefix(seq, safe + 1, check + safe)
        const d = Number(expanded[expanded.length - 1]) - l[check + safe - 1]
        if (d < 0) return null
        i = i / (2 ** (d + 1))
        r += i
        if (d !== 0) {
            expanded[check + safe - 1] = l[check + safe - 1] + 1
            seq = expanded.join(",")
            check += safe
            safe = 1
        } else {
            seq = aseq
            safe++
        }
        if (l.length === check + safe - 1) break
    }
    return Math.max(2, Math.min(ceiling, r))
}

function ordinal_walk_lngi_percent(seqOrArr, cap = ORDINAL_WALK_CAP) {
    const ceiling = (Array.isArray(cap) && cap.length >= 2 ? cap[1] : ORDINAL_WALK_CAP[1]) + 1
    const val = ordinal_walk_lngi_value(seqOrArr, cap)
    if (val === null || !isFinite(val)) return null
    if (ceiling <= 2) return val >= 2 ? 100 : 0
    return Math.max(0, Math.min(100, (val - 2) / (ceiling - 2) * 100))
}

function ordinal_compare_limit_mode() {
    const el = document.getElementById("compare_limit_mode")
    return el && el.value === "sum" ? "sum" : "normal"
}

function ordinal_compare_max_sum() {
    const el = document.getElementById("compare_max_sum")
    const raw = el ? String(el.value ?? "").trim() : ""
    const n = raw === "" ? 3 : Number(raw)
    if (!isFinite(n)) return 3
    return Math.min(Number.MAX_SAFE_INTEGER, Math.max(2, Math.floor(n)))
}

function ordinal_compare_active_cap(maxSum = null) {
    if (maxSum !== null && maxSum !== undefined) return [1, maxSum - 1]
    return ordinal_compare_limit_mode() === "sum"
        ? [1, ordinal_compare_max_sum() - 1]
        : ORDINAL_WALK_CAP
}

function ordinal_compare_parse_opts() {
    if (ordinal_compare_limit_mode() !== "sum") return null
    const maxSum = ordinal_compare_max_sum()
    return { cap: [1, maxSum - 1], maxSum }
}

function ordinal_compare_limit_mode_update_ui() {
    const isSum = ordinal_compare_limit_mode() === "sum"
    const maxSum = ordinal_compare_max_sum()
    const capStr = isSum ? `1,${maxSum - 1}` : ORDINAL_WALK_CAP_STR
    const wrap = document.getElementById("compare_max_sum_wrap")
    if (wrap) wrap.hidden = !isSum
    const limitEl = document.getElementById("compare_walk_limit")
    if (limitEl) {
        limitEl.innerHTML = isSum
            ? `Walk limit: <strong>${capStr}</strong> (max sum ${maxSum}). Only sequences with term sum &le; ${maxSum} are valid; the walk restarts at 1,1 after ${capStr}.`
            : `Walk limit: <strong>${ORDINAL_WALK_CAP_STR}</strong>. The walk continues past 1,3 and restarts at 1,1 only after ${ORDINAL_WALK_CAP_STR}.`
    }
    const startEl = document.getElementById("compare_start")
    if (startEl) startEl.title = `Starting ω-Y sequence (standard sequence at or below ${capStr}${isSum ? `, term sum <= ${maxSum}` : ""})`
    const targetEl = document.getElementById("compare_target")
    if (targetEl) targetEl.title = `Target ω-Y sequence to reach (standard sequence at or below ${capStr}${isSum ? `, term sum <= ${maxSum}` : ""})`
}

function ordinal_compare_limit_mode_changed() {
    ordinal_compare_limit_mode_update_ui()
    ordinal_compare_cancel(false)
    ordinal_compare_update_previews()
    try {
        localStorage.setItem("lngi_compare_limit_mode", ordinal_compare_limit_mode())
        localStorage.setItem("lngi_compare_max_sum", String(ordinal_compare_max_sum()))
    } catch (e) {}
    if (typeof saveAllSettings === "function") saveAllSettings()
}

function ordinal_compare_format_pct(pct) {
    if (pct === null || !isFinite(pct)) return ""
    if (pct === 0) return "0%"
    if (pct === 100) return "100%"
    if (pct < 0.01) return pct.toFixed(4) + "%"
    return pct.toFixed(2) + "%"
}

//Safely convert a validated ω-Y sequence to ordinal notation HTML (EcOCF when
//supported, falling back to BMS for 4+-row sequences and Lim(BMS) for 1,3).
function ordinal_compare_notation_html(seq) {
    if (seq === "1,3") return `Lim(BMS) <small>(Small Hydra Ordinal)</small>`
    if (typeof convert_From_wY === "function") {
        try {
            const ec = String(convert_From_wY(seq, "EcOCF"))
            if (ec && ec !== seq && ec !== "c") return ec
        } catch (e) {}
        try {
            const bms = String(convert_From_wY(seq, "BMS"))
            if (bms && bms !== seq) return ordinal_compare_escape(bms)
        } catch (e) {}
    }
    return ""
}

let ordinal_compare_mode = "count"
let ordinal_compare_job_id = 0
let ordinal_compare_timer = null
let ordinal_compare_share_timer = null
let ordinal_compare_channel = null
let ordinal_compare_next_task = 0
const ordinal_compare_tasks = new Map()

// Message tasks yield to the browser without the 4 ms minimum delay imposed
// on deeply nested setTimeout calls. Keep a cancellable timeout fallback.
function ordinal_compare_schedule(callback) {
    if (typeof MessageChannel !== "function") return setTimeout(callback, 0)
    if (!ordinal_compare_channel) {
        ordinal_compare_channel = new MessageChannel()
        ordinal_compare_channel.port1.onmessage = event => {
            const task = ordinal_compare_tasks.get(event.data)
            ordinal_compare_tasks.delete(event.data)
            if (task) task()
        }
    }
    const id = ++ordinal_compare_next_task
    ordinal_compare_tasks.set(id, callback)
    ordinal_compare_channel.port2.postMessage(id)
    return { messageTask: id }
}

function ordinal_compare_clear_schedule(handle) {
    if (handle && typeof handle === "object" && "messageTask" in handle) {
        ordinal_compare_tasks.delete(handle.messageTask)
    } else if (typeof clearTimeout === "function") clearTimeout(handle)
}


function ordinal_compare_set_running(running) {
    const cancelBtn = document.getElementById("compare_cancel")
    if (cancelBtn) cancelBtn.hidden = !running
}

function ordinal_compare_set_mode(mode, save = true) {
    const nextMode = mode === "advance" || mode === "tracker" ? mode : "count"
    ordinal_compare_mode = nextMode
    for (const name of ["count", "advance", "tracker"]) {
        const button = document.getElementById(`compare_mode_${name}`)
        if (button && button.classList) button.classList.toggle("active", nextMode === name)
        if (button && button.setAttribute) button.setAttribute("aria-selected", String(nextMode === name))
    }
    const startGroup = document.getElementById("compare_start_group")
    const targetGroup = document.getElementById("compare_target_group")
    const stepsGroup = document.getElementById("compare_steps_group")
    const trackerGroup = document.getElementById("compare_tracker_group")
    const runBtn = document.getElementById("compare_run")
    if (startGroup) startGroup.hidden = nextMode === "tracker"
    if (targetGroup) targetGroup.hidden = nextMode !== "count"
    if (stepsGroup) stepsGroup.hidden = nextMode !== "advance"
    if (trackerGroup) trackerGroup.hidden = nextMode !== "tracker"
    if (runBtn) runBtn.textContent = nextMode === "advance" ? "Step Forward" : nextMode === "tracker" ? "Find Term" : "Compare"
    ordinal_compare_cancel(false)
    ordinal_compare_update_previews()
    if (save && typeof saveAllSettings === "function") saveAllSettings()
}

function ordinal_compare_preview_one(inputId, previewId) {
    const inputEl = document.getElementById(inputId)
    const previewEl = document.getElementById(previewId)
    if (!inputEl || !previewEl) return
    const raw = String(inputEl.value ?? "").trim()
    if (!raw) {
        previewEl.innerHTML = ""
        return
    }
    const opts = ordinal_compare_parse_opts()
    const cap = opts ? opts.cap : ORDINAL_WALK_CAP
    const capStr = cap.join(",")
    const parsed = ordinal_walk_parse_sequence(raw, null, opts)
    if (!parsed.ok) {
        let msg = "Invalid sequence"
        if (parsed.reason === "above_cap") msg = `Exceeds walk limit ${capStr}`
        else if (parsed.reason === "above_sum") msg = `Sum ${ordinal_compare_format_bigint(parsed.sum)} exceeds max sum ${parsed.maxSum} (limit ${capStr})`
        else if (parsed.reason === "non_standard") msg = "Not a standard ω-Y sequence"
        previewEl.innerHTML = `<span class="compare-preview-invalid">${ordinal_compare_escape(msg)}</span>`
        return
    }
    const notation = ordinal_compare_notation_html(parsed.seq)
    const pct = ordinal_walk_lngi_percent(parsed.arr, cap)
    const parts = []
    if (notation) parts.push(`<span class="compare-result-notation">${notation}</span>`)
    if (opts) parts.push(`<span class="compare-result-pct">${ordinal_compare_escape(ordinal_format_sum(parsed.arr, opts.maxSum, false))}</span>`)
    if (pct !== null) parts.push(`<span class="compare-result-pct">(${ordinal_compare_format_pct(pct)} to ${capStr})</span>`)
    previewEl.innerHTML = parts.join(" ")
}

function ordinal_compare_update_previews() {
    ordinal_compare_preview_one("compare_start", "compare_start_preview")
    ordinal_compare_preview_one("compare_target", "compare_target_preview")
}

function ordinal_compare_swap() {
    const startEl = document.getElementById("compare_start")
    const targetEl = document.getElementById("compare_target")
    if (!startEl || !targetEl) return
    const tmp = startEl.value
    startEl.value = targetEl.value
    targetEl.value = tmp
    ordinal_compare_cancel(false)
    ordinal_compare_update_previews()
    if (typeof saveAllSettings === "function") saveAllSettings()
}

function ordinal_compare_use_analyzer(which) {
    const targetId = which === "target" ? "compare_target" : "compare_start"
    const destEl = document.getElementById(targetId)
    if (!destEl) return
    const searchEl = document.getElementById("search_input")
    const seq = (typeof searched_ordinal === "string" && searched_ordinal)
        ? searched_ordinal
        : (search_input_mode() === "wY" && searchEl && String(searchEl.value ?? "").trim() ? String(searchEl.value).trim() : "1,1")
    destEl.value = seq
    ordinal_compare_cancel(false)
    ordinal_compare_update_previews()
    if (typeof saveAllSettings === "function") saveAllSettings()
}

function ordinal_compare_sync_analyzer() {
    const maxDest = document.getElementById("compare_max_terms")
    const baseDest = document.getElementById("compare_base")
    const limitDest = document.getElementById("compare_limit_mode")
    const maxSumDest = document.getElementById("compare_max_sum")
    if (maxDest) maxDest.value = String(ordinal_walk_limit())
    if (baseDest) baseDest.value = String(ordinal_walk_base_limit())
    if (limitDest) limitDest.value = ordinal_limit_mode()
    if (maxSumDest) maxSumDest.value = String(ordinal_walk_max_sum())
    ordinal_compare_limit_mode_update_ui()
    ordinal_compare_cancel(false)
    ordinal_compare_update_previews()
    if (typeof saveAllSettings === "function") saveAllSettings()
}

let ordinal_compare_last_open_meta = null

function ordinal_compare_open_in_analyzer(seq, openMeta = undefined) {
    const meta = openMeta !== undefined
        ? openMeta
        : ((ordinal_compare_mode === "advance" || ordinal_compare_mode === "count") &&
           ordinal_compare_last_open_meta &&
           ordinal_compare_last_open_meta.mode === ordinal_compare_mode &&
           ordinal_compare_last_open_meta.landed === String(seq ?? "").trim()
            ? ordinal_compare_last_open_meta
            : null)
    const hasStepMeta = !!(meta && (meta.mode === "advance" || meta.mode === "count"))
    const parseOpts = hasStepMeta && meta.maxSum != null
        ? { maxSum: Number(meta.maxSum), cap: [1, Number(meta.maxSum) - 1] }
        : ordinal_compare_parse_opts()
    let parsed = ordinal_walk_parse_sequence(seq, null, parseOpts)
    if (!parsed.ok && parseOpts) parsed = ordinal_walk_parse_sequence(seq)
    if (!parsed.ok) return

    const prevAnalyzerWy = (typeof searched_ordinal === "string" && searched_ordinal)
        ? searched_ordinal
        : ordinal_analyzer_wy_input().trim()
    const prevMaxTerms = ordinal_walk_limit()
    const prevBase = ordinal_walk_base_limit()
    const prevLimitMode = ordinal_limit_mode()
    const prevMaxSum = prevLimitMode === "sum" ? ordinal_walk_max_sum() : null
    const prevClicksBig = typeof clicks === "bigint" ? clicks : BigInt(Math.max(0, Math.floor(clicks || 0)))

    const modeEl = document.getElementById("search_input_mode")
    if (modeEl) modeEl.value = "wY"
    search_input_mode_update_ui()
    try { localStorage.setItem("lngi_search_input_mode", "wY") } catch (e) {}

    if (hasStepMeta) {
        const maxTermsEl = document.getElementById("ordinal_walk_max_terms")
        if (maxTermsEl && Number.isSafeInteger(Number(meta.maxTerms)) && Number(meta.maxTerms) >= 2) {
            maxTermsEl.value = String(meta.maxTerms)
        }
        const baseEl = document.getElementById("ordinal_walk_base")
        if (baseEl && Number.isSafeInteger(Number(meta.base)) && Number(meta.base) >= 2) {
            baseEl.value = String(meta.base)
        }
        if (meta.maxSum != null) {
            const limitModeEl = document.getElementById("ordinal_limit_mode")
            if (limitModeEl) limitModeEl.value = "sum"
            const maxSumEl = document.getElementById("ordinal_max_sum")
            if (maxSumEl) maxSumEl.value = String(meta.maxSum)
            try {
                localStorage.setItem("lngi_ordinal_limit_mode", "sum")
                localStorage.setItem("lngi_ordinal_max_sum", String(meta.maxSum))
            } catch (e) {}
        } else if (ordinal_limit_mode() === "sum" && ordinal_sequence_sum(parsed.arr) > BigInt(ordinal_walk_max_sum())) {
            const limitModeEl = document.getElementById("ordinal_limit_mode")
            if (limitModeEl) limitModeEl.value = "normal"
            try { localStorage.setItem("lngi_ordinal_limit_mode", "normal") } catch (e) {}
        }
        ordinal_limit_mode_update_ui()
    } else if (ordinal_limit_mode() === "sum" && ordinal_sequence_sum(parsed.arr) > BigInt(ordinal_walk_max_sum())) {
        const limitModeEl = document.getElementById("ordinal_limit_mode")
        if (limitModeEl) limitModeEl.value = "normal"
        ordinal_limit_mode_update_ui()
        try { localStorage.setItem("lngi_ordinal_limit_mode", "normal") } catch (e) {}
    }

    const input = document.getElementById("search_input")
    if (input) input.value = parsed.seq
    ordinal_walk_max = ordinal_walk_limit()
    ordinal_walk_base = ordinal_walk_base_limit()
    ordinal_walk_restart = false

    if (hasStepMeta) {
        let deltaBig = 0n
        try { deltaBig = BigInt(meta.steps ?? 0) } catch (e) { deltaBig = 0n }
        if (deltaBig < 0n) deltaBig = 0n
        const effMaxTerms = Number(meta.maxTerms)
        const effBase = Number(meta.base)
        const effLimitMode = meta.maxSum != null ? "sum" : prevLimitMode
        const effMaxSum = meta.maxSum != null ? Number(meta.maxSum) : prevMaxSum
        const sameRun = prevAnalyzerWy === String(meta.start ?? "").trim() &&
            prevMaxTerms === effMaxTerms &&
            prevBase === effBase &&
            prevLimitMode === effLimitMode &&
            (effLimitMode !== "sum" || prevMaxSum === effMaxSum)
        const nextClicksBig = sameRun ? prevClicksBig + deltaBig : deltaBig
        clicks = nextClicksBig <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(nextClicksBig) : nextClicksBig
        if (!sameRun) {
            ordinal_sum_highest = null
            ordinal_sum_highest_seq = ""
            ordinal_sum_leaderboard = new Map()
        }
        ordinal_plus_one_updating = sameRun
        try {
            if (typeof search_time === "function") search_time()
        } finally {
            ordinal_plus_one_updating = false
        }
        if (ordinal_limit_mode() === "sum" && deltaBig > 0n && searched_ordinal !== null) {
            ordinal_record_leaderboard_sum(ordinal_sequence_sum(parsed.arr))
        }
        ordinal_walk_show_clicks()
        ordinal_render_leaderboard()
        ordinal_walk_save()
    } else {
        clicks = 0
        ordinal_reset_sum_leaderboard()
        ordinal_walk_show_clicks()
        ordinal_walk_save()
        if (typeof search_time === "function") search_time()
    }

    if (typeof saveAllSettings === "function") saveAllSettings()
    if (typeof update_page === "function") {
        page = 2
        update_page()
    }
}

function ordinal_compare_seq_row_html(label, seq, pct, capStr = ORDINAL_WALK_CAP_STR) {
    const notation = ordinal_compare_notation_html(seq)
    const pctStr = pct !== null ? ` <span class="compare-result-pct">(${ordinal_compare_format_pct(pct)} to ${capStr})</span>` : ""
    const notationStr = notation ? ` <span class="compare-result-notation">= ${notation}</span>` : ""
    return `<div class="compare-result-row"><span class="compare-result-row-label">${ordinal_compare_escape(label)}:</span><span class="compare-result-seq">${ordinal_compare_escape(seq)}</span>${notationStr}${pctStr}</div>`
}

function ordinal_compare_progress_bar_html(startPct, endPct, shareText, capStr = ORDINAL_WALK_CAP_STR) {
    const left = startPct !== null ? Math.max(0, Math.min(100, startPct)) : 0
    const right = endPct !== null ? Math.max(left, Math.min(100, endPct)) : left
    const width = Math.max(0, right - left)
    const delta = endPct !== null && startPct !== null ? Math.max(0, endPct - startPct) : null
    const lngiLabel = (startPct !== null && endPct !== null)
        ? `Ordinal progress (1,1 → ${capStr}): ${ordinal_compare_format_pct(startPct)} → ${ordinal_compare_format_pct(endPct)} (+${ordinal_compare_format_pct(delta)})`
        : ""
    return (
        `<div class="compare-progress-wrap">` +
        `<div class="compare-progress-track">` +
        `<div class="compare-progress-base" style="width: ${left.toFixed(4)}%;"></div>` +
        `<div class="compare-progress-span" style="left: ${left.toFixed(4)}%; width: ${width.toFixed(4)}%;"></div>` +
        `</div>` +
        `<div class="compare-progress-labels">` +
        `<span>${ordinal_compare_escape(lngiLabel)}</span>` +
        `<span id="compare_share_slot">${shareText ? ordinal_compare_escape(shareText) : ""}</span>` +
        `</div>` +
        `</div>`
    )
}

function ordinal_compare_share_text(steps, fullWalkSteps, prefixLabel = "Walk share", capStr = ORDINAL_WALK_CAP_STR) {
    if (fullWalkSteps === null || fullWalkSteps === undefined) return ""
    const pct = ordinal_compare_format_ratio_pct(steps, fullWalkSteps)
    return `${prefixLabel}: ${pct} of ${ordinal_compare_format_bigint(fullWalkSteps)} total steps (1,1 → ${capStr})`
}

function ordinal_compare_render_validation_error(res) {
    const resultEl = document.getElementById("compare_result")
    if (!resultEl) return false
    const capStr = res && res.maxSum != null ? `1,${res.maxSum - 1}` : ORDINAL_WALK_CAP_STR

    if (res.status === "invalid_start" || res.status === "invalid_target") {
        const label = res.status === "invalid_start" ? "Start" : "Target"
        let msg
        if (res.reason === "empty") msg = `Please enter a ${label.toLowerCase()} ω-Y sequence (for example, 1,1).`
        else if (res.reason === "above_cap") msg = `${label} sequence exceeds the walk limit ${capStr}.`
        else if (res.reason === "above_sum") msg = `${label} sequence sum exceeds max sum ${res.maxSum} (limit ${capStr}).`
        else if (res.reason === "non_standard") msg = `${label} sequence is not a standard ω-Y sequence.`
        else msg = `${label} sequence must be comma-separated positive integers with at least 2 terms (for example, 1,2).`
        resultEl.innerHTML = `<div class="compare-result-error">${ordinal_compare_escape(msg)}</div>`
        return true
    }
    if (res.status === "invalid_steps") {
        const msg = res.reason === "empty"
            ? "Please enter the number of +1 steps (a non-negative integer, for example 100)."
            : res.reason === "too_large"
              ? "Scientific step exponents must be at most 4096."
              : "Steps must be a non-negative whole number (for example, 100, 1,000,000 or 1e308)."
        resultEl.innerHTML = `<div class="compare-result-error">${ordinal_compare_escape(msg)}</div>`
        return true
    }
    if (res.status === "invalid_max_terms") {
        resultEl.innerHTML = `<div class="compare-result-error">Maximum terms must be an integer of at least 2.</div>`
        return true
    }
    if (res.status === "invalid_base") {
        resultEl.innerHTML = `<div class="compare-result-error">Base must be an integer of at least 2.</div>`
        return true
    }
    if (res.status === "invalid_max_sum") {
        resultEl.innerHTML = `<div class="compare-result-error">Max sum must be an integer of at least 2.</div>`
        return true
    }
    return false
}

function ordinal_compare_render_result(res, fullWalkSteps = null, stepArray = undefined, copiedArray = false) {
    const resultEl = document.getElementById("compare_result")
    if (!resultEl) return
    if (ordinal_compare_render_validation_error(res)) return

    const resolvedArray = stepArray === undefined ? ordinal_compare_build_step_array(res) : stepArray
    const cap = res && res.maxSum != null ? [1, res.maxSum - 1] : ORDINAL_WALK_CAP
    const capStr = cap.join(",")
    const sumMeta = res && res.maxSum != null ? `, Max sum: ${res.maxSum} (limit ${capStr})` : ""
    const copyArrayBtn = Array.isArray(resolvedArray) && resolvedArray.length > 0
        ? `<button type="button" class="compare-helper-btn" onclick="ordinal_compare_copy_last_array()">Copy array (${resolvedArray.length})</button>`
        : ""
    const arrayHtml = ordinal_compare_advance_array_html(resolvedArray, copiedArray)

    if (res.status === "same") {
        const pct = ordinal_walk_lngi_percent(res.start, cap)
        resultEl.innerHTML =
            `<div class="compare-result-steps">0 steps</div>` +
            `<div class="compare-result-meta">Start and target are the same sequence (${ordinal_compare_escape(res.start)})${sumMeta}.</div>` +
            `<div class="compare-result-grid">${ordinal_compare_seq_row_html("Sequence", res.start, pct, capStr)}</div>` +
            (copyArrayBtn ? `<div class="compare-result-actions">${copyArrayBtn}</div>` : "") +
            arrayHtml
        return
    }

    if (res.status === "start_greater") {
        resultEl.innerHTML =
            `<div class="compare-result-error">Start (${ordinal_compare_escape(res.start)}) is greater than target (${ordinal_compare_escape(res.target)}). Target must be at least start.</div>`
        return
    }

    if (res.status === "ok") {
        const stepsFmt = ordinal_compare_format_bigint(res.steps)
        const unit = res.steps === 1n ? "step" : "steps"
        const startPct = ordinal_walk_lngi_percent(res.start, cap)
        const targetPct = ordinal_walk_lngi_percent(res.target, cap)
        const landedPct = res.skippedTarget ? ordinal_walk_lngi_percent(res.effectiveTarget, cap) : targetPct
        const shareText = ordinal_compare_share_text(res.steps, fullWalkSteps, "Walk share", capStr)
        let rowsHtml =
            ordinal_compare_seq_row_html("Start", res.start, startPct, capStr) +
            ordinal_compare_seq_row_html("Target", res.target, targetPct, capStr)
        if (res.skippedTarget) {
            rowsHtml += ordinal_compare_seq_row_html("Lands on", res.effectiveTarget, landedPct, capStr)
        }
        let html =
            `<div class="compare-result-header">` +
            `<div class="compare-result-steps">${stepsFmt} ${unit}</div>` +
            `<div class="compare-result-meta">Maximum terms: ${res.maxTerms}, Base: ${res.base}${sumMeta}</div>` +
            `</div>` +
            `<div class="compare-result-grid">${rowsHtml}</div>` +
            ordinal_compare_progress_bar_html(startPct, landedPct, shareText, capStr)
        if (res.skippedTarget) {
            html += `<div class="compare-result-note">Note: ${ordinal_compare_escape(res.target)} is skipped under Maximum terms ${res.maxTerms}, Base ${res.base}${sumMeta} (auto-maximizes to ${ordinal_compare_escape(res.effectiveTarget)}). This is the number of steps to reach &ge; ${ordinal_compare_escape(res.target)} (landing on ${ordinal_compare_escape(res.effectiveTarget)}).</div>`
        }
        const countMeta = { mode: "count", landed: res.effectiveTarget, start: res.start, steps: String(res.steps), maxTerms: res.maxTerms, base: res.base, maxSum: res.maxSum ?? null }
        ordinal_compare_last_open_meta = countMeta
        const countArgsAttr = JSON.stringify(countMeta).replace(/"/g, "&quot;")
        html +=
            `<div class="compare-result-actions">` +
            `<button type="button" class="compare-helper-btn" onclick="ordinal_compare_open_in_analyzer('${res.effectiveTarget}', ${countArgsAttr})">Open ${ordinal_compare_escape(res.effectiveTarget)} in Analyzer</button>` +
            copyArrayBtn +
            `</div>` +
            arrayHtml
        resultEl.innerHTML = html
    }
}

const ORDINAL_COMPARE_COPY_ARRAY_MAX_STEPS = 100000n
let ordinal_compare_last_step_array = null

function ordinal_compare_enumerate_walk(startArr, hiLimitArr, maxTerms, base, maxSum, maxPush) {
    const effMax = Math.floor(Number(maxTerms))
    const effBase = Math.floor(Number(base))
    if (!Number.isFinite(effMax) || effMax < 2 || !Number.isFinite(effBase) || effBase < 2) return null
    const effMaxSum = maxSum !== null && maxSum !== undefined ? BigInt(Math.floor(Number(maxSum))) : null
    const out = [ordinal_format_copied_sequence(startArr.join(","), false)]
    if (maxPush <= 1 || ordinal_walk_arr_cmp(startArr, hiLimitArr) >= 0) return out

    const stack = [{ lo: startArr, hi: hiLimitArr, incl: true, rem: effMax, prefix: [], remSum: effMaxSum, phase: 0 }]
    while (stack.length > 0 && out.length < maxPush) {
        const f = stack.pop()
        if (f.phase === 1) {
            out.push(ordinal_format_copied_sequence(f.seq.join(","), false))
            continue
        }
        let lo = f.lo, hi = f.hi, incl = f.incl, rem = f.rem, prefix = f.prefix, curRemSum = f.remSum
        while (true) {
            if (rem <= 0 || (curRemSum !== null && curRemSum <= 0n) || ordinal_walk_arr_cmp(lo, hi) >= 0) break
            const lcp = ordinal_walk_lcp_len(lo, hi)
            if (lcp >= rem) break
            if (curRemSum !== null) {
                const lcpSum = lcp > 0 ? ordinal_sequence_sum(hi.slice(0, lcp)) : 0n
                if (lcpSum >= curRemSum) break
                const maxTail = curRemSum - lcpSum
                if (maxTail < BigInt(rem - lcp)) rem = lcp + Number(maxTail)
                if (hi.length > lcp) {
                    const hiAtLcp = BigInt(hi[lcp])
                    if (hiAtLcp > maxTail) {
                        hi = hi.slice(0, lcp).concat([Number(maxTail)])
                        incl = true
                        continue
                    }
                    if (hiAtLcp === maxTail && hi.length > lcp + 1) {
                        hi = hi.slice(0, lcp + 1)
                        incl = true
                        continue
                    }
                }
            }
            if (lcp === rem - 1) {
                const loVal = lo.length > lcp ? lo[lcp] : 0
                let upper = (hi.length === rem && !incl) ? hi[lcp] - 1 : hi[lcp]
                if (curRemSum !== null) {
                    const preSum = ordinal_sequence_sum(hi.slice(0, lcp))
                    const remForLast = curRemSum - preSum
                    if (remForLast <= 0n) upper = 0
                    else if (remForLast < BigInt(upper)) upper = Number(remForLast)
                }
                const preFull = prefix.concat(hi.slice(0, lcp))
                for (let v = loVal + 1; v <= upper && out.length < maxPush; v++) {
                    out.push(ordinal_format_copied_sequence(preFull.concat([v]).join(","), false))
                }
                break
            }
            let stripP = -1
            for (let p = Math.min(lcp, hi.length - 1); p >= 1; p--) {
                if (hi[p] === 1 && (lo.length === p || lo[p] === 1)) {
                    stripP = p
                    break
                }
            }
            if (stripP !== -1) {
                if (curRemSum !== null) {
                    curRemSum -= ordinal_sequence_sum(hi.slice(0, stripP))
                    if (curRemSum <= 0n) break
                }
                prefix = prefix.concat(hi.slice(0, stripP))
                lo = lo.slice(stripP)
                hi = hi.slice(stripP)
                rem -= stripP
                continue
            }
            const pre = hi.slice(0, -1)
            if (pre.length > 0 && ordinal_walk_arr_cmp(lo, pre) < 0) {
                stack.push({ lo: pre, hi, incl, rem, prefix, remSum: curRemSum, phase: 0 })
                stack.push({ lo, hi: pre, incl: true, rem, prefix, remSum: curRemSum, phase: 0 })
                break
            }
            const hiAllowed = incl && hi.length <= rem && (curRemSum === null || ordinal_sequence_sum(hi) <= curRemSum)
            const vLast = hi[hi.length - 1]
            if (vLast <= 1) {
                if (hiAllowed && out.length < maxPush) out.push(ordinal_format_copied_sequence(prefix.concat(hi).join(","), false))
                break
            }
            const stepDown = pre.concat([vLast - 1])
            if (ordinal_walk_arr_cmp(lo, stepDown) < 0) {
                stack.push({ lo: stepDown, hi, incl, rem, prefix, remSum: curRemSum, phase: 0 })
                stack.push({ lo, hi: stepDown, incl: true, rem, prefix, remSum: curRemSum, phase: 0 })
                break
            }
            let batch = curRemSum !== null && effBase > 2
                ? ordinal_walk_get_fs_batch(hi, 2, rem)
                : ordinal_walk_get_fs_batch(hi, effBase, rem)
            function fsExceedsSum(childArr) {
                return curRemSum !== null && childArr.length > hi.length && childArr[hi.length - 1] === vLast - 1 &&
                    ordinal_sequence_sum(childArr.slice(0, hi.length + 1)) > curRemSum
            }
            if (curRemSum !== null && effBase > 2 && batch.length === 2 && !fsExceedsSum(batch[0]) && !fsExceedsSum(batch[1])) {
                batch = ordinal_walk_get_fs_batch(hi, effBase, rem)
            }
            const children = []
            let prevChild = pre
            for (let i = 0; i < batch.length; i++) {
                const childArr = batch[i], k = i + 1
                if (ordinal_walk_arr_cmp(lo, childArr) < 0) {
                    const subLo = ordinal_walk_arr_cmp(lo, prevChild) > 0 ? lo : prevChild
                    children.push({ lo: subLo, hi: childArr, incl: k < effBase, rem, prefix, remSum: curRemSum, phase: 0 })
                }
                if (fsExceedsSum(childArr)) break
                prevChild = childArr
            }
            if (hiAllowed) stack.push({ phase: 1, seq: prefix.concat(hi) })
            for (let i = children.length - 1; i >= 0; i--) stack.push(children[i])
            break
        }
    }
    return out
}

function ordinal_compare_build_step_array(res) {
    if (!res) return null
    if (res.status === "same") {
        const startText = String(res.start ?? "").trim()
        return startText ? [ordinal_format_copied_sequence(startText, false)] : null
    }
    if (res.status !== "ok" && res.status !== "exceeds_cap") return null
    if (typeof res.steps !== "bigint" || res.steps < 0n || res.steps > ORDINAL_COMPARE_COPY_ARRAY_MAX_STEPS) return null
    const maxSum = res.maxSum ?? null
    const cap = maxSum !== null ? [1, maxSum - 1] : ORDINAL_WALK_CAP
    const startArr = String(res.start ?? "").split(",").map(Number)
    if (startArr.length < 2 || !startArr.every(Number.isSafeInteger)) return null

    const stepLimit = res.status === "exceeds_cap"
        ? Number(res.stepsToCap ?? 0n)
        : Number(res.steps)
    const hiStr = res.status === "exceeds_cap"
        ? cap.join(",")
        : (res.effectiveTarget ?? res.result)
    const hiArr = String(hiStr ?? "").split(",").map(Number)
    if (hiArr.length < 2 || !hiArr.every(Number.isSafeInteger)) return null
    if (maxSum === null && ordinal_walk_simple_ones(startArr, res.base) &&
        stepLimit <= res.base - (startArr.length - 2) && stepLimit <= res.maxTerms - startArr.length &&
        hiArr.length === startArr.length + stepLimit && startArr.every((n, i) => hiArr[i] === n) &&
        hiArr.slice(startArr.length).every(n => n === 1)) {
        const path = [ordinal_format_copied_sequence(startArr.join(","), false)]
        for (let i = 1; i <= stepLimit; i++) path.push(ordinal_format_copied_sequence(hiArr.slice(0, startArr.length + i).join(","), false))
        return path
    }

    return ordinal_compare_enumerate_walk(startArr, hiArr, res.maxTerms, res.base, maxSum, 1 + stepLimit)
}

function ordinal_compare_build_advance_array(res) {
    return ordinal_compare_build_step_array(res)
}

function ordinal_compare_format_step_array(stepArray) {
    if (!Array.isArray(stepArray) || stepArray.length === 0) return ""
    return stepArray.join("\n")
}

function ordinal_compare_copy_last_array() {
    if (!Array.isArray(ordinal_compare_last_step_array) || ordinal_compare_last_step_array.length === 0) return false
    const text = ordinal_compare_format_step_array(ordinal_compare_last_step_array)
    const ok = ordinal_copy_to_clipboard(text)
    const statusEl = document.getElementById("compare_array_copy_status")
    if (statusEl) {
        statusEl.textContent = ok
            ? `Copied ${ordinal_compare_last_step_array.length} ${ordinal_compare_last_step_array.length === 1 ? "sequence" : "sequences"} to clipboard.`
            : `Generated ${ordinal_compare_last_step_array.length} ${ordinal_compare_last_step_array.length === 1 ? "sequence" : "sequences"}; click Copy array or copy from below.`
    }
    return ok
}

function ordinal_compare_advance_array_html(stepArray, copiedArray) {
    if (!Array.isArray(stepArray) || stepArray.length === 0) return ""
    const PREVIEW_HEAD = 500
    const PREVIEW_TAIL = 100
    const previewText = stepArray.length > PREVIEW_HEAD + PREVIEW_TAIL
        ? stepArray.slice(0, PREVIEW_HEAD).join("\n") +
          `\n... (${(stepArray.length - PREVIEW_HEAD - PREVIEW_TAIL).toLocaleString("en-US")} more sequences; full ${stepArray.length.toLocaleString("en-US")} in clipboard) ...\n` +
          stepArray.slice(-PREVIEW_TAIL).join("\n")
        : ordinal_compare_format_step_array(stepArray)
    const statusMsg = copiedArray
        ? `Copied ${stepArray.length} ${stepArray.length === 1 ? "sequence" : "sequences"} to clipboard.`
        : `Generated ${stepArray.length} ${stepArray.length === 1 ? "sequence" : "sequences"}; copy from below or click Copy array.`
    return `<div class="compare-array-box">` +
        `<div class="compare-help" id="compare_array_copy_status">${ordinal_compare_escape(statusMsg)}</div>` +
        `<pre class="compare-array-preview">${ordinal_compare_escape(previewText)}</pre>` +
        `</div>`
}

function ordinal_compare_render_advance_result(res, fullWalkSteps = null, stepArray = undefined, copiedArray = false) {
    const resultEl = document.getElementById("compare_result")
    if (!resultEl) return
    if (ordinal_compare_render_validation_error(res)) return

    const resolvedArray = stepArray === undefined ? ordinal_compare_build_advance_array(res) : stepArray
    const cap = res && res.maxSum != null ? [1, res.maxSum - 1] : ORDINAL_WALK_CAP
    const capStr = cap.join(",")
    const sumMeta = res && res.maxSum != null ? `, Max sum: ${res.maxSum} (limit ${capStr})` : ""
    const startPct = ordinal_walk_lngi_percent(res.start, cap)
    const endPct = ordinal_walk_lngi_percent(res.result, cap)
    const copyArrayBtn = Array.isArray(resolvedArray) && resolvedArray.length > 0
        ? `<button type="button" class="compare-helper-btn" onclick="ordinal_compare_copy_last_array()">Copy array (${resolvedArray.length})</button>`
        : ""
    const arrayHtml = ordinal_compare_advance_array_html(resolvedArray, copiedArray)

    if (res.status === "ok") {
        const stepsFmt = ordinal_compare_format_bigint(res.steps)
        const unit = res.steps === 1n ? "step" : "steps"
        const sharePrefix = res.start === "1,1" ? `Position on 1,1 → ${capStr}` : "Step span"
        const shareText = res.steps > 0n ? ordinal_compare_share_text(res.steps, fullWalkSteps, sharePrefix, capStr) : ""
        const advMeta = { mode: "advance", landed: res.result, start: res.start, steps: String(res.steps), maxTerms: res.maxTerms, base: res.base, maxSum: res.maxSum ?? null }
        ordinal_compare_last_open_meta = advMeta
        const advArgsAttr = JSON.stringify(advMeta).replace(/"/g, "&quot;")
        const html =
            `<div class="compare-result-header">` +
            `<div class="compare-result-steps">${ordinal_compare_escape(res.result)}</div>` +
            `<div class="compare-result-meta">After +${stepsFmt} ${unit} (Maximum terms: ${res.maxTerms}, Base: ${res.base}${sumMeta})</div>` +
            `</div>` +
            `<div class="compare-result-grid">` +
            ordinal_compare_seq_row_html("Start", res.start, startPct, capStr) +
            ordinal_compare_seq_row_html("Result", res.result, endPct, capStr) +
            `</div>` +
            ordinal_compare_progress_bar_html(startPct, endPct, shareText, capStr) +
            `<div class="compare-result-actions">` +
            `<button type="button" class="compare-helper-btn" onclick="ordinal_compare_open_in_analyzer('${res.result}', ${advArgsAttr})">Open ${ordinal_compare_escape(res.result)} in Analyzer</button>` +
            copyArrayBtn +
            `</div>` +
            arrayHtml
        resultEl.innerHTML = html
        return
    }

    if (res.status === "exceeds_cap") {
        const capFmt = ordinal_compare_format_bigint(res.stepsToCap)
        const reqFmt = ordinal_compare_format_bigint(res.steps)
        const overFmt = ordinal_compare_format_bigint(res.steps - res.stepsToCap)
        const unit = res.stepsToCap === 1n ? "step" : "steps"
        const shareText = res.stepsToCap > 0n ? ordinal_compare_share_text(res.stepsToCap, fullWalkSteps, "Walk share", capStr) : ""
        const advMeta = { mode: "advance", landed: capStr, start: res.start, steps: String(res.stepsToCap), maxTerms: res.maxTerms, base: res.base, maxSum: res.maxSum ?? null }
        ordinal_compare_last_open_meta = advMeta
        const advArgsAttr = JSON.stringify(advMeta).replace(/"/g, "&quot;")
        const html =
            `<div class="compare-result-header">` +
            `<div class="compare-result-steps">${capStr} (walk limit reached)</div>` +
            `<div class="compare-result-meta">Maximum terms: ${res.maxTerms}, Base: ${res.base}${sumMeta}</div>` +
            `</div>` +
            `<div class="compare-result-grid">` +
            ordinal_compare_seq_row_html("Start", res.start, startPct, capStr) +
            ordinal_compare_seq_row_html("Cap", capStr, 100, capStr) +
            `</div>` +
            ordinal_compare_progress_bar_html(startPct, 100, shareText, capStr) +
            `<div class="compare-result-note">Walk reaches the limit ${capStr} after ${capFmt} ${unit} (+${reqFmt} requested exceeds ${capStr} by ${overFmt} ${res.steps - res.stepsToCap === 1n ? "step" : "steps"}).</div>` +
            `<div class="compare-result-actions">` +
            `<button type="button" class="compare-helper-btn" onclick="ordinal_compare_open_in_analyzer('${capStr}', ${advArgsAttr})">Open ${capStr} in Analyzer</button>` +
            copyArrayBtn +
            `</div>` +
            arrayHtml
        resultEl.innerHTML = html
    }
}

//Non-blocking background computation of the full 1,1 -> cap step count so the
//result can show exact walk share without slowing down the main answer.
function ordinal_compare_fill_full_share(res, mode, jobId) {
    if (!res || (res.status !== "ok" && res.status !== "exceeds_cap")) return
    const maxSum = res.maxSum ?? null
    const capStr = maxSum !== null ? `1,${maxSum - 1}` : ORDINAL_WALK_CAP_STR
    const cache = ordinal_walk_get_engine_cache(res.maxTerms, res.base, capStr, maxSum)
    const stepsNum = res.status === "exceeds_cap" ? res.stepsToCap : res.steps
    const prefixLabel = (mode === "advance" && res.status === "ok" && res.start === "1,1")
        ? `Position on 1,1 → ${capStr}`
        : (mode === "advance" ? "Step span" : "Walk share")

    //If the query itself already computed 1,1 -> cap, record it directly.
    if (res.start === "1,1" && (res.effectiveTarget === capStr || res.result === capStr)) {
        cache.fullWalkSteps = stepsNum
        const slot = document.getElementById("compare_share_slot")
        if (slot && stepsNum > 0n) slot.textContent = ordinal_compare_share_text(stepsNum, cache.fullWalkSteps, prefixLabel, capStr)
        return
    }
    if (stepsNum === 0n) return

    if (cache.fullWalkSteps !== null) {
        const slot = document.getElementById("compare_share_slot")
        if (slot) slot.textContent = ordinal_compare_share_text(stepsNum, cache.fullWalkSteps, prefixLabel, capStr)
        return
    }
    if (cache.fullWalkSkipped) return

    const fullCounter = ordinal_walk_create_counter("1,1", capStr, res.maxTerms, res.base, cache.memo, maxSum)
    const AUTO_SHARE_BUDGET = 250000
    let shareCpuMs = 0
    let shareStarted = ordinal_walk_now()
    const first = fullCounter.step(2000, shareStarted + 8)
    shareCpuMs += ordinal_walk_now() - shareStarted
    if (first.done && first.result && first.result.status === "ok") {
        cache.fullWalkSteps = first.result.steps
        const slot = document.getElementById("compare_share_slot")
        if (slot) slot.textContent = ordinal_compare_share_text(stepsNum, cache.fullWalkSteps, prefixLabel, capStr)
        return
    }
    if (typeof setTimeout !== "function") return

    const initSlot = document.getElementById("compare_share_slot")
    if (initSlot) initSlot.textContent = `${prefixLabel}: calculating...`

    function pumpShare() {
        if (jobId !== ordinal_compare_job_id) return
        shareStarted = ordinal_walk_now()
        const tick = fullCounter.step(8000, shareStarted + 8)
        shareCpuMs += ordinal_walk_now() - shareStarted
        if (tick.done && tick.result && tick.result.status === "ok") {
            ordinal_compare_share_timer = null
            cache.fullWalkSteps = tick.result.steps
            const slot = document.getElementById("compare_share_slot")
            if (slot) slot.textContent = ordinal_compare_share_text(stepsNum, cache.fullWalkSteps, prefixLabel, capStr)
            return
        }
        if (tick.work >= AUTO_SHARE_BUDGET || shareCpuMs >= 40) {
            ordinal_compare_share_timer = null
            cache.fullWalkSkipped = true
            const slot = document.getElementById("compare_share_slot")
            if (slot) slot.textContent = ""
            return
        }
        ordinal_compare_share_timer = ordinal_compare_schedule(pumpShare)
    }

    ordinal_compare_share_timer = ordinal_compare_schedule(pumpShare)
}

function ordinal_compare_cancel(showMessage = true) {
    ordinal_compare_job_id++
    if (ordinal_compare_timer !== null) {
        ordinal_compare_clear_schedule(ordinal_compare_timer)
        ordinal_compare_timer = null
    }
    if (ordinal_compare_share_timer !== null) {
        ordinal_compare_clear_schedule(ordinal_compare_share_timer)
        ordinal_compare_share_timer = null
    }
    ordinal_compare_set_running(false)
    if (showMessage) {
        const resultEl = document.getElementById("compare_result")
        if (resultEl) {
            resultEl.innerHTML = `<div class="compare-result-meta">Comparison cancelled.</div>`
        }
    }
}

// Scale only the foreground work budget, never the mathematical step count.
// Read on every slice so a running job can be sped up or slowed down live.
function ordinal_compare_speed() {
    const input = document.getElementById("compare_speed")
    const value = input ? Number(input.value) : 1
    return Number.isFinite(value) && value > 0 ? Math.max(0.25, Math.min(8, value)) : 1
}

function ordinal_compare_slice(worker, initial = false) {
    const speed = ordinal_compare_speed()
    return worker.step(Math.floor((initial ? 2500 : 8000) * speed * (worker.workBudgetScale || 1)), ordinal_walk_now() + 8 * speed)
}

function ordinal_compare_run() {
    ordinal_compare_cancel(false)
    const jobId = ordinal_compare_job_id
    const mode = ordinal_compare_mode

    const startEl = document.getElementById("compare_start")
    const targetEl = document.getElementById("compare_target")
    const stepsEl = document.getElementById("compare_steps")
    const maxEl = document.getElementById("compare_max_terms")
    const baseEl = document.getElementById("compare_base")
    const resultEl = document.getElementById("compare_result")

    const startVal = startEl ? startEl.value : ""
    const targetVal = targetEl ? targetEl.value : ""
    const stepsVal = stepsEl ? stepsEl.value : ""
    const maxVal = maxEl ? maxEl.value : ""
    const baseVal = baseEl ? baseEl.value : ""

    const isSum = ordinal_compare_limit_mode() === "sum"
    const maxSum = isSum ? ordinal_compare_max_sum() : null
    const capStr = isSum ? `1,${maxSum - 1}` : ORDINAL_WALK_CAP_STR

    if (mode === "tracker") {
        const termEl = document.getElementById("compare_term")
        const afterEl = document.getElementById("compare_tracker_after")
        const increasingEl = document.getElementById("compare_tracker_increasing")
        return ordinal_term_tracker_run(jobId, termEl ? termEl.value : "", maxVal, baseVal,
            afterEl ? afterEl.value : "", !!(increasingEl && increasingEl.checked), maxSum)
    }

    const effMax = Math.floor(Number(maxVal))
    const effBase = Math.floor(Number(baseVal))
    const cache = (isFinite(effMax) && effMax >= 2 && isFinite(effBase) && effBase >= 2)
        ? ordinal_walk_get_engine_cache(effMax, effBase, capStr, maxSum)
        : null
    const sharedMemo = cache ? cache.memo : null

    const startedAt = ordinal_walk_now()
    ordinal_compare_last_step_array = null
    ordinal_compare_last_open_meta = null
    const worker = mode === "advance"
        ? ordinal_walk_create_advancer(startVal, stepsVal, maxVal, baseVal, sharedMemo, null, maxSum)
        : ordinal_walk_create_counter(startVal, targetVal, maxVal, baseVal, sharedMemo, maxSum)

    function finish(res) {
        const fullSteps = cache ? cache.fullWalkSteps : null
        const stepArray = (mode === "advance" || mode === "count") ? ordinal_compare_build_step_array(res) : null
        ordinal_compare_last_step_array = stepArray
        const copiedArray = stepArray ? ordinal_copy_to_clipboard(ordinal_compare_format_step_array(stepArray)) : false
        if (mode === "advance") {
            ordinal_compare_render_advance_result(res, fullSteps, stepArray, copiedArray)
        } else {
            ordinal_compare_render_result(res, fullSteps, stepArray, copiedArray)
        }
        // Measure completed work including worker construction and rendering;
        // cached/proven bulk skips count as steps, not individual CPU actions.
        if (resultEl && res && (res.status === "ok" || res.status === "exceeds_cap")) {
            const actualSteps = res.status === "exceeds_cap" ? res.stepsToCap : res.steps
            const elapsed = Math.max(1, ordinal_walk_now() - startedAt)
            const rate = ordinal_compare_format_rate(actualSteps, elapsed)
            resultEl.innerHTML += `<div class="compare-result-meta">Measured average: ${rate} accounted steps/s (${(elapsed / 1000).toFixed(3)} s; includes bulk skips).</div>`
        }
        ordinal_compare_fill_full_share(res, mode, jobId)
    }

    const first = ordinal_compare_slice(worker, true)
    if (first.done) {
        finish(first.result)
        return first.result
    }

    if (typeof setTimeout !== "function") {
        const rest = worker.step(Infinity)
        finish(rest.result)
        return rest.result
    }

    ordinal_compare_set_running(true)
    let lastProgressAt = -Infinity

    function renderProgress(tick) {
        if (!resultEl) return
        const now = ordinal_walk_now()
        if (now - lastProgressAt < 80) return
        lastProgressAt = now
        const elapsedMs = Math.max(1, now - startedAt)
        const elapsed = (elapsedMs / 1000).toFixed(1)
        const counted = tick.countedSteps ?? 0n
        const stepsFmt = ordinal_compare_format_bigint(counted)
        const rate = ordinal_compare_format_rate(counted, elapsedMs)
        const requested = mode === "advance" ? ordinal_walk_parse_steps(stepsVal).steps : null
        const progress = mode === "advance"
            ? `${stepsFmt} / ${ordinal_compare_format_bigint(requested)} steps resolved (${ordinal_compare_format_ratio_pct(counted, requested)})`
            : `At least ${stepsFmt} steps counted`
        const desc = mode === "advance"
            ? `Advancing +${ordinal_compare_escape(String(stepsVal).trim())} steps from ${ordinal_compare_escape(String(startVal).trim())}...`
            : `Calculating steps from ${ordinal_compare_escape(String(startVal).trim())} to ${ordinal_compare_escape(String(targetVal).trim())}...`
        resultEl.innerHTML = `<div class="compare-result-meta">${desc} (${progress}, ${elapsed}s; ${rate} steps/s; work rate ×${ordinal_compare_speed()}${worker.engine ? `; ${worker.engine} engine` : ""})</div>`
    }

    renderProgress(first)

    function pump() {
        if (jobId !== ordinal_compare_job_id) return
        const tick = ordinal_compare_slice(worker)
        if (tick.done) {
            ordinal_compare_timer = null
            ordinal_compare_set_running(false)
            finish(tick.result)
            return
        }
        renderProgress(tick)
        ordinal_compare_timer = ordinal_compare_schedule(pump)
    }

    ordinal_compare_timer = ordinal_compare_schedule(pump)
    return null
}

for (const compareInputId of ["compare_start", "compare_target", "compare_steps", "compare_term", "compare_tracker_after", "compare_tracker_increasing", "compare_max_terms", "compare_base", "compare_max_sum"]) {
    const el = document.getElementById(compareInputId)
    if (!el) continue
    el.addEventListener("keydown", e => {
        if (e && e.key === "Enter") ordinal_compare_run()
    })
    el.addEventListener("input", () => {
        if (ordinal_compare_timer !== null || ordinal_compare_share_timer !== null) {
            ordinal_compare_cancel(false)
        }
        if (compareInputId === "compare_max_sum") {
            ordinal_compare_limit_mode_update_ui()
            try { localStorage.setItem("lngi_compare_max_sum", String(ordinal_compare_max_sum())) } catch (e) {}
        }
        if (compareInputId === "compare_start" || compareInputId === "compare_target" || compareInputId === "compare_max_sum") {
            ordinal_compare_update_previews()
        }
    })
}

const ordinalCompareSpeedEl = document.getElementById("compare_speed")
if (ordinalCompareSpeedEl) ordinalCompareSpeedEl.addEventListener("change", () => {
    ordinalCompareSpeedEl.value = String(ordinal_compare_speed())
    if (typeof saveAllSettings === "function") saveAllSettings()
})

window.addEventListener("DOMContentLoaded", () => {
    const limitModeEl = document.getElementById("compare_limit_mode")
    const savedLimitMode = localStorage.getItem("lngi_compare_limit_mode")
    if (limitModeEl && (savedLimitMode === "normal" || savedLimitMode === "sum")) limitModeEl.value = savedLimitMode
    const maxSumEl = document.getElementById("compare_max_sum")
    const savedMaxSum = localStorage.getItem("lngi_compare_max_sum")
    if (maxSumEl && savedMaxSum !== null && savedMaxSum !== "") maxSumEl.value = savedMaxSum
    ordinal_compare_limit_mode_update_ui()
    ordinal_compare_update_previews()
})

function go_2048() {
    document.getElementById('sex').value = '1,2,4,8,16,32,64,128,256,512,1024,2048'
    specific_time()
}

function specific_time() {
    const n = search_time(document.getElementById('sex').value)[0]
    if (n !== 0) {
        timeOffset = get_time_inv_decimal(n).sub(virtualElapsed)
        const input = document.getElementById('input_timeOffset')
        if (input) input.value = timeOffset.div(1000).toString()
    }
}