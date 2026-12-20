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
import { friendlyErrorMessage } from './friendly-errors.js';
import { gradeOptionsFor } from './classifier-feedback.js';

const { replayPgn, classifyGameHybrid } = core;

test('demo attribution resolves Black games to ClubPlayer and upgrades unattributed merges', () => {
  const games = createOnboardingDemoGames();
  assert.equal(games.length, 5);

  const qgd = games.find((g) => g.white === 'PositionalAce' && g.black === 'ClubPlayer');
  assert.ok(qgd, 'expected PositionalAce vs ClubPlayer demo game');
  assert.equal(qgd.userColor, 'b');
  assert.equal(qgd.opponent, 'PositionalAce');
  assert.equal(qgd.outcome, 'win');
  assert.equal(qgd.youRating, 1535);
  assert.equal(qgd.opponentRating, 1580);

  const wins = games.filter((g) => g.outcome === 'win').length;
  const draws = games.filter((g) => g.outcome === 'draw').length;
  const losses = games.filter((g) => g.outcome === 'loss').length;
  assert.deepEqual({ wins, draws, losses }, { wins: 2, draws: 0, losses: 3 });

  // mergeGames upgrades an unattributed existing entry when an attributed copy merges in.
  const stale = {
    ...qgd,
    username: '',
    userColor: 'w',
    opponent: 'ClubPlayer',
    outcome: 'loss',
    youRating: 1580,
    opponentRating: 1535
  };
  const merged = mergeGames([stale], [qgd]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].username, 'ClubPlayer');
  assert.equal(merged[0].userColor, 'b');
  assert.equal(merged[0].opponent, 'PositionalAce');
  assert.equal(merged[0].outcome, 'win');
});

test('Blunder Fix helpers convert UCI to SAN, filter to active player, and clamp mate swings', () => {
  // Raw UCI best move converted to SAN against FEN.
  const san = resolveBestMoveSan('4k3/8/8/8/8/3Q4/8/4K3 w - - 0 1', 'd3c2', 'd3c2');
  assert.equal(san, 'Qc2');
  // Already-SAN values pass through untouched.
  assert.equal(resolveBestMoveSan('4k3/8/8/8/8/3Q4/8/4K3 w - - 0 1', 'Qd4', 'd3d4'), 'Qd4');

  // Filter strictly to active player side in PositionalAce vs ClubPlayer (ClubPlayer is Black).
  const mixed = [
    { id: 'w1', white: 'PositionalAce', black: 'ClubPlayer', color: 'w', san: 'Bxg6' },
    { id: 'b1', white: 'PositionalAce', black: 'ClubPlayer', color: 'b', san: 'Qd4' },
    { id: 'w2', title: 'PositionalAce vs ClubPlayer', color: 'w', san: 'Qh6' }
  ];
  const filtered = filterBlundersForPlayer(mixed, 'ClubPlayer');
  assert.deepEqual(filtered.map((item) => item.id), ['b1']);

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
    title: 'PositionalAce vs ClubPlayer',
    white: 'PositionalAce',
    black: 'ClubPlayer',
    review: {
      headers: { White: 'PositionalAce', Black: 'ClubPlayer' },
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
  const extracted = extractBlunderGridEntries([reviewedGame], { username: 'ClubPlayer' });
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].color, 'b');
  assert.equal(extracted[0].bestSan, 'Qf4');
  assert.equal(extracted[0].white, 'PositionalAce');
  assert.equal(extracted[0].black, 'ClubPlayer');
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
  assert.equal(describeEvaluation({ rawCp: -9800 })?.label, '-M2');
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

test('Fast 1-PV classifier awards Brilliant to demo queen sacrifice 19. Qg8+', () => {
  const sicilianPgn = ONBOARDING_DEMO_PGNS[2];
  const { headers, records } = replayPgn(sicilianPgn);
  const qg8Index = records.findIndex((r) => r.san === 'Qg8+');
  assert.ok(qg8Index >= 0, 'expected 19. Qg8+ in demo Sicilian game');

  const evalsBefore = records.map((rec, i) => {
    if (i === qg8Index) {
      return { bestMoveUci: rec.uci, rawCp: 9800, mate: 2, pv: [rec.uci, records[i + 1].uci, records[i + 2].uci] };
    }
    if (i === qg8Index + 1) {
      return { bestMoveUci: rec.uci, rawCp: 9900, mate: 1, pv: [rec.uci, records[i + 1].uci] };
    }
    return { bestMoveUci: rec.uci, rawCp: 30, pv: [rec.uci] };
  });
  const evalsAfter = records.map((rec, i) => {
    if (i === qg8Index) {
      return { bestMoveUci: records[i + 1].uci, rawCp: 9900, mate: 1, pv: [records[i + 1].uci, records[i + 2].uci] };
    }
    if (i === qg8Index + 2) {
      return { bestMoveUci: '', rawCp: 10000, mate: 0, pv: [] };
    }
    return { bestMoveUci: records[i + 1]?.uci || '', rawCp: 30, pv: records[i + 1] ? [records[i + 1].uci] : [] };
  });

  const classes = classifyGameHybrid(records, {
    evalsBefore,
    evalsAfter,
    whiteElo: Number(headers.WhiteElo) || 1545,
    blackElo: Number(headers.BlackElo) || 1520,
    pgn: sicilianPgn,
    fastMode: true
  });
  assert.equal(classes[qg8Index].hybridMode, 'fast-1pv-seq17b');
  assert.equal(classes[qg8Index].type, 'brilliant');
});
