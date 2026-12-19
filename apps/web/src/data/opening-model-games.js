// Historical master game PGNs for the featured Opening Dossier notices.
// Scores were extracted from public PGN Mentor opening archives and verified
// move-by-move with chess.js. No generated or synthetic games are included.

export const OPENING_MODEL_GAMES = Object.freeze({
  "sicilian": Object.freeze([
    {
      id: "bronstein-najdorf-1954",
      white: "Bronstein, David I",
      black: "Najdorf, Miguel",
      event: "ARG-URS",
      site: "Buenos Aires",
      year: 1954,
      date: "1954.??.??",
      result: "1-0",
      eco: "B95",
      pgn: "[Event \"ARG-URS\"]\n[Site \"Buenos Aires\"]\n[Date \"1954.??.??\"]\n[Round \"1\"]\n[White \"Bronstein, David I\"]\n[Black \"Najdorf, Miguel\"]\n[Result \"1-0\"]\n[ECO \"B95\"]\n\n1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6 6.Bg5 e6 7.Qf3 Nbd7 8.O-O-O Qc7 9.Qg3 b5 10.Bxb5 axb5 11.Ndxb5 Qb8 12.Nxd6+ Bxd6 13.Qxd6 Qxd6 14.Rxd6 h6 15.Bd2 Bb7 16.f3 O-O 17.b3 Rfc8 18.Kb2 Nc5 19.Be3 e5 20.Rhd1 Ne6 21.Rb6 Bc6 22.Nd5 Bxd5 23.exd5 Nc5 24.Rb5 Nfd7 25.c4 e4 26.Bxc5 Nxc5 27.fxe4 Nxe4 28.d6 Rxa2+ 29.Kxa2 Nc3+ 30.Ka3 Nxd1 31.c5 Nc3 32.Ra5 Nd5 33.c6 Nf6 34.Ra6 Kf8 35.b4 Ke8 36.b5 Nd7 37.Ra7 Rb8 38.Rxd7 Rxb5 39.Ra7 Rb8 40.d7+ Ke7 41.d8=Q+ Kxd8 42.c7+ 1-0"
    },
    {
      id: "rauzer-chekhover-1936",
      white: "Rauzer, Vsevolod",
      black: "Chekhover, Vitaly",
      event: "Leningrad",
      site: "Leningrad",
      year: 1936,
      date: "1936.??.??",
      result: "1/2-1/2",
      eco: "B76",
      pgn: "[Event \"Leningrad\"]\n[Site \"Leningrad\"]\n[Date \"1936.??.??\"]\n[Round \"8\"]\n[White \"Rauzer, Vsevolod\"]\n[Black \"Chekhover, Vitaly\"]\n[Result \"1/2-1/2\"]\n[ECO \"B76\"]\n\n1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 g6 6.f3 Bg7 7.Be3 O-O 8.Qd2 Nc6 9.O-O-O Nxd4 10.Bxd4 Be6 11.Kb1 Rc8 12.h4 Nh5 13.Bxg7 Kxg7 14.Nd5 Bxd5 15.exd5 Ng3 16.Rh2 e5 17.dxe6 fxe6 18.h5 Nxh5 19.Qxd6 Qxd6 20.Rxd6 Rfd8 21.Rxd8 Rxd8 22.Kc1 Ng3 23.Bd3 Rd4 24.Rh3 Nh5 25.g3 b6 26.Kd2 Rd5 27.Ke3 Rg5 28.Kf2 Ra5 29.a3 Nf6 30.Rh4 Rc5 31.Rd4 Rd5 32.Rc4 Rc5 33.Rxc5 bxc5 34.b4 cxb4 35.axb4 Nd5 36.b5 Nc3 37.Ke3 e5 38.Bc4 h5 39.Kd3 Na4 40.Bd5 g5 41.Bc6 h4 42.gxh4 gxh4 43.f4 1/2-1/2"
    },
    {
      id: "bogoljubow-fahrni-1916",
      white: "Bogoljubow, Efim",
      black: "Fahrni, Hans",
      event: "Triberg",
      site: "Triberg",
      year: 1916,
      date: "1916.??.??",
      result: "1-0",
      eco: "B33",
      pgn: "[Event \"Triberg\"]\n[Site \"Triberg\"]\n[Date \"1916.??.??\"]\n[Round \"?\"]\n[White \"Bogoljubow, Efim\"]\n[Black \"Fahrni, Hans\"]\n[Result \"1-0\"]\n[ECO \"B33\"]\n\n1.e4 c5 2.Nf3 Nc6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 e5 6.Ndb5 d6 7.Bg5 a6 8.Bxf6 gxf6 9.Na3 b5 10.Nab1 Be6 11.a4 b4 12.Nd5 Bxd5 13.Qxd5 Ne7 14.Qb3 Bh6 15.Bc4 O-O 16.O-O a5 17.Qh3 Bg5 18.Qh5 Ng6 19.g3 Qb6 20.h4 Rac8 21.hxg5 Rxc4 22.Nd2 Rxc2 23.Rad1 fxg5 24.b3 Qc6 25.Qxg5 d5 26.exd5 Qxd5 27.Nc4 Qf3 28.Nxe5 Qxb3 29.Nd7 Rfc8 30.Nf6+ Kh8 31.Qh6 Nf8 32.Rd4 R2c4 33.Rd5 Qc2 34.Rg5 Ne6 35.Rh5 Nf8 36.Kg2 Qg6 37.Rg5 b3 38.Rxg6 fxg6 39.Re1 R4c7 40.Ne8 1-0"
    },
    {
      id: "nimzowitsch-chajes-1911",
      white: "Nimzowitsch, Aaron ",
      black: "Chajes, Oscar",
      event: "Karlsbad",
      site: "Karlsbad",
      year: 1911,
      date: "1911.??.??",
      result: "1-0",
      eco: "B22",
      pgn: "[Event \"Karlsbad\"]\n[Site \"Karlsbad\"]\n[Date \"1911.??.??\"]\n[Round \"?\"]\n[White \"Nimzowitsch, Aaron \"]\n[Black \"Chajes, Oscar\"]\n[Result \"1-0\"]\n[ECO \"B22\"]\n\n1.e4 c5 2.c3 Nc6 3.d4 cxd4 4.cxd4 d5 5.exd5 Qxd5 6.Nf3 e5 7.Nc3 Bb4 8.Bd2 Bxc3 9.Bxc3 e4 10.Ne5 Nxe5 11.dxe5 Ne7 12.Qa4+ Bd7 13.Qa3 e3 14.f3 Qe6 15.Rd1 Nf5 16.Bd3 Qg6 17.O-O e2 18.Bxe2 Ne3 19.Kf2 Nxd1+ 20.Rxd1 Qb6+ 21.Bd4 Qe6 22.b3 Bc6 23.Bc5 Qf5 24.Qc1 Rd8 25.Bd6 h5 26.Bd3 Qe6 27.Qg5 Rd7 28.Bf5 Rxd6 29.exd6 f6 30.Qg6+ Qf7 31.d7+ Bxd7 32.Qxf7+ 1-0"
    }
  ]),
  "french": Object.freeze([
    {
      id: "steinitz-bird-1866",
      white: "Steinitz, William",
      black: "Bird, Henry Edward",
      event: "London m2",
      site: "London",
      year: 1866,
      date: "1866.??.??",
      result: "0-1",
      eco: "C14",
      pgn: "[Event \"London m2\"]\n[Site \"London\"]\n[Date \"1866.??.??\"]\n[Round \"11\"]\n[White \"Steinitz, William\"]\n[Black \"Bird, Henry Edward\"]\n[Result \"0-1\"]\n[ECO \"C14\"]\n\n1.e4 e6 2.d4 d5 3.Nc3 Nf6 4.Bg5 Be7 5.e5 Nfd7 6.Bxe7 Qxe7 7.f4 a6 8.Nf3 c5 9.dxc5 Nxc5 10.Qd2 b5 11.a3 Bb7 12.Nd4 Nc6 13.Be2 Qh4+ 14.g3 Qe7 15.Bf3 Rc8 16.O-O O-O 17.Rae1 Rfd8 18.f5 Nxd4 19.Qxd4 exf5 20.Qb4 g6 21.Re2 d4 22.Nd1 Bxf3 23.Rxf3 Qb7 24.Rf1 Ne4 25.Qb3 Re8 26.Qf3 Rxe5 27.Nf2 Rce8 28.Rfe1 Qe7 29.Qg2 Re6 30.Nd3 Qb7 31.Nf4 R6e7 32.Nd3 h5 33.Rd1 Qb6 34.Rde1 Kg7 35.h3 Qd6 36.g4 Kh7 37.b4 h4 38.Nc1 Ng3 39.Rxe7 Rxe7 40.Qf2 Rxe1+ 41.Qxe1 Qc6 42.gxf5 gxf5 43.Nb3 Qd5 44.Nc5 Qh1+ 45.Kf2 Ne4+ 46.Ke2 Qg2+ 47.Kd1 Qf3+ 48.Kc1 Qxa3+ 49.Kd1 Qxh3 50.Nxe4 Qg4+ 51.Kc1 fxe4 52.Qf2 Qg5+ 53.Kb1 h3 54.Qxd4 f5 55.Qa7+ Kh6 56.Qxa6+ Qg6 57.Qc8 Kh5 58.Qc3 Qg1+ 59.Kb2 h2 60.Qh8+ Kg4 61.Qg7+ Kf3 62.Qc3+ Qe3 63.Qh8 Kg2 0-1"
    },
    {
      id: "staunton-popert-1840",
      white: "Staunton, Howard",
      black: "Popert, HW.",
      event: "London m",
      site: "London",
      year: 1840,
      date: "1840.??.??",
      result: "0-1",
      eco: "C02",
      pgn: "[Event \"London m\"]\n[Site \"London\"]\n[Date \"1840.??.??\"]\n[Round \"?\"]\n[White \"Staunton, Howard\"]\n[Black \"Popert, HW.\"]\n[Result \"0-1\"]\n[ECO \"C02\"]\n\n1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 Bd7 6.a3 Rc8 7.b4 cxd4 8.cxd4 Be7 9.Bd3 f6 10.Bd2 f5 11.Qe2 Rc7 12.O-O g5 13.b5 Nb8 14.Nxg5 h5 15.Nh3 h4 16.Nc3 Nh6 17.a4 Kf7 18.Rac1 Qg8 19.f3 Ke8 20.Rfe1 Rc8 21.Bf4 Bd8 22.Nxd5 Rxc1 23.Rxc1 exd5 24.e6 Qxe6 25.Qxe6+ Bxe6 26.Bxb8 Bb6 27.Be5 Rg8 28.Nf4 Nf7 29.Nxe6 Nxe5 30.Bxf5 Nxf3+ 31.Kf2 Nxd4 32.Nxd4 Bxd4+ 33.Kf3 Kf7 34.Rd1 Be5 35.Rxd5 Bxh2 36.Rd7+ Kf6 37.Bg4 Rg7 38.Rd6+ Bxd6 0-1"
    },
    {
      id: "tarrasch-von-gottschall-1892",
      white: "Tarrasch, Siegbert",
      black: "Von Gottschall, Hermann",
      event: "DSB-07.Kongress",
      site: "Dresden",
      year: 1892,
      date: "1892.??.??",
      result: "1-0",
      eco: "C05",
      pgn: "[Event \"DSB-07.Kongress\"]\n[Site \"Dresden\"]\n[Date \"1892.??.??\"]\n[Round \"?\"]\n[White \"Tarrasch, Siegbert\"]\n[Black \"Von Gottschall, Hermann\"]\n[Result \"1-0\"]\n[ECO \"C05\"]\n\n1.e4 e6 2.d4 d5 3.Nd2 Nf6 4.e5 Nfd7 5.Bd3 c5 6.c3 Nc6 7.Ne2 Qb6 8.Nf3 Be7 9.O-O O-O 10.Nf4 Kh8 11.Bc2 Rg8 12.Qd3 g6 13.a3 Qc7 14.b4 b6 15.Nh3 a5 16.b5 Nd8 17.a4 Bb7 18.Bd2 Rc8 19.Rfc1 Kg7 20.Qe3 Kh8 21.Bd3 c4 22.Bc2 Nf8 23.Qe2 Kg7 24.Qe3 Kh8 25.Re1 Qd7 26.Kh1 Rc7 27.Qh6 Qe8 28.Nfg5 Rg7 29.f3 Bc8 30.Nf2 Nd7 31.Ng4 Qg8 32.Bc1 Qf8 33.f4 Kg8 34.Re3 f5 35.exf6 Nxf6 36.Ne5 Bd6 37.Rf3 Qe8 38.Bd2 Bxe5 39.fxe5 Ng4 40.Qh4 h5 41.h3 Nh6 42.g4 hxg4 43.hxg4 Ndf7 44.Kg2 Nf5 45.gxf5 gxf5 46.Rg3 Nxg5 47.Bxg5 Qf7 48.Rh1 1-0"
    },
    {
      id: "lasker-maroczy-1924",
      white: "Lasker, Emanuel",
      black: "Maroczy, Geza",
      event: "New York",
      site: "New York",
      year: 1924,
      date: "1924.??.??",
      result: "1-0",
      eco: "C17",
      pgn: "[Event \"New York\"]\n[Site \"New York\"]\n[Date \"1924.??.??\"]\n[Round \"?\"]\n[White \"Lasker, Emanuel\"]\n[Black \"Maroczy, Geza\"]\n[Result \"1-0\"]\n[ECO \"C17\"]\n\n1.e4 e6 2.d4 d5 3.Nc3 Bb4 4.e5 c5 5.a3 cxd4 6.axb4 dxc3 7.bxc3 Qc7 8.Nf3 Ne7 9.Bd3 Ng6 10.O-O Nd7 11.Re1 Qxc3 12.Bd2 Qc7 13.Qe2 O-O 14.Qe3 Nb6 15.Qg5 Nc4 16.Bc3 h6 17.Qg4 Ne7 18.Qh5 Bd7 19.g4 Bb5 20.g5 g6 21.Qxh6 Nb6 22.Ra3 Bxd3 23.cxd3 Nf5 24.Qh3 Qe7 25.Qg4 Kg7 26.Rea1 Rfc8 27.h4 Na4 28.Bd2 b5 29.R3a2 Rh8 30.Kg2 Rac8 31.Rh1 Qc7 32.Nd4 Qd7 33.Nxf5+ exf5 34.Qd4 Qe6 35.Qxa7 d4 36.Raa1 Qxe5 37.Rae1 Qd5+ 38.Kg3 Rhe8 39.h5 gxh5 40.Rxe8 Rxe8 41.Rxh5 Nc3 42.Qb6 Ne2+ 43.Kh2 Qe6 44.Qxb5 Qd6+ 45.Kg2 Nf4+ 46.Bxf4 Qxf4 47.Qxe8 Qg4+ 48.Kf1 Qxh5 49.Qe5+ Kg8 50.Qxf5 1-0"
    }
  ]),
  "caro-kann": Object.freeze([
    {
      id: "pillsbury-von-popiel-1900",
      white: "Pillsbury, Harry Nelson",
      black: "Von Popiel, Ignatz",
      event: "DSB-12.Kongress",
      site: "Munich",
      year: 1900,
      date: "1900.??.??",
      result: "1-0",
      eco: "B18",
      pgn: "[Event \"DSB-12.Kongress\"]\n[Site \"Munich\"]\n[Date \"1900.??.??\"]\n[Round \"6\"]\n[White \"Pillsbury, Harry Nelson\"]\n[Black \"Von Popiel, Ignatz\"]\n[Result \"1-0\"]\n[ECO \"B18\"]\n\n1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 5.Ng3 Bg6 6.Nf3 e6 7.Ne5 Bd6 8.Nxg6 hxg6 9.Ne4 Nf6 10.Bd3 Nxe4 11.Bxe4 Nd7 12.g3 Qe7 13.Qe2 Nf6 14.Bg5 Qc7 15.Bg2 O-O-O 16.a3 e5 17.O-O-O exd4 18.Rxd4 Rhe8 19.Qc4 Be5 20.Rxd8+ Rxd8 21.Re1 Qa5 22.Bh3+ Nd7 23.c3 f6 24.Be3 f5 25.Bg2 Bf6 26.Rd1 g5 27.f4 gxf4 28.Bxf4 Nc5 29.Rxd8+ Kxd8 30.Bd6 Na4 31.Bh3 Kd7 32.Bf4 Ke7 33.Qd3 g5 34.Qe3+ Kf7 35.Bxg5 Qb5 36.Bxf6 Qxb2+ 37.Kd1 Qb3+ 38.Ke1 Kxf6 39.Qh6+ Ke7 40.Qg7+ Qf7 41.Qd4 Qe6+ 42.Kf1 Qe4 43.Qg7+ Kd6 44.Qf6+ Kc7 45.Qxf5 Qxf5+ 46.Bxf5 Nxc3 47.h4 Kd6 48.h5 Ke5 49.h6 Kf6 50.g4 Nd5 51.g5+ Kf7 52.g6+ Kf6 53.g7 Ne7 54.g8=Q Nxg8 55.h7 Kg7 56.hxg8=Q+ Kxg8 57.Bc8 b6 58.Bb7 Kf7 59.Bxc6 Ke6 60.Ke2 Kd6 61.Be8 Kc5 62.Kd3 b5 63.Bd7 a5 64.Be6 Kd6 65.Bg8 Kc5 66.Bf7 b4 67.a4 Kd6 68.Kc4 Kc6 69.Bh5 Kb6 70.Bd1 Kc6 71.Bb3 Kb6 72.Kd5 Kb7 73.Kc5 Ka6 74.Bd5 1-0"
    },
    {
      id: "atkins-capablanca-1922",
      white: "Atkins, Henry Ernst",
      black: "Capablanca, Jose Raul",
      event: "London",
      site: "London",
      year: 1922,
      date: "1922.??.??",
      result: "0-1",
      eco: "B12",
      pgn: "[Event \"London\"]\n[Site \"London\"]\n[Date \"1922.??.??\"]\n[Round \"11\"]\n[White \"Atkins, Henry Ernst\"]\n[Black \"Capablanca, Jose Raul\"]\n[Result \"0-1\"]\n[ECO \"B12\"]\n\n1.e4 c6 2.d4 d5 3.e5 Bf5 4.Bd3 Bxd3 5.Qxd3 e6 6.Ne2 Qb6 7.O-O Qa6 8.Qd1 c5 9.c3 Nc6 10.Nd2 cxd4 11.cxd4 Qd3 12.Nb3 Qxd1 13.Rxd1 Nge7 14.Bd2 a5 15.Rac1 b6 16.a4 Kd7 17.Nc3 Na7 18.Kf1 Nec6 19.Ke2 Rc8 20.Be1 Be7 21.Nb1 f5 22.exf6 Bxf6 23.Bc3 Nb4 24.Bd2 Nac6 25.Be3 Na2 26.Rc2 Rc7 27.Na3 Rhc8 28.Rcd2 Na7 29.Rd3 Nb4 30.R3d2 Rc6 31.Rb1 Be7 32.Ra1 Bd6 33.h3 R6c7 34.Rad1 Na2 35.Ra1 Bxa3 36.Rxa2 Bb4 37.Rd1 Rc4 38.Rc1 Nc6 39.Rxc4 dxc4 40.Nd2 Bxd2 41.Kxd2 Kd6 42.Kc3 Kd5 43.Ra1 g6 44.f3 Rb8 45.Ra3 b5 46.axb5 Rxb5 47.Bf2 Nb4 48.b3 cxb3 49.Kxb3 Nc6+ 50.Kc3 Rb1 51.Ra4 Rc1+ 52.Kd2 Rc4 53.Ra1 a4 54.Ra3 Na7 55.Ra1 Nb5 56.Rb1 Kc6 57.Kd3 Rc3+ 58.Kd2 Rb3 59.Rc1+ Kb7 60.Rc2 a3 61.Bg3 Nxd4 62.Rc7+ Kb6 63.Rc4 Kb5 64.Rc8 Nc6 65.Ra8 Rb2+ 66.Ke3 Rxg2 67.Bf2 Nb4 0-1"
    },
    {
      id: "schottlaender-weiss-1883",
      white: "Schottlaender, Adolf",
      black: "Weiss, Miksa",
      event: "DSB-03.Kongress",
      site: "Nuremberg",
      year: 1883,
      date: "1883.??.??",
      result: "0-1",
      eco: "B13",
      pgn: "[Event \"DSB-03.Kongress\"]\n[Site \"Nuremberg\"]\n[Date \"1883.??.??\"]\n[Round \"6\"]\n[White \"Schottlaender, Adolf\"]\n[Black \"Weiss, Miksa\"]\n[Result \"0-1\"]\n[ECO \"B13\"]\n\n1.e4 c6 2.d4 d5 3.exd5 cxd5 4.Bd3 Nf6 5.Nf3 Bg4 6.c3 Qb6 7.Nbd2 Nc6 8.h3 Bh5 9.Nf1 e6 10.Ng3 Bg6 11.O-O Bd6 12.Qe1 Bxd3 13.Ne2 Qa6 0-1"
    },
    {
      id: "tarrasch-reti-1922",
      white: "Tarrasch, Siegbert",
      black: "Reti, Richard",
      event: "Vienna",
      site: "Vienna",
      year: 1922,
      date: "1922.??.??",
      result: "1-0",
      eco: "B13",
      pgn: "[Event \"Vienna\"]\n[Site \"Vienna\"]\n[Date \"1922.??.??\"]\n[Round \"?\"]\n[White \"Tarrasch, Siegbert\"]\n[Black \"Reti, Richard\"]\n[Result \"1-0\"]\n[ECO \"B13\"]\n\n1.e4 c6 2.Nc3 d5 3.Nf3 Nf6 4.exd5 cxd5 5.d4 Bg4 6.h3 Bxf3 7.Qxf3 e6 8.Bd3 Nc6 9.Be3 Be7 10.O-O O-O 11.a3 a6 12.Ne2 b5 13.Bf4 Qb6 14.c3 Na5 15.Rad1 Nc4 16.Bc1 Qc6 17.Ng3 a5 18.Rfe1 b4 19.axb4 axb4 20.Nf5 exf5 21.Rxe7 bxc3 22.bxc3 g6 23.Bh6 Nb2 24.Rb1 Nxd3 25.Qxd3 Rfb8 26.Rxb8+ Rxb8 27.Qg3 Rd8 28.Qe5 Ra8 29.Rc7 Qe6 30.Qxe6 fxe6 31.Rg7+ Kh8 32.Re7 Kg8 33.f3 Ne8 34.Kh2 Nd6 35.Rg7+ Kh8 36.Rd7 Nb5 37.Kg3 Nxc3 38.Kf4 Nb5 39.Ke5 Re8 40.Kf6 1-0"
    }
  ]),
  "italian": Object.freeze([
    {
      id: "anderssen-dufresne-1851",
      white: "Anderssen, Adolf",
      black: "Dufresne, Jean",
      event: "Berlin m2",
      site: "Berlin",
      year: 1851,
      date: "1851.??.??",
      result: "1-0",
      eco: "C52",
      pgn: "[Event \"Berlin m2\"]\n[Site \"Berlin\"]\n[Date \"1851.??.??\"]\n[Round \"?\"]\n[White \"Anderssen, Adolf\"]\n[Black \"Dufresne, Jean\"]\n[Result \"1-0\"]\n[ECO \"C52\"]\n\n1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4 Bxb4 5.c3 Ba5 6.d4 exd4 7.O-O d3 8.Ng5 Nh6 9.e5 Ne7 10.Qh5 Ng6 11.Ba3 d5 12.exd6 cxd6 13.Re1+ Kf8 14.Bxf7 Ne7 15.Qf3 Bf5 16.Ne6+ Bxe6 17.Bxe6+ Ke8 18.Qh5+ Kf8 19.Bc1 Neg8 20.Bg5 Qc7 21.Qf3+ Nf7 22.Nd2 h6 23.Bh4 g5 24.Bg3 Rh7 25.Nc4 Rd8 26.Qf5 Kg7 27.Nxa5 Kh8 28.Nc4 1-0"
    },
    {
      id: "delabourdonnais-mcdonnell-1834",
      white: "De Labourdonnais, Louis",
      black: "McDonnell, Alexander",
      event: "London m4",
      site: "London",
      year: 1834,
      date: "1834.??.??",
      result: "1/2-1/2",
      eco: "C51",
      pgn: "[Event \"London m4\"]\n[Site \"London\"]\n[Date \"1834.??.??\"]\n[Round \"52\"]\n[White \"De Labourdonnais, Louis\"]\n[Black \"McDonnell, Alexander\"]\n[Result \"1/2-1/2\"]\n[ECO \"C51\"]\n\n1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4 Bxb4 5.c3 Bd6 6.d4 h6 7.O-O g5 8.Nxe5 Bxe5 9.dxe5 Nxe5 10.Bb3 g4 11.Bf4 Ng6 12.Qxg4 d6 13.Qf3 Qf6 14.Bg3 Qxf3 15.gxf3 f5 16.f4 fxe4 17.Nd2 Nf6 18.Nxe4 Nxe4 19.Rfe1 Bg4 20.Rxe4+ Kd7 21.Rae1 Raf8 22.Rb4 b6 23.Ba4+ c6 24.f5 Bxf5 25.Rd4 Rf6 26.Red1 b5 27.Rxd6+ Rxd6 28.Rxd6+ Ke7 29.Bb3 Rc8 30.h4 Nxh4 31.Rxh6 Nf3+ 32.Kg2 Ne1+ 33.Kf1 Nd3 34.Bc2 c5 35.Rh5 Be4 36.f3 Rf8 37.Bxd3 Rxf3+ 38.Bf2 Bxd3+ 39.Kg2 Rf5 40.Bxc5+ Kf7 41.Rxf5+ Bxf5 1/2-1/2"
    },
    {
      id: "lewis-keen-1817",
      white: "Lewis, William",
      black: "Keen, Eric",
      event: "London",
      site: "London",
      year: 1817,
      date: "1817.??.??",
      result: "1-0",
      eco: "C55",
      pgn: "[Event \"London\"]\n[Site \"London\"]\n[Date \"1817.??.??\"]\n[Round \"?\"]\n[White \"Lewis, William\"]\n[Black \"Keen, Eric\"]\n[Result \"1-0\"]\n[ECO \"C55\"]\n\n1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 d6 5.O-O Nf6 6.d4 exd4 7.cxd4 Bb6 8.h3 Nxe4 9.Re1 d5 10.Bxd5 Qxd5 11.Nc3 Qd8 12.Rxe4+ Ne7 13.Qe2 Be6 14.Bg5 Qd6 15.Bxe7 Kxe7 16.d5 Rhd8 17.Ng5 c6 18.Nxe6 fxe6 19.Rxe6+ Qxe6 20.Qxe6+ Kf8 21.d6 Re8 22.Qf5+ Kg8 23.Ne4 Rf8 24.Qe6+ Kh8 25.Ng5 Bxf2+ 26.Kh2 Rae8 27.Nf7+ Kg8 28.Nh6+ Kh8 29.Qg8+ Rxg8 30.Nf7+ 1-0"
    }
  ]),
  "ruy-lopez": Object.freeze([
    {
      id: "capablanca-marshall-1918",
      white: "Capablanca, Jose Raul",
      black: "Marshall, Frank James",
      event: "New York",
      site: "New York",
      year: 1918,
      date: "1918.??.??",
      result: "1-0",
      eco: "C89",
      pgn: "[Event \"New York\"]\n[Site \"New York\"]\n[Date \"1918.??.??\"]\n[Round \"?\"]\n[White \"Capablanca, Jose Raul\"]\n[Black \"Marshall, Frank James\"]\n[Result \"1-0\"]\n[ECO \"C89\"]\n\n1.e4 e5 2.Nf3 Nc6 3.Bb5 a6 4.Ba4 Nf6 5.O-O Be7 6.Re1 b5 7.Bb3 O-O 8.c3 d5 9.exd5 Nxd5 10.Nxe5 Nxe5 11.Rxe5 Nf6 12.Re1 Bd6 13.h3 Ng4 14.Qf3 Qh4 15.d4 Nxf2 16.Re2 Bg4 17.hxg4 Bh2+ 18.Kf1 Bg3 19.Rxf2 Qh1+ 20.Ke2 Bxf2 21.Bd2 Bh4 22.Qh3 Rae8+ 23.Kd3 Qf1+ 24.Kc2 Bf2 25.Qf3 Qg1 26.Bd5 c5 27.dxc5 Bxc5 28.b4 Bd6 29.a4 a5 30.axb5 axb4 31.Ra6 bxc3 32.Nxc3 Bb4 33.b6 Bxc3 34.Bxc3 h6 35.b7 Re3 36.Bxf7+ 1-0"
    },
    {
      id: "lasker-pollock-1892",
      white: "Lasker, Emanuel",
      black: "Pollock, William Henry Kraus",
      event: "Baltimore sim",
      site: "Baltimore",
      year: 1892,
      date: "1892.??.??",
      result: "1-0",
      eco: "C68",
      pgn: "[Event \"Baltimore sim\"]\n[Site \"Baltimore\"]\n[Date \"1892.??.??\"]\n[Round \"?\"]\n[White \"Lasker, Emanuel\"]\n[Black \"Pollock, William Henry Kraus\"]\n[Result \"1-0\"]\n[ECO \"C68\"]\n\n1.e4 e5 2.Nf3 Nc6 3.Bb5 a6 4.Bxc6 dxc6 5.d4 Bg4 6.dxe5 Qxd1+ 7.Kxd1 Bc5 8.Ke2 O-O-O 9.Be3 Be7 10.h3 Bh5 11.Nd2 f6 12.Rhd1 fxe5 13.g4 Be8 14.Nxe5 Nf6 15.f3 h5 16.Nf1 hxg4 17.hxg4 Nd7 18.Nxd7 Bxd7 19.Kf2 Rdf8 20.Kg2 Bd6 21.Ng3 Rf7 22.Nf5 Bxf5 23.exf5 Rh2+ 24.Kg1 Rxc2 25.Rd2 Rxd2 26.Bxd2 Rd7 27.Bc3 Bc5+ 28.Kg2 Bd4 29.Bxd4 Rxd4 30.Rh1 b5 31.Rh7 c5 32.Rxg7 c4 33.Kg3 b4 34.f6 c3 35.bxc3 bxc3 36.f7 Rd8 37.Rg8 c2 38.Rxd8+ Kb7 39.f8=Q c1=Q 40.Qb4+ Kc6 41.Qd6+ Kb7 42.Qd5+ 1-0"
    },
    {
      id: "bird-anderssen-1851",
      white: "Bird, Henry Edward",
      black: "Anderssen, Adolf",
      event: "London2",
      site: "London",
      year: 1851,
      date: "1851.??.??",
      result: "1-0",
      eco: "C65",
      pgn: "[Event \"London2\"]\n[Site \"London\"]\n[Date \"1851.??.??\"]\n[Round \"?\"]\n[White \"Bird, Henry Edward\"]\n[Black \"Anderssen, Adolf\"]\n[Result \"1-0\"]\n[ECO \"C65\"]\n\n1.e4 e5 2.Nf3 Nc6 3.Bb5 Nf6 4.d4 Nxd4 5.Nxd4 exd4 6.e5 Ne4 7.O-O Qh4 8.g3 Qh3 9.Be2 d5 10.exd6 Bxd6 11.Qxd4 Bf5 12.Nc3 O-O-O 13.Qxa7 Nxc3 14.bxc3 c6 15.Be3 Be4 16.Qa8+ Kd7 17.Qxb7+ Ke8 18.f3 Bxg3 19.Rf2 Bxf2+ 20.Bxf2 Bd5 21.c4 Be6 22.Qxc6+ Ke7 23.Bc5+ Kf6 24.Qc7 Kg6 25.Kh1 h6 26.Rg1+ Kh7 27.Rg3 Qh5 28.Bd3+ Bf5 29.Qe5 g6 30.Qf6 Rhg8 31.Qxf7+ Rg7 32.Qf6 Rdd7 33.Bd4 Rde7 34.c5 Bxd3 35.cxd3 g5 36.c6 Re1+ 37.Bg1 Rf7 38.Qd8 Rxf3 39.c7 Rxg3 40.Qd7+ Kg6 41.Qd6+ Kf7 42.Qxg3 Re8 43.Qf2+ Kg8 44.Qf5 1-0"
    },
    {
      id: "mayet-anderssen-1851",
      white: "Mayet, Carl",
      black: "Anderssen, Adolf",
      event: "Berlin m1",
      site: "Berlin",
      year: 1851,
      date: "1851.??.??",
      result: "0-1",
      eco: "C64",
      pgn: "[Event \"Berlin m1\"]\n[Site \"Berlin\"]\n[Date \"1851.??.??\"]\n[Round \"?\"]\n[White \"Mayet, Carl\"]\n[Black \"Anderssen, Adolf\"]\n[Result \"0-1\"]\n[ECO \"C64\"]\n\n1.e4 e5 2.Nf3 Nc6 3.Bb5 Bc5 4.c3 Nf6 5.Bxc6 dxc6 6.O-O Bg4 7.h3 h5 8.hxg4 hxg4 9.Nxe5 g3 10.d4 Nxe4 11.Qg4 Bxd4 12.Qxe4 Bxf2+ 0-1"
    }
  ]),
  "queens-gambit": Object.freeze([
    {
      id: "fischer-spassky-1972-game6",
      white: "Fischer, Robert James",
      black: "Spassky, Boris V",
      event: "World Championship 28th",
      site: "Reykjavik",
      year: 1972,
      date: "1972.??.??",
      result: "1-0",
      eco: "D59",
      pgn: "[Event \"World Championship 28th\"]\n[Site \"Reykjavik\"]\n[Date \"1972.??.??\"]\n[Round \"6\"]\n[White \"Fischer, Robert James\"]\n[Black \"Spassky, Boris V\"]\n[Result \"1-0\"]\n[ECO \"D59\"]\n\n1.c4 e6 2.Nf3 d5 3.d4 Nf6 4.Nc3 Be7 5.Bg5 O-O 6.e3 h6 7.Bh4 b6 8.cxd5 Nxd5 9.Bxe7 Qxe7 10.Nxd5 exd5 11.Rc1 Be6 12.Qa4 c5 13.Qa3 Rc8 14.Bb5 a6 15.dxc5 bxc5 16.O-O Ra7 17.Be2 Nd7 18.Nd4 Qf8 19.Nxe6 fxe6 20.e4 d4 21.f4 Qe7 22.e5 Rb8 23.Bc4 Kh8 24.Qh3 Nf8 25.b3 a5 26.f5 exf5 27.Rxf5 Nh7 28.Rcf1 Qd8 29.Qg3 Re7 30.h4 Rbb7 31.e6 Rbc7 32.Qe5 Qe8 33.a4 Qd8 34.R1f2 Qe8 35.R2f3 Qd8 36.Bd3 Qe8 37.Qe4 Nf6 38.Rxf6 gxf6 39.Rxf6 Kg8 40.Bc4 Kh8 41.Qf4 1-0"
    },
    {
      id: "bauer-tarrasch-1889",
      white: "Bauer, J.",
      black: "Tarrasch, Siegbert",
      event: "DSB-06.Kongress",
      site: "Breslau",
      year: 1889,
      date: "1889.??.??",
      result: "1/2-1/2",
      eco: "D32",
      pgn: "[Event \"DSB-06.Kongress\"]\n[Site \"Breslau\"]\n[Date \"1889.??.??\"]\n[Round \"7\"]\n[White \"Bauer, J.\"]\n[Black \"Tarrasch, Siegbert\"]\n[Result \"1/2-1/2\"]\n[ECO \"D32\"]\n\n1.d4 d5 2.c4 e6 3.Nc3 c5 4.cxd5 exd5 5.e3 c4 6.Bd2 Nf6 7.b3 cxb3 8.Qxb3 Be7 9.g3 Nc6 10.Bg2 Na5 11.Qc2 O-O 12.Nge2 Be6 13.O-O Rc8 14.a4 Bd6 15.Qa2 Nc4 16.Nb5 Bb8 17.Bb4 Re8 18.Rfc1 Qd7 19.Nbc3 Kh8 20.Nd1 Bf5 21.Nb2 Nxb2 22.Qxb2 Rxc1+ 23.Qxc1 Rc8 24.Qa3 Be4 25.Nc3 Bxg2 26.Kxg2 Qf5 27.Rc1 h6 28.Qb2 b6 29.Ba3 Rc4 30.a5 Qe6 31.axb6 axb6 32.Qb5 Bd6 33.Bxd6 Qxd6 34.Ne2 Rxc1 35.Nxc1 Qc7 36.Nb3 Qc2 37.Qxb6 Ne4 38.Qb8+ Kh7 39.Qf4 1/2-1/2"
    },
    {
      id: "heral-blackburne-1873",
      white: "Heral, Josef",
      black: "Blackburne, Joseph Henry",
      event: "Vienna",
      site: "Vienna",
      year: 1873,
      date: "1873.??.??",
      result: "0-1",
      eco: "D53",
      pgn: "[Event \"Vienna\"]\n[Site \"Vienna\"]\n[Date \"1873.??.??\"]\n[Round \"1\"]\n[White \"Heral, Josef\"]\n[Black \"Blackburne, Joseph Henry\"]\n[Result \"0-1\"]\n[ECO \"D53\"]\n\n1.d4 d5 2.c4 e6 3.Nc3 Nf6 4.Bg5 Be7 5.Nf3 O-O 6.Bxf6 Bxf6 7.e3 b6 8.Qc2 Bb7 9.h4 Nd7 10.Bd3 h6 11.cxd5 exd5 12.O-O-O g6 13.g4 Bg7 14.Rh3 c5 15.Rg1 Rc8 16.h5 cxd4 17.exd4 g5 18.Bf5 Rc4 19.Bd3 Rc7 20.Kb1 Re8 21.Qd2 a6 22.Bc2 b5 23.Qd3 Nf8 24.Ne2 Bc8 25.Nh2 Rce7 26.Re3 Qd6 27.Rg2 Qb4 28.Rg1 Re4 29.a3 Qd6 30.Ng3 Rxd4 31.Rxe8 Rxd3 32.Bxd3 Be6 33.Rc1 Qe5 34.Rc2 Qe1+ 35.Ka2 Qd1 0-1"
    },
    {
      id: "pillsbury-tarrasch-1896",
      white: "Pillsbury, Harry Nelson",
      black: "Tarrasch, Siegbert",
      event: "Nuremberg",
      site: "Nuremberg",
      year: 1896,
      date: "1896.??.??",
      result: "1-0",
      eco: "D26",
      pgn: "[Event \"Nuremberg\"]\n[Site \"Nuremberg\"]\n[Date \"1896.??.??\"]\n[Round \"?\"]\n[White \"Pillsbury, Harry Nelson\"]\n[Black \"Tarrasch, Siegbert\"]\n[Result \"1-0\"]\n[ECO \"D26\"]\n\n1.d4 d5 2.c4 dxc4 3.Nf3 c5 4.e3 e6 5.Bxc4 Nf6 6.O-O Nc6 7.Nc3 cxd4 8.exd4 Be7 9.Bf4 O-O 10.Rc1 Qb6 11.Qd2 Rd8 12.Rfd1 Bd7 13.Qe2 Be8 14.Bd3 Nb4 15.Bb1 Nbd5 16.Be5 Rac8 17.Ng5 h6 18.Nge4 Nxc3 19.Rxc3 Rxc3 20.Nxf6+ Bxf6 21.Bxf6 gxf6 22.bxc3 Ba4 23.Re1 Qa5 24.Qe3 Qg5 25.f4 Qg4 26.h3 Qh4 27.Kh2 f5 28.g3 Qf6 29.Bd3 Bc6 30.Bf1 Qe7 31.c4 Qb4 32.Rd1 Qb2+ 33.Rd2 Qc1 34.Kg1 Qb1 35.Kf2 Be4 36.g4 Qb4 37.gxf5 Bxf5 38.Kg1 Kh7 39.Bd3 Rg8+ 40.Kh2 Bxd3 41.Qxd3+ Rg6 42.Rg2 Qd6 43.Qe4 Qc7 44.Rxg6 fxg6 45.d5 exd5 46.cxd5 Qd6 47.h4 Kg7 48.Qe5+ Qxe5 49.fxe5 b5 50.Kg3 b4 51.Kf4 g5+ 52.hxg5 hxg5+ 53.Kxg5 a5 54.d6 Kf7 55.Kf5 a4 56.e6+ Ke8 57.Kf6 b3 58.axb3 axb3 59.d7+ Kd8 60.Kf7 1-0"
    }
  ]),
  "london": Object.freeze([
    {
      id: "mason-blackburne-1883",
      white: "Mason, James",
      black: "Blackburne, Joseph Henry",
      event: "London+",
      site: "London",
      year: 1883,
      date: "1883.??.??",
      result: "1/2-1/2",
      eco: "D02",
      pgn: "[Event \"London+\"]\n[Site \"London\"]\n[Date \"1883.??.??\"]\n[Round \"?\"]\n[White \"Mason, James\"]\n[Black \"Blackburne, Joseph Henry\"]\n[Result \"1/2-1/2\"]\n[ECO \"D02\"]\n\n1.d4 e6 2.Nf3 Nf6 3.Bf4 d5 4.e3 Bd6 5.Bg3 O-O 6.Bd3 Ne4 7.Bxe4 dxe4 8.Nfd2 f5 9.O-O Nc6 10.Bxd6 cxd6 11.Nc3 d5 12.f4 b6 13.a3 Ba6 14.Rf2 Rc8 15.Nf1 Na5 16.Qe1 Qh4 17.g3 Qe7 18.Nd1 Rc7 19.b4 Nc4 20.a4 Bc8 21.c3 Bd7 22.Nd2 Rfc8 23.Rg2 Be8 24.Nxc4 Rxc4 25.h3 Kh8 26.a5 b5 27.Raa2 Bd7 28.Raf2 R4c7 29.Rh2 Rg8 30.h4 h5 31.Rc2 Rgc8 32.Qe2 Be8 33.Rf2 1/2-1/2"
    },
    {
      id: "rubinstein-nimzowitsch-1914",
      white: "Rubinstein, Akiba",
      black: "Nimzowitsch, Aaron ",
      event: "St Petersburg prel",
      site: "St Petersburg",
      year: 1914,
      date: "1914.??.??",
      result: "1/2-1/2",
      eco: "A46",
      pgn: "[Event \"St Petersburg prel\"]\n[Site \"St Petersburg\"]\n[Date \"1914.??.??\"]\n[Round \"?\"]\n[White \"Rubinstein, Akiba\"]\n[Black \"Nimzowitsch, Aaron \"]\n[Result \"1/2-1/2\"]\n[ECO \"A46\"]\n\n1.d4 Nf6 2.Nf3 e6 3.Bf4 c5 4.c3 cxd4 5.Nxd4 Nc6 6.e3 d5 7.Nd2 Bd6 8.Nb5 Bb8 9.Bxb8 Rxb8 10.Be2 a6 11.Nd4 e5 12.N4b3 Bf5 13.O-O O-O 14.Bf3 Qe7 15.Qe1 Bd3 16.Be2 Bg6 17.f4 exf4 18.exf4 Be4 19.Qf2 Rfe8 20.Rfe1 Qc7 21.Nc5 Re7 22.Nf1 Rbe8 23.Ng3 g6 24.Rad1 h5 25.h4 Qc8 26.Ngxe4 dxe4 27.Rd6 Kg7 28.Red1 Ng4 29.Qg3 Nh6 30.Qg5 Qf5 1/2-1/2"
    },
    {
      id: "rubinstein-bogoljubow-1920",
      white: "Rubinstein, Akiba",
      black: "Bogoljubow, Efim",
      event: "Stockholm/Gothenburg m",
      site: "Gothenburg",
      year: 1920,
      date: "1920.??.??",
      result: "1-0",
      eco: "D02",
      pgn: "[Event \"Stockholm/Gothenburg m\"]\n[Site \"Gothenburg\"]\n[Date \"1920.??.??\"]\n[Round \"2\"]\n[White \"Rubinstein, Akiba\"]\n[Black \"Bogoljubow, Efim\"]\n[Result \"1-0\"]\n[ECO \"D02\"]\n\n1.d4 Nf6 2.Nf3 e6 3.Bf4 c5 4.e3 Qb6 5.Qc1 Nc6 6.c3 d5 7.Nbd2 Bd7 8.h3 Rc8 9.Be2 Be7 10.O-O O-O 11.Re1 Rfd8 12.a3 Be8 13.Bd3 Nd7 14.Qc2 g6 15.Rac1 Bf6 16.Qb1 e5 17.dxe5 Ndxe5 18.Bf1 Nxf3+ 19.Nxf3 Na5 20.Nd2 Ba4 21.e4 Nb3 22.Nxb3 Qxb3 23.e5 Bg7 24.c4 d4 25.Bd3 Bd7 26.h4 Rc6 27.Bc2 Qb6 28.h5 Re6 29.Bg3 Rf8 30.f4 f5 31.b4 Rf7 32.bxc5 Qxc5 33.Qxb7 d3+ 34.Bf2 Qxa3 35.Qf3 Bh6 36.Bxd3 Bc6 37.Qh3 Be4 38.Rcd1 Bxf4 39.Rxe4 fxe4 40.Qxe6 exd3 41.hxg6 hxg6 42.Qxg6+ Rg7 43.Qe6+ Kh8 44.Qc8+ Rg8 45.Qh3+ 1-0"
    },
    {
      id: "schlage-gruber-1922",
      white: "Schlage, Willi",
      black: "Gruber, T1.",
      event: "DSB-22.Kongress",
      site: "Bad Oeynhausen",
      year: 1922,
      date: "1922.??.??",
      result: "1-0",
      eco: "D02",
      pgn: "[Event \"DSB-22.Kongress\"]\n[Site \"Bad Oeynhausen\"]\n[Date \"1922.??.??\"]\n[Round \"9\"]\n[White \"Schlage, Willi\"]\n[Black \"Gruber, T1.\"]\n[Result \"1-0\"]\n[ECO \"D02\"]\n\n1.d4 Nf6 2.Nf3 g6 3.Bf4 Bg7 4.Nbd2 d5 5.e3 Nbd7 6.Bd3 O-O 7.h3 Re8 8.Bh2 c5 9.c3 a6 10.O-O b6 11.Ne5 Nxe5 12.dxe5 Nd7 13.f4 c4 14.Bc2 f5 15.Nxc4 Bb7 16.Nd2 Qc7 17.Nf3 Nc5 18.Nd4 e6 19.g4 Qf7 20.Rf2 Kh8 21.Rg2 Rg8 22.Kh1 Rac8 23.Qe2 Bf8 24.Rag1 Be7 25.Bd1 Ne4 26.Qe1 b5 27.a4 bxa4 28.Bxa4 Nc5 29.Bc2 a5 30.Bg3 Ba6 31.Qa1 Ra8 32.Qd1 Rab8 33.b3 Rgc8 34.Be1 Rb7 35.h4 Rb6 36.h5 gxh5 37.gxf5 exf5 38.Bxf5 Rf8 39.e6 Nxe6 40.Bxe6 Rxe6 41.Nxe6 Qxe6 42.Qxh5 Bd3 43.Rg3 Be4+ 44.Kh2 Bf6 45.Qh6 Qe7 46.c4 dxc4 47.bxc4 Rb8 48.Bd2 a4 49.Bb4 Qf7 50.Ba3 Bc3 51.Rc1 Bg7 52.Qg5 h6 53.Qg4 Kh7 54.Rd1 Bf5 55.Qe2 Rb3 56.Rdg1 Bc3 57.e4 Rxa3 58.exf5 Rb3 59.Rc1 Rb2 60.Rc2 Rxc2 61.Qxc2 Bf6 62.c5 h5 63.Qxa4 Qe7 64.Qd1 1-0"
    }
  ]),
  "kings-indian": Object.freeze([
    {
      id: "vajda-koltanowski-1928",
      white: "Vajda, Arpad",
      black: "Koltanowski, George",
      event: "Haag olm",
      site: "Haag",
      year: 1928,
      date: "1928.??.??",
      result: "1/2-1/2",
      eco: "E91",
      pgn: "[Event \"Haag olm\"]\n[Site \"Haag\"]\n[Date \"1928.??.??\"]\n[Round \"?\"]\n[White \"Vajda, Arpad\"]\n[Black \"Koltanowski, George\"]\n[Result \"1/2-1/2\"]\n[ECO \"E91\"]\n\n1.d4 Nf6 2.Nf3 g6 3.c4 Bg7 4.Nc3 O-O 5.e4 d6 6.Be2 Nc6 7.O-O e5 8.d5 Nb8 9.Ne1 Nfd7 10.Nd3 f5 11.f4 exf4 12.exf5 Rxf5 13.Bg4 Rf8 14.Nxf4 Nc5 15.Be3 Bxg4 16.Qxg4 Nba6 17.Rae1 Qd7 18.Qxd7 Nxd7 19.Ne6 Rxf1+ 20.Rxf1 Bxc3 21.bxc3 b6 22.Bd4 Rc8 23.Ng5 h6 24.Nf7 h5 25.Nh8 Nf8 26.Rf7 c5 27.dxc6 Rc7 28.Rxc7 Nxc7 29.Kf2 g5 30.Ke3 Nfe6 31.Ke4 Nxd4 32.cxd4 Kxh8 33.Kf5 Kg7 34.d5 Kf7 35.a4 g4 36.Kg5 a6 37.Kxh5 b5 38.cxb5 axb5 39.axb5 g3 40.h4 Nxb5 1/2-1/2"
    },
    {
      id: "saemisch-koltanowski-1926",
      white: "Saemisch, Fritz",
      black: "Koltanowski, George",
      event: "Spa",
      site: "Spa",
      year: 1926,
      date: "1926.??.??",
      result: "1-0",
      eco: "E81",
      pgn: "[Event \"Spa\"]\n[Site \"Spa\"]\n[Date \"1926.??.??\"]\n[Round \"10\"]\n[White \"Saemisch, Fritz\"]\n[Black \"Koltanowski, George\"]\n[Result \"1-0\"]\n[ECO \"E81\"]\n\n1.d4 Nf6 2.c4 g6 3.Nc3 Bg7 4.e4 d6 5.f3 Nbd7 6.Be3 O-O 7.Qd2 c5 8.Nge2 cxd4 9.Nxd4 Ne8 10.Be2 Ne5 11.O-O Nc6 12.Rfd1 f5 13.exf5 gxf5 14.Rac1 Kh8 15.Nb3 Be6 16.Nd5 Bf7 17.Bh6 e6 18.Bxg7+ Nxg7 19.Nc3 Qb6+ 20.Kh1 Rad8 21.Qg5 Ne8 22.c5 Qb4 23.Nb5 Rg8 24.Qxd8 Nxd8 25.Rd4 Qxd4 26.N3xd4 dxc5 27.Rxc5 a6 28.Rc8 Ng7 29.Nd6 e5 30.Rxd8 1-0"
    },
    {
      id: "alekhine-thomas-1923",
      white: "Alekhine, Alexander",
      black: "Thomas, George Alan",
      event: "Karlsbad",
      site: "Karlsbad",
      year: 1923,
      date: "1923.??.??",
      result: "1-0",
      eco: "E62",
      pgn: "[Event \"Karlsbad\"]\n[Site \"Karlsbad\"]\n[Date \"1923.??.??\"]\n[Round \"?\"]\n[White \"Alekhine, Alexander\"]\n[Black \"Thomas, George Alan\"]\n[Result \"1-0\"]\n[ECO \"E62\"]\n\n1.d4 Nf6 2.c4 d6 3.Nf3 g6 4.g3 Bg7 5.Bg2 O-O 6.O-O Nc6 7.d5 Nb8 8.Nc3 e5 9.dxe6 fxe6 10.Bg5 Nc6 11.Qd2 Qe8 12.Rad1 Rb8 13.Bh6 Qf7 14.Bxg7 Qxg7 15.Ng5 e5 16.Nd5 Nd4 17.e3 Nc6 18.f4 Bg4 19.Rde1 Rbe8 20.b4 h6 21.Nxf6+ Rxf6 22.Ne4 Rff8 23.b5 Nd8 24.c5 dxc5 25.Nxc5 Bc8 26.a4 c6 27.Qd6 b6 28.Ne4 exf4 29.bxc6 Re6 30.Qd5 Kh7 31.Nd6 Ba6 32.Rxf4 Rxf4 33.gxf4 Qe7 34.Rd1 Rxe3 35.Ne4 Ne6 36.Qe5 Rd3 37.Rxd3 Bxd3 38.Nf6+ Kh8 39.Nd5+ Qg7 40.Qxe6 1-0"
    },
    {
      id: "englisch-tarrasch-1885",
      white: "Englisch, Berthold",
      black: "Tarrasch, Siegbert",
      event: "DSB-04.Kongress",
      site: "Hamburg",
      year: 1885,
      date: "1885.??.??",
      result: "1-0",
      eco: "E76",
      pgn: "[Event \"DSB-04.Kongress\"]\n[Site \"Hamburg\"]\n[Date \"1885.??.??\"]\n[Round \"2\"]\n[White \"Englisch, Berthold\"]\n[Black \"Tarrasch, Siegbert\"]\n[Result \"1-0\"]\n[ECO \"E76\"]\n\n1.d4 Nf6 2.c4 g6 3.Nc3 Bg7 4.e4 d6 5.f4 O-O 6.Nf3 Nbd7 7.Be2 e5 8.dxe5 dxe5 9.fxe5 Ng4 10.Bg5 Qe8 11.Nd5 Ngxe5 12.Be7 Nxf3+ 13.Bxf3 c6 14.Bxf8 Qxf8 15.Nc3 Qc5 16.Qb3 Ne5 17.O-O-O Nxc4 18.Rd8+ Bf8 19.Rhd1 Be6 20.Rxa8 Qg5+ 21.Kb1 Nd2+ 22.Rxd2 Bxb3 23.Rdd8 Bc4 24.Rxf8+ Kg7 25.Rfd8 b5 26.b3 Bf1 27.Rd7 Qc5 28.Nd1 b4 29.Rd2 Qe5 30.Rxa7 Qxh2 31.Rdd7 Kh6 32.Rxf7 Bd3+ 33.Kc1 Qe5 34.Kd2 Bxe4 35.Bxe4 Qxe4 36.Ne3 Qb1 37.Ke2 Qb2+ 38.Kf3 c5 39.Rad7 Qc3 40.g4 Qa1 41.Rxh7+ Kg5 42.Rd5+ Kf6 43.g5+ Ke6 44.Rdd7 1-0"
    }
  ]),
  "scandinavian": Object.freeze([
    {
      id: "morphy-anderssen-1858",
      white: "Morphy, Paul ",
      black: "Anderssen, Adolf",
      event: "Paris m1",
      site: "Paris",
      year: 1858,
      date: "1858.??.??",
      result: "1-0",
      eco: "B01",
      pgn: "[Event \"Paris m1\"]\n[Site \"Paris\"]\n[Date \"1858.??.??\"]\n[Round \"5\"]\n[White \"Morphy, Paul \"]\n[Black \"Anderssen, Adolf\"]\n[Result \"1-0\"]\n[ECO \"B01\"]\n\n1.e4 d5 2.exd5 Nf6 3.d4 Nxd5 4.c4 Nf6 5.Nc3 Bf5 6.Nf3 e6 7.Be3 Bb4 8.Qb3 Bxc3+ 9.bxc3 Be4 10.Nd2 Bc6 11.Bd3 Nbd7 12.Qc2 h6 13.O-O O-O 14.Rae1 b6 15.h3 Qc8 16.Kh2 Kh8 17.Rg1 Rg8 18.g4 g5 19.f4 Qf8 20.Rg3 Rd8 21.Nf3 Bxf3 22.Rxf3 Qd6 23.Kg2 Nh5 24.fxg5 hxg5 25.gxh5 g4 26.hxg4 Rxg4+ 27.Kf1 f5 28.Qf2 Ne5 29.dxe5 Qxd3+ 30.Qe2 Qe4 31.Bf2 Qc6 32.Rd1 Rxd1+ 33.Qxd1 Qxc4+ 34.Qd3 Qxa2 35.Rg3 Qc4 36.Qxc4 Rxc4 37.Rg6 Rc6 38.c4 a5 39.Ke2 Rxc4 40.Rxe6 Rc2+ 41.Kf3 a4 42.Rg6 Rc4 43.Rg1 a3 44.e6 a2 45.Ra1 Re4 46.Rxa2 Rxe6 47.Kf4 Rd6 48.Kxf5 Rd5+ 49.Kg4 b5 50.Ra8+ Kh7 51.Ra7 Rd7 52.Bg3 Rg7+ 53.Kh4 Rf7 54.Rxc7 1-0"
    },
    {
      id: "steinitz-mongredien-1862",
      white: "Steinitz, William",
      black: "Mongredien, Augustus",
      event: "London mt",
      site: "London",
      year: 1862,
      date: "1862.??.??",
      result: "1-0",
      eco: "B01",
      pgn: "[Event \"London mt\"]\n[Site \"London\"]\n[Date \"1862.??.??\"]\n[Round \"?\"]\n[White \"Steinitz, William\"]\n[Black \"Mongredien, Augustus\"]\n[Result \"1-0\"]\n[ECO \"B01\"]\n\n1.e4 d5 2.exd5 Qxd5 3.Nc3 Qd8 4.d4 e6 5.Nf3 Nf6 6.Bd3 Be7 7.O-O O-O 8.Be3 b6 9.Ne5 Bb7 10.f4 Nbd7 11.Qe2 Nd5 12.Nxd5 exd5 13.Rf3 f5 14.Rh3 g6 15.g4 fxg4 16.Rxh7 Nxe5 17.fxe5 Kxh7 18.Qxg4 Rg8 19.Qh5+ Kg7 20.Qh6+ Kf7 21.Qh7+ Ke6 22.Qh3+ Kf7 23.Rf1+ Ke8 24.Qe6 Rg7 25.Bg5 Qd7 26.Bxg6+ Rxg6 27.Qxg6+ Kd8 28.Rf8+ Qe8 29.Qxe8+ 1-0"
    },
    {
      id: "weiss-blackburne-1889",
      white: "Weiss, Miksa",
      black: "Blackburne, Joseph Henry",
      event: "USA-06.Congress",
      site: "New York",
      year: 1889,
      date: "1889.??.??",
      result: "0-1",
      eco: "B01",
      pgn: "[Event \"USA-06.Congress\"]\n[Site \"New York\"]\n[Date \"1889.??.??\"]\n[Round \"26\"]\n[White \"Weiss, Miksa\"]\n[Black \"Blackburne, Joseph Henry\"]\n[Result \"0-1\"]\n[ECO \"B01\"]\n\n1.e4 d5 2.exd5 Nf6 3.d4 Qxd5 4.Nc3 Qa5 5.Nf3 c6 6.Ne5 Nbd7 7.Nc4 Qd8 8.Be2 g6 9.d5 cxd5 10.Nxd5 Nxd5 11.Qxd5 Bg7 12.h4 O-O 13.h5 Nf6 14.Qxd8 Rxd8 15.hxg6 hxg6 16.Bd3 Be6 17.Bd2 Rac8 18.Ne5 Nd7 19.Nxd7 Rxd7 20.Bc1 Bc4 21.Rh3 Bxd3 22.Rxd3 Rxd3 23.cxd3 Rc2 24.Rb1 Bd4 25.Bd2 Rxb2 26.Rxb2 Bxb2 27.Be3 a6 28.Kd2 Kf8 29.Kc2 Be5 30.Kb3 Ke8 31.Kc4 Kd7 32.Kc5 Bc7 33.f3 e6 34.a4 b6+ 35.Kc4 Kc6 36.Bf2 f6 37.Be3 Bd6 38.Bd4 e5 39.Be3 b5+ 40.axb5+ axb5+ 41.Kb3 Kd5 42.Bf2 f5 43.Kc3 g5 44.g4 fxg4 45.fxg4 Bc5 46.Be1 e4 47.dxe4+ Kxe4 48.Bd2 Be3 49.Be1 Kf3 50.Kb4 Kxg4 51.Kxb5 Kf3 52.Kc4 g4 53.Kd3 Bf2 54.Ba5 g3 55.Bc7 g2 56.Bh2 Bb6 57.Kd2 Kg4 0-1"
    }
  ]),
  "alekhine": Object.freeze([
    {
      id: "steiner-alekhine-1921",
      white: "Steiner, Endre",
      black: "Alekhine, Alexander",
      event: "Budapest",
      site: "Budapest",
      year: 1921,
      date: "1921.??.??",
      result: "0-1",
      eco: "B03",
      pgn: "[Event \"Budapest\"]\n[Site \"Budapest\"]\n[Date \"1921.??.??\"]\n[Round \"?\"]\n[White \"Steiner, Endre\"]\n[Black \"Alekhine, Alexander\"]\n[Result \"0-1\"]\n[ECO \"B03\"]\n\n1.e4 Nf6 2.e5 Nd5 3.d4 d6 4.Bg5 dxe5 5.dxe5 Nc6 6.Bb5 Bf5 7.Nf3 Nb4 8.Na3 Qxd1+ 9.Rxd1 Nxc2+ 10.Nxc2 Bxc2 11.Rc1 Be4 12.Nd4 Bxg2 13.Rg1 O-O-O 14.Nxc6 Bxc6 15.Bxc6 bxc6 16.Rxc6 Rd5 17.Bf4 e6 18.Ke2 Bc5 19.b4 Bxb4 20.Rxg7 Rd7 21.Be3 a5 22.Rc4 h5 23.Rh4 Bc3 24.Rg5 Rd5 25.f4 f6 26.Rgxh5 Rxh5 27.Rxh5 fxe5 28.fxe5 Bxe5 29.Rh7 Rb5 30.Kf3 Rb2 31.Rh5 Bxh2 32.Rxa5 Bd6 33.Ke4 Kd7 34.Bd4 Rd2 35.Be3 Re2 36.Kd3 Re1 37.Bd4 Rc1 38.Be3 Rd1+ 39.Ke4 Re1 40.Kd3 e5 41.Bf2 Rf1 42.Be3 Ke6 43.Ke4 Rh1 44.Bf2 Rh2 45.Be3 Rh4+ 46.Kd3 Bb4 47.Ra7 c5 48.a3 c4+ 49.Ke2 Bd6 50.Ra8 Rh2+ 51.Kd1 Rh3 52.Kd2 Kd5 53.Rd8 c3+ 54.Ke2 Ke4 55.Rxd6 Rxe3+ 56.Kf2 Rd3 57.Rc6 Rd2+ 58.Ke1 Kd3 59.Rd6+ Kc2 60.Re6 Rd5 61.Ke2 Kb2 62.Rc6 c2 0-1"
    },
    {
      id: "lasker-tarrasch-1923",
      white: "Lasker, Emanuel",
      black: "Tarrasch, Siegbert",
      event: "Maehrisch Ostrau",
      site: "Maehrisch Ostrau",
      year: 1923,
      date: "1923.??.??",
      result: "1-0",
      eco: "B03",
      pgn: "[Event \"Maehrisch Ostrau\"]\n[Site \"Maehrisch Ostrau\"]\n[Date \"1923.??.??\"]\n[Round \"2\"]\n[White \"Lasker, Emanuel\"]\n[Black \"Tarrasch, Siegbert\"]\n[Result \"1-0\"]\n[ECO \"B03\"]\n\n1.e4 Nf6 2.e5 Nd5 3.c4 Nb6 4.d4 d6 5.f4 dxe5 6.fxe5 Nc6 7.Be3 Bf5 8.Nc3 e6 9.Nf3 Bb4 10.Bd3 Bg4 11.Be2 Bxf3 12.gxf3 Qh4+ 13.Bf2 Qf4 14.Rg1 O-O-O 15.Rg4 Qxh2 16.Rh4 Qg2 17.Bf1 Qg5 18.Qc2 h5 19.Rd1 Qh6 20.a3 Be7 21.Rh3 Bg5 22.Qe4 f6 23.exf6 Qxf6 24.Be2 Qf5 25.Qxf5 exf5 26.Bd3 g6 27.Ne2 h4 28.f4 Bf6 29.b4 Kb8 30.d5 Ne7 31.Kf1 Nbc8 32.b5 c6 33.bxc6 bxc6 34.Rb1+ Ka8 35.Nd4 Bxd4 36.Bxd4 Rh7 37.Be5 Nd6 38.c5 Nb7 39.d6 Nd5 40.Rc1 Rf8 41.Ba6 Nf6 42.Bxf6 Rxf6 43.Re3 Rf8 44.Rce1 Rhh8 45.d7 Kb8 46.Re8+ Kc7 47.Bxb7 1-0"
    },
    {
      id: "kleczynski-duchamp-1924",
      white: "Kleczynski, J.",
      black: "Duchamp, Marcel",
      event: "Paris prel-7",
      site: "Paris",
      year: 1924,
      date: "1924.??.??",
      result: "0-1",
      eco: "B03",
      pgn: "[Event \"Paris prel-7\"]\n[Site \"Paris\"]\n[Date \"1924.??.??\"]\n[Round \"4\"]\n[White \"Kleczynski, J.\"]\n[Black \"Duchamp, Marcel\"]\n[Result \"0-1\"]\n[ECO \"B03\"]\n\n1.e4 Nf6 2.e5 Nd5 3.c4 Nb6 4.d4 d6 5.exd6 exd6 6.Nc3 Be7 7.Be3 O-O 8.Bd3 N8d7 9.Nf3 Nf6 10.Qc2 h6 11.O-O-O Be6 12.b3 a5 13.d5 Bd7 14.Bxb6 cxb6 15.a4 Rc8 16.Kb1 Kh8 17.h3 Ne8 18.Nd4 Nc7 19.f4 Bf6 20.Nf5 Be8 21.Ne4 Nxd5 22.Nfxd6 Ne3 23.Qe2 Nxd1 24.Rxd1 Rc6 25.Bc2 Qe7 26.Qh5 Bd7 27.g4 g6 28.Qxh6+ Kg8 29.Nxf6+ Qxf6 30.Ne4 Qe7 31.g5 Bf5 32.Nf6+ Rxf6 33.gxf6 Qxf6 34.Bxf5 Qxf5+ 35.Kb2 Re8 36.Rd2 Qf6+ 37.Kc2 Re3 38.Qg5 Qc3+ 39.Kd1 Qa1+ 0-1"
    },
    {
      id: "rubinstein-spielmann-1925",
      white: "Rubinstein, Akiba",
      black: "Spielmann, Rudolf",
      event: "Moscow",
      site: "Moscow",
      year: 1925,
      date: "1925.??.??",
      result: "0-1",
      eco: "B05",
      pgn: "[Event \"Moscow\"]\n[Site \"Moscow\"]\n[Date \"1925.??.??\"]\n[Round \"?\"]\n[White \"Rubinstein, Akiba\"]\n[Black \"Spielmann, Rudolf\"]\n[Result \"0-1\"]\n[ECO \"B05\"]\n\n1.e4 Nf6 2.e5 Nd5 3.d4 d6 4.Nf3 Bg4 5.h3 Bxf3 6.Qxf3 dxe5 7.dxe5 e6 8.g3 Nc6 9.Bb5 Qd7 10.Qe4 Bc5 11.c3 O-O 12.b4 Bb6 13.O-O f5 14.exf6 Nxf6 15.Qe2 e5 16.Kh2 Qf5 17.Nd2 Rad8 18.Nc4 Ne4 19.Nxb6 axb6 20.Be3 Nxc3 21.Qc4+ Nd5 22.Bxc6 bxc6 23.Rad1 Qe6 24.Bc1 Rf3 25.Rde1 Rdf8 26.Re2 e4 27.Kg1 Rxg3+ 28.fxg3 Rxf1+ 29.Kxf1 Ne3+ 30.Bxe3 Qxc4 0-1"
    }
  ]),
  "slav": Object.freeze([
    {
      id: "steinitz-chigorin-1889",
      white: "Steinitz, William",
      black: "Chigorin, Mikhail",
      event: "World Championship 2nd",
      site: "Havana",
      year: 1889,
      date: "1889.??.??",
      result: "1-0",
      eco: "D46",
      pgn: "[Event \"World Championship 2nd\"]\n[Site \"Havana\"]\n[Date \"1889.??.??\"]\n[Round \"8\"]\n[White \"Steinitz, William\"]\n[Black \"Chigorin, Mikhail\"]\n[Result \"1-0\"]\n[ECO \"D46\"]\n\n1.Nf3 Nf6 2.d4 d5 3.c4 e6 4.Nc3 c6 5.e3 Bd6 6.Bd3 Nbd7 7.O-O O-O 8.e4 dxe4 9.Nxe4 Nxe4 10.Bxe4 h6 11.Bc2 Re8 12.Re1 Qf6 13.Bd2 Nf8 14.Bc3 Bd7 15.c5 Bb8 16.d5 Qd8 17.d6 b6 18.b4 f6 19.Qd3 a5 20.a3 e5 21.Nh4 bxc5 22.bxc5 Ba7 23.Rad1 Bxc5 24.Qc4+ Ne6 25.Qe4 Nf8 26.Qc4+ Ne6 27.Bg6 Qb6 28.Re2 Reb8 29.Rb2 Qa7 30.Bf5 Kf7 31.Re2 Qa6 32.Qg4 Nf4 33.Rxe5 fxe5 34.Bxe5 g5 35.Bg6+ Kf8 36.Qxd7 Qa7 37.Qf5+ Kg8 38.d7 1-0"
    },
    {
      id: "rubinstein-mieses-1905",
      white: "Rubinstein, Akiba",
      black: "Mieses, Jacques",
      event: "Lodz m",
      site: "Lodz",
      year: 1905,
      date: "1905.??.??",
      result: "1-0",
      eco: "D52",
      pgn: "[Event \"Lodz m\"]\n[Site \"Lodz\"]\n[Date \"1905.??.??\"]\n[Round \"?\"]\n[White \"Rubinstein, Akiba\"]\n[Black \"Mieses, Jacques\"]\n[Result \"1-0\"]\n[ECO \"D52\"]\n\n1.d4 d5 2.c4 e6 3.Nc3 Nf6 4.Bg5 c6 5.Nf3 Nbd7 6.e3 Qa5 7.Nd2 Bb4 8.Qc2 Ne4 9.Ndxe4 dxe4 10.Bh4 O-O 11.Be2 f5 12.O-O e5 13.a3 Bxc3 14.Qxc3 Qc7 15.c5 Re8 16.Rad1 exd4 17.Rxd4 Qe5 18.Bg3 Qf6 19.Rfd1 Nf8 20.Qb3+ Kh8 21.Bc4 Ne6 22.Bxe6 Qxe6 23.Rd8 h6 24.Qc3 Qe7 25.Bh4 1-0"
    },
    {
      id: "bogoljubow-alekhine-1922",
      white: "Bogoljubow, Efim",
      black: "Alekhine, Alexander",
      event: "London",
      site: "London",
      year: 1922,
      date: "1922.??.??",
      result: "1/2-1/2",
      eco: "D18",
      pgn: "[Event \"London\"]\n[Site \"London\"]\n[Date \"1922.??.??\"]\n[Round \"8\"]\n[White \"Bogoljubow, Efim\"]\n[Black \"Alekhine, Alexander\"]\n[Result \"1/2-1/2\"]\n[ECO \"D18\"]\n\n1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Nc3 dxc4 5.a4 Bf5 6.e3 e6 7.Bxc4 Bb4 8.O-O O-O 9.Ne2 Nbd7 10.Ng3 Bg6 11.Nh4 c5 12.f4 Nb6 13.Ba2 cxd4 14.exd4 Nfd5 15.Nf3 Rc8 16.Ne5 Bc2 17.Qf3 f5 18.a5 Bxa5 19.Qe2 Bb4 20.Nc4 Nxc4 21.Bxc4 Qb6 22.Kh1 Be4 23.Nxe4 fxe4 24.Ba2 Qa6 25.Qxa6 bxa6 26.f5 Rce8 27.Bg5 e3 28.Bc4 Nb6 29.Be2 exf5 30.Rxa6 Rc8 31.Raa1 h6 32.Bf4 g5 33.Be5 Rc2 34.Rxa7 Rf7 35.Rxf7 Kxf7 36.Rxf5+ Kg8 37.Bd1 e2 38.Bxe2 Rxe2 39.h4 g4 40.Rf6 Nd7 41.Rg6+ Kf7 42.Rg7+ Ke6 43.Rxg4 Bd2 44.Kh2 Kf5 45.Rg8 Nxe5 46.dxe5 Bf4+ 47.Kh3 Re3+ 48.g3 Bxe5 49.b4 Rb3 50.Rg4 Bd6 51.Rg8 Rxb4 52.Rd8 Rd4 53.Kg2 Rd3 54.Rg8 Be5 55.Kf2 Ra3 56.Kg2 Rb3 57.Kf2 Bd4+ 58.Kg2 Be5 59.Kf2 Rc3 60.Kg2 Bd6 61.Kf2 Rc2+ 62.Kf3 Rc3+ 63.Kg2 Rd3 64.Kf2 Bc5+ 65.Kg2 Rd2+ 66.Kh3 Bd6 67.Rg7 Ke4 68.Kg4 Rd3 69.Kh5 Bxg3 70.Kxh6 Bf4+ 1/2-1/2"
    },
    {
      id: "marshall-schlechter-1912",
      white: "Marshall, Frank James",
      black: "Schlechter, Carl",
      event: "San Sebastian",
      site: "San Sebastian",
      year: 1912,
      date: "1912.??.??",
      result: "1-0",
      eco: "D13",
      pgn: "[Event \"San Sebastian\"]\n[Site \"San Sebastian\"]\n[Date \"1912.??.??\"]\n[Round \"5\"]\n[White \"Marshall, Frank James\"]\n[Black \"Schlechter, Carl\"]\n[Result \"1-0\"]\n[ECO \"D13\"]\n\n1.d4 d5 2.c4 c6 3.cxd5 cxd5 4.Nc3 Nf6 5.Nf3 Nc6 6.Bf4 e6 7.e3 Bb4 8.Bd3 O-O 9.O-O Ne7 10.Rc1 Ng6 11.Bg3 Bd7 12.Qb3 Bxc3 13.Rxc3 Ne4 14.Bxe4 dxe4 15.Bc7 Qe7 16.Ne5 Bc6 17.Nxc6 Qxc7 18.Ne5 Qd6 19.Nxg6 hxg6 20.Qxb7 Rab8 21.Qxa7 Rxb2 22.a3 Qd5 23.h3 Qa2 24.Rcc1 Qb3 25.a4 Ra2 26.a5 Qa3 27.Rc5 Qb4 28.Qa6 Rb8 29.Qd6 Qb7 30.Rfc1 Qb2 31.R5c2 Ra1 32.Qxb8+ Qxb8 33.Rxa1 1-0"
    }
  ]),
  "pirc-modern": Object.freeze([
    {
      id: "spassky-fischer-1972",
      white: "Spassky, Boris V",
      black: "Fischer, Robert James",
      event: "World Championship 28th",
      site: "Reykjavik",
      year: 1972,
      date: "1972.??.??",
      result: "1/2-1/2",
      eco: "B09",
      pgn: "[Event \"World Championship 28th\"]\n[Site \"Reykjavik\"]\n[Date \"1972.??.??\"]\n[Round \"17\"]\n[White \"Spassky, Boris V\"]\n[Black \"Fischer, Robert James\"]\n[Result \"1/2-1/2\"]\n[ECO \"B09\"]\n\n1.e4 d6 2.d4 g6 3.Nc3 Nf6 4.f4 Bg7 5.Nf3 c5 6.dxc5 Qa5 7.Bd3 Qxc5 8.Qe2 O-O 9.Be3 Qa5 10.O-O Bg4 11.Rad1 Nc6 12.Bc4 Nh5 13.Bb3 Bxc3 14.bxc3 Qxc3 15.f5 Nf6 16.h3 Bxf3 17.Qxf3 Na5 18.Rd3 Qc7 19.Bh6 Nxb3 20.cxb3 Qc5+ 21.Kh1 Qe5 22.Bxf8 Rxf8 23.Re3 Rc8 24.fxg6 hxg6 25.Qf4 Qxf4 26.Rxf4 Nd7 27.Rf2 Ne5 28.Kh2 Rc1 29.Ree2 Nc6 30.Rc2 Re1 31.Rfe2 Ra1 32.Kg3 Kg7 33.Rcd2 Rf1 34.Rf2 Re1 35.Rfe2 Rf1 36.Re3 a6 37.Rc3 Re1 38.Rc4 Rf1 39.Rdc2 Ra1 40.Rf2 Re1 41.Rfc2 g5 42.Rc1 Re2 43.R1c2 Re1 44.Rc1 Re2 45.R1c2 1/2-1/2"
    },
    {
      id: "weiss-paulsen-1883",
      white: "Weiss, Miksa",
      black: "Paulsen, Louis",
      event: "DSB-03.Kongress",
      site: "Nuremberg",
      year: 1883,
      date: "1883.??.??",
      result: "0-1",
      eco: "B09",
      pgn: "[Event \"DSB-03.Kongress\"]\n[Site \"Nuremberg\"]\n[Date \"1883.??.??\"]\n[Round \"14\"]\n[White \"Weiss, Miksa\"]\n[Black \"Paulsen, Louis\"]\n[Result \"0-1\"]\n[ECO \"B09\"]\n\n1.e4 d6 2.d4 Nf6 3.Nc3 g6 4.f4 Bg7 5.Nf3 O-O 6.Bd3 Nbd7 7.e5 Ne8 8.O-O c5 9.exd6 Nxd6 10.dxc5 Nxc5 11.Be3 Nxd3 12.Qxd3 Be6 13.Rfd1 Nc4 14.Qe4 Qc8 15.Bd4 Nxb2 16.Rdb1 Bxd4+ 17.Qxd4 Rd8 18.Qb4 Nc4 19.Qxb7 Qc5+ 20.Kh1 Na3 21.Ne4 Qe3 22.Re1 Qxf4 23.Nfg5 Nxc2 24.Qxe7 Nxe1 25.Rxe1 Bc4 26.Nh3 Qf5 27.Qh4 Kg7 28.Ng3 Qc2 29.Nf4 Qc3 30.Ne4 Qd4 31.Qg5 Kh8 32.Nf6 Rd6 33.Ng4 Qc3 34.Rg1 Re8 35.h4 Qg3 36.Rc1 Re4 37.Qh6 Kg8 38.Rb1 Re8 39.Nh2 Re1+ 0-1"
    },
    {
      id: "richhelm-lasker-1892",
      white: "Richhelm, G.",
      black: "Lasker, Emanuel",
      event: "Philadelphia sim",
      site: "Philadelphia",
      year: 1892,
      date: "1892.??.??",
      result: "0-1",
      eco: "B08",
      pgn: "[Event \"Philadelphia sim\"]\n[Site \"Philadelphia\"]\n[Date \"1892.??.??\"]\n[Round \"?\"]\n[White \"Richhelm, G.\"]\n[Black \"Lasker, Emanuel\"]\n[Result \"0-1\"]\n[ECO \"B08\"]\n\n1.e4 d6 2.d4 Nf6 3.Nc3 g6 4.Nf3 Bg7 5.Be2 O-O 6.O-O Nbd7 7.Bf4 c5 8.d5 h6 9.Qd2 g5 10.Bg3 Nh5 11.Nd1 Nxg3 12.hxg3 Nf6 13.Bd3 c4 14.Bxc4 Nxe4 15.Qe2 f5 16.c3 Bd7 17.Nd2 Nxd2 18.Qxd2 f4 19.gxf4 Rxf4 20.Ne3 Qe8 21.Qe2 Rh4 22.g3 Rh3 23.Kg2 g4 24.Rh1 Qh5 25.Rxh3 Qxh3+ 26.Kg1 Rf8 27.Ng2 Be5 28.Nh4 Rxf2 29.Qxf2 Bxg3 30.Qc2 Qxh4 31.Rf1 Qg5 32.Kg2 Be5 33.Qf2 Bf6 34.Qf4 Qxf4 35.Rxf4 Kg7 36.Bd3 h5 37.Bf5 Be5 38.Rf2 Bxf5 39.Rxf5 Kg6 40.Rf2 h4 41.Re2 h3+ 42.Kg1 Kf5 43.Kf1 g3 44.Kg1 Kf4 45.Re1 Kf3 46.Rf1+ Ke4 47.Rd1 Bf4 48.Rd4+ Kf3 0-1"
    },
    {
      id: "owen-mongredien-1862",
      white: "Owen, John",
      black: "Mongredien, Augustus",
      event: "London mt",
      site: "London",
      year: 1862,
      date: "1862.??.??",
      result: "1/2-1/2",
      eco: "B06",
      pgn: "[Event \"London mt\"]\n[Site \"London\"]\n[Date \"1862.??.??\"]\n[Round \"?\"]\n[White \"Owen, John\"]\n[Black \"Mongredien, Augustus\"]\n[Result \"1/2-1/2\"]\n[ECO \"B06\"]\n\n1.e4 g6 2.d4 Bg7 3.Nf3 b6 4.Bd3 e6 5.c3 Bb7 6.Be3 d6 7.Nbd2 Ne7 8.O-O O-O 9.Qe2 Qd7 10.Ng5 f6 11.Nh3 f5 12.f3 e5 13.dxe5 Bxe5 14.Bh6 Bg7 15.Bc4+ d5 16.Bxg7 Kxg7 17.exd5 Bxd5 18.Qe5+ Kg8 19.Nf4 Bxc4 20.Nxc4 Nbc6 21.Qb5 Rf6 22.Rad1 Qe8 23.Ne5 a6 24.Nd5 Re6 25.Nxe7+ Qxe7 26.Qd5 Qc5+ 27.Qxc5 bxc5 28.Nxc6 Rxc6 29.Rd7 Re8 30.Rfd1 Ree6 31.Kf2 Red6 32.R1xd6 Rxd6 33.Re7 Rd2+ 34.Re2 Rd6 35.Ke1 Kf7 36.Re5 Re6 37.Rxe6 Kxe6 38.Kd2 c4 39.Ke3 Ke5 40.f4+ Kd5 41.b4 c5 42.a4 Kc6 1/2-1/2"
    }
  ])
});
