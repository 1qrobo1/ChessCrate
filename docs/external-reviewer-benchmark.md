# External chess reviewer benchmark

Checked 2026-12-12. Run: `node scripts/benchmark-external-reviewers.mjs` from `site/openchesscoach`.
Raw numbers: `docs/external-reviewer-benchmark.json`.

## Data

The 20-game Chess.com page-transcription corpus referenced in
`docs/classifier-profiles.md` is now in the repo as a 19-game transcription:
`OpenChessCoach/classifier-sync/chesscom-1qschool1/transcriptions.md`. Its
PGNs keep only 61 of the corpus's 314 notable labels, so it supports a
per-game label-count check, not a per-move confusion matrix. That check is in
[chesscom-review-benchmark.md](chesscom-review-benchmark.md). The 6 locked
held-out games remain in `corpus-heldout.jsonl.gz` (581 positions with
before/after centipawns and a top-move flag, no FENs or move labels).

The per-move benchmark ran on the largest fully labelled set that is in the repo:

| Set | Games | Moves | Labels |
| --- | --- | --- | --- |
| `OpenChessCoach/classifier-sync/chessigma-analysis/corpus` | 52 | 3,363 | per-move `quality` from Chessigma's review payloads: theoretical 286, best 1,387, excellent 470, very_good 43, good 529, inaccuracy 358, mistake 183, blunder 99, brilliant 8 |
| `chessigma-benchmark/verified_chesscom_brilliants.jsonl` | 100 | 100 | one Chess.com Brilliant ply per game (not used here) |

The corpus labels are **Chessigma's, not Chess.com's**, and the corpus was used
to fit the 2/5/10/20 round cuts already in `winloss.js`. Results below are
in-sample agreement with that publisher, not accuracy against Chess.com.

## Projects found on GitHub

All of the browser review clones re-use the Lichess win% curve
`50 + 50 * (2 / (1 + exp(-0.00368208 * cp)) - 1)` and grade the drop in win
percentage points. The first four are the same partition with different names,
so they produce identical labels on the same data.

| Project | License | Error bands (win% loss unless noted) | Special labels |
| --- | --- | --- | --- |
| [imrajyavardhan12/chess-review](https://github.com/imrajyavardhan12/chess-review) | GPL-3.0 | 2 excellent / 5 good / 10 inaccuracy / 20 mistake | Best, Brilliant, Great, Miss, Book |
| [GuillaumeSD/Chesskit](https://github.com/GuillaumeSD/Chesskit) | AGPL-3.0 | same 2 / 5 / 10 / 20 (`Okay` = good) | Splendid, Perfect, Opening, Forced |
| [acunli/whatsthisposition](https://github.com/acunli/whatsthisposition) | GPL-3.0 | same bands as 0.02 / 0.05 / 0.10 / 0.20 expected score | Best, Great, Brilliant, Miss, Book |
| [WintrCat/wintrchess](https://github.com/WintrCat/wintrchess) | GPL-3.0 | own curve `1/(1+exp(-0.0035*cp))`, 0.045 / 0.08 / 0.12 / 0.22 expected points | Critical, Theory, Forced |
| [lichess-org/lila](https://github.com/lichess-org/lila) | AGPL-3.0 | 5 / 10 / 15 (0.1 / 0.2 / 0.3 on winning chances) | none |
| [T-Julsgaard/Chess-Review](https://github.com/T-Julsgaard/Chess-Review) | GPL-3.0 | 2 / 5 / 10 / 20 | Brilliant, Great, Book |
| [SanjayMarathi/MoveLens](https://github.com/SanjayMarathi/MoveLens) | MIT | 2 / 5 / 10 / 20 | Brilliant, Great, Miss, Book |
| [Flow-25/Game-Review](https://github.com/Flow-25/Game-Review) | none | centipawn loss 10 / 25 / 50 / 100 / 300 | none |

The app already implements this family in `packages/chess-core/src/profiles.js`
and `winloss.js`, including WintrChess and Lichess profiles.

A wider inventory of 153 licensed projects, with 148 that are not in this table, is in
[move-classifier-inventory.md](move-classifier-inventory.md). Most of them use the same
Stockfish-plus-cut method; only 28 publish a numeric cut in the README.

## Method

Each move is graded from the stored evaluations (depth 14, White point of view,
pawns): `before` is the previous position's evaluation, `after` is this move's
evaluation, `top` means the move equals the previous position's engine best.
Book positions (`theoretical`, 286) and `brilliant` (8) are excluded from the
confusion matrix; `very_good` is mapped to `good`. Brilliant/Great/Miss/Book
rules are not tested because the corpus has no book database, sacrifice
material replay or MultiPV set to drive them.

Scores: exact accuracy, ±1-class accuracy, macro-F1 over six classes,
error-move precision/recall/F1, exact error-class rate, predicted errors per
100 moves. Truth error rate is 21.15 per 100.

## Results

| Classifier | Exact | ±1 | Macro-F1 | Err P | Err R | Err F1 | Exact error | Pred. err/100 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chess-review / Chesskit / whatsthisposition / round cuts | 82.8% | 100% | 0.826 | 89.3% | 100% | 0.943 | 88.3% | 23.69 |
| OCC `chesscom` profile | 69.5% | 86.3% | 0.692 | 99.0% | 95.5% | **0.972** | **89.4%** | 20.39 |
| WintrChess | 68.1% | 100% | 0.684 | 100% | 65.6% | 0.792 | 59.5% | 13.88 |
| Lichess 5/10/15 | 67.3% | 89.8% | 0.584 | 89.3% | 100% | 0.943 | 78.9% | 23.69 |
| OCC `chessigma` profile | 63.3% | 86.3% | 0.569 | 100% | 79.8% | 0.888 | 59.2% | 16.89 |

## What it means

- The four separate projects are one classifier: the 2/5/10/20 Lichess ladder.
  They agree with the stored labels 82.8% of the time, and no move is more than
  one class away. This is expected because the labels come from the same family.
- WintrChess is conservative. It calls every error it flags an error (100%
  precision) but finds only 66% of them and labels 13.9 errors per 100 moves
  against 21.2 in the labels. Its WintrChess profile in the app shows the same
  shape (16.9 per 100, 79.8% recall).
- The app's `chesscom` profile has the best error detection (F1 0.972) and the
  best exact error class (89.4%), but its wider Excellent band lowers agreement
  with Chessigma's labels. That band targets Chess.com, not this corpus.
- No result here validates Brilliant, Great, Miss or Book. Those need the
  special rules and a labelled set with those labels.

## Limits

- In-sample: the corpus fitted the same 2/5/10/20 cuts, so the top row is
  optimistic. `winloss.js` reports 86.0% exact on 63 disjoint games; those games
  are not in the repo.
- Labels are a third-party reviewer's, not Chess.com's. Nothing here measures
  Chess.com agreement.
- Depth 14, two lines, no mate scores, no opening book, no sacrifice replay.
- The Chess.com corpus gives a count check only (see
  [chesscom-review-benchmark.md](chesscom-review-benchmark.md)). Its PGNs carry
  61 of 314 notable labels, so it cannot measure per-move accuracy.
