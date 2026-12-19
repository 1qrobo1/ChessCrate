# chessigma-analysis — Lane A depth-22 experiment

Working directory for the depth-22 brilliant hypothesis test. Nothing here is a
product feature; it exists so the experiment can be reproduced and re-run.

## What is (and is not) committed

| Path | Committed | Why |
|---|---|---|
| `README.md`, `extract-lanea-dataset.cjs`, `time-depth14.cjs` | yes | method and tooling |
| `dataset.json` | **no** (gitignored) | reduced private fixture, `pgn` + `ply` only |
| `brilliant-cache.json` | **no** (gitignored) | engine cache, keyed `fen|depth|multiPv` |
| `depth22.log` | **no** (gitignored) | run log |

The private dataset is never read by the product and is never copied into git. The
sanitizer keeps two fields, `pgn` and `ply`; the lane scripts print SAN tokens and
counts only — never headers, comments, usernames or FEN strings.

## Settings

| Setting | Value |
|---|---|
| Engine | Stockfish 19 |
| Depth (hypothesis test) | 22 |
| MultiPV | 5 |
| Threads | 1 |
| Hash | engine default (16 MB); the script sets Threads and MultiPV only |
| Depth-14 baseline | 14 (MultiPV 3 before / MultiPV 1 after) |
| Draw seed | 20261024 (mulberry32) |
| Unlabeled draw | 100 plies with a capture or an attacked landing square |
| Budget | 90 min, unlabeled list subsampled if the measured probe projects over it |

Engine time is spent only on the plies the report consumes (each game's labeled ply
plus the fixed-seed draw). Selection itself is position-only, so no engine search is
paid for plies that are never reported.

## Reproduction

```bash
# 1. Reduce the authorized private fixture to pgn + ply (one read).
PRIVATE_DATASET='C:\Base\private-fixtures\brilliant\dataset.json' \
  node chessigma-analysis/extract-lanea-dataset.cjs

# 2. Run the experiment (resumable: the cache checkpoints every 200 fills).
BRILLIANT_DATASET='C:\occ-final\chessigma-analysis\dataset.json' \
BRILLIANT_CACHE='C:\occ-final\chessigma-analysis\brilliant-cache.json' \
STOCKFISH_PATH='C:\VBOXSVROpenChessCoach\stockfish.exe' \
STOCKFISH_WORKERS=2 \
  node apps/api/scripts/brilliant-depth22.cjs

# 3. Brilliant-parity test over the same cache.
BRILLIANT_CACHE='C:\occ-final\chessigma-analysis\brilliant-cache.json' \
  node --test apps/api/test/brilliant-parity.test.js
```

`STOCKFISH_WORKERS=2` matters on this host: the engine pool's 10 s initialization
timeout is exceeded when four workers start at once on a two-core VM.

## Results

See `TRACK_LOG_lanea.md` in the repository root for the recorded run: settings,
counts, per-configuration reproducibility and limitations.
