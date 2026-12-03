# Exact full-walk WebAssembly counter

`compare-count.c` is the source of the checked-in, approximately 28 KB
`compare-count.wasm` runtime asset. It has **no imports** and performs no network,
clock, file or other I/O. It is a C implementation of the existing exact
FS-interval partition, not an approximation or a stored answer table.

## Build

The reproducible build used Zig **0.17.1** as a freestanding C compiler:

```sh
python3 -m pip install ziglang==0.17.1
ZIG=/path/to/zig node scripts/build-compare-kernel.cjs
```

The Python package's `ziglang/zig` executable can be used directly. No compiler
or package installation is needed to run the website. The binary is checked
in because static hosting has no build step. SIMD/bulk-memory support is
optional from the application's perspective: unavailable WebAssembly features,
a missing asset, or failed compilation leave the original JS engine working.

## Dispatch and exactness

Production dispatch is deliberately limited to endpoints the kernel has been
verified on: **full `1,1 → 1,3` counts** and **+N step selection from `1,1`**
(the +N walk ends at the same `1,3` cap), term budgets **10–15**, and bases
**2 or 3**. Other endpoints, other start sequences, and other +N selections
keep the exact JS engine. Independent instances isolate concurrent jobs. Each
instance reserves about **65 MiB** of bounded linear memory, mostly for a
fixed-capacity memo and DFS stack; there is no growing heap or allocator.

All counts use checked unsigned integers below `2^63`, exposed as JS `BigInt`.
Integer overflow or a resource/domain failure restarts with the exact arbitrary-
precision JS implementation, preserving the previously proven progress lower
bound. The wrapper advances in at most 4,096-node chunks, checking the scheduler's
deadline between chunks; cancel and live work-rate changes remain responsive.
A count begun before the module finishes loading upgrades on a subsequent slice.

## +N selection and the ordered partition

The kernel grafts a selection engine onto the counting core. `init_advance`
consumes a rank (a checked `i64`, i.e. at most `2^63−1` steps); `advance_step`
derives the ordered children of the current interval exactly like the JS
engine's prepare ordering, fully counts (or early-aborts) each child whose
count lies below the remaining rank, and descends in place. `advance_out`
materializes the requested sequence; the cap case reports the exact
`stepsToCap` distance instead of pretending the request completed.

The same child derivation backs `children`/`childlo`/`childhi`/`childincl`,
which emit the exact ordered partition of an interval. The JS wrapper uses it
to split the full walk into ordered pieces for a **worker pool**: each worker
instance counts pieces independently and the main thread sums the `BigInt`
counts — exact regardless of worker count or completion order. `+N` selection
dispatches a rank-selection job for the single piece containing the requested
step once the ordered prefix reaches it; a rank landing exactly on a piece
boundary selects the last sequence of the previous piece. Any worker failure
disposes the pool and restarts with the exact JS engine.

The implementation preserves the raw skipped-tower ancestry test separately
from the canonical difference mountain. Using the mountain's shortcut parent
links for that test is **not equivalent** and changes counts.

The compiled kernel uses flat buffers, reuses the unchanged mountain prefix,
avoids copying inactive prefix columns during FS expansion, normalizes additive
prefixes, sums terminal ranges exactly, and memoizes completed normalized
intervals with full-key equality checks. Hash collisions never reuse a different
interval's count. Small diagnostic FS exports support raw-engine oracle tests.

## Verify

```sh
node --test tests/*.test.cjs
node scripts/benchmark-compare-15.cjs --js
node scripts/benchmark-compare-15.cjs
node scripts/benchmark-compare-15.cjs --full
node scripts/probe-advance.cjs 100000000 15 3
node scripts/probe-advance.cjs 100000000 15 3 --pool
```

The default benchmark runs the user's unchanged settings for three seconds and
reports whatever it actually accounted for. `--full` runs through the actual UI
slice/deadline wrapper with event-loop yields, asserts the full result
`3,784,390,156`, and reports both the first-100-million time and whole-run average.
It does not embed this expected result in the runtime counter.

On a representative local full run (single worker thread, through the actual
UI slice wrapper), the first 100 million took **1.98 seconds**; the complete
count took **47.6 seconds**, averaging **79.5 million steps/s** (about
**1.26 seconds per 100 million**). The worker pool multiplies the per-core rate
by the number of cores the browser offers (2–8 workers), so the full count
runs at well over 100 million accounted steps/s on typical multi-core
machines; the +100-million selection finishes in about a second on one core.
Initial and later tree intervals have different costs; neither a flat
instantaneous rate nor identical performance on other hardware is promised.
