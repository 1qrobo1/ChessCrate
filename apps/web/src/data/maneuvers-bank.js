// Multi-move manoeuvre sequences. Every playerUci / replyUci is validated
// against chess.js by the unit tests and apps/web/test/chess-truth.test.mjs.
// Comments state only what happens on the board (no unverified evaluations).

export const MANEUVERS_FLOW_BANK = Object.freeze([
  {
    id: 'mf-1-ruy-knight',
    title: 'Classic Ruy Lopez Knight Tour (Nb1-d2-f1-g3)',
    gm: 'Anatoly Karpov',
    piece: 'Knight',
    startFen: 'r1bq1rk1/2p1bppp/p1np1n2/1p2p3/4P3/1B1P1N1P/PPP2PP1/RNBQR1K1 w - - 0 10',
    steps: [
      { playerUci: 'b1d2', playerSan: 'Nbd2', replyUci: 'c6a5', replySan: 'Na5', comment: 'Nbd2 moves the b1 knight to d2; Black replies Na5.' },
      { playerUci: 'd2f1', playerSan: 'Nf1', replyUci: 'a5b3', replySan: 'Nxb3', comment: 'Nf1 moves the knight to f1; Black captures on b3, so prepare to recapture.' },
      { playerUci: 'a2b3', playerSan: 'axb3', replyUci: 'c8b7', replySan: 'Bb7', comment: 'axb3 recaptures on b3 with the a-pawn; Black replies Bb7.' },
      { playerUci: 'f1g3', playerSan: 'Ng3', replyUci: null, replySan: null, comment: 'Ng3 moves the knight from f1 to g3, completing the tour.' }
    ]
  },
  {
    id: 'mf-2-karpov-bishop-redeploy',
    title: 'Bishop Redeployment (Bd2-Rc1-Bd3)',
    gm: 'Magnus Carlsen',
    piece: 'Bishop',
    startFen: 'r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2N1PN2/PP2BPPP/R1BQ1RK1 w - - 0 10',
    steps: [
      { playerUci: 'c1d2', playerSan: 'Bd2', replyUci: 'a7a6', replySan: 'a6', comment: 'Bd2 moves the c1 bishop to d2; Black plays a6.' },
      { playerUci: 'a1c1', playerSan: 'Rc1', replyUci: 'b7b5', replySan: 'b5', comment: 'Rc1 moves the a1 rook to the c-file; Black plays b5.' },
      { playerUci: 'e2d3', playerSan: 'Bd3', replyUci: null, replySan: null, comment: 'Bd3 moves the e2 bishop to d3.' }
    ]
  },
  {
    id: 'mf-3-knight-outpost-d5',
    title: 'Sicilian Knight Reroute to d5',
    gm: 'Garry Kasparov',
    piece: 'Knight',
    startFen: 'r1bq1rk1/pp2bppp/2np1n2/4p3/4P3/2N2N2/PPP2PPP/R1BQ1RK1 w - - 0 10',
    steps: [
      { playerUci: 'c1g5', playerSan: 'Bg5', replyUci: 'c8e6', replySan: 'Be6', comment: 'Bg5 moves the c1 bishop to g5; Black replies Be6.' },
      { playerUci: 'g5f6', playerSan: 'Bxf6', replyUci: 'e7f6', replySan: 'Bxf6', comment: 'Bxf6 captures the knight on f6; Black recaptures with the bishop (Bxf6).' },
      { playerUci: 'c3d5', playerSan: 'Nd5', replyUci: null, replySan: null, comment: 'Nd5 moves the c3 knight to d5.' }
    ]
  },
  {
    id: 'mf-4-rook-lift-third-rank',
    title: 'Third-Rank Rook Lift (Re3-Rg3)',
    gm: 'Mikhail Tal',
    piece: 'Rook',
    startFen: 'r1bq1rk1/ppp2ppp/2np1n2/4p3/4P3/2NP3P/PPPN1PP1/R1BQR1K1 w - - 0 10',
    steps: [
      { playerUci: 'e1e3', playerSan: 'Re3', replyUci: 'h7h6', replySan: 'h6', comment: 'Re3 lifts the e1 rook to e3; Black plays h6.' },
      { playerUci: 'e3g3', playerSan: 'Rg3', replyUci: null, replySan: null, comment: 'Rg3 moves the rook from e3 to g3.' }
    ]
  },
  {
    id: 'mf-5-king-march-endgame',
    title: 'King Outflanking in a Pawn Endgame',
    gm: 'Akiba Rubinstein',
    piece: 'King',
    startFen: '4k3/8/8/4P3/4K3/8/8/8 w - - 0 1',
    steps: [
      { playerUci: 'e4d5', playerSan: 'Kd5', replyUci: 'e8d7', replySan: 'Kd7', comment: 'Kd5 moves the king to d5; Black replies Kd7.' },
      { playerUci: 'e5e6', playerSan: 'e6+', replyUci: 'd7e7', replySan: 'Ke7', comment: 'e6 advances the pawn with check; Black replies Ke7.' },
      { playerUci: 'd5e5', playerSan: 'Ke5', replyUci: null, replySan: null, comment: 'Ke5 moves the king back to e5.' }
    ]
  }
]);
