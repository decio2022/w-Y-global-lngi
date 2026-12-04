# Changelog tab

The **Changelog** tab shows the project history from a local, generated snapshot
and an editorial list of the current version's changes. It does not make any
network requests to render the list. Each commit expands to show its original
message, changed-file statuses and an optional GitHub link to its complete diff.
The entries include all commits reachable from the snapshot's HEAD, including
merged branches. For merge commits, the file list is relative to the first
parent; merged commits have their own entries. Older messages are shown as
written, even when they are vague. The full GitHub diff, not a reconstructed
summary, is the source for individual line-by-line changes.

## Updating the history

After creating new commits, before publishing, run:

```sh
node scripts/build-changelog.cjs
```

The generator reads **reachable committed history** from the current HEAD and
writes `changelog-history.js`. It also updates the history script's cache-busting
version and a five-entry static fallback in `main.html`. If the full history
script is missing or empty, the tab reports this and retains those recent
entries instead of showing an empty list. It deliberately refuses to run in a shallow clone,
which would silently lose older entries; fetch the complete history first.
Uncommitted changes cannot be included automatically: update the current-work
list in `main.html` when adding work, and revise or remove it when publishing a
new version. Regenerate and include the snapshot in the next commit/deployment.
The snapshot necessarily ends at a previous commit (a commit cannot include
its own hash); new changes are covered by the current-work list in the meantime.
It is not a live feed of GitHub or other branches and does not update itself.

Commit messages, authors and file paths are treated as text, not HTML. Links
are constructed only from validated 40-character commit hashes. Search matches
commit messages, author, date, hash and file paths. Opening a full diff requires
network access to GitHub; browsing the bundled history does not.

```sh
node --test tests/changelog.test.cjs
```
