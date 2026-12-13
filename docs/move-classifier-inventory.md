# Open-source chess move classifier inventory

Checked 2026-12-12. Companion to [external-reviewer-benchmark.md](external-reviewer-benchmark.md).
Machine-readable copy: [move-classifier-inventory.json](move-classifier-inventory.json).

## Result

I screened 1,193 public GitHub repositories with 18 repository searches. 987 had a README that I could read.
Search terms: chess review, chess analysis, move classification, chess brilliant, chess annotator,
chess game review, chess blunder, move quality chess, chess accuracy, chess coach, chess PGN analysis,
chess annotate, chess game analyzer, chess mistakes, chess move grading, chess win probability,
"game review" chess, stockfish analysis.
153 licensed projects label chess moves by quality and are not OpenChessCoach. 148 of them are new:
5 were already in the earlier report.

A second pass screened 1,127 more licensed repositories and audited the 500 strongest
candidates: [move-classifier-inventory-500.md](move-classifier-inventory-500.md). It found 21
single-threshold rules and no new full ladder.

| Measure | Count |
| --- | --- |
| Licensed projects that label moves | 153 |
| New since the earlier report | 148 |
| Name the core Chess.com set (Brilliant, Best, Inaccuracy, Mistake, Blunder) | 65 |
| Give a numeric cut in the README (marked † below) | 28 |
| Use win chance only | 16 |
| Use centipawn loss only | 38 |
| Use both | 24 |
| Use neither | 75 |
| Mention an LLM | 50 |
| Mention a neural or ML model | 27 |

Licenses: MIT 77, GPL-3.0 62, AGPL-3.0 9,
Apache-2.0 3, CC0-1.0 1, GPL-2.0 1.

## How a project got in

A project is in the list when all of these are true:

1. It is a public GitHub repository.
2. GitHub detects an open-source licence. Repositories with no licence are out, because
   "public" alone does not give the right to reuse the code.
3. The README names at least three move-quality labels, or says that it classifies or
   grades moves.
4. It classifies move quality. Engines, board detectors, cheat detectors, opening trainers,
   Chess.com client patches, sound packs and non-chess projects are out.

I did not build or run these projects. The check is the README, not the code. A README can
overstate what the code does. The evidence snippet for each row is in the JSON file.

## What the 153 show

- **Most are one method.** They run Stockfish, convert the evaluation to a win chance or a
  centipawn loss, and cut that number into labels. The 2/5/10/20 win% ladder from Lichess is
  the most common published cut.
- **Only 28 publish a number in the README.** For the other 125, you must read
  the source to learn the cut. A list of 153 projects is not a list of 153 methods.
- **The core label set is common, the special rules are not.** 65 projects name Brilliant,
  Best, Inaccuracy, Mistake and Blunder. Very few say how they detect a sacrifice (Brilliant),
  a missed win (Miss), a book move, or a forced move.
- **LLM text is not a classifier.** 50 projects mention an LLM. In most, Stockfish makes the
  label and the LLM writes the explanation.
- **Most are small.** 140 of 153 have fewer than 10 stars. Many are recent solo projects or
  generated clones.

## Rule families

| Family | Examples | Cut | Licence | Tested on our corpus |
| --- | --- | --- | --- | --- |
| Lichess win% ladder | chess-review, Chesskit, whatsthisposition, MoveLens, T-Julsgaard/Chess-Review | 2 / 5 / 10 / 20 win% points | GPL-3.0, AGPL-3.0, MIT | Yes: 82.8% exact, error F1 0.943 |
| WintrChess expected points | WintrCat/wintrchess | 0.045 / 0.08 / 0.12 / 0.22 | GPL-3.0 | Yes: 68.1% exact |
| Lichess site bands | lichess-org/lila | 5 / 10 / 15 | AGPL-3.0 | Yes: 67.3% exact |
| Centipawn-loss ladder | Flow-25/Game-Review, CARA, many clones | 10 / 25 / 50 / 100 / 300 cp | none, GPL-3.0 | No |
| Chess.com special labels | Chesskit, patzer, MoveLens, whatsthisposition | label set plus Brilliant/Great/Miss/Book | mixed | Partial: special labels not tested |
| Neural move grading | Maia-based and CNN projects | learned score | mixed | No |
| LLM explanation | many 2026 projects | label from Stockfish, text from LLM | mixed | No |

The earlier benchmark shows that the first three families are close to each other
and that the app's `chesscom` profile has the best error F1 on the 52-game corpus.

### Published rules worth reading

These four give enough detail to reimplement or test the rule. They are not four copies of
the same ladder.

| Project | Licence | Published rule |
| --- | --- | --- |
| [SikamikanikoBG/patzer](https://github.com/SikamikanikoBG/patzer) | MIT | Lichess win% drop with a centipawn guard: Excellent <2 and <50 cp, Good <5 and <100 cp, Inaccuracy <10, Mistake <20, Blunder ≥20. Brilliant = top move that leaves at least a minor piece en prise by static exchange, in a position that is not already winning, and the engine line does not win the material back; Great = top move with second best ≥200 cp worse, or a move that lifts a lost position to equal; Miss = error that throws away a win or mate. |
| [MiraBellierr/chess-review](https://github.com/MiraBellierr/chess-review) | GPL-3.0 | Win-point cuts 2 / 4 / 8 / 16, not 2 / 5 / 10 / 20. Brilliant = top move, ≥100 cp material given, 8–85% win chance before. Great = top move, ≥12 win points better than the second move, ≤92% before. Miss = ≥62% before and ≤50% after, or a missed mate. |
| [DeveloperAssist/chess](https://github.com/DeveloperAssist/chess) | MIT | Expected-point loss 0.02 / 0.05 / 0.10 / 0.20 on the Lichess sigmoid. A large drop from a winning position is a missed chance, not a blunder. |
| [ksysoev/chess-review](https://github.com/ksysoev/chess-review) | GPL-2.0 | Centipawn loss: Excellent 0–10, Good 11–25, Inaccuracy 26–100, Mistake 101–300, Blunder >300, Miss = missed forced mate. A Go library with tests. |

## The 153 projects

Sorted by GitHub stars on 2026-12-12. † means the README gives a numeric cut.
Label codes: BR Brilliant, GR Great, BE Best, EX Excellent, GO Good, BO Book,
IN Inaccuracy, MI Mistake, MS Miss, BL Blunder, FO Forced.

| # | Project | Stars | Language | Licence | Label words | README signal |
| ---: | --- | ---: | --- | --- | --- | --- |
| 1 | [GuillaumeSD/Chesskit](https://github.com/GuillaumeSD/Chesskit) | 452 | TypeScript | AGPL-3.0 | BR GR GO MI BL | not stated |
| 2 | [SikamikanikoBG/patzer](https://github.com/SikamikanikoBG/patzer) | 94 | TypeScript | MIT | all 11 | win% + CP + LLM † |
| 3 | [LinkAnJarad/OpenChess-Insights](https://github.com/LinkAnJarad/OpenChess-Insights) | 71 | Jupyter Notebook | MIT | BR EX GO MI BL | not stated |
| 4 | [Chess-analysis-mcp/tintins-chess-analysis](https://github.com/Chess-analysis-mcp/tintins-chess-analysis) | 65 | Python | MIT | BE MI MS BL FO | not stated + LLM |
| 5 | [LabinatorSolutions/boldchess-web-app](https://github.com/LabinatorSolutions/boldchess-web-app) | 46 | JavaScript | AGPL-3.0 | BE EX GO BO IN MI MS BL | not stated |
| 6 | [Dash1971/maia-chess-android](https://github.com/Dash1971/maia-chess-android) | 46 | Dart | AGPL-3.0 | BR BE MS | not stated + ML |
| 7 | [imutkarsht/Chess_analyzer](https://github.com/imutkarsht/Chess_analyzer) | 43 | Python | GPL-3.0 | BR BE BO MS | not stated + LLM |
| 8 | [luisrivasnoriega/Obsidian-Chess-Studio](https://github.com/luisrivasnoriega/Obsidian-Chess-Studio) | 34 | TypeScript | GPL-3.0 | BE BO IN MI MS BL | CP loss |
| 9 | [T-Julsgaard/Chess-Review](https://github.com/T-Julsgaard/Chess-Review) | 32 | JavaScript | GPL-3.0 | BR BE BO BL FO | not stated |
| 10 | [flawchess/flawchess](https://github.com/flawchess/flawchess) | 22 | Python | AGPL-3.0 | BE GO BO MI MS BL | not stated + ML + LLM |
| 11 | [wdjoyner/chess](https://github.com/wdjoyner/chess) | 20 | Python | MIT | BR BL | CP loss † |
| 12 | [jupiutrera/open-chess](https://github.com/jupiutrera/open-chess) | 18 | TypeScript | GPL-3.0 | all 11 | win% † |
| 13 | [cooper-ross/centichess](https://github.com/cooper-ross/centichess) | 13 | JavaScript | CC0-1.0 | EX GO IN MI BL | not stated |
| 14 | [ber4444/compose-multiplatform-chess](https://github.com/ber4444/compose-multiplatform-chess) | 9 | Kotlin | GPL-3.0 | BE EX GO BO IN MI MS BL FO | CP loss + LLM † |
| 15 | [bleongcw/Arrakis_Engine](https://github.com/bleongcw/Arrakis_Engine) | 8 | Python | AGPL-3.0 | GR BE EX GO BO IN MI MS BL | win% + CP + LLM † |
| 16 | [SuenoOcho/Insight8x8](https://github.com/SuenoOcho/Insight8x8) | 8 | Python | GPL-3.0 | BE BO MI | CP loss + LLM |
| 17 | [acunli/whatsthisposition](https://github.com/acunli/whatsthisposition) | 7 | TypeScript | GPL-3.0 | all 11 | not stated |
| 18 | [khhizr007/knightreview](https://github.com/khhizr007/knightreview) | 7 | Rust | GPL-3.0 | all 11 | win% + CP + ML † |
| 19 | [CORDOC-LLC/ChessCoach](https://github.com/CORDOC-LLC/ChessCoach) | 7 | Swift | GPL-3.0 | BE GO IN | not stated + LLM |
| 20 | [nizomiddindev/Chess.com-game-analyzer](https://github.com/nizomiddindev/Chess.com-game-analyzer) | 6 | TypeScript | GPL-3.0 | BR GR BE EX GO BO IN MI MS BL | win% + CP |
| 21 | [wdjoyner/chess-animator](https://github.com/wdjoyner/chess-animator) | 6 | Python | MIT | BR BO BL | CP loss † |
| 22 | [vkas-h/ChessMate](https://github.com/vkas-h/ChessMate) | 6 | TypeScript | GPL-3.0 | BR BE EX IN MI BL | not stated |
| 23 | [AnubhavChoudhery/EZ-Chess](https://github.com/AnubhavChoudhery/EZ-Chess) | 6 | Python | MIT | GR BE EX GO MS | not stated + LLM |
| 24 | [Mnehmos/chess-vision-studio](https://github.com/Mnehmos/chess-vision-studio) | 6 | TypeScript | MIT | GR BE GO BO MI MS BL | CP loss + LLM |
| 25 | [parkseokjune/chess-coach-mcp](https://github.com/parkseokjune/chess-coach-mcp) | 5 | Python | MIT | BE GO IN MI MS BL FO | win% + CP + LLM |
| 26 | [maiorikizu/chess-game-review](https://github.com/maiorikizu/chess-game-review) | 5 | HTML | MIT | BO IN MS BL | not stated + LLM |
| 27 | [xheisenbugx/GrandMentor](https://github.com/xheisenbugx/GrandMentor) | 5 | Kotlin | GPL-3.0 | BR GR BE EX GO BO IN MI MS BL | not stated + LLM |
| 28 | [lekhanpro/chess-post-game-analyst](https://github.com/lekhanpro/chess-post-game-analyst) | 5 | Python | MIT | BR GO MI MS BL | not stated |
| 29 | [jackstroup/AI-Chess-Arena](https://github.com/jackstroup/AI-Chess-Arena) | 5 | Python | MIT | BR BL FO | not stated + LLM |
| 30 | [jcabiles/chess-coach](https://github.com/jcabiles/chess-coach) | 4 | Python | MIT | GR BE GO BO IN MI MS BL | not stated + ML + LLM |
| 31 | [Amayyas/ChessTrainer](https://github.com/Amayyas/ChessTrainer) | 4 | TypeScript | AGPL-3.0 | BE BO MS BL | CP loss |
| 32 | [s4mstruthers/Lucidfish](https://github.com/s4mstruthers/Lucidfish) | 4 | Python | AGPL-3.0 | BR BE GO BO IN MI MS BL FO | win% + CP + ML + LLM |
| 33 | [H0NEYP0T-466/ChessReviewEngine](https://github.com/H0NEYP0T-466/ChessReviewEngine) | 3 | Python | MIT | BR GR BE EX GO BO IN MI MS BL | CP loss † |
| 34 | [RJurjevic/ChessAnalysis](https://github.com/RJurjevic/ChessAnalysis) | 3 | C# | GPL-3.0 | GR BE EX GO MI BL FO | CP loss † |
| 35 | [Yosef-Adel/learnharness-chess-coach](https://github.com/Yosef-Adel/learnharness-chess-coach) | 3 | TypeScript | MIT | GR BE IN MI BL FO | win% + LLM |
| 36 | [Buddycoo/chess-analyser](https://github.com/Buddycoo/chess-analyser) | 3 | Python | MIT | BR GR BE EX GO BO IN MI MS BL | win% |
| 37 | [Verisonder/SonderChess](https://github.com/Verisonder/SonderChess) | 3 | Kotlin | GPL-3.0 | BR GR BE EX GO BO IN MI MS BL | not stated |
| 38 | [aminghuf/chesspirit](https://github.com/aminghuf/chesspirit) | 3 | TypeScript | MIT | all 11 | win% + CP + LLM † |
| 39 | [quadrismegistus/botvinnik](https://github.com/quadrismegistus/botvinnik) | 3 | Dart | GPL-3.0 | BR BE BO MI MS BL | not stated + ML + LLM |
| 40 | [andrewnakas/ChessGpt](https://github.com/andrewnakas/ChessGpt) | 3 | Rust | AGPL-3.0 | BE EX BO IN MI MS BL | not stated + LLM |
| 41 | [rashidmya/ChessMenthol](https://github.com/rashidmya/ChessMenthol) | 3 | TypeScript | GPL-3.0 | BR GR BE EX GO BO IN MI MS BL | not stated |
| 42 | [hong4rc/chee](https://github.com/hong4rc/chee) | 3 | JavaScript | GPL-3.0 | BR BE EX GO BO IN MI BL | not stated |
| 43 | [vaibhv19/Check-Mate-Analyse](https://github.com/vaibhv19/Check-Mate-Analyse) | 3 | TypeScript | MIT | BE EX GO BO IN MI BL FO | CP loss |
| 44 | [StephenB1988/chess-tools](https://github.com/StephenB1988/chess-tools) | 2 | Python | MIT | BE GO BO IN MI MS BL | win% + CP † |
| 45 | [Barabosik/chess-analyzer](https://github.com/Barabosik/chess-analyzer) | 2 | JavaScript | GPL-3.0 | BR GR BE GO BO IN MI MS BL | not stated |
| 46 | [rajutkarsh07/EloInsight](https://github.com/rajutkarsh07/EloInsight) | 2 | TypeScript | MIT | BR BE EX MI MS BL | win% + CP |
| 47 | [LiMeR4iK/chess-analysis](https://github.com/LiMeR4iK/chess-analysis) | 2 | Python | MIT | BR GR BE EX GO BO IN MI MS BL | CP loss |
| 48 | [akoQassym/grandmaster-ai](https://github.com/akoQassym/grandmaster-ai) | 2 | TypeScript | MIT | BE MI BL | not stated + LLM |
| 49 | [vincvloo/Chess-Mistake-Coach](https://github.com/vincvloo/Chess-Mistake-Coach) | 2 | Python | MIT | BE MI MS | CP loss + ML |
| 50 | [SanjayMarathi/MoveLens](https://github.com/SanjayMarathi/MoveLens) | 2 | Python | MIT | all 11 | win% + CP + ML |
| 51 | [FlameFirelife/ChessAsh](https://github.com/FlameFirelife/ChessAsh) | 2 | Rust | GPL-3.0 | BE MI MS | not stated |
| 52 | [kobartem/chess-review-bot](https://github.com/kobartem/chess-review-bot) | 2 | Python | MIT | BR BE IN MI MS BL | win% |
| 53 | [ThuyTran735/MeowlChess](https://github.com/ThuyTran735/MeowlChess) | 2 | JavaScript | GPL-3.0 | all 11 | not stated † |
| 54 | [saber-88/zugfish](https://github.com/saber-88/zugfish) | 2 | C++ | MIT | all 11 | win% + CP † |
| 55 | [pankaj9088/-Chess](https://github.com/pankaj9088/-Chess) | 2 | JavaScript | MIT | BE GO IN MI BL | win% + CP |
| 56 | [qyxa123/chess-analysis-pro](https://github.com/qyxa123/chess-analysis-pro) | 2 | TypeScript | MIT | BR GR BE EX GO BO IN MI MS BL | not stated |
| 57 | [M7neeb/courseify](https://github.com/M7neeb/courseify) | 2 | TypeScript | MIT | BR BE MI MS BL | not stated |
| 58 | [jhd3197/Torre](https://github.com/jhd3197/Torre) | 2 | TypeScript | GPL-3.0 | BR GR BE EX GO BO IN MI MS BL | win% + CP + LLM |
| 59 | [mworkman214/theo](https://github.com/mworkman214/theo) | 2 | Python | MIT | BE MS BL | not stated |
| 60 | [GabnatTM/Chess-local-app-for-Kobo-Libra-Colour](https://github.com/GabnatTM/Chess-local-app-for-Kobo-Libra-Colour) | 2 | Lua | GPL-3.0 | BR GR BE EX GO BO IN MI MS BL | not stated + ML |
| 61 | [m-allakov/chess-coach](https://github.com/m-allakov/chess-coach) | 2 | Python | MIT | BR BE BO IN MI MS BL FO | CP loss + LLM |
| 62 | [Mohamed-Rabie20/chess-coach](https://github.com/Mohamed-Rabie20/chess-coach) | 2 | JavaScript | GPL-3.0 | BR GR BE EX GO BO IN MI MS BL | not stated |
| 63 | [UltronTheAI/Chess-Coach](https://github.com/UltronTheAI/Chess-Coach) | 2 | C++ | MIT | BE EX GO MI MS BL | not stated |
| 64 | [Bobain/chess-self-coach](https://github.com/Bobain/chess-self-coach) | 2 | Python | MIT | BE IN MI MS BL | CP loss |
| 65 | [JunENSAI/ChessGraph-MCP](https://github.com/JunENSAI/ChessGraph-MCP) | 2 | Python | MIT | BE EX BO MI MS BL | CP loss + LLM † |
| 66 | [simonkuhn-eng/Personal_Chess_Analyzer](https://github.com/simonkuhn-eng/Personal_Chess_Analyzer) | 2 | TypeScript | GPL-3.0 | BE BO MI MS BL | not stated |
| 67 | [nandinitiw/morphy](https://github.com/nandinitiw/morphy) | 2 | Python | MIT | BE MI MS BL | CP loss + LLM † |
| 68 | [bismicc/chessassist](https://github.com/bismicc/chessassist) | 2 | TypeScript | MIT | BR GR BE GO BO MI BL | not stated + LLM |
| 69 | [sarok-exe/FinalRank](https://github.com/sarok-exe/FinalRank) | 2 | TypeScript | Apache-2.0 | all 11 | not stated + LLM |
| 70 | [Sandhyaa-a/Kaggle_main_Project](https://github.com/Sandhyaa-a/Kaggle_main_Project) | 2 | Python | GPL-3.0 | BE EX GO IN MI BL | CP loss + LLM |
| 71 | [imrajyavardhan12/chess-review](https://github.com/imrajyavardhan12/chess-review) | 1 | TypeScript | GPL-3.0 | BR GR BE EX GO BO IN MI MS BL | CP loss |
| 72 | [fahad-96/chessYes](https://github.com/fahad-96/chessYes) | 1 | TypeScript | GPL-3.0 | all 11 | not stated |
| 73 | [quangshuynh/chessed](https://github.com/quangshuynh/chessed) | 1 | TypeScript | MIT | BE GO IN MI MS BL | win% + CP |
| 74 | [NiravRVaghasiya/chess-analysis-engine](https://github.com/NiravRVaghasiya/chess-analysis-engine) | 1 | Python | MIT | BR BE GO IN MI BL FO | win% + CP + ML + LLM † |
| 75 | [corentinjc/chess-game-review](https://github.com/corentinjc/chess-game-review) | 1 | TypeScript | GPL-3.0 | BR GR BE BO MI MS BL | win% + LLM |
| 76 | [ihtishamm/hindsight](https://github.com/ihtishamm/hindsight) | 1 | TypeScript | GPL-3.0 | all 11 | win% |
| 77 | [Kukzze/next-move](https://github.com/Kukzze/next-move) | 1 | JavaScript | GPL-3.0 | BE IN MI BL | not stated |
| 78 | [Sahas-armal/chess](https://github.com/Sahas-armal/chess) | 1 | Python | MIT | BR EX GO MI BL | not stated |
| 79 | [ExxDreamerCode/DeepSight](https://github.com/ExxDreamerCode/DeepSight) | 1 | Python | MIT | all 11 | CP loss + ML |
| 80 | [NaavyaV/Chess-Game-Analyzer](https://github.com/NaavyaV/Chess-Game-Analyzer) | 1 | JavaScript | MIT | BR GR BE EX BO MS BL | CP loss |
| 81 | [latvianization/chess-iq](https://github.com/latvianization/chess-iq) | 1 | JavaScript | MIT | all 11 | win% + CP † |
| 82 | [Chaganti-Reddy/pawnlens](https://github.com/Chaganti-Reddy/pawnlens) | 1 | JavaScript | GPL-3.0 | BE BO MI BL | not stated + LLM |
| 83 | [VatsaSatyam3/blunderchess](https://github.com/VatsaSatyam3/blunderchess) | 1 | Python | MIT | BE GO BO MI MS BL FO | not stated + ML + LLM † |
| 84 | [NolanKisser/ChessCoach](https://github.com/NolanKisser/ChessCoach) | 1 | Python | MIT | BE IN MI MS BL | CP loss + LLM |
| 85 | [franverona/blitzr](https://github.com/franverona/blitzr) | 1 | TypeScript | MIT | BE GO BO MS BL FO | CP loss |
| 86 | [HamzaKhan-Cyber/Ai-Chess-Assistant](https://github.com/HamzaKhan-Cyber/Ai-Chess-Assistant) | 1 | TypeScript | MIT | BR GR BE EX GO BO | win% + CP |
| 87 | [PrestonYadegar/chess-coach](https://github.com/PrestonYadegar/chess-coach) | 1 | TypeScript | MIT | BE GO BO IN MI BL | not stated + LLM |
| 88 | [MIC986/Chess-Review](https://github.com/MIC986/Chess-Review) | 1 | JavaScript | Apache-2.0 | BR GR BE EX GO BO IN MI MS BL | not stated + ML |
| 89 | [ksysoev/chess-review](https://github.com/ksysoev/chess-review) | 1 | Go | GPL-2.0 | BE EX GO IN MI MS BL FO | CP loss † |
| 90 | [ritstar/chess-game-review](https://github.com/ritstar/chess-game-review) | 1 | TypeScript | GPL-3.0 | all 11 | win% |
| 91 | [M2Max/chess-analysis](https://github.com/M2Max/chess-analysis) | 1 | TypeScript | MIT | all 11 | not stated |
| 92 | [shane2924-dev/Chess-review-bot](https://github.com/shane2924-dev/Chess-review-bot) | 1 | HTML | GPL-3.0 | BR GR BE MI MS BL | not stated + LLM |
| 93 | [Enigmancrack/chess-coach-ui](https://github.com/Enigmancrack/chess-coach-ui) | 1 | Python | GPL-3.0 | BR GR BE GO BO IN MI MS BL | CP loss |
| 94 | [edison16a/duo-chess](https://github.com/edison16a/duo-chess) | 1 | TypeScript | MIT | BR GR BE EX GO BO IN MI BL FO | not stated |
| 95 | [faraz-35/chess-engine](https://github.com/faraz-35/chess-engine) | 1 | TypeScript | MIT | BE EX GO IN MI MS BL FO | not stated + ML + LLM |
| 96 | [zeeshanejaz786/road-to-gm](https://github.com/zeeshanejaz786/road-to-gm) | 1 | JavaScript | MIT | BE EX GO BO IN MI BL FO | CP loss |
| 97 | [JohnnyFoulds/pawnbook](https://github.com/JohnnyFoulds/pawnbook) | 1 | JavaScript | MIT | BE BO MI BL | not stated + ML |
| 98 | [Kishan306/chess-sensei](https://github.com/Kishan306/chess-sensei) | 1 | Python | GPL-3.0 | BE EX GO BO IN MI MS BL FO | win% + LLM |
| 99 | [saad-rafeque/chess-coach](https://github.com/saad-rafeque/chess-coach) | 1 | Dart | GPL-3.0 | BE MI MS | not stated + ML + LLM |
| 100 | [klemen-r/plyback](https://github.com/klemen-r/plyback) | 1 | Rust | GPL-3.0 | MI | win% |
| 101 | [LucioTD/mimic](https://github.com/LucioTD/mimic) | 1 | Python | AGPL-3.0 | BE GO BO IN MI BL | CP loss + ML |
| 102 | [Simpledog1/ply-chess](https://github.com/Simpledog1/ply-chess) | 1 | Dart | MIT | BR BE EX GO IN MI MS BL FO | win% |
| 103 | [TheShadowNinjaGMD/Chess-Analysis-Extension](https://github.com/TheShadowNinjaGMD/Chess-Analysis-Extension) | 1 | JavaScript | MIT | BR GR BE IN MI MS BL | not stated |
| 104 | [Abhiraj-Tulsyan/eighth-rank](https://github.com/Abhiraj-Tulsyan/eighth-rank) | 1 | TypeScript | GPL-3.0 | BE EX GO IN MI MS BL | win% + ML |
| 105 | [atefmo-1/prophylaxis](https://github.com/atefmo-1/prophylaxis) | 1 | TypeScript | GPL-3.0 | BR GR BE BO MI MS BL | not stated + ML + LLM |
| 106 | [oss-aryanroy/ChessItOut](https://github.com/oss-aryanroy/ChessItOut) | 1 | Rust | MIT | BE EX GO BO IN MI MS BL | not stated |
| 107 | [KadminVN/PGN-Editor](https://github.com/KadminVN/PGN-Editor) | 1 | JavaScript | MIT | BR GR BE EX GO BO IN MI MS BL | not stated |
| 108 | [adibbanyasad-create/OpenChessLab](https://github.com/adibbanyasad-create/OpenChessLab) | 1 | TypeScript | MIT | MI BL | CP loss + ML |
| 109 | [codewithpb11/Alpha-Bot](https://github.com/codewithpb11/Alpha-Bot) | 1 | JavaScript | GPL-3.0 | BR GR BE EX GO BO IN MI MS BL | not stated + LLM |
| 110 | [404Nick/chess-studio](https://github.com/404Nick/chess-studio) | 1 | TypeScript | MIT | all 11 | win% + CP |
| 111 | [Manikandaprabu99/aftercheck](https://github.com/Manikandaprabu99/aftercheck) | 1 | Kotlin | GPL-3.0 | BE EX GO BO IN MI MS BL FO | not stated |
| 112 | [botstelegram7-cmyk/serena-chess](https://github.com/botstelegram7-cmyk/serena-chess) | 1 | JavaScript | Apache-2.0 | all 11 | CP loss |
| 113 | [David-Raffo/Chessados](https://github.com/David-Raffo/Chessados) | 1 | Python | MIT | BE GO IN MI MS BL | not stated + ML |
| 114 | [katistix/lochess](https://github.com/katistix/lochess) | 1 | TypeScript | GPL-3.0 | BE EX GO IN MI MS BL | not stated |
| 115 | [MalikAhed/stockthink](https://github.com/MalikAhed/stockthink) | 1 | JavaScript | GPL-3.0 | BR GR GO BO MS BL FO | CP loss + LLM † |
| 116 | [sinsinan/knightlens](https://github.com/sinsinan/knightlens) | 1 | TypeScript | GPL-3.0 | BE IN MI MS BL | not stated + LLM |
| 117 | [abhijeetadarsh/chess](https://github.com/abhijeetadarsh/chess) | 0 | TypeScript | MIT | BR GR BE GO IN MI BL | not stated |
| 118 | [Yuvraj-Mishra-99/ChessMate](https://github.com/Yuvraj-Mishra-99/ChessMate) | 0 | TypeScript | MIT | all 11 | win% + CP † |
| 119 | [MiraBellierr/chess-review](https://github.com/MiraBellierr/chess-review) | 0 | TypeScript | GPL-3.0 | all 11 | CP loss † |
| 120 | [laufish44/chess-insight](https://github.com/laufish44/chess-insight) | 0 | JavaScript | GPL-3.0 | all 11 | win% |
| 121 | [DanielTomaro13/ChessAnalysis](https://github.com/DanielTomaro13/ChessAnalysis) | 0 | JavaScript | MIT | BR GR BE EX GO BO IN MI MS BL | not stated |
| 122 | [marragiovanni/cga](https://github.com/marragiovanni/cga) | 0 | TypeScript | GPL-3.0 | BE GO BO IN MI BL | win% + CP |
| 123 | [Gabrielkaos/ChessAnalyzer](https://github.com/Gabrielkaos/ChessAnalyzer) | 0 | TypeScript | GPL-3.0 | BR GR BE EX GO BO IN MI MS BL | not stated |
| 124 | [StephanAkkerman/chess-game-analyzer](https://github.com/StephanAkkerman/chess-game-analyzer) | 0 | Python | MIT | BR GR BE GO BO MI MS BL | CP loss + LLM |
| 125 | [metravod/chess-analyst](https://github.com/metravod/chess-analyst) | 0 | Python | MIT | BR BE GO IN MI MS BL | not stated + LLM |
| 126 | [hermes2507/chess-trainer](https://github.com/hermes2507/chess-trainer) | 0 | JavaScript | MIT | BE BO MI MS BL FO | CP loss |
| 127 | [galfrevn/brillant](https://github.com/galfrevn/brillant) | 0 | Python | MIT | BR BE GO IN MI BL FO | not stated |
| 128 | [Yasukiii1/BrillianTChess](https://github.com/Yasukiii1/BrillianTChess) | 0 | JavaScript | GPL-3.0 | BR GR BE EX GO BO IN MI MS BL | not stated |
| 129 | [darkcris1/chess-analyzer](https://github.com/darkcris1/chess-analyzer) | 0 | Svelte | GPL-3.0 | BR GR BE EX GO BO IN MI MS BL | not stated |
| 130 | [skullbyte/chess-analyzer](https://github.com/skullbyte/chess-analyzer) | 0 | Rust | MIT | all 11 | not stated |
| 131 | [jayhanphoon/open-chess-review](https://github.com/jayhanphoon/open-chess-review) | 0 | TypeScript | MIT | BR GR BE EX GO IN MI MS BL | win% + CP + LLM |
| 132 | [elcann7/kibitz](https://github.com/elcann7/kibitz) | 0 | TypeScript | GPL-3.0 | all 11 | win% + CP † |
| 133 | [AbdullahAlmatrfi/Tirpo-s-Chess](https://github.com/AbdullahAlmatrfi/Tirpo-s-Chess) | 0 | TypeScript | GPL-3.0 | all 11 | not stated + ML |
| 134 | [AzizbekTolibov/free-chess-game-review](https://github.com/AzizbekTolibov/free-chess-game-review) | 0 | JavaScript | GPL-3.0 | all 11 | win% |
| 135 | [SadmanInAction/Recap64](https://github.com/SadmanInAction/Recap64) | 0 | TypeScript | GPL-3.0 | all 11 | win% |
| 136 | [EobardThawne2/BlunderBot](https://github.com/EobardThawne2/BlunderBot) | 0 | C++ | GPL-3.0 | GR BE BO BL FO | not stated + ML † |
| 137 | [DeveloperAssist/chess](https://github.com/DeveloperAssist/chess) | 0 | Python | MIT | BE EX GO BO IN MI MS BL | CP loss † |
| 138 | [palayax/Chess](https://github.com/palayax/Chess) | 0 | Kotlin | GPL-3.0 | BR GR BE BO MS BL FO | CP loss + ML |
| 139 | [Tasneem-Qureshi/chess-coach](https://github.com/Tasneem-Qureshi/chess-coach) | 0 | Kotlin | GPL-3.0 | BE EX GO IN MI MS BL | not stated |
| 140 | [oskarko/ChessTheoryExtension](https://github.com/oskarko/ChessTheoryExtension) | 0 | JavaScript | GPL-3.0 | BE EX GO BO IN MI MS BL FO | win% + CP † |
| 141 | [Fedetrain/chess-analyzer](https://github.com/Fedetrain/chess-analyzer) | 0 | Python | MIT | BE MS | CP loss |
| 142 | [AlanziM2/chess-coach-study](https://github.com/AlanziM2/chess-coach-study) | 0 | JavaScript | GPL-3.0 | BR GR BE GO BO IN MI MS BL | not stated |
| 143 | [bakirgdev/agent-chess](https://github.com/bakirgdev/agent-chess) | 0 | JavaScript | MIT | GR BE EX GO IN MI BL FO | CP loss + LLM |
| 144 | [Ekka-Barber/Chess-Play-Fun](https://github.com/Ekka-Barber/Chess-Play-Fun) | 0 | JavaScript | MIT | BR GR BE BO IN MI MS BL FO | not stated + ML + LLM |
| 145 | [OpenVibes/chess-ai](https://github.com/OpenVibes/chess-ai) | 0 | Swift | MIT | BE EX GO IN MI MS BL | not stated + LLM |
| 146 | [jprouhana/gambit](https://github.com/jprouhana/gambit) | 0 | Python | MIT | BE BO IN MI MS BL | not stated |
| 147 | [PriyanshKuniyal/chess-review](https://github.com/PriyanshKuniyal/chess-review) | 0 | JavaScript | GPL-3.0 | all 11 | win% + LLM |
| 148 | [sunshinehacks/chess-coach](https://github.com/sunshinehacks/chess-coach) | 0 | JavaScript | MIT | all 11 | win% + CP † |
| 149 | [dukemdiamond/rooky](https://github.com/dukemdiamond/rooky) | 0 | TypeScript | MIT | BR BE BO MI MS BL | win% + LLM |
| 150 | [808alex/chess-coach](https://github.com/808alex/chess-coach) | 0 | TypeScript | GPL-3.0 | BR GR BE EX GO IN MI MS BL | not stated |
| 151 | [neotennyson/grandmaster-lab](https://github.com/neotennyson/grandmaster-lab) | 0 | TypeScript | GPL-3.0 | BR GR BE EX GO BO IN MI BL FO | CP loss + ML |
| 152 | [Mariusfaitducode/ChessTrainerApp](https://github.com/Mariusfaitducode/ChessTrainerApp) | 0 | TypeScript | MIT | BE EX GO IN MI MS BL | not stated |
| 153 | [afrahali08-cloud/chess-engine-ai](https://github.com/afrahali08-cloud/chess-engine-ai) | 0 | Python | MIT | BE MS | CP loss + ML † |

## Licence use

- **MIT, Apache-2.0, CC0 (81 projects)** can be reused with attribution.
  Check the exact file, because some repositories mix licences.
- **GPL-3.0, GPL-2.0, AGPL-3.0 (72 projects)** need a clean-room
  implementation if the app stays non-GPL. The 2/5/10/20 thresholds are numbers, not code,
  so the app can use the same cuts without copying their source.

## Limits

- README-level check only. I did not compile or run these projects.
- Star counts and licences are from 2026-12-12. They can change.
- Some projects are demos, abandoned, or written with an AI assistant. Inclusion is not a
  quality mark.
- 125 projects do not publish their cut. To compare them, read their classifier source first.
- No result here is a per-move test against Chess.com. The earlier report tested the main
  2/5/10/20 family on 52 Chessigma-labelled games. [chesscom-review-benchmark.md](chesscom-review-benchmark.md)
  adds a per-game count check against 19 Chess.com Game Review games, whose PGNs carry 61 of 314 labels.
