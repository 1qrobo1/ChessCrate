import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Board } from '../Board.jsx';
import { BoardFrame, EmptyState } from '../ui/Primitives.jsx';
import { solutionLineForPuzzle } from '../../state/training.js';
import { MATE_DRILL_POOL } from '../../data/human-cc0-pools.js';
import { playPuzzleResultFeedback } from '../../utils/audio.js';

const MATE_POOL_SIZE = 24;
const OPPONENT_REPLY_DELAY = 450;

function buildMatePool() {
  try {
    return MATE_DRILL_POOL
      .filter((puzzle) => puzzle?.prevFen && puzzle?.answerUci && solutionLineForPuzzle(puzzle).length)
      .slice(0, MATE_POOL_SIZE);
  } catch (_error) {
    return [];
  }
}

function mateDepthFor(puzzle) {
  if (Number.isFinite(Number(puzzle?.mateIn)) && Number(puzzle.mateIn) > 0) return Number(puzzle.mateIn);
  const themes = Array.isArray(puzzle?.themes) ? puzzle.themes : [];
  const explicit = themes
    .map((theme) => /^matein(\d+)$/i.exec(String(theme || '')))
    .find(Boolean);
  if (explicit) return Math.max(1, Number(explicit[1]) || 1);
  const line = solutionLineForPuzzle(puzzle);
  return Math.max(1, Math.ceil(line.length / 2));
}

function formatClock(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

export function MateDrill({ onAttempt = null }) {
  const [pool] = useState(buildMatePool);
  const [index, setIndex] = useState(0);
  const current = pool.length ? pool[index % pool.length] : null;
  const line = useMemo(() => (current ? solutionLineForPuzzle(current) : []), [current]);
  const playerColor = line[0]?.color || current?.color || 'w';
  const depth = useMemo(() => mateDepthFor(current), [current]);
  const [fen, setFen] = useState(() => current?.prevFen || '');
  const [stepIndex, setStepIndex] = useState(0);
  const [status, setStatus] = useState('solving'); // solving | solved | failed
  const [feedback, setFeedback] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [hintVisible, setHintVisible] = useState(false);
  const [timelineMove, setTimelineMove] = useState(null);
  const [boardRev, setBoardRev] = useState(0);
  const startedAtRef = useRef(Date.now());
  const opponentTimerRef = useRef(null);

  const hintText = useMemo(() => {
    try {
      const chess = new Chess(fen);
      const moves = chess.moves({ verbose: true });
      const checks = moves.filter((m) => String(m.san).includes('+') || String(m.san).includes('#')).length;
      return checks > 0
        ? `${checks} checking move${checks === 1 ? '' : 's'} ${checks === 1 ? 'is' : 'are'} available in this position.`
        : 'Look for forcing moves around the king — checks and captures first.';
    } catch (_error) {
      return 'Look for forcing moves around the king — checks and captures first.';
    }
  }, [fen]);

  const expected = status === 'solving' && stepIndex < line.length ? line[stepIndex] : null;
  const playerTurn = Boolean(expected && expected.color === playerColor);
  const awaitingOpponent = Boolean(expected && expected.color !== playerColor);

  const resetPuzzle = (nextPuzzle = current) => {
    window.clearTimeout(opponentTimerRef.current);
    startedAtRef.current = Date.now();
    setFen(nextPuzzle?.prevFen || '');
    setStepIndex(0);
    setStatus('solving');
    setFeedback('');
    setSeconds(0);
    setHintVisible(false);
    setTimelineMove(null);
    setBoardRev((value) => value + 1);
  };

  useEffect(() => {
    resetPuzzle(current);
    // Reset only when the active puzzle changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.puzzleKey]);

  useEffect(() => () => { window.clearTimeout(opponentTimerRef.current); }, []);

  useEffect(() => {
    if (!current || status !== 'solving') return undefined;
    const timer = window.setInterval(() => {
      setSeconds(Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)));
    }, 500);
    return () => window.clearInterval(timer);
  }, [current, status]);

  useEffect(() => {
    if (!awaitingOpponent || status !== 'solving') return undefined;
    const step = line[stepIndex];
    if (!step) return undefined;
    opponentTimerRef.current = window.setTimeout(() => {
      setFen(step.fenAfter);
      setTimelineMove({ id: `mate-opponent-${stepIndex}-${step.uci}`, from: step.from, to: step.to });
      const nextStep = stepIndex + 1;
      setStepIndex(nextStep);
      if (nextStep >= line.length) {
        setStatus('solved');
        setFeedback('Checkmate found.');
        setSolvedCount((value) => value + 1);
        playPuzzleResultFeedback(true);
        onAttempt?.(current, true, Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)), 'mate');
      }
    }, OPPONENT_REPLY_DELAY);
    return () => window.clearTimeout(opponentTimerRef.current);
  }, [awaitingOpponent, current, line, onAttempt, status, stepIndex]);

  const handleMove = (move, nextFen) => {
    if (!current || status !== 'solving' || !expected || expected.color !== playerColor) return;
    const playedUci = `${move.from}${move.to}${move.promotion || ''}`.toLowerCase();
    const matches = playedUci === String(expected.uci || '').toLowerCase();
    let checkmate = false;
    try { checkmate = new Chess(nextFen).isCheckmate(); } catch (_error) { checkmate = false; }
    const elapsed = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    if (!matches && !checkmate) {
      setFen(nextFen);
      setTimelineMove({ id: `mate-wrong-${Date.now()}`, from: move.from, to: move.to });
      setStatus('failed');
      setFeedback(`${move.san} does not force checkmate. Look for a forcing check near the king.`);
      playPuzzleResultFeedback(false);
      onAttempt?.(current, false, elapsed, 'mate');
      return;
    }
    setFen(nextFen);
    setTimelineMove({ id: `mate-played-${stepIndex}-${playedUci}`, from: move.from, to: move.to });
    if (checkmate || stepIndex + 1 >= line.length) {
      setStatus('solved');
      setFeedback(checkmate ? 'Checkmate found.' : 'Correct move — the checkmate is forced.');
      setSolvedCount((value) => value + 1);
      playPuzzleResultFeedback(true);
      onAttempt?.(current, true, elapsed, 'mate');
      return;
    }
    setStepIndex(stepIndex + 1);
  };

  const nextPuzzle = () => {
    if (!pool.length) return;
    const nextIndex = (index + 1) % pool.length;
    setIndex(nextIndex);
    resetPuzzle(pool[nextIndex]);
  };

  if (!current) {
    return (
      <section className="mate-drill" data-testid="mate-drill">
        <EmptyState
          title="No mate puzzles available"
          description="The puzzle database returned no checkmate positions. Try again in a moment."
        />
      </section>
    );
  }

  return (
    <section className="mate-drill" data-testid="mate-drill">
      <div className="mate-drill-top">
        <div className="mate-drill-badges">
          <span className="mate-drill-badge is-depth" data-testid="mate-depth">Mate in {depth}</span>
          <span className="mate-drill-badge" data-testid="mate-timer">Timer {formatClock(seconds)}</span>
          <span className="mate-drill-badge">Solved {solvedCount}</span>
        </div>
        <span className="mate-drill-position">Position {index + 1} of {pool.length}</span>
      </div>

      <div className="mate-drill-layout">
        <BoardFrame className="mate-drill-board">
          <Board
            key={`${current.puzzleKey}-${boardRev}`}
            fen={fen}
            orientation={playerColor}
            timelineMove={timelineMove}
            onMove={status === 'solving' && playerTurn ? handleMove : undefined}
            bestMove={status === 'solved' ? line[0]?.uci : undefined}
          />
        </BoardFrame>

        <aside className="mate-drill-panel">
          <span className="eyebrow">Mate Drill · Checkmate sprint</span>
          <h2>
            {status === 'solved'
              ? 'Checkmate found'
              : status === 'failed'
                ? 'Not mate yet'
                : `Find mate in ${depth}`}
          </h2>
          <p className="mate-drill-copy" role="status">
            {status === 'solving'
              ? awaitingOpponent
                ? 'Correct move — opponent is replying…'
                : `${playerColor === 'b' ? 'Black' : 'White'} to move. Find the forced checkmate.`
              : feedback}
          </p>

          {status !== 'solving' && (
            <div className="mate-drill-line">
              <span>Mate line</span>
              <strong>{line.map((move) => move.san).join(' · ')}</strong>
            </div>
          )}

          {hintVisible && status === 'solving' && (
            <p className="mate-drill-hint" data-testid="mate-hint-text">Hint: {hintText}</p>
          )}

          <div className="button-row mate-drill-actions">
            {status === 'solving' && (
              <button
                type="button"
                className="secondary compact"
                data-testid="mate-hint"
                onClick={() => setHintVisible((value) => !value)}
              >
                Hint
              </button>
            )}
            {status === 'failed' && (
              <>
                <button type="button" className="secondary compact" data-testid="mate-retry" onClick={() => resetPuzzle(current)}>
                  Try again
                </button>
                <button
                  type="button"
                  className="ghost compact"
                  data-testid="mate-show"
                  onClick={() => setFeedback(`Mate line: ${line.map((move) => move.san).join(' · ')}`)}
                >
                  Show mate
                </button>
              </>
            )}
            <button type="button" className="primary compact" data-testid="mate-next" onClick={nextPuzzle}>
              Next Puzzle
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
}
