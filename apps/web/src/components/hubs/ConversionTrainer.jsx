import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowLeft, ArrowRight, RotateCcw, SkipForward } from 'lucide-react';
import { Board } from '../Board.jsx';
import { BoardFrame, BoardWorkspace, RailSection } from '../ui/Primitives.jsx';
import { STARTER_CONVERSION_SET } from '../../data/endgame-bank.js';
import { trainingCandidates } from '../../state/training.js';
import { buildGroundedCommentary } from '../../utils/grounded-commentary.js';
import { buildTechniqueHint, gradeEndgameMove, pickSyzygyBestDefense } from '../../utils/endgame-evaluator.js';
import { formatSourceAttribution } from '../../utils/player-copy.js';
import { playPuzzleResultFeedback } from '../../utils/audio.js';

function normalizeConversionCandidate(item, index) {
  const answerUci = String(
    item?.answerUci
    || item?.classification?.bestMoveUci
    || item?.engineBefore?.bestMoveUci
    || ''
  ).trim().toLowerCase();
  const bestSan = String(
    item?.classification?.bestMove
    || item?.bestSan
    || item?.answerSan
    || ''
  ).trim();
  return {
    puzzleKey: item?.puzzleKey || `conversion-${index}`,
    source: item?.source || 'Conversion Trainer',
    color: item?.color === 'b' ? 'b' : 'w',
    moveNumber: Number(item?.moveNumber) || 1,
    prevFen: item?.prevFen || item?.fen || '',
    answerUci,
    bestSan,
    coachNote: item?.coachNote || '',
    themes: Array.isArray(item?.themes) ? item.themes : [],
    playedSan: item?.san || item?.playedSan || '',
    playedUci: String(item?.uci || item?.playedUci || '').toLowerCase()
  };
}

function chooseOpponentReply(fen) {
  if (!fen) return null;
  try {
    const chess = new Chess(fen);
    if (chess.isGameOver()) return null;
    const legal = chess.moves({ verbose: true });
    if (!legal.length) return null;
    const value = { p: 1, n: 3, b: 3, r: 5, q: 9 };
    const ranked = [...legal].sort((a, b) => {
      const aMate = a.san.includes('#') ? 1000 : 0;
      const bMate = b.san.includes('#') ? 1000 : 0;
      if (aMate !== bMate) return bMate - aMate;
      const aCheck = a.san.includes('+') ? 100 : 0;
      const bCheck = b.san.includes('+') ? 100 : 0;
      if (aCheck !== bCheck) return bCheck - aCheck;
      const aCap = a.captured ? (value[a.captured] || 0) : 0;
      const bCap = b.captured ? (value[b.captured] || 0) : 0;
      return bCap - aCap;
    });
    const picked = ranked[0];
    const played = chess.move({
      from: picked.from,
      to: picked.to,
      ...(picked.promotion ? { promotion: picked.promotion } : {})
    });
    if (!played) return null;
    return { san: played.san, fen: chess.fen(), uci: `${played.from}${played.to}${played.promotion || ''}` };
  } catch (_error) {
    return null;
  }
}

export function ConversionTrainer({ library = [], onAttempt = null }) {
  const candidates = useMemo(() => {
    const personal = trainingCandidates(library, 'conversion', { playerOnly: true })
      .map(normalizeConversionCandidate)
      .filter((item) => item.prevFen && item.answerUci);
    const starters = STARTER_CONVERSION_SET.map(normalizeConversionCandidate)
      .filter((item) => item.prevFen && item.answerUci);
    return personal.length ? [...personal, ...starters] : starters;
  }, [library]);

  const [index, setIndex] = useState(0);
  const [fen, setFen] = useState(() => candidates[0]?.prevFen || '');
  const [orientation, setOrientation] = useState(() => (candidates[0]?.color === 'b' ? 'b' : 'w'));
  const [feedback, setFeedback] = useState('idle'); // idle | correct | wrong
  const [message, setMessage] = useState('');
  const [replySan, setReplySan] = useState('');
  const [boardRev, setBoardRev] = useState(0);
  const startedAtRef = useRef(Date.now());
  const moveSeqRef = useRef(0);
  const current = candidates[index] || null;

  useEffect(() => {
    moveSeqRef.current += 1;
    const next = candidates[index] || null;
    setFen(next?.prevFen || '');
    setOrientation(next?.color === 'b' ? 'b' : 'w');
    setFeedback('idle');
    setMessage('');
    setReplySan('');
    setBoardRev((value) => value + 1);
    startedAtRef.current = Date.now();
  }, [index, candidates]);

  const resetPosition = () => {
    if (!current) return;
    moveSeqRef.current += 1;
    setFen(current.prevFen);
    setOrientation(current.color === 'b' ? 'b' : 'w');
    setFeedback('idle');
    setMessage('');
    setReplySan('');
    setBoardRev((value) => value + 1);
  };

  const goTo = (nextIndex) => {
    if (!candidates.length) return;
    const clamped = Math.max(0, Math.min(candidates.length - 1, nextIndex));
    setIndex(clamped);
  };

  const handleMove = async (move, nextFen) => {
    if (!current || feedback !== 'idle') return;
    const seq = ++moveSeqRef.current;
    const uci = `${move.from}${move.to}${move.promotion || ''}`.toLowerCase();
    const san = String(move.san || '').replace(/[+#?!]+/g, '');
    const expectedSan = String(current.bestSan || '').replace(/[+#?!]+/g, '');
    const exactSanMatch = Boolean(expectedSan && san === expectedSan);
    const grade = await gradeEndgameMove({
      fenBefore: current.prevFen,
      playedUci: uci,
      solutionUci: current.answerUci,
      objective: 'win'
    });
    if (seq !== moveSeqRef.current) return;

    const isCorrect = grade.correct || (grade.source === 'exact-uci' && exactSanMatch);
    if (isCorrect) {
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
      const detail = grade.reason || commentary.detail;
      setMessage(`Correct: ${move.san}. ${detail}`);
      const elapsed = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      onAttempt?.(current, true, elapsed, 'conversion');
      return;
    }

    playPuzzleResultFeedback(false);
    const syzygyReply = await pickSyzygyBestDefense(nextFen);
    if (seq !== moveSeqRef.current) return;
    const reply = syzygyReply || chooseOpponentReply(nextFen);
    setFen(reply?.fen || nextFen);
    setReplySan(reply?.san || '');
    setFeedback('wrong');
    const hint = buildTechniqueHint(current.prevFen, { objective: 'win', keyPrinciple: current.coachNote });
    const baseMsg = reply?.san
      ? `${move.san} lets the opponent reply ${reply.san}.`
      : `${move.san} does not convert the position cleanly.`;
    setMessage(grade.reason ? `${baseMsg} ${grade.reason} ${hint}` : `${baseMsg} Try again or skip.`);
    onAttempt?.(current, false, 0, 'conversion');
  };

  if (!current) {
    return (
      <BoardWorkspace
        testId="conversion-trainer"
        boardLabel="Conversion trainer board"
        railLabel="Conversion trainer controls"
        board={
          <BoardFrame className="occ-drill-board-frame">
            <Board fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" interactive={false} />
          </BoardFrame>
        }
        rail={
          <RailSection title="Conversion" eyebrow="Endgame technique">
            <p className="occ-drill-sub">No conversion positions are ready yet.</p>
          </RailSection>
        }
      />
    );
  }

  return (
    <BoardWorkspace
      className="occ-conversion-workspace"
      testId="conversion-trainer"
      boardLabel="Conversion trainer board"
      railLabel="Conversion trainer controls"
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
          className="occ-drill-panel occ-conversion-panel"
          eyebrow={`Conversion · Position ${index + 1} of ${candidates.length}`}
          title="Find the winning continuation"
          meta={`${current.color === 'w' ? 'White' : 'Black'} to move`}
        >
          <p className="occ-drill-sub">
            Choose the move that keeps the position under control and limits counterplay.
          </p>
          <p className="occ-conversion-source">{formatSourceAttribution(current.source).caption}</p>

          {feedback === 'idle' && (
            <div className="occ-conversion-prompt" role="status">
              <strong>Find the winning continuation</strong>
              <span>Play the best move for {current.color === 'w' ? 'White' : 'Black'} on the board.</span>
            </div>
          )}

          {feedback !== 'idle' && (
            <div
              className={`occ-conversion-feedback${feedback === 'correct' ? ' is-good' : ' is-bad'}`}
              role="status"
              data-testid="conversion-feedback"
            >
              <strong>{feedback === 'correct' ? 'Correct' : 'Not quite'}</strong>
              <span>{message}</span>
              {replySan && <small>Opponent reply: {replySan}</small>}
            </div>
          )}

          {feedback === 'wrong' && (
            <div className="button-row occ-conversion-actions">
              <button type="button" className="primary compact" data-testid="conversion-try-again" onClick={resetPosition}>
                <RotateCcw size={14} aria-hidden="true" /> Try again
              </button>
              <button type="button" className="secondary compact" data-testid="conversion-skip" onClick={() => goTo(index + 1)}>
                <SkipForward size={14} aria-hidden="true" /> Skip
              </button>
            </div>
          )}

          {feedback === 'correct' && (
            <div className="button-row occ-conversion-actions">
              <button type="button" className="primary compact" data-testid="conversion-next" onClick={() => goTo(index + 1)}>
                Next position <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          )}

          {current.coachNote && <p className="occ-conversion-note">{current.coachNote}</p>}

          <div className="button-row occ-conversion-nav" data-testid="conversion-nav">
            <button
              type="button"
              className="secondary compact"
              data-testid="conversion-prev"
              disabled={index <= 0}
              onClick={() => goTo(index - 1)}
            >
              <ArrowLeft size={14} aria-hidden="true" /> Previous
            </button>
            <button
              type="button"
              className="secondary compact"
              data-testid="conversion-next-control"
              disabled={index >= candidates.length - 1}
              onClick={() => goTo(index + 1)}
            >
              Next <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </RailSection>
      }
    />
  );
}
