> ## This is the canonical checkout.
>
> `C:/Base/ChessCrate` (`1qrobo1/ChessCrate`) is the active repository checkout for ChessCrate / OpenChessCoach.
> Pair this engineering & verification contract with `design.md`.
* * *

# ChessCrate / OpenChessCoach — Agent Instructions & Guardrails

## Protected paths & safety

- Do not read, search, list, or open `packages/chess-core/data/` or `C:\Base\chess-data`. Scope searches to `apps/` and `packages/chess-core/src` (or `packages/chess-core/test`).
- Never modify, copy into the repo, or commit personal user backup files (`chesscrate-backup-*.json`) or untracked `chesscrate-demo.mp4`.
- Do not modify classifier thresholds, Stockfish 19 WASM settings, `/api/feedback`, `wrangler.jsonc`, `apps/web/public/_headers`, Google Search Console verification tag, or `apps/web/src/state/ui-styles.test.mjs` unless explicitly requested.
- Keep `package-lock.json` as the only lockfile: never commit `bun.lock`, `bun.lockb`, `yarn.lock`, or `pnpm-lock.yaml` (Cloudflare auto-detects them and runs a frozen install that fails on drift); after any dependency change run `npm install` and commit the updated `package-lock.json`.

## 1. No Shallow Route Sweeps

A route verification check is **incomplete** until every inner sub-tab, `FilterBar` segment, modal, and primary interactive control on that route is clicked and exercised.

## 2. No Toy / Placeholder Benchmarks

Never claim a performance, memory, or crash fix is verified using only empty state, 5 demo games, or uniform synthetic fixtures. Always run `npm run test:scale` (100+ realistic games) and pass its `assertRealisticDataset` gate.

## 3. Hard Main-Thread & Memory Budgets

- Never run `O(games × plies)` scans, `chess.moves({ verbose: true })`, or synchronous `detectMoveMotifs` / `buildTacticsReport` inside React render, `useMemo`, or tab-click handlers.
- Multi-game scans must use chunked async yielding (`AbortSignal`, ~10–16 ms slices) or Web Workers with a lightweight loading state.
- Any interaction or tab switch with a main-thread long task or `maxRafGap > 250ms` at 100-game scale is a **FAIL**, even with 0 console errors.
- Module caches must be bounded LRU; derived collections must not retain heavy full `review` objects unnecessarily.

## 4. Placeholder & Cross-Variable Integrity

Missing, stub, or placeholder fields (unreviewed games, missing clocks, `"?"` / `"Unknown"` openings, `null` / `NaN` evals, malformed FENs) must never produce `NaN`, `Infinity`, `undefined`, or `[object Object]`, and must never silently dilute or corrupt unrelated metrics (averages, winrates, Elo, pacing, or counts). Keep `apps/web/src/state/placeholder-integrity.test.mjs` passing.

## 5. Mandatory Before/After Table & Cross-Engine Verification

- Reproduce and record baseline metrics (`ms`, peak heap/RSS, `maxRafGap`, DOM nodes) **before** editing code for performance/crash tasks.
- Verify heavy/crash fixes in **both Playwright Firefox (Gecko) and Chromium**.
- Treat **any** red test in `npm test --workspaces --if-present` as a blocker — never shrug off "known failures".
- Run `npm run test:scale`, `npm run test:visual`, `node --test apps/web/src/state/ui-styles.test.mjs`, `node --test apps/web/src/state/agent-guardrails.test.mjs`, and `node --test apps/web/src/state/placeholder-integrity.test.mjs` before finishing.

## 6. Screenshot & Independent Visual Review

- UI, layout, and CSS changes are **not** verified by DOM assertions or exit codes alone. Run `npm run test:visual` to capture desktop (`1440×900`) and mobile (`390×844`) screenshots across both `forest-club` and `frutiger-aero` themes into `.visual-review/` (gitignored).
- Actually inspect the rendered PNGs — and for non-trivial UI/CSS fixes, use an independent clean-context visual reviewer to grade before/after screenshots for clipping, double-nested input borders, bloated banners, misaligned widths, low contrast, mobile overlap, and placeholder text leaks.
- Fix any real visual defect surfaced by the review before committing.
