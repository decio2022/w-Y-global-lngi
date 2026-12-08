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

## Fast bounded comparisons

Compare and Y Compare default to **Fast bounded count**. After 100,000 engine
work units without completing, the UI uses `Decimal.dInf` as an unfinished
sentinel and displays the proven lower bound. This is not an assertion that
there are infinitely many steps, nor a numeric estimate of the finite count.
Uncheck the option to run the exact count without this work limit. The limit
is not a wall-clock guarantee: a single work unit can itself be expensive.
Incomplete results are not cached as completed intervals. Step Forward and
term tracking remain exact and are unaffected by the option.
