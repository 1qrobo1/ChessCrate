import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowLeft, ArrowRight, CheckCircle2, Crosshair, ExternalLink, Eye, Play, Plus, RotateCcw, Target } from 'lucide-react';
import { Board } from './Board.jsx';
import { ExplainMoreButton } from './ui/ExplainMoreButton.jsx';
import { PlatformIcon } from './ui/PlatformIcon.jsx';
import { MOVE_QUALITY_PRESENTATION, RETRYABLE_TYPES } from './review-presentation.js';
import { readAISettings } from '../state/library.js';
import { makeBlunderPuzzleKey } from '../state/training.js';
import {
  buildAnalysisPath,
  buildOpeningCheckPath,
  buildSparringPath,
  navigateToPath,
  storeMistakeDrillHandoff
} from '../state/analysis-board.js';

function resolveBestMove(record) {
  const rawUci = String(
    record?.classification?.bestMoveUci ||
    record?.classification?.bestMove ||
    record?.bestMoveUci ||
    record?.bestMove ||
    (Array.isArray(record?.bestLine) ? record.bestLine[0] : '') ||
    ''
  ).trim().toLowerCase();
  const fenBefore = record?.fenBefore || record?.prevFen || '';
  let bestSan = record?.bestMoveSan || '';
  if (!bestSan && fenBefore && rawUci.length >= 4) {
    try {
      const chess = new Chess(fenBefore);
      const mv = chess.move({
        from: rawUci.slice(0, 2),
        to: rawUci.slice(2, 4),
        promotion: rawUci.slice(4, 5) || 'q'
      });
      if (mv) bestSan = mv.san;
    } catch {
      // Ignore invalid UCI/FEN pairs
    }
  }
  return { uci: rawUci, san: bestSan || rawUci };
}

export function extractPracticeMistakes(records, color) {
  return (Array.isArray(records) ? records : [])
    .map((record, index) => ({ ...record, _plyIndex: index }))
    .filter((record) => (
      RETRYABLE_TYPES.has(record?.classification?.type) &&
      record?.color === color &&
      Boolean(record?.fenBefore || record?.prevFen)
    ));
}

export function ReviewPracticeSession({
  review,
  records = [],
  userColor = 'w',
  onContinueToReview,
  onBackToSummary,
  onAttempt,
  platform = ''
}) {
  const resolvedUserColor = userColor === 'b' ? 'b' : 'w';
  const opponentColor = resolvedUserColor === 'w' ? 'b' : 'w';

  const userMistakes = useMemo(
    () => extractPracticeMistakes(records, resolvedUserColor),
    [records, resolvedUserColor]
  );
  const opponentMistakes = useMemo(
    () => extractPracticeMistakes(records, opponentColor),
    [records, opponentColor]
  );

  const [side, setSide] = useState(() => (userMistakes.length > 0 ? 'user' : 'opponent'));
  const [index, setIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [status, setStatus] = useState('idle'); // 'idle' | 'correct' | 'wrong' | 'revealed'
  const [feedback, setFeedback] = useState('');
  const [showBest, setShowBest] = useState(false);
  const [solvedCount, setSolvedCount] = useState(0);
  const [boardResetKey, setBoardResetKey] = useState(0);

  const boardRef = useRef(null);
  const gridRef = useRef(null);

  const activeList = side === 'opponent' ? opponentMistakes : userMistakes;
  const activeMistake = !completed && activeList.length > 0 ? activeList[Math.min(index, activeList.length - 1)] : null;
  const best = useMemo(() => resolveBestMove(activeMistake), [activeMistake]);

  // Lock desktop side rail height to exact chessboard height within ±1px
  useEffect(() => {
    const boardEl = boardRef.current;
    const gridEl = gridRef.current;
    if (!boardEl || !gridEl) return undefined;
    const syncHeight = () => {
      if (window.innerWidth >= 1024) {
        const h = Math.round(boardEl.getBoundingClientRect().height);
        if (h > 100) gridEl.style.setProperty('--occ-review-board-h', `${h}px`);
      } else {
        gridEl.style.removeProperty('--occ-review-board-h');
      }
    };
    syncHeight();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncHeight) : null;
    ro?.observe(boardEl);
    window.addEventListener('resize', syncHeight, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncHeight);
    };
  }, []);

  const resetForMistake = (nextIndex) => {
    setIndex(nextIndex);
    setStatus('idle');
    setFeedback('');
    setShowBest(false);
    setBoardResetKey((k) => k + 1);
  };

  const switchSide = (nextSide) => {
    setSide(nextSide);
    setCompleted(false);
    setSolvedCount(0);
    resetForMistake(0);
  };

  const activeFen = activeMistake?.prevFen || activeMistake?.fenBefore || review?.records?.[records.length - 1]?.fen || '';
  const handleMove = (moveOrFrom, toOrNextFen, promotion) => {
    if (!activeFen || status === 'correct') return false;
    const from = moveOrFrom && typeof moveOrFrom === 'object' ? moveOrFrom.from : moveOrFrom;
    const to = moveOrFrom && typeof moveOrFrom === 'object' ? moveOrFrom.to : toOrNextFen;
    const promo = moveOrFrom && typeof moveOrFrom === 'object' ? (moveOrFrom.promotion || promotion) : promotion;
    try {
      const chess = new Chess(activeFen);
      const mv = chess.move({ from, to, promotion: promo || 'q' });
      if (!mv) return false;
      const playedUci = `${mv.from}${mv.to}${mv.promotion || ''}`.toLowerCase();
      const isMate = chess.isCheckmate();
      const isBest = Boolean(isMate || (best.uci && playedUci === best.uci));

      const legacyPuzzleKey = `review-practice-${activeMistake._plyIndex}-${side}`;
      const puzzleKey = makeBlunderPuzzleKey(activeFen, activeMistake?.uci) || legacyPuzzleKey;

      if (isBest) {
        setStatus('correct');
        setFeedback(`Well played! ${mv.san} is the strongest continuation here.`);
        setShowBest(true);
        setSolvedCount((c) => c + 1);
        onAttempt?.({ puzzleKey, legacyPuzzleKey }, true, 0, 'review-practice');
        return true;
      }

      setStatus('wrong');
      setFeedback(`${mv.san} misses the best continuation. Try another move or reveal the best line.`);
      setBoardResetKey((k) => k + 1);
      onAttempt?.({ puzzleKey, legacyPuzzleKey }, false, 0, 'review-practice');
      return false;
    } catch {
      return false;
    }
  };

  const handleNext = () => {
    if (index + 1 >= activeList.length) {
      setCompleted(true);
    } else {
      resetForMistake(index + 1);
    }
  };

  const headers = review?.headers || {};
  const whiteName = headers.White || 'White';
  const blackName = headers.Black || 'Black';
  const sideLabel = side === 'opponent' ? "Opponent's Mistakes" : 'Your Mistakes';
  const activeColor = activeMistake?.color || (side === 'opponent' ? opponentColor : resolvedUserColor);
  const qualityType = activeMistake?.classification?.type || 'mistake';
  const qualityLabel = MOVE_QUALITY_PRESENTATION[qualityType]?.label || 'Mistake';
  const moveLabel = activeMistake
    ? `${activeMistake.moveNumber || Math.floor(activeMistake._plyIndex / 2) + 1}${activeMistake.color === 'w' ? '.' : '...'} ${activeMistake.san}`
    : '';
  const resolvedAi = readAISettings();
  const ecoCode = review?.opening?.eco || headers.ECO || '';
  const openingName = review?.opening?.name || headers.Opening || '';
  const reviewTitle = `${whiteName} vs ${blackName}`;
  const activePly = activeMistake?._plyIndex ?? -1;
  const practicePgn = review?.pgn || '';
  const practiceBestMove = activeMistake?.classification?.bestMove || activeMistake?.bestMove || '';
  const practicePv = activeMistake?.engineBefore?.pv ?? [];
  const analysisPly = activeMistake ? activePly - 1 : null;
  const openInAnalysisPath = buildAnalysisPath({
    pgn: practicePgn,
    fen: activeFen,
    ply: analysisPly,
    opening: openingName,
    eco: ecoCode,
    orientation: activeColor,
    title: reviewTitle
  });
  const practiceHandoffContext = {
    fen: activeFen,
    playedMove: moveLabel,
    bestMove: practiceBestMove,
    stockfishPv: Array.isArray(practicePv) ? practicePv.join(' ') : String(practicePv || ''),
    engineDepth: activeMistake?.engineBefore?.depth || activeMistake?.engineAfter?.depth || 0,
    engineScore: '',
    opening: openingName,
    openingStats: openingName ? { name: openingName } : null,
    headers,
    title: reviewTitle,
    pgn: practicePgn,
    ply: analysisPly,
    orientation: activeColor,
    record: activeMistake,
    review
  };

  return (
    <div className="review-screen review-summary-screen review-practice-screen" data-testid="review-practice-screen">
      <div className="review-summary">
        <div ref={gridRef} className="review-summary-grid">
          <section className="review-summary-main" aria-label="Practice board">
            <header className="review-summary-game-meta">
              <div className="review-summary-matchup">
                {platform && <PlatformIcon platform={platform} size={16} />}
                <span>{whiteName}</span>
                <span className="review-summary-vs" aria-hidden="true">vs</span>
                <span>{blackName}</span>
              </div>
              <span className="review-summary-opening">{sideLabel}</span>
            </header>
            <div ref={boardRef} className="review-summary-board" data-testid="review-practice-board">
              <Board
                fen={activeFen || undefined}
                orientation={activeColor}
                interactive={!completed && status !== 'correct'}
                resetKey={`${side}:${index}:${boardResetKey}`}
                bestMove={showBest && best.uci ? best.uci : null}
                onMove={handleMove}
                showAppearance={false}
              />
            </div>
          </section>

          <aside className="review-summary-side review-practice-side" data-testid="review-practice-rail" aria-label="Practice controls">
            <div className="review-side-tabs">
              <button
                type="button"
                className="secondary compact review-practice-back"
                data-testid="practice-back-summary"
                onClick={onBackToSummary}
              >
                <ArrowLeft size={14} aria-hidden="true" />
                <span>Summary</span>
              </button>
              <span className="review-practice-badge" data-testid="practice-progress-badge">
                <Target size={13} aria-hidden="true" />
                {completed
                  ? `${sideLabel} · Done`
                  : `${sideLabel} · ${Math.min(index + 1, activeList.length)} of ${activeList.length}`}
              </span>
            </div>

            <div className="review-summary-tab-body review-practice-body">
              {completed || activeList.length === 0 ? (
                <div className="review-practice-complete" data-testid="practice-complete-panel">
                  <div className="review-practice-complete-icon" aria-hidden="true">
                    <CheckCircle2 size={28} />
                  </div>
                  <h3>{side === 'opponent' ? "Opponent's Mistakes Complete" : 'Practice Complete'}</h3>
                  <p>
                    {activeList.length > 0
                      ? `You solved ${solvedCount} of ${activeList.length} ${side === 'opponent' ? "opponent's" : 'of your'} mistakes from this game.`
                      : `No retryable mistakes were found for ${side === 'opponent' ? 'your opponent' : 'your side'} in this game.`}
                  </p>
                  <div className="review-practice-complete-actions">
                    <button
                      type="button"
                      className="primary review-practice-cta"
                      data-testid="practice-continue-review"
                      onClick={onContinueToReview}
                    >
                      <Play size={15} aria-hidden="true" />
                      <span>Continue to Game Review</span>
                    </button>
                    {side === 'user' && opponentMistakes.length > 0 && (
                      <button
                        type="button"
                        className="secondary review-practice-cta"
                        data-testid="practice-opponent-mistakes"
                        onClick={() => switchSide('opponent')}
                      >
                        <Target size={14} aria-hidden="true" />
                        <span>Practice Opponent&apos;s Mistakes ({opponentMistakes.length})</span>
                      </button>
                    )}
                    {side === 'opponent' && userMistakes.length > 0 && (
                      <button
                        type="button"
                        className="secondary review-practice-cta"
                        data-testid="practice-user-mistakes"
                        onClick={() => switchSide('user')}
                      >
                        <RotateCcw size={14} aria-hidden="true" />
                        <span>Practice Your Mistakes ({userMistakes.length})</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="review-practice-card" data-testid="practice-mistake-card">
                  <div className="review-practice-prompt-head">
                    <span className="review-practice-turn">
                      {activeMistake.color === 'w' ? 'White' : 'Black'} to move
                    </span>
                    <span className={`review-practice-quality is-${qualityType}`}>
                      {moveLabel} · {qualityLabel}
                    </span>
                  </div>
                  <h3>Find a better move</h3>
                  <p className="review-practice-hint">
                    {side === 'opponent'
                      ? `Your opponent played ${moveLabel} (${qualityLabel.toLowerCase()}). Play the strongest move on the board.`
                      : `You played ${moveLabel} (${qualityLabel.toLowerCase()}). Play a stronger move on the board.`}
                  </p>

                  {feedback && (
                    <div
                      className={`review-practice-feedback is-${status}`}
                      data-testid="practice-feedback"
                      role="status"
                    >
                      {feedback}
                    </div>
                  )}

                  {showBest && best.san && (
                    <div className="review-practice-solution" data-testid="practice-solution">
                      <strong>Best move:</strong> {best.san}
                    </div>
                  )}
                </div>
              )}
            </div>

            {!completed && activeList.length > 0 && (
              <div className="review-summary-actions">
                <div className="review-summary-primary-row">
                  <button
                    type="button"
                    className="secondary review-practice-btn"
                    data-testid="practice-show-best"
                    onClick={() => {
                      setShowBest(true);
                      if (status === 'idle' || status === 'wrong') {
                        setStatus('revealed');
                        setFeedback(`Best move highlighted on the board: ${best.san || 'top engine line'}.`);
                      }
                    }}
                  >
                    <Eye size={14} aria-hidden="true" />
                    <span>Show Best</span>
                  </button>
                  <button
                    type="button"
                    className="primary review-start"
                    data-testid="practice-next"
                    onClick={handleNext}
                  >
                    <span>{index + 1 >= activeList.length ? 'Finish Practice' : 'Next Mistake'}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>
                <div className="button-row review-practice-handoffs" data-testid="practice-handoff-actions" role="group" aria-label="Mistake actions">
                  <button type="button" className="secondary compact" data-testid="practice-open-analysis" onClick={() => navigateToPath(openInAnalysisPath)} title="Open this mistake on the Analysis board"><ExternalLink size={13} aria-hidden="true" /> Open in Analysis</button>
                  <button type="button" className="secondary compact" data-testid="practice-spar-position" onClick={() => navigateToPath(buildSparringPath({ fen: activeFen, orientation: activeColor }))} title="Practice this position against a sparring bot"><Target size={13} aria-hidden="true" /> Practice This Position</button>
                  <button type="button" className="secondary compact" data-testid="practice-check-opening" onClick={() => navigateToPath(buildOpeningCheckPath({ eco: ecoCode, opening: openingName }))} title="Check this opening line and your leaks"><Crosshair size={13} aria-hidden="true" /> Check Opening Line</button>
                  <button
                    type="button"
                    className="secondary compact"
                    data-testid="practice-add-mistake-drill"
                    onClick={() => {
                      storeMistakeDrillHandoff({
                        fen: activeFen,
                        pgn: practicePgn,
                        ply: activePly,
                        moveSan: activeMistake?.san || '',
                        moveNumber: activeMistake?.moveNumber || Math.floor(Math.max(0, activePly) / 2) + 1,
                        playedUci: activeMistake?.uci || '',
                        bestMoveUci: best?.uci || '',
                        bestMoveSan: best?.san || '',
                        classificationType: qualityType,
                        evalDrop: activeMistake?.classification?.winDrop ?? null,
                        title: reviewTitle,
                        color: activeColor,
                        opening: openingName,
                        eco: ecoCode
                      });
                      navigateToPath('/training');
                    }}
                    title="Add this mistake to your drills"
                  >
                    <Plus size={13} aria-hidden="true" /> Add to Mistake Drills
                  </button>
                  <ExplainMoreButton
                    aiSettings={resolvedAi}
                    context={practiceHandoffContext}
                    testId="practice-explain-more"
                    compact
                    label="Explain more"
                    onOpenInAnalysis={() => navigateToPath(openInAnalysisPath)}
                  />
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
