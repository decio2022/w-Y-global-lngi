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
Base and Maximum terms maximization. The default limit is `1,100` in both Y and ω-Y modes; in Sum mode
the sum is bounded by x and the limit becomes `1,x-1`. Analyzer restarts at
`1,1` after the selected limit, while Compare stops there. Enter `infinity` or
`∞` for Maximum terms or Base to disable that mathematical restriction.
Editing the Y Analyzer's sequence, Maximum terms or Base leaves the edited
sequence available for analysis, but the next Analyzer +1 restarts at `1,1`;
subsequent clicks advance normally. This also applies when the Visualizer is
synced to the Analyzer or when a comparison result is opened in the Analyzer.
The pending restart is retained when switching modes or reloading. Compare and
an unsynced Visualizer keep their own independent stepping behavior.

In Y Sum mode, the **Leaderboard** counts the sum shown by each completed Y
Analyzer +1, including a restart or wrap. It shows the run's most frequent
sums and the Analyzer shows its highest sum. Manual edits and changing settings
start a new run without counting the edit; a synced Visualizer +1 counts, while
an unsynced Visualizer and Compare do not. Opening a Compare result in the Y
Analyzer also starts a new run without counting a click. The leaderboard's Reset
button clears counts for the selected system only. Y and ω-Y statistics and
settings are saved separately and restored on reload.

Y does not assign ω-Y achievement dates or ω-Y timeline percentages. The
ω-Y Term Tracker is not implemented for Y.

BMS input uses the existing converter only in its shared, round-trippable domain
below `1,3`; each converted sequence must also be standard under Y rules. Y
stepping still uses Y expansion, not the ω-Y BMS stepping algorithm. BMS mode
restarts at `1,1` when stepping would leave the supported domain. Compare accepts
either Y sequences or parenthesized BMS inputs in that domain. DBMS display
uses the existing compression setting and is shown only when its ordinary
mountain conversion round-trips to the original Y sequence. For other Y
sequences it reports that DBMS is unavailable rather than showing a different
sequence; a full higher-region Y-to-DBMS converter is not yet implemented.

Y Compare counts or advances exact Y +1 steps. It uses a hereditary index in
the common depth-word region below `1,2,4` when it can verify the term and base
limits, and bounded Y-only caches for expansions and completed walks. Both
systems also index a verified, bounded hereditary suffix after a sufficiently
large `1,k` prefix, including supported Sum-mode intervals. Other cases fall
back to exact stepping; Y does not use ω-Y caches or its WASM kernel. The
larger `1,100` range does not guarantee fast calculation in every high region;
individual fundamental-sequence operations can still be expensive. The
work-rate control changes scheduling, not the answer. Compare stops at the selected limit
rather than wrapping and reports a skipped target when maximization passes it. Long
calculations can be slow and can be cancelled between scheduled slices;
one fundamental-sequence expansion and individual index queries are synchronous. Analyzer's +1 copies the
result, and its Copy button copies the current valid input (Y is enclosed in
parentheses; BMS is copied in its input format). For Count Steps and Step
Forward, Compare shows and attempts to copy a newline-separated array of the
actual Y walk, including Start, for up to 100,000 steps. A Copy array button
is provided if automatic clipboard access fails. Longer runs do not produce an
array; a requested advance over 100,000 steps is omitted even if it hits the
walk limit sooner, matching ω-Y Compare's threshold.

Finite settings and sequence terms must be safe integers. There is no fixed
32-term, Base-16 or million-value restriction, but "infinity" disables only the
mathematical restriction: actual computations still have resource and safe-integer
limits and report an error if those are exceeded. Long calculations can remain
synchronous within one expansion. These constraints do not change ω-Y settings.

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

## Analyzer Sum-mode last-term shortcut

The optional **Jump to maximum last term** setting is independent for Y and
ω-Y and is off by default. After an ordinary Analyzer +1 (including any carry),
it checks the unrestricted standard maximum of the resulting sequence's last
term. If the sequence has at least three terms and that maximum is greater than
the threshold, the last term jumps to the largest standard value that fits Max
sum. All earlier terms remain as they were after the ordinary +1. For example,
with sufficiently permissive Base and term limits, both `1,3,9,27` and
`1,3,9,27,1` can jump to `1,3,9,27,81` at threshold 50; with Max sum 100,
they jump to `1,3,9,27,60`. A maximum equal to the threshold does not trigger
the option. Two-term sequences always follow ordinary +1 behavior.

Maximum terms and Base maximization still apply: if the proposed jump is not
a fixed point of those settings, the ordinary +1 is used. Restart and wrap
behavior is unchanged. The option applies only in Sum mode to the Analyzer
and a synced Visualizer; Compare and an unsynced Visualizer use their regular
walks. Each jump counts as one Analyzer click and records the displayed sum.
