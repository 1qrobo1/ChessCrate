# ChessCrate Features

ChessCrate is a free, local-first chess game reviewer and training suite. The hosted app at **[chesscrate.1qrobo1.workers.dev](https://chesscrate.1qrobo1.workers.dev)** runs Stockfish 19 in the browser, stores your library and progress on your device, and needs no account. This document is the full inventory of what ships today.

## Game Review & Analysis

| Feature | What it does |
|---|---|
| Stockfish 19 WASM review | Full-game review in the browser with a bundled Stockfish 19 WebAssembly engine, no server round trip and no signup. Self-hosted installs can also use the local Express API engine pool for native Stockfish workers. |
| 7-piece Syzygy tablebases | Endgame positions are checked against 7-piece Syzygy tablebases so late-game verdicts and best moves are exact, not approximate. |
| Move classification | Every move receives a plain chess grade from Brilliant and Great through Best, Excellent, Good, Book, Inaccuracy, Mistake, Miss, and Blunder, with short explanations that avoid engine jargon. |
| Brilliant sacrifice model | A dedicated sacrifice detector finds true piece and pawn sacrifices, including indirect and desperado cases, with gates for safe alternatives, equal trades, and missed mates. It scores **96/100** on the public Chessigma brilliant benchmark. |
| Accuracy & estimated rating | Lichess-style accuracy, per-player game reports, estimated game rating, and benchmark-calibrated review output comparable to Chess.com accuracy scoring. |
| Analysis board | Free analysis workspace with engine lines, multi-PV, move grading, evaluation bar, variations, and PGN or FEN loading. |
| Game import | Import from Chess.com or Lichess public archives by username, paste PGN, or load FEN positions. Foreground and background review queues keep long imports moving. |
| Game Library | Search saved games and reviews, set the library target, manage browser storage, and reopen any saved review. |
| Review URLs & sharing | Saved reviews reopen from short game links, including immersive review deep links with move and ply restoration. |

## Training Hub

| Feature | What it does |
|---|---|
| Blunder Fix | A clickable **8×8 Blunder Heatmap** shows which squares and phases leak material, paired with a spaced-repetition queue and a personal blunder-puzzle trainer built from your own games. |
| Blunder Shield | Two-choice dilemmas from your games: pick the safe move instead of the tempting trap, then see the refutation and the engine line. |
| Woodpecker Method | Timed **Woodpecker sprints** repeat a puzzle set in cycles to build pattern recognition and speed. |
| Mate Drill | Fast checkmate pattern practice with progressive difficulty. |
| Quiet Moves | Positional and quiet-move puzzles that train candidates that do not start with a capture or check. |
| Intuition Storm | Rapid-fire intuition training: commit to a move and compare it with the best line. |
| Puzzle Analysis | Open any puzzle in the analysis board with its solution line, played line, themes, rating, and coach summary. |
| Endgame trainer | Classic endgame studies, play-vs-Maia endgame positions, structured endgame drills, and a conversion trainer that teaches how to win won positions. |
| Attempt tracking | Puzzle history, solve times, review records, and training progress stay on your device and feed the dashboard and weakness reports. |

## Openings

| Feature | What it does |
|---|---|
| Opening Guide | Browse ECO openings with move trees, key ideas, plans, and traps. |
| Opening Trainer | Repertoire lines with move-by-move drilling and spaced review. |
| Opening Weakness Finder | Identifies repeated mistakes and low-scoring lines in your own games so you know which openings to fix first. |
| GM Models & Position Matrix | Compare your choices with grandmaster model games and positional patterns. |
| Play vs Book | Practice your repertoire against a book-based opponent that punishes deviations from theory. |
| Lichess study import | Import a Lichess study by ID with an optional read-only token to turn chapters into opening drills. |
| Opening Explorer | Query the Lichess opening explorer for win rates and master games, only when you open the feature. |
| Curated lessons | Optional YouTube lessons with a privacy-enhanced player that loads only when you press Play. |

## Play & Sparring

| Feature | What it does |
|---|---|
| Maia sparring | Play practice games against Maia bots from Maia 400 to Maia 2200 with human-like mistakes and adjustable clocks. |
| Adaptive practice | Bots and endgame opponents adapt to your level and training goals. |
| Game review handoff | Send any sparring or book game straight into Game Review to grade your moves. |

## Study Drills

| Feature | What it does |
|---|---|
| Grandmaster Games | Guess-the-move training through classic games, compared against Stockfish 19 and annotated with key moments. |
| Maneuvers | Play multi-move grandmaster piece reroutes one move at a time to learn long-term plans. |
| Blindfold | Board visualization drills that train coordinates, piece tracking, and mental calculation. |
| Prophylaxis | A structured thinking-process drill: list opponent threats, find candidates, evaluate, and check blunder prevention. |
| Eval Drill | Judge positions with evaluation symbols and improve positional assessment speed and accuracy. |

## Progress, Style & Insights

| Feature | What it does |
|---|---|
| Chess DNA | Playing style profile with a style radar, five weakness pillars, detailed reports, and an activity heatmap. |
| Clock & Pacing | Time-management report showing seconds per move, time-trouble patterns, and where you spend or lose time. |
| Dashboard | Daily training plan, performance KPIs, activity summary, and one-click Quick Start import from Chess.com or Lichess. |
| Deep reports | Per-game and cross-game weakness reports that turn your reviewed games into concrete training tasks. |

## ChessCrate Coach

| Feature | What it does |
|---|---|
| Opt-in Coach | Ask questions about your games and positions in plain language. The Coach is off until you choose a provider. |
| Local Ollama | Connect a local Ollama endpoint so coaching requests never leave your machine. |
| Bring-your-own-key | Use an OpenAI-compatible cloud endpoint with your own API key when you want cloud models. |
| Privacy controls | Feature toggles for coach chat, puzzle hints, and explanations; nothing is sent unless you enable a provider and ask a question. |

## Interface & Personalization

| Feature | What it does |
|---|---|
| 10 built-in themes + Custom Studio | Ten hand-tuned themes (including Forest Club, Frutiger Aero, and Bauhaus 1925) plus Custom Studio for custom palettes, board colors, and piece sets. |
| Board and piece options | Selectable board styles, piece sets, coordinates, and layout options. |
| Command palette | Ctrl/Cmd+K navigation across every training, analysis, database, and settings destination with keyboard hints. |
| Navigation settings | Configurable sidebar, top bar, folders, shortcuts, and grid. |
| Settings hub | Review & Engine, Connected Accounts, Data & Storage, Coach, Appearance, and Navigation settings in one place. |
| Mobile & installable PWA | Responsive desktop and mobile layouts, touch gestures, installable web app, and offline use after the first load. |
| Keyboard shortcuts | Scoped review shortcuts, page jump keys, and a remappable search shortcut. |

## Data, Privacy & Deployment

| Feature | What it does |
|---|---|
| Local-first storage | Games, reviews, training progress, settings, and layout are stored in the browser (IndexedDB with a localStorage fallback). No ChessCrate account, analytics SDK, or remote application backend. |
| Local JSON backup | Data & Storage exports a full local backup as `chesscrate-backup-YYYY-MM-DD.json` and restores it later. |
| Settings backup format | Settings backup helper writes `chesscrate-settings.json`; imports accept both `chesscrate-settings.json` and legacy `openchesscoach-settings.json`. The backup contains navigation layout and public account settings only, never tokens or API keys. |
| Clear account data | Remove connected public usernames, cached ratings, the import-form username preference, and the optional Lichess token while keeping training progress and the review library. |
| Rating accounts | Public Chess.com and Lichess usernames only; ratings and history are tracked per account and per time control and are never merged across accounts. |
| Beta Feedback | In-app feedback posts to `POST /api/feedback`, validated and rate-limited on the static Cloudflare Worker, with optional Discord webhook forwarding. It attaches a PGN only when you opt in. |
| Hosted static safety | On the Cloudflare Worker build, local-Express-only tools such as the codebase ZIP export stay hidden unless the local API is detected. `/api/feedback` is the only active API route on the hosted site. |
| Self-hosting | Run the full stack locally with the Express API for native Stockfish workers or deploy the static web build to Cloudflare Workers. |

## Status

ChessCrate is in public beta (`v0.1.0-beta`). See [README.md](README.md) for setup, [OPEN_ISSUES.md](OPEN_ISSUES.md) for the tracked backlog, and [ATTRIBUTIONS.md](ATTRIBUTIONS.md) for third-party credits.
