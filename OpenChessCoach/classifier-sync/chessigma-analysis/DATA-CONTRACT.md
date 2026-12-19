# Review data contract

**Evidence class:** CONFIRMED for the stored payload (direct JSON capture); CONFIRMED for the live
fields (`win_pct_loss`, `cpl`, `top_moves`, `mate_*`, `ply`) via the shipped decoder, since every one
is read out of the response object in `page-51a9e41f2d2b6ff3.js`.

## Envelope

`GET /rest/v1/game_analysis?select=analysis_data&game_id=eq.<uuid>`

```json
{ "analysis_data": { … } }
```

An array with one element. A game without analysis yields an empty array.

## Game-level schema (`analysis_data`)

| Field | Type | Units / perspective | Null? | Meaning | Evidence |
|---|---|---|---|---|---|
| `game.id` | string (uuid) | — | no | game id | observed |
| `game.pgn` | string | — | no | full PGN incl. `[%clk]` comments | observed |
| `game.white_username` / `black_username` | string | — | no | usernames | observed |
| `game.white_rating` / `black_rating` | number | Elo | yes | ratings at play time | observed |
| `game.white_result` / `black_result` | string | `win`/`loss`/… | yes | per-side result | observed |
| `game.time_class` | string | `rapid`/`blitz`/`bullet` | yes | | observed |
| `game.time_control` | string | seconds (`600`) | yes | | observed |
| `game.end_time` | number | unix s | yes | | observed |
| `game.opening` | object | — | yes | `{name, eco}` | observed (nullable) |
| `game.source` | string | — | yes | `chess.com` | observed |
| `game.has_analysis` | bool | — | no | mirrors `games.has_analysis` | observed |
| `moves[]` | array | — | no | one entry per ply | observed |
| `positions{}` | object | — | no | `position_<n>` → position record | observed |
| `mainLine[]` | array | — | no | FEN strings of the main line | observed |
| `whitePrecision` / `blackPrecision` | number | 0–100, 4+ decimals | yes | the "Accuracy" number | observed |
| `whiteBlunders`/`blackBlunders` | int | count | yes | | observed |
| `whiteMistakes`/`blackMistakes` | int | count | yes | | observed |
| `whiteInaccuracies`/`blackInaccuracies` | int | count | yes | | observed |
| `whiteEstimatedElo`/`blackEstimatedElo` | int | Elo, rounded to 50/100 | yes | performance estimate | observed |

No `brilliant`/`miss`/`very_good` counters exist at game level. Brilliant is only discoverable from
per-move `quality`; the review bundle additionally reads `metrics.classification.has_brilliant`.

## Move schema (`moves[i]`)

| Field | Type | Units / perspective | Meaning |
|---|---|---|---|
| `san` | string | — | SAN of the played move |
| `lan` | string | UCI | played move, e.g. `d2d4` |
| `from` / `to` | string | square | squares |
| `piece` | string | `p n b r q k` | moved piece |
| `captured` | string | piece letter | present only on captures |
| `color` | string | `w`/`b` | mover |
| `moveNumber` | int | — | full-move number of the mover |
| `before` / `after` | string | FEN | position before / after the move |
| `positionId` | string | — | key into `positions{}` (the *after* position) |
| `depth` | int | plies | engine depth used (14 in every observed row) |
| `flags` | string | `b` book, `c` capture, `e` en-passant, `k` kingside castle, `q` queenside castle, `n` normal, `p` promotion prefix, `np` non-promotion | chess.js-style flags |
| `quality` | string | see taxonomy | **the grade** |
| `evaluation` | number | **pawns, White POV, after the move** | e.g. `0.21`, `-1.4` |
| `bestMove` | string | UCI | **the best reply for the side to move after the played move** — i.e. the opponent's best move, not the mover's best move |
| `bestMoveSan` | string | SAN | same move in SAN |
| `bestMoveEval` | number | pawns, White POV | eval of that line; in every observed row equals `evaluation` |
| `isCheckmate` | bool | — | position after the move is mate |
| `mate` | number | signed plies | present only when a mate score exists |
| `lines[]` | array | — | `{pv (UCI string), move, moveSan, evaluation}` — alternatives **after** the move |

### Live-only fields (not stored)

`ply`, `fen_before`, `fen_after`, `best_move_uci`, `eval_before`, `eval_after`, `mate_before`,
`mate_after`, `top_moves[]` (`{pv[], move_uci, eval, mate}`), **`win_pct_loss`**, **`cpl`**.

`win_pct_loss` is a percentage-point drop (0–100); the decoder accepts it only when
`typeof === "number"`. `cpl` is a centipawn loss.

### Derived-attribute warning

Because `evaluation` is the *post-move* eval and `bestMoveEval` duplicates it, centipawn loss is
**not** obtainable from a single move record. It is recoverable from consecutive records:

```
cpl_i      = max(0, moverEval(evaluation_{i-1}) - moverEval(evaluation_i))
winLoss_i  = max(0, winPct(before_i) - winPct(after_i))
```

with `evaluation_{-1}` taken from `positions.position_0.evaluation` (the start position, 0.00).
This is exactly how `moves-clean.jsonl` was built; treating `bestMoveEval` as the mover's best score
silently yields zero loss everywhere (a mistake that produced an all-zero first pass here).
