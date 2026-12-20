// Bundled zero-network demo game for instant one-click Game Review & promo demos.
// 32 moves (64 plies): Italian Game featuring an early tactical skirmish, a
// decisive middlegame blunder, a sharp counter-tactic, and a queen+rook endgame.

import { parsePgnText } from '../state/game-library.js';

export const DEMO_GAME_META = Object.freeze({
  title: 'Italian Tactical Battle (Demo)',
  white: 'ClubPlayer',
  black: 'TacticalRival',
  whiteElo: '1540',
  blackElo: '1565',
  opening: 'Italian Game: Giuoco Piano',
  result: '0-1',
  timeControl: '600+0'
});

export const DEMO_GAME_PGN = `[Event "ChessCrate Demo Game"]
[Site "ChessCrate"]
[Date "2026.04.18"]
[Round "-"]
[White "ClubPlayer"]
[Black "TacticalRival"]
[Result "0-1"]
[WhiteElo "1540"]
[BlackElo "1565"]
[ECO "C50"]
[Opening "Italian Game: Giuoco Piano"]
[TimeControl "600+0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O a6 7. Bb3 Ba7
8. Nbd2 O-O 9. h3 h6 10. Re1 Re8 11. Nf1 Be6 12. Ng3 Qd7 13. Nh4 d5
14. exd5 Nxd5 15. Qf3 Rad8 16. Nhf5 Nf4 17. Qg4 Bxf5 18. Nxf5 g6
19. Bxf4 Qxf5 20. Qxf5 gxf5 21. Bxh6 Rxd3 22. Bc2 Rd6 23. Be3 Bxe3
24. Rxe3 f4 25. Re2 Kg7 26. Rae1 Red8 27. Be4 Rd2 28. Bxc6 bxc6
29. Rxe5 Rxb2 30. R5e2 Rdd2 31. Rxd2 Rxd2 32. Re4 Rxa2 0-1`;

// Compact bundled 5-game demo batch for 1-Click Demo Profile onboarding.
// Game 1 is a crisp 14-ply tactical trap so a real player blunder streams
// within seconds of starting onboarding.
export const ONBOARDING_DEMO_PGNS = Object.freeze([
  `[Event "ChessCrate Demo — Italian Trap"]
[Site "ChessCrate"]
[Date "2026.04.19"]
[White "ClubPlayer"]
[Black "TrapMaster"]
[Result "0-1"]
[WhiteElo "1540"]
[BlackElo "1550"]
[ECO "C50"]
[Opening "Italian Game: Blackburne Shilling"]
[TimeControl "600+0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3# 0-1`,
  DEMO_GAME_PGN,
  `[Event "ChessCrate Demo — Sicilian Tactics"]
[Site "ChessCrate"]
[Date "2026.04.17"]
[White "ClubPlayer"]
[Black "SicilianAttack"]
[Result "1-0"]
[WhiteElo "1545"]
[BlackElo "1520"]
[ECO "B90"]
[Opening "Sicilian Defense: Najdorf"]
[TimeControl "300+3"]

1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Bc4 e6 7. Bb3 b5
8. O-O Be7 9. Qf3 Qc7 10. Qg3 O-O 11. Bh6 Nh5 12. Qg4 g6 13. Bxf8 Bxf8
14. Rad1 e5 15. Nf5 Bxf5 16. exf5 Nd7 17. fxg6 Ndf6 18. gxf7+ Kh8 19. Qg8+ Nxg8
20. fxg8=Q# 1-0`,
  `[Event "ChessCrate Demo — Queen's Gambit"]
[Site "ChessCrate"]
[Date "2026.04.16"]
[White "PositionalAce"]
[Black "ClubPlayer"]
[Result "0-1"]
[WhiteElo "1580"]
[BlackElo "1535"]
[ECO "D37"]
[Opening "Queen's Gambit Declined"]
[TimeControl "600+5"]

1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 Nbd7 7. Rc1 c6
8. Bd3 dxc4 9. Bxc4 Nd5 10. Bxe7 Qxe7 11. O-O Nxc3 12. Rxc3 e5 13. dxe5 Nxe5
14. Nxe5 Qxe5 15. f4 Qe4 16. Bd3 Qe7 17. Qh5 g6 18. Qh6 Qxe3+ 19. Kh1 Qd4
20. f5 Qg7 21. Qh4 Bd7 22. f6 Qh8 23. Bxg6 hxg6 24. Qxh8+ Kxh8 25. Rf4 Rfe8
26. Rh4+ Kg8 27. Rg3 Re1# 0-1`,
  `[Event "ChessCrate Demo — French Exchange"]
[Site "ChessCrate"]
[Date "2026.04.15"]
[White "ClubPlayer"]
[Black "FrenchDefender"]
[Result "0-1"]
[WhiteElo "1530"]
[BlackElo "1560"]
[ECO "C01"]
[Opening "French Defense: Exchange Variation"]
[TimeControl "600+0"]

1. e4 e6 2. d4 d5 3. exd5 exd5 4. Nf3 Nf6 5. Bd3 Bd6 6. O-O O-O 7. Re1 Bg4
8. h3 Bh5 9. Nc3 c6 10. Bg5 Nbd7 11. Qd2 Qc7 12. Nh4 Rfe8 13. Nf5 Bf8
14. Rxe8 Rxe8 15. Re1 Rxe1+ 16. Qxe1 Bg6 17. Ne7+ Bxe7 18. Qxe7 Bxd3
19. cxd3 Qb6 20. Qa3 Qxd4 21. Be3 Qxd3 22. Qxa7 Qa6 23. Qd4 c5 24. Qf4 d4 0-1`
]);

export function createDemoGameEntry() {
  const { games } = parsePgnText(DEMO_GAME_PGN, {
    provider: 'demo',
    username: DEMO_GAME_META.white
  });
  const first = games[0];
  if (!first) return null;
  return {
    ...first,
    provider: 'demo',
    providerName: 'Demo game',
    accountLabel: 'Demo',
    username: DEMO_GAME_META.white
  };
}

export function createOnboardingDemoGames() {
  return ONBOARDING_DEMO_PGNS.flatMap((pgn, idx) => {
    const { games } = parsePgnText(pgn, {
      provider: 'demo',
      username: 'ClubPlayer'
    });
    const entry = games[0];
    if (!entry) return [];
    return [{
      ...entry,
      id: `demo-onboarding-${idx + 1}`,
      provider: 'demo',
      providerName: 'Demo game',
      accountLabel: 'Demo',
      username: 'ClubPlayer'
    }];
  });
}
