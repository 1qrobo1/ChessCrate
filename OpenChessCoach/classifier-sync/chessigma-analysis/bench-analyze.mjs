// Engine feature extraction for the brilliant benchmark.
// Usage: node bench-analyze.mjs <shard> <shards>
// Writes bench-features/shard-<shard>.jsonl (one row per candidate ply).
import fs from 'node:fs';
import { readBenchmark } from './lib/research.mjs';
import { replayPgn, sacrificeProfile, materialAlongLine, phaseOf, PIECE_VALUE } from './lib/features.mjs';
import { Engine, scoreToCp } from './lib/engine.mjs';

const shard = Number(process.argv[2] || 0);
const shards = Number(process.argv[3] || 1);
const DEPTH = Number(process.env.DEPTH || 12);
const OUT_DIR = 'bench-features';
fs.mkdirSync(OUT_DIR, { recursive: true });

const bench = readBenchmark();
const outPath = `${OUT_DIR}/shard-${shard}.jsonl`;

// Resumable: skip games already present in any shard file, so a crash or a timeout
// costs at most the game in flight.
const doneGames = new Set();
for (const file of fs.readdirSync(OUT_DIR).filter((f) => f.endsWith('.jsonl'))) {
  for (const line of fs.readFileSync(`${OUT_DIR}/${file}`, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { doneGames.add(JSON.parse(line).game); } catch {}
  }
}
if (!fs.existsSync(outPath)) fs.writeFileSync(outPath, '');

let engine = await new Engine({ depth: DEPTH, multipv: 2 }).init();

// The WASM build occasionally dies mid-session without emitting `bestmove`. Restart it
// and retry once; a second failure is recorded as an explicit gap, never as a zero score.
async function analyzeSafe(fen, options) {
  try {
    return await engine.analyze(fen, options);
  } catch {
    try { await engine.quit(); } catch {}
    engine = await new Engine({ depth: DEPTH, multipv: 2 }).init();
    try {
      return await engine.analyze(fen, options);
    } catch {
      return null;
    }
  }
}

let processed = 0;
const started = Date.now();

for (const entry of bench) {
  if (entry.index % shards !== shard) continue;
  if (doneGames.has(entry.index)) continue;
  const { plies, headers } = replayPgn(entry.pgn);
  // dataset `ply` is 1-based; index = ply - 1 (verified on games 0-2 against the page text)
  const brilliantIndex = entry.ply - 1;

  for (let i = 0; i < plies.length; i += 1) {
    const ply = plies[i];
    const profile = sacrificeProfile(ply);
    const materialAfterOwnMove = ply.materialBefore + ply.immediateDelta;

    // Cheap pre-filter: only positions where the mover gives material, or where the
    // mover captured (capture-sacrifice shape), get engine time.
    const candidate = profile.cheapestGift >= 1 || Boolean(ply.captured);
    if (!candidate) {
      fs.appendFileSync(outPath, JSON.stringify({
        game: entry.index,
        plyIndex: i,
        label: i === brilliantIndex ? 1 : 0,
        san: ply.san,
        color: ply.color,
        candidate: false,
        legalMoves: ply.legalMoves,
        inCheck: ply.inCheck,
        gift: profile.cheapestGift,
        captured: ply.captured
      }) + '\n');
      continue;
    }

    const before = await analyzeSafe(ply.fenBefore, { depth: DEPTH, multipv: 2 });
    const after = await analyzeSafe(ply.fenAfter, { depth: DEPTH, multipv: 2 });
    if (!before || !after) {
      fs.appendFileSync(outPath, JSON.stringify({
        game: entry.index, plyIndex: i, label: i === brilliantIndex ? 1 : 0,
        san: ply.san, color: ply.color, candidate: true, analysisFailed: true,
        legalMoves: ply.legalMoves, inCheck: ply.inCheck, phase: null
      }) + '\n');
      continue;
    }

    const sign = ply.color === 'w' ? 1 : -1;
    const moverEvalBefore = sign * (scoreToCp(before.lines[0]) ?? 0);
    const moverEvalAfter = -sign * (scoreToCp(after.lines[0]) ?? 0);

    // Alternatives: how much worse is the second-best move for the mover?
    const bestCp = scoreToCp(before.lines[0]);
    const secondCp = scoreToCp(before.lines[1]);
    const thirdCp = scoreToCp(before.lines[2]);
    const gap1 = bestCp !== null && secondCp !== null ? Math.abs(bestCp - secondCp) : null;
    const gap2 = secondCp !== null && thirdCp !== null ? Math.abs(secondCp - thirdCp) : null;

    // Material along the opponent's best reply line, from the mover's perspective.
    // Two distinct quantities matter:
    //   materialGiven = worst dip below the post-move level (any exchange looks like this)
    //   netGift       = mover's material at the END of the line vs BEFORE their move. This is
    //                   the real sacrifice signature: a normal capture-exchange nets ~0.
    const line = materialAlongLine(ply.fenAfter, after.lines[0]?.pv || []);
    const moverMaterial = line.samples.map((s) => sign * s.material);
    const startMaterial = sign * line.start;
    const endMaterial = moverMaterial.length ? moverMaterial[moverMaterial.length - 1] : startMaterial;
    const minMaterial = moverMaterial.length ? Math.min(...moverMaterial, startMaterial) : startMaterial;
    const materialGiven = startMaterial - minMaterial;
    const netGift = ply.materialBefore - endMaterial;
    const mateScore = Math.abs(moverEvalBefore) >= 9000 || Math.abs(moverEvalAfter) >= 9000;

    const row = {
      game: entry.index,
      plyIndex: i,
      label: i === brilliantIndex ? 1 : 0,
      san: ply.san,
      color: ply.color,
      candidate: true,
      legalMoves: ply.legalMoves,
      inCheck: ply.inCheck,
      piece: ply.piece,
      captured: ply.captured,
      gift: profile.cheapestGift,
      movedPieceHanging: profile.movedPieceHanging,
      indirectGift: profile.indirectGift,
      captureSacrifice: profile.captureSacrifice,
      materialBefore: ply.materialBefore,
      materialAfterOwnMove,
      materialGiven,
      netGift,
      materialEnd: endMaterial,
      maxDip: materialGiven,
      mateScore,
      pv: (after.lines[0]?.pv || []).slice(0, 8),
      lineLength: moverMaterial.length,
      evalBefore: moverEvalBefore,
      evalAfter: moverEvalAfter,
      evalDrop: moverEvalBefore - moverEvalAfter,
      gap1,
      gap2,
      bestUci: before.bestMove,
      playedIsEngineBest: before.bestMove === ply.uci,
      phase: phaseOf(ply.fenBefore),
      moveNumber: Math.floor(i / 2) + 1,
      gameLength: plies.length
    };
    fs.appendFileSync(outPath, JSON.stringify(row) + '\n');
  }

  processed += 1;
  if (processed % 2 === 0) {
    const secs = ((Date.now() - started) / 1000).toFixed(0);
    console.log(`shard ${shard}: ${processed} games, cache ${engine.cache.size}, ${secs}s`);
  }
}

await engine.quit();
console.log(`shard ${shard} done: ${processed} games in ${((Date.now() - started) / 1000).toFixed(0)}s`);
console.log(`done: ${doneGames.size + processed} of ${bench.length} games present`);
