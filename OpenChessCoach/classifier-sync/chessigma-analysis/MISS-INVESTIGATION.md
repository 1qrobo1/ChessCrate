# The `miss` grade: what exists, and what does not

**Bottom line: `miss` is a real grade in the taxonomy, is counted in the client, is absent from the
stored schema, and never appeared in 7,126 graded moves across 115 games. There is not enough
evidence to define it, and OCC must not ship a guess.**

This is the one part of Phase 2 where the honest deliverable is an evidence gap plus a testable
proposal, not a classifier.

## What is confirmed

**1. It is one of the ten grades.** The review bundle carries the ordered list verbatim:

```
["brilliant","very_good","best","excellent","good","theoretical","inaccuracy","mistake","miss","blunder"]
```

It has a UI entry (`{quality:"miss", hidden:!1}`), and it is in the "error" group used by the move
filter.

**2. The client computes per-side miss counters from the move list.** Decoded from the bundle:

```js
whiteInaccuracies: r(n,"inaccuracy"), whiteMistakes: r(n,"mistake"),
whiteMisses:       r(n,"miss"),       whiteBlunders: r(n,"blunder"), ...
```

So a `miss` counter exists in the UI even though the stored payload has no such field.

**3. It counts toward the error total.** `nV(e)` returns
`e.filter(q => q === "mistake" || q === "blunder" || q === "miss").length` — three error grades,
not four.

**4. There is a product-level quota for it.** A quota panel object ships `{blunder:30, mistake:15,
miss:15}`, i.e. miss is treated as a first-class training category of equal weight to mistake. Its
placement in that table is deliberate product intent, not a leftover string.

**5. It is ordered between mistake and blunder** in the severity list used for sorting
(`tr = ["blunder","miss","mistake","brilliant","very_good","inaccuracy"]`, then `indexOf`).

## What is absent

| Check | Result |
|---|---|
| `miss` labels in 115 public reviewed games (7,126 moves) | **0** |
| Games with `whiteMisses`/`blackMisses` > 0 in `analysis_data` | **0 / 115** |
| `whiteMisses` key present in stored `analysis_data` | **No** — schema has only blunders / mistakes / inaccuracies |
| `"miss"` string in the captured live API bodies | 0 occurrences of the value |
| `miss` in the public brilliant benchmark | Not applicable (positives only) |
| Public documentation defining miss | Not found; the blog index has no article on it |

The stored schema inventory (all 115 games share one shape) is decisive:

```
game, moves, mainLine, positions,
whiteBlunders, whiteMistakes, whiteInaccuracies,
blackBlunders, blackMistakes, blackInaccuracies,
whitePrecision, blackPrecision, whiteEstimatedElo, blackEstimatedElo,
eco, pgn, date, black, event, white, result, game_id, black_elo, white_elo,
termination, time_control
```

No miss counters, and no move in `moves[]` carries the label. The client's
`whiteMisses: r(n,"miss")` therefore always computes 0 on this data — which is consistent with the
label being *produced but never persisted* on the public rows, or with it being produced only under
conditions my sample never met.

## Why the sample may simply miss it

- **It is rarer than brilliant in this population.** All 115 games are public, typically low-to-mid
  rated rapid/blitz games. A "miss" (on most reviewers' definitions, an unpunished winning chance)
  requires a *specific* mistake by the opponent that the player then fails to exploit. That is a
  conjunction of two events.
- **The public corpus is not random.** It is whatever users chose to review and leave public.
- **`analysis_data` is a lean projection.** The richer live API shape carries fields the stored row
  does not (`win_pct_loss`, `cpl`, `top_moves`, `lines`). Miss may well exist in the live payload
  and be stripped when the row is persisted.

## Competing definitions, and how to distinguish them

| Hypothesis | Testable signature | Distinguishing test |
|---|---|---|
| **Missed forced mate** | Position had mate-in-N; player played a non-mating move that still kept a large advantage | Engine mate score present before, absent after, and eval still ≥ +200 |
| **Missed winning tactic** | A capture/check existed that wins material; player played a quiet move; eval drops but stays positive | Best line gains ≥ 3 pawns; played move's loss ∈ (5, 20) win-% |
| **Missed defensive resource** | Position was worse; a drawing/defending resource existed; player chose a losing move | Eval before ≈ −(100..400), after ≤ −600, best line ≥ −150 |
| **"Miss" = mistake that left a win on the table** | Overlaps the two above; would be the mildest error band | Check whether all miss rows have evalBefore > +200 |

The taxonomy's ordering (mistake < miss < blunder) argues that miss is *at least as costly as* a
mistake, which fits "you had a win and threw it back" rather than "you defended badly".

## Proposal for OCC (not implemented)

Do **not** add `miss` to the production classifier yet. If it is added later, it must be:

1. **Opt-in and labelled experimental**, in a separate module, like the win%-loss path.
2. Defined narrowly and mechanically: *the mover had a forced mate or a material-winning tactic
   available (engine best line wins ≥ 3.00 pawns, or is mate), played a different move, and the
   resulting position is still ≥ +2.00 for the mover.* This is a "missed win", not merely a bad move.
3. Mutually exclusive with `blunder`: if the win is actually thrown away (eval after < +2.00), grade
   `blunder` instead.
4. Validated only against a labelled set that actually contains miss examples. Until such a set
   exists, any precision/recall number would be fabricated.

The testable predicate is written here so it can be checked the moment a dataset containing `miss`
is found. Nothing in `packages/chess-core` implements it.

## Reproduce

```bash
cd chessigma-analysis
# label census over both corpora
node -e "const fs=require('fs');const c={};for(const d of ['corpus','corpus2'])for(const f of fs.readdirSync(d).filter(x=>x.endsWith('.json'))){const j=JSON.parse(fs.readFileSync(d+'/'+f));for(const m of j.moves||[])c[m.quality]=(c[m.quality]||0)+1;}console.log(c)"
# schema inventory
node -e "const fs=require('fs');const k=new Set();for(const d of ['corpus','corpus2'])for(const f of fs.readdirSync(d).filter(x=>x.endsWith('.json')))Object.keys(JSON.parse(fs.readFileSync(d+'/'+f))).forEach(x=>k.add(x));console.log([...k].join(','))"
# client-side counter evidence
grep -o '.\{60\}whiteMisses.\{80\}' site-review/page-51a9e41f2d2b6ff3.js
```
