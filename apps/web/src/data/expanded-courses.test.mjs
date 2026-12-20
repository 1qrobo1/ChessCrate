import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { CURATED_OPENING_COURSES } from './training-presets.js';
import { STARTER_LISTUDY_DECKS, listDeckCards } from '../state/listudy-srs.js';
import { ENDGAME_STUDY_GAMES } from './advanced-drills-bank.js';
import { EXPANDED_ENDGAME_COURSES } from './expanded-endgames.js';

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
