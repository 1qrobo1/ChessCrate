// Bundled zero-network demo games: five historic grandmaster classics for
// instant one-click Game Review, Blunder Fix and promo demos. Every game
// carries its own featured side so Dashboard, Library, Review, Chess DNA and
// Blunder Fix attribute the game to the right player without a shared handle.

import { parsePgnText } from '../state/game-library.js';

export const DEMO_PROFILE_USERNAME = 'Demo Classics';

const OPERA_GAME_PGN = `[Event "Paris Opera"]
[Site "Paris, France"]
[Date "1858.??.??"]
[Round "?"]
[White "Paul Morphy"]
[Black "Duke Karl & Count Isouard"]
[Result "1-0"]
[ECO "C41"]
[Opening "Philidor Defense"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7
8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7
14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;

const GOLD_COINS_PGN = `[Event "Breslau"]
[Site "Breslau, Germany"]
[Date "1912.07.20"]
[Round "6"]
[White "Stepan Levitsky"]
[Black "Frank Marshall"]
[Result "0-1"]
[ECO "C10"]
[Opening "French Defense"]

1. d4 e6 2. e4 d5 3. Nc3 c5 4. Nf3 Nc6 5. exd5 exd5 6. Be2 Nf6 7. O-O Be7
8. Bg5 O-O 9. dxc5 Be6 10. Nd4 Bxc5 11. Nxe6 fxe6 12. Bg4 Qd6 13. Bh3 Rae8
14. Qd2 Bb4 15. Bxf6 Rxf6 16. Rad1 Qc5 17. Qe2 Bxc3 18. bxc3 Qxc3 19. Rxd5
Nd4 20. Qh5 Ref8 21. Re5 Rh6 22. Qg5 Rxh3 23. Rc5 Qg3 0-1`;

const GAME_OF_THE_CENTURY_PGN = `[Event "Third Rosenwald Trophy"]
[Site "New York, NY USA"]
[Date "1956.10.17"]
[Round "8"]
[White "Donald Byrne"]
[Black "Bobby Fischer"]
[Result "0-1"]
[ECO "D92"]
[Opening "Grunfeld Defense"]

1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6
8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4
14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 18. Bxb6 Bxc4+ 19. Kg1
Ne2+ 20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4
25. Qxb6 Nxd1 26. h3 Rxa2 27. Kh2 Nxf2 28. Re1 Rxe1 29. Qd8+ Bf8 30. Nxe1
Bd5 31. Nf3 Ne4 32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36. Kf1 Ng3+
37. Ke1 Bb4+ 38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2# 0-1`;

const KASPAROV_IMMORTAL_PGN = `[Event "Hoogovens Group A"]
[Site "Wijk aan Zee, Netherlands"]
[Date "1999.01.20"]
[Round "4"]
[White "Garry Kasparov"]
[Black "Veselin Topalov"]
[Result "1-0"]
[ECO "B07"]
[Opening "Pirc Defense"]

1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7
8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O
14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5
20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+
Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4
31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1
36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+
Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0`;

const DEEP_BLUE_GAME_6_PGN = `[Event "IBM Man-Machine Rematch"]
[Site "New York, NY USA"]
[Date "1997.05.11"]
[Round "6"]
[White "Deep Blue"]
[Black "Garry Kasparov"]
[Result "1-0"]
[ECO "B17"]
[Opening "Caro-Kann Defense: Steinitz Variation"]

1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nd7 5. Ng5 Ngf6 6. Bd3 e6 7. N1f3 h6
8. Nxe6 Qe7 9. O-O fxe6 10. Bg6+ Kd8 11. Bf4 b5 12. a4 Bb7 13. Re1 Nd5
14. Bg3 Kc8 15. axb5 cxb5 16. Qd3 Bc6 17. Bf5 exf5 18. Rxe7 Bxe7 19. c4 1-0`;

export const DEMO_GAME_META = Object.freeze({
  title: 'The Opera Game (Paris, 1858)',
  white: 'Paul Morphy',
  black: 'Duke Karl & Count Isouard',
  opening: 'Philidor Defense',
  result: '1-0',
  eco: 'C41',
  featuredSide: 'white'
});

export const DEMO_GAME_PGN = OPERA_GAME_PGN;

// The five-game demo lineup for 1-Click Demo Profile onboarding and the
// Dashboard "Try Demo Games" action. Side values are 'white' or 'black'.
const DEMO_LINEUP = Object.freeze([
  { pgn: OPERA_GAME_PGN, featuredSide: 'white' },
  { pgn: GOLD_COINS_PGN, featuredSide: 'white' },
  { pgn: GAME_OF_THE_CENTURY_PGN, featuredSide: 'black' },
  { pgn: KASPAROV_IMMORTAL_PGN, featuredSide: 'white' },
  { pgn: DEEP_BLUE_GAME_6_PGN, featuredSide: 'black' }
]);

export const DEMO_GAME_FEATURED_SIDES = Object.freeze(DEMO_LINEUP.map((game) => game.featuredSide));

export const ONBOARDING_DEMO_PGNS = Object.freeze(DEMO_LINEUP.map((game) => game.pgn));

export function createDemoGameEntry() {
  const { games } = parsePgnText(DEMO_GAME_PGN, {
    provider: 'demo',
    featuredSide: DEMO_GAME_META.featuredSide
  });
  const first = games[0];
  if (!first) return null;
  return {
    ...first,
    provider: 'demo',
    providerName: 'Demo game',
    accountLabel: 'Demo'
  };
}

export function createOnboardingDemoGames() {
  return ONBOARDING_DEMO_PGNS.flatMap((pgn, idx) => {
    const featuredSide = DEMO_GAME_FEATURED_SIDES[idx] || 'white';
    const { games } = parsePgnText(pgn, {
      provider: 'demo',
      featuredSide
    });
    const entry = games[0];
    if (!entry) return [];
    return [{
      ...entry,
      id: `demo-onboarding-${idx + 1}`,
      provider: 'demo',
      providerName: 'Demo game',
      accountLabel: 'Demo'
    }];
  });
}
