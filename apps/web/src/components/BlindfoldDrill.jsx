import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lightbulb, XCircle } from 'lucide-react';
import { Board } from './Board.jsx';
import {
  BoardFrame,
  BoardPageLayout,
  BoardWorkspace,
  MetricTile,
  RailSection
} from './ui/Primitives.jsx';
import { BLINDFOLD_DRILL_BANK } from '../data/advanced-drills-bank.js';
import { START_FEN } from '../state/library.js';
import { buildBlindfoldHint, buildGroundedCommentary } from '../utils/grounded-commentary.js';
import { VideoLessonBand } from './EmbeddedVideoLesson.jsx';
import './study-drills.css';

const PEEK_DURATION_MS = 1000;

function normalizeSan(text) {
  return String(text || '').trim().replace(/[+#?!]+$/g, '');
}

export function BlindfoldDrill() {
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [peekActive, setPeekActive] = useState(false);
  const [peeked, setPeeked] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [verdict, setVerdict] = useState(null); // null | { correct, played, assisted }
  const [stats, setStats] = useState({ solved: 0, attempts: 0, streak: 0 });
  const peekTimerRef = useRef(null);

  const ex = BLINDFOLD_DRILL_BANK[index % BLINDFOLD_DRILL_BANK.length];
  const baseFen = ex.baseFen || ex.startFen || START_FEN;

  const finalFen = useMemo(() => {
    const chess = new Chess();
    chess.loadPgn(ex.pgn);
    return chess.fen();
  }, [ex.pgn]);

  const legalSans = useMemo(() => {
    const chess = new Chess(finalFen);
    return chess.moves();
  }, [finalFen]);

  const hintText = useMemo(() => buildBlindfoldHint(ex), [ex]);

  const bestMoveResult = useMemo(() => {
    try {
      const chess = new Chess(finalFen);
      const move = chess.move({
        from: ex.bestUci.slice(0, 2),
        to: ex.bestUci.slice(2, 4),
        ...(ex.bestUci[4] ? { promotion: ex.bestUci[4] } : {})
      });
      if (!move) return null;
      return { move, fenAfter: chess.fen() };
    } catch (_error) {
      return null;
    }
  }, [finalFen, ex.bestUci]);

  const commentary = useMemo(() => buildGroundedCommentary({
    fenBefore: finalFen,
    fenAfter: bestMoveResult?.fenAfter || finalFen,
    move: bestMoveResult
      ? { color: bestMoveResult.move.color, san: bestMoveResult.move.san, piece: bestMoveResult.move.piece, captured: bestMoveResult.move.captured || null, to: bestMoveResult.move.to }
      : { color: ex.sideToMove, san: ex.bestSan, to: (ex.bestUci || '').slice(2, 4) },
    evalAfter: ex.bestMate ? null : ex.bestEvalCp,
    mate: ex.bestMate ?? null,
    playerColor: ex.sideToMove,
    themes: ex.themes || []
  }), [bestMoveResult, ex, finalFen]);

  const clearPeekTimer = () => {
    if (peekTimerRef.current !== null) {
      window.clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
  };

  const stopPeek = () => {
    clearPeekTimer();
    setPeekActive(false);
  };

  const startPeek = () => {
    if (verdict) return;
    clearPeekTimer();
    setPeeked(true);
    setPeekActive(true);
    peekTimerRef.current = window.setTimeout(() => {
      peekTimerRef.current = null;
      setPeekActive(false);
    }, PEEK_DURATION_MS);
  };

  useEffect(() => () => {
    clearPeekTimer();
  }, []);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!input.trim() || verdict) return;
    const cleaned = normalizeSan(input);
    const expected = normalizeSan(ex.bestSan);
    const isCorrect = cleaned.toLowerCase() === expected.toLowerCase();
    stopPeek();
    setVerdict({ correct: isCorrect, played: input.trim(), assisted: peeked });
    setStats((prev) => ({
      solved: prev.solved + (isCorrect ? 1 : 0),
      attempts: prev.attempts + 1,
      streak: isCorrect ? prev.streak + 1 : 0
    }));
  };

  const revealSolution = () => {
    if (verdict) return;
    stopPeek();
    setVerdict({ correct: false, played: '(revealed)', assisted: true });
    setStats((prev) => ({ ...prev, attempts: prev.attempts + 1, streak: 0 }));
  };

  const nextExercise = () => {
    stopPeek();
    setIndex((i) => (i + 1) % BLINDFOLD_DRILL_BANK.length);
    setInput('');
    setPeeked(false);
    setShowHint(false);
    setVerdict(null);
  };

  const showBoard = Boolean(verdict || peekActive);
  const boardFen = verdict ? finalFen : baseFen;

  return (
    <BoardPageLayout
      className="occ-drill-page"
      testId="blindfold-drill-page"
      eyebrow={<><EyeOff size={13} aria-hidden="true" /> Blindfold Drill · Exercise {index + 1} / {BLINDFOLD_DRILL_BANK.length}</>}
      title={ex.title}
      actions={
        <div className="occ-drill-stats-strip">
          <MetricTile inset label="Difficulty" value={ex.difficulty} />
          <MetricTile inset label="Solved" value={`${stats.solved}/${stats.attempts}`} tone={stats.solved > 0 ? 'accent' : 'default'} />
          <MetricTile inset label="Streak" value={stats.streak} />
        </div>
      }
    >
      <BoardWorkspace
        boardLabel="Blindfold visualization board"
        railLabel="Blindfold PGN and move input"
        board={
          showBoard ? (
            <div className="occ-eval-board-scope">
              <p className="occ-blindfold-reveal-note" data-testid="blindfold-reveal-note">
                {verdict
                  ? 'Solution shown on the board — final position with the best move.'
                  : 'Starting position shown for 1 second. The board hides again automatically.'}
              </p>
              <BoardFrame className="occ-drill-board-frame" testId="blindfold-board-revealed">
                <Board
                  key={`${ex.id}-${verdict ? 'solution' : 'peek'}`}
                  fen={boardFen}
                  orientation={ex.sideToMove}
                  interactive={false}
                  bestMove={verdict ? ex.bestUci : undefined}
                  showFooter={false}
                />
              </BoardFrame>
            </div>
          ) : (
            <div className="occ-blindfold-shield" data-testid="blindfold-board-hidden">
              <EyeOff size={34} aria-hidden="true" />
              <strong>Board Hidden</strong>
              <p>Replay the PGN from the start, then enter the best move.</p>
              <button type="button" className="secondary compact" data-testid="blindfold-peek" onClick={startPeek}>
                <Eye size={14} aria-hidden="true" /> Peek at Board
              </button>
            </div>
          )
        }
        rail={
          <RailSection className="occ-drill-panel">
            <div className="occ-pgn-card">
              <span className="eyebrow">Game PGN ({ex.sideToMove === 'w' ? 'White' : 'Black'} to move next)</span>
              <p className="occ-pgn-text" data-testid="blindfold-pgn">{ex.pgn}</p>
            </div>

            <form className="occ-blindfold-form" onSubmit={handleSubmit}>
              <label htmlFor="blindfold-move-input">Best move (SAN)</label>
              <div className="occ-blindfold-input-row">
                <input
                  id="blindfold-move-input"
                  data-testid="blindfold-move-input"
                  type="text"
                  value={input}
                  disabled={Boolean(verdict)}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Type the move in SAN"
                  autoComplete="off"
                />
                <button
                  type="submit"
                  className="primary compact"
                  data-testid="blindfold-submit"
                  disabled={!input.trim() || Boolean(verdict)}
                >
                  Check Move
                </button>
              </div>
            </form>

            {!verdict && (
              <div className="button-row">
                <button type="button" className="secondary compact" data-testid="blindfold-hint-toggle" onClick={() => setShowHint((h) => !h)}>
                  <Lightbulb size={14} aria-hidden="true" /> {showHint ? 'Hide Hint' : 'Hint'}
                </button>
                <button type="button" className="ghost compact" data-testid="blindfold-reveal" onClick={revealSolution}>
                  <Eye size={14} aria-hidden="true" /> Reveal Solution
                </button>
              </div>
            )}

            {showHint && !verdict && (
              <div className="occ-tp-callout" data-testid="blindfold-hint-text">
                <span><strong>Visualization Hint:</strong> {hintText}</span>
              </div>
            )}

            {verdict && (
              <div className={`occ-tp-callout${verdict.correct ? ' is-mint' : ' is-warn'}`} data-testid="blindfold-result">
                {verdict.correct ? <CheckCircle2 size={18} aria-hidden="true" /> : <XCircle size={18} aria-hidden="true" />}
                <div>
                  <strong>{verdict.correct ? `Correct! ${ex.bestSan}` : `Best move was ${ex.bestSan}`}</strong>
                  <p>{commentary.detail}</p>
                  {!verdict.correct && verdict.played !== '(revealed)' && !legalSans.some((m) => normalizeSan(m).toLowerCase() === normalizeSan(verdict.played).toLowerCase()) && (
                    <small>Note: “{verdict.played}” is not a legal move in this position.</small>
                  )}
                </div>
              </div>
            )}

            {verdict && (
              <div className="button-row">
                <button type="button" className="primary compact" data-testid="blindfold-next" onClick={nextExercise}>
                  Next Visualization <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            )}
          </RailSection>
        }
      />
      <VideoLessonBand placement="drill:visualization" title="Board vision and blindfold basics" />
    </BoardPageLayout>
  );
}
