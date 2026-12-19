import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Board } from '../Board.jsx';
import { BoardFrame, EmptyState } from '../ui/Primitives.jsx';
import { solutionLineForPuzzle } from '../../state/training.js';
import { QUIET_MOVE_DRILL_POOL } from '../../data/human-cc0-pools.js';
import { playPuzzleResultFeedback } from '../../utils/audio.js';

const QUIET_POOL_SIZE = 24;

function isQuietMovePuzzle(puzzle) {
  const line = solutionLineForPuzzle(puzzle);
  const first = line[0];
  if (!first || !puzzle?.prevFen) return false;
  try {
    const chess = new Chess(puzzle.prevFen);
    const move = chess.move({
      from: first.from,
      to: first.to,
      ...(first.promotion ? { promotion: first.promotion } : {})
    });
    if (!move) return false;
    return !move.captured && !move.san.includes('+') && !move.san.includes('#');
  } catch (_error) {
    return false;
  }
}

function buildQuietPool() {
  try {
    const seen = new Set();
    return QUIET_MOVE_DRILL_POOL
      .filter((puzzle) => {
        const key = puzzle?.puzzleKey || puzzle?.prevFen;
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return Boolean(puzzle?.prevFen && puzzle?.answerUci) && isQuietMovePuzzle(puzzle);
      })
      .slice(0, QUIET_POOL_SIZE);
  } catch (_error) {
    return [];
  }
}

function formatClock(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

export function QuietMovesDrill({ onAttempt = null }) {
  const [pool] = useState(buildQuietPool);
  const [index, setIndex] = useState(0);
  const current = pool.length ? pool[index % pool.length] : null;
  const line = useMemo(() => (current ? solutionLineForPuzzle(current) : []), [current]);
  const playerColor = line[0]?.color || current?.color || 'w';
  const [fen, setFen] = useState(() => current?.prevFen || '');
  const [status, setStatus] = useState('solving'); // solving | solved | failed
  const [feedback, setFeedback] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [hintVisible, setHintVisible] = useState(false);
  const [boardRev, setBoardRev] = useState(0);
  const startedAtRef = useRef(Date.now());

  const quietMoveCount = useMemo(() => {
    try {
      const chess = new Chess(fen);
      return chess.moves({ verbose: true }).filter((m) => !m.captured && !String(m.san).includes('+') && !String(m.san).includes('#')).length;
    } catch (_error) {
      return 0;
    }
  }, [fen]);

  const resetPuzzle = (nextPuzzle = current) => {
    startedAtRef.current = Date.now();
    setFen(nextPuzzle?.prevFen || '');
    setStatus('solving');
    setFeedback('');
    setSeconds(0);
    setHintVisible(false);
    setBoardRev((value) => value + 1);
  };

  useEffect(() => {
    resetPuzzle(current);
    // Reset only when the active puzzle changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.puzzleKey]);

  useEffect(() => {
    if (!current || status !== 'solving') return undefined;
    const timer = window.setInterval(() => {
      setSeconds(Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)));
    }, 500);
    return () => window.clearInterval(timer);
  }, [current, status]);

  const handleMove = (move, nextFen) => {
    if (!current || status !== 'solving') return;
    const expected = line[0];
    const playedUci = `${move.from}${move.to}${move.promotion || ''}`.toLowerCase();
    const matches = Boolean(expected) && playedUci === String(expected.uci || '').toLowerCase();
    const elapsed = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    if (!matches) {
      setFen(nextFen);
      setStatus('failed');
      setFeedback(`${move.san} is not the quiet move. Find a move that does not give check and does not capture.`);
      playPuzzleResultFeedback(false);
      onAttempt?.(current, false, elapsed, 'quiet');
      return;
    }
    setFen(nextFen);
    setStatus('solved');
    setFeedback('Quiet move found. It improves the position without check or capture.');
    setSolvedCount((value) => value + 1);
    playPuzzleResultFeedback(true);
    onAttempt?.(current, true, elapsed, 'quiet');
  };

  const nextPuzzle = () => {
    if (!pool.length) return;
    const nextIndex = (index + 1) % pool.length;
    setIndex(nextIndex);
    resetPuzzle(pool[nextIndex]);
  };

  if (!current) {
    return (
      <section className="quiet-moves-drill" data-testid="quiet-moves-drill">
        <EmptyState
          title="No quiet-move puzzles available"
          description="The puzzle database returned no quiet-move positions. Try again in a moment."
        />
      </section>
    );
  }

  return (
    <section className="quiet-moves-drill" data-testid="quiet-moves-drill">
      <div className="quiet-moves-explainer">
        <strong>What is a quiet move?</strong>
        <span>A quiet move does not give check and does not capture a piece. It improves your position by creating a threat or limiting the opponent’s replies.</span>
      </div>

      <div className="quiet-moves-top">
        <div className="quiet-moves-badges">
          <span className="quiet-moves-badge is-rule">No check · No capture</span>
          <span className="quiet-moves-badge" data-testid="quiet-timer">Timer {formatClock(seconds)}</span>
          <span className="quiet-moves-badge">Solved {solvedCount}</span>
        </div>
        <span className="quiet-moves-position">Position {index + 1} of {pool.length}</span>
      </div>

      <div className="quiet-moves-layout">
        <BoardFrame className="quiet-moves-board">
          <Board
            key={`${current.puzzleKey}-${boardRev}`}
            fen={fen}
            orientation={playerColor}
            onMove={status === 'solving' ? handleMove : undefined}
            bestMove={status === 'solved' ? line[0]?.uci : undefined}
          />
        </BoardFrame>

        <aside className="quiet-moves-panel">
          <span className="eyebrow">Quiet Moves · Positional training</span>
          <h2>
            {status === 'solved'
              ? 'Quiet move found'
              : status === 'failed'
                ? 'Look for a quiet move'
                : 'Find the quiet move'}
          </h2>
          <p className="quiet-moves-copy" role="status">
            {status === 'solving'
              ? `${playerColor === 'b' ? 'Black' : 'White'} to move. Find a move that is not a check and not a capture.`
              : feedback}
          </p>

          {status !== 'solving' && (
            <div className="quiet-moves-line">
              <span>Quiet solution</span>
              <strong>{line.map((move) => move.san).join(' · ')}</strong>
            </div>
          )}

          {hintVisible && status === 'solving' && (
            <p className="quiet-moves-hint" data-testid="quiet-hint-text">Hint: {quietMoveCount} legal move{quietMoveCount === 1 ? '' : 's'} in this position are neither checks nor captures. Look for the one that creates a direct threat.</p>
          )}

          <div className="button-row quiet-moves-actions">
            {status === 'solving' && (
              <button
                type="button"
                className="secondary compact"
                data-testid="quiet-hint"
                onClick={() => setHintVisible((value) => !value)}
              >
                Hint
              </button>
            )}
            {status === 'failed' && (
              <>
                <button type="button" className="secondary compact" data-testid="quiet-retry" onClick={() => resetPuzzle(current)}>
                  Try again
                </button>
                <button
                  type="button"
                  className="ghost compact"
                  data-testid="quiet-show"
                  onClick={() => setFeedback(`Quiet solution: ${line.map((move) => move.san).join(' · ')}`)}
                >
                  Show move
                </button>
              </>
            )}
            <button type="button" className="primary compact" data-testid="quiet-next" onClick={nextPuzzle}>
              Next Puzzle
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
}
