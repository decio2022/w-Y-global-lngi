# Legacy increasing-walk Compare

This documents the older strictly increasing **ω-Y** filter. The global Y
selector now uses the actual Y expansion system described in
[Y sequence mode](y-sequence.md); it does not use this filtered walk. The old
filtered views remain in the source for compatibility.

The legacy filtered walk was separate from the original omega-Y Compare tab:

- Start at `1,2` by default.
- Every sequence starts with 1, contains positive safe integers, and is a
  standard Y sequence under the existing raw Y fundamental-sequence rules.
- Each term must be at least one greater than its predecessor. `1,3,9,8` and
  `1,3,9,9` are rejected; `1,3,9,10` is accepted.
- Keep the existing Base and Maximum terms rules, but omit all non-increasing
  sequences. Moving to the next remaining sequence counts as **one Y step**.
- The legacy filtered Compare and Analyzer have the ceiling **`1,10`**.
  The active ω-Y and actual Y modes use `1,100`; the compiled 1-Y counting
  domain remains restricted to `1,3`.

At Maximum terms **4**, Base **3**:

```text
1,2 → 1,2,3 → 1,2,3,4 → 1,2,4 → 1,2,4,5 → …
```

Counting `1,2 → 1,2,4` returns **3 Y steps**. Step Forward from `1,2` by **3**
returns `1,2,4` with the same settings.

## Controls and results

Use **Count Steps** for Start → Target or **Step Forward** for Start + N.
Both accept the tab's own Base and Maximum terms settings. Swap exchanges the
start and target; Sync Analyzer copies the original Analyzer's Base and Maximum terms into
this tab. Inputs and mode are saved separately from ordinary Compare.

Counts use BigInt, including requested step counts larger than
`Number.MAX_SAFE_INTEGER`. A target that current length/base settings skip
returns the first reached sequence above it and an explicit skipped-target
notice. A target below Start is rejected. A +N request that would pass `1,10`
stops there and reports the number of steps actually taken; it does not wrap.
A zero-step request returns Start unchanged.

The calculation yields between probes and provides resolved Y-step progress,
a measured average accounted Y steps/s, a live work-rate control, and Cancel.
The rate includes steps resolved by exact bulk skips and reused results; it is
not a count of physical iterations. Editing inputs or changing modes cancels
queued work. Work rate changes scheduling, never the count. The normal progress
clock uses different calculations, so its rate cannot be guaranteed here.

## Implementation and limits

`compare-y.js` carries over invalid prefix subtrees and rounds base/length
maximization upward to the next strictly increasing standard fixed point.
It explicitly supplies its own cap to the common maximization helpers; their
default is `1,100`; the legacy filtered Analyzer also supplies `1,10`. The engine does not reuse omega-Y DP totals or WASM
counts, because those include non-increasing sequences.

The engine enumerates retained Y steps incrementally except for exact saturated
final-column runs and the consecutive two-term walk. A bounded FS-tree descent
proves a saturated run endpoint against every ancestor's base-th cutoff before
skipping any steps. Completed Y intervals can also be reused for identical
requests, prefixes, and forward chains, in a small cache scoped to the cap,
Base, and Maximum terms. Partial or cancelled work is not recorded. The cache
is separate from ordinary Compare, and never subtracts merging paths from
arbitrary starts. This is not a general constant-time rank/unrank implementation:
cold, non-saturated walks near the larger ceiling may still take substantial
time. Individual raw FS expansion probes are synchronous; yielding occurs
between probes. See [Compare performance](compare-performance.md).

Run:

```sh
node --test tests/compare-y.test.cjs
node --test tests/*.test.cjs
```

The Y tests compare whole small walks through `1,10` with an independent literal
ordinary successor walk using original raw FS, retaining only increasing words.
They cover the four-term example, standardness, isolated caps, arbitrary starts,
base/length skips, BigInt exhaustion, incremental progress, deadlines, independent
jobs, UI modes, cancellation and separate settings.

The separate **Y Analyzer** tab provides validation, notation views and a +1
walker using the same rules. See [Y Analyzer](y-analyzer.md).
