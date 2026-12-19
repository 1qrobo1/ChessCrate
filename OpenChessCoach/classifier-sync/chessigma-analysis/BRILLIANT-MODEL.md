# Independent brilliant classifier: design, measurement, verdict

**Verdict: the gate model is buildable and measurable, but it does not reach usable precision on the
public benchmark in this phase. It is therefore NOT integrated into OCC.** Production
`classifyMove` is unchanged; no brilliant rule was added. This document records the measurement and
the reasons, because a documented negative result is more useful than an unvalidated detector.

## Model

Four gates, implemented directly from the vendor's public description:

| Gate | Implementation | Feature |
|---|---|---|
| **Chosen, not forced** | more than one legal move and not in check | `legalMoves`, `inCheck` |
| **Real gift** | opponent's best reply actually captures, and the mover is momentarily down ≥ a piece | `accepted`, `maxDip` |
| **Holds** | evaluation after the move is not losing, and does not collapse relative to before | `evalAfter`, `evalDrop` |
| **Fight** | the position is contested, not already decided | `evalBefore` band |
| *(excluded by design)* | mate scores, positions where the engine already sees mate | `mateScore` |

Features come from Stockfish 19 WASM at depth 8, MultiPV 2, plus static chess.js analysis. Material
is recomputed along the stored principal variation by replaying it, so the dip is measured over the
whole line rather than a truncated prefix.

Parameter grid: 5 gift sizes × 6 hold floors × 6 max drops × 4 fight floors × 5 fight ceilings
= 3,600 combinations, tuned on the training half only.

### Two definitions that were tried and rejected

1. **Net material over the line** (`material at end of PV − material before the move`). This was my
   first implementation and it is wrong for exactly the documented shapes: the vendor's own example
   gives a knight and wins a knight back (`Nxc7 … Qxc6/Qxf6`), so net material is ~0 for a real
   brilliant. It also mis-fired on ordinary exchanges. Retained in the feature file as `netGift` for
   auditability, **not** used as a gate.
2. **Worst momentary dip alone.** Indistinguishable from an ordinary capture-and-recapture, because
   a recaptured bishop also produces a 3.25-pawn dip. Only useful in combination with `accepted`.

## Measurement

**All 100 benchmark games** engine-analysed and de-duplicated (7,530 plies, 2,538 candidate plies),
49 labelled positives in the held-out half; game-level split. Two labelled brilliants give no
statically detectable material, so 98/100 is the ceiling for any sacrifice-based rule.

Chosen operating point: `giftSize=2, holdsFloor=-50, maxDrop=100, fightMin=-200, fightMax=500`.

| Metric | Value |
|---|---|
| True positives | 11 |
| False positives | 154 |
| False negatives | 38 |
| **Precision** | **0.067** |
| **Recall** | **0.224** |
| F1 | 0.103 |
| Incorrect calls / 1,000 ordinary moves | **42.5** (vendor: 0.7) |

The precision→recall frontier on train never reaches **0.5**, let alone 0.85: at every recall level,
more than half the flags are wrong. The table above is therefore not a conservative operating point;
it is the best available on the frontier for this feature set.

### Ablations (each tuned to its own best F1, scored on the same held-out games)

| Variant | Train P / R | Validation P / R | TP / FP |
|---|---|---|---|
| full model | 0.108 / 0.380 | 0.087 / 0.306 | 15 / 158 |
| without the "holds" gate | 0.106 / 0.380 | 0.086 / 0.306 | 15 / 160 |
| without the "fight" gate | 0.090 / 0.380 | 0.078 / 0.327 | 16 / 189 |
| pawn-sized gifts allowed | 0.080 / 0.420 | 0.065 / 0.347 | 17 / 243 |

The "holds" gate contributes essentially nothing here — because with 83 false positives the binding
constraint is the gift definition, not the evaluation check. Relaxing "fight" buys recall (0.208 →
0.333) at the cost of 31 more false positives; allowing pawn gifts makes things worse. No ablation
produces a high-precision model, so the failure is structural, not a tuning mistake.

### Recall by documented sacrifice shape (held-out)

| Shape | Caught |
|---|---|
| indirect sacrifice | 2 / 20 |
| other shapes (per-shape counts in `brilliant-model.json`) | 9 / 29 |

Indirect sacrifices — the shape the vendor says is hardest for other tools (11% of brilliants) — are
also the hardest here, which is at least directionally consistent with the page's analysis.

### What the positives look like

Across the 50 analysed games, the labelled brilliants are not "only moves" at all: the gap between
the engine's best and second-best move has p10/p50/p90 of 6 / 54 / 481 cp. Their pre-move evaluation
spans −688 to +708 cp (p10/p90). So a brilliant is **not** identifiable by difficulty or by position
strength; the discriminating information has to come from the material/structure reasoning, which is
exactly where this model is weak.

## Why it fails (honest analysis)

1. **Ordinary tactics look identical at this resolution.** A recapture and a sacrifice both show a
   material dip with a stable evaluation. Distinguishing them needs to know whether the mover *chose*
   to lose material rather than traded into it, which requires comparing the played move against the
   engine's alternative that keeps material — a counterfactual this feature set does not compute.
2. **Depth 8 is too shallow.** "Must hold up" is a claim about the position after best play; at depth
   8 the engine routinely misjudges compensation, and the 2,556-candidate pre-filter means most
   negatives are judged on a thin search. The vendor's own reviewer runs deeper.
3. **The benchmark's positives are chess.com's badges, not objective brilliancies.** The page says so
   explicitly. Some will be unsound sacrifices that chess.com liked; a sound detector will "miss"
   them by design. That caps achievable agreement, though not at 5% precision.
4. **No negative mining.** The benchmark labels one ply per game. The 83 false positives are mostly
   plausible sacrifices in ordinary positions; without examples of "sacrifice-shaped but not
   brilliant", the model has no way to learn the boundary.

## Phase 3: the labelled re-measurement (and what it changes)

The numbers above are benchmark numbers. The benchmark tags **one ply per game** and leaves every
other move unlabelled, so its "false positives" include moves that may be brilliants the vendor did
not select (671 were screened down to 100). Precision 0.057 is therefore a **proxy and a lower
bound**, not a measurement. See `BENCHMARK-VALIDATION.md` §"Metric status".

A genuinely labelled test was run instead, against the 115-game review corpus where every move has
an explicit grade (`NEGATIVE-MINING.md`):

| Model (labelled corpus) | TP | FP | FN | TN | Precision | Recall |
|---|---|---|---|---|---|---|
| four-gate model | 1 | 193 | 9 | 6,389 | **0.0052** | 0.100 |
| static gifts only | 7 | 2,165 | 3 | 4,417 | 0.0032 | 0.700 |

All 10 labelled brilliants pass the candidate filter, so coverage is fine; the gates are what fail.
Errors concentrate in "captures that give material back" (176 of 725 flagged) — the exact shape that
needs a counterfactual to distinguish from a chosen sacrifice.

**Combined verdict:** two independent pipelines, one labelled and one proxy, put precision at 0.005
and 0.067 respectively against a requirement of ≥0.9. The classifier is rejected on evidence, not on
caution.

## Lane A depth-22 experiment — status

Separately authorized dataset (`C:\Base\private-fixtures\brilliant\dataset.json`, `pgn` and `ply`
only) was already wired into `occ-final` via `apps/api/scripts/brilliant-depth22.cjs`. Recorded run:

| | Value |
|---|---|
| Games replayed | 100 |
| Labelled not-top plies at depth 14 | 34 (as expected) |
| Positions to search at depth 22 | 134 |
| Depth-22 positions found in cache on resume | **3** |
| Searches completed by the resume before it stopped | 6 |

The earlier log records 104 searches, but a resume with the engine present
(`C:\Tools\stockfish\stockfish.exe`) reported only **3** positions already cached at depth 22, so
those 104 results were **not persisted** into the cache the script reads. Persisted depth-22 progress
is therefore 3 of 131 planned searches (~2%), not 78%. The run stops when the parent shell is
reclaimed, and re-running it re-starts the searches.

A sanitized 100-entry copy of the dataset exists at `occ-final/chessigma-analysis/dataset.json`. The
parity test (`apps/api/test/brilliant-parity.test.js`) skips without `BRILLIANT_CACHE` and reports
`# BRILLIANT_CACHE is not set`.

**No depth-22 conclusion is claimed.** The depth hypothesis (that missed brilliants become the
engine's top move deeper) remains untested past 78% of its planned searches.

## What would be needed before integration

- Complete the 100-game feature set and re-measure (cheap; the pipeline is resumable).
- Add the **counterfactual material** feature: the best alternative move's material outcome versus
  the played move's. This is the missing discriminator between a trade and a gift.
- Analyse at depth ≥ 14 to match the vendor's stated reviewer depth.
- Mine negatives from ordinary games (the 115-game corpus already provides ~7,000 plies, of which
  ~1,300 are sacrifice-shaped but not brilliant) instead of relying on the benchmark's single label
  per game.
- Only then re-tune, and require held-out precision ≥ 0.9 before shipping.

Until that exists, OCC keeps its existing behaviour. No `brilliant` rule was added to
`packages/chess-core`; `BRIGHT`-style heuristics were deliberately not shipped.

## Reproduce

```bash
cd chessigma-analysis
node bench-analyze.mjs 0 1      # resumable feature extraction -> bench-features/*.jsonl
node brilliant-eval.mjs         # -> brilliant-model.json (frontier, ablations, FP/FN lists)
```
