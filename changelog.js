// Offline history is a build-time snapshot. Treat git messages and paths as
// untrusted text: never insert them into HTML or construct URLs from them.
let changelog_last_query = null

function changelog_render() {
    const list = document.getElementById("changelog-list")
    const count = document.getElementById("changelog-count")
    const search = document.getElementById("changelog-search")
    if (!list || !count || !search) return
    if (typeof CHANGELOG_HISTORY === "undefined" || !Array.isArray(CHANGELOG_HISTORY) || !CHANGELOG_HISTORY.length) {
        count.textContent = "Complete history is unavailable; the latest recorded changes are shown below."
        return
    }
    const query = search.value.trim().toLocaleLowerCase()
    if (query === changelog_last_query) return
    const matches = CHANGELOG_HISTORY.filter(entry => {
        if (!query) return true
        const fields = [entry.subject, entry.body, entry.hash, entry.author, entry.date]
        for (const file of entry.files) fields.push(file.path, file.to || "", file.status)
        return fields.some(field => String(field || "").toLocaleLowerCase().includes(query))
    })
    const fragment = document.createDocumentFragment()
    for (const entry of matches) {
        const details = document.createElement("details")
        details.className = "changelog-entry"
        const summary = document.createElement("summary")
        const subject = document.createElement("span")
        subject.className = "changelog-subject"
        subject.textContent = entry.subject || "Untitled commit"
        const meta = document.createElement("span")
        meta.className = "changelog-meta"
        meta.textContent = `${entry.date.slice(0, 10)} · ${entry.author} · ${entry.hash.slice(0, 7)}`
        summary.appendChild(subject)
        summary.appendChild(meta)
        details.appendChild(summary)
        // Build expanded details on demand, rather than thousands of hidden
        // file rows up front. A filter change starts a fresh list.
        details.addEventListener("toggle", () => {
            if (!details.open || details.dataset.populated) return
            details.dataset.populated = "true"
            const content = document.createElement("div")
            content.className = "changelog-entry-content"
            if (entry.body) {
                const body = document.createElement("p")
                body.className = "changelog-message"
                body.textContent = entry.body
                content.appendChild(body)
            }
            const title = document.createElement("h4")
            title.textContent = entry.files.length ? `Changed files (${entry.files.length})` : "No changed files recorded"
            content.appendChild(title)
            if (entry.files.length) {
                const files = document.createElement("ul")
                files.className = "changelog-files"
                for (const file of entry.files) {
                    const row = document.createElement("li")
                    row.textContent = `${file.status}  ${file.path}${file.to ? ` → ${file.to}` : ""}`
                    files.appendChild(row)
                }
                content.appendChild(files)
            }
            if (/^[0-9a-f]{40}$/.test(entry.hash)) {
                const link = document.createElement("a")
                link.href = `https://github.com/decio2022/w-Y-global-lngi/commit/${entry.hash}`
                link.target = "_blank"
                link.rel = "noopener noreferrer"
                link.textContent = "View full commit diff on GitHub ↗"
                content.appendChild(link)
            }
            details.appendChild(content)
        })
        fragment.appendChild(details)
    }
    if (!matches.length) {
        const empty = document.createElement("p")
        empty.className = "changelog-empty"
        empty.textContent = "No commits match this search."
        fragment.appendChild(empty)
    }
    while (list.firstChild) list.removeChild(list.firstChild)
    list.appendChild(fragment)
    // Only mark the query complete after the visible list has been replaced.
    changelog_last_query = query
    count.textContent = `${matches.length} of ${CHANGELOG_HISTORY.length} commits${query ? " match your search" : ""}.`
}

const changelogSearch = document.getElementById("changelog-search")
if (changelogSearch) changelogSearch.addEventListener("input", changelog_render)
