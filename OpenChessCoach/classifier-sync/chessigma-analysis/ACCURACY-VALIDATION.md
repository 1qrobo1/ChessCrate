# Accuracy model: out-of-sample validation

**Target:** `whitePrecision` / `blackPrecision` in `analysis_data` — the number the UI shows as
"Accuracy".

**Method:** fit every candidate on the 52-game corpus, predict the 63-game validation corpus.
No validation game contributes to any fitted parameter.

| | Train | Validation |
|---|---|---|
| Player-sides | 104 | 112 |
| Games | 52 | 56 |
| Mean observed accuracy | 72.7 | 72.4 |

## Result

| Model | Fitted params (train) | Train RMSE | **Validation RMSE** | Valid MAE | Valid max err | Bias |
|---|---|---|---|---|---|---|
| **linear mean-loss** | 90.918 − 4.959·meanWl | 5.00 | **4.44** | 3.45 | 13.76 | +0.18 |
| capped mean-loss (cap 30) | 92.926 − 5.892·mean(min(wl,30)) | 4.70 | **4.07** | 3.24 | 14.52 | +0.14 |
| mean of per-move exp, k=0.02 | −236.19 + 3.295·mean(100·e^−0.02wl) | 4.77 | 4.11 | 3.21 | 14.51 | +0.31 |
| sd-augmented | 90.772 − 5.827·mean + 0.533·sd | 4.92 | 4.26 | 3.36 | 13.86 | +0.26 |
| max-augmented | 90.814 − 5.27·mean + 0.045·max | 4.97 | 4.35 | 3.42 | 13.67 | +0.23 |
| criticality-weighted | 90.295 − 4.804·mean | 5.01 | 4.45 | 3.47 | 13.35 | +0.18 |
| excluding book-labelled moves | 88.077 − 3.725·meanNoBook | 5.66 | 4.69 | 3.73 | 12.67 | +0.52 |
| pure per-move curve, k only | 100·e^−0.0875·mean | 5.28 | 4.87 | 3.88 | 18.44 | +0.59 |

Correlation between observed accuracy and mean win%-loss: **−0.872 train, −0.912 validation**.

## Interpretation

1. **The linear mean-loss model generalises.** Held-out RMSE (4.44) is *lower* than in-sample
   (5.00), so the fit was not overfitting. The correlation strengthens out of sample rather than
   decaying. This is the model OCC should ship.
2. **The complexity buys almost nothing.** Capping per-move loss at 30 points is the best
   validation result (4.07) and is also better on train (4.70), so it is a legitimate candidate:
   it says a single catastrophe costs ~30 win-% points of penalty and further loss is ignored. But
   the improvement over plain linear is 0.37 RMSE points on 112 rows — inside one standard error —
   and it introduces a cap constant that has to be re-tuned per depth. **Recommendation: keep plain
   linear as the default; expose the cap as an option.**
3. **"Mean of per-move exponentials" is degenerate here.** At k=0.02 the exponential is
   near-linear, and the fit collapses to a huge negative intercept compensated by a slope on a
   feature whose mean is ~90. It scores well numerically but is not interpretable and is not a
   reconstruction of anything. Rejected despite the good RMSE.
4. **The Lichess model stays rejected.** Its per-move curve fits at RMSE 17.4 and its
   volatility/harmonic game blend at 13.4 (`ACCURACY-ANALYSIS.md`) — 3–4× worse than a two-parameter
   line on the same features.
5. **Excluding book moves does not help** (4.69 vs 4.44). Their accuracy includes `theoretical`
   moves' zero loss, which inflates it slightly; reproducing that inflation is necessary to match
   their number, not a modelling error to fix.

## Residual structure (validation, linear model)

By game length:

| Band | n | RMSE | Bias |
|---|---|---|---|
| short (≤40 plies) | 28 | 5.62 | −0.51 |
| medium (41–80) | 60 | 4.22 | +0.10 |
| long (>80) | 24 | 3.25 | −0.47 |

By side outcome:

| Outcome | n | RMSE | Bias |
|---|---|---|---|
| win | 56 | 3.10 | +1.26 |
| draw | 50 | 5.50 | −1.45 |
| loss | 6 | 5.11 | −2.93 |

Short games are hardest — with fewer plies the mean is noisier, which is exactly what a mean-based
model predicts. The outcome split shows a mild systematic bias: the model over-predicts winners by
1.3 points and under-predicts losers by 2.9. That is consistent with accuracy being computed from
the same per-move grades that determine the result, but the sample (n=6 losses) is too small to
build on.

## Where the formula still misses

The residual standard deviation is ~4.4 points on a 0–100 scale. Candidate explanations, none
verified:

- their per-move win% curve differs (see `THRESHOLD-VALIDATION.md`), so `meanWl` is slightly
  mis-scaled per position;
- evals are stored at 2 decimal places, injecting loss noise into every move;
- accuracy may weight critical positions or ignore forced moves — the criticality-weighted test
  (4.45) did not improve on plain linear, which argues against a large weighting effect.

**Confidence: STRONGLY INFERRED.** The linear mean-loss form is supported out of sample; the exact
intercept and slope are ESTIMATED and carry roughly ±0.5 RMSE of uncertainty. The `≈91` intercept
is equally readable as `100 − 9` fixed penalty, which is numerically identical here.

## Reproduce

```bash
cd chessigma-analysis
node validate-accuracy.mjs     # -> accuracy-validation.json
```
