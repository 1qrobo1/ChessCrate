# The ten grades: what the evidence supports

**Corpus:** 52 public reviewed games, 3,363 graded moves, 3,101 after removing 262 mate-transition
plies (see `EXPERIMENT-METHODOLOGY.md`). Raw features: `EXPERIMENT-DATA.jsonl`.
**Engine settings on every stored move:** `depth: 14`, up to 3 alternative lines.

## Taxonomy actually observed

Severity order used by the UI:

```
brilliant > very_good > best > excellent > good > theoretical > inaccuracy > mistake > miss > blunder
```

| Grade | n | win%-loss min / p10 / med / p90 / max | cpl min / p10 / med / p90 / max | Status |
|---|---|---|---|---|
| `best` | 1192 | 0 / 0 / 0 / 0 / 0.216 | 0 / 0 / 0 / 0 / 58 | CONFIRMED |
| `good` | 515 | 0 / 2.51 / 3.77 / 5.18 / 6.16 | 0 / 32 / 53 / 114 / 828 | CONFIRMED |
| `excellent` | 460 | 0.182 / 0.37 / 1.21 / 2.02 / 2.42 | 2 / 7 / 20 / 63 / 956 | CONFIRMED |
| `inaccuracy` | 347 | 5.08 / 6.01 / 7.44 / 10.37 / 12.31 | 59 / 73 / 105 / 190 / 1400 | CONFIRMED |
| `theoretical` | 286 | 0 / 0 / 0 / 2.20 / 4.69 | 0 / 0 / 0 / 24 / 51 | CONFIRMED |
| `mistake` | 169 | 10.10 / 11.92 / 14.81 / 21.41 / 24.17 | 122 / 139 / 213 / 352 / 1408 | CONFIRMED |
| `blunder` | 84 | 20.62 / 23.77 / 34.29 / 62.95 / 72.78 | 240 / 309 / 445 / 894 / 2000 | CONFIRMED |
| `very_good` | 40 | 0 / 0 / 0 / 0 / 0 | 0 everywhere | CONFIRMED |
| `brilliant` | 8 | 0 / 0 / 0 / 0 / 0 | 0 everywhere | CONFIRMED |
| `miss` | **0** | — | — | **NOT OBSERVED** |

Two immediate structural findings:

1. **`best`, `very_good` and `brilliant` are all zero-loss moves.** They are three labels for the
   same score bucket, separated by context, not by centipawn or win-% loss.
2. **`theoretical` overlaps the zero-loss band** (max win%-loss 4.69) — it is a move-source label
   (book theory), not a quality bucket. Note 108/286 carry chess.js `b` (book) flags and 158 carry
   `n`, so the flag alone does not define it.

## Thresholds (ESTIMATED)

The loss scales are starkly quantised. `good` starts at 2.5, `inaccuracy` at 5.1, `mistake` at 10.1,
`blunder` at 20.6 win-% points — i.e. the round numbers **2 / 5 / 10 / 20**.

Free-cut coordinate ascent on the 1,575 loss-bearing moves gives
**`[2.25, 5.75, 11.75, 23]` → 94.7% agreement** (1,491/1,575) with the Lichess win% coefficient
(0.00368208). Sweeping the win% coefficient instead, with the round cuts fixed at 2/5/10/20, gives a
best of **c = 0.00310 → 91.3%** (1,438/1,575). Confusion at that setting:

| actual \ predicted | excellent | good | inaccuracy | mistake | blunder |
|---|---|---|---|---|---|
| excellent | 425 | 35 | – | – | – |
| good | 13 | 466 | 36 | – | – |
| inaccuracy | – | 13 | 314 | 20 | – |
| mistake | – | – | 7 | 154 | 8 |
| blunder | – | – | – | 5 | 79 |

**Interpretation (STRONGLY INFERRED, not proven):** the grader is a win%-loss ladder with cuts at
2/5/10/20 in *its own* win% curve, and that curve is slightly shallower than Lichess's. My
reconstruction inherits two disagreements — the exact curve and the exact cuts — so I report the
fitted cuts rather than claiming the round numbers are certain. Errors are concentrated at grade
boundaries (35 `excellent`↔`good`, 36 `good`↔`inaccuracy`), exactly as a mis-scaled boundary would
produce.

**`cpl` is decisively not the grading input.** Ranges overlap almost completely: `good` reaches 828
cpl while `blunder` starts at 240; `excellent` reaches 956. Any centipawn-threshold rule is
contradicted by the data.

## Boundaries between adjacent grades

| Pair | milder max win%-loss | harsher min win%-loss |
|---|---|---|
| excellent → good | 2.42 | 0.00 |
| good → inaccuracy | 6.16 | 5.08 |
| inaccuracy → mistake | 12.31 | 10.10 |
| mistake → blunder | 24.17 | 20.62 |

The nominal cut sits inside the overlap in every case, which is what a *graded* boundary plus eval
noise looks like. `excellent`/`good` overlap at the bottom because a zero-loss move can still be
labelled `excellent` rather than `good`.

## Brilliant (CONFIRMED mechanism, ESTIMATED detector)

Chessigma documents its own gates publicly on `/benchmarks/brilliant` (v3, last run 2026-07-31):

- **Four gates:** *Chosen, or forced?* (not the only legal move, not in check) · *Gift, or
  illusion?* (material genuinely given up) · *Holds, or collapses?* (the sacrifice must stand up to
  the engine) · *Fight, or victory lap?* (a real position, not a trivial one).
- **Five shapes:** indirect sacrifice · ignoring the threat · hanging it on purpose · sacrifice by
  capture · exchange sacrifice.
- Published performance: 93/100 chess.com brilliants caught, 95% of its own calls confirmed,
  over-calling 0.7 per 1,000 ordinary moves. Corpus: 100 real chess.com games, ~450–3200 rated,
  671 brilliants screened down to 100.

In my corpus, all 8 `brilliant` moves are zero-loss and 6/8 are captures; all 8 are material-giving
(`c` flag on 6). `very_good` (n=40) is also zero-loss but 23/40 are piece moves with no capture —
consistent with "the only good move / hard-to-find resource" rather than a sacrifice. So:

- **brilliant = zero-loss + sacrifice shape + four gates**
- **very_good = zero-loss + difficult/only move, no sacrifice**

That distinction is ESTIMATED from 8 + 40 examples; small-sample, directionally consistent.

## Miss

`miss` never appears in 52 public games. The live decoder knows it (`tp` set) and the UI renders it,
so it exists in the taxonomy, but I could not observe a single instance. Plausible reading:
`miss` = failed to punish an opponent error / missed a forced win, which the public corpus simply
did not contain. **UNKNOWN** — do not build a rule on it from this evidence.
