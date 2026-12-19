# Open issues

## Rating pilot low-band coverage

**Status:** Open — revisit in a future session.

Phase-weighted CPL remains the best rating-estimation result so far; it
reduces the quiet-endgame distortion seen in the reference games. It is still
not close to beta-ready: the eight-player validation had only one estimate
within ±150 of the Chess.com estimate, and the low-band comparisons are
censored below the pilot's 800 floor.

The accuracy-based pivot did not improve coverage. In that validation, Game 2
mapped above the lookup's upper range (`>2399`), while Games 3 and 4 remained
below its lower range (`<800`); none of the eight estimates was within ±150.
The rating-estimate feature should be treated as an open research problem, not
a quick-fix calibration task.

Move classification is a separate feature and is in substantially better
shape; it appears close to the current beta bar, subject to its own validation.
Do not hold that assessment hostage to the rating-estimate research gap.

**Follow-up:** Revisit rating estimation with a broader research and evaluation
plan, including adequate coverage below 800 and better reference validation.
Treat censored lookup bounds as boundaries, not precise point estimates.

## Deferred engineering items

### Review memoization and concurrency

**Status:** Resolved — both the API (`apps/api/src/review.js`) and browser review path (`apps/web/src/engine/client-engine-logic.js`) memoize searches per position/depth/MultiPV, run bounded concurrency via `work-queue.js` with abort-signal propagation, and persist full-depth browser evaluations in the IndexedDB + memory LRU cache (`apps/web/src/engine/review-position-cache.js`). Verified with exact repeat reuse tests and a 100-game overlap parity check with zero classification drift.

### Fetch timeouts in the web API client

**Status:** Resolved — `fetchWithTimeout` plus per-endpoint `REQUEST_TIMEOUTS`
now cover review/analyze/stream-connect in `apps/web/src/api/client.js`.

`apps/web/src/api/client.js` has no overall timeouts on `/api/review`,
`/api/analyze`, or the analysis stream — a wedged API leaves the UI spinning
forever. Add `AbortSignal.timeout`-based deadlines per endpoint class.

### Review library persist ordering

**Status:** Resolved — `apps/web/src/state/library.js` serializes and coalesces IndexedDB/localStorage snapshot writes through one promise queue so older snapshots cannot commit after newer ones.

### Partial results on engine failure

**Status:** Resolved — `apps/api/src/engine.js` throws typed `EngineError` codes mapped via `ENGINE_ERROR_STATUS` in `apps/api/src/server.js` (replacing message-regex matching), and review error responses include structured error codes.

### Input size caps

**Status:** Resolved — PGN bodies and game counts on `/api/import/pgn` and `/api/puzzles/generate`, the `records` payload on `/api/puzzles/generate` (`MAX_RECORDS_CHARS`), upstream import streams (`readCappedText`), and `/api/feedback` payloads are all size-capped.

### SSE heartbeat

**Status:** Resolved — `/api/analyze/stream` emits `: ping` keepalives
(`SSE_HEARTBEAT_MS`, configurable) and is covered by a passing test.

`/api/analyze/stream` sends no keepalive comments, so intermediaries may idle-kill
long analyses. Add a ~15 s `: ping` heartbeat cleared on close.

### Import origin check

**Status:** Resolved — the Chess.com import route asserts each archive URL's
origin is `https://api.chess.com` before fetching, with a passing test.

The Chess.com import route fetches archive URLs verbatim from the upstream JSON.
Assert each URL's origin is `https://api.chess.com` before fetching.

### Chess.com rating curve weakness, 1000–1199

**Status:** Open — research.

The Chess.com calibration curve is weak in the 1000–1199 band; estimates there
should not be trusted beyond the reported interval until refit with more reference
games.

### Accuracy vs. Chess.com gap

**Status:** Open — research.

Internal accuracy numbers and Chess.com's Game Review accuracy diverge
systematically; the gap is documented but not yet reconciled. Related to the
rating-estimation research gap above.

### Work-queue first-rejection waste

**Status:** Resolved — `apps/api/src/work-queue.js` raises a shared `failureRaised` signal on the first rejection so remaining workers stop immediately instead of draining the rest of the queue.

### Bot move route lacks a request deadline

**Status:** Resolved — `POST /api/bot/move` in `apps/api/src/server.js` races engine searches against a configurable `botDeadlineMs()` deadline, aborts the shared `AbortController`, and returns `504` on timeout.

### Coach replies trust client-supplied records

**Status:** Resolved — `POST /api/coach` validates client-supplied review records with `reviewRecordsProblem(req.body?.review)` before building coach prompts.

### Upstream JSON parsed before status check

**Status:** Resolved — upstream HTTP fetches in `apps/api/src/server.js` check `response.ok` before parsing response bodies.

### Engine batch-queue throughput under load

**Status:** Open.

`apps/api/src/engine.js` (~lines 313–331): under sustained interactive demand
the batch queue gets ~1 of 4 slots. Acceptable, but documented so the tradeoff
is deliberate.

### Review accuracy vs ACPL book-move consistency

**Status:** Open.

`apps/api/src/review.js` (~lines 90–91): ACPL excludes book moves but
`lichessGameAccuracy` is computed without the book-move exclusion, so the two
summary metrics use slightly different move sets. Changing this shifts
user-visible accuracy numbers, so it needs a deliberate decision.

### Bot persona mistake diversity

**Status:** Open.

`apps/api/src/bot.js` (~line 119): only the best move plus 2 random
alternatives are evaluated per move, capping beginner-persona mistake realism.
Design note for a future persona-quality pass.

### Web client request deduplication

**Status:** Resolved — `requestReview` in `apps/web/src/api/client.js` tracks active in-flight reviews in an `inFlightReviews` map keyed by normalized PGN/depth/profile/fastMode with caller-isolated `AbortSignal` wrappers, so rapid duplicate submits share one run while aborting one caller never fails another.

### App state cascade re-renders

**Status:** Open.

`App` in `apps/web/src/main.jsx` still holds 20+ `useState` hooks; any
toast/message/batch update re-renders the whole tree. Planned: split
library/training/UI state into contexts with selector-style subscriptions.

### Missing prop validation in web components

**Status:** Open.

There are no prop-types or TypeScript across `apps/web/src` components, so
malformed props surface as runtime errors. Planned: prop-types as a quick
pass, TypeScript as the durable fix.

### No per-page error boundaries

**Status:** Resolved — `apps/web/src/components/PageErrorBoundary.jsx` wraps routed page surfaces in `apps/web/src/main.jsx` (resetting automatically on route changes) with retry and Dashboard recovery controls.

### Woodpecker pool normalization blocks the main thread

**Status:** Open.

`normalizePublicWoodpeckerPuzzles` (`apps/web/src/state/training.js`) replays
every puzzle through chess.js on the main thread whenever the pool refreshes.
Planned: normalize in a Web Worker or cache normalized positions in IndexedDB.

### Opening explorer request deduplication

**Status:** Resolved — `OpeningExplorerPanel` in `apps/web/src/pages/openings.jsx` deduplicates concurrent requests in a module-level `inFlightExplorerRequests` map keyed by normalized FEN and explorer parameters.

## External reference review (Chesskit, Wintrchess)

**Status:** Tracked — full analysis in `docs/reference-comparison.md`.

Chesskit and Wintrchess were evaluated as reference baselines (both GPL-3.0, cloned read-only into
the gitignored `references/` directory, branches preserved). No reference code was copied. The
comparison found that OpenChessCoach leads on engine lifecycle, search memoization, classification
verification, input hardening and tests (21 test files against zero in either reference), and trails
on review-surface features and opening data.

**Identity caveat:** the request named WintrChess and ChessItUp. WintrChess matches the clone, but
Chesskit is not Chess It Up — `chessitup.com` is a separate product with a different grading scheme
and no public repository, so the evaluation above is a substitute baseline. See
`docs/reference-comparison.md` §"Reference identity check".

### Shipped

- **Annotated PGN export.** `packages/chess-core/src/pgn.js` (`toAnnotatedPgn`) writes headers,
movetext, standard NAGs and classification comments, with line wrapping and SetUp/FEN handling.
Exposed as *Export PGN* on the review summary (clipboard, with a file-download fallback). Covered
by `packages/chess-core/test/pgn.test.js`.

- **Emit `brilliant` and `miss`.** Implemented in `packages/chess-core` and `apps/api/src/review.js`
with stability verification and per-game caps.
- **Terminal-position short-circuit.** `terminalPositionEvaluation` in `apps/api/src/review.js`
synthesizes checkmate/draw evaluations without spending an engine search at depth 0.
- **Engine-lines panel, evaluation bar, and captured material.** Rendered in `AnalysisWorkspace`
alongside interactive move-by-move coaching.
- **Web in-flight request deduplication & exact browser position cache.** Shared signal-aware
`inFlightReviews` map (`apps/web/src/api/client.js`) and IndexedDB + memory LRU exact position
cache (`apps/web/src/engine/review-position-cache.js`).

### P1 — remaining

- **FEN-keyed opening index.** Replace `bookOpeningName`'s linear SAN-prefix scan with an exact
position lookup so positions beyond the book also get a name. Build the table independently; do not
import the reference JSON files (undocumented upstream provenance).

### P2

- **Optional cloud-eval fast path**, off by default and clearly disclosed (privacy policy §10).
- **`UCI_Elo`-limited sparring** as an additional persona dimension alongside tilt.
- **Persistent variation tree** (Wintrchess `StateTreeNode`/`AnalysisSession` model) — an
architecture change, not a patch.
