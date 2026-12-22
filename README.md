# ChessCrate

**ChessCrate** is a free, local-first chess game reviewer and training suite you can use now at **[chesscrate.1qrobo1.workers.dev](https://chesscrate.1qrobo1.workers.dev)** — no signup, no account, and your games stay on your device. Review games with Stockfish 19, turn your mistakes into puzzles, drill openings and endings, and play human-like Maia sparring games, all in the browser.

[![License: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-blue.svg)](LICENSE) [![Live app](https://img.shields.io/badge/live-chesscrate.1qrobo1.workers.dev-76E2A3.svg)](https://chesscrate.1qrobo1.workers.dev)

## Highlights

| Area | What you get |
|---|---|
| **Stockfish 19 WASM review** | Full-game review with Stockfish 19 in the browser: move grades, Lichess-style accuracy, estimated game rating, and plain-language explanations. |
| **7-piece Syzygy tablebases** | Exact endgame verdicts with 7-piece Syzygy tablebases layered onto the review. |
| **96/100 Chessigma brilliant benchmark** | A calibrated Brilliant sacrifice model that detects direct, indirect, and desperado sacrifices and scores **96/100** on the public Chessigma brilliant benchmark. |
| **8×8 Blunder Heatmap** | Clickable board showing where you lose material, backed by a spaced-repetition blunder queue in Blunder Fix. |
| **Woodpecker sprints** | Woodpecker Method puzzle cycles, plus Mate Drill, Quiet Moves, and Intuition Storm training. |
| **Intuition Storm** | Rapid-fire intuition drills that train fast candidate selection and pattern recall. |
| **Blunder Shield** | Two-choice dilemmas from your own games: pick the safe move instead of the trap and see why. |
| **Opening Weakness Finder** | Finds the openings where you lose the most points, next to an opening guide, repertoire trainer, and GM models. |
| **Play vs Book** | Practice your repertoire against a book opponent that punishes deviations from theory, alongside **Lichess Study import**. |
| **Maia sparring** | Play practice games and endgames against Maia 400 to Maia 2200 with human-like mistakes. |
| **Prophylaxis, Blindfold & GM drills** | Prophylaxis thinking-process drills, Blindfold visualization, Grandmaster Games guess-the-move, Maneuvers, and Eval Drill. |
| **10 built-in themes + Custom Studio** | Ten hand-tuned themes plus Custom Studio for palettes, boards, and pieces. |
| **Opt-in local Ollama / BYOK Coach** | ChessCrate Coach works with a local Ollama endpoint or your own OpenAI-compatible API key, and stays off until you enable it. |
| **Local-first & offline** | IndexedDB storage with a localStorage fallback, full local JSON backup and restore, installable PWA, and no account or analytics. |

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

ChessCrate is licensed under the GNU Affero General Public License, version 3 only (AGPL-3.0-only). See [LICENSE](LICENSE). Third-party credits live in [ATTRIBUTIONS.md](ATTRIBUTIONS.md), and tracked work lives in [OPEN_ISSUES.md](OPEN_ISSUES.md).
