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
