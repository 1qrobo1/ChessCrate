import test from 'node:test';
import assert from 'node:assert/strict';
import core from '@openchesscoach/core';
import { ONBOARDING_DEMO_PGNS, createOnboardingDemoGames } from '../data/demo-game.js';
import { mergeGames } from '../state/game-library.js';
import {
  BLUNDER_CP_LOSS_CAP,
  buildBlunderHeatmap,
  clampBlunderCpLoss,
  filterBlundersForPlayer,
  resolveBestMoveSan
} from './blunder-heatmap.js';
import { extractBlunderGridEntries } from './drill-engines.js';
import { matchesReviewGameParam, shortGameIdFor } from '../state/library.js';
import { describeEvaluation } from '../components/review-presentation.js';
import { applyClientBrilliantCap } from '../engine/client-engine-logic.js';
import { friendlyErrorMessage } from './friendly-errors.js';
import { gradeOptionsFor } from './classifier-feedback.js';

const { replayPgn, classifyGameHybrid } = core;

test('demo attribution resolves each GM classic to its featured side and upgrades unattributed merges', () => {
  const games = createOnboardingDemoGames();
  assert.equal(games.length, 5);

  const century = games.find((g) => g.white === 'Donald Byrne' && g.black === 'Bobby Fischer');
  assert.ok(century, 'expected Donald Byrne vs Bobby Fischer demo game');
  assert.equal(century.userColor, 'b');
  assert.equal(century.featuredSide, 'black');
  assert.equal(century.username, 'Bobby Fischer');
  assert.equal(century.opponent, 'Donald Byrne');
  assert.equal(century.outcome, 'win');

  const opera = games.find((g) => g.white === 'Paul Morphy' && g.black === 'Duke Karl & Count Isouard');
  assert.ok(opera, 'expected Paul Morphy vs Duke Karl & Count Isouard demo game');
  assert.equal(opera.userColor, 'w');
  assert.equal(opera.featuredSide, 'white');
  assert.equal(opera.username, 'Paul Morphy');
  assert.equal(opera.opponent, 'Duke Karl & Count Isouard');
  assert.equal(opera.outcome, 'win');

  const deepBlue = games.find((g) => g.white === 'Deep Blue' && g.black === 'Garry Kasparov');
  assert.ok(deepBlue, 'expected Deep Blue vs Garry Kasparov demo game');
  assert.equal(deepBlue.userColor, 'b');
  assert.equal(deepBlue.featuredSide, 'black');
  assert.equal(deepBlue.username, 'Garry Kasparov');
  assert.equal(deepBlue.opponent, 'Deep Blue');
  assert.equal(deepBlue.outcome, 'loss');

  const wins = games.filter((g) => g.outcome === 'win').length;
  const draws = games.filter((g) => g.outcome === 'draw').length;
  const losses = games.filter((g) => g.outcome === 'loss').length;
  assert.deepEqual({ wins, draws, losses }, { wins: 3, draws: 0, losses: 2 });

  const goldCoins = games.find((g) => g.white === 'Stepan Levitsky' && g.black === 'Frank Marshall');
  assert.ok(goldCoins, 'expected Stepan Levitsky vs Frank Marshall demo game');
  assert.equal(goldCoins.userColor, 'w');
  assert.equal(goldCoins.featuredSide, 'white');
  assert.equal(goldCoins.username, 'Stepan Levitsky');
  assert.equal(goldCoins.opponent, 'Frank Marshall');
  assert.equal(goldCoins.outcome, 'loss');

  // mergeGames upgrades an unattributed existing entry when an attributed copy merges in.
  const stale = {
    ...century,
    username: '',
    userColor: 'w',
    featuredSide: undefined,
    opponent: 'Bobby Fischer',
    outcome: 'loss'
  };
  const merged = mergeGames([stale], [century]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].username, 'Bobby Fischer');
  assert.equal(merged[0].userColor, 'b');
  assert.equal(merged[0].featuredSide, 'black');
  assert.equal(merged[0].opponent, 'Donald Byrne');
  assert.equal(merged[0].outcome, 'win');
});

test('Blunder Fix helpers convert UCI to SAN, filter to active player, and clamp mate swings', () => {
  // Raw UCI best move converted to SAN against FEN.
  const san = resolveBestMoveSan('4k3/8/8/8/8/3Q4/8/4K3 w - - 0 1', 'd3c2', 'd3c2');
  assert.equal(san, 'Qc2');
  // Already-SAN values pass through untouched.
  assert.equal(resolveBestMoveSan('4k3/8/8/8/8/3Q4/8/4K3 w - - 0 1', 'Qd4', 'd3d4'), 'Qd4');

  // Filter strictly to the active player side in Byrne vs Fischer (Fischer is Black).
  const mixed = [
    { id: 'w1', white: 'Donald Byrne', black: 'Bobby Fischer', color: 'w', san: 'Qb6' },
    { id: 'b1', white: 'Donald Byrne', black: 'Bobby Fischer', color: 'b', san: 'Nc3+' },
    { id: 'w2', title: 'Donald Byrne vs Bobby Fischer', color: 'w', san: 'Be6' }
  ];
  const filtered = filterBlundersForPlayer(mixed, 'Bobby Fischer');
  assert.deepEqual(filtered.map((item) => item.id), ['b1']);

  // Demo classics resolve by explicit featured side instead of a shared handle.
  const demoMixed = [
    { id: 'opera-w', white: 'Paul Morphy', black: 'Duke Karl & Count Isouard', color: 'w', gameMeta: { featuredSide: 'white' } },
    { id: 'opera-b', white: 'Paul Morphy', black: 'Duke Karl & Count Isouard', color: 'b', gameMeta: { featuredSide: 'white' } }
  ];
  const demoFiltered = filterBlundersForPlayer(demoMixed, 'Demo Classics');
  assert.deepEqual(demoFiltered.map((item) => item.id), ['opera-w']);

  // Mate swings are capped at 10.0 pawns (1000 cp).
  assert.equal(clampBlunderCpLoss(9900), BLUNDER_CP_LOSS_CAP);
  assert.equal(clampBlunderCpLoss(250), 250);
  const heat = buildBlunderHeatmap([
    {
      id: 'mate-swing',
      fen: '4k3/8/8/8/8/3Q4/8/4K3 w - - 0 1',
      playedUci: 'd3d4',
      color: 'w',
      centipawnLoss: 2500
    },
    {
      id: 'normal-drop',
      fen: '4k3/8/8/8/8/3Q4/8/4K3 w - - 0 1',
      playedUci: 'd3d5',
      color: 'w',
      centipawnLoss: 200
    }
  ]);
  assert.equal(heat.avgCp, 600);

  // extractBlunderGridEntries filters strictly to exact username side and outputs SAN.
  const reviewedGame = {
    title: 'Donald Byrne vs Bobby Fischer',
    white: 'Donald Byrne',
    black: 'Bobby Fischer',
    username: 'Bobby Fischer',
    review: {
      headers: { White: 'Donald Byrne', Black: 'Bobby Fischer' },
      records: [
        {
          moveNumber: 18,
          color: 'w',
          san: 'Qh6',
          uci: 'h5h6',
          prevFen: '4k3/8/8/7Q/8/8/8/4K3 w - - 0 18',
          fen: '4k3/8/7Q/8/8/8/8/4K3 b - - 1 18',
          classification: { type: 'blunder', beforeCp: 120, afterCp: -250, centipawnLoss: 370, bestMoveUci: 'h5e2' },
          engineBefore: { bestMoveUci: 'h5e2', rawCp: 120 }
        },
        {
          moveNumber: 18,
          color: 'b',
          san: 'Qd4',
          uci: 'e3d4',
          prevFen: '4k3/8/8/8/8/4q3/8/4K3 b - - 0 18',
          fen: '4k3/8/8/8/3q4/8/8/4K3 w - - 1 18',
          classification: { type: 'blunder', beforeCp: -100, afterCp: 220, centipawnLoss: 320, bestMoveUci: 'e3f4' },
          engineBefore: { bestMoveUci: 'e3f4', rawCp: -100 }
        }
      ]
    }
  };
  const extracted = extractBlunderGridEntries([reviewedGame], { username: 'Bobby Fischer' });
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].color, 'b');
  assert.equal(extracted[0].bestSan, 'Qf4');
  assert.equal(extracted[0].white, 'Donald Byrne');
  assert.equal(extracted[0].black, 'Bobby Fischer');

  // A demo review entry with an explicit featured side stays side-filtered even
  // when the shared demo profile handle is not one of the player names.
  const demoReview = { ...reviewedGame, username: 'Demo Classics', featuredSide: 'white', userColor: 'w' };
  const demoExtracted = extractBlunderGridEntries([demoReview], { username: 'Demo Classics' });
  assert.equal(demoExtracted.length, 1);
  assert.equal(demoExtracted[0].color, 'w');
  assert.equal(demoExtracted[0].bestSan, 'Qe2+');
});

test('shortGameIdFor produces stable compact IDs and matchesReviewGameParam supports short and legacy keys', () => {
  const sourceKey = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1\ne4 e5 Nf3 Nc6 Bc4 Bc5';
  const id = shortGameIdFor(sourceKey);
  assert.match(id, /^g-[0-9a-f]{12}$/);
  assert.equal(shortGameIdFor(sourceKey), id);
  assert.equal(shortGameIdFor(id), id);

  const entry = { sourceKey, key: 'legacy-key-1', id: 42 };
  assert.equal(matchesReviewGameParam(entry, id), true);
  assert.equal(matchesReviewGameParam(entry, sourceKey), true);
  assert.equal(matchesReviewGameParam(entry, 'legacy-key-1'), true);
  assert.equal(matchesReviewGameParam(entry, '42'), true);
  assert.equal(matchesReviewGameParam(entry, 'g-000000000000'), false);
});

test('describeEvaluation formats mate distances as M2 -> M1 including high-cp mate fallbacks', () => {
  assert.equal(describeEvaluation({ rawCp: 9800, score: '#M2' })?.label, 'M2');
  assert.equal(describeEvaluation({ rawCp: 9900 })?.label, 'M1');
  assert.equal(describeEvaluation({ rawCp: -9800, score: '-M2' })?.label, '-M2');
  assert.equal(describeEvaluation({ rawCp: -9900, mate: -1 })?.label, '-M1');
});

test('friendlyErrorMessage distinguishes Chess.com network blocks while online from offline errors', () => {
  const netErr = new TypeError('Failed to fetch');
  const onlineMsg = friendlyErrorMessage(netErr, 'fallback', { provider: 'chesscom', isOnline: true });
  assert.match(onlineMsg, /Chess\.com blocked or could not be reached/i);
  assert.match(onlineMsg, /VPN/i);
  assert.doesNotMatch(onlineMsg, /appear to be offline/i);

  const offlineMsg = friendlyErrorMessage(netErr, 'fallback', { provider: 'chesscom', isOnline: false });
  assert.match(offlineMsg, /offline/i);
});

test('Wrong grade? options exclude wrong-blunder when assigned grade is best', () => {
  const record = {
    ply: 10,
    moveNumber: 6,
    color: 'w',
    san: 'Qh3',
    uci: 'h1h3',
    prevFen: '4k3/8/8/8/6p1/8/7P/4K2Q w - - 0 1',
    fen: '4k3/8/8/8/6p1/7Q/7P/4K3 b - - 1 1',
    classification: { type: 'best', baseType: 'best', beforeCp: 100, afterCp: 80, centipawnLoss: 20, bestMoveUci: 'h1h3' },
    engineBefore: { bestMoveUci: 'h1h3', rawCp: 100, pv: ['h1h3'] },
    engineAfter: { bestMoveUci: 'g4h3', rawCp: 80, pv: ['g4h3'] }
  };
  assert.deepEqual(gradeOptionsFor(record).map((o) => o.id), ['missed-brilliant', 'explanation-off']);
});

test('Fast 1-PV classifier awards Brilliant to the Opera Game queen sacrifice 16. Qb8+', () => {
  const operaPgn = ONBOARDING_DEMO_PGNS[0];
  const { headers, records } = replayPgn(operaPgn);
  const qb8Index = records.findIndex((r) => r.san === 'Qb8+');
  assert.ok(qb8Index >= 0, 'expected 16. Qb8+ in the Opera Game demo');

  const evalsBefore = records.map((rec, i) => {
    if (i === qb8Index) {
      return { bestMoveUci: rec.uci, rawCp: 9800, mate: 2, pv: [rec.uci, records[i + 1].uci, records[i + 2].uci] };
    }
    if (i === qb8Index + 1) {
      return { bestMoveUci: rec.uci, rawCp: 9900, mate: 1, pv: [rec.uci, records[i + 1].uci] };
    }
    return { bestMoveUci: rec.uci, rawCp: 30, pv: [rec.uci] };
  });
  const evalsAfter = records.map((rec, i) => {
    if (i === qb8Index) {
      return { bestMoveUci: records[i + 1].uci, rawCp: 9900, mate: 1, pv: [records[i + 1].uci, records[i + 2].uci] };
    }
    if (i === qb8Index + 2) {
      return { bestMoveUci: '', rawCp: 10000, mate: 0, pv: [] };
    }
    return { bestMoveUci: records[i + 1]?.uci || '', rawCp: 30, pv: records[i + 1] ? [records[i + 1].uci] : [] };
  });

  const classes = classifyGameHybrid(records, {
    evalsBefore,
    evalsAfter,
    whiteElo: Number(headers.WhiteElo) || 2600,
    blackElo: Number(headers.BlackElo) || 2600,
    pgn: operaPgn,
    fastMode: true
  });
  assert.equal(classes[qb8Index].hybridMode, 'fast-1pv-seq17b');
  assert.equal(classes[qb8Index].type, 'brilliant');
});

test('per-game Brilliant cap keeps the forced-mate queen sacrifice 16. Qb8+ Brilliant after two earlier Brilliants', () => {
  const records = [
    { classification: { type: 'brilliant', baseType: 'best' }, engineAfter: { rawCp: 387 } },
    { classification: { type: 'brilliant', baseType: 'best' }, engineAfter: { rawCp: 663 } },
    { classification: { type: 'brilliant', baseType: 'great' }, engineAfter: { rawCp: 9900, forcedMoveDerived: true } },
    { classification: { type: 'brilliant', baseType: 'great' }, engineAfter: { rawCp: 700 } }
  ];
  applyClientBrilliantCap(records);
  assert.deepEqual(records.map((record) => record.classification.type), ['brilliant', 'brilliant', 'brilliant', 'great']);
  assert.match(records[3].classification.brilliantLimit, /cap of 2/);
});

test('Blunder Fix demo extraction includes real inaccuracies and skips evaluation swings where best equals played', () => {
  const baseRecord = {
    moveNumber: 1,
    color: 'b',
    san: 'Nf6',
    uci: 'g8f6',
    prevFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1',
    classification: { type: 'inaccuracy', bestMove: 'd5', bestMoveUci: 'd7d5', centipawnLoss: 180, winDrop: 9.5, beforeCp: 100, afterCp: -80 }
  };
  const swingRecord = {
    ...baseRecord,
    san: 'Nf6',
    uci: 'g8f6',
    classification: { type: 'blunder', bestMove: 'g8f6', bestMoveUci: 'g8f6', centipawnLoss: 300, winDrop: 20, beforeCp: 0, afterCp: -300 }
  };
  const demoGame = {
    title: 'Deep Blue vs Garry Kasparov',
    white: 'Deep Blue',
    black: 'Garry Kasparov',
    featuredSide: 'black',
    userColor: 'b',
    provider: 'demo',
    review: {
      headers: { White: 'Deep Blue', Black: 'Garry Kasparov' },
      records: [baseRecord, swingRecord]
    }
  };
  const demoExtracted = extractBlunderGridEntries([demoGame], { username: 'Demo Classics' });
  assert.equal(demoExtracted.length, 1);
  assert.equal(demoExtracted[0].color, 'b');
  assert.equal(demoExtracted[0].type, 'inaccuracy');
  assert.notEqual(demoExtracted[0].bestSan, demoExtracted[0].playedSan);

  const realGame = { ...demoGame, provider: 'lichess', importSource: 'lichess', featuredSide: undefined, userColor: undefined, username: 'Garry Kasparov' };
  const realExtracted = extractBlunderGridEntries([realGame], { username: 'Garry Kasparov' });
  assert.equal(realExtracted.length, 0, 'real imported accounts keep blunder/miss/mistake only and skip played=best swings');
});
