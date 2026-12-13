'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ECO_CATALOG,
  CLASSIFICATION_PROFILES,
  replayPgn,
  isBookMove,
  identifyOpening,
  identifyOpeningFromFen,
  classifyMoveWithProfile,
  classifyGameHybrid
} = require('../src/index');

const chesscomBook = CLASSIFICATION_PROFILES.chesscom.book;

test('ECO_CATALOG exposes the full 3,865-entry CC0 database and identifies openings across A00-E99 including transpositions', () => {
  assert.ok(Array.isArray(ECO_CATALOG) && ECO_CATALOG.length >= 3800);

  // Openings that were previously missing from the 26-line OPENING_BOOK
  const scotch = replayPgn('1. e4 e5 2. Nf3 Nc6 3. d4 exd4 4. Nxd4 *').records;
  const scotchId = identifyOpening(scotch);
  assert.ok(scotchId && /Scotch/i.test(scotchId.name), `expected Scotch Game, got ${JSON.stringify(scotchId)}`);

  const vienna = replayPgn('1. e4 e5 2. Nc3 Nf6 3. f4 d5 *').records;
  const viennaId = identifyOpening(vienna);
  assert.ok(viennaId && /Vienna/i.test(viennaId.name), `expected Vienna Game, got ${JSON.stringify(viennaId)}`);

  const catalan = replayPgn('1. d4 Nf6 2. c4 e6 3. g3 d5 4. Bg2 *').records;
  const catalanId = identifyOpening(catalan);
  assert.ok(catalanId && /Catalan/i.test(catalanId.name), `expected Catalan Opening, got ${JSON.stringify(catalanId)}`);

  // Transposition detection: 1. d4 c6 2. e4 d5 -> Caro-Kann Defense
  const caroTransp = replayPgn('1. d4 c6 2. e4 d5 *').records;
  const caroId = identifyOpening(caroTransp);
  assert.ok(caroId && /Caro-Kann/i.test(caroId.name), `expected Caro-Kann transposition, got ${JSON.stringify(caroId)}`);

  // Transposition detection via FEN helper
  const fenId = identifyOpeningFromFen(caroTransp[3].fen);
  assert.ok(fenId && /Caro-Kann/i.test(fenId.name), `expected FEN lookup Caro-Kann, got ${JSON.stringify(fenId)}`);
});

test('Polyglot (fenBefore, uci) extended book excludes dubious trap lines while still naming them via identifyOpening', () => {
  // Wayward Queen Attack: 1. e4 e5 2. Qh5 Nc6 3. Bc4 — named, but 2. Qh5+ subtree is NOT book
  const wayward = replayPgn('1. e4 e5 2. Qh5 Nc6 3. Bc4 *').records;
  assert.equal(isBookMove(wayward, 0, 0, chesscomBook), true, '1. e4 is book');
  assert.equal(isBookMove(wayward, 1, 0, chesscomBook), true, '1... e5 is book');
  assert.equal(isBookMove(wayward, 2, 70, chesscomBook), false, '2. Qh5 is NOT book');
  assert.equal(isBookMove(wayward, 3, 5, chesscomBook), false, '2... Nc6 after non-book 2. Qh5 is NOT book');
  const waywardName = identifyOpening(wayward);
  assert.ok(waywardName && /Wayward Queen/i.test(waywardName.name), 'Wayward Queen should still be named by identifyOpening');

  // Hillbilly Attack: 1. e4 c6 2. Bc4 d5 — named, NOT book
  const hillbilly = replayPgn('1. e4 c6 2. Bc4 d5 *').records;
  assert.equal(isBookMove(hillbilly, 2, 80, chesscomBook), false, '2. Bc4 Hillbilly is NOT book');
  assert.equal(isBookMove(hillbilly, 3, 0, chesscomBook), false, '2... d5 after Hillbilly is NOT book');
  assert.ok(/Hillbilly/i.test(identifyOpening(hillbilly)?.name || ''));

  // Barnes Opening / Fool's Mate (1. f3) and Kádas (1. h4) are NOT book
  const barnes = replayPgn('1. f3 e5 *').records;
  assert.equal(isBookMove(barnes, 0, 80, chesscomBook), false, '1. f3 is NOT book');
  const kadas = replayPgn('1. h4 d5 *').records;
  assert.equal(isBookMove(kadas, 0, 80, chesscomBook), false, '1. h4 is NOT book');
});

test('Polyglot (fenBefore, uci) extended book re-enters book cleanly on transposition without leaking non-book prefixes', () => {
  // 1. d4 c6 2. Bf4 d5 3. e3 — 2. Bf4 and 2... d5 are not in book, 3. e3 transposes into 1. d4 d5 2. Bf4 c6 3. e3 (book!)
  const londonTransp = replayPgn('1. d4 c6 2. Bf4 d5 3. e3 Bf5 *').records;
  assert.equal(isBookMove(londonTransp, 2, 10, chesscomBook), false, '1. d4 c6 2. Bf4 is not book');
  assert.equal(isBookMove(londonTransp, 3, 5, chesscomBook), false, '1. d4 c6 2. Bf4 d5 is not book');
  assert.equal(isBookMove(londonTransp, 4, 5, chesscomBook), true, '3. e3 re-enters book via London Slav transposition');
  assert.equal(isBookMove(londonTransp, 5, 5, chesscomBook), true, '3... Bf5 continues in book');

  // 1. e4 Nf6 2. Bc4 e5 3. Nf3 — 2. Bc4 is dubious, 2... e5 enters Italian/Petrov position, 3. Nf3 re-enters book!
  const bishopTransp = replayPgn('1. e4 Nf6 2. Bc4 e5 3. Nf3 *').records;
  assert.equal(isBookMove(bishopTransp, 2, 120, chesscomBook), false, '2. Bc4 vs Alekhine is not book');
  assert.equal(isBookMove(bishopTransp, 3, 30, chesscomBook), false, '2... e5 enters book position from non-book parent');
  assert.equal(isBookMove(bishopTransp, 4, 10, chesscomBook), true, '3. Nf3 re-enters book via (fenBefore, uci)');
});

test('classifyMoveWithProfile and classifyGameHybrid attach openingName and eco onto book moves', () => {
  const pgn = '1. e4 c6 2. d4 d5 3. e5 Bf5 4. Nf3 e6 *';
  const records = replayPgn(pgn).records;
  const evals = records.map((r) => ({
    rawCp: 20,
    bestMoveUci: r.uci,
    alternatives: [
      { rank: 1, rawCp: 20, bestMoveUci: r.uci, pv: [r.uci] },
      { rank: 2, rawCp: 10, bestMoveUci: 'a2a3', pv: ['a2a3'] }
    ]
  }));

  const v2Res = classifyMoveWithProfile(records[4], 4, records, evals[4], evals[5], 'chesscom', { playerElo: 1400 });
  assert.equal(v2Res.type, 'book');
  assert.ok(/Caro-Kann/i.test(v2Res.openingName || ''), `expected Caro-Kann openingName, got ${v2Res.openingName}`);
  assert.equal(v2Res.eco, 'B12');

  const hybRes = classifyGameHybrid(records, { evalsBefore: evals, evalsAfter: evals, whiteElo: 1400, blackElo: 1400, pgn });
  assert.equal(hybRes[5].type, 'book');
  assert.ok(/Caro-Kann/i.test(hybRes[5].openingName || ''));
  assert.equal(hybRes[5].eco, 'B12');
});
