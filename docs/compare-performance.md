# Exact bulk comparison

Both **Start → Target** and **Start + N steps** use a size-generating-function
index for intervals up to ε₀ (`1,2,4`). It also accelerates those intervals
inside higher-order searches. Public counts remain `BigInt`; the JS index also uses `BigInt` intermediate
arithmetic. The optional compiled full-walk counter described below uses checked
64-bit integers with arbitrary-precision fallback. Neither uses sampling or
floating-point approximation.

A Y sequence below ε₀ encodes a Cantor-normal-form forest. Base maximization
bounds each hereditary coefficient by the configured base. If `a[j]` exponents
have size `j`, all possible forests have generating function

```
P(x) = product_j (1 + x^(j+1) + ... + x^(base*(j+1)))^a[j]
```

The logarithmic derivative computes its coefficients without enumerating the
forests. Digit ranking supplies histograms for arbitrary interval endpoints;
the same interval counts guide the existing +N selection descent. The base-th
ε₀ tower is excluded because the walk maximizes it to ε₀. Length limits, open
boundaries, additive prefixes, and non-fixed starting sequences retain their
existing semantics.

Polynomial indexes are bounded and shared with the existing per-settings memo.
The shortcut currently supports remaining term budgets up to 256; tiny leaf
intervals keep their cheaper constant-time calculation. Higher-order intervals
and larger budgets without a proven direct index retain the exact, incremental FS-tree fallback. **This is
not a guarantee of instantaneous comparison for every sequence or setting.**
In particular, a full `1,1 → 1,3` comparison at base 3 still needs that fallback.

Foreground fallback slices have an approximately 8 ms time budget, checked
between batches of 64 subproblems. Optional full-walk-share calculations stop
after about 40 ms of CPU work rather than spending seconds behind an already
completed answer. Cancellation and progress reporting remain available. An
individual polynomial calculation or FS expansion can outlast a slice.

## Verify

```sh
node --test tests/*.test.cjs
node scripts/benchmark-compare.cjs
```

The benchmark asserts the exact results and reports engine time, excluding DOM
rendering. It uses a fresh memo for each operation and includes a slower
higher-order case so that the fast-path results are not mistaken for a
universal throughput claim. A representative local run counts
`42,863,925,628,988,350` steps in a few milliseconds, and resolves a `+1 trillion`
lookup in tens of milliseconds. Actual times depend on hardware and inputs.

Tests check literal +1-walk agreement across multiple bases and length limits,
open endpoints, the epsilon tower cutoff, non-fixed starts, large step
round-trips beyond `Number.MAX_SAFE_INTEGER`, and fallback deadline/resume
behavior. Timing is reported by the benchmark, not used as a flaky CI assertion;
work-budget assertions ensure trillion-scale cases do not silently enumerate
sequences.

## Further higher-order and validation optimizations

The FS-tree fallback now also:

- Reuses the common prefix of adjacent difference mountains, including parent
  and reference links, instead of rebuilding each whole mountain. Only one
  immutable mountain of up to 512 columns is retained. Expansion copies its
  modified final column so interleaved jobs cannot corrupt cached data.
- Computes a terminal bound from just the first copied column when only one
  output term remains. It no longer constructs an entire FS batch for that
  leaf. The base-2 excluded endpoint is handled explicitly.
- Aggregates runs of at most 32 adjacent penultimate-column buckets without
  constructing a separate FS tree for each predecessor.
- Uses bounded raw FS prefixes for standardness validation and progress, and
  array expansion for canonical FS terms used by maximization. Unsupported
  higher-dimensional inputs still use the original raw engine.

Representative before/after measurements in the same local process:

| Exact operation | Previous implementation | Optimized implementation |
| --- | ---: | ---: |
| Full `1,1 → 1,3`, 10 terms, base 3 | 743 ms / 165,356 subproblems | 263 ms / 63,785 subproblems |
| Full `1,1 → 1,3`, 10 terms, base 4 | 6,944 ms / 1,371,543 subproblems | 1,651 ms / 360,516 subproblems |
| Full `1,1 → 1,3`, 11 terms, base 3 | 4,951 ms / 1,006,831 subproblems | 1,361 ms / 379,690 subproblems |

Counting back to the trillion-step result also dropped from approximately
30 ms to 4 ms by avoiding full raw expansions during validation/maximization.
Timings vary; the deterministic tree-work reductions are asserted in tests.
The remaining higher-order search is still not constant-time.

Run the larger benchmarks with:

```sh
node scripts/benchmark-compare.cjs --extended
```

Additional regression tests compare raw prefixes and canonical expansions
against `Y_Sequence.fs`, check terminal bounds independently across bases 2,
3 and 7, compare validation of valid/invalid words with full raw expansion,
and verify cache immutability and multi-million-step totals. These oracle
checks deliberately do not call the optimized canonical helper for expected
values.

## Actual step progress and the 10-million-step target

Progress no longer displays the internal subproblem total as the user-facing
counter. Incremental worker ticks expose two distinct metrics:

- `countedSteps` is an exact `BigInt` count of steps already accounted for. While
  counting it is a proven lower bound (the UI says “At least … steps counted”);
  during +N selection it counts resolved/skipped steps toward the requested N.
  On successful completion it equals `result.steps`. If the cap is exceeded,
  it equals `result.stepsToCap`, not the larger requested N.
- `work` still counts internal tree subproblems for profiling and work budgets.
  It is deliberately **not** renamed or padded to equal the step count: one
  shortcut can account for billions of actual steps with very little work.

Large +N lookups (N ≥ 100,000) now use one ordered traversal instead of repeatedly
probing and recounting partially explored ancestors. Complete left intervals
are skipped exactly once; a final small/bulk interval is resolved with bounded
descent. Inclusive upper endpoints are visited after their children, preserving
ordinal order. Cached counts, additive prefixes and cap boundaries are retained.

Browser work slices now use cancellable `MessageChannel` tasks when available,
removing the repeated 4 ms nested-timeout delay. Older environments retain the
cancellable timeout fallback. Progress DOM updates are limited to once every
80 ms instead of rebuilding the progress element after every work slice.
Elapsed time includes worker construction and the first slice.

A representative local **10-million-step lookup, 10 terms, base 5**, finishes in
approximately 2.5–2.8 seconds with a cold memo, and independently counting back
to its result is in the same range. Run both exact-result benchmarks with:

```sh
node scripts/benchmark-compare.cjs --ten-million
```

Three seconds is a performance target, **not a hard time limit or a guarantee
for all settings/hardware**. The number of actual steps does not uniquely
determine difficulty; for example the 11-term/base-4 10-million lookup remains
slower. No answer is approximated, no progress number is fabricated, and no
artificial delay is added to make fast cases take three seconds.

## Adjustable work rate and a 100-million-step benchmark

The Compare tab now has **Work rate ×** (0.25×–8×, default 1×). The value is
saved with the other settings and is read again before every foreground slice,
so it can be changed without cancelling/restarting a running calculation.

| Work rate | Normal slice work budget | Approximate slice deadline |
| --- | ---: | ---: |
| 0.25× | 2,000 subproblems | 2 ms |
| 1× | 8,000 subproblems | 8 ms |
| 2× | 16,000 subproblems | 16 ms |
| 4× | 32,000 subproblems | 32 ms |
| 8× | 64,000 subproblems | 64 ms |

The initial slice uses the existing smaller 2,500-subproblem budget, scaled by
the same multiplier. The deadline is checked periodically, not a hard preemption
limit. Higher values can reduce yield overhead but make interaction less
responsive. Optional background walk-share work keeps its original small budget.

This setting scales **CPU scheduling budgets**, not the answer, requested N,
base, term limit or displayed count. It does not guarantee an x-fold throughput
increase: an already CPU-bound calculation may see little benefit. The UI shows
the measured average accounted steps/s from the actual `countedSteps` and elapsed
time, without multiplying it by the work-rate setting. Hot engine helpers also
use lexical bindings to reduce repeated global-object lookup overhead.

Reproduce the exact hundred-million-step benchmark with:

```sh
node scripts/benchmark-compare.cjs --hundred-million
```

It uses start `1,1`, maximum terms **30**, base **3**, and a cold memo for each
operation. The +100,000,000 lookup and independent Start → Target count both
finish in milliseconds locally. Tests verify exactly 100,000,000 steps and the
same resulting sequence at 0.25×, 1×, 4× and 8×, with bounded internal work.

**Scope:** this benchmark uses the existing CNF combinatorial fast path. It is
not evidence that every higher-order 100-million-step case finishes in three
seconds, nor that the new multiplier makes the CPU eight times faster. Harder
inputs still use the exact fallback and may take longer. Some lower-term/base
configurations reach the `1,3` cap before 100 million steps; those continue to
report the real cap distance rather than pretending to complete the request.

## Large-term performance cliff and reproducible failures

The polynomial cutoff previously disabled bulk counting above 128 terms. It is
now 256 in general, with a bounded coefficient-cache budget. The base-2
below-ε₀ index additionally supports any term budget by saturating its
polynomial at the proven 378-term maximum (see below). At any valid
term limit a hereditary base-`base+1` index can directly count/select below ε₀
when it proves **all** indices in the requested interval fit the configured term budget.
Checking only the output length is incorrect: +100 million from `1,1` at base 3
needs a maximum preceding length of 183, even though its output is shorter.
The 129-term walk therefore must use the length-bounded algorithm and has a
different answer from the 200-term walk. No setting is rounded up.

The direct method retains BigInt arithmetic and declines non-fixed inputs,
the epsilon tower cutoff, ranks of 2,048 bits or more, and output materialization
above 65,536 terms. Unsupported cases retain the existing exact fallback.
Tests compare it with literal walks and, independently, length-bounded
polynomial counts for the full 100-million-step operation.

In a local engine-only measurement, +100 million at base 3 dropped from about
142 ms to 1 ms at 200 terms, and from 85 ms to below 1 ms at 1,000 terms.
These settings were already below three seconds on this machine; this is a
real optimization, **not a resolution of the outstanding higher-order target**.

To expose rather than hide difficult settings, run:

```sh
node scripts/benchmark-compare.cjs --hundred-million-matrix
```

This tests 129/200/1,000 terms at base 3, plus 10/base 5, 11/base 4 and
12/base 4, each with a three-second deadline including construction. It prints
PASS only when exactly 100 million steps complete within that deadline; a cap
or unfinished traversal is a MISS. Any MISS produces a nonzero exit status.
A deadline is cooperative and may overrun during a single expansion. The
matrix still misses harder higher-order cases; the requested universal
100-million-in-three-seconds target is **not yet met**. The confirmed slow case and the targeted compiled implementation are described below.

## Bounded hereditary digit counting

When both endpoints have canonical hereditary ranks below ε₀, Compare can
count even if some intermediate ranks exceed Maximum terms. Each base-`base+1`
digit at position `i` has weight `1 + size(i)`, where `size(i)` is the size
of its hereditary representation. A digit DP counts only ranks whose weighted
sum fits the actual term budget. A sliding-window convolution handles each
coefficient range without iterating up to a potentially large base. Subtracting
two inclusive prefix totals gives the exact interval count; this also applies
to proven additive-prefix suffixes after maximizing the original target.

This is a count shortcut, not a general `+N` selector. It declines when an
endpoint is not a fixed hereditary forest, the interval reaches ε₀, the term
budget exceeds 10,000, or the digit-count × budget exceeds 250,000. Those
limits prevent unbounded synchronous memory/CPU work; declined cases retain the
exact fallback. The 2,048-bit rank and output safeguards still apply. This is
not a universal instant guarantee, even when the answer is at most `1e33` or
Base is less than Maximum terms.

For an engine-only example, construct a target with unrestricted hereditary
rank `10^33 + 2`, and use the target's own term count as Maximum terms. The
prior untruncated shortcut cannot be used because intermediate points exceed
that budget. Local cold runs of `node scripts/benchmark-compare-bounded.cjs`
completed the exact bounded counts for bases 3, 4, 7, 31 and 63 in milliseconds;
timings exclude browser rendering and vary by device. Tests compare small cases
with brute-force forests and the independent CNF polynomial, and compare these
larger cases with a separate coefficient-by-coefficient digit DP.

## Exact base-2 counts for larger term budgets

The base-2 hereditary index's first excluded tower has index `3^27`. All
forests below that tower correspond to the 27 ternary digits of a smaller
integer. Their largest possible word has 378 terms, reached when every digit
is 2. Thus a term budget above 378 cannot add any fixed forest below the tower.
The polynomial counter can cap that portion's internal budget at 378 rather
than falling off the previous 256-term cutoff; it still honors smaller budgets.
At base 2, the tower and ε₀ maximize to `1,3`, so a successful count uses
`1,3` as the actual landing point, not ε₀. With at least 378 terms the complete
`1,1 → 1,3` count is `3^27 − 2 = 7,625,597,484,985`. For smaller budgets
it is computed by the bounded polynomial, not by using that saturated total.

This is an algorithmic shortcut for base-2 budgets, not a table of individual
answers. A count to a later endpoint may reuse the calculated `1,3` prefix;
it must still compute the rest. An independent ternary digit coefficient DP
checks budgets from 200 to 1,000,000, while separate tests compare open and
closed intervals against an unsaturated polynomial and verify the literal
successor at the boundary. Other bases and higher-order intervals still have
limits and can take a long time. No universal instant answer is guaranteed.

## Confirmed case: 1,1 → 1,3, 15 terms, base 3

The user confirmed these exact settings. This is a **full higher-order count**,
not the earlier easy +100-million CNF lookup. The optional freestanding C/WASM
kernel handles that count without changing the start, target, base, terms,
requested progress, or work-rate setting. Its source, build instructions and
bounded-memory/exactness details are in [`native/README.md`](../native/README.md).

The exact totals for `1,1 → 1,3` at base 3 with **13, 14 and 15** terms are
now shipped as precomputed milestones: 81,367,755; 550,653,803; and
3,784,390,156, respectively. They were generated by the existing checked WASM
interval counter, without using the lookup itself. Run
`node scripts/verify-compare-milestones.cjs` to recompute all three (the
15-term calculation can take over a minute). The kernel has separately been
checked against the JS counter on smaller full ranges and sampled 15-term
intervals; those checks are not an independent full re-verification of these
large totals. A later target may reuse a matching exact milestone as a prefix
and calculate the remaining interval, which can still take a long time. The
table is not used for other starts, bases, term limits, or as the `1,4` total.

The following historical local run shows the **raw kernel without the
precomputed milestone**, through the UI slice wrapper at **1×**:

| Measurement | Result |
| --- | ---: |
| Exact full count | **3,784,390,156 steps** |
| First 100 million | **3.41 s** |
| Complete count, including worker construction and scheduling yields | **77.11 s** |
| Whole-run average | **49,074,762 steps/s** |
| Average time per 100 million | **2.04 s** |

An engine-only full run took 73.88 s. For comparison, the original JS path
accounted for 2,666,614 steps in a separate three-second cold run. These are
local measurements, not universal guarantees. The first 100 million still
slightly missed a strict three-second deadline, although the whole-run average
exceeded the requested 33.3 million steps/s. The full count itself is **not** a
three-second operation.

```sh
node scripts/benchmark-compare-15.cjs            # instant milestone lookup
node scripts/benchmark-compare-15.cjs --js       # no milestone, JS, 3 s
node scripts/benchmark-compare-15.cjs --raw      # no milestone, WASM, 3 s
node scripts/benchmark-compare-15.cjs --raw --full # no milestone, full kernel run
```

For uncached eligible settings, the module preloads automatically from a relative URL on static hosting. A job
started before loading completes upgrades on its next slice without decreasing
accounted progress. The progress display identifies the **compiled engine** or
**JavaScript engine**, so a failed asset load is not mistaken for acceleration.
Reload the updated page to pick up the new script and runtime asset. Browsers
without the required WASM features retain exact JS functionality.

Kernel tests compare full counts with the original JS path across bases 2/3
and term budgets through 11, plus the independently verified 12-term total
12,254,592; compare sampled 15-term higher-order intervals including open
boundaries; and check FS terms against the original raw Y engine. They also
cover concurrent instances, deadlines, cancellation, live speed changes,
late-loading upgrades, loading failures and checked-failure fallback. The
full 15-term benchmark asserts the final result without adding a 77-second
wall-clock requirement to every correctness test run.

## Historical: walk ceiling raised to 1,4

At that stage, the walk and Compare ceiling was **`1,4`** (it has since been raised to `1,10`). `1,3` remains an intermediate
milestone: +1 continues above it and wraps to `1,1` only after `1,4`. Validation,
maximization, +N cap results, full-walk-share denominators, tooltips, page title,
and progress bars use the new ceiling. LNGI progress is rescaled from values
2–5, so `1,3` is approximately 66.67% and `1,4` is 100%; ordinal progress is
still distinct from exact step share.

The 1-Y pure-array FS domain and compiled counter have **not** been widened.
The compiled implementation continues to support the explicit `1,1 → 1,3`
subrange; it must never return that total for a full `1,1 → 1,4` request.
Higher-dimensional sequences above `1,3` use the exact incremental JS counter,
now with general-dimensional batching where supported (see below), and retain
the original raw Y engine as fallback. The earlier 15-term/base-3 throughput measurements
therefore apply only to the old `1,3` endpoint, not the larger `1,4` count.
Large counts in the new range may be substantially slower.

`tests/compare-cap.test.cjs` checks the new range against literal +1 walks with
the optimized FS engine disabled, validates higher-dimensional FS terms against
`Y_Sequence.fs`, and covers crossing `1,3`, reaching/exceeding `1,4`, wraparound,
large-N ordered selection, progress, full-walk-share caching and kernel dispatch.


## Faster higher-dimensional comparisons above 1,3

`compare-higher.js` batches the general Y engine's canonical FS terms in one
expansion rather than rebuilding the same mountain separately for each base
term. It reuses the mountain already built for root selection, retains a
bounded private shared-prefix node arena with immutable restoration descriptors,
and stops after the required output prefix is known. Raw validation prefixes
and +N selection use the same path. General terminal bounds require just the
first copied column; a final unit difference often needs no mountain at all.

This is a **JavaScript** optimization of the higher-dimensional rules, not a
widening of the old 1-Y/WASM kernel. It preserves row/dimension ancestry and does
not apply the 1-Y skipped-tower convention above `1,3`. Inputs outside the
bounded optimized domain (up to 128 input columns and 32 useful expansion copies), unsafe
integer reconstruction, or the 100,000-cell expansion budget decline to the
original raw path. Public step counts remain exact BigInt. Cancellation,
work-rate scheduling, the `1,4` ceiling, and truthful progress are unchanged.
The running count UI identifies the eligible path as **batched JavaScript engine**.

Reproduce with actual UI slices and event-loop yields at **1×**, base **3**:

```sh
node scripts/benchmark-compare-higher.cjs
node scripts/benchmark-compare-higher.cjs --reference
node scripts/benchmark-compare-higher.cjs --advance
node scripts/benchmark-compare-higher.cjs --reference --advance
```

Representative local measurements, each using a fresh DP memo:

| Operation | Raw higher-dimensional reference | Batched |
| --- | ---: | ---: |
| `1,3 → 1,4`, 8 terms, three-second counting window | 313,358 steps/s | **1,750,889 steps/s** |
| `1,3 → 1,4`, 10 terms, three-second counting window | 230,534 steps/s | **1,090,966 steps/s** |
| `1,3,2 → 1,4`, 15 terms, three-second counting window | 1,467,683 steps/s | **1,515,584 steps/s** |
| `1,3 + 1,000,000`, 8 terms | 3,062 ms | **785 ms** |
| `1,3 + 1,000,000`, 10 terms | 4,801 ms | **963 ms** |
| `1,3,2 + 1,000,000`, 15 terms | 1,052 ms | **855 ms** |

The million-step results were independently reproduced with the raw reference
path, and count-backs assert exactly 1,000,000 steps. The three-second counting
windows remain unfinished full `1,4` comparisons; their reported progress is a
proven accounted-step lower bound, not a full-result claim. The 15-term example
spends much of its early work in additive subranges already covered by the 1-Y
optimizations, so its improvement is smaller. These are measured rates, **not a
guarantee for every sequence, device or one-second interval**; some cold runs
still slightly exceed one second for a million-step lookup.

Tests compare thousands of raw/canonical prefix batches against unchanged
`Y_Sequence.fs`, terminal bounds against full untruncated raw expansions, and
full higher-dimensional counts across bases and term budgets. They also cover
private-cache isolation, caller mutation, fallback after unsafe reconstruction,
large exact jumps/count-backs, and browser script ordering.


## High bases above 1,3

For bounded output prefixes, the higher-dimensional engine now computes only
copies that can affect that prefix, rather than expanding to the configured
base. Safe-integer bases above 32 can therefore use the batched path when the
useful-copy budget fits. Tail-bound queries need only the first copied column.
The original base is still used for base-th endpoint exclusion: this does **not**
clamp the base or change the maximum term length. Unbounded expansions that
exceed the copy budget still decline to the reference implementation.

Wide penultimate-column intervals are split into ordered blocks of 32 values,
so the existing exact terminal-sum shortcut can handle them instead of building
one FS frame per predecessor. Open boundaries, ordered +N selection, BigInt
counts, deadlines and cancellation retain their existing semantics.

Reproduce against the previous batched implementation (`14936d8`):

```sh
node scripts/benchmark-compare-high-base.cjs --previous
node scripts/benchmark-compare-high-base.cjs
node scripts/benchmark-compare-high-base.cjs --previous --advance
node scripts/benchmark-compare-high-base.cjs --advance
```

Local three-second count windows, all starting at `1,3`, targeting `1,4`, at
1× work rate with UI slices/yields and a fresh DP memo:

| Maximum terms / base | Previous steps/s | Optimized steps/s |
| --- | ---: | ---: |
| 8 / 16 | 1,204,902 | 1,254,528 |
| 8 / 64 | 492,487 | **1,733,071** |
| 15 / 100 | 868,725 | 880,665 |

These are unfinished count windows, not completed `1,4` totals. The strongest
measured gain here is **3.5× at 8 terms/base 64**. At the same settings,
+1,000,000 improved from 1,823 ms to 722 ms, and a cold count-back improved
from 1,705 ms to 813 ms. Both return exactly 1,000,000 steps with endpoint
`1,3,7,14,27,50,33,3`.

The 15-term/base-100 case spends much of this workload in lower/additive
subranges and shows **no reliable improvement**: its million-step operation
retains 403,049 internal subproblems, and the optimized cold run was slower
(1,408 ms versus 1,006 ms). Timing depends on warm-up and hardware; this change
does not promise a speedup for every base greater than the length, nor
100 million steps in three seconds.

`tests/compare-high-base.test.cjs` compares bounded prefixes with full original
raw FS at bases 16, 33 and 64; checks real-base endpoint exclusion through base
1,000,000,000; compares full counts and independent million-step count-backs;
and exercises ordered block selection, open intervals, deadlines and progress.


## Saturated terms and the 10-billion-steps/s target

Two new exact shortcuts target repeated/maxed terms:

1. **Y saturated final columns:** once a Y sequence reaches Maximum terms,
   descend the bounded FS partition from the Y-only `1,6` cap to prove the
   integer run containing its final value. Respect **all ancestor base-th
   endpoints**, not only the local standardness bound. Count or select any
   requested portion of that run in one BigInt batch, then resume ordinary
   Y advancement for carries and non-saturated sequences. No omega-Y totals
   are reused for the filtered Y walk.
2. **Unit-parent FS copies in JS and WASM:** when the final value is one above
   its nearest smaller parent, decrementing it restores the root column.
   Repeat `[root value, intervening columns]` directly instead of building a
   mountain, detecting ancestry, and reconstructing every copied row. This
   applies to non-adjacent roots too. Retain the extra prefix column needed
   to preserve base-th endpoint exclusion under truncation.

Reproduce with the exact prior sources and binary (`8c53334`), no checkout or
settings changes. Normal runs stop unfinished cases after three seconds:

```sh
node scripts/benchmark-compare-saturated.cjs --previous
node scripts/benchmark-compare-saturated.cjs
# Full original supplied operation, with exact final-count assertion:
node scripts/benchmark-compare-saturated.cjs --previous --full-kernel
node scripts/benchmark-compare-saturated.cjs --full-kernel
```

All measurements include worker construction/validation, use 1× UI-sized
slices with event-loop yields, and report actual proven steps rather than
internal node visits. Fresh operation-local memos are used. Local measurements:

| Workload | Before | Optimized |
| --- | ---: | ---: |
| Original `1,1 → 1,3`, 15 terms/Base 3, first 100M (full run) | 3,441 ms | **2,528 ms** |
| Same full exact 3,784,390,156-step count | 77,968 ms | **69,153 ms** |
| Same whole-run average | 48.54 million/s | **54.72 million/s** |
| Ordinary `1,3 → 1,4`, 8 terms/Base 64, 3s window | 1.964 million/s | **2.170 million/s** |
| Y `1,3 → 1,4`, 5 terms/Base 3, exact 1,636 steps | 400 ms / 3,350 probes | **87 ms / 467 probes** |
| Y `1,3 → 1,4`, 8 terms/Base 64, 3s window | 3,180/s | **8,750/s** |

The ordinary higher and Y eight-term windows are **unfinished**, not full
`1,4` totals. Short/cold timings vary considerably with warm-up and hardware.
The full-kernel measurements are separate historical full runs, not extrapolated windows. The current optimized benchmark now uses the precomputed milestone for that count.

### Where the 10-billion target is actually exceeded

A real saturated **15-term/Base-64 Y** interval is derived from full raw
`Y_Sequence.fs('1,4',12)` with its final value plus one appended:

```text
1,3,10,37,151,674,3263,17007,94828,562595,3535027,23430840,163254885,1192059223,1192059224
```

The independently expanded raw next-column bound is **9,097,183,602**. Advancing
exactly **7,000,000,000** steps changes only the final value to **8,192,059,224**,
which remains below that bound and fixed under the configured Base. The
optimized worker resolves the actual 7-billion-step interval in **one batch**.
One local run measured **12.27 ms** for +7 billion (~570 billion steps/s) and
**18.65 ms** for a fresh count-back (~375 billion steps/s). Before optimization,
the same operations were still unfinished after three seconds, with only
341 / 353 steps resolved; no prior full-completion time is claimed.

**This meets 10 billion steps/s only for suitable saturated integer runs.** It
does not make every sequence, every carry, the full 15-term/Base-3 kernel, or
the full `1,4` / Y `1,6` walks run at that rate. Displayed progress increases by
the number of *proven* skipped steps, never by a speed multiplier. Settings,
exact BigInt counts, cancellation, fallback and all existing caps are unchanged.

`tests/compare-saturated.test.cjs` checks raw FS identities in multiple
dimensions and at non-adjacent roots, WASM parity, truncation markers, ancestor
cutoffs (including the regression `1,3,4,7,8` whose true run ends at 11, not
17), arbitrary starts, partial skips, carries, deadlines, and the independently
bounded seven-billion-step advance/count-back. The full benchmark separately
asserts the original kernel's exact total.

## Faster repeated complex advances and count-backs

A completed +N advance now records its actual endpoint and exact number of
steps in the existing per-settings interval cache. A repeated request with the
same start and step count returns that endpoint without redoing the traversal;
a count back from the same start also reuses the completed interval. A
completed count similarly supports a later +N lookup for its known step count.
For a known cap, an over-cap request reports the actual previously proven
steps-to-cap, not the larger requested amount. Partial and cancelled jobs are
not recorded. Entries remain scoped to the exact base and term limit and are
not shared with Y Compare or across reloads.

`node scripts/benchmark-compare-reuse.cjs` checks the real million-step
`1,3` advance at 10 terms / base 3 and a fresh independent count-back. One
local engine-only run measured 873 ms for the cold advance and 758 ms for the
cold count-back, versus 0.17 ms for a repeated advance and 1.16 ms for the
warm count-back. This is **more than 10× for those warm queries**, not for the
first computation or arbitrary unrelated sequences. The measured UI rate
includes proven cached steps; it is not a physical iteration rate. Timings
exclude DOM rendering and vary with device.

Complex higher-dimensional mountain construction also reuses reference links
for unchanged cached prefix columns, with a full rebuild when links are
incomplete. In an alternating local cold-count experiment the final runs were
about 754 ms before versus 670 ms after for the same million-step result, not
10×. Raw fundamental-sequence and interleaving tests check the optimization.
Both optimizations preserve exact counts and fallback behavior; there is no
general 10× guarantee for complex cold calculations.

## Reusing connected completed intervals

In addition to extending a completed prefix, Compare can now add and subtract
completed exact intervals to connect different starts and targets. For example,
if `A → B` and `A → C` are cached, `B → C` is their difference; if `A → B`
and `B → C` are cached, `A → C` is their sum. This works for any base and
term limit when the necessary completed intervals are in the same settings
cache. Direct results are recorded too. Only a previously reached endpoint
is treated as fixed before maximization; a target that was merely typed as a
non-fixed start is not assumed reachable. Partial or cancelled work is never
used. The graph is bounded by the existing 32-entry cache and is not persisted
across reloads.

For example, at 10 terms / base 11, completed counts from `1,3` to `1,3,2`
and from `1,3` to `1,3,4` let a later `1,3,2 → 1,3,4` return the exact
1,240,268-step difference with no new traversal. The first counts are not
free: a cold high-base count to `1,3,4` was roughly 0.7 seconds locally.
There is **no guarantee** that an arbitrary first query at a high base, or a
query whose endpoints are not connected by cached intervals, completes
instantly. Test coverage checks independent cold counts, cross-origin chains,
settings isolation, skipped endpoints, and partial jobs.

## Reusing completed intervals above 1,3

`num_to_lngi`/`ntl` is a time-to-sequence mapping, not a step counter.
`get_time` maps elapsed milliseconds to a logarithmic number; `ntl` extracts
binary-sized portions and asks `Y_Sequence.fs` for selected fundamental
sequences. It constructs one representation directly, without visiting every
intermediate +1 sequence. The mathematical mapping has infinitely many
ordinals before certain limit points; the JavaScript implementation is finite,
with floating-point precision and explicit length/step/value guards. Thus its
apparent rate cannot be used as an exact Compare steps-per-second factor.

For exact Compare, completed Start → Target counts are now retained in a
bounded, per-settings cache. A later count with the same start, base and term
limit reuses the largest completed effective target no greater than the new
effective target, and counts only the remaining interval. Counts add exactly
because the effective target is the maximized endpoint; skipped user targets
use that actual endpoint, not the typed one. Only finished results are cached;
partial or cancelled jobs are not. Cached steps are included in progress as an
already-proven lower bound. The old exact tree, cap and optional compiled kernel
are unchanged. The cache holds at most 32 results per existing engine memo and
is discarded with it. The cache is also used for exact completed +N endpoints
as described below; it is not shared with Y Compare.

One local run of `node scripts/benchmark-compare-prefix.cjs` produced:

| Warm comparison after 1,1 → 1,3 (10 terms, base 3) | Previous shared-DP-memo behavior | Completed-prefix reuse | Exact steps |
| --- | ---: | ---: | ---: |
| 1,1 → 1,3,1 | 213 ms / 63,788 subproblems | 1 ms / 0 subproblems | 300,703 |
| 1,1 → 1,3,4 (following the first comparison) | 611 ms / 113,119 subproblems | 385 ms / 49,401 subproblems | 862,863 |

The first comparison is calculated by the existing compiled kernel, which does
not fill the JavaScript DP memo; the baseline clones that same ordinary memo
without the new completed-prefix cache. These are warm sequential queries,
not cold comparisons. Results vary by hardware and cache history, and the
first calculation or an unrelated start does not get this shortcut. Some
queries already benefit from the old DP memo. The optimization cannot make all
higher-order counts instantaneous or guarantee the clock converter's apparent
rate. Regression tests check exact totals against fresh counts, including a
compiled-to-higher-order extension, incremental progress, skipped endpoints,
non-fixed starts, settings isolation and cancellation.

## 10^308-step direct index and Decimal rates

For a reproducible case, choose **Step Forward**, start `1,1`, steps `1e308`
(or `e308`), Maximum terms **30000**, Base **3**. The exact hereditary index
proves that all preceding indices need at most **26,812 terms**, before
materializing the **10,831-term** result. A fresh exact count back to that
result returns exactly `10^308` steps. The direct index's bit limit is
2,048 and its output cap is 65,536 terms; inputs outside the proof use the
existing exact fallback. Long canonical forests can be validated by a
successful hereditary rank, otherwise the original validator is used.

The direct proof now checks the maximum hereditary size over the actual
inclusive start-to-end interval when the stronger whole-prefix test fails.
It uses a digit DP with lower and upper bound flags: each digit contributes
its coefficient times the hereditary size of its exponent plus one. Endpoint
and adjacent digit choices cover all possible flag transitions, and the
largest weighted sum proves every visited word fits. This supports some
arbitrary starts and term budgets that the old prefix proof unnecessarily
rejected; it does not ignore oversized points inside the interval.

Direct hereditary counting also applies to a shared additive prefix: after
maximizing the actual target and checking the prefix is fixed, the counter
may remove that prefix, deduct its length from the term budget, and prove the
suffix interval with the same rank and size checks. For example, start
`1,3,1,1` and a suitable fixed target with prefix `1,3` can count ten billion
steps directly at bases 3, 4 and 7, even when the polynomial index's term
budget is exceeded. The prefix check is bounded to 64 terms; non-fixed
endpoints and intervals that fail the proof retain normal maximization and the
exact fallback. Literal walks across bases and a skipped-target regression
check the ancestor cutoff is not bypassed. This is an additional counting
shortcut, not a general direct `+N` rule for arbitrary shared prefixes.

Other verified `1,1` → `+1e308` examples include base 4 / 31,005 terms,
base 7 / 42,266 terms, base 15 / 89,872 terms and base 31 / 135,025 terms.
These budgets are the proven maximum sizes over the relevant prefix, not
minimum requirements for the bounded walk to succeed by other methods.
Outputs have 6,272, 16,832, 39,731 and 53,444 terms respectively. At base 63
the corresponding output exceeds 65,536 terms, so it is not directly
materialized. The shortcut does not apply across the epsilon cutoff (for
example, `1,1` + `1e308` at base 2), and a smaller term budget can alter
the walk or reach the cap before the requested step. Such cases may still be
slow on the exact fallback; no universal `1e308`-step rate is guaranteed.

Step input also accepts ordinary whole-number scientific notation such as
`1.25e3` and `1e308`. It parses the original decimal digits into BigInt
exactly, without rounding through a Number or Decimal. Decimal is used to
format the **measured** rate, which may exceed Number's range; `≈` denotes
its approximate display. This is the average number of **accounted steps**
per elapsed second, including proven bulk skips, not 10^308 physical
operations per second. The rate is never fabricated or multiplied by the work
rate. Scientific exponents above 4096, fractional steps, and repeated-e step
notation are rejected rather than silently rounded or allocated without bound.

Reproduce the engine-only measurement (worker construction and validation
included, DOM rendering excluded) with:

```sh
node scripts/benchmark-compare-exp308.cjs
```

One local run measured 8.4 ms for the jump (≈1.19e310 accounted steps/s) and
14.2 ms for a fresh count back (≈7.03e309 accounted steps/s). These timings are
not guarantees; hardware, rendering and inputs matter. With different limits,
bases, higher sequences such as `1,3,4`, Y Compare, or an interval that
crosses ε₀, the proof may not apply and the exact fallback may be slow or hit
the real cap. Default 10-term settings do not become 30,000 terms implicitly.
`tests/compare-exp308.test.cjs` independently evaluates the resulting
preorder forest at base 4, checks the count back, proof boundary, validation,
cap, exact parsing and rate display.

### Y Compare ceiling and completed intervals (2026-12-04)

Y Compare now has a `1,10` ceiling; Y Analyzer explicitly retains `1,6`.
A separate, bounded Y-only cache stores completed exact intervals keyed by
ceiling, Maximum terms and Base. Reuse follows directed completed edges, never
subtracts merging paths (arbitrary starts can be non-fixed), and does not
record partial/cancelled work. Two-term walks also batch consecutive integers.
The prior `1,6` measurements above describe the earlier implementation.

Run `node scripts/benchmark-y-reuse.cjs` to compare a cold exact count with a
repeat and an exact step-forward reuse. On one run of `1,3 → 1,4`, 5 terms,
Base 3, all returned 1,636 steps: the cold count took 129 ms / 467 probes,
while the repeated count took 0.173 ms / 1 probe and the cached step-forward
0.247 ms / 1 probe. Timings vary. This accelerates already-proven intervals,
not all cold calculations, and does not guarantee normal progress's speed.
The displayed accounted steps/s includes exact bulk skips and cache hits.

### Normal Compare and Analyzer ceiling raised to 1,10 (2026-12-04)

The ordinary Compare and Analyzer +1 walks now continue through `1,4` and
stop at `1,10`; the next Analyzer +1 wraps to `1,1`. Compare's full-walk share
and the search progress bar use `1,10` as their endpoint. This changes the
progress percentages: `1,4` is now one third of the numeric progress range,
not 100%. The timeline mapping is unchanged. Y Analyzer still has a separate
`1,6` ceiling. The 1-Y compiled kernel and known `1,3` milestones remain
restricted to their proven subdomain and are never treated as a full `1,10`
total. Cold large walks can still require substantial time.

Tests compare complete small-limit walks to an independent raw-FS reference
rooted at `1,10`, check advancement, wrapping, and the new share denominator,
and compare higher-dimensional batch expansions against the raw FS engine at
newly supported roots. Historical measurements above retain their original
endpoints and do not claim to measure full walks to `1,10`.

### Later Y Analyzer ceiling update

Y Analyzer now shares Y Compare's `1,10` ceiling. References above to the
Analyzer retaining `1,6` describe the behavior at the time of those measurements.
