# Legacy increasing-walk Analyzer

This page describes the older strictly increasing **ω-Y** filter, not the actual
Y sequence system. The global selector now opens the actual Y Analyzer described
in [Y sequence mode](y-sequence.md). The old filtered views remain in the source
for compatibility and are not exposed by the primary navigation.

- Starts at `1,2`; validates standardness and positive safe-integer terms.
- Every term must be greater than the previous term: `1,3,9,8` is rejected;
  `1,3,9,10` is accepted.
- Uses the `1,10` ceiling, matching Y Compare. The original Analyzer,
  ordinary Compare, omega-Y +1 and progress denominators also use `1,10`.
- Shows the sequence's term count and consecutive differences, and the highest
  numerical term observed during the current run.
- Provides Y, DBMS, BMS and Extended cOCF notation views using the existing
  converters and global term-display settings. Unavailable conversions are
  reported rather than displayed as if they succeeded.

## +1 walk

Maximum terms and Base belong to this tab and are saved independently.
The **+1** button uses the same engine and `1,10` cap as Y Compare's +1 advancement.
With Maximum terms 4 and Base 3:

```text
1,2 → 1,2,3 → 1,2,3,4 → 1,2,4 → …
```

Invalid input is rejected, never silently replaced. An over-length valid input
is still analyzable; +1 carries according to the current limits. At `1,10`, +1
stops and reports the ceiling instead of wrapping. Reset explicitly returns
to `1,2`, clears the Y click count and starts a new highest-term record at 2.

The separate BigInt click count records successful Y +1 actions from the
current input. Editing the sequence, Maximum terms or Base resets that count
without changing the typed sequence. The highest term includes the starting
sequence and every successful +1 result, even if later sequences contain smaller
terms. Editing the sequence starts a new run, initialized from the new valid
sequence; invalid input shows no highest term until valid. Changing Base or
Maximum terms does not reset the highest term. Input, settings, notation
selection, clicks and highest term survive reloads. The next-step calculation yields between probes and
can be cancelled; editing/resetting invalidates stale queued callbacks.
Individual raw expansion probes are synchronous, as in Y Compare.

**Use as Y Compare Start/Target** copies the valid sequence and the Y Analyzer's
Base and Maximum terms to the requested field, opens Y Compare, and leaves its
other endpoint untouched. No ordinary Analyzer input or progress state changes.

No separate Y achievement-date/time mapping has been defined, so this tab does
not assign the omega-Y timeline's achievement dates to filtered Y step counts.

## Tests

```sh
node --test tests/analyzer-y.test.cjs
node --test tests/*.test.cjs
```

Coverage includes the requested walk order, invalid and valid Y words, cap
behavior, settings and exact click persistence, conversion fallbacks, transfer
to Y Compare, independent omega-Y state and stale-callback cancellation.
