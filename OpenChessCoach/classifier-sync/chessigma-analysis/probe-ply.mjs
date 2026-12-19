import { readBenchmark, loadReviewDataset } from './lib/research.mjs';
import { replayPgn, sacrificeProfile, phaseOf } from './lib/features.mjs';

const bench = readBenchmark();
console.log('benchmark entries:', bench.length);
for (const entry of bench.slice(0, 3)) {
  const { plies } = replayPgn(entry.pgn);
  console.log(`\n--- game ${entry.index}: ply=${entry.ply}, total plies=${plies.length}`);
  for (const offset of [-1, 0, 1]) {
    const idx = entry.ply + offset;
    const p = plies[idx];
    if (!p) continue;
    const prof = sacrificeProfile(p);
    console.log(`  idx=${idx} ${p.san}(${p.color}) cap=${p.captured||'-'} legal=${p.legalMoves} check=${p.inCheck} gift=${prof.cheapestGift} movedHanging=${prof.movedPieceHanging} indirect=${prof.indirectGift}`);
  }
}

const ds = loadReviewDataset(['corpus', 'corpus2']);
console.log('\n=== datasets ===');
console.log('games:', ds.games.length, 'dups dropped:', ds.duplicates, 'rows:', ds.rows.length);
const bySource = {};
for (const r of ds.rows) bySource[r.source] = (bySource[r.source]||0)+1;
console.log('rows by source:', bySource);
const labels = {};
for (const r of ds.rows) labels[r.quality] = (labels[r.quality]||0)+1;
console.log('labels:', labels);
