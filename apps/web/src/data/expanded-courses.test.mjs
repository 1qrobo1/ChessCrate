import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { CURATED_OPENING_COURSES } from './training-presets.js';
import { STARTER_LISTUDY_DECKS, listDeckCards } from '../state/listudy-srs.js';
import { ENDGAME_STUDY_GAMES } from './advanced-drills-bank.js';
import { EXPANDED_ENDGAME_COURSES } from './expanded-endgames.js';
import { inferEndgameObjective } from '../utils/endgame-material.js';

function playUci(chess, uci) {
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promotion = uci[4] || undefined;
  return chess.move({ from, to, ...(promotion ? { promotion } : {}) });
}

test('expanded opening courses cover all ECO volumes (A-E) with 50+ unique, legally verified courses', () => {
  assert.ok(CURATED_OPENING_COURSES.length >= 50, `Expected >=50 opening courses, got ${CURATED_OPENING_COURSES.length}`);
  const ids = new Set();
  const ecoVolumes = new Set();
  for (const course of CURATED_OPENING_COURSES) {
    assert.ok(!ids.has(course.id), `Duplicate opening course id: ${course.id}`);
    ids.add(course.id);
    if (course.eco) ecoVolumes.add(String(course.eco)[0].toUpperCase());
    const chess = new Chess(course.startFen);
    assert.ok(course.moves.length >= 6, `${course.id} must have >= 6 plies`);
    for (const step of course.moves) {
      const played = playUci(chess, step.uci);
      assert.ok(played, `Illegal UCI ${step.uci} (${step.move}) in ${course.id}`);
      assert.equal(played.san, step.move, `SAN mismatch in ${course.id}: expected ${step.move}, got ${played.san}`);
      assert.equal(played.color, step.color, `Color mismatch in ${course.id}`);
    }
  }
  for (const vol of ['A', 'B', 'C', 'D', 'E']) {
    assert.ok(ecoVolumes.has(vol), `Missing ECO volume ${vol} in curated opening courses`);
  }
});

test('expanded Listudy SRS decks cover 40+ unique repertoires across ECO A-E and both colors', () => {
  assert.ok(STARTER_LISTUDY_DECKS.length >= 40, `Expected >=40 SRS decks, got ${STARTER_LISTUDY_DECKS.length}`);
  const ids = new Set();
  const ecoVolumes = new Set();
  for (const deck of STARTER_LISTUDY_DECKS) {
    assert.ok(!ids.has(deck.id), `Duplicate deck id: ${deck.id}`);
    ids.add(deck.id);
    ecoVolumes.add(String(deck.eco || '')[0]?.toUpperCase());
    assert.ok(deck.chapters.length >= 2, `Deck ${deck.id} needs >=2 chapters`);
    const cards = listDeckCards(deck);
    assert.ok(cards.length >= 8, `Deck ${deck.id} yielded only ${cards.length} cards`);
  }
  for (const vol of ['A', 'B', 'C', 'D', 'E']) {
    assert.ok(ecoVolumes.has(vol), `Missing ECO volume ${vol} in starter SRS decks`);
  }
  assert.ok(STARTER_LISTUDY_DECKS.filter((d) => d.side === 'w').length >= 18);
  assert.ok(STARTER_LISTUDY_DECKS.filter((d) => d.side === 'b').length >= 20);
});

test('all 40 classic and expanded endgame courses have unique IDs, valid FENs, and 100% legal lines', () => {
  const allEndgames = [...ENDGAME_STUDY_GAMES, ...EXPANDED_ENDGAME_COURSES];
  assert.ok(allEndgames.length >= 40, `Expected >=40 endgame courses, got ${allEndgames.length}`);
  const ids = new Set();
  const byCat = {};
  for (const study of allEndgames) {
    assert.ok(!ids.has(study.id), `Duplicate endgame study id: ${study.id}`);
    ids.add(study.id);
    byCat[study.category] = (byCat[study.category] || 0) + 1;
    const chess = new Chess(study.fen);
    assert.ok(study.title && study.goal, `Endgame ${study.id} missing title/goal`);
    if (Array.isArray(study.solution) && study.solution.length > 0) {
      assert.equal(study.solution.length, study.lineSan.length, `Line length mismatch in ${study.id}`);
      for (let i = 0; i < study.solution.length; i += 1) {
        const played = playUci(chess, study.solution[i]);
        assert.ok(played, `Illegal endgame UCI ${study.solution[i]} in ${study.id}`);
        assert.equal(played.san, study.lineSan[i], `Endgame SAN mismatch in ${study.id}`);
      }
    }
  }
  for (const cat of ['pawn', 'rook', 'minor', 'queen', 'conversion']) {
    assert.ok((byCat[cat] || 0) >= 5, `Endgame category ${cat} has only ${byCat[cat] || 0} studies`);
  }
});

test('Queen vs c-pawn stalemate study genuinely triggers stalemate after Qxc2', () => {
  const study = EXPANDED_ENDGAME_COURSES.find((item) => item.id === 'course-eg-queen-vs-c-pawn');
  assert.ok(study);
  const chess = new Chess(study.fen);
  for (const uci of study.solution) assert.ok(playUci(chess, uci));
  assert.ok(chess.move('Qxc2'));
  assert.equal(chess.isStalemate(), true);
});

test('Sprint 2 truth gate: all studies have explicit valid objectives, aligned turn, and accurate inferEndgameObjective fallback', () => {
  const all = [...ENDGAME_STUDY_GAMES, ...EXPANDED_ENDGAME_COURSES];
  for (const study of all) {
    assert.ok(
      ['win', 'draw', 'mate'].includes(study.objective),
      `Study ${study.id} must declare explicit objective win|draw|mate, got ${study.objective}`
    );
    const chess = new Chess(study.fen);
    assert.equal(
      study.orientation,
      chess.turn(),
      `Study ${study.id} orientation (${study.orientation}) must match FEN turn (${chess.turn()})`
    );
    // Test fallback inference without the explicit objective field
    const { objective: _omitted, ...withoutExplicit } = study;
    const inferred = inferEndgameObjective(withoutExplicit);
    if (['course-eg-saavedra', 'course-eg-queen-check-shelter', 'study-queen-passer', 'course-eg-f-h-pawns'].includes(study.id)) {
      assert.equal(inferred, 'win', `inferEndgameObjective misclassified ${study.id} as ${inferred}`);
    }
    if (study.id === 'course-eg-queen-vs-f-pawn') {
      assert.equal(inferred, 'draw', `inferEndgameObjective misclassified ${study.id} as ${inferred}`);
    }
  }
});

test('Sprint 2 truth gate: repaired classical studies demonstrate authentic motifs with no move-1 blunders', () => {
  const byId = new Map([...ENDGAME_STUDY_GAMES, ...EXPANDED_ENDGAME_COURSES].map((s) => [s.id, s]));

  // Trebuchet: not in check on move 1, winning zugzwang
  const treb = byId.get('course-eg-trebuchet');
  assert.equal(new Chess(treb.fen).inCheck(), false);
  assert.ok(treb.lineSan.includes('Kxd5'));

  // Vancura: Black to move playing ...Rf6!
  const vanc = byId.get('course-eg-vancura');
  assert.equal(new Chess(vanc.fen).turn(), 'b');
  assert.equal(vanc.lineSan[0], 'Rf6');

  // Opposition draw: Black to move
  const opp = byId.get('course-eg-opposition-draw');
  assert.equal(new Chess(opp.fen).turn(), 'b');

  // Lucena central: authentic 4th-rank bridge Rd4, no Rxd7 blunder
  const luc = byId.get('course-eg-lucena-central');
  assert.ok(luc.lineSan.includes('Rd4'));
  assert.ok(!luc.lineSan.includes('Rxd7'));

  // Saavedra: reaches c8=R underpromotion
  const saav = byId.get('course-eg-saavedra');
  assert.ok(saav.lineSan.includes('c8=R'));
  assert.ok(saav.solution.includes('c7c8r'));

  // Positional minor-piece studies: no free minor/major captures on move 1
  for (const id of ['course-eg-opposite-bishops-fortress', 'course-eg-bad-bishop', 'course-eg-bishop-vs-knight-open']) {
    const s = byId.get(id);
    const c = new Chess(s.fen);
    assert.equal(c.inCheck(), false, `${id} must not start in check`);
    const m = playUci(c, s.solution[0]);
    assert.equal(m.captured || null, null, `${id} move 1 (${m.san}) must not capture a hanging piece`);
  }

  // Extra exchange study genuinely holds R vs N
  const ex = byId.get('study-conversion-extra-exchange');
  const exBoard = new Chess(ex.fen).board().flat().filter(Boolean);
  assert.equal(exBoard.filter((p) => p.color === 'w' && p.type === 'r').length, 1);
  assert.equal(exBoard.filter((p) => p.color === 'b' && p.type === 'r').length, 0);
  assert.equal(exBoard.filter((p) => p.color === 'b' && p.type === 'n').length, 1);

  // Fundamental mate studies reach actual checkmate
  for (const id of ['course-eg-rook-king-mate', 'course-eg-queen-king-mate', 'course-eg-two-rooks-ladder']) {
    const s = byId.get(id);
    const c = new Chess(s.fen);
    for (const uci of s.solution) assert.ok(playUci(c, uci));
    assert.equal(c.isCheckmate(), true, `${id} must reach checkmate`);
  }
});
