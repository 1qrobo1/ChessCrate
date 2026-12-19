# Reproduction

All commands run from the workspace root. Node 24.x. Playwright is used from `occ-release/node_modules`.

## 1. Recover the public anon key at runtime

```bash
cp key-check.mjs ../occ-release/key-check.mjs   # from chessigma-analysis/
cd ../occ-release && node key-check.mjs "https://chessigma.com/games/<uuid>"
# writes chessigma-analysis/live-anon-key.txt
```

## 2. Capture a live review page

```bash
cp chessigma-analysis/capture.mjs occ-release/chessigma-capture.mjs
cd occ-release
node chessigma-capture.mjs "https://chessigma.com/games/<uuid>" \
  "C:/Users/<you>/chessigma-analysis/cap-game1" 15000
```

Outputs `cap-game1-net.json` (237 requests), `cap-game1-bodies.json`, `cap-game1.png`, `cap-game1-text.txt`.
(`occ-release` is a junction; use absolute output paths.)

## 3. Collect the graded-move corpus

```bash
cd chessigma-analysis
node collect-corpus.mjs 60        # ~52 usable games, throttled, public read-only
```

## 4. Analyse

```bash
node analyze-thresholds.mjs   # first pass — demonstrates the wrong feature derivation (all zeros)
node analyze2.mjs             # consecutive-eval features, grade distributions
node analyze3.mjs             # mate filter, boundary sweep, accuracy candidate fits
node analyze4.mjs             # win% coefficient sweep, best/very_good/brilliant character, fits
```

Key outputs: `moves-clean.jsonl`, `accuracy-sides.json`, `coefficient-fit.json`.

## 5. The public brilliant benchmark

```bash
curl -sL https://chessigma.com/benchmarks/brilliant/data -o bench-data.raw   # 100 × {pgn, ply}
```

## 6. Verify the negative results

```bash
# no public review API route
curl -sL -o /dev/null -w "%{http_code}\n" https://chessigma.com/api/games/<uuid>   # 404
```

## 7. OCC side

```bash
cd occ-release
node --test packages/chess-core/test/winloss.test.js
```
