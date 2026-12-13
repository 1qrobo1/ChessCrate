# Chess.com Game Review benchmark — 19 games

Checked 2026-12-12. Runs, from `site/openchesscoach`:

```bash
node scripts/parse-chesscom-review-corpus.mjs
node scripts/eval_official19.mjs 1pv
node scripts/benchmark-chesscom-review.mjs
```

Raw numbers: `docs/chesscom-19-benchmark.json`.
Corpus: `OpenChessCoach/classifier-sync/chesscom-1qschool1/`.

## What the corpus is

`transcriptions.md` holds 19 Chess.com Game Review transcriptions for the
account `1qschool1` (rated about 1200, 10-minute games): a summary table, one
stat table per game for both players, and the PGN. It is 1,404 plies and 38
player-games. The stated totals are:

| Brilliant | Great | Book | Best | Excellent | Good | Inaccuracy | Mistake | Miss | Blunder |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 11 | 32 | 108 | 458 | 361 | 147 | 91 | 104 | 52 | 24 |

The stated rows cover 1,388 of the 1,404 plies; 16 plies have no row.

**The PGN carries only 61 of the 314 notable labels.** A notable label is
Brilliant, Great, Inaccuracy, Mistake, Miss or Blunder. The PGN annotates
`%c_effect` on a move only in some games: 9 of the 19 games have no move label
at all, and 0 of the 19 games are complete. Game 15 has 23 of 24, Game 18 has
13 of 19, and the rest are lower. Therefore:

- A per-move confusion matrix is not possible on this corpus.
- The unannotated moves are **not** a clean set: 253 stated notable labels
  (219 of them errors) have no move. Counting them as "good" would invent
  false positives.
- The 61 labelled plies are a biased sample: they come from 10 games, and one
  game supplies 23.

The corpus therefore supports two checks: a per-game **count** check for all
19 games, and a **recall** check on the 61 labelled plies. Both are below.

One more data limit: 8 of the 38 player-games have 1–5 moves that the stat rows
do not cover. The tables are a near-complete partition, not exact.

## Method

- Engine: Stockfish 19 WASM, depth 14, 1 PV, White point of view, pawns.
  Before/after scores come from consecutive positions, as in the prod review.
- Book plies use the app's `chesscom` book rule and are excluded from the count
  comparison. A book move is never a Chess.com error, so this only removes
  possible false errors from the rules.
- Count check: for each of the 38 player-games, compare the number of
  Inaccuracy / Mistake / Blunder labels the rule produces with the number the
  stat table states. Report total predicted / total stated, mean absolute error
  per player-game, and Pearson correlation across the 38 samples.
- Recall check: on the 52 labelled error plies (Inaccuracy 12, Mistake 24,
  Miss 8, Blunder 8), does the rule call the move an error? Severity exact is
  scored on the 44 plies whose label is Inaccuracy, Mistake or Blunder.
- No rule emits Miss or Great/Brilliant, so those are reported separately. The
  stated Miss class is not in the count target.
- **Fit overlap:** the app's `chesscom` profile was fitted on 14 games of this
  same 20-game corpus. Its row is a fit check, not an independent test. The
  other rules were never fitted on these games.

## Results

Counts are totals over 19 games; stated is Inaccuracy 91, Mistake 104,
Blunder 24 (219 errors).

| Rule | Predicted I/M/B | Total | MAE | r | Labelled recall (n=52) | Severity exact (n=44) | <!-- unverified: local Stockfish 19 run, 2026-12-12, scripts/benchmark-chesscom-review.mjs; not tied to a commit -->
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| MiraBellierr 2/4/8/16 win points | 126 / 88 / 62 | 276 | 2.18 | **0.75** | **77%** (40) | **41%** |
| patzer win% + CP guard | 175 / 73 / 45 | 293 | 2.53 | 0.68 | **75%** (39) | **41%** |
| DeveloperAssist EP loss .02/.05/.10/.20 | 119 / 72 / 43 | 234 | 1.92 | 0.70 | 67% (35) | 39% |
| chess-review / Chesskit / whatsthisposition / round 2/5/10/20 | 114 / 73 / 45 | 232 | 1.92 | 0.69 | 63% (33) | 39% |
| Lichess 5/10/15 | 114 / 47 / 71 | 232 | 1.92 | 0.69 | 63% (33) | 32% |
| OCC `chesscom` (in-sample) | 108 / 63 / 34 | 205 | **1.89** | 0.69 | 60% (31) | 34% |
| OCC `chessigma` | 106 / 50 / 21 | 177 | 2.11 | 0.64 | 54% (28) | 30% |
| WintrChess EP loss .045/.08/.12/.22 | 51 / 57 / 40 | 148 | 2.50 | 0.56 | 46% (24) | 30% |
| ksysoev CP 10/25/100/300 | 263 / 123 / 95 | 481 | 6.89 | 0.64 | **90%** (47) | **57%** |

The first row of each family is the same partition under different names, so it
appears once. Per-class r and exact totals for all 12 rules are in the JSON.

## What it means

- **No rule reproduces the Chess.com mix.** Chess.com states more mistakes
  (104) than inaccuracies (91). Every rule except WintrChess does the opposite:
  106–263 inaccuracies against 50–123 mistakes. Chess.com's Mistake band is
  much wider relative to Inaccuracy than the 5-point win% bands most projects
  use.
- **Blunders are over-counted, except by the app profile.** The ladders predict
  34–95 blunders against 24 stated. Some of that gap is Chess.com's Miss class
  (52 plies), which none of the ladders model; all 12 rules call 7 of the 8
  locatable Miss plies an error.
- **Total volume:** the 2/5/10/20 family is +6% (232/219), OCC `chesscom` is
  −6% (in-sample), WintrChess is −32%, and ksysoev is +120%. A high error count
  buys recall: ksysoev finds 90% of the labelled errors, but it flags 481 moves
  (34% of all plies) and gets only 57% of severities right.
- **Per-game ranking is moderate.** Pearson 0.56–0.75 across 38 player-games. The
  rules track which games have more errors, with a typical miss of about two
  errors per player-game. The best total fit (OCC) is not the best ranker
  (MiraBellierr), but a 0.06 difference in Pearson on 38 samples is not
  decisive.
- **No false special labels:** none of the 12 rules called any of the 9
  locatable Great or Brilliant moves an error.

## The 100 Brilliant plies

`chessigma-benchmark/chessigma_benchmark.json` (the attached file, sha256
`1fa9f85e…486731`) holds 100 games with one published Chess.com Brilliant ply
each. This section tests the app's current Brilliant classifier on those plies.
Raw numbers: `docs/brilliant-100-benchmark.json`.

Run, from `site/openchesscoach`:

```bash
BRILLIANT_DATASET=OpenChessCoach/classifier-sync/chessigma-benchmark/chessigma_benchmark.json \
BRILLIANT_CACHE=/tmp/ml_eval/brilliant-cache.json STOCKFISH_WORKERS=2 \
node apps/api/scripts/bench-brilliant.cjs --shape-only
```

The run uses the app's `chesscom` profile, the same profile the web client
passes by default. It searches at depth 14 (MultiPV 3 before, 1 PV after) and
confirms every emitted Brilliant at depth 18, as `review.js` does. Only plies
where `classifySacrificeShape` finds a sacrifice need a search: 419 of 7,552
plies (5.6%). All 100 labelled plies pass that shape gate, so the filter cannot
hide a labelled miss.

| Measure | Depth 14 | Final (14 + 18) |
| --- | ---: | ---: |
| Recall on the 100 labelled plies | 96/100 (96.0%) | **93/100 (93.0%)** |
| Brilliant badges emitted | 112 | 104 |
| Precision against the one label per game | 85.7% | **89.4%** |
| False badges on other plies | 16 | **11** |
| False badges per 1,000 other plies | 2.15 | **1.48** |

- 4 labelled plies are missed at depth 14: `Qxb8+` (game 6), `Nxe5` (game 24),
  `Bc5` (game 27) and `Qc1+` (game 69). Three more are Brilliant at depth 14
  but not confirmed at depth 18: `Bd3` (game 20), `Nxc6` (game 25) and `Bg6+`
  (game 50).
- The 11 final false badges are `Bxf5`, `Bxg4`, `Bxb6`, `Rae8`, `Bxd4`,
  `Nxd5`, `Nxe6+`, `Bxh7+`, `e3`, `Rd5` and `Rxc4`, in 11 different games.
- The static sacrifice miner in `CLASSIFIER-IMPROVEMENT.md` finds 50/100 (v2),
  31/100 (v3 strict) or 55/100 (union) on the same file. The app classifier
  finds 93/100, because it also uses the engine and the full gate set.
- **In-sample warning:** the app's Brilliant unit tests cite plies from this
  file (`packages/chess-core/test/brilliant-benchmark.test.js`), so these gates
  were developed against it. 93% is a fit check, not a held-out score.
- Precision is a lower bound: the file publishes one Brilliant per game, so a
  badge on another ply may be a real Brilliant that the file does not list.
- The run has no player Elo (the harness builds a PGN without headers), so the
  rating-adaptive gates use the default 1500 tier. The API review adds Elo from
  the PGN headers; the web client does not pass it to the classifier.

## Limits

- **Counts, not moves.** The corpus has no per-move labels for 253 of the 314
  notable plies. Every count number here is compatible with the rule putting
  the right badge on the wrong move.
- **Fit overlap.** OCC `chesscom` was fitted on 14 games from this corpus. Its
  agreement is not evidence of transfer.
- **Engine difference.** Depth 14 Stockfish 19 is not Chess.com's engine, and
  the stated badges use Chess.com's expected-point model, rating adaptation,
  Miss, Great and Brilliant rules. Some gap is the engine, not the thresholds.
- **Miss is not modelled** by any ladder, and Chess.com's Miss label absorbs
  many large drops that a win% ladder calls a blunder.
- **61 labelled plies** are a small, non-random sample; one game supplies 23.
- **Table noise:** 8 of 38 player-games have 1–5 plies outside the stat rows.
- The 19-game file is one game short of the 20-game corpus named in
  `classifier-profiles.md`; the 6 locked held-out games are in the fixture
  `packages/chess-core/test/fixtures/profiles/corpus-heldout.jsonl.gz`.
- The 100-Brilliant score is in-sample for the app's Brilliant gates (see that
  section). It is not a held-out result.

## Second 500-project audit

A second GitHub pass screened 1,127 more licensed repositories and audited the
500 strongest candidates in
[move-classifier-inventory-500.md](move-classifier-inventory-500.md). A follow-up
read the full README of every candidate, scored 25 distinct rules from 43
projects, and wrote per-project pros and cons:
[move-classifier-checks-500.md](move-classifier-checks-500.md).

It adds the 2/5/10/20 and 5/10/15 win% families, six centipawn ladders and
eleven single cuts. The win% families keep the best total fit (mean error 1.97
per player-game, rank 0.69); the centipawn ladders over-count blunders 4x to
10x. Four projects state a Miss rule that could be scored, and the best one
predicts 39 for 52 stated.

On the 19-game corpus the shape gate predicts 56 Brilliant plies for 11 stated.
On the 100 Brilliant plies it finds 100/100 but is 23.9% precise. Adding "best or within 2 win%" drops recall to 75/100; adding a sound
position lifts precision to 52.1%. The app's full gate remains the only one at
93/100, and that is in-sample.
