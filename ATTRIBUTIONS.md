# Attributions

ChessCrate uses the third-party projects and assets listed here. This file records attribution and provenance; it does not change any upstream license.

## Third-party projects

### Lichess (lila)

- **Project:** Lichess (lila)
- **Upstream:** https://github.com/lichess-org/lila
- **License:** AGPL-3.0
- **Version or commit used:** version not recorded
- **Use in ChessCrate:** The win-probability formula and Lichess-style move/game accuracy approach are reimplemented from Lichess's published accuracy description (https://lichess.org/page/accuracy). `WIN_COEFFICIENT = 0.00368208` appears at `apps/web/src/utils/chess.js:4`, `packages/chess-core/src/accuracy.js:17`, and `packages/chess-core/src/index.js:3`; `lichessGameAccuracy` is defined at `packages/chess-core/src/index.js:229`.
- **Code copied:** The repository states that the implementation was written independently from the published mathematical description and that no Lichess source code was used or copied. Exact provenance is unverified.

### Stockfish

- **Project:** Stockfish
- **Upstream:** https://github.com/official-stockfish/Stockfish
- **License:** GPL-3.0
- **Version or commit used:** `stockfish` npm package 19.0.2 (locked in `package-lock.json`; `package.json` declares `^19.0.1`), packaging the Stockfish 19 lite builds from https://github.com/nmrugg/stockfish.js.
- **Use in ChessCrate (bundled WASM):** ChessCrate tracks and redistributes four Stockfish 19 lite files under `apps/web/public/stockfish/`: `stockfish-19-lite.js`, `stockfish-19-lite.wasm`, `stockfish-19-lite-single.js`, and `stockfish-19-lite-single.wasm`. The production build copies them to `dist/stockfish/` and the web app runs them in-browser via Web Worker for Stockfish 19 analysis.
- **Use in ChessCrate (optional local API):** In local API mode, the server can also drive a separate external UCI process selected through `STOCKFISH_PATH` (`apps/api/src/engine.js`; setup in `README.md`). That native executable is not bundled or linked by ChessCrate; the external-UCI path only applies to the local API server.
- **Code copied:** None into ChessCrate source; the bundled `.js`/`.wasm` files are the unmodified GPL-3.0 Stockfish 19 lite builds from the `stockfish` npm package.
- **Source offer / redistribution notice:** The bundled binaries are GPL-3.0. Their complete corresponding source is available from the upstream Stockfish repository (https://github.com/official-stockfish/Stockfish, Stockfish 19 / the current `official-stockfish/Stockfish` tree), the `stockfish` npm package release (https://registry.npmjs.org/stockfish/-/stockfish-19.0.2.tgz), and its packaging repository (https://github.com/nmrugg/stockfish.js). Anyone who redistributes the `apps/web/public/stockfish/` binaries with ChessCrate (including via the hosted build under `dist/stockfish/`) must retain this attribution and GPL-3.0 notice and offer the corresponding source for those binaries.

### Chesskit

- **Project:** Chesskit
- **Upstream:** https://github.com/GuillaumeSD/Chesskit
- **License:** AGPL-3.0 as shipped in its `LICENCE` file. Its `package.json` declares `GPL-3.0-only`; the discrepancy is noted here.
- **Version or commit used:** `9622d502ab9fc84fc1486e22310a7df229a37e93`
- **Use in ChessCrate:** Read-only reference for product and analysis comparison, and source reference for the Great/Excellent classification rules. It is not a runtime dependency.
- **Code copied:** No source code copied. The rules are reimplemented from the published behavior over cached cp/PV data; see `packages/chess-core/src/profiles.js` for the upstream file/commit/licence header and the documented changes.

### WintrChess

- **Project:** WintrChess
- **Upstream:** https://github.com/WintrCat/wintrchess
- **License:** GPL-3.0, per its `LICENSE` file (SHA-256 `230184f60bae2feaf244f10a8bac053c8ff33a183bcc365b4d8b876d2b7f4809`).
- **Version or commit used:** `d145b20968955ca955cafe3fc3b51305f3bf41f9`
- **Use in ChessCrate:** Read-only reference for product and analysis comparison, and source reference for the Great/Excellent classification rules. It is not a runtime dependency.
- **Code copied:** No source code copied. The rules are reimplemented from the published behavior over cached cp/PV data; see `packages/chess-core/src/profiles.js` for the upstream file/commit/licence header and the documented changes.

## Other dependencies and assets

### cburnett chess pieces

Piece artwork rendered on the boards is the cburnett set by Colin M.L. Burnett, licensed under CC BY-SA 3.0 (see `apps/web/src/assets/cburnett-licence.txt`).

### chess.js

Chess move generation, validation, and PGN parsing (https://github.com/jhlywa/chess.js), licensed under the BSD 2-Clause license. Locked version: 1.4.0 (`package-lock.json`).

### RatingNet

The experimental game-level rating estimator uses the RatingNet architecture (https://github.com/alankbi/ratingnet); its code is MIT licensed. **The trained weights are not distributed** with this project, and the **weights license is unverified** — confirm the terms before obtaining or sharing any weights yourself (see README.md).

### lucide-animated (`pqoqubbw/icons`)

Selective interactive UI icons adapted from https://lucide-animated.com (https://github.com/pqoqubbw/icons), licensed under the MIT License. Converted to plain JS `.jsx` modules under `apps/web/src/components/icons/animated/` using `LazyMotion` (`m.*`) and flex-centered `<span aria-hidden="true">` wrappers with `stroke="currentColor"`. Move-classification badges, accuracy badges, brand marks, and chess piece SVGs remain untouched.

### motion (`motion.dev`)

Animation runtime powering the adapted `lucide-animated` UI icons (`motion/react` with `<MotionConfig reducedMotion="user">` and `<LazyMotion features={domAnimation}>`), licensed under the MIT License (https://motion.dev).

## Provenance rule

Any code adapted from a third-party project must carry a header comment naming the source repository, the upstream commit, the upstream file path, the upstream license, and what was changed. Do not copy code without that record.
