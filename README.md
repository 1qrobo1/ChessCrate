# ChessCrate

**ChessCrate** is a free, open-source, local-first chess game reviewer and training suite — live now at **[chesscrate.1qrobo1.workers.dev](https://chesscrate.1qrobo1.workers.dev)** with no signup, no ads, and no cloud account. It combines the post-game training loop usually split across paid subscriptions (unlimited Stockfish 19 reviews, blunder drills, opening prep, Woodpecker sprints, and Maia sparring) into one offline-capable browser workspace.

**Try it in 5 seconds:** Open the live app and click **Try Demo Games** on the dashboard to review five historical classics locally without connecting an account.

[![License: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-blue.svg)](LICENSE) [![Live app](https://img.shields.io/badge/live-chesscrate.1qrobo1.workers.dev-76E2A3.svg)](https://chesscrate.1qrobo1.workers.dev) [![CI](https://github.com/1qrobo1/ChessCrate/actions/workflows/ci.yml/badge.svg)](https://github.com/1qrobo1/ChessCrate/actions)

<img width="1891" height="978" alt="Screenshot 2026-12-22 135705" src="https://github.com/user-attachments/assets/2930c261-1289-485d-8037-3851e41eb9ab" />

https://github.com/user-attachments/assets/5c8b8dc2-ebf6-4572-a12f-fa9ffa7534ea


## Highlights

| Area | What you get |
|---|---|
| **Stockfish 19 WASM review** | Unlimited local game reviews from Chess.com, Lichess, or PGN with Turbo Boost, Lichess-style accuracy, and deterministic board-verified explanations. |
| **7-piece Syzygy tablebases** | Exact endgame verdicts layered directly onto game reviews and free analysis. |
| **96/100 brilliant benchmark** | Open-source move classifier detecting direct, indirect, and desperado sacrifices (**96/100 recall**, **0.40 FP/1k** on the public Chessigma benchmark) with an in-app **Wrong grade?** flag. |
| **8×8 Blunder Heatmap & Fix** | Click any square on the board to drill mistakes from your own games, backed by a spaced-repetition queue and **Practice Mistakes** (passes any good move). |
| **Chess DNA & Clock Pacing** | Cross-game breakdowns across Openings, Blunders, Tactics, Conversion, and time-trouble habits. |
| **Woodpecker & Puzzle Hub** | 5-cycle Woodpecker Method sprints, **Intuition Storm**, Mate Drill, Quiet Moves, and **Blunder Shield** two-choice trap dilemmas. |
| **Openings & Play vs Book** | **Opening Weakness Finder** (scans your games for leaks), Opening Guides with pawn-break plans, **Play vs Book**, GM models, and **Lichess Study import**. |
| **Maia & adaptive sparring** | Play full games and endgames against human-like Maia bots (400–2200) plus adaptive personas. |
| **Deep study drills** | Prophylaxis thinking-process trainer, Blindfold visualization, Guess the GM Move, Maneuvers, and Eval Drill. |
| **10 themes + Custom Studio** | Ten built-in themes, Custom Theme studio, 14 board presets, `Ctrl/⌘+K` command palette, and vim-style shortcuts. |
| **Opt-in Ollama / BYOK Coach** | Off by default; when enabled, runs tool-verified Stockfish checks via built-in offline mode, auto-detected local **Ollama**, or your own API key. |
| **Local-first & offline PWA** | IndexedDB storage, 1-click single-file JSON backup/restore (up to 50 MB), installable PWA, and zero analytics or telemetry. |

See **[FEATURES.md](FEATURES.md)** for the complete structured inventory.

## Architecture

ChessCrate is an npm workspaces monorepo:

- `apps/web` — React + Vite frontend, Stockfish 19 WASM worker pool, PWA shell, and the static Cloudflare Worker (`site-worker.js`).
- `apps/api` — Express API for local/self-hosted mode: native Stockfish engine pool, codebase ZIP export, and the optional `/api/feedback` endpoint.
- `packages/chess-core` — shared chess rules, move classification, Brilliant sacrifice model, and accuracy math.
- `packages/scoresheet-core`, `packages/occ-contracts` — shared scoresheet and contract utilities.

## Run locally

### Requirements

- **Node.js 20 or newer** (verified on Node 24 — run `node --version` to check)
- **Stockfish** (optional for the web-only hosted build, required for native reviews through the local API)

### Stockfish setup

Stockfish is not bundled for the local API.

1. Download a release from [stockfishchess.org/download](https://stockfishchess.org/download/).
2. Place the binary as `stockfish.exe` at the repository root **or** set `STOCKFISH_PATH` to its full path.

### Quick start (private, this PC only)

1. Run `npm install` once on a fresh checkout.
2. Double-click **`start.cmd`** (or run `npm start`).
3. The first run builds the web app, then the API and web app start on `127.0.0.1` and open `http://127.0.0.1:5000`.
4. Press **Ctrl+C** to stop. If the window was closed, double-click **`stop.cmd`** to clean up.

`npm start` builds the web app when the production build is missing or stale, serves the web app from the API on a loopback-only port, and never starts the Vite development server.

### Development

```sh
npm run dev:all     # Express API on 127.0.0.1:5000 + Vite dev server on 127.0.0.1:5173
npm test            # workspace tests
npm run build       # production build of apps/web into apps/web/dist
npm run lint        # repo lint script
```

Set `WEB_PORT` and/or `API_PORT` to run parallel checkouts side by side; both servers fail fast when a port is already taken.

### Tests and gates

```sh
npm test --workspaces --if-present
npm run build --workspace=@openchesscoach/web
node --test apps/web/test/copy-purge.e2e.test.mjs
npm run sweep:layout --workspace=@openchesscoach/web
```

The browser-based gates use Playwright Chromium and start their own Vite or preview server. Engine-dependent API tests skip when Stockfish is not installed.

## Self-hosting and deployment

The production web build is a static PWA plus the small Cloudflare Worker in `apps/web/site-worker.js`:

- Static files and the SPA shell are served from `apps/web/dist` (built by `npm run build --workspace=@openchesscoach/web`).
- The Worker handles `POST /api/feedback` and returns JSON 404 for other `/api/*` routes; `/sitemap.xml` and `/robots.txt` are served directly as static files.
- `wrangler.jsonc` defines the assets directory, SPA fallback, and Worker-first `/api/*` routing. Deploy with `npx wrangler deploy` after building.
- Set `DISCORD_WEBHOOK_URL` as a Worker secret to forward feedback to Discord; without it, feedback is logged only.
- To self-host the full local stack instead, run `npm start` behind your own reverse proxy. The codebase ZIP export is available only when the local API is detected, and the UI hides that control on the hosted static site.

`/sitemap.xml` and `/robots.txt` live in `apps/web/public` and are copied into `dist` on build. Update the canonical host there and in `apps/web/index.html` plus `apps/web/src/routes/route-manifest.js` if you deploy to a custom domain.

## Privacy and network requests

There is no ChessCrate account, analytics SDK, telemetry endpoint, or remote application backend. On the hosted site, reviews run in your browser with Stockfish 19 WASM, and games, reviews, training progress, settings, and navigation layout stay in this browser (IndexedDB with a localStorage fallback). In local API mode, analysis goes only to the Express API on your machine.

With all optional features off, browser-originated remote requests are limited to public Chess.com or Lichess endpoints you explicitly use for importing games or ratings. Optional, user-initiated requests:

- **Lichess Opening Explorer / study import:** requests go to `explorer.lichess.org` or `lichess.org` and include the configured Lichess token. Nothing is sent until you use those features.
- **ChessCrate Coach:** only when enabled and you ask a question; requests go to your configured local Ollama endpoint or your configured OpenAI-compatible endpoint, and the cloud endpoint receives only the game or position details needed to answer.
- **YouTube:** curated lesson players mount a privacy-enhanced `www.youtube-nocookie.com` embed only after you click Play Lesson; external links open `www.youtube.com` in a new tab.
- **Beta Feedback (`POST /api/feedback`):** only sent when you explicitly submit the Feedback modal. It attaches lightweight diagnostics (route, viewport size, PWA mode, beta version) and includes the current game PGN only if you opt in. Forwarded server-side to `DISCORD_WEBHOOK_URL` when configured.

### Backup, restore, and clear data

Settings → Data & Storage provides:

- **Export Backup (.json)** downloads `chesscrate-backup-YYYY-MM-DD.json` locally, including connected public usernames, reviewed games, blunder repeat pool, progress, settings, and navigation layout.
- **Import Backup (.json)** validates the file before applying it.
- **Clear all account data** removes connected public usernames, cached ratings and history, and the optional Lichess study token while leaving saved reviews and training progress intact.

The settings backup helper writes `chesscrate-settings.json` and its import accepts both `chesscrate-settings.json` and legacy `openchesscoach-settings.json` files. It contains navigation layout and public account settings only — never tokens, API keys, rating caches, or game history. Backups are local files, not accounts: nothing is uploaded when you export, import, or clear.

## Environment variables (local API)

| Variable | Default | Purpose |
|---|---|---|
| `API_PORT` / `PORT` | `5000` | API and one-port production listen port. |
| `WEB_PORT` | `5173` | Vite dev-server port and default loopback CORS origin. |
| `STOCKFISH_PATH` | `<repo root>/stockfish.exe` | Path to the native Stockfish binary. |
| `STOCKFISH_WORKERS` | `min(cpus, 4)` | Native engine pool size (1–10). |
| `STOCKFISH_HASH_MB` | `256` | Stockfish hash table per worker (256–512 MB). |
| `OCC_MAX_ANALYSES` | `2` | Maximum concurrent analyses per client IP. |
| `OCC_RATE_LIMIT` | `30` | Analysis requests allowed per client IP per minute. |
| `OCC_MAX_QUEUE` | `20` | Maximum queued analyses per client IP. |
| `OCC_QUEUE_TIMEOUT_MS` | `30000` | How long a queued analysis may wait for a slot. |
| `ALLOWED_ORIGINS` | loopback Vite origin | Development-only CORS allowlist. |
| `DISCORD_WEBHOOK_URL` | unset | Optional Discord webhook for `POST /api/feedback`. |
| `RATING_MODEL_PATH` | user-app-data folder | Optional RatingNet ONNX model for the experimental game-level rating estimate. |

## License and credits
[![As seen on Open Source Alternatives](https://www.opensourcealternatives.to/badge-osa.svg)](https://www.opensourcealternatives.to)

ChessCrate is licensed under the GNU Affero General Public License, version 3 only (AGPL-3.0-only). See [LICENSE](LICENSE). Third-party credits live in [ATTRIBUTIONS.md](ATTRIBUTIONS.md) and [NOTICE](NOTICE), and tracked work lives in [OPEN_ISSUES.md](OPEN_ISSUES.md).

## Using the Move Classifier & Attribution

You are free to use ChessCrate's move classifier and supporting code under the terms of AGPL-3.0-only. If you reuse the classifier or host a modified version over a network, you must provide the corresponding source under AGPL-3.0-only and preserve the notices in [NOTICE](NOTICE) and [ATTRIBUTIONS.md](ATTRIBUTIONS.md).

If you build a chess review product with ChessCrate's classifier, linking back is optional but recommended. Copy this badge snippet:

```html
<a href="https://chesscrate.1qrobo1.workers.dev" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:999px;background:#0b1220;color:#f1f5f9;font:600 13px/1.2 ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;text-decoration:none;border:1px solid rgba(255,255,255,0.14)"><span aria-hidden="true" style="width:8px;height:8px;border-radius:50%;background:#76e2a3;box-shadow:0 0 0 2px rgba(118,226,163,0.25)"></span>Review Powered by ChessCrate</a>
```
