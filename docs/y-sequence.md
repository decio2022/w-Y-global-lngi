# Y and ω-Y sequence modes

The **Sequence walk** selector switches the Analyzer, Compare and Visualizer
between the existing ω-Y system and the Y (1-Y) expansion rules. The selected
mode and each Analyzer's input, Base, Maximum terms and click count are saved
independently. Switching modes cancels pending work; it does not convert a word
between systems. A word can be standard in one system but not the other.

Y uses the existing mountain expander with dimension `1`, separately from
ω-Y's dimension `1,0`. For example its expansion of `1,4` starts
`1,3,9,27,...`; the ω-Y expansion starts `1,3,10,37,...`. The Y mode accepts
non-increasing standard sequences; it is **not** the old strictly increasing
filter on the ω-Y walk. With Maximum terms 3 and Base 3, Y `+1` takes
`1,3,9` to `1,4`. With Maximum terms 4 and Base 3, it takes `1,3,9` to
`1,3,9,1`.

## Analyzer and Compare

Y Analyzer starts at `1,1`, advances by appending `1` then applying the app's
Base and Maximum terms maximization, and restarts at `1,1` after `1,10`.
It does not assign ω-Y achievement dates or the ω-Y timeline percentage to Y.
The ω-Y Analyzer's BMS, Sum and Term Tracker functionality remains available
when ω-Y is selected; these features are not claimed as Y conversions.

Y Compare counts or advances exact Y +1 steps, incrementally and without
reusing ω-Y caches, bulk algorithms or WASM. It stops at `1,10` rather than
wrapping and reports a skipped target when maximization passes it. Long
calculations can be slow and can be cancelled between individual +1 steps;
one fundamental-sequence expansion is synchronous.

To bound resource use, Y input supports up to 32 terms and positive safe-integer
values at most 1,000,000; Maximum terms is 2–32 and Base is 2–16. Expansions
also have a resource guard and fail with an error rather than silently returning
a rounded answer. These constraints do not change ω-Y settings.

## Visualizer

When synced, +1 advances the selected Analyzer. When unsynced, it validates and
advances the Visualizer input independently, using the selected Analyzer's
settings. In Y mode the canvas displays the first, ordinary Y difference
mountain; recursive diagonal layers of a full Y mountain are not yet drawn.
The ω-Y renderer is restored when switching back.

The legacy [increasing-walk Analyzer](y-analyzer.md) and
[increasing-walk Compare](y-compare.md) describe a separate filtered ω-Y
experiment, not the Y system selected here.

Run `node --test tests/*.test.cjs` to check the regression suite.
