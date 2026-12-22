# Compare: Term Tracker

Open **Compare → Term Tracker**, enter a positive safe-integer term, and set
Maximum terms and Base. By default it searches the ordinary omega-Y +1 walk
from `1,1` through `1,100`, and returns the **first reachable sequence containing
the term anywhere**. For example, term `10` with Maximum terms `10` and Base
`10` returns `1,2,3,4,5,6,7,8,9,10`. The normal Compare Start field does not affect it.

Check **Strictly increasing sequences only** to search only sequences where
each term exceeds the preceding term, as in Y Compare. For example, `1,3,4`
and `1,2,4,5` qualify, while `1,3,2` and `1,2,4,2` do not. With no boundary,
the first possible sequence is `1,2`. Unchecked, the default ordinary search
also includes non-increasing sequences. The choice is saved and changing it
cancels a running search.

Optionally enter a standard sequence in **Start after**, or select **Use
Analyzer** to copy the current main Analyzer sequence. The tracker searches
strictly after that boundary: it does not return the boundary itself, even if
it contains the term. A valid boundary need not be reachable with the current
settings, and may have more terms than the limit. The search finds the first
reachable sequence greater than it and never wraps past `1,100`. The boundary
may itself be non-increasing even when the filter is enabled; only results must
be increasing. Leave the field blank to start at `1,1` (or `1,2` with the filter).

Alternatively, **Track term after this** in the main Analyzer opens Term
Tracker, copies its current sequence, and syncs its Maximum terms and Base.
Invalid or above-cap Analyzer sequences are rejected instead of silently
starting elsewhere.

The result can be opened in the Analyzer. If no reachable sequence contains
the term within the walk's limit, the tracker reports that instead. Changing a
field or mode cancels ongoing work; Cancel also stops it. The term, optional
start-after sequence, and selected sub-tab are saved with Compare settings.

## How the search works

The worker visits valid standard prefixes in sequence order. In increasing-only
mode it starts each child range above its preceding term, skipping whole
non-increasing subtrees. With a start-after boundary, it seeks along that prefix
and skips subtrees wholly before it. The raw
fundamental-sequence bound used by the ordinary standardness validator gives
the maximum allowed next term. Prefixes that cannot contain a reachable walk
sequence are skipped only when ordinary base/length maximization rounds their
first member beyond the entire prefix subtree. A matching candidate must be a
fixed point for the requested Base and Maximum terms. Thus the first reported
match is a reachable sequence, not merely a standard sequence that the walk
skips. The progress display counts actual candidate prefixes and reports their
measured average per second, **not +1 steps**. Stack bookkeeping is excluded
from that candidate count.

Each job reuses a bounded cache of complete fundamental-sequence expansions
and carries standardness state down the prefix tree. An array-based version of
the ordinary maximizer avoids repeated parsing and falls back to the original
when an expansion cannot be handled safely. When Base is at least Maximum
terms, the tracker defers maximization of non-matching prefixes: it may visit
extra prefixes, but never skips a potential match. Every matching sequence is
still checked for reachability. Complete standardness states also use a bounded
cross-job cache (at most 2,048 entries and an estimated 2 MiB); it is lost on
reload. Job-specific reachability results are never shared. At the final term
position, children that cannot contain the target are skipped without counting
them as examined candidates.

The search yields between prefix probes and respects Compare's work-rate
control. A single fundamental-sequence probe is synchronous. Some searches,
particularly absent or very large terms and high limits, can take a long time;
the tracker does not estimate a result. It reports an error rather than
silently rounding unsafe term or expansion values.

Run `node --test tests/compare-term.test.cjs` or the full suite with
`node --test tests/*.test.cjs`.

## Measured example

On one local run with term 10, Maximum terms 10 and Base 10, the previous
implementation (commit `caeda5e`) examined 3,045 candidate prefixes. The
current implementation examined 1,204: it skips final-position candidates
that cannot match, rather than counting unexamined candidates. The previous
and current cold runs took 19.72 ms and 15.72 ms; the median of 15 subsequent
UI-sliced runs was 8.25 ms (369,279 candidates/s) and 2.16 ms (556,752
candidates/s), respectively. Both returned the same exact sequence. The warm
comparison benefits from the shared cache; a different query or a fresh page
may not. Rates fluctuate with input, hardware, warm-up, and scheduling. These
are measured candidate evaluations, not simulated +1 steps; a target of
2,500,000 actual candidates/s was not achieved or guaranteed. Reproduce with
`node scripts/benchmark-term-tracker.cjs --previous` and
`node scripts/benchmark-term-tracker.cjs`.
