import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { ENDGAME_MATERIAL_DB } from './endgame-material-db.js';
import { ENDGAME_STUDY_GAMES } from './advanced-drills-bank.js';
import { EXPANDED_ENDGAME_COURSES } from './expanded-endgames.js';
import { ENDGAME_TRAINER_BANK } from './endgame-bank.js';
import {
  ENDGAME_GROUP_DEFS,
  buildEndgameGroupTree,
  buildMaterialFilterOptions,
  describeEndgameMaterial,
  formatEndgamePrompt,
  formatMaterialIcons,
  formatStandardEval,
  normalizeEndgameStudy,
} from '../utils/endgame-material.js';

function mirrorPlacement(placement) {
  return placement
    .split('/')
    .reverse()
    .map((rank) =>
      rank
        .split('')
        .map((ch) => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()))
        .join('')
    )
    .join('/');
}

test('ENDGAME_MATERIAL_DB has 2,200+ unique, Stockfish-verified positions with honest material & objective labels', () => {
  assert.ok(ENDGAME_MATERIAL_DB.length >= 2200, `Expected >=2200 positions, got ${ENDGAME_MATERIAL_DB.length}`);

  const ids = new Set();
  const fens = new Set();
  const seenMirrorByGroup = new Map();
  let wins = 0;
  let draws = 0;
  let mates = 0;

  for (const item of ENDGAME_MATERIAL_DB) {
    assert.ok(!ids.has(item.id), `Duplicate id: ${item.id}`);
    ids.add(item.id);
    const placement = item.fen.split(' ')[0];
    assert.ok(!fens.has(placement), `Duplicate FEN placement: ${item.id} (${placement})`);
    fens.add(placement);

    // No mirror duplicates within the same material label
    const seenForLabel = seenMirrorByGroup.get(item.materialLabel) || new Set();
    const mirrored = mirrorPlacement(placement);
    assert.ok(!seenForLabel.has(mirrored), `Mirror duplicate in ${item.materialLabel}: ${item.id}`);
    seenForLabel.add(placement);
    seenMirrorByGroup.set(item.materialLabel, seenForLabel);

    // Legal FEN and exact turn match
    const chess = new Chess(item.fen);
    assert.equal(item.turn, chess.turn(), `Turn mismatch in ${item.id}`);

    // Exact material label derived from actual board pieces must match stored metadata
    const derived = describeEndgameMaterial(item.fen);
    assert.equal(item.materialLabel, derived.materialLabel, `Material label mismatch in ${item.id}: ${item.materialLabel} !== ${derived.materialLabel}`);
    assert.equal(item.materialKey, derived.materialKey, `Material key mismatch in ${item.id}`);

    // Stockfish eval text must be recorded
    assert.ok(typeof item.evalText === 'string' && item.evalText.trim().length > 0, `Missing evalText in ${item.id}`);

    // Prompt must strictly match turn + objective
    assert.equal(item.promptLabel, formatEndgamePrompt(item.turn, item.objective), `Prompt mismatch in ${item.id}`);
    if (item.objective === 'win') wins++;
    else if (item.objective === 'draw') draws++;
    else if (item.objective === 'mate') mates++;
    else assert.fail(`Unexpected objective ${item.objective} in ${item.id}`);

    // Replay every move in solution/lineSan legally
    assert.ok(Array.isArray(item.lineSan) && item.lineSan.length >= 1, `Missing lineSan in ${item.id}`);
    assert.equal(item.lineSan.length, item.solution.length, `lineSan/solution length mismatch in ${item.id}`);
    const replay = new Chess(item.fen);
    for (let i = 0; i < item.solution.length; i++) {
      const uci = item.solution[i];
      const move = replay.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        ...(uci[4] ? { promotion: uci[4] } : {}),
      });
      assert.ok(move, `Illegal UCI move ${uci} at ply ${i} in ${item.id}`);
      assert.equal(move.san, item.lineSan[i], `SAN mismatch at ply ${i} in ${item.id}`);
    }
  }

  assert.ok(wins >= 900, `Expected >=900 win positions, got ${wins}`);
  assert.ok(draws >= 600, `Expected >=600 draw positions, got ${draws}`);
  assert.ok(mates >= 20, `Expected >=20 mate positions, got ${mates}`);
});

test('All 21 core endgame material groups have at least 100 unique verified positions plus Other combinations', () => {
  const options = buildMaterialFilterOptions(ENDGAME_MATERIAL_DB);
  const byLabel = new Map(options.map((o) => [o.label, o]));

  const coreGroups = ENDGAME_GROUP_DEFS.flatMap((def) => def.core);
  assert.equal(coreGroups.length, 21, `Expected 21 core groups, got ${coreGroups.length}`);

  for (const label of coreGroups) {
    const entry = byLabel.get(label);
    assert.ok(
      entry && entry.count >= 100,
      `Expected >=100 unique positions for core group "${label}", got ${entry?.count || 0}`
    );
  }

  // Verify bonus "Other" groups exist and include both wins and draws
  const bonusGroups = [
    ['Bishop vs 3 Pawns', 16],
    ['Knight vs 3 Pawns', 16],
    ['Rook vs 3 Pawns', 16],
    ['Queen vs Rook', 16],
    ['Queen vs Rook & Pawn', 12],
    ['3 Pawns vs 2 Pawns', 16],
    ['3 Pawns vs 3 Pawns', 16],
    ['Rook & Bishop vs Rook', 12],
    ['Rook & Knight vs Rook', 12],
    ['Bishop vs 2 Pawns', 12],
  ];

  for (const [label, minCount] of bonusGroups) {
    const entry = byLabel.get(label);
    assert.ok(entry && entry.count >= minCount, `Expected >=${minCount} positions for bonus group "${label}", got ${entry?.count || 0}`);
  }

  const b3p = ENDGAME_MATERIAL_DB.filter((e) => e.materialLabel === 'Bishop vs 3 Pawns');
  assert.ok(b3p.some((e) => e.objective === 'draw'), 'Expected Bishop vs 3 Pawns draw positions');
  assert.ok(b3p.some((e) => e.objective === 'win'), 'Expected Bishop vs 3 Pawns win positions');
});

test('buildEndgameGroupTree and formatMaterialIcons expose all 6 parent groups cleanly', () => {
  const all = [
    ...ENDGAME_STUDY_GAMES,
    ...EXPANDED_ENDGAME_COURSES,
    ...ENDGAME_MATERIAL_DB,
    ...ENDGAME_TRAINER_BANK.map((t) => ({ ...t, fen: t.prevFen })),
  ].map(normalizeEndgameStudy);

  assert.ok(all.length >= 2250, `Expected >=2250 total normalized studies/drills, got ${all.length}`);
  for (const item of all) {
    assert.ok(item.materialLabel && item.materialLabel !== 'Endgame', `Unlabeled material for ${item.id || item.puzzleKey}`);
    assert.ok(['w', 'b'].includes(item.turn));
    assert.ok(item.promptLabel.startsWith(item.turn === 'w' ? 'White to play' : 'Black to play'));
  }

  const tree = buildEndgameGroupTree(ENDGAME_MATERIAL_DB);
  assert.equal(tree.length, 6, `Expected 6 parent groups, got ${tree.length}`);
  const byId = new Map(tree.map((g) => [g.id, g]));
  for (const id of ['pawn', 'rook', 'queen', 'knight', 'bishop', 'conversion']) {
    assert.ok(byId.has(id), `Missing group ${id} in tree`);
    assert.ok(byId.get(id).total >= 5, `Group ${id} unexpectedly small: ${byId.get(id).total}`);
  }
  assert.ok(byId.get('bishop').otherItems.some((x) => x.label === 'Bishop vs 3 Pawns'), 'Bishop Other must include Bishop vs 3 Pawns');
  assert.ok(byId.get('rook').coreItems.every((x) => x.count >= 100), 'Every Rook core item must have >=100 positions');
  assert.equal(formatMaterialIcons('Rook & Pawn vs Rook'), '♜ ♟ vs ♜');
  assert.equal(formatMaterialIcons('Bishop vs 3 Pawns'), '♝ vs ♚ ♟♟♟');
  assert.equal(formatStandardEval('+9.1', 'b'), '-9.1');
  assert.equal(formatStandardEval('-0.1', 'b'), '+0.1');
  assert.equal(formatStandardEval('0.0', 'w'), '0.0');
  assert.equal(formatStandardEval('M2', 'w'), 'M2');
  assert.equal(formatStandardEval('M3', 'b'), '-M3');
});

test('Sprint 2 truth gate: repaired DB rows have consistent objectives and no move-1 hanging-piece captures', () => {
  const byId = new Map(ENDGAME_MATERIAL_DB.map((row) => [row.id, row]));

  // eg-pawn-vs-bare-king-02 matches "Outflanking to Win" -> win
  const p2 = byId.get('eg-pawn-vs-bare-king-02');
  assert.equal(p2.objective, 'win');
  assert.ok(p2.promptLabel.includes('win'));

  // eg-pawn-vs-pawn-01 title matches draw objective
  const pp1 = byId.get('eg-pawn-vs-pawn-01');
  assert.equal(pp1.objective, 'draw');
  assert.ok(!/\bwin\b/i.test(pp1.title));

  // eg-bishop-knight-vs-bare-king-01 is forced mate, not +2.4
  const kbn = byId.get('eg-bishop-knight-vs-bare-king-01');
  assert.equal(kbn.objective, 'mate');
  assert.ok(!kbn.evalText.includes('2.4'));

  // No move-1 free piece/pawn capture on fixed defensive draw drills
  for (const id of ['eg-pawn-vs-bare-king-03', 'eg-bp-vs-k-008', 'eg-bp-vs-k-017']) {
    const row = byId.get(id);
    const chess = new Chess(row.fen);
    const uci = row.solution[0];
    const mv = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), ...(uci[4] ? { promotion: uci[4] } : {}) });
    assert.ok(mv, `Illegal first move in ${id}`);
    assert.equal(mv.captured || null, null, `${id} move 1 (${mv.san}) must not be a hanging-piece capture`);
  }

  // Global title vs objective consistency check (no "to Win" labeled draw, no bare-king mate labeled win)
  for (const row of ENDGAME_MATERIAL_DB) {
    const t = String(row.title || '').toLowerCase();
    assert.ok(
      !(/\bto win\b/.test(t) && row.objective === 'draw'),
      `Title/objective contradiction in ${row.id}: "${row.title}" vs ${row.objective}`
    );
    if (['Queen vs Bare King', 'Rook vs Bare King', '2 Rooks vs Bare King', '2 Bishops vs Bare King', 'Bishop & Knight vs Bare King'].includes(row.materialLabel) && row.turn === 'w') {
      assert.equal(row.objective, 'mate', `Bare-king mate study ${row.id} must have objective 'mate'`);
    }
  }
});
