# chessigma.com — static reverse-engineering report

**Date:** 2026-10-29
**Target:** https://chessigma.com (client-delivered JavaScript only)
**Focus:** the game-review feature
**Method:** static analysis of shipped Next.js chunks + REA (`analyze_javascript_application`) + public-route HTML fetch. No authenticated requests, no account, no payment flow touched.

---

## 1. What was actually collected

| Artifact | Size | How |
|---|---|---|
| `site/_builds/f699ffb1…/_next/static/chunks/*` | 44 JS files, 3.4 MB | pre-existing mirror (homepage/dashboard build) |
| `site-review/page-51a9e41f2d2b6ff3.js` | 320 KB | `GET /games/<id>` public HTML → chunk URL |
| `site-review/page-35207d22bf31087a.js` | 39 KB | `GET /games` public HTML |
| `site-review/page-ddec2e9b04c3b52f.js` | 1 KB | `GET /tools/analysis` public HTML |
| `probe-report.json` | 38 MB | prior REA run (1 file only) |
| `rea-site-report.json` | 92 MB | **failure object, see §2** |

The build id `f699ffb1e52ec814b805406755e9ef19f7ef24c8` is the same across the mirror and the live site, so the chunks are the current deployment.

**Important correction to the earlier mirror:** it contained *no* `app/games/**` bundle. The review page code was absent until §1 fetched it. Anything concluded about game review from `site/` alone would have been guesswork.

---

## 2. REA status (honest result)

- REA is cloned at `rea-tool` (morluto/rea). It has **no `node_modules`** and no `rea` binary on PATH.
- Earlier run (already present): analyzed **1 file** — `probe/page-f4d14010d73d1854.js` — producing 54 modules, 333 findings, 12 routes, `authority: shipped-artifact`, `confidence: derived`.
- New run over the full 44-chunk mirror (`npx rea-agents@latest analyze-javascript-application site --json`):
  - parsed to **20/44**, then stopped emitting progress for 4+ minutes;
  - exited **1** with `code: provider_timeout` — *“JavaScript source analysis reached its 300000ms per-source server/provider deadline”*;
  - `rea-site-report.json` is therefore a 92 MB **error object**, not an analysis. It is safe to delete.
- Retry path offered by REA itself: `rea analyze-javascript-application <path> --analysis-timeout-ms <ms>` (or raise `analysis_timeout_ms` via MCP). Not retried — the direct extraction below already answered the question, and a full re-parse is a ~10-minute job for little extra signal on a webpack bundle.

REA's value here was limited by design: it recovers module/import/IPC structure, which matters for Electron/Node. A minified Next.js browser bundle has no IPC, no asar, no native addons — its route inventory was the one genuinely useful output.

---

## 3. Architecture

- **Next.js App Router**, static assets on `cdn.chessigma.dev/_builds/<buildId>/…`, deployed on Vercel (`?dpl=` param).
- **Supabase** backend (`*.supabase.co`), accessed directly from the browser for reads via the query builder (`.from("games")…`).
- Next.js route handlers under `/api/*` for mutations, entitlement checks, and AI/coach calls.
- Local **Stockfish (WASM)** loaded in the client for the analysis board, separate from server-side review.

---

## 4. Route inventory (client-observed)

`/daily`, `/games`, `/games/[id]`, `/openings`, `/openings/review`, `/tools/analysis`, `/tools/elo-calculator`, `/tools/next-move`, `/puzzles/classic`, `/puzzles/woodpecker`, `/puzzles/blunder-shield`, `/puzzles/blunder-training`, `/puzzles/mistakes`, `/supercoach/challenge`, `/supercoach/sparring/free/[personaId]`, `/supercoach/sparring/game/[id]`, `/pricing`, `/shop`, `/blog`, `/benchmarks/brilliant`, `/signin`.

---

## 5. Entitlement map (verbatim from shipped client)

The client ships a full feature→paywall table, including the **server file paths** that enforce each rule:

| Feature | Free tier | Enforced at (server) |
|---|---|---|
| `arena` | subset (games/starts per course) | `app/api/arena/game/start/route.ts`, `lib/arena/server/caps.ts` |
| `blunder-shield` | paid | `app/api/blunder-shield/{,session,next,attempt}/route.ts` |
| `blunder-training` | paid | `app/api/blunder-training/{,session,attempt,fallback-puzzles,explain}/route.ts` |
| `mistakes` | paid | `app/puzzles/mistakes/page.tsx` |
| `woodpecker` | subset (excludes `requires_supercoach`) | `middleware.ts`, `lib/access/supercoach-woodpecker-guard.ts`, `services/woodpecker/WoodpeckerService.ts` |
| `challenge` | paid | `app/api/supercoach/challenges/route.ts`, `app/api/supercoach/bot/move/route.ts` |
| `sparring` | subset (`kid`, `cabin-boy`) | `middleware.ts`, `app/api/supercoach/sparring/games/route.ts` |
| `openings` | subset (2 courses, 5 lines/course) | `services/openings/gating.ts`, `app/openings/review/page.tsx` |
| **`game-review`** | **open** | `middleware.ts` |
| `daily-puzzle` | open | `middleware.ts` |

**Game review is not paywalled** (`access: "open"`). The marketing copy is about *unlimited* reviews vs. a competitor's limits — the client gate is only `middleware.ts`. This is why a review can be observed without any bypass.

---

## 6. Client-visible API surface

`/api/broadcast`, `/api/cdn-fallback`, `/api/changelog/{content,reactions,state,suggestions}`, `/api/changelog/roadmap/vote`, `/api/chess/games/store`, `/api/daily/progress`, `/api/feedback`, `/api/live-stats`, `/api/pricing/{lifetime-offer,welcome-offer}`, `/api/status/{chesscom,report}`, `/api/streak`, `/api/streak/{guest-merge,notice}`, `/api/support/upload`, `/api/user`, `/api/user/{profile,subscription,tz}`.

Plus the review/puzzle handlers named in §5 (not in the string inventory because they are called through typed helpers, not literal fetch paths).

**Supabase tables read from the browser:** `games`, `puzzle_attempts`, `woodpecker_attempts`, `puzzle_blunders_session`, `puzzle_blunder_shield_session`, `sparring_games`, `sparring_free_games`, `bot_challenge_attempts`, `opening_course_progress`, `opening_review_queue`, `supercoach_report_reads`, `user_streaks`, `username_logs`.

---

## 7. Game review — what the client actually contains

### 7.1 The report arrives precomputed

The review page never grades a move. It receives a `metrics` object and renders it:

```
metrics.accuracy.precision        // number — the "Accuracy" percentage, per side
metrics.accuracy.qualities        // string[] — one entry per graded move
metrics.classification.has_brilliant  // boolean
metrics.classification            // server-side grading summary
```

Per-move server payload consumed by the view:

```
san, uci, lan, from, to, color, piece, ply,
fen_before, fen_after,
best_move_uci, best_move_san,
quality,                 // the grade
eval_before, eval_after, mate_before, mate_after,
top_moves[] { pv[], move_uci, eval, mate },
win_pct_loss             // present only when the server sends it
opening { name, eco }
```

The view maps `win_pct_loss → winPctLoss` and displays it; it never computes it.

### 7.2 The ten-grade taxonomy

```
brilliant, very_good, best, excellent, good, theoretical,
inaccuracy, mistake, miss, blunder
```

Rendering map (mascot + colour) found verbatim:

```
brilliant → expression "victorious", fx sparkle+glow, tone "success"
good      → "proud",     fx nod
inaccuracy→ "skeptical", tone "warning"
mistake   → "deadpan",   tone "error"
miss      → "deadpan",   tone "error"
blunder   → "shocked",   fx shake, tone "error"
```

### 7.3 Local analysis board (separate from the report)

```
depth: 14 (default), multiPv: 3
depthCap: 99 when unlocked, else settings.engineDepthCap
cp → pawns: cp / 100; mate via WHITE_MATE_SCORE / BLACK_MATE_SCORE
lines: best-first, top 3 rendered
```

This is a Stockfish instance in the browser for the "explore" board. It does not feed the report.

### 7.4 The part that is NOT in the client

Searched the full mirror **and** the review bundle for `winPercent`, `win_prob`, `winningChances`, `cpLoss`, `centipawnLoss`, `classifyMove`, `accuracy =`, and threshold literals. **Zero hits.**

Conclusion: the grading rules — the win-percentage-loss thresholds per grade, the Brilliant/Sacrifice detection, and the accuracy formula — are computed **server-side** and shipped only as finished `quality` / `precision` / `win_pct_loss` values. They cannot be recovered from static client code. Recovery would require either the server source or black-box probing of the review API with an account — the latter is a ToS/paywall boundary I have not crossed and would not cross without your explicit call.

---

## 8. Limitations

- **Not "all of chessigma.com."** Coverage is the homepage/dashboard build plus the three public route bundles. Puzzle trainers, openings, sparring, and the app shell were never fetched.
- **One REA run failed** (§2). The successful one covered a single file.
- **No runtime capture.** No HAR, no executed bundle, no authenticated session. All conclusions are `shipped-artifact` authority.
- **Server behavior is inferred from consumption shape**, not observed.
- The 92 MB `rea-site-report.json` is an error object; `rea-site-err.log` holds the timeout.

---

## 9. Reproduce

```bash
# inventory + keyword scan of the mirror
node chessigma-analysis/extract.mjs
node chessigma-analysis/extract2.mjs      # endpoints, tables, accuracy/classification windows
node chessigma-analysis/extract3.mjs      # the review bundle specifically

# re-fetch a route bundle
curl -sL https://chessigma.com/games/<id> | grep -o '/_next/static/chunks/app/[^"]*\.js'

# REA, with the timeout it asked for
npx rea-agents@latest analyze-javascript-application ./site --analysis-timeout-ms 900000 --json
```

## 10. Deep pass addendum (2026-10-29) — runtime capture and corpus

This section supersedes the static-only conclusions in §7.4. Details live in
`API-FLOW.md`, `DATA-CONTRACT.md`, `CLASSIFICATION-ANALYSIS.md`, `ACCURACY-ANALYSIS.md`.

### How the report is actually delivered

- The review is read **directly from Supabase REST**, not from a Next.js API route:
  `game_metrics?select=color,metrics` and `game_analysis?select=analysis_data&game_id=eq.<id>`.
  Captured with Playwright: 237 requests, 10 JSON bodies, 0 errors.
- There is **no public `GET /api/games/<id>`** — those paths 404. The only write path seen is
  `POST /api/games/<id>/coach-note`.
- A single row read returns the whole precomputed report; **no SSE, WebSocket or polling**.

### Corrections to §7

| Earlier claim | Now |
|---|---|
| `win_pct_loss` is consumed but never computed client-side | Still true, but it is **not in the stored payload at all** — only in the richer live API shape. Public pages reconstruct loss from consecutive `evaluation` values. |
| `bestMove`/`bestMoveEval` give the mover's optimum | **Wrong.** `bestMove` is the *opponent's best reply*; `bestMoveEval` duplicates the post-move `evaluation`. |
| Grading thresholds unrecoverable | **Partly recovered** empirically from 3,101 graded moves (see below). |

### Empirical grading model (ESTIMATED)

52 public reviewed games, 3,363 graded moves at depth 14. Grades separate on **win%-loss, not
centipawn loss** (`good` reaches 828 cpl while `blunder` starts at 240). Round cuts **2 / 5 / 10 /
20** explain 91.3% of 1,575 loss-bearing moves; free-cut fitting gives `[2.25, 5.75, 11.75, 23]` at
94.7%. `best`, `very_good` and `brilliant` are all **zero-loss** labels separated by context
(sacrifice / difficulty / book), not by score drop. `miss` never appeared in the corpus.

### Brilliant, from the vendor's own documentation

The public `/benchmarks/brilliant` page states the detector's four gates (chosen not forced; real
material gift; must hold up; real fight) and five sacrifice shapes (indirect, ignoring the threat,
hanging it on purpose, sacrifice by capture, exchange sacrifice). Published: 93/100 chess.com
brilliants caught, 95% precision, 0.7 false calls per 1,000 ordinary moves, v3 dated 2026-07-31.
The same page serves `GET /benchmarks/brilliant/data` — 100 real games with the labelled brilliant
ply, which is a usable regression corpus.

### Accuracy (ESTIMATED)

Across 104 side-rows, `precision ≈ 90.918 − 4.959 · meanWinPercentLoss` (RMSE 5.00). Lichess's own
move/game accuracy model fits at RMSE 17.4 / 13.4, so **Chessigma does not use the Lichess formula**.
The exact formula is not recovered; additive variants fit within noise (4.77–5.00).

### OCC side

Production classification was left untouched. Added `packages/chess-core/src/winloss.js` plus
`test/winloss.test.js` as an opt-in, separately-tested win%-loss ladder, with a provenance header and
real corpus fixtures. No commit was made (`occ-release/AGENTS.md` forbids commits in this repo).

## 11. Remaining next steps

1. Complete coverage of the other product surfaces (puzzles, openings, sparring) — still unfetched.
2. Pin the brilliant/very_good discriminator with a larger labelled sample (see Phase 2 below).
3. Wire the win%-loss ladder into `classifyMove` behind a flag only after it beats the current
   centipawn rules on the OCC test fixtures.

## 12. Phase 2 addendum (2026-10-29) — independent validation

Details: `THRESHOLD-VALIDATION.md`, `ACCURACY-VALIDATION.md`, `BENCHMARK-VALIDATION.md`,
`BRILLIANT-MODEL.md`, `MISS-INVESTIGATION.md`.

**Data now collected:** 115 public reviewed games total — the original 52 plus 63 disjoint games
from a different offset window of the same public table, 0 overlaps by game id and 0 duplicate move
lists. 7,126 graded moves.

**Thresholds — validated (STRONGLY INFERRED).** On 57 held-out games (1,778 loss-bearing moves):

| Ladder | Train | Held-out | 95% CI |
|---|---|---|---|
| round 2/5/10/20 | 86.8% | 86.0% | 83.2–88.7 |
| fitted 2.25/5.75/11.75/23 | 94.7% | **94.9%** | 93.9–95.8 |
| joint refit | 95.0% | 95.5% | 94.4–96.5 |

The fitted cuts reproduce out of sample. Cuts are stable across colour, phase, position strength
and move type (first cut 2.25 and second 5.75 in every slice; last cut between 20 and 23.5), so no
context-sensitive ladder is justified. Every classification error is between **adjacent** grades.

**Accuracy — validated (STRONGLY INFERRED).** `precision ≈ 90.918 − 4.959 · meanWin%Loss` scores
**RMSE 4.44 / MAE 3.45** on 112 held-out player-sides (train: 5.00), correlation −0.912. A capped
mean-loss variant reaches 4.07 but adds a tunable constant for a gain inside one standard error.

**Brilliant — negative result (ESTIMATED).** Built a four-gate classifier from the vendor's published
description and evaluated it against the 100-game public benchmark (50 games engine-analysed at depth
8, game-level split, 24 held-out positives). Held-out precision **0.057**, recall **0.208**, 49
false calls per 1,000 ordinary moves against the vendor's published 0.7. No tuning point on the
frontier reached 0.5 precision. **Not integrated into OCC.**

**Miss — still UNKNOWN, now precisely so.** The label is real and client-side counters exist
(`whiteMisses: r(n,"miss")`), but the stored `analysis_data` schema has **no** miss fields and 0 of
7,126 graded moves carry the label. No rule was invented; a testable definition is proposed in
`MISS-INVESTIGATION.md`.

**OCC changes.** `winloss.js` now carries the validated cuts `2.25/5.75/11.75/23`, keeps the round
cuts exported as an alternative, and adds `accuracyFromMeanWinLoss` + `summarizeSide` for per-side
aggregation. Tests: 12 new, all passing; full chess-core suite 46/46. Production `classifyMove`
unchanged.

## 13. Phase 3 addendum (2026-10-29) — labelled negatives, integration, verification

**Metric correction (important).** Phase 2's brilliant precision of 0.057 was computed against
**unlabelled** plies. The benchmark tags one ply per game and the vendor screened 671 brilliants down
to 100, so unflagged moves are unlabelled, not confirmed negatives. Corrected status:

| Metric | Status |
|---|---|
| Recall 0.208 | confirmed measurement (labelled denominator) |
| Precision 0.057 | proxy, lower bound |
| 49 false calls / 1,000 | proxy, upper bound |

**Labelled hard-negative set (`NEGATIVE-MINING.md`).** Built from the 115-game corpus, where every
move carries an explicit grade: 109/115 games reconstructed from `from`/`to` (the stored `pgn` is
empty and moves carry no `uci`), 6,592 labelled non-mate moves, **10 labelled brilliants**, and
**2,435 sacrifice-shaped non-brilliant hard negatives**. The same gate model scores **precision
0.0052** (1 TP, 193 FP) recall 0.100; static-only scores 0.0032/0.700. All 10 brilliants pass the
candidate filter, so the failure is in the gates. Errors concentrate in "captures that give
material back" (176/725 flagged).** Brilliant classification remains rejected — now on labelled
evidence, from a second independent pipeline.**

**Integration.** `packages/chess-core/src/winloss.js` + its test were copied into the clean
integration worktree `C:\occ-final` (`integrate/final` @ `188efbc`). Tests there: chess-core
**79/79**. Production `classifyMove` untouched; no brilliant code shipped.

**Lane A (depth 22).** Wired into `occ-final` (`apps/api/scripts/brilliant-depth22.cjs`). Tolerance:
100 games replayed, 34 labelled not-top plies, 134 positions planned. A resume with the native engine
present (`C:\Tools\stockfish\stockfish.exe`) found only **3** positions cached at depth 22 and
completed 6 further searches before stopping — so the 104 searches recorded in the earlier log did
**not persist**, and real progress is ~3 of 131 planned searches. **No depth-22 conclusion is
claimed.**
