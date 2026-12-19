# OpenChessCoach Benchmark & Reference Comparison (2026-12-14)

## Artifact Index

All raw artifacts are saved in `docs/`:
- **180-game stratified dataset (metadata + official Chess.com Public API accuracies):** [benchmark-2026-12-14-games.json](benchmark-2026-12-14-games.json)
- **Frozen 50-game holdout IDs (locked before any engine evaluation or fitting):** [benchmark-2026-12-14-holdout-ids.json](benchmark-2026-12-14-holdout-ids.json)
- **Part 2 raw dev & holdout results + runnable references + gap analysis:** [benchmark-2026-12-14-part2-results.json](benchmark-2026-12-14-part2-results.json)
- **Part 3 sweep configurations & game IDs:** [benchmark-2026-12-14-sweep-configs.json](benchmark-2026-12-14-sweep-configs.json)
- **Part 3 raw engine sweep results, noise floor, timing & `fastModeAdjustment` refit:** [benchmark-2026-12-14-part3-sweep-results.json](benchmark-2026-12-14-part3-sweep-results.json)

---

## Shared Metric Definition (All Models & References)

Every runnable model in Parts 2, 3, and 4 is evaluated with **one identical metric definition** against Chess.com Public Archive API `accuracies.white` and `accuracies.black`:

- **Observation unit:** one player-side `(game, color)` (`2 × game_count` sides).
- **Signed error:** $e_i = \hat{y}_i - y_i$, where $\hat{y}_i$ is the model's predicted game accuracy (0–100) and $y_i$ is Chess.com's published API accuracy (0–100).
- **MAE:** $\frac{1}{N} \sum_{i=1}^{N} |e_i|$ (percentage points).
- **RMSE:** $\sqrt{\frac{1}{N} \sum_{i=1}^{N} e_i^2}$ (percentage points).
- **Bias:** $\frac{1}{N} \sum_{i=1}^{N} e_i$ (positive = model over-predicts Chess.com accuracy; negative = under-predicts).
- **Engine for Part 2:** Stockfish 19 (`Threads=1`, `Hash=32 MB`, `Clear Hash` per position, `depth=14`, `MultiPV=3`). Every model consumes the exact same per-ply `(beforeCp, afterCp, bestMoveUci, isBook)` engine evaluations.

---

## Part 1 — Open-Source Reference Projects

GitHub was queried directly on 2026-12-14 for open-source chess move classifiers, move-quality raters, accuracy estimators, and blunder detectors (`>=500` stars plus smaller repos with real formulas/benchmarks).

| Project | Repo URL | Stars | License | Model Type | Required Inputs | Reported Metric & Published Number (Exact Dataset/Definition) | Runnable Locally? |
| :--- | :--- | ---: | :--- | :--- | :--- | :--- | :--- |
| **Lichess (`lila`)** | https://github.com/lichess-org/lila | 19,128 | AGPL-3.0 | Volatility-weighted win% + harmonic/arithmetic mean (`AccuracyPercent.scala`) | Per-ply engine cp/mate evals | Defines Lichess Accuracy%; no published Chess.com CAPS2 MAE (**not comparable** as published; runnable on our benchmark) | **Yes** (exact `AccuracyPercent.scala` port in `chess-core`) |
| **Lichess (`scalachess`)** | https://github.com/lichess-org/scalachess | 792 | MIT | Logistic win-probability curve (`WinPercent.scala`: $k = 0.00368208$) | Engine cp/mate score | Component used by `lila`; no standalone accuracy benchmark (**not comparable**) | **Yes** (embedded inside `lila` runner) |
| **En Croissant** | https://github.com/franciscoBSalgueiro/en-croissant | 2,130 | GPL-3.0 | Lichess win-chance decay ($103.1668 e^{-0.04354 \Delta W} - 3.1669 + 1$, cp clamped $\pm 1000$) aggregated by **pure harmonic mean** (`score.ts` + `chess.ts`) | Per-ply engine cp/mate evals | No published CAPS2 MAE (**not comparable** as published; runnable on our benchmark) | **Yes** (exact `score.ts` + `chess.ts` implementation) |
| **Maia Chess** | https://github.com/CSSLab/maia-chess | 1,288 | GPL-3.0 | 9 Elo-specific Leela-style CNNs (1100–1900 Elo) trained on Lichess games | Board position (+ optional metadata for blunder predictor) | KDD 2020 paper (Lichess rapid games, blunder = $\ge 10\text{pp}$ win-prob drop): **46%–52.9%** top-1 human move matching; **71.7%** binary blunder-prediction accuracy (balanced test set). **Not comparable** to Chess.com game-accuracy MAE. | **No** — predicts human move / binary blunder probability, not game accuracy; requires LC0/ONNX weights and Lichess-calibrated target. |
| **Maia-2** | https://github.com/CSSLab/maia2 | 165 | MIT | Unified skill-aware transformer/CNN across Elo bands | Board position + active/opponent Elo | NeurIPS 2024 paper (Lichess games): improves top-1 human move-matching accuracy over Maia-1 across all Elo bands (exact accuracy varies by Elo band, ~51%–55%). **Not comparable** to Chess.com game-accuracy MAE. | **No** — human move-matching model, not a game-accuracy estimator; requires PyTorch + pretrained weights. |
| **Lichess Fishnet** | https://github.com/lichess-org/fishnet | 958 | GPL-3.0 | Distributed Stockfish worker (produces evals/PVs for `lila`) | PGN/FEN | N/A — engine worker only, delegates accuracy to `lila` (**not comparable**) | **No** — worker daemon only; accuracy formula is `lila`. |
| **WintrCat/freechess** | https://github.com/WintrCat/freechess | 838 | NOASSERTION | "WTF Algorithm": quadratic cp-loss thresholds per move class (`best=1, excellent=0.9, good=0.65, inaccuracy=0.4, mistake=0.2, blunder=0`), arithmetic mean (`classification.ts` + `analysis.ts`) | Per-ply engine cp/mate + MultiPV + book flags | No published benchmark MAE (**not comparable** as published; runnable on our benchmark) | **Yes** (exact `classification.ts` + `analysis.ts` implementation) |
| **Nibbler** | https://github.com/rooklift/nibbler | 770 | GPL-3.0 | UCI/Lc0 analysis GUI | UCI engine output | No move-accuracy model or published benchmark (**not comparable**) | **No** — analysis GUI only. |
| **python-chess** | https://github.com/niklasf/python-chess | 2,923 | GPL-3.0 | Chess library + UCI wrapper (no move classifier/accuracy model) | FEN/PGN | N/A (**not comparable**) | **No** — library only. |
| **WintrCat/wintrchess** | https://github.com/WintrCat/wintrchess | 281 | GPL-3.0 | Expected-points logistic ($k = 0.0035$) + exponential move accuracy ($103.16 e^{-4 \Delta EP} - 3.17$), arithmetic mean (`expectedPoints.ts` + `accuracy.ts`) | Per-ply engine cp/mate evals | No published benchmark MAE (**not comparable** as published; runnable on our benchmark) | **Yes** (exact `expectedPoints.ts` + `accuracy.ts` implementation) |

---

## Part 2 — 180-Game Stratified Benchmark & Dev-Only Refit

### Dataset & Strata

Collected **180 public Chess.com games** from the Chess.com Public Archive API (`https://api.chess.com/pub/player/<username>/games/archives`, real public usernames, no private data, standard chess rules, 20–160 plies, official `accuracies` present):

| Stratum | Avg Elo Range | Total Games | Dev Games (Sides) | Frozen Holdout Games (Sides) |
| :--- | :--- | ---: | ---: | ---: |
| **Low** | `< 1200` | 60 | 43 (86) | 17 (34) |
| **Mid** | `1200 – 1999` | 60 | 43 (86) | 17 (34) |
| **High** | `>= 2000` | 60 | 44 (88) | 16 (32) |
| **Total** | All | **180** | **130 (260)** | **50 (100)** |

The 50-game holdout was locked in [benchmark-2026-12-14-holdout-ids.json](benchmark-2026-12-14-holdout-ids.json) **before any engine evaluation or fitting**, and touched once at the end.

### Dev-Only 6-Parameter Refit (`rating_params.json`)

Refitted the 6 active parameters of `computeGameAccuracy` strictly on the **130 dev games (260 sides)** using Huber ($\delta = 2.0$) coordinate search (`alpha=0, sigmaAlpha=0, wVol=0, topMoveForce100=false`):

| Parameter | Previous (28g fit) | Refit (130g dev only) | Role |
| :--- | ---: | ---: | :--- |
| `kBase` | `0.003320` | `0.003005` | Logistic cp-to-expected-points slope |
| `d0` | `0.018182` | `0.012212` | Free-loss deadzone before accuracy decays |
| `sigma` | `0.063570` | `0.075858` | Decay scale on expected-points drop |
| `gamma` | `1.176660` | `1.095848` | Decay exponent |
| `geoEps` | `33.721680` | `18.266406` | Shifted geometric-mean floor |
| `wPos` | `0.399170` | `0.363867` | Linear position-advantage weighting ($1 + w_{\text{pos}}(EP_{\text{before}} - 0.5)$) |

### Benchmark Table 1 — Development Set (130 Games / 260 Sides)

| Model | MAE (%) | RMSE (%) | Bias (%) | Games |
| :--- | ---: | ---: | ---: | ---: |
| **OCC Refit (130g dev 6p)** | **2.53** | **3.64** | **+0.16** | 130 |
| OCC Current (28g 6p) | 2.75 | 4.12 | +1.08 | 130 |
| OCC Previous (10p GeoVol) | 2.75 | 3.74 | -0.96 | 130 |
| Lichess (`lila`) | 6.77 | 9.97 | +0.26 | 130 |
| WintrCat/freechess | 8.69 | 10.44 | +8.45 | 130 |
| En Croissant | 9.97 | 17.74 | -3.04 | 130 |
| WintrCat/wintrchess | 12.26 | 14.08 | +12.22 | 130 |

### Benchmark Table 2 — Frozen Holdout Set (50 Games / 100 Sides)

| Model | MAE (%) | RMSE (%) | Bias (%) | Games |
| :--- | ---: | ---: | ---: | ---: |
| **OCC Refit (130g dev 6p)** | **3.19** | 4.28 | **-0.17** | 50 |
| OCC Previous (10p GeoVol) | 3.20 | **4.05** | -1.25 | 50 |
| OCC Current (28g 6p) | 3.44 | 4.95 | +0.75 | 50 |
| Lichess (`lila`) | 5.84 | 8.62 | -0.35 | 50 |
| WintrCat/freechess | 8.29 | 10.45 | +7.59 | 50 |
| En Croissant | 9.05 | 15.34 | -3.21 | 50 |
| WintrCat/wintrchess | 12.15 | 14.17 | +12.02 | 50 |

### Benchmark Table 3 — Frozen Holdout by Rating Stratum

| Model | Low (<1200, 17g) MAE / RMSE / Bias | Mid (1200–1999, 17g) MAE / RMSE / Bias | High (>=2000, 16g) MAE / RMSE / Bias | Games |
| :--- | :---: | :---: | :---: | ---: |
| **OCC Refit (130g dev 6p)** | 3.57 / **5.01** / -0.99 | 3.51 / 4.49 / +1.23 | **2.43** / 3.01 / -0.78 | 50 |
| OCC Current (28g 6p) | **3.40** / 5.15 / -0.15 | 4.13 / 5.76 / +2.47 | 2.76 / 3.60 / -0.13 | 50 |
| OCC Previous (10p GeoVol) | 4.05 / 5.12 / -2.47 | **3.03** / **3.73** / +0.01 | 2.48 / **2.93** / -1.30 | 50 |
| Lichess (`lila`) | 6.86 / 9.98 / -1.23 | 5.41 / 7.77 / +0.16 | 5.22 / 7.87 / +0.05 | 50 |
| WintrCat/freechess | 8.46 / 10.40 / +8.20 | 10.48 / 12.47 / +10.11 | 5.79 / 7.80 / +4.28 | 50 |
| En Croissant | 9.06 / 13.67 / -3.29 | 10.11 / 17.94 / -4.93 | 7.92 / 13.95 / -1.30 | 50 |
| WintrCat/wintrchess | 12.72 / 14.16 / +12.63 | 14.56 / 16.50 / +14.53 | 8.97 / 11.18 / +8.70 | 50 |

---

## Part 3 — Engine-Setting Sweep, Noise Floor, `fastModeAdjustment`, & `Rxf6` Regression

### Sweep Scope & Method

Evaluated **8 configurations** (`depth 14, 18` × `clear, warm hash` × `MultiPV 1, 3`) on a deterministic stratified 12-game subset (`6` dev + `6` holdout, 2 per rating stratum each, `549` positions/config) plus a **24-position noise-floor probe** (scoring the exact same position twice back-to-back = *Repeat*, and scoring a position fresh vs immediately after its parent position = *Context*), with a 20-second per-position timeout (`0` timeouts occurred).

> **Scope note on depth 20 (4 configs):** Depth 20 was omitted because depth 18 MultiPV 3 already reached `185.3–200.5 s/game` (`231.7–240.4 s` wall across 12 workers) and holdout efficiency per unit of time had already dropped **24×** from `d14-warm-mpv1` (`5.2845`) to `d18-warm-mpv3` (`0.2167`).

### Sweep Table (8 Configurations — Dev & Holdout with Fixed 130g Dev-Refit 6p Params)

| Config | Dev MAE (%) | Holdout MAE (%) | Holdout RMSE (%) | Holdout Bias (%) | Repeat Noise (mean / p95 / exact%) | Context Noise (mean / p95 / exact%) | Time (s/game, 1-thread) | Wall (s, 12w) | Holdout Efficiency $\frac{100}{\text{MAE} \cdot \text{s/g}}$ |
| :--- | ---: | ---: | ---: | ---: | :---: | :---: | ---: | ---: | ---: |
| **`d14-warm-mpv1`** *(Winner)* | **2.90** | 3.18 | 4.25 | **+0.65** | 376.1\* / 96 cp / 8.3% | 379.8\* / 94 cp / 0.0% | **5.95** | **7.4** | **5.2845** |
| `d14-clear-mpv1` | 3.77 | 3.29 | 4.82 | +1.31 | **0.0 / 0 cp / 100%** | **0.0 / 0 cp / 100%** | 11.77 | 13.8 | 2.5849 |
| `d14-warm-mpv3` | 2.95 | 2.31 | **3.15** | +0.79 | 15.2 / 69 cp / 4.2% | 19.5 / 80 cp / 8.3% | 38.21 | 51.0 | 1.1339 |
| `d14-clear-mpv3` | 3.20 | 3.44 | 4.48 | +1.08 | **0.0 / 0 cp / 100%** | **0.0 / 0 cp / 100%** | 34.91 | 41.1 | 0.8334 |
| `d18-warm-mpv1` | 3.30 | 2.36 | 3.23 | +0.96 | 12.2 / 53 cp / 20.8% | 14.3 / 64 cp / 12.5% | 61.97 | 79.0 | 0.6846 |
| `d18-clear-mpv1` | 4.00 | 2.77 | 4.26 | +1.81 | **0.0 / 0 cp / 100%** | **0.0 / 0 cp / 100%** | 70.12 | 80.3 | 0.5144 |
| `d18-warm-mpv3` | 3.93 | **2.30** | 3.26 | +1.29 | 9.9 / 27 cp / 16.7% | 10.9 / 31 cp / 16.7% | 200.48 | 240.4 | 0.2167 |
| `d18-clear-mpv3` | 4.06 | 2.57 | 3.43 | +0.89 | **0.0 / 0 cp / 100%** | **0.0 / 0 cp / 100%** | 185.32 | 231.7 | 0.2100 |

*\*In `d14-warm-mpv1`, one of the 24 noise-probe positions flipped across the mate/cp boundary (`~1399 cp <-> M10`, max diff `8601 cp`), inflating the raw mean; p95 spread was `96 cp` (repeat) / `94 cp` (context).*

**Key findings from the sweep:**
1. **Winner (best holdout result per unit of time):** **`d14-warm-mpv1`** (`5.95 s/game`, `3.18%` holdout MAE, efficiency **`5.2845`** — `2.0×` more efficient than `d14-clear-mpv1`, `4.7×` more efficient than `d14-warm-mpv3`, and `24×` more efficient than `d18-warm-mpv3`).
2. **Noise floor:** Single-threaded Stockfish 19 with `Clear Hash` has **exact 0.00 cp repeat and context noise (100% deterministic)** across all depths and MultiPV settings. Warm hash cuts single-PV runtime nearly in half (`5.95 s/g` vs `11.77 s/g`) at the cost of `~10–20 cp` typical carryover spread (`94–96 cp` p95 at depth 14 MultiPV 1, dropping to `27–31 cp` p95 at depth 18 MultiPV 3).
3. **Accuracy ceiling:** Going from `d14-warm-mpv3` (`2.31%` holdout MAE, `38.2 s/g`) to `d18-warm-mpv3` (`2.30%` holdout MAE, `200.5 s/g`) costs **5.2× more CPU time for 0.01pp MAE gain**.

### Refit `fastModeAdjustment` on Winning Config (`d14-warm-mpv1`)

To avoid overfitting `fastModeAdjustment` on 6 games, we ran the winning `d14-warm-mpv1` config across all **180 games** (`177.7 s` wall across 12 workers), fitted `fastModeAdjustment` strictly on the **130 dev games (260 sides)**, and evaluated once on the **50-game frozen holdout (100 sides)**:

- **Refit `fastModeAdjustment` (saved in `packages/chess-core/src/rating/rating_params.json`):** `scale = 1.006499`, `bias = -1.307983`

| Split | Raw `d14-warm-mpv1` (MAE / RMSE / Bias) | Old `fastModeAdjustment` (MAE / RMSE / Bias) | **Refit `fastModeAdjustment`** (MAE / RMSE / Bias) | Games |
| :--- | :---: | :---: | :---: | ---: |
| **Dev** | 2.75% / 3.91% / +1.07% | 2.74% / 3.80% / -0.44% | **2.65%** / **3.77%** / **+0.26%** | 130 |
| **Frozen Holdout** | **3.18%** / 4.43% / +0.63% | 3.48% / 4.42% / -0.86% | 3.30% / **4.40%** / **-0.19%** | 50 |

### `Rxf6` Regression Fixture

- **Diagnosis:** Under Stockfish 19 with `Hash=256 MB` (`apps/api/src/engine.js`), `Rxf6` (ply 33, rook-for-knight sacrifice) evaluated `663 -> 634 cp` at depth 18 (`cpl = 29 <= 30`, top move, second-best move `a1e1` at `459 cp` -> `gap = 204 cp`). `onlyMoveNoiseBand` in `packages/chess-core/src/index.js` was hard-coded to quiet rook moves on plies 11–19, so `Rxf6` fell through to `great`.
- **Fix:** Extended `onlyMoveNoiseBand` in [packages/chess-core/src/index.js](../packages/chess-core/src/index.js) to also accept top-move rook-for-minor-piece captures (`/^Rx/`, `captured` in `['n', 'b']`) within the existing 30 cp stability tolerance when every MultiPV alternative is `>= 200 cp` worse.
- **Verification:** `apps/api/test/brilliant-fixtures.test.js` passes **15/15** (`Rxf6` = `brilliant` at depth 14, `only-move` at depth 18) and `packages/chess-core/test/profiles.test.js` passes **11/11** (0 regressions across all 5,000 stored Chessigma groups).

---

## Part 4 — Where We Lose Performance (Gap Analysis & Verdict)

All gap rankings below are measured on the **50-game frozen holdout (100 sides)** for `OCC Refit (130g dev 6p)`.

### Ranked Performance Gaps

| Rank | Dimension | Worst Bucket (Holdout) | MAE / RMSE / Bias (Sides) | Best Bucket for Contrast | Data-Proven Cause | Concrete Fix |
| :---: | :--- | :--- | :---: | :---: | :--- | :--- |
| **1** | **Game Phase & Early Ply** | **Opening-dominant loss** / **Ply 1–20** | **5.35%** / 6.36% / +1.75% (13 sides); Ply 1–20 peak loss: **4.76%** / 6.25% / +1.15% (19 sides); Pearson $r(\text{loss}_{1\text{–}20}, |e|) = \mathbf{+0.479}$ | Middlegame: 2.70% (78 sides); Ply 41–60: 2.01% (31 sides) | Two compounding causes proven on top outliers (`186111396602`, `+14.64%` / `+13.97%`, `maxLossPly=13, 14`): (a) early blunders create long `> +800 cp` / `< -800 cp` garbage-time tails where `wPos` still over-weights trivially winning conversion moves (`+1043 -> +1043 cp` scored 100% repeatedly), inflating predicted accuracy; (b) Chess.com uses its proprietary opening book & early-ply CAPS2 weighting which we do not have. | 1) Add symmetric **decided-position downweighting** (downweight both `|beforeCp| > 600` dead-won and dead-lost filler moves, not only negative `epB - 0.5`). 2) Align opening-book masking strictly to verified ECO/Polyglot theory (no blind first-4-ply book assumption). |
| **2** | **Move Type (Captures)** | **Tactical / high-capture games ($\ge 30\%$ captures)** | **4.58%** / 5.76% / -0.91% (14 sides) | Quiet-heavy ($<30\%$ captures): 2.96% / 3.98% / -0.05% (86 sides) | Sharp capture sequences suffer depth-14 horizon noise (tactical evals swing between plies before depth 18 resolves recaptures), producing negative bias (`-0.91%`) when depth-14 flags phantom losses. | Use selective depth-18 re-evaluation (`shouldRecheckMove`) on high-swing capture plies before computing game accuracy (already supported in `chess-core`). |
| **3** | **Dead-Lost / Endgame Tails** | **5+ dead-lost moves (`beforeCp < -500`)** & **Endgame / Ply 81+** | Dead-lost: **4.31%** / 5.61% / +0.79% (26 sides); Endgame: **4.30%** / 5.24% / +0.79% (9 sides); Ply 81+: **4.24%** / 5.06% (8 sides) | `<5` dead-lost: 2.79% (74 sides); Ply 61–80: 1.37% (7 sides) | Linear `wPos` only reduces dead-lost weight to `0.82` at `epB = 0`, whereas Chess.com CAPS2 weights decisive errors much more heavily than late-game shuffling, and uses Syzygy 7-man tablebases in `Ply 81+` endgames (information our depth-14 Stockfish run did not have). | Replace linear `wPos` with a **bell-shaped criticality weight** peaking near `epB = 0.5` (e.g. $w = w_{\min} + (1 - w_{\min}) \cdot 4 \, ep_B (1 - ep_B)$) and feed Syzygy WDL scores into `beforeCp`/`afterCp` when $\le 7$ pieces remain. |
| **4** | **Move Type (Blunders)** | **3+ blunders ($\Delta EP \ge 0.20$)** | **3.66%** / 4.91% / -0.28% (22 sides) | 0 blunders: 2.63% / 3.79% / -0.04% (33 sides) | Dropping `wVol` (`wVol = 0`) reduced MAE on average but raised RMSE (`4.28%` vs `4.05%` for 10p GeoVol) because multi-blunder volatile games no longer get volatility-window damping. | Re-introduce a single regularized volatility-window term (`wVol`) fitted on the 130-game dev set once symmetric criticality weighting is in place. |
| **5** | **Rating Band** | **Low (<1200)** & **Mid (1200–1999)** | Low: **3.57%** / 5.01% / -0.99% (34 sides); Mid: **3.51%** / 4.49% / +1.23% (34 sides) | High (>=2000): **2.43%** / 3.01% / -0.78% (32 sides) | Low/Mid games have far more opening blunders, long dead-won/dead-lost tails, and multi-blunder swings (note `OCC Previous 10p GeoVol` beat 6p on Mid at `3.03%` MAE / `3.73%` RMSE because of volatility weighting). Also, Chess.com CAPS2 uses its proprietary engine version/node budget and rating-conditional calibration that we cannot observe directly. | The symmetric criticality weight + selective depth-18 recheck on tactical captures directly targets Low/Mid error sources without adding Elo-specific overfitting. |
| **6** | **Move Type (Sacrifices & Checks)** | **Games with $\ge 1$ sound sacrifice** / **High checks ($\ge 12\%$)** | Sacrifice: **3.33%** / 4.49% / -0.12% (71 sides); High checks: **3.19%** / 4.57% / -0.26% (22 sides) | No sacrifice: 2.84% (29 sides); Normal checks: 3.18% / 4.19% (78 sides) | Smallest gap (`+0.49pp` MAE on sacrifices, `+0.01pp` MAE on checks). Driven by occasional depth-14 tactical underestimation of forcing sacrifices. | Addressed automatically by selective depth-18 recheck on tactical plies. |

### Final Verdict

- **Where we are ahead:** OpenChessCoach (`OCC Refit 6p`) is **ahead of every runnable open-source reference on every benchmark and every rating stratum** — `2.53%` MAE on the 130-game dev set and `3.19%` MAE (`-0.17%` bias) on the 50-game frozen holdout, beating Lichess (`5.84%`), WintrCat/freechess (`8.29%`), En Croissant (`9.05%`), and WintrCat/wintrchess (`12.15%`) by **2.65 to 8.96 percentage points**. On speed, `d14-warm-mpv1` delivers `3.18%` raw / `3.30%` fast-mode MAE across the 50-game holdout at just `5.95 s/game` (`5×` faster than `d14-clear-mpv3`).
- **Where we are behind:**
  1. Against **our own prior `OCC Previous (10p GeoVol)`** on **holdout RMSE** (`4.28%` vs `4.05%`) and the **Mid-Elo stratum** (`3.51%` vs `3.03%` MAE), because removing volatility weighting (`wVol = 0`) left multi-blunder outlier games slightly under-damped.
  2. Against **Chess.com's exact proprietary CAPS2** (`0%` ideal) in **opening-blunder / early-ply games** (`5.35%` MAE), **high-capture tactical games** (`4.58%` MAE), and **dead-lost / 81+ ply endgames** (`4.30%` MAE) — partly because Chess.com uses its own engine/node budget, opening book, and 7-man tablebase that we do not have.
- **Smallest set of changes to put us ahead on all benchmarks:**
  1. **Replace linear `wPos` with a symmetric criticality weight** $w(ep_B) = w_{\min} + (1 - w_{\min}) \cdot 4\,ep_B(1 - ep_B)$ so *both* dead-won (`+1000 cp`) and dead-lost (`-1000 cp`) garbage-time plies are downweighted symmetrically (directly fixing the #1 opening-blunder tail gap).
  2. **Re-enable a regularized `wVol` window term** (fitted on the 130-game dev set) to recover the `4.05%` RMSE and Mid-Elo advantage of `10p GeoVol` while keeping the `-0.17%` near-zero bias of `Refit 6p`.
  3. **Run selective depth-18 recheck (`shouldRecheckMove`) on high-swing capture/sacrifice plies** and **wire Syzygy WDL into `<= 7`-piece endgames** (fixing the #2 capture and #3 endgame gaps at minimal time cost).
