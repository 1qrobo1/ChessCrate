# The public brilliant benchmark: what it contains and what it can prove

**Source:** `GET /benchmarks/brilliant/data` (276,286 bytes, `Content-Disposition:
chessigma-brilliant-benchmark.json`, `Access-Control-Allow-Origin: *`).
**Page:** `GET /benchmarks/brilliant` (last run 2026-07-31, v3).

## Dataset format (CONFIRMED)

100 entries, each with exactly two fields:

```json
{ "pgn": "[Event \"Live Chess\"]\n[Site \"Chess.com\"] ... 1. e4 ...", "ply": 45 }
```

| Property | Value |
|---|---|
| Entries | 100 |
| Fields per entry | `pgn` (full game, with headers), `ply` (brilliant move) |
| Examples are | **complete games**, one labelled brilliant each |
| FEN provided | No — must be replayed from the PGN |
| Engine evaluations provided | No |
| Negative examples labelled | No |
| Source games | chess.com, 2020–2026, rapid/blitz/bullet, ~450–3200 rated |
| Selection | 671 brilliants screened down to 100 |

**`ply` is 1-based.** Verified three ways: (1) game 1 `ply=31` → index 30 is `f6`, after which
`Qxg6+ Qh7#` follows, matching the page's own description of that game; (2) games 0 and 2 likewise
land on the move whose continuation is the documented tactic; (3) across all 100 entries,
`plies[ply-1]` shows a material gift in **93/100** cases, versus a ~30% base rate elsewhere in the
same games. A 0-based reading gives a materially weaker match.

## What the labelled moves look like (CONFIRMED)

Measured on the 100 labelled plies (static, no engine):

| Property | Count |
|---|---|
| Legal-move count == 1 (forced) | **0** |
| Mover in check | **1** |
| Mover's move is a capture | 61 |
| Opponent can win material by a single exchange afterwards | 93 |

So the benchmark's own positives confirm two of the four documented gates directly: **essentially
none are forced**, and **almost all hand over material**. The single in-check move and the 7 without
a static gift are worth keeping in mind as edge cases rather than contradictions — an in-check
sacrifice can still be a choice if several replies exist, and a gift can be positional.

## What the page claims, and what is verifiable

Documented gates (v3): *chosen not forced* · *real gift* · *must hold up* · *real fight*.
Documented shapes: indirect sacrifice (11% of brilliants) · ignoring the threat · hanging it on
purpose · sacrifice by capture · exchange sacrifice.

Published scores: Chessigma 93/100 caught, 95% of its own calls confirmed, 0.7 false calls per 1,000
ordinary moves. The other tools: Chessiro 90, WintrChess 45, Chessitup 41, Chesskit 23.

**The page does not publish the detector's internals** — it says so explicitly — and the dataset
contains no features, so the benchmark can only test *agreement with chess.com's stored badge*, not
the correctness of any particular rule. It is still the best independent test available, and it is
the one used here.

## Protocol used in this phase

1. Replay each PGN, locate the labelled ply, and treat **every other ply in the 100 games as a
   negative**. This mirrors the vendor's formal over-call metric, whose denominator is all
   non-brilliant moves.
2. Compute candidate features only where the position is a plausible sacrifice (static gift ≥ 1
   pawn, or a capture), then engine-analyse those at **depth 8, MultiPV 2** with Stockfish 19 WASM
   (`stockfish` npm 19.0.1), single-threaded, position-cached.
3. Split by **game** (FNV hash of game index salted with the run seed), so no position from a game
   appears in both halves. Tune on train, score once on held-out.
4. Report precision, recall, F1, the full confusion matrix, per-shape recall, and incorrect calls
   per 1,000 ordinary moves.

## Coverage actually achieved

| | Value |
|---|---|
| Games in dataset | 100 |
| Games engine-analysed | **100** |
| Plies analysed | 7,530 (after de-duplicating resumed runs) |
| Candidate plies | 2,538 |
| Labelled positives (train / validation) | 50 / 49 |
| Engine analysis failures | 0 |
| Labelled moves with no gift candidate | **2 / 99** |

The run completed at **100/100 games** using the resumable extractor (`bench-analyze.mjs` skips games
already present), depth 8 / MultiPV 2, single-threaded stockfish 19 WASM. Earlier drafts of
`BRILLIANT-MODEL.md` reported a 50-game subset; the numbers there now reflect the full set.

**Ceiling note:** 2 labelled brilliants hand over no material a static single-exchange test can see,
so a sacrifice-based detector cannot reach them by construction — 98/100 is its theoretical ceiling
before any modelling choice is made. One labelled ply has no feature row at all (99 of 100), a
gap left by the crash/resume cycle and recorded rather than back-filled.

## Metric status — corrected in Phase 3

The metrics in `BRILLIANT-MODEL.md` were originally described as precision/recall on the benchmark.
That phrasing was too strong and is corrected here:

| Quantity | Status | Why |
|---|---|---|
| Recall (0.224) | **confirmed measurement** | the denominator is the 49 held-out *labelled* brilliants |
| Precision (0.067) | **proxy only** | the denominator mixes true positives with flags on plies that are merely *unlabelled* |
| False calls per 1,000 (42.5) | **proxy only, upper bound** | same reason: an unflagged ply is not a confirmed negative |

Why the negatives are only proxies: the page states that 671 brilliants were screened down to
**100** across the wider pull, so these 100 games may contain further brilliants that were not
chosen for the set. Firing on one of those is not a false positive, but the file cannot tell us.
Every metric computed against "all other plies" therefore has an unknown number of mislabelled
negatives and must be read as a bound, not a measurement.

A genuinely labelled negative set was built separately from the 115-game corpus, where every move
carries an explicit grade — see `NEGATIVE-MINING.md`. On that set the same gate model scores
**precision 0.005** (1 TP, 193 FP over 2,435 hard negatives), which is the more trustworthy figure.

## What can and cannot be concluded

**Can:** the dataset is well-formed, the ply convention is settled, the four-gate model can be
implemented from public information, and its performance can be measured against chess.com's badge
on held-out games.

**Cannot:** that any score here measures agreement with *Chessigma's* detector (it measures
agreement with chess.com's), or that a low score implies the vendor's claims are false — their
detector may use analysis this reconstruction does not have (deeper search, different win% curve,
server-side features).

## Reproduce

```bash
cd chessigma-analysis
curl -sL https://chessigma.com/benchmarks/brilliant/data -o bench-data.json
node probe-ply.mjs                  # confirms the 1-based ply convention and gift base rates
node bench-analyze.mjs 0 1          # feature extraction (resumable; writes bench-features/)
node brilliant-eval.mjs             # tuning + held-out scoring -> brilliant-model.json
```
