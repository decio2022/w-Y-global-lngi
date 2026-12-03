# Exact 1,1 → 1,3 WebAssembly counter

The application ceiling is now **1,4**. This kernel remains limited to the
explicit **1,3 endpoint**; it does not accelerate the newly allowed range.

`compare-count.c` is the source of the checked-in, approximately 16 KB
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

Production dispatch is deliberately limited to **full `1,1 → 1,3` counts**, term
budgets **10–15**, and bases **2 or 3**. Other cases, including +N selection,
continue using the existing engine. Independent instances isolate concurrent
jobs. Each instance reserves about **65 MiB** of bounded linear memory, mostly
for a fixed-capacity memo and DFS stack; there is no growing heap or allocator.

All counts use checked unsigned integers below `2^63`, exposed as JS `BigInt`.
Integer overflow or a resource/domain failure restarts with the exact arbitrary-
precision JS implementation, preserving the previously proven progress lower
bound. The wrapper advances in at most 4,096-node chunks, checking the scheduler's
deadline between chunks; cancel and live work-rate changes remain responsive.
A count begun before the module finishes loading upgrades on a subsequent slice.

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
```

The default benchmark runs the user's unchanged settings for three seconds and
reports whatever it actually accounted for. `--full` runs through the actual UI
slice/deadline wrapper with event-loop yields, asserts the full result
`3,784,390,156`, and reports both the first-100-million time and whole-run average.
It does not embed this expected result in the runtime counter.

On a representative local full run, the first 100 million took **3.4 seconds**;
the complete count took **77.1 seconds**, averaging **49.1 million steps/s**
(about **2.0 seconds per 100 million**). Initial and later tree intervals have
different costs; neither a flat instantaneous rate nor identical performance on
other hardware is promised. This is not a three-second full-count claim.
