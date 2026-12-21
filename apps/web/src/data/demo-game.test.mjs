import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import {
  DEMO_GAME_META,
  DEMO_GAME_PGN,
  DEMO_PROFILE_USERNAME,
  ONBOARDING_DEMO_PGNS,
  createDemoGameEntry,
  createOnboardingDemoGames
} from './demo-game.js';

const EXPECTED = [
  {
    name: 'Opera Game',
    plies: 33,
    finalSan: 'Rd8#',
    white: 'Paul Morphy',
    black: 'Duke Karl & Count Isouard',
    result: '1-0',
    eco: 'C41',
    featuredSide: 'white',
    userColor: 'w',
    outcome: 'win',
    opponent: 'Duke Karl & Count Isouard',
    featuredPlayer: 'Paul Morphy'
  },
  {
    name: 'Gold Coins Game',
    plies: 46,
    finalSan: 'Qg3',
    white: 'Stepan Levitsky',
    black: 'Frank Marshall',
    result: '0-1',
    eco: 'C10',
    featuredSide: 'white',
    userColor: 'w',
    outcome: 'loss',
    opponent: 'Frank Marshall',
    featuredPlayer: 'Stepan Levitsky'
  },
  {
    name: 'Game of the Century',
    plies: 82,
    finalSan: 'Rc2#',
    white: 'Donald Byrne',
    black: 'Bobby Fischer',
    result: '0-1',
    eco: 'D92',
    featuredSide: 'black',
    userColor: 'b',
    outcome: 'win',
    opponent: 'Donald Byrne',
    featuredPlayer: 'Bobby Fischer'
  },
  {
    name: "Kasparov's Immortal",
    plies: 87,
    finalSan: 'Qa7',
    white: 'Garry Kasparov',
    black: 'Veselin Topalov',
    result: '1-0',
    eco: 'B07',
    featuredSide: 'white',
    userColor: 'w',
    outcome: 'win',
    opponent: 'Veselin Topalov',
    featuredPlayer: 'Garry Kasparov'
  },
  {
    name: 'Deep Blue vs Kasparov Game 6',
    plies: 37,
    finalSan: 'c4',
    white: 'Deep Blue',
    black: 'Garry Kasparov',
    result: '1-0',
    eco: 'B17',
    featuredSide: 'black',
    userColor: 'b',
    outcome: 'loss',
    opponent: 'Deep Blue',
    featuredPlayer: 'Garry Kasparov'
  }
];

test('all five demo classics parse through chess.js with zero illegal moves, exact plies and final SAN', () => {
  assert.equal(ONBOARDING_DEMO_PGNS.length, 5);
  for (let i = 0; i < EXPECTED.length; i += 1) {
    const expected = EXPECTED[i];
    const pgn = ONBOARDING_DEMO_PGNS[i];
    const chess = new Chess();
    assert.doesNotThrow(() => chess.loadPgn(pgn), `${expected.name} must replay without illegal moves`);
    const history = chess.history({ verbose: true });
    assert.equal(history.length, expected.plies, `${expected.name} ply count`);
    assert.equal(history[history.length - 1].san, expected.finalSan, `${expected.name} final move`);

    const headers = chess.header();
    for (const field of ['Event', 'Site', 'Date', 'White', 'Black', 'Result', 'ECO']) {
      assert.ok(headers[field], `${expected.name} must include ${field} header`);
    }
    assert.equal(headers.White, expected.white);
    assert.equal(headers.Black, expected.black);
    assert.equal(headers.Result, expected.result);
    assert.equal(headers.ECO, expected.eco);
  }
});

test('featured demo classics contain the key historical moves and finishers', () => {
  const moveSans = (pgn) => {
    const chess = new Chess();
    chess.loadPgn(pgn);
    return chess.history();
  };

  const opera = moveSans(ONBOARDING_DEMO_PGNS[0]);
  assert.equal(opera[30], 'Qb8+', '16. Qb8+ is ply 31 (index 30)');
  assert.equal(opera[31], 'Nxb8');
  assert.equal(opera[32], 'Rd8#');

  const goldCoins = moveSans(ONBOARDING_DEMO_PGNS[1]);
  assert.equal(goldCoins[goldCoins.length - 1], 'Qg3');
  assert.equal(goldCoins[goldCoins.length - 2], 'Rc5');

  const century = moveSans(ONBOARDING_DEMO_PGNS[2]);
  assert.ok(century.includes('Na4'), '11... Na4');
  assert.ok(century.includes('Be6'), '17... Be6');
  assert.equal(century[century.length - 1], 'Rc2#');

  const immortal = moveSans(ONBOARDING_DEMO_PGNS[3]);
  assert.ok(immortal.includes('Rxd4'), '24. Rxd4');
  assert.ok(immortal.includes('Re7+'), '25. Re7+');
  assert.equal(immortal[immortal.length - 1], 'Qa7');

  const deepBlue = moveSans(ONBOARDING_DEMO_PGNS[4]);
  assert.ok(deepBlue.includes('h6'), '7... h6');
  assert.ok(deepBlue.includes('Nxe6'), '8. Nxe6');
  assert.equal(deepBlue[deepBlue.length - 1], 'c4');
});

test('createOnboardingDemoGames assigns per-game featuredSide, userColor, username and outcome', () => {
  const games = createOnboardingDemoGames();
  assert.equal(games.length, 5);
  assert.equal(games.filter((game) => game.provider === 'demo').length, 5);
  assert.deepEqual(games.map((game) => game.id), [
    'demo-onboarding-1', 'demo-onboarding-2', 'demo-onboarding-3', 'demo-onboarding-4', 'demo-onboarding-5'
  ]);

  EXPECTED.forEach((expected, index) => {
    const game = games[index];
    assert.equal(game.white, expected.white, `${expected.name} white`);
    assert.equal(game.black, expected.black, `${expected.name} black`);
    assert.equal(game.featuredSide, expected.featuredSide, `${expected.name} featuredSide`);
    assert.equal(game.userColor, expected.userColor, `${expected.name} userColor`);
    assert.equal(game.username, expected.featuredPlayer, `${expected.name} featured username`);
    assert.equal(game.opponent, expected.opponent, `${expected.name} opponent`);
    assert.equal(game.outcome, expected.outcome, `${expected.name} outcome`);
    assert.equal(game.title, undefined);
  });

  const record = games.reduce((acc, game) => {
    if (game.outcome === 'win') acc.wins += 1;
    else if (game.outcome === 'loss') acc.losses += 1;
    else if (game.outcome === 'draw') acc.draws += 1;
    return acc;
  }, { wins: 0, draws: 0, losses: 0 });
  assert.deepEqual(record, { wins: 3, draws: 0, losses: 2 });
});

test('single demo entry is the Opera Game from White perspective and demo profile uses its own handle', () => {
  assert.equal(DEMO_GAME_PGN, ONBOARDING_DEMO_PGNS[0]);
  assert.equal(DEMO_GAME_META.white, 'Paul Morphy');
  assert.equal(DEMO_GAME_META.black, 'Duke Karl & Count Isouard');
  assert.equal(DEMO_GAME_META.featuredSide, 'white');
  assert.notEqual(DEMO_PROFILE_USERNAME.toLowerCase(), 'clubplayer');

  const entry = createDemoGameEntry();
  assert.ok(entry);
  assert.equal(entry.white, 'Paul Morphy');
  assert.equal(entry.black, 'Duke Karl & Count Isouard');
  assert.equal(entry.userColor, 'w');
  assert.equal(entry.featuredSide, 'white');
  assert.equal(entry.username, 'Paul Morphy');
  assert.equal(entry.opponent, 'Duke Karl & Count Isouard');
  assert.equal(entry.outcome, 'win');
  assert.equal(entry.provider, 'demo');
});
