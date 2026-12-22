const modal = document.getElementById("settings_modal");
//small fixes
document.getElementById("settings_btn").onclick = () => {
    modal.classList.add("show");
};

document.getElementById("close_settings").onclick = () => {
    modal.classList.remove("show");
};

// Close when clicking outside the dialog
modal.onclick = (e) => {
    if (e.target === modal) {
        modal.classList.remove("show");
    }
};

// Optional: Close with Escape
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        modal.classList.remove("show");
    }
});

let compress_BMS = document.getElementById("compress_bms")
let format_cOCF = document.getElementById("format_cOCF")

function makeResizable(panelElement, panelState) {
    const handle = panelElement.querySelector(".resize-handle");
    let startY;
    let startHeight;
    let currentHeight;
    let ticking = false;

    handle.addEventListener("pointerdown", e => {
        e.preventDefault();
        startY = e.clientY;
        startHeight = panelElement.offsetHeight;

        function move(ev) {
            currentHeight = Math.max(30, startHeight + ev.clientY - startY);

            // Throttle style updates with window.requestAnimationFrame
            if (!ticking) {
                window.requestAnimationFrame(() => {
                    panelElement.style.height = currentHeight + "px";
                    panelState.height = currentHeight + "px"; // Store immediately inside the state object
                    ticking = false;
                });
                ticking = true;
            }
        }

        function up() {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
        }

        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
    });
}

document.querySelectorAll(".resizable").forEach(makeResizable);

let page = 2; // 2: Analyzer, 3: visualizer, 8: Compare, 9: Y Compare, 10: Y Analyzer, 11: Changelog, 12: Leaderboard

// The two walks retain independent Analyzer and Compare state. Navigation
// presents the corresponding existing view instead of mixing their engines.
function sequence_system() {
    const el = document.getElementById("sequence_system");
    return el && el.value === "Y" ? "Y" : "wY";
}

function set_sequence_system(system, save = true) {
    const next = system === "Y" ? "Y" : "wY";
    const selector = document.getElementById("sequence_system");
    if (selector) selector.value = next;
    if (typeof ordinal_compare_cancel === "function") ordinal_compare_cancel(false);
    if (typeof y_compare_cancel === "function") y_compare_cancel(false);
    if (typeof y_analyzer_cancel === "function") y_analyzer_cancel(false);
    if (typeof true_y_analyzer_cancel === "function") true_y_analyzer_cancel();
    if (typeof true_y_compare_cancel === "function") true_y_compare_cancel();
    if (typeof visualizer_y_cancel === "function") visualizer_y_cancel();
    if (next === "Y") {
        if (page === 2 || page === 10) page = 13;
        else if (page === 8 || page === 9) page = 14;
    } else {
        if (page === 10 || page === 13) page = 2;
        else if (page === 9 || page === 14) page = 8;
    }
    update_page();
    if (next === "Y" && typeof true_y_analyze === "function") true_y_analyze();
    if (typeof update_main_lngi_bar === "function") update_main_lngi_bar();
    if (page === 3 && typeof sync_visualizer_with_analyzer === "function") sync_visualizer_with_analyzer();
    if (typeof ordinal_limit_mode_update_ui === "function") ordinal_limit_mode_update_ui();
    if (save && typeof saveAllSettings === "function") saveAllSettings();
}
const sequenceSystemEl = document.getElementById("sequence_system");
if (sequenceSystemEl) sequenceSystemEl.addEventListener("change", () => set_sequence_system(sequence_system()));

const btn_search = document.getElementById("btn_search");

btn_search.addEventListener("click", () => {
    page = sequence_system() === "Y" ? 13 : 2;
    update_page()
    if (page === 13 && typeof true_y_analyze === "function") true_y_analyze();
});

const btn_leaderboard = document.getElementById("btn_leaderboard");
if (btn_leaderboard) {
    btn_leaderboard.addEventListener("click", () => {
        if (!active_sum_leaderboard_mode()) return;
        page = 12;
        update_page();
        if (typeof ordinal_render_leaderboard === "function") ordinal_render_leaderboard();
    });
}

const btn_compare = document.getElementById("btn_compare");
if (btn_compare) {
    btn_compare.addEventListener("click", () => {
        page = sequence_system() === "Y" ? 14 : 8;
        update_page();
        if (typeof ordinal_compare_update_previews === "function") ordinal_compare_update_previews();
    });
}



const btn_y_compare = document.getElementById("btn_y_compare");
if (btn_y_compare) {
    btn_y_compare.addEventListener("click", () => {
        set_sequence_system("Y");
        page = 9;
        update_page();
    });
}

const btn_y_analyzer = document.getElementById("btn_y_analyzer");
if (btn_y_analyzer) {
    btn_y_analyzer.addEventListener("click", () => {
        set_sequence_system("Y");
        page = 10;
        update_page();
        if (typeof y_analyzer_analyze === "function") y_analyzer_analyze();
    });
}

const btn_changelog = document.getElementById("btn_changelog");
if (btn_changelog) {
    btn_changelog.addEventListener("click", () => {
        page = 11;
        update_page();
    });
}

const btn_mountain = document.getElementById("mountain_btn");

btn_mountain.addEventListener("click", () => {
    page = 3;
    update_page()
});







function active_sum_leaderboard_mode() {
    if (sequence_system() === "Y") {
        const mode = document.getElementById("true_y_limit_mode");
        return !!mode && mode.value === "sum";
    }
    return typeof ordinal_limit_mode === "function" && ordinal_limit_mode() === "sum";
}
function update_page() {
    // The existing Y-specific controls remain available in the DOM for
    // compatibility; the primary navigation now follows the global selector.
    const yNavCompare = document.getElementById("btn_y_compare");
    const yNavAnalyzer = document.getElementById("btn_y_analyzer");
    if (yNavCompare) yNavCompare.style.display = "none";
    if (yNavAnalyzer) yNavAnalyzer.style.display = "none";
    const isSumMode = active_sum_leaderboard_mode()
    if (page == 12 && !isSumMode) page = sequence_system() === "Y" ? 13 : 2
    const leaderboard = document.getElementById("leaderboard-mode")
    if (leaderboard) {
        leaderboard.hidden = (page != 12)
        leaderboard.style.display = page == 12 ? "flex" : "none"
    }
    if (btn_leaderboard) {
        btn_leaderboard.hidden = !isSumMode
        btn_leaderboard.style.display = isSumMode ? "" : "none"
        if (typeof btn_leaderboard.setAttribute === "function") btn_leaderboard.setAttribute("aria-pressed", String(page == 12))
    }
    if (document.getElementById("future-milestone")) {
        document.getElementById("future-milestone").hidden = (page != 2)
        document.getElementById("future-milestone").style.display = page == 2 ? "flex" : "none"
    }
    if (document.getElementById("compare-mode")) {
        document.getElementById("compare-mode").hidden = (page != 8)
        document.getElementById("compare-mode").style.display = page == 8 ? "flex" : "none"
    }
    if (document.getElementById("y-compare-mode")) {
        document.getElementById("y-compare-mode").hidden = (page != 9)
        document.getElementById("y-compare-mode").style.display = page == 9 ? "flex" : "none"
    }
    if (document.getElementById("y-analyzer-mode")) {
        document.getElementById("y-analyzer-mode").hidden = (page != 10)
        document.getElementById("y-analyzer-mode").style.display = page == 10 ? "flex" : "none"
    }
    for (const [id, number] of [["true-y-analyzer-mode", 13], ["true-y-compare-mode", 14]]) {
        const el = document.getElementById(id);
        if (el) { el.hidden = page !== number; el.style.display = page === number ? "flex" : "none"; }
    }
    if (document.getElementById("mountain")) document.getElementById("mountain").hidden = (page != 3)
    if (page == 3 && typeof renderer !== "undefined" && renderer && typeof renderer.requestDraw === "function") renderer.requestDraw(true)
    const changelog = document.getElementById("changelog-mode")
    if (changelog) changelog.hidden = page != 11
    if (btn_changelog && typeof btn_changelog.setAttribute === "function") btn_changelog.setAttribute("aria-pressed", String(page == 11))
    if (page == 11 && typeof changelog_render === "function") changelog_render()
}

update_page()

let analysisPanels = [
    { id: "panel_" + Math.random().toString(36).substr(2, 9), notation: "DBMS", width: 100, hue: 120, height: "150px" },
];

function updatefontsize() {

    const font_size = document.getElementById("font_size").value;

    document.documentElement.style.setProperty(
        "--font-size",
        font_size + "px"
    );

    localStorage.setItem("font-size", font_size);

}

function updatefontfamily() {

    const font_family =
        document.getElementById("font_family").value;

    document.documentElement.style.setProperty(
        "--font-family",
        font_family
    );

    localStorage.setItem(
        "font-family",
        font_family
    );

}

player_time = 0

function normalizeCompareSpeed(value) {
    const speed = Number(value);
    return Number.isFinite(speed) && speed > 0 ? Math.max(0.25, Math.min(8, speed)) : 1;
}

// Function to save all settings on the page to localStorage
//actually stores all local data (because why not, i will confuse him until he gives up the contributor rank)
function saveAllSettings() {
    const settings = {
        // Display Settings
        font_family: document.getElementById("font_family").value,
        font_size: Number(document.getElementById("font_size").value),

        // Notation Settings
        compress_bms: document.getElementById("compress_bms").checked,
        format_cOCF: document.getElementById("format_cOCF").checked,

        sequence_system: sequence_system(),
        true_y_input: document.getElementById("true_y_input")?.value ?? "1,1",
        true_y_input_mode: document.getElementById("true_y_input_mode")?.value ?? "Y",
        true_y_notation: document.getElementById("true_y_notation")?.value ?? "Y",
        true_y_limit_mode: document.getElementById("true_y_limit_mode")?.value ?? "normal",
        true_y_max_sum: document.getElementById("true_y_max_sum")?.value ?? "3",
        true_y_sum_jump_enabled: !!document.getElementById("true_y_sum_jump_enabled")?.checked,
        true_y_sum_jump_threshold: document.getElementById("true_y_sum_jump_threshold")?.value ?? "50",
        true_y_compare_limit_mode: document.getElementById("true_y_compare_limit_mode")?.value ?? "normal",
        true_y_compare_max_sum: document.getElementById("true_y_compare_max_sum")?.value ?? "3",
        true_y_max_terms: document.getElementById("true_y_max_terms")?.value ?? "4",
        true_y_base: document.getElementById("true_y_base")?.value ?? "3",
        true_y_clicks: typeof true_y_clicks === "bigint" ? String(true_y_clicks) : "0",
        true_y_restart_pending: typeof true_y_restart_pending === "boolean" ? true_y_restart_pending : false,
        true_y_sum_state: typeof true_y_export_sum_state === "function" ? true_y_export_sum_state() : null,
        true_y_compare_mode: document.getElementById("true_y_compare_mode")?.value ?? "count",
        true_y_compare_start: document.getElementById("true_y_compare_start")?.value ?? "1,1",
        true_y_compare_target: document.getElementById("true_y_compare_target")?.value ?? "1,2",
        true_y_compare_steps: document.getElementById("true_y_compare_steps")?.value ?? "3",
        true_y_compare_max_terms: document.getElementById("true_y_compare_max_terms")?.value ?? "4",
        true_y_compare_base: document.getElementById("true_y_compare_base")?.value ?? "3",
        true_y_compare_speed: normalizeCompareSpeed(document.getElementById("true_y_compare_speed")?.value ?? 1),

        // Performance Settings
        Y_Terms: Number(document.getElementById("Y_Terms").value),
        BMS_Terms: Number(document.getElementById("BMS_Terms").value),
        search_input_mode: (document.getElementById("search_input_mode") && document.getElementById("search_input_mode").value === "BMS") ? "BMS" : "wY",
        ordinal_limit_mode: (document.getElementById("ordinal_limit_mode") && document.getElementById("ordinal_limit_mode").value === "sum") ? "sum" : "normal",
        ordinal_max_sum: document.getElementById("ordinal_max_sum") ? Number(document.getElementById("ordinal_max_sum").value) : 3,
        ordinal_sum_jump_enabled: !!document.getElementById("ordinal_sum_jump_enabled")?.checked,
        ordinal_sum_jump_threshold: document.getElementById("ordinal_sum_jump_threshold")?.value ?? "50",
        ordinal_walk_max_terms: Number(document.getElementById("ordinal_walk_max_terms").value),
        ordinal_walk_base: Number(document.getElementById("ordinal_walk_base").value),

        // Y Analyzer has its own input, walk settings and exact click count.
        y_analyzer_clicks: typeof y_analyzer_clicks === "bigint" ? String(y_analyzer_clicks) : "0",
        y_analyzer_highest_term: typeof y_analyzer_highest_term === "number" ? y_analyzer_highest_term : null,
        y_analyzer_input: document.getElementById("y_analyzer_input") ? document.getElementById("y_analyzer_input").value : "1,2",
        y_analyzer_max_terms: document.getElementById("y_analyzer_max_terms") ? document.getElementById("y_analyzer_max_terms").value : "4",
        y_analyzer_base: document.getElementById("y_analyzer_base") ? document.getElementById("y_analyzer_base").value : "3",
        y_analyzer_notation: document.getElementById("y_analyzer_notation") ? document.getElementById("y_analyzer_notation").value : "Y",

        // Separate Y Compare settings; never overwrite the omega-Y controls.
        y_compare_mode: typeof y_compare_mode === "string" ? y_compare_mode : "count",
        y_compare_start: document.getElementById("y_compare_start") ? document.getElementById("y_compare_start").value : "1,2",
        y_compare_target: document.getElementById("y_compare_target") ? document.getElementById("y_compare_target").value : "1,2,4",
        y_compare_steps: document.getElementById("y_compare_steps") ? document.getElementById("y_compare_steps").value : "3",
        y_compare_max_terms: document.getElementById("y_compare_max_terms") ? document.getElementById("y_compare_max_terms").value : "4",
        y_compare_base: document.getElementById("y_compare_base") ? document.getElementById("y_compare_base").value : "3",
        y_compare_speed: document.getElementById("y_compare_speed") ? document.getElementById("y_compare_speed").value : "1",

        // Compare Mode Settings
        compare_mode: typeof ordinal_compare_mode === "string" ? ordinal_compare_mode : "count",
        compare_start: document.getElementById("compare_start") ? document.getElementById("compare_start").value : "1,1",
        compare_target: document.getElementById("compare_target") ? document.getElementById("compare_target").value : "1,2,2",
        compare_steps: document.getElementById("compare_steps") ? document.getElementById("compare_steps").value : "100",
        compare_term: document.getElementById("compare_term") ? document.getElementById("compare_term").value : "10",
        compare_tracker_after: document.getElementById("compare_tracker_after") ? document.getElementById("compare_tracker_after").value : "",
        compare_tracker_increasing: !!(document.getElementById("compare_tracker_increasing") && document.getElementById("compare_tracker_increasing").checked),
        compare_speed: normalizeCompareSpeed(document.getElementById("compare_speed") ? document.getElementById("compare_speed").value : 1),
        compare_limit_mode: (document.getElementById("compare_limit_mode") && document.getElementById("compare_limit_mode").value === "sum") ? "sum" : "normal",
        compare_max_sum: document.getElementById("compare_max_sum") ? Number(document.getElementById("compare_max_sum").value) : 3,
        compare_max_terms: document.getElementById("compare_max_terms") && Number(document.getElementById("compare_max_terms").value) >= 2
            ? Math.floor(Number(document.getElementById("compare_max_terms").value)) : 10,
        compare_base: document.getElementById("compare_base") && Number(document.getElementById("compare_base").value) >= 2
            ? Math.floor(Number(document.getElementById("compare_base").value)) : 3,

        // Visualizer (Mountain) Settings - Sizing
        ROWHEIGHT: Number(document.getElementById("ROWHEIGHT").value),
        COLUMNWIDTH: Number(document.getElementById("COLUMNWIDTH").value),
        LINETHICKNESS: Number(document.getElementById("LINETHICKNESS").value),
        NUMBERSIZE: Number(document.getElementById("NUMBERSIZE").value),
        NUMBERTHICKNESS: Number(document.getElementById("NUMBERTHICKNESS").value),

        // Visualizer Settings - Dimensions
        MAXDIMENSIONS: Number(document.getElementById("MAXDIMENSIONS").value),
        MaxTerms: Number(document.getElementById("MaxTerms").value),

        // Visualizer Settings - Toggles
        STACKMODE: document.getElementById("STACKMODE").checked,
        HIGHLIGHT: document.getElementById("HIGHLIGHT").checked,
        EXTRADIVIDER: document.getElementById("EXTRADIVIDER").checked,
        _UPDATEMODE: document.getElementById("_UPDATEMODE").checked,
    };
    localStorage.setItem("lngi_app_settings", JSON.stringify(settings));
}

function saveMisc() {
    const misc = {
        //time based events
        time: player_time
    }
    localStorage.setItem("lngi_app_misc", JSON.stringify(misc))
}

function loadMisc() {
    const savedData = localStorage.getItem("lngi_app_misc");
    if (!savedData) return;

    try {
        const settings = JSON.parse(savedData);
        player_time = settings.time
    }
    catch (e) {
        console.log("something went wrong when loading misc settings", e)
    }
}

// Function to load all settings back from localStorage
function loadAllSettings() {
    const savedData = localStorage.getItem("lngi_app_settings");
    if (!savedData) return;

    try {
        const settings = JSON.parse(savedData);

        // Helper function to safely apply values if they exist in storage
        const setVal = (id, val) => { const el = document.getElementById(id); if (el && val !== undefined && val !== null) el.value = val; };
        const setCheck = (id, val) => { const el = document.getElementById(id); if (el && val !== undefined) el.checked = val; };

        // Apply values
        setVal("sequence_system", settings.sequence_system === "Y" ? "Y" : "wY");
        for (const key of ["input", "input_mode", "notation", "limit_mode", "max_sum", "sum_jump_threshold", "max_terms", "base", "compare_mode", "compare_start", "compare_target", "compare_steps", "compare_max_terms", "compare_base", "compare_limit_mode", "compare_max_sum", "compare_speed"]) {
            setVal(`true_y_${key}`, settings[`true_y_${key}`]);
        }
        setCheck("true_y_sum_jump_enabled", settings.true_y_sum_jump_enabled);
        if (typeof true_y_restore_clicks === "function") true_y_restore_clicks(settings.true_y_clicks);
        if (typeof true_y_restart_pending === "boolean") true_y_restart_pending = settings.true_y_restart_pending === true;
        if (typeof true_y_restore_sum_state === "function") true_y_restore_sum_state(settings.true_y_sum_state);
        setVal("font_family", settings.font_family);
        setVal("font_size", settings.font_size);
        setCheck("compress_bms", settings.compress_bms);
        setCheck("format_cOCF", settings.format_cOCF);
        setVal("Y_Terms", settings.Y_Terms);
        setVal("BMS_Terms", settings.BMS_Terms);
        if (settings.search_input_mode === "wY" || settings.search_input_mode === "BMS") {
            setVal("search_input_mode", settings.search_input_mode);
        }
        if (typeof search_input_mode_update_ui === "function") search_input_mode_update_ui();
        if (settings.ordinal_limit_mode === "normal" || settings.ordinal_limit_mode === "sum") {
            setVal("ordinal_limit_mode", settings.ordinal_limit_mode);
        }
        setVal("ordinal_max_sum", settings.ordinal_max_sum);
        setCheck("ordinal_sum_jump_enabled", settings.ordinal_sum_jump_enabled);
        setVal("ordinal_sum_jump_threshold", settings.ordinal_sum_jump_threshold);
        if (typeof ordinal_limit_mode_update_ui === "function") ordinal_limit_mode_update_ui();
        setVal("ordinal_walk_max_terms", settings.ordinal_walk_max_terms);
        setVal("ordinal_walk_base", settings.ordinal_walk_base);
        setVal("y_analyzer_input", settings.y_analyzer_input);
        setVal("y_analyzer_max_terms", settings.y_analyzer_max_terms);
        setVal("y_analyzer_base", settings.y_analyzer_base);
        setVal("y_analyzer_notation", settings.y_analyzer_notation);
        if (typeof y_analyzer_restore_clicks === "function") y_analyzer_restore_clicks(settings.y_analyzer_clicks);
        if (typeof y_analyzer_restore_highest === "function") y_analyzer_restore_highest(settings.y_analyzer_highest_term);
        if (typeof y_analyzer_analyze === "function") y_analyzer_analyze();
        setVal("y_compare_start", settings.y_compare_start);
        setVal("y_compare_target", settings.y_compare_target);
        setVal("y_compare_steps", settings.y_compare_steps);
        setVal("y_compare_max_terms", settings.y_compare_max_terms);
        setVal("y_compare_base", settings.y_compare_base);
        setVal("y_compare_speed", settings.y_compare_speed);
        if (typeof y_compare_set_mode === "function" && (settings.y_compare_mode === "count" || settings.y_compare_mode === "advance")) {
            y_compare_set_mode(settings.y_compare_mode, false);
        }
        setVal("compare_start", settings.compare_start);
        setVal("compare_target", settings.compare_target);
        setVal("compare_steps", settings.compare_steps);
        setVal("compare_term", settings.compare_term);
        setVal("compare_tracker_after", settings.compare_tracker_after);
        setCheck("compare_tracker_increasing", settings.compare_tracker_increasing === true);
        setVal("compare_speed", normalizeCompareSpeed(settings.compare_speed));
        if (settings.compare_limit_mode === "normal" || settings.compare_limit_mode === "sum") {
            setVal("compare_limit_mode", settings.compare_limit_mode);
        }
        setVal("compare_max_sum", settings.compare_max_sum);
        if (typeof ordinal_compare_limit_mode_update_ui === "function") {
            ordinal_compare_limit_mode_update_ui();
        }
        setVal("compare_max_terms", settings.compare_max_terms);
        setVal("compare_base", settings.compare_base);
        if (typeof ordinal_compare_set_mode === "function" && (settings.compare_mode === "count" || settings.compare_mode === "advance" || settings.compare_mode === "tracker")) {
            ordinal_compare_set_mode(settings.compare_mode, false);
        }
        if (typeof ordinal_compare_update_previews === "function") {
            ordinal_compare_update_previews();
        }
        setVal("ROWHEIGHT", settings.ROWHEIGHT);
        setVal("COLUMNWIDTH", settings.COLUMNWIDTH);
        setVal("LINETHICKNESS", settings.LINETHICKNESS);
        setVal("NUMBERSIZE", settings.NUMBERSIZE);
        setVal("NUMBERTHICKNESS", settings.NUMBERTHICKNESS);
        setVal("MAXDIMENSIONS", settings.MAXDIMENSIONS);
        setVal("MaxTerms", settings.MaxTerms);
        setCheck("STACKMODE", settings.STACKMODE);
        setCheck("HIGHLIGHT", settings.HIGHLIGHT);
        setCheck("EXTRADIVIDER", settings.EXTRADIVIDER);
        setCheck("_UPDATEMODE", settings._UPDATEMODE);

        // Trigger existing CSS rule updates
        if (typeof updatefontfamily === "function") updatefontfamily();
        if (typeof updatefontsize === "function") updatefontsize();
    } catch (e) {
        console.error("Failed to parse settings from localStorage:", e);
    }
}

// Automatically attach event listeners to save settings instantly whenever a change occurs
function attachAutoSaveListeners() {
    const selectorIds = [
        "font_family", "font_size", "compress_bms", "format_cOCF",
        "Y_Terms", "BMS_Terms", "search_input_mode", "ordinal_limit_mode", "ordinal_max_sum", "ordinal_sum_jump_enabled", "ordinal_sum_jump_threshold", "ordinal_walk_max_terms", "ordinal_walk_base",
        "compare_start", "compare_target", "compare_steps", "compare_term", "compare_tracker_after", "compare_tracker_increasing", "compare_limit_mode", "compare_max_sum", "compare_max_terms", "compare_base", "compare_speed",
        "y_compare_start", "y_compare_target", "y_compare_steps", "y_compare_max_terms", "y_compare_base", "y_compare_speed",
        "y_analyzer_input", "y_analyzer_max_terms", "y_analyzer_base", "y_analyzer_notation",
        "ROWHEIGHT", "COLUMNWIDTH", "LINETHICKNESS", "NUMBERSIZE", "NUMBERTHICKNESS",
        "MAXDIMENSIONS", "MaxTerms", "STACKMODE", "HIGHLIGHT", "EXTRADIVIDER", "_UPDATEMODE"
    ];

    selectorIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            // Using 'input' captures slider movements, checkboxes, and typing in real-time
            el.addEventListener("input", saveAllSettings);
        }
    });
}

function flashButtonText(button, text, duration = 2000) {
    const original = button.textContent;
    button.textContent = text;
    button.disabled = true;

    setTimeout(() => {
        button.textContent = original;
        button.disabled = false;
    }, duration);
}

const btnSave = document.getElementById("btn_save_layout");
btnSave.onclick = () => {
    const serializedPanels = analysisPanels.map(panel => ({
        notation: panel.notation,
        width: panel.width,
        hue: panel.hue,
        height: panel.height || "150px"
    }));

    localStorage.setItem("lngi_layout_save", JSON.stringify(serializedPanels));

    flashButtonText(btnSave, "Saved!");
};

const btnLoad = document.getElementById("btn_load_layout");
btnLoad.onclick = () => {
    const rawData = localStorage.getItem("lngi_layout_save");
    if (!rawData) return;

    try {
        const parsedLayout = JSON.parse(rawData);

        analysisPanels = parsedLayout.map(panel => ({
            id: "panel_" + Math.random().toString(36).substr(2, 9),
            notation: panel.notation,
            width: panel.width,
            hue: panel.hue,
            height: panel.height
        }));

        renderAnalysisPanels();

        flashButtonText(btnLoad, "Loaded!");
    } catch (e) {
        console.error(e);
    }
};

// Initialize on page setup
document.addEventListener("DOMContentLoaded", () => {
    page = 2;
    loadAllSettings();
    if (sequence_system() === "Y") page = 13;
    loadMisc();
    attachAutoSaveListeners();
    update_page();
});

