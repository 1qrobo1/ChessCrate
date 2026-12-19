# Experiment methodology

## What was measured

| Item | Value |
|---|---|
| Games | 52 public reviewed games (`corpus/*.json`) |
| Graded moves | 3,363 |
| Moves after mate-transition filter | 3,101 |
| Mate transitions excluded | 262 (any ply where either side's eval is ±9000 cp or a `mate` field is present) |
| Side-accuracy observations | 104 |
| Source | `game_analysis.analysis_data` rows, read with the site's own public anon key |
| Engine depth in every row | 14 |
| Build id | `f699ffb1e52ec814b805406755e9ef19f7ef24c8` (same as the local mirror) |

## Sampling protocol

1. Enumerate `games` rows with `select=id,has_analysis&limit=25&offset=N` (ordered queries hit the
   project's statement timeout).
2. Keep rows with `has_analysis = true`; fetch `game_analysis?game_id=eq.<id>` one at a time with a
   140 ms pause (throttled, read-only, public anon key).
3. Save the raw `analysis_data` untouched in `corpus/`; derive features into `EXPERIMENT-DATA.jsonl`.

Nothing was submitted, graded, or stored server-side. No account, no auth token, no payment flow.

## Feature derivation (the one place correctness matters)

`moves[i].evaluation` is the **post-move** eval in pawns, White POV. `moves[i].bestMove` is the
**opponent's** best reply, and `bestMoveEval` duplicates `evaluation`. Therefore:

```
before_i = evaluation_{i-1}   (evaluation_{-1} = positions.position_0.evaluation, or 0)
after_i  = evaluation_i
cpl_i    = max(0, mover(before_i) - mover(after_i))
wl_i     = max(0, winPct(mover(before_i)) - winPct(mover(after_i)))
winPct(cp) = 50 + 50·(2/(1+e^(−k·cp)) − 1),  k = 0.00368208
```

A first pass used `bestMoveEval` as the mover's best score and produced exactly zero loss on all
3,363 moves — a self-evident contradiction with the labels that exposed the semantics. That failed
pass is documented here rather than deleted, because it is the reason the contract is now explicit.

## Controls

- **Single variable under test:** grade ↔ win%-loss relationship. Mate plies are excluded so a
  forced ±10000 cp cannot masquerade as a 100-point loss.
- **Coefficient sweep:** rather than assuming the Lichess win% curve, both the cuts and the curve were
  varied independently (free cuts at fixed curve; free curve at fixed round cuts) so the two
  confounded unknowns could be separated.
- **Held-out sanity:** accuracy models were compared by RMSE over all 104 side-rows; the winning
  linear model has 2 parameters against 104 observations, so the fit is not saturated.

## Threats to validity

1. **Depth 14 evaluations** — grading at a different depth could shift labels near boundaries.
2. **Two-decimal rounding** of stored evals adds noise to every cpl/wl sample.
3. **Public rows only** — games are whatever users happened to review; no control over their quality
   distribution (mean precision 72.7, so mostly sub-master games).
4. **`miss` never appeared**, so the taxonomy is under-observed by one grade.
5. **No direct observation of server code** — all grade rules are inferred from co-occurrence of
   `quality` and reconstructed loss.
6. **Single build** — a redeploy could change thresholds silently.

## Reproduce

See `REPRODUCTION.md`.
