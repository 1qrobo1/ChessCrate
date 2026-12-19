# Accuracy (`precision`): candidate formulas

**Target:** `whitePrecision` / `blackPrecision` from `analysis_data` — what the UI shows as "Accuracy".
**Data:** 104 side-rows across 52 games (`accuracy-sides.json`), mean precision 72.7.
**Inputs:** per-move win%-loss reconstructed from consecutive `evaluation` values.

## Result

| Candidate | Params | RMSE | MAE |
|---|---|---|---|
| `a + b·meanWl` | a=90.918, b=−4.959 | **5.00** | 3.68 |
| `a + b·meanAcc + c·sdWl` | a=−63.12, b=1.581, c=−0.508 | **4.77** | 3.52 |
| `a + b·meanWl + c·meanAcc` | a=−13.29, b=−2.159, c=1.068 | 4.80 | 3.53 |
| `a + b·meanWl + c·sdWl + d·maxWl` | — | 4.88 | 3.60 |
| mean of `100·exp(−k·wl)`, k=0.1575 (grid) | k=0.1575 | 6.06 | — |
| mean of Lichess `moveAccuracy`, k from Lichess constants | 103.1668/0.04354/3.1669 | 17.36 | 16.07 |
| Lichess `gameAccuracy` (volatility-weighted + harmonic) | — | 13.43 | 12.38 |
| `100 − 5·meanWl` | — | 11.83 | 10.89 |

Best simple model:

```
precision ≈ 90.918 − 4.959 · meanWinPercentLoss           (RMSE 5.00 points)
```

## What this does and does not establish

- **STRONGLY INFERRED:** accuracy is a *linear* function of the mean win%-loss. Both the direct
  linear fit and the `100·exp(−k·wl)` family beat the Lichess move-accuracy curve by a wide margin.
- **REJECTED:** Lichess's published accuracy model is not what Chessigma uses. Its move curve
  (RMSE 17.4) and its volatility/harmonic game blend (13.4) are far worse than a two-parameter line.
- **NOT RECOVERED:** the exact formula. A 5-point RMSE on a 0–100 target means the residual structure
  is real, and any of the top four models fit within noise of each other (4.77–5.00). Fitting a
  fourth-order model to 104 rows would be overfitting, not reverse engineering, so I stopped at
  linear/additive terms.
- **AMBIGUITY worth stating:** the intercept (≈91) is more naturally read as `100 − k` for some
  per-move penalty floor than as a genuine 91-point ceiling. A formula of the form
  `100 − 5·meanWl − 9` is numerically identical here and would mean a fixed 9-point deduction.

## Why the residuals exist (candidate explanations, untested)

1. Their per-move grades are computed with a different win% curve (see `CLASSIFICATION-ANALYSIS.md`),
   so my `meanWl` is systematically scaled.
2. Accuracy may weight critical positions, ignoring book moves, or exclude forced moves. Skipping
   `theoretical` moves moved RMSE from 6.06 → 6.01 on the exponential family — too small to resolve.
3. `evaluation` is rounded to 2 decimals before storage, adding loss noise to every sample.

## Cross-check available in the payload

The stored row also carries `whiteBlunders/Mistakes/Inaccuracies` and `whiteEstimatedElo`. Those
counters are *consistent* with `quality` (verified by recounting `quality` per side), which confirms
the counters are derived from the same grading pass rather than an independent one.
