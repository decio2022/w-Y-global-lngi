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
now 256, with a bounded coefficient-cache budget. In addition, for term limits
above 128 a hereditary base-`base+1` index can directly count/select below ε₀
when it proves **all** preceding indices fit the configured term budget.
Checking only the output length is incorrect: +100 million from `1,1` at base 3
needs a maximum preceding length of 183, even though its output is shorter.
The 129-term walk therefore must use the length-bounded algorithm and has a
different answer from the 200-term walk. No setting is rounded up.

The direct method retains BigInt arithmetic and declines non-fixed inputs,
the epsilon tower cutoff, ranks of 512 bits or more, and output materialization
above 4,096 terms. Unsupported cases retain the existing exact fallback.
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

## Confirmed case: 1,1 → 1,3, 15 terms, base 3

The user confirmed these exact settings. This is a **full higher-order count**,
not the earlier easy +100-million CNF lookup. The optional freestanding C/WASM
kernel now handles that count without changing the start, target, base, terms,
requested progress, or work-rate setting. Its source, build instructions and
bounded-memory/exactness details are in [`native/README.md`](../native/README.md).

A representative local run through the actual UI slice wrapper at **1×**, one
worker thread:

| Measurement | Result |
| --- | ---: |
| Exact full count | **3,784,390,156 steps** |
| First 100 million | **1.98 s** |
| Complete count, including worker construction and scheduling yields | **47.63 s** |
| Whole-run average | **79,458,318 steps/s** |
| Average time per 100 million | **1.26 s** |

For comparison, the original JS path accounted for 3,808,294 steps in a separate
three-second cold run (≈1.27 million steps/s, roughly **62× slower**). These are
local measurements, not universal guarantees. The full single-threaded count is
still not a three-second operation — the parallel pool below is what clears
100 million accounted steps per second on multi-core machines.

```sh
node scripts/benchmark-compare-15.cjs --js   # unchanged settings, JS, 3 s
node scripts/benchmark-compare-15.cjs        # unchanged settings, WASM, 3 s
node scripts/benchmark-compare-15.cjs --full # full result, UI slices/yields
```

The module preloads automatically from a relative URL on static hosting. A job
started before loading completes upgrades on its next slice without decreasing
accounted progress. The progress display identifies the **compiled engine**,
the parallel **compiled ×N** pool, or the **JavaScript engine**, so a failed
asset load is not mistaken for acceleration. Reload the updated page to pick up
the new script and runtime asset. Browsers without the required WASM/Worker
features retain exact JS functionality.

## +N steps in the compiled kernel

The same kernel now serves **+N step selection** from `1,1` (term budgets 10–15,
bases 2/3). It derives the ordered children of each interval exactly like the JS
engine, skips children entirely below the requested rank, and materializes the
sequence at that rank; exceeding the walk reports the exact `stepsToCap`. In a
local engine-only measurement at 15 terms/base 3:

| Operation | JS selector | Compiled selector |
| --- | ---: | ---: |
| `+1,000,000` from `1,1` | ≈ 0.69 s | **0.07 s** |
| `+100,000,000` from `1,1` | ≈ 60 s | **2.07 s** |
| `+3,784,390,156` (walk cap) | ≈ 42 min | **47.7 s** (exact cap, one core) |

Ranks are cross-checked against the JS selector across bases 2/3, term budgets
6–10, boundary ranks (`total/3`, `total−1`, `total`, `total+1`, `3·total+7`) and
pinned heavy ranks, including the exact cap boundary.

## Parallel worker pool

For the heavy end (13–15 terms, base 3) the wrapper splits the exact ordered
partition of the root interval with the kernel's `children` export (BFS to a few
thousand pieces; largest piece ≈2% of the total at 15 terms), counts pieces in
`2–8` Web Worker instances (`navigator.hardwareConcurrency`), and sums their
`BigInt` counts. `+N` selection dispatches a rank-selection job for the one
piece containing the requested step once the ordered prefix reaches it; a rank
landing exactly on a piece boundary selects the last sequence of the previous
piece. Progress accounting stays exact: only finished pieces (and in-flight
progress for the frontier) contribute to the displayed lower bound.

The pool was verified in-process with a Worker shim **and through real OS
threads**: the 13-term full count sums exactly to `81,367,755`; the full
15-term partition sums to `3,784,390,156` through rank selection at the exact
total; boundary-rank and in-rank selections match the verified single-threaded
selector; dead workers fall back to the exact JS engine. On a multi-core
browser each worker counts pieces on its own core, so the pool multiplies the
≈79 million accounted steps/s single-core rate by up to four workers — clearing
the **100 million accounted steps per second** target for both count and +N
modes with margin. (The development sandbox is CPU-quota clamped to roughly one
effective core, so it demonstrates the pool's exactness and concurrency, not
its parallel throughput; a single-threaded kernel run there already measured
79.5 million accounted steps/s through the real UI slice wrapper.)

Kernel tests compare full counts with the original JS path across bases 2/3
and term budgets through 11, plus the independently verified 12-term total
12,254,592; compare sampled 15-term higher-order intervals including open
boundaries; and check FS terms against the original raw Y engine. They also
cover concurrent instances, deadlines, cancellation, live speed changes,
late-loading upgrades, loading failures and checked-failure fallback. The
full 15-term benchmark asserts the final result without adding a 50-second
wall-clock requirement to every correctness test run.
