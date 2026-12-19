import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import { Board } from '../Board.jsx';
import { BoardFrame, BoardWorkspace, RailSection } from '../ui/Primitives.jsx';
import { ENDGAME_TRAINER_BANK } from '../../data/endgame-bank.js';
import { buildGroundedCommentary } from '../../utils/grounded-commentary.js';
import { formatSourceAttribution } from '../../utils/player-copy.js';
import { playPuzzleResultFeedback } from '../../utils/audio.js';

function normalizeDrill(item, index) {
  return {
    puzzleKey: item?.puzzleKey || `endgame-drill-${index}`,
    source: item?.source || 'Endgame Drill',
    category: item?.category || 'endgame',
    color: item?.color === 'b' ? 'b' : 'w',
    prevFen: item?.prevFen || item?.fen || '',
    answerUci: String(item?.answerUci || item?.solution?.[0] || '').toLowerCase(),
    themes: Array.isArray(item?.themes) ? item.themes : [],
    rating: Number(item?.rating) || 1200
  };
}

export function EndgameDrills({ progress = {}, onAttempt = null }) {
  const drills = useMemo(
    () => ENDGAME_TRAINER_BANK.map(normalizeDrill).filter((item) => item.prevFen && item.answerUci),
    []
  );
  const [index, setIndex] = useState(0);
  const [fen, setFen] = useState(() => drills[0]?.prevFen || '');
  const [orientation, setOrientation] = useState(() => (drills[0]?.color === 'b' ? 'b' : 'w'));
  const [feedback, setFeedback] = useState('idle');
  const [message, setMessage] = useState('');
  const [boardRev, setBoardRev] = useState(0);
  const startedAtRef = useRef(Date.now());
  const current = drills[index] || null;
  const solvedMap = progress?.solved || {};

  useEffect(() => {
    const next = drills[index] || null;
    setFen(next?.prevFen || '');
    setOrientation(next?.color === 'b' ? 'b' : 'w');
    setFeedback('idle');
    setMessage('');
    setBoardRev((value) => value + 1);
    startedAtRef.current = Date.now();
  }, [index, drills]);

  const resetPosition = () => {
    if (!current) return;
    setFen(current.prevFen);
    setOrientation(current.color === 'b' ? 'b' : 'w');
    setFeedback('idle');
    setMessage('');
    setBoardRev((value) => value + 1);
  };

  const goTo = (nextIndex) => {
    if (!drills.length) return;
    setIndex(Math.max(0, Math.min(drills.length - 1, nextIndex)));
  };

  const handleMove = (move, nextFen) => {
    if (!current || feedback !== 'idle') return;
    const uci = `${move.from}${move.to}${move.promotion || ''}`.toLowerCase();
    if (uci === current.answerUci) {
      playPuzzleResultFeedback(true);
      setFen(nextFen);
      setFeedback('correct');
      const commentary = buildGroundedCommentary({
        fenBefore: current.prevFen,
        fenAfter: nextFen,
        move: { color: move.color, san: move.san, piece: move.piece, captured: move.captured || null, to: move.to, promotion: move.promotion || null },
        playerColor: current.color,
        themes: current.themes
      });
      setMessage(`Correct: ${move.san}. ${commentary.detail}`);
      const elapsed = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      onAttempt?.(current, true, elapsed, 'endgames');
      return;
    }
    playPuzzleResultFeedback(false);
    setFeedback('wrong');
    setMessage(`${move.san} is not the best endgame move. Try again or skip.`);
    setBoardRev((value) => value + 1);
    onAttempt?.(current, false, 0, 'endgames');
  };

  if (!current) {
    return (
      <BoardWorkspace
        testId="endgame-drills"
        boardLabel="Endgame drill board"
        railLabel="Endgame drill controls"
        board={
          <BoardFrame className="occ-drill-board-frame">
            <Board fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" interactive={false} />
          </BoardFrame>
        }
        rail={
          <RailSection title="Endgame Drills" eyebrow="Lightweight practice">
            <p className="occ-drill-sub">No endgame drills are ready yet.</p>
          </RailSection>
        }
      />
    );
  }

  return (
    <BoardWorkspace
      className="occ-endgame-drills-workspace"
      testId="endgame-drills"
      boardLabel="Endgame drill board"
      railLabel="Endgame drill controls"
      board={
        <BoardFrame className="occ-drill-board-frame">
          <Board
            key={`${current.puzzleKey}-${boardRev}`}
            fen={fen}
            orientation={orientation}
            interactive={feedback === 'idle'}
            onMove={feedback === 'idle' ? handleMove : undefined}
            bestMove={feedback === 'correct' ? current.answerUci : undefined}
          />
        </BoardFrame>
      }
      rail={
        <RailSection
          className="occ-drill-panel occ-endgame-drill-panel"
          eyebrow={`Endgame Drill · Position ${index + 1} of ${drills.length}`}
          title={formatSourceAttribution(current.source.replace(/^Endgame Trainer ·\s*/i, '')).label}
          meta={`${current.color === 'w' ? 'White' : 'Black'} to move`}
        >
          <p className="occ-drill-sub">
            Find the best move. {current.category === 'pawn' ? 'Pawn endgame' : current.category === 'rook' ? 'Rook endgame' : current.category === 'minor' ? 'Minor-piece endgame' : 'Queen endgame'}.
          </p>
          {feedback !== 'idle' && (
            <div
              className={`occ-conversion-feedback${feedback === 'correct' ? ' is-good' : ' is-bad'}`}
              role="status"
              data-testid="endgame-drill-feedback"
            >
              <strong>{feedback === 'correct' ? 'Correct' : 'Not quite'}</strong>
              <span>{message}</span>
            </div>
          )}
          {feedback === 'wrong' && (
            <div className="button-row occ-conversion-actions">
              <button type="button" className="primary compact" data-testid="endgame-drill-try-again" onClick={resetPosition}>
                <RotateCcw size={14} aria-hidden="true" /> Try again
              </button>
              <button type="button" className="secondary compact" data-testid="endgame-drill-skip" onClick={() => goTo(index + 1)}>
                Skip
              </button>
            </div>
          )}
          {feedback === 'correct' && (
            <div className="button-row occ-conversion-actions">
              <button type="button" className="primary compact" data-testid="endgame-drill-next" onClick={() => goTo(index + 1)}>
                Next drill <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          )}
          <div className="button-row occ-conversion-nav" data-testid="endgame-drill-nav">
            <button type="button" className="secondary compact" disabled={index <= 0} onClick={() => goTo(index - 1)}>
              <ArrowLeft size={14} aria-hidden="true" /> Previous
            </button>
            <button type="button" className="secondary compact" disabled={index >= drills.length - 1} onClick={() => goTo(index + 1)}>
              Next <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
          <p className="occ-conversion-note">
            {solvedMap[current.puzzleKey] ? 'Solved before — replay to keep the pattern sharp.' : `Rated ${current.rating}.`}
          </p>
        </RailSection>
      }
    />
  );
}
