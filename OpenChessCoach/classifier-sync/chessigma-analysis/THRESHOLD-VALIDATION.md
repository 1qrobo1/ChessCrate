# Win%-loss thresholds: independent validation

**Question:** do the four fitted boundaries `[2.25, 5.75, 11.75, 23]` generalise beyond the 52
games they were fitted on?

**Answer: yes.** On 57 disjoint public games they score **94.9%** agreement with the stored grade,
statistically indistinguishable from the 94.7% in-sample figure. The round cuts `2/5/10/20` score
86.0% on the same games. Thresholds are stable across every context sliced below.

## Design

| | Train | Validation |
|---|---|---|
| Source | `corpus/` (52 games) | `corpus2/` (63 games collected, 57 usable) |
| Loss-bearing moves | 1,575 | 1,778 |
| Games | 52 | 57 |
| Overlap | **0 games** (`split.overlap = 0`) | |
| Duplicate games dropped at load | 0 | |

Collection: `node collect-corpus2.mjs 60 120` — a different offset window of the public `games`
table, skipping every id already present in `corpus/`. Games are keyed by id *and* by move-list
fingerprint (`lib/research.mjs:fingerprintGame`), so an id change cannot smuggle a training game
into validation.

Only `excellent / good / inaccuracy / mistake / blunder` rows are used: `best`, `very_good`,
`brilliant` and `theoretical` are zero-loss contextual labels and are explicitly **not** forced into
this ladder (see `CLASSIFICATION-ANALYSIS.md`). Mate-transition plies (|eval| ≥ 9000 cp) are removed.

## Results

Win% curve: Lichess coefficient `0.00368208` unless fitted.

| Model | Cuts | c | Train | Validation | 95% CI (game bootstrap) | Combined |
|---|---|---|---|---|---|---|
| round + published win% | 2 / 5 / 10 / 20 | 0.00368 | 86.8% | **86.0%** | 83.2–88.7 | 86.4% |
| round, coefficient fitted | 2 / 5 / 10 / 20 | 0.00310 | 91.3% | 90.7% | 88.9–92.6 | 91.0% |
| **fitted cuts** | **2.25 / 5.75 / 11.75 / 23** | 0.00368 | 94.7% | **94.9%** | **93.9–95.8** | 94.8% |
| joint (cuts + c) | 2.25 / 5.75 / 11.5 / 22.5 | 0.00360 | 95.0% | 95.5% | 94.4–96.5 | 95.3% |

The held-out result is the strongest evidence in this project: **the fitted cuts, fitted on a
different set of games, reproduce almost exactly.** The joint refit moves the cuts by ≤0.5 win-% and
the coefficient by 0.00008, i.e. within the noise of an 8-parameter fit on ~1,600 rows. The
difference between 94.9% and 95.5% is one bootstrap standard error; it is not a real improvement, so
the simpler `fittedCuts` model is preferred.

Observed separation across both corpora (win%-loss, percentage points):

| Grade | n | p05 | p50 | p95 |
|---|---|---|---|---|
| excellent | 1,038 | 0.31 | 1.20 | 2.20 |
| good | 1,071 | 2.35 | 3.69 | 5.59 |
| inaccuracy | 681 | 5.87 | 7.78 | 11.35 |
| mistake | 356 | 11.64 | 15.22 | 22.36 |
| blunder | 207 | 23.20 | 33.78 | 69.69 |

Each grade's 5th percentile sits just above the previous grade's 95th percentile, at
2.35 / 5.87 / 11.64 / 23.20 — the fitted cuts land in exactly those gaps.

## Confusion, validation set

Round cuts at the published coefficient (86.0%):

| actual \ predicted | excellent | good | inaccuracy | mistake | blunder |
|---|---|---|---|---|---|
| excellent | 502 | 76 | – | – | – |
| good | 4 | 478 | 74 | – | – |
| inaccuracy | – | – | 275 | 59 | – |
| mistake | – | – | – | 151 | 36 |
| blunder | – | – | – | – | 123 |

Jointly fitted (95.5%):

| actual \ predicted | excellent | good | inaccuracy | mistake | blunder |
|---|---|---|---|---|---|
| excellent | 557 | 21 | – | – | – |
| good | 18 | 530 | 8 | – | – |
| inaccuracy | – | 7 | 321 | 6 | – |
| mistake | – | – | 5 | 172 | 10 |
| blunder | – | – | – | 5 | 118 |

Every error is between **adjacent** grades. No move is ever graded two levels off, in either model —
the ladder's ordering is right and only its scaling is in question.

## Does the optimal boundary move with context?

Each row refits cuts on the training subset, then scores the held-out subset. `heldOutGain` is
fitted-cuts minus round-cuts on validation.

| Slice | n (train) | Fitted cuts | Valid: fitted | Valid: round | Held-out gain |
|---|---|---|---|---|---|
| all | 1,575 | 2.25 / 5.75 / 11.75 / 23 | 94.9% | 86.0% | +8.9 pt |
| white to move | 784 | 2.25 / 5.75 / 11.50 / 23 | 94.5% | 85.8% | +8.6 pt |
| black to move | 791 | 2.25 / 5.75 / 11.00 / 23 | 94.3% | 86.1% | +8.2 pt |
| early plies (<24) | 557 | 2.25 / 5.75 / 12.00 / 23 | 93.2% | 81.9% | +11.3 pt |
| middlegame | 767 | 2.25 / 5.75 / 11.25 / 22.5 | 94.8% | 86.5% | +8.3 pt |
| late plies (≥60) | 251 | 2.25 / 5.50 / 11.50 / 21.75 | 95.4% | 91.2% | +4.1 pt |
| winning before (>+300) | 305 | 2.25 / 5.25 / 11.00 / 23.5 | 93.9% | 88.9% | +5.1 pt |
| losing before (<−300) | 307 | 2.25 / 5.50 / 11.00 / 20 | 96.3% | 90.9% | +5.3 pt |
| balanced before (\|x\|≤100) | 535 | 2.25 / 5.75 / 11.00 / 21.75 | 93.1% | 83.8% | +9.3 pt |
| capture | 261 | 2.25 / 5.75 / 10.50 / 21.5 | 93.5% | 83.5% | +10.0 pt |
| quiet move | 1,314 | 2.25 / 5.75 / 11.75 / 23 | 95.1% | 86.4% | +8.7 pt |

**The cuts are context-invariant to within 1.5 win-% points.** Colour, phase, position strength and
move type all produce the same first cut (2.25) and second cut (5.75); the largest movement is the
last cut between 20 and 23.5. No slice produces a ladder that beats the global one on its own
held-out rows by more than sampling noise — the per-slice validation columns scatter around 94–96%
regardless of the slice's own fitted cuts.

A strength-scaled boundary was tested explicitly (the "the grader tolerates more loss when the
position is decided" hypothesis):

| Band | Fitted cuts | Valid round | Valid fitted |
|---|---|---|---|
| balanced (\|eval\|≤100) | 2.25 / 5.75 / 11 / 21.75 | 83.8% | 93.1% |
| clear (100–400) | 2.25 / 5.75 / 11.75 / 23 | 83.1% | 92.8% |
| decisive (>400) | 2.25 / 5.25 / 11 / 23.5 | 91.3% | 96.0% |

Decisive positions fit slightly better *in-sample* but their cuts are within 0.5 of the global ones,
so the apparent gain is the band being easier, not the boundary scaling. **Verdict: no
context-sensitive scaling is justified in OCC.**

## What is still not settled

- The **win% curve** is still Lichess's, not theirs. Fitting cuts absorbs most of the error, but the
  true curve could be (e.g.) logistic on a different scale. A coefficient sweep with round cuts
  preferred 0.00310 (91.3% in-sample); with fitted cuts, 0.00368 is already near-optimal, so the two
  ambiguities trade off against each other.
- `excellent` and `good` overlap at the bottom: a zero-loss move can be `excellent` while a
  0.4-point-loss move can be `good`. The cut at 2.25 is the best single separator, but ~21 of 578
  validation `excellent` rows are above it and 18 `good` rows below it.
- Their ladder is ordinal but not perfectly monotone in my reconstruction: a handful of `mistake`
  rows sit below the `inaccuracy` cut. These are 5–10 rows out of 1,778 and are consistent with
  evaluation rounding (stored evals are 2 dp).

## Recommendation for OCC

Adopt `2.25 / 5.75 / 11.75 / 23` in the experimental win%-loss path, keep `2/5/10/20` exported for
A/B testing, and **do not** add phase-, colour- or strength-dependent ladders. Implemented in
`packages/chess-core/src/winloss.js`.

## Reproduce

```bash
cd chessigma-analysis
node collect-corpus2.mjs 60 120      # disjoint validation games (skips ids already in corpus/)
node validate-thresholds.mjs         # -> threshold-validation.json
```
