# break_eternity integration (clock phase)

The site vendors the browser build of **break_eternity.js 2.2.2**, loaded
before application scripts. Its MIT license is in
`vendor/break_eternity.LICENSE`; the build is from the npm package. It runs
locally without a CDN or installation step.

The live simulated clock now keeps elapsed time, time multiplier, and offset
in `Decimal`. `get_time_decimal` and `get_time_inv_decimal` perform the
logarithmic conversion without first coercing enormous durations to native
numbers, and `ntl` / `num_to_lngi` use Decimal for the fractional
calculation. Existing `get_time` and `get_time_inv` remain Number-returning
adapters for legacy callers (and can still overflow). Normal milestone output
remains compatible within Decimal's precision.

Time Speed and Time Offset accept ordinary decimal values, scientific notation
such as `1e1000`, and repeated-e notation such as `ee1000`; offsets may be
negative, speed may not. Invalid text is marked with `aria-invalid` and leaves
the last valid value in effect. At large magnitudes, elapsed time is shown as
an approximate number of years, not `Infinity`. Search dates beyond JavaScript
Date's range show an approximate Decimal duration instead of `Invalid Date`.
Time-to-sequence conversion uses the existing fundamental-sequence rules; it
still cannot produce arbitrary-sized sequence terms safely. Automatic mountain
sync pauses when the clock's LNGI value exceeds 1000 to avoid generating a
potentially unbounded mountain.

## Migration status and limitations

**The entire website has not yet been migrated.** The ordinal converter,
Compare, Y Compare, Analyzer and mountain visualizer still use native integer
and `BigInt` algorithms, including their existing caps and safe-integer
validation. The Search input now explicitly rejects unsafe sequence terms
instead of silently rounding them. BigInt steps remain exact. Date, array
indices, DOM coordinates, and UI work budgets also still use native numbers.
The existing time/display compatibility adapters can return `Infinity` when
called with a value beyond Number's range. Sequence terms still do not accept
layered notation. Compare step inputs accept integer scientific notation such
as `1e308` exactly (but not repeated-e notation); Decimal formats measured
rates while the underlying count remains BigInt. The 10^308 fast path is
restricted to proven below-ε₀ cases and does not speed up arbitrary
higher-order Compare calculations.

Decimal is a layered, approximate representation, not an exact arbitrary-
precision integer type. At sufficiently large magnitudes, a small change can
be below its representable precision. Replacing integer operators in the FS
algorithms with Decimal operators requires a separate migration of comparisons,
loop bounds, array indexing, serialization and the WASM kernel; replacing
BigInt counts would also change exact answers. Those changes are not silently
simulated by converting values to Number.

Run the regression tests with:

```sh
node --test tests/*.test.cjs
```

The exact generating-function shortcut for the normal Compare count from
short starting sequences to `1,2,4` supports up to 1,000 terms. It does not
cover higher-order targets such as `1,3` at base 3, nor Y Compare. Those
calculations may still be slow; Infinity does not make an algorithm run
instantly. Counts remain exact BigInts.

For base 3 and above, higher-order normal comparisons starting below `1,2,4` can bulk-count the
proven prefix and resume the exact calculation there. This includes the
25-term, base-3 `1,1` → `1,3` case. The rank shortcut is bounded to supported
inputs and budgets; existing compiled and milestone paths are preserved. This can account for vastly more than 10^15 steps at
once, but the remaining calculation can still take a long time. The displayed
rate includes bulk skips, is measured rather than guaranteed, and does not
mean that every individual successor was computed.

The Display Settings option **Scientific notation for Compare and Y Compare
results** formats large steps and sequence terms with three decimal places
(e.g. `1234` becomes `1.234e3`); rounded values are marked `≈`. Computation
remains exact. The option applies to new results and subsequent progress updates,
including Term Tracker. Scientific input is accepted for integer sequence and
tracker terms only within the safe-integer range. Counts
already exceed 2^1024 without a floating-point limit; scientific step inputs
are materialized exactly up to exponent 4096. `ee33` is not supported for
exact step input or calculation: break_eternity's layered values are
approximate, and the integer 10^(10^33) cannot be materialized in memory.
The below-epsilon shortcut still has bounded supported term counts for bases above 2;
it does not provide instantaneous exact results for every length or base.

Normal Compare and Y Compare can join completed, forward-directed intervals
and start a later calculation at the furthest proven reachable prefix. Y Step
Forward also joins prefixes that fit within its requested step count. Term
Tracker caches completed searches and reuses them for compatible later start
boundaries; settings and increasing-only searches remain isolated. Partial or
cancelled searches are not cached. These optimizations speed up warm related
requests, not arbitrary cold calculations, and do not guarantee a given rate.

For bases above 2 and term budgets from 257 through 1,000, the CNF rank
shortcut supports below-epsilon intervals with endpoints up to 16 terms.
Longer endpoints and larger budgets fall back to the existing exact engine;
not every start/end or setting can be accelerated by this particular proof.
