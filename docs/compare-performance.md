# Exact bulk comparison

Both **Start → Target** and **Start + N steps** use a size-generating-function
index for intervals up to ε₀ (`1,2,4`). It also accelerates those intervals
inside higher-order searches. Counts remain `BigInt`, including all intermediate
arithmetic; there is no sampling or floating-point approximation.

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
The shortcut currently supports remaining term budgets up to 128; tiny leaf
intervals keep their cheaper constant-time calculation. Higher-order intervals
and larger budgets retain the exact, incremental FS-tree fallback. **This is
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
