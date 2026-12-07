# Compare: Term Tracker

Open **Compare → Term Tracker**, enter a positive safe-integer term, and set
Maximum terms and Base. It searches the ordinary omega-Y +1 walk from `1,1`
through `1,10`, and returns the **first reachable sequence containing the
term anywhere**. For example, term `10` with Maximum terms `10` and Base `10`
returns `1,2,3,4,5,6,7,8,9,10`. This is not the separate strictly increasing
Y Compare walk. The Compare Start field does not affect this search.

The result can be opened in the Analyzer. If no reachable sequence contains
the term within the walk's limit, the tracker reports that instead. Changing a
field or mode cancels ongoing work; Cancel also stops it. The term and selected
sub-tab are saved with the other Compare settings.

## How the search works

The worker visits valid standard prefixes in sequence order. The raw
fundamental-sequence bound used by the ordinary standardness validator gives
the maximum allowed next term. Prefixes that cannot contain a reachable walk
sequence are skipped only when ordinary base/length maximization rounds their
first member beyond the entire prefix subtree. A matching candidate must be a
fixed point for the requested Base and Maximum terms. Thus the first reported
match is a reachable sequence, not merely a standard sequence that the walk
skips. The progress display counts actual candidate prefixes and reports their
measured average per second, **not +1 steps**. Stack bookkeeping is excluded
from that candidate count.

Each job reuses its own bounded cache of complete fundamental-sequence
expansions and carries standardness state down the prefix tree. This avoids
repeating work without changing the search order, answers, or count. The cache
is local to the calculation and is discarded with it.

The search yields between prefix probes and respects Compare's work-rate
control. A single fundamental-sequence probe is synchronous. Some searches,
particularly absent or very large terms and high limits, can take a long time;
the tracker does not estimate a result. It reports an error rather than
silently rounding unsafe term or expansion values.

Run `node --test tests/compare-term.test.cjs` or the full suite with
`node --test tests/*.test.cjs`.

## Measured example

On one local run with term 10, Maximum terms 10 and Base 10, five UI-sliced
searches each examined exactly 3,045 candidates. The previous implementation's
median was 253 ms (12,036 candidates/s); the updated implementation's median
was 99.48 ms (30,608 candidates/s). The same exact sequence was returned.
These are measured candidate evaluations, not simulated +1 steps; rates vary
with input, hardware, warm-up and scheduling, and 25,000/s is not guaranteed.
Reproduce with `node scripts/benchmark-term-tracker.cjs --previous` and
`node scripts/benchmark-term-tracker.cjs`.
