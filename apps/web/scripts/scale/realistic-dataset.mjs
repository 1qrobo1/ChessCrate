import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { cachedDetectMoveMotifs } from '../../src/state/dna-game-analyzer.js';

const OPENINGS = [
  { eco: 'C50', name: 'Italian Game', tc: '600+0', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6'] },
  { eco: 'C65', name: 'Ruy Lopez', tc: '600+5', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6', 'O-O', 'Nxe4', 'd4', 'Nd6'] },
  { eco: 'B20', name: 'Sicilian Defense', tc: '300+0', moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'] },
  { eco: 'B33', name: 'Sicilian Sveshnikov', tc: '300+3', moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e5'] },
  { eco: 'C00', name: 'French Defense', tc: '600+0', moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e5', 'Nfd7'] },
  { eco: 'B12', name: 'Caro-Kann Defense', tc: '300+0', moves: ['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5', 'Nf3', 'e6', 'Be2', 'c5'] },
  { eco: 'D30', name: "Queen's Gambit Declined", tc: '900+10', moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O'] },
  { eco: 'D10', name: 'Slav Defense', tc: '600+0', moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'dxc4', 'a4', 'Bf5'] },
  { eco: 'D85', name: 'Grunfeld Defense', tc: '600+5', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5', 'cxd5', 'Nxd5', 'e4', 'Nxc3'] },
  { eco: 'E60', name: "King's Indian Defense", tc: '300+0', moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O'] },
  { eco: 'E20', name: 'Nimzo-Indian Defense', tc: '600+0', moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4', 'e3', 'O-O', 'Bd3', 'd5'] },
  { eco: 'A10', name: 'English Opening', tc: '300+3', moves: ['c4', 'e5', 'Nc3', 'Nf6', 'Nf3', 'Nc6', 'g3', 'd5', 'cxd5', 'Nxd5'] },
  { eco: 'A04', name: 'Reti Opening', tc: '600+0', moves: ['Nf3', 'd5', 'c4', 'e6', 'g3', 'Nf6', 'Bg2', 'Be7', 'O-O', 'O-O'] },
  { eco: 'C42', name: 'Petrov Defense', tc: '300+0', moves: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'd6', 'Nf3', 'Nxe4', 'd4', 'd5'] },
  { eco: 'B01', name: 'Scandinavian Defense', tc: '180+2', moves: ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5', 'd4', 'Nf6', 'Nf3', 'c6'] },
  { eco: 'B07', name: 'Pirc Defense', tc: '300+0', moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3', 'g6', 'Nf3', 'Bg7', 'Be2', 'O-O'] },
  { eco: 'D02', name: 'London System', tc: '600+0', moves: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3', 'Nc6', 'Nd2', 'e6'] },
  { eco: 'C45', name: 'Scotch Game', tc: '180+2', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Bc5', 'Be3', 'Qf6'] }
];

const OPPONENTS = [
  'KarpovFan88', 'RookLiftLab', 'EndgameCraft', 'KnightOutpost', 'SicilianWave',
  'PawnStormer', 'TempoSeeker', 'CenterControl', 'QuietPositional', 'ForkHunter',
  'PinBreaker', 'BishopPair99', 'ClassicStudy', 'RapidTactician', 'CastleEarly'
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function chooseRealisticMove(chess, moves, rand) {
  if (moves.length === 1) return moves[0];
  // Favor captures, checks, promotions, and central activity so games generate real tactical motifs
  let best = moves[0];
  let bestScore = -999;
  for (let i = 0; i < moves.length; i += 1) {
    const m = moves[i];
    let score = rand() * 3.2;
    if (m.san.includes('#')) score += 50;
    else if (m.san.includes('+')) score += 1.6;
    if (m.captured) {
      const val = { p: 1, n: 3, b: 3, r: 5, q: 9 }[m.captured] || 1;
      score += 0.9 + val * 0.35;
    }
    if (m.promotion) score += 4;
    if (m.san === 'O-O' || m.san === 'O-O-O') score += 1.1;
    if (['d4', 'e4', 'd5', 'e5', 'c4', 'f4', 'c5', 'f5'].includes(m.to)) score += 0.45;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

function formatClock(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function generateRealisticDataset(count = 105) {
  const rand = mulberry32(20261223);
  const games = [];
  const baseTs = Date.UTC(2026, 8, 1, 10, 0, 0);

  for (let g = 0; g < count; g += 1) {
    const opening = OPENINGS[g % OPENINGS.length];
    const opp = OPPONENTS[g % OPPONENTS.length];
    const playerColor = g % 2 === 0 ? 'w' : 'b';
    const white = playerColor === 'w' ? 'ScaleTester' : opp;
    const black = playerColor === 'b' ? 'ScaleTester' : opp;

    // Varied target plies spanning short (<35), typical (45-85), and long (95-120+) games
    let targetPlies;
    if (g % 9 === 0) targetPlies = 26 + Math.floor(rand() * 8); // short 26-33
    else if (g % 5 === 0) targetPlies = 96 + Math.floor(rand() * 24); // long 96-119
    else targetPlies = 46 + Math.floor(rand() * 38); // medium 46-83

    const chess = new Chess();
    const records = [];
    const clocks = [];
    const tcBase = Number(opening.tc.split('+')[0]) || 300;
    const tcInc = Number(opening.tc.split('+')[1]) || 0;
    let wClock = tcBase;
    let bClock = tcBase;
    let evalCp = 25;

    const pgnMoves = [];
    for (let ply = 0; ply < targetPlies; ply += 1) {
      const legal = chess.moves({ verbose: true });
      if (!legal.length) break;

      const prevFen = chess.fen();
      let chosen = null;
      if (ply < opening.moves.length) {
        chosen = legal.find((m) => m.san === opening.moves[ply]) || null;
      }
      if (!chosen) chosen = chooseRealisticMove(chess, legal, rand);

      const move = chess.move(chosen);
      const fen = chess.fen();

      // Synthetic realistic eval curve with tactical swings
      const isBook = ply < Math.min(8, opening.moves.length);
      const swingRoll = rand();
      const beforeCp = Math.round(evalCp);
      let type = isBook ? 'book' : 'good';
      let winDrop = 1;
      let deltaCp = Math.round((rand() - 0.5) * 45);

      if (!isBook) {
        if (move.san.includes('#')) {
          type = 'brilliant';
          winDrop = 0;
          evalCp = move.color === 'w' ? 9999 : -9999;
        } else if (swingRoll < 0.045) {
          type = 'blunder';
          winDrop = 22 + Math.floor(rand() * 25);
          deltaCp = move.color === 'w' ? -(190 + Math.floor(rand() * 220)) : (190 + Math.floor(rand() * 220));
        } else if (swingRoll < 0.085) {
          type = 'miss';
          winDrop = 15 + Math.floor(rand() * 14);
          deltaCp = move.color === 'w' ? -(130 + Math.floor(rand() * 120)) : (130 + Math.floor(rand() * 120));
        } else if (swingRoll < 0.16) {
          type = 'mistake';
          winDrop = 10 + Math.floor(rand() * 8);
          deltaCp = move.color === 'w' ? -(85 + Math.floor(rand() * 65)) : (85 + Math.floor(rand() * 65));
        } else if (swingRoll < 0.28) {
          type = 'inaccuracy';
          winDrop = 5 + Math.floor(rand() * 5);
        } else if (swingRoll > 0.96) {
          type = 'great';
          winDrop = 0;
        } else if (swingRoll > 0.80) {
          type = 'best';
          winDrop = 0;
        } else if (swingRoll > 0.60) {
          type = 'excellent';
          winDrop = 1;
        }
        evalCp = Math.max(-9999, Math.min(9999, evalCp + deltaCp));
      }

      const spent = isBook ? Math.max(1, Math.round(1 + rand() * 3)) : Math.max(2, Math.round(3 + rand() * 14));
      let clockAfter;
      if (move.color === 'w') {
        wClock = Math.max(1, wClock - spent + tcInc);
        clockAfter = wClock;
      } else {
        bClock = Math.max(1, bClock - spent + tcInc);
        clockAfter = bClock;
      }
      clocks.push(clockAfter);

      const alt = legal.find((m) => m.from !== move.from || m.to !== move.to);
      const bestMoveUci = (type === 'blunder' || type === 'miss' || type === 'mistake') && alt
        ? `${alt.from}${alt.to}${alt.promotion || ''}`
        : `${move.from}${move.to}${move.promotion || ''}`;

      records.push({
        ply: ply + 1,
        moveNumber: Math.floor(ply / 2) + 1,
        color: move.color,
        san: move.san,
        uci: `${move.from}${move.to}${move.promotion || ''}`,
        prevFen,
        fen,
        clockSeconds: clockAfter,
        classification: {
          type,
          beforeCp,
          afterCp: Math.round(evalCp),
          loss: winDrop / 100,
          winDrop,
          bestMoveUci
        }
      });

      const prefix = move.color === 'w' ? `${Math.floor(ply / 2) + 1}. ` : '';
      pgnMoves.push(`${prefix}${move.san} {[%clk ${formatClock(clockAfter)}]}`);
    }

    const result = chess.isCheckmate()
      ? (chess.turn() === 'w' ? '0-1' : '1-0')
      : (g % 7 === 0 ? '1/2-1/2' : (g % 2 === 0 ? '1-0' : '0-1'));
    const ts = baseTs + g * 86400000;
    const pgn = [
      '[Event "Rated Scale Benchmark"]',
      `[Site "ChessCrate Local"]`,
      `[Result "${result}"]`,
      `[ECO "${opening.eco}"]`,
      `[Opening "${opening.name}"]`,
      `[White "${white}"]`,
      `[Black "${black}"]`,
      `[WhiteElo "${1350 + (g % 9) * 35}"]`,
      `[BlackElo "${1340 + ((g + 3) % 9) * 35}"]`,
      `[TimeControl "${opening.tc}"]`,
      '',
      `${pgnMoves.join(' ')} ${result}`
    ].join('\n');

    const wAcc = Number((68 + rand() * 24).toFixed(1));
    const bAcc = Number((66 + rand() * 25).toFixed(1));

    games.push({
      id: `scale-game-${g + 1}`,
      title: `${white} vs ${black}`,
      createdAt: ts,
      playedAt: ts,
      timeControl: opening.tc,
      userColor: playerColor,
      playerColor,
      result,
      eco: opening.eco,
      opening: opening.name,
      review: {
        headers: {
          Event: 'Rated Scale Benchmark',
          Result: result,
          ECO: opening.eco,
          Opening: opening.name,
          White: white,
          Black: black,
          TimeControl: opening.tc
        },
        pgn,
        records,
        clocks,
        summaries: {
          w: { accuracy: wAcc },
          b: { accuracy: bAcc }
        },
        summary: {
          whiteAccuracy: wAcc,
          blackAccuracy: bAcc,
          accuracy: { white: wAcc, black: bAcc }
        }
      }
    });
  }

  return games;
}

export function assertRealisticDataset(games) {
  assert.ok(Array.isArray(games) && games.length >= 100, `Dataset must have >= 100 games (got ${games?.length || 0})`);

  let totalPlies = 0;
  let shortGames = 0;
  let longGames = 0;
  const openings = new Set();
  const uniqueFens = new Set();
  let motifHits = 0;
  const markerRe = /\b(lorem|placeholder|dummy|todo|tbd)\b/i;

  for (const game of games) {
    assert.ok(!markerRe.test(String(game.title || '')), `Placeholder marker in game title: ${game.title}`);
    assert.ok(!markerRe.test(String(game.opening || '')), `Placeholder marker in opening: ${game.opening}`);
    const recs = game?.review?.records || [];
    totalPlies += recs.length;
    if (recs.length < 35) shortGames += 1;
    if (recs.length >= 95) longGames += 1;
    if (game.opening) openings.add(game.opening);

    for (let i = 0; i < recs.length; i += 1) {
      const rec = recs[i];
      if (rec?.fen) uniqueFens.add(rec.fen);
      if (motifHits < 80 && rec && (rec.san?.includes('x') || rec.san?.includes('+') || rec.classification?.type === 'blunder')) {
        const m = cachedDetectMoveMotifs(rec, { records: recs, index: i, lite: true });
        if (m && (m.fork || m.pinOrSkewer || m.discovered || m.missedFork || m.missedPinOrSkewer || m.wonFreePiece || m.hungMovedPiece || m.isCheckmate)) {
          motifHits += 1;
        }
      }
    }
  }

  const stats = {
    games: games.length,
    totalPlies,
    distinctOpenings: openings.size,
    uniqueFens: uniqueFens.size,
    shortGames,
    longGames,
    motifHits
  };

  assert.ok(totalPlies >= 5500, `Dataset must have >= 5500 total plies (got ${totalPlies})`);
  assert.ok(openings.size >= 15, `Dataset must have >= 15 distinct openings (got ${openings.size})`);
  assert.ok(uniqueFens.size >= 2500, `Dataset must have >= 2500 unique FENs (got ${uniqueFens.size})`);
  assert.ok(shortGames >= 1 && longGames >= 1, `Dataset must include both <35-ply and >=95-ply games (short=${shortGames}, long=${longGames})`);
  assert.ok(motifHits >= 40, `Dataset must trigger >= 40 real tactical motif detections (got ${motifHits})`);

  return stats;
}
