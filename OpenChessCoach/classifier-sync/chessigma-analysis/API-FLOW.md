# Game-review request lifecycle (observed)

**Evidence class:** CONFIRMED — captured with Playwright/Chromium against a public game page on 2026-10-29.
Capture artifacts: `cap-game1-net.json` (all requests), `cap-game1-bodies.json` (JSON response bodies), `cap-game1.png`, `cap-game1-text.txt`.

## Sequence for `GET /games/<uuid>`

```
browser ──GET /games/<uuid>──────────────────────────────► Next.js (Vercel)  200
        ◄─ HTML + build id + chunk URLs ──────────────────
browser ──GET cdn.chessigma.dev/_builds/<id>/…chunks─────► CDN              200
browser ──GET https://ozvvyafyqcgjftdotcae.supabase.co/rest/v1/game_metrics
             ?select=color,metrics,created_at&game_id=eq.<uuid>&order=created_at.asc
        ◄─ []  (empty for the observed game) ─────────────
browser ──GET …/rest/v1/game_analysis?select=analysis_data&game_id=eq.<uuid>
        ◄─ { "analysis_data": { game, moves[], positions{}, mainLine[],
                                *Blunders, *Mistakes, *Inaccuracies,
                                *Precision, *EstimatedElo } }   (44 KB)
browser ──POST /api/games/<uuid>/coach-note  {side, swing}   (only when the user
          asks for the coach note; server-side AI, not part of the report)
browser ──GET /api/status/chesscom, /api/changelog/content, /api/changelog/state,
          cdn.chessigma.dev/live/stats.json, api.chess.com/pub/player/<name>×2
browser ── third-party analytics (reddit pixel, posthog on e.chessigma.com,
          GA/gtag, doubleclick, aws event collector)
```

## Key structural facts

| Question | Answer | Evidence |
|---|---|---|
| Does the report come from a Next.js API route? | **No.** The page reads it straight from Supabase REST. | No `game_analysis`-bearing `/api/*` response in 237 captured requests |
| Is there a public `GET /api/games/<id>`? | **No.** `/api/games/<id>`, `/review`, `/report`, `/analysis` all 404 (HTML error page after redirect). | curl, 2026-10-29 |
| One shot or staged/streaming? | **One shot.** A single row read returns the whole report. No SSE, WebSocket, or polling observed. | 0 EventSource/WebSocket entries in the capture |
| Where is the grading done? | **Server-side, before storage.** The row already contains `quality` per move, precision per side, and error counters. | payload contents |
| Does the client recompute grades? | **No.** It maps stored fields into a view model; `win_pct_loss`/`cpl` are read when present. | `page-…b6ff3.js` @ ~3.5 KB |
| Is auth required to read a reviewed game? | **No** for rows in `game_analysis`; the read used the public anon key. | capture + direct REST reads |
| Caching | Browser-level only; nothing review-specific in the capture. | no cache headers on the REST responses |

## Two response shapes (important)

The **stored** shape (`game_analysis.analysis_data.moves[]`) is lean:
`quality`, `evaluation`, `bestMove`, `bestMoveEval`, `lines[]`, `before`, `after`, `flags`, `depth`.

The **live API** shape decoded by the review bundle (`page-…b6ff3.js`) is richer and is what a
`/games/[id]` response looks like when served through the app's typed helper:
`ply`, `fen_before`, `fen_after`, `best_move_uci`, `eval_before`, `eval_after`, `mate_before`,
`mate_after`, `top_moves[]`, **`win_pct_loss`**, **`cpl`**.

So `win_pct_loss` / `cpl` are real server fields, but on the public path the stored row is consumed
instead, and the report view derives what it needs from `evaluation`/`quality`.

## Where grading is *not*

- The browser Stockfish (depth 14, MultiPV 3) never feeds the report. It only powers the analysis board.
- `/benchmarks/brilliant` is a static page plus `GET /benchmarks/brilliant/data` (JSON, 276 KB, 100 rows of `{pgn, ply}`).
