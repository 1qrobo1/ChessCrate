import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BarChart3, RotateCcw } from 'lucide-react';
import { Board } from '../components/Board.jsx';
import { BoardFrame, BoardPageLayout, BoardWorkspace, EmptyState, MetricTile, RailSection } from '../components/ui/Primitives.jsx';
import { analyzePosition } from '../api/client.js';
import { solutionLineForPuzzle } from '../state/training.js';
import { sanForUci } from '../utils/chess.js';
import { formatSourceAttribution } from '../utils/player-copy.js';
import { useGlobalBoardShortcuts } from '../utils/board-shortcuts.js';

function formatDuration(seconds) {
  const safe = Math.max(0, Math.round(Number(seconds) || 0));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

export function PuzzleAnalysisPage({ session, onBack }) {
  const line = useMemo(() => solutionLineForPuzzle(session || {}), [session]);
  const [selectedStep, setSelectedStep] = useState(-1);
  const [fen, setFen] = useState(session?.prevFen || '');
  const [timelineMove, setTimelineMove] = useState(null);
  const [variation, setVariation] = useState([]);
  const [evaluation, setEvaluation] = useState(null);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState('');
  const [resetKey, setResetKey] = useState(0);
  const requestRef = useRef(0);
  const boardFocusRef = useRef(null);
  const lineControlsRef = useRef(null);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [session?.id]);

  useEffect(() => {
    if (!session?.prevFen) return undefined;
    setFen(session.prevFen);
    setSelectedStep(-1);
    setVariation([]);
    setTimelineMove(null);
    setResetKey((value) => value + 1);
  }, [session?.id, session?.prevFen]);

  useEffect(() => {
    if (!fen) return undefined;
    const controller = new AbortController();
    const requestId = ++requestRef.current;
    setEvaluating(true);
    setError('');
    setEvaluation(null);
    analyzePosition(fen, { depth: 14, signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted && requestId === requestRef.current) setEvaluation(data); })
      .catch((reason) => {
        if (!controller.signal.aborted && requestId === requestRef.current) {
          setError(reason.message || 'The local engine is unavailable. The stored solution line is still available.');
        }
      })
      .finally(() => { if (!controller.signal.aborted && requestId === requestRef.current) setEvaluating(false); });
    return () => controller.abort();
  }, [fen]);

  if (!session) {
    return (
      <BoardPageLayout
        className="puzzle-analysis-page"
        eyebrow="Analysis"
        title="Puzzle analysis"
      >
        <EmptyState
          icon={BarChart3}
          title="No puzzle review is open"
          description="Complete a puzzle or open a saved review from the library."
          actions={
            <button type="button" className="primary compact" onClick={() => onBack?.('puzzles')}>
              Go to Puzzles
            </button>
          }
        />
      </BoardPageLayout>
    );
  }

  const selectStep = (step) => {
    if (!session) return;
    const clamped = Math.max(-1, Math.min(line.length - 1, step));
    setSelectedStep(clamped);
    setVariation([]);
    setFen(clamped < 0 ? session.prevFen : line[clamped].fenAfter);
    setTimelineMove(clamped < 0 ? null : { id: `analysis-${clamped}`, from: line[clamped].from, to: line[clamped].to });
  };

  useGlobalBoardShortcuts({
    containerRef: boardFocusRef,
    controlsRef: lineControlsRef,
    enabled: Boolean(session && line.length),
    onPrev: () => selectStep(selectedStep === -2 ? -1 : selectedStep - 1),
    onNext: () => selectStep(selectedStep === -2 ? 0 : selectedStep + 1),
    onFirst: () => selectStep(-1),
    onLast: () => selectStep(line.length - 1)
  });

  const exploreMove = (move, nextFen) => {
    setVariation((moves) => [...moves, move.san]);
    setSelectedStep(-2);
    setFen(nextFen);
    setTimelineMove({ id: `variation-${Date.now()}`, from: move.from, to: move.to });
  };

  const reset = () => {
    setSelectedStep(-1);
    setVariation([]);
    setFen(session.prevFen);
    setTimelineMove(null);
    setResetKey((value) => value + 1);
  };

  const bestMoveSan = evaluation?.bestMoveUci ? sanForUci(fen, evaluation.bestMoveUci) : '';
  const statusLabel = session.solved ? 'Solved' : 'Solution shown';
  return (
    <BoardPageLayout
      className="puzzle-analysis-page"
      testId="puzzle-analysis"
      eyebrow={`Puzzle analysis · ${formatSourceAttribution(session).label}`}
      title="Puzzle analysis"
      actions={
        <button type="button" className="secondary compact" data-testid="analysis-back" onClick={() => onBack?.('puzzles')}>
          <ArrowLeft size={15} aria-hidden="true" /> Back
        </button>
      }
    >
      <div className="occ-metric-grid" aria-label="Puzzle result summary">
        <MetricTile label="Result" value={statusLabel} tone={session.solved ? 'good' : 'warn'} />
        <MetricTile label="Time" value={formatDuration(session.seconds)} />
        <MetricTile label="Hints" value={session.hintsUsed || 0} />
        <MetricTile label="Rating" value={session.ratingChange > 0 ? `+${session.ratingChange}` : '0'} tone={session.ratingChange > 0 ? 'accent' : 'default'} />
      </div>

      <BoardWorkspace
        boardLabel="Puzzle analysis board"
        railLabel="Engine evaluation and stored solution line"
        board={
          <div className="puzzle-analysis-board">
            <div className="occ-drill-board-meta">
              <span className="occ-rail-section-eyebrow">Analysis board</span>
              <span>{selectedStep === -2 ? 'Variation' : selectedStep < 0 ? 'Start position' : `Solution ply ${selectedStep + 1}`}</span>
            </div>
            <BoardFrame>
              <div
                ref={boardFocusRef}
                className="training-board"
                data-testid="puzzle-analysis-board-focus"
                tabIndex={0}
                role="group"
                aria-label="Puzzle analysis board. Use Left and Right arrow keys to step through the solution line."
                onClick={(event) => event.currentTarget.focus()}
              >
                <Board fen={fen} resetKey={resetKey} orientation={session.orientation === 'b' ? 'b' : 'w'} timelineMove={timelineMove} onMove={exploreMove} arrowNavigation keyboardTabIndex={-1} />
              </div>
            </BoardFrame>
            <div className="button-row">
              <button type="button" className="ghost compact" onClick={reset}>
                <RotateCcw size={14} aria-hidden="true" /> Reset board
              </button>
              {variation.length > 0 && <span className="puzzle-analysis-variation">Variation: {variation.join(' · ')}</span>}
            </div>
          </div>
        }
        rail={
          <>
            <RailSection compact className="puzzle-analysis-engine" eyebrow="Local engine · depth 14" title={evaluating ? 'Analyzing…' : evaluation?.score || '—'}>
              <p className="occ-page-shell-sub">
                {evaluation?.bestMoveUci ? `Best move ${bestMoveSan || evaluation.bestMoveUci}` : 'Step through the line or play a variation.'}
              </p>
              {error && <small className="error" role="status">{error}</small>}
            </RailSection>

            <RailSection divided compact className="puzzle-analysis-line" eyebrow="Stored solution line" title="Solution line" meta={`${line.length} plies`}>
              <div className="puzzle-line-list" ref={lineControlsRef} data-testid="analysis-solution-line">
                <button type="button" className={selectedStep === -1 ? 'active' : ''} onClick={() => selectStep(-1)}>Start</button>
                {line.map((move, moveIndex) => (
                  <button type="button" key={`${move.uci}-${moveIndex}`} className={selectedStep === moveIndex ? 'active' : ''} onClick={() => selectStep(moveIndex)} data-uci={move.uci}>
                    <span>{move.moveNumber}{move.color === 'w' ? '.' : '...'}</span><strong>{move.san}</strong>
                  </button>
                ))}
              </div>
              <p className="puzzle-analysis-note">Green moves are the solution.</p>
            </RailSection>
          </>
        }
      />
    </BoardPageLayout>
  );
}