import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowRight, CheckCircle2, ChevronRight, Cpu, RefreshCw, Shield } from 'lucide-react';
import { Board } from './Board.jsx';
import {
  BoardFrame,
  BoardPageLayout,
  BoardWorkspace,
  MetricTile,
  RailSection
} from './ui/Primitives.jsx';
import { THINKING_PROCESS_BANK } from '../data/advanced-drills-bank.js';
import {
  EVAL_SYMBOLS,
  cpToEvalSymbol,
  extractForcingMoves,
  flipFenTurn,
  formatEvalScore,
  listAllLegalMovesSorted,
  scoreEvalPrediction
} from '../utils/drill-engines.js';
import { ExplainMoreButton } from './ui/ExplainMoreButton.jsx';
import { analysisPositionPath, navigateToPath } from './drill-handoffs.js';
import { buildGroundedCommentary, buildProphylaxisHints, formatPvSan } from '../utils/grounded-commentary.js';
import { VideoLessonBand } from './EmbeddedVideoLesson.jsx';
import './study-drills.css';

function normalizeSanText(value) {
  return String(value || '').trim().replace(/[+#?!]+$/g, '').toLowerCase();
}

const STEPS = [
  { id: 1, label: '1. Prophylaxis' },
  { id: 2, label: '2. Forcing Moves' },
  { id: 3, label: '3. 3 Candidates' },
  { id: 4, label: '4. Evaluation' },
  { id: 5, label: 'Feedback' }
];

export function ThinkingProcessDrill({ onNavigate }) {
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState(1);
  const [showGuide, setShowGuide] = useState(false);

  // Step 1: Prophylaxis
  const [prophylaxisMove, setProphylaxisMove] = useState(null);
  const [prophylaxisFenAfter, setProphylaxisFenAfter] = useState('');
  const [prophylaxisVerdict, setProphylaxisVerdict] = useState(null);

  // Step 2: Forcing moves selected by user
  const [selectedForcing, setSelectedForcing] = useState([]);

  // Step 3: 1-3 candidate moves
  const [candidates, setCandidates] = useState([]);

  // Step 4: Eval per candidate + final chosen move
  const [candidateEvals, setCandidateEvals] = useState({});
  const [finalMove, setFinalMove] = useState(null);

  // Step 5: Stockfish feedback
  const [evaluating, setEvaluating] = useState(false);
  const [sfResults, setSfResults] = useState(null);
  const [boardRev, setBoardRev] = useState(0);
  const evalAbortRef = useRef(null);

  const pos = THINKING_PROCESS_BANK[index % THINKING_PROCESS_BANK.length];
  const flippedFen = useMemo(() => flipFenTurn(pos.fen), [pos.fen]);
  const forcingMoves = useMemo(() => extractForcingMoves(pos.fen), [pos.fen]);
  const allLegalMoves = useMemo(() => listAllLegalMovesSorted(pos.fen), [pos.fen]);
  const playerColor = useMemo(() => {
    try { return new Chess(pos.fen).turn(); } catch (_err) { return 'w'; }
  }, [pos.fen]);

  useEffect(() => () => { evalAbortRef.current?.abort(); }, []);

  const resetForPosition = (nextIndex) => {
    evalAbortRef.current?.abort();
    setIndex(nextIndex);
    setStep(1);
    setProphylaxisMove(null);
    setProphylaxisFenAfter('');
    setProphylaxisVerdict(null);
    setSelectedForcing([]);
    setCandidates([]);
    setCandidateEvals({});
    setFinalMove(null);
    setEvaluating(false);
    setSfResults(null);
    setBoardRev((r) => r + 1);
  };

  const handleProphylaxisBoardMove = (move, nextFen) => {
    if (step !== 1) return;
    setProphylaxisMove({ san: move.san, uci: `${move.from}${move.to}${move.promotion || ''}`, from: move.from, to: move.to });
    setProphylaxisFenAfter(nextFen);
    const uci = `${move.from}${move.to}${move.promotion || ''}`.toLowerCase();
    let forcing = [];
    try { forcing = extractForcingMoves(flippedFen); } catch (_err) { forcing = []; }
    const match = forcing.find((item) => String(item.uci).toLowerCase() === uci);
    setProphylaxisVerdict(match ? `forcing:${match.category}` : 'quiet');
  };

  const toggleForcing = (san) => {
    setSelectedForcing((prev) => (prev.includes(san) ? prev.filter((m) => m !== san) : [...prev, san]));
  };

  const toggleCandidate = (san) => {
    setCandidates((prev) => {
      if (prev.includes(san)) return prev.filter((m) => m !== san);
      if (prev.length >= 3) return [...prev.slice(1), san];
      return [...prev, san];
    });
  };

  const setEvalForCandidate = (san, sym) => {
    setCandidateEvals((prev) => ({ ...prev, [san]: sym }));
  };

  const handleFinalBoardMove = (move) => {
    if (step !== 4) return;
    setFinalMove({ san: move.san, uci: `${move.from}${move.to}${move.promotion || ''}` });
  };

  const preSubmitHints = useMemo(() => buildProphylaxisHints(pos), [pos]);

  const evaluateWithStockfish = () => {
    const chosenFinal = finalMove?.san || candidates[0] || pos.sfBestSan;
    const sfSym = cpToEvalSymbol(pos.sfEvalCp, pos.sfMate ?? null);
    const sfScore = formatEvalScore(pos.sfEvalCp, pos.sfMate ?? null);
    const pvSan = formatPvSan(pos.fen, pos.sfPvUci || []);
    let afterFen = '';
    let moveObj = null;
    try {
      const chess = new Chess(pos.fen);
      const played = chess.move(chosenFinal);
      if (played) {
        afterFen = chess.fen();
        moveObj = {
          color: played.color, san: played.san, piece: played.piece,
          captured: played.captured || null, to: played.to, promotion: played.promotion || null
        };
      }
    } catch (_err) { /* ignore unparsable candidate */ }
    const commentary = buildGroundedCommentary({
      fenBefore: pos.fen,
      fenAfter: afterFen,
      move: moveObj || { color: pos.playerColor, san: chosenFinal },
      evalAfter: pos.sfMate ? null : pos.sfEvalCp,
      mate: pos.sfMate ?? null,
      playerColor: pos.playerColor,
      themes: pos.themes || []
    });
    const candidateAccuracy = candidates.map((san) => ({ san, userSym: candidateEvals[san] || '=' }));
    setSfResults({
      userMove: { san: chosenFinal, predSym: candidateEvals[chosenFinal] || '=' },
      sfMove: { san: pos.sfBestSan, score: sfScore, symbol: sfSym },
      pvSan,
      matchesBest: chosenFinal === pos.sfBestSan,
      candidateAccuracy,
      commentary: commentary.detail
    });
    setEvaluating(false);
    setStep(5);
  };

  const allCandidatesRated = candidates.length > 0 && candidates.every((c) => Boolean(candidateEvals[c]));
  const activeBoardFen = step === 1 ? (prophylaxisFenAfter || flippedFen) : pos.fen;
  const boardInteractive = (step === 1 && !prophylaxisMove) || step === 4;

  return (
    <BoardPageLayout
      className="occ-drill-page"
      testId="thinking-process-drill"
      eyebrow={<><Shield size={13} aria-hidden="true" /> Thinking Process · Position {index + 1} / {THINKING_PROCESS_BANK.length}</>}
      title={pos.title}
      actions={
        <div className="occ-drill-head-actions">
          <button type="button" className="secondary compact" data-testid="tp-how-it-works" onClick={() => setShowGuide((g) => !g)}>
            {showGuide ? 'Hide Method' : 'How it works'}
          </button>
          <button
            type="button"
            className="secondary compact"
            data-testid="tp-next-pos"
            onClick={() => resetForPosition((index + 1) % THINKING_PROCESS_BANK.length)}
          >
            <RefreshCw size={14} aria-hidden="true" /> New Position
          </button>
        </div>
      }
    >
      {showGuide && (
        <div className="occ-drill-guide">
          <p>
            While strong players’ thinking process is often automatic, deliberate structure builds the habit. This drill trains the two core principles: <strong>Prophylaxis</strong> (predicting what your opponent would play if they moved again) and <strong>Forcing Moves First</strong> (checks, captures, and threats in priority order), followed by selecting 1–3 candidate moves, predicting their evaluation, and comparing against Stockfish.
          </p>
        </div>
      )}

      <ol className="occ-stepper" aria-label="Thinking process steps">
        {STEPS.map((s) => (
          <li
            key={s.id}
            className={`occ-step-pill${step === s.id ? ' is-active' : ''}${step > s.id ? ' is-done' : ''}`}
            aria-current={step === s.id ? 'step' : undefined}
          >
            {s.label}
          </li>
        ))}
      </ol>

      <BoardWorkspace
        boardLabel="Prophylaxis thinking process board"
        railLabel="Thinking process steps and feedback"
        board={
          <BoardFrame className="occ-drill-board-frame">
            <Board
              key={`${pos.id}-${step}-${boardRev}`}
              fen={activeBoardFen}
              orientation={playerColor}
              interactive={boardInteractive}
              onMove={step === 1 ? handleProphylaxisBoardMove : step === 4 ? handleFinalBoardMove : undefined}
              bestMove={step === 5 ? pos.sfBestUci : undefined}
              timelineMove={step === 1 && prophylaxisMove ? { from: prophylaxisMove.from, to: prophylaxisMove.to } : undefined}
            />
          </BoardFrame>
        }
        rail={
          <RailSection className="occ-drill-panel">
          {step === 1 && (
            <div className="occ-tp-step" data-testid="tp-step-1">
              <span className="eyebrow">Step 1 · Prophylaxis</span>
              <h2>Predict opponent’s idea</h2>
              <p>
                Your opponent’s last move was <strong>{pos.lastMoveSan}</strong>. If they could move again, what do you think would be their best move? Execute that move directly on the board.
              </p>
              <div className="occ-tp-callout" data-testid="tp-hints">
                <div>
                  <strong>What to check</strong>
                  <ul className="occ-eval-hint-list">
                    {preSubmitHints.map((hint) => <li key={hint}>{hint}</li>)}
                  </ul>
                </div>
              </div>
              {prophylaxisMove ? (
                String(prophylaxisVerdict || '').startsWith('forcing:') ? (
                  <div className="occ-tp-callout is-mint" data-testid="tp-step1-feedback">
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span><strong>Forcing reply found.</strong> {prophylaxisMove.san} is a {String(prophylaxisVerdict).split(':')[1]} in the reversed position. Use it to anticipate your opponent’s ideas.</span>
                  </div>
                ) : (
                  <div className="occ-tp-callout is-warn" data-testid="tp-step1-feedback">
                    <span><strong>{prophylaxisMove.san} is a legal move.</strong> It is not an immediate check, capture or direct threat in the reversed position. Compare it with the forcing replies you find.</span>
                  </div>
                )
              ) : (
                <div className="occ-tp-hint-box">
                  Move one of your <strong>{playerColor === 'w' ? 'Black' : 'White'}</strong> opponent’s pieces on the board to show their threat.
                </div>
              )}
              <div className="button-row">
                {prophylaxisMove && (
                  <button type="button" className="secondary compact" data-testid="tp-change-move" onClick={() => { setProphylaxisMove(null); setProphylaxisFenAfter(''); setProphylaxisVerdict(null); setBoardRev((r) => r + 1); }}>
                    Change Move
                  </button>
                )}
                <button
                  type="button"
                  className="primary compact"
                  data-testid="tp-to-step-2"
                  onClick={() => setStep(2)}
                >
                  {prophylaxisMove ? 'Proceed to Step 2' : 'Skip to Step 2'} <ChevronRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="occ-tp-step" data-testid="tp-step-2">
              <span className="eyebrow">Step 2 · Forcing Moves</span>
              <h2>Checks, Captures &amp; Threats</h2>
              <p>
                Quickly calculate through the forcing moves below (ordered checks → captures → threats), then click all forcing moves you think could be good.
              </p>
              <div className="occ-move-chip-grid" role="group" aria-label="Forcing moves">
                {forcingMoves.length ? forcingMoves.map((mv) => {
                  const picked = selectedForcing.includes(mv.san);
                  return (
                    <button
                      key={mv.uci}
                      type="button"
                      className={`occ-move-chip${picked ? ' is-selected' : ''} is-${mv.category}`}
                      aria-pressed={picked}
                      onClick={() => toggleForcing(mv.san)}
                    >
                      <strong>{mv.san}</strong>
                      <small>{mv.category}</small>
                    </button>
                  );
                }) : <p className="occ-drill-sub">No forcing moves exist in this quiet position — proceed to candidate selection.</p>}
              </div>
              <p className="occ-drill-sub" data-testid="tp-forcing-selected">
                {selectedForcing.length
                  ? `Selected: ${selectedForcing.join(', ')}`
                  : 'Select the forcing moves you want to consider, or proceed if none look forcing.'}
              </p>
              <div className="button-row">
                <button
                  type="button"
                  className="primary compact"
                  data-testid="tp-to-step-3"
                  onClick={() => setStep(3)}
                >
                  Proceed to Step 3 <ChevronRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="occ-tp-step" data-testid="tp-step-3">
              <span className="eyebrow">Step 3 · Three Candidate Moves ({candidates.length} / 3)</span>
              <h2>Pick 1 to 3 Candidate Moves</h2>
              <p>
                Have another look at the chessboard and decide on 1 to 3 candidate moves that you will calculate deeper. Forcing moves from Step 2 can be chosen too.
              </p>
              <div className="occ-move-chip-grid is-dense" role="group" aria-label="All legal candidate moves">
                {allLegalMoves.map((mv) => {
                  const picked = candidates.includes(mv.san);
                  const wasForcing = selectedForcing.includes(mv.san);
                  return (
                    <button
                      key={mv.uci}
                      type="button"
                      data-testid={`tp-cand-${mv.san}`}
                      className={`occ-move-chip${picked ? ' is-selected' : ''}${wasForcing ? ' is-flagged' : ''}`}
                      aria-pressed={picked}
                      onClick={() => toggleCandidate(mv.san)}
                    >
                      <strong>{mv.san}</strong>
                    </button>
                  );
                })}
              </div>
              <div className="button-row">
                <button
                  type="button"
                  className="primary compact"
                  data-testid="tp-to-step-4"
                  disabled={candidates.length === 0}
                  onClick={() => {
                    if (!finalMove && candidates[0]) setFinalMove({ san: candidates[0] });
                    setStep(4);
                  }}
                >
                  Proceed to Step 4 <ChevronRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="occ-tp-step" data-testid="tp-step-4">
              <span className="eyebrow">Step 4 · Evaluation &amp; Final Choice</span>
              <h2>Evaluate your candidates</h2>
              <p>
                Calculate your candidate move(s) deeply, click an evaluation symbol for each candidate below, and choose your final move (or play it on the board).
              </p>
              <div className="occ-tp-eval-list">
                {candidates.map((san) => (
                  <div className="occ-tp-eval-row" key={san}>
                    <div className="occ-tp-eval-head">
                      <strong>{san}</strong>
                      <button
                        type="button"
                        className={`occ-final-pick-btn${finalMove?.san === san ? ' is-active' : ''}`}
                        onClick={() => setFinalMove({ san })}
                      >
                        {finalMove?.san === san ? '✓ Final Move' : 'Pick as Final Move'}
                      </button>
                    </div>
                    <div className="occ-eval-symbol-row" role="group" aria-label={`Evaluation for ${san}`}>
                      {EVAL_SYMBOLS.map((item) => (
                        <button
                          key={item.symbol}
                          type="button"
                          title={item.label}
                          className={`occ-eval-btn${candidateEvals[san] === item.symbol ? ' is-active' : ''}`}
                          aria-pressed={candidateEvals[san] === item.symbol}
                          onClick={() => setEvalForCandidate(san, item.symbol)}
                        >
                          {item.symbol}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              {finalMove && (
                <div className="occ-tp-callout">
                  Selected final move: <strong>{finalMove.san}</strong>
                </div>
              )}
              <div className="button-row">
                <button
                  type="button"
                  className="primary compact"
                  data-testid="tp-submit-eval"
                  disabled={!allCandidatesRated}
                  onClick={evaluateWithStockfish}
                >
                  <Cpu size={15} aria-hidden="true" /> See Stockfish Feedback
                </button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="occ-tp-step" data-testid="tp-feedback">
              <span className="eyebrow">Stockfish Feedback</span>
              {evaluating || !sfResults ? (
                <p className="occ-drill-sub">Stockfish is evaluating your final move and candidates…</p>
              ) : (
                <>
                  <div className="occ-metric-grid occ-tp-compare-grid">
                    <MetricTile
                      inset
                      label="Your move"
                      value={sfResults.userMove.san}
                      sub={`Your symbol: ${sfResults.userMove.predSym}`}
                    />
                    <MetricTile
                      inset
                      tone="accent"
                      label="Stockfish 19 move"
                      value={sfResults.sfMove.san}
                      sub={`${sfResults.sfMove.score} (${sfResults.sfMove.symbol})`}
                    />
                  </div>

                  <div className="occ-tp-eval-compare">
                    <div>
                      <h3>Your Candidate Predictions</h3>
                      <ul>
                        {sfResults.candidateAccuracy.map((row) => (
                          <li key={`u-${row.san}`}>
                            <strong>{row.san}</strong> : <span className="occ-sym-badge">{row.userSym}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h3>Stockfish 19 Reference</h3>
                      <ul>
                        <li>
                          <strong>{sfResults.sfMove.san}</strong> : <span className="occ-sym-badge is-sf">{sfResults.sfMove.symbol}</span> <small>({sfResults.sfMove.score})</small>
                        </li>
                      </ul>
                      <p className="occ-drill-sub" data-testid="tp-pv"><strong>Top line:</strong> {sfResults.pvSan.length ? sfResults.pvSan.join(' ') : sfResults.sfMove.san}</p>
                      {!sfResults.matchesBest && <small>Stockfish 19 prefers {sfResults.sfMove.san} in this position.</small>}
                    </div>
                  </div>

                  <div className="occ-tp-callout" data-testid="tp-commentary">
                    <div>
                      <strong>Position facts:</strong> {sfResults.commentary}
                    </div>
                  </div>

                  <div className="button-row">
                    <ExplainMoreButton
                      compact
                      testId="explain-more-prophylaxis"
                      sheetTitle="Explain this position"
                      onNavigate={onNavigate}
                      context={{
                        fen: pos.fen,
                        playedMove: sfResults.userMove.san,
                        bestMove: sfResults.sfMove.san,
                        stockfishPv: sfResults.pvSan,
                        opening: `${pos.eco || ''} ${pos.title}`.trim(),
                        title: pos.title,
                        orientation: playerColor
                      }}
                    />
                    <button
                      type="button"
                      className="primary compact"
                      data-testid="tp-next-after-feedback"
                      onClick={() => resetForPosition((index + 1) % THINKING_PROCESS_BANK.length)}
                    >
                      Next Position <ArrowRight size={15} aria-hidden="true" />
                    </button>
                    {onNavigate && (
                      <button type="button" className="secondary compact" onClick={() => navigateToPath(analysisPositionPath({ fen: pos.fen, eco: pos.eco, opening: pos.title, title: pos.title }), onNavigate)}>
                        Open Analysis Board
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
          </RailSection>
        }
      />
      <VideoLessonBand placement="drill:prophylaxis" title="Prophylaxis and candidate moves" />
    </BoardPageLayout>
  );
}
