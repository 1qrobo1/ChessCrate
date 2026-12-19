# Hard-negative mining from the 115-game labelled corpus

**Purpose:** the public brilliant benchmark labels one ply per game and nothing else, so every
other move is *unlabelled*, not confirmed negative. This document builds a genuinely labelled
negative set from the review corpus, where every move carries an explicit grade.

## Why the corpus works as a labelled set

Each stored move in `game_metrics`/`game_analysis` has a `quality` field assigned by the reviewing
service. That makes `quality !== "brilliant"` a **label**, not an inference: 6,592 non-mate moves
with usable evaluations, of which 2,435 are sacrifice-shaped (a capture, or a move that leaves
material en prise). Those are the hard negatives — the moves a naive detector would flag.

| Property | Value |
|---|---|
| Games | 115 (52 + 63, disjoint) |
| Replayed consistently from `from`/`to` | 109 / 115 |
| Games with an illegal replay step | 6 |
| Rows reconstructed | 7,126 |
| Labelled, non-mate, with evaluations | 6,592 |
| Labelled `brilliant` | **10** |
| Labelled non-brilliant | 6,582 |
| Sacrifice-shaped non-brilliant (hard negatives) | **2,435** |

Reconstruction note: the stored `pgn` string is empty in these rows and the moves carry no `uci`
field, only `from`/`to`/`san`. Replaying the coordinates is therefore the only faithful rebuild;
deriving positions from the PGN silently matched 6 games out of 115 and was discarded.

## Hard negatives by type

| Type | n | Flagged by the gate model | Grade mix |
|---|---|---|---|
| ordinary capture, no gift | 884 | 0 | best 644, excellent 77, good 59, inaccuracy 40, blunder 19, mistake 20, theoretical 25 |
| capture that gives material back | 725 | 176 | best 403, good 97, excellent 83, inaccuracy 57, mistake 43, blunder 27, theoretical 15 |
| quiet move leaving a pawn en prise | 604 | 0 | best 190, excellent 113, inaccuracy 103, good 99, mistake 47, blunder 29, theoretical 14, very_good 9 |
| quiet move leaving a piece en prise | 222 | 17 | best 49, blunder 46, inaccuracy 38, mistake 37, good 23, excellent 22, very_good 7 |

The model's errors concentrate exactly where the theory predicts: **captures that give material
back** (176 of 725 flagged) — the shape that is indistinguishable from a sacrifice without knowing
whether the material loss was chosen or forced.

## Result: the gate model fails on labelled data

| Model | TP | FP | FN | TN | Precision | Recall | F1 |
|---|---|---|---|---|---|---|---|
| four-gate model | 1 | 193 | 9 | 6,389 | **0.0052** | 0.100 | 0.010 |
| static gifts only | 7 | 2,165 | 3 | 4,417 | 0.0032 | 0.700 | 0.006 |

Coverage is not the problem: **10/10** labelled brilliants pass the candidate filter. The failure is
in the gates, which flag 193 ordinary moves for every brilliant they catch.

## Relationship to the benchmark numbers

These are **different pipelines** and must not be averaged:

| | Benchmark (chess.com labels) | This corpus (service labels) |
|---|---|---|
| Positives | 24 held-out labelled plies | 10 labelled brilliants |
| Negatives | **unlabelled** (one tagged ply per game) | **labelled** (every move graded) |
| Gift feature | engine PV material dip at depth 8 | static single-exchange gain |
| Precision | 0.057 (proxy) | **0.005 (labelled)** |

Both point the same way. The corpus lacks principal variations, so the "holds" gate had to be
approximated from stored evaluations — which in this data are frequently identical for consecutive
plies (`evalBefore == evalAfter` on 6 of the 10 positives), so the gate passes almost everything and
the false-positive count here is, if anything, **pessimistic**. That caveat does not rescue the
model: the benchmark's independently produced proxy number is also an order of magnitude below
usable precision.

## Verdict

No brilliant classifier is shipped. The corpus is preserved as a labelled regression set
(`negative-mining.json`) so any future detector can be measured against 2,435 real hard negatives,
not against an unlabelled guess. The next feature that matters is the one this dataset shows is
missing: **counterfactual material** — what the engine's best alternative would have kept, versus
what the played move gave up.

## Reproduce

```bash
cd chessigma-analysis
node mine-negatives.mjs      # -> negative-mining.json
```
