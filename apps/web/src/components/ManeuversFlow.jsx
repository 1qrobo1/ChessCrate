import { useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowRight, CheckCircle2, Compass, Lightbulb, RotateCcw } from 'lucide-react';
import { Board } from './Board.jsx';
import { BoardFrame, BoardPageLayout, BoardWorkspace, MetricTile, RailSection } from './ui/Primitives.jsx';
import { MANEUVERS_FLOW_BANK } from '../data/advanced-drills-bank.js';
import { playPuzzleResultFeedback } from '../utils/audio.js';
import { VideoLessonBand } from './EmbeddedVideoLesson.jsx';
import './study-drills.css';

export function ManeuversFlow() {
  const [index, setIndex] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [fen, setFen] = useState(MANEUVERS_FLOW_BANK[0].startFen);
  const [feedback, setFeedback] = useState('');
  const [wrongMsg, setWrongMsg] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [replyPending, setReplyPending] = useState(false);
  const [solvedCount, setSolvedCount] = useState(0);
  const [boardRev, setBoardRev] = useState(0);
  const replyTimerRef = useRef(null);

  const item = MANEUVERS_FLOW_BANK[index % MANEUVERS_FLOW_BANK.length];
  const currentStep = item.steps[stepIdx] || null;

  useEffect(() => () => { window.clearTimeout(replyTimerRef.current); }, []);

  const loadManeuver = (nextIdx) => {
    window.clearTimeout(replyTimerRef.current);
    const next = MANEUVERS_FLOW_BANK[nextIdx % MANEUVERS_FLOW_BANK.length];
    setIndex(nextIdx % MANEUVERS_FLOW_BANK.length);
    setStepIdx(0);
    setFen(next.startFen);
    setFeedback('');
    setWrongMsg('');
    setShowHint(false);
    setCompleted(false);
    setReplyPending(false);
    setBoardRev((r) => r + 1);
  };

  const handleMove = (move, nextFen) => {
    if (!currentStep || completed || replyPending) return;
    const uci = `${move.from}${move.to}${move.promotion || ''}`.toLowerCase();
    if (uci !== currentStep.playerUci.toLowerCase()) {
      playPuzzleResultFeedback(false);
      const isRecaptureStep = item.id === 'mf-1-ruy-knight' && stepIdx === 2;
      if (isRecaptureStep && /^f1(g3|e3)$/i.test(uci)) {
        setWrongMsg(`${move.san} leaves the bishop on b3 hanging. Recapture with axb3 first, then the knight finishes on g3.`);
      } else {
        setWrongMsg(`${move.san} does not follow this route. Check the next step in the plan and try moving your ${item.piece.toLowerCase()} again.`);
      }
      setBoardRev((r) => r + 1);
      return;
    }

    playPuzzleResultFeedback(true);
    setWrongMsg('');
    setShowHint(false);
    setFeedback(currentStep.comment);
    setFen(nextFen);

    if (stepIdx >= item.steps.length - 1 || !currentStep.replyUci) {
      setCompleted(true);
      setSolvedCount((c) => c + 1);
      return;
    }

    setReplyPending(true);
    replyTimerRef.current = window.setTimeout(() => {
      try {
        const chess = new Chess(nextFen);
        const r = currentStep.replyUci;
        chess.move({ from: r.slice(0, 2), to: r.slice(2, 4), promotion: r[4] });
        setFen(chess.fen());
        setStepIdx((s) => s + 1);
      } catch (_err) {
        setCompleted(true);
      } finally {
        setReplyPending(false);
      }
    }, 420);
  };

  return (
    <BoardPageLayout
      className="occ-drill-page"
      testId="maneuvers-flow-page"
      eyebrow={<><Compass size={13} aria-hidden="true" /> Maneuvers Flow · {item.gm}</>}
      title={item.title}
      actions={
        <div className="opening-header-kpis">
          <MetricTile inset label="Maneuver" value={`${index + 1} of ${MANEUVERS_FLOW_BANK.length}`} />
          <MetricTile inset label="Piece moved" value={item.piece} />
          <MetricTile inset label="Completed" value={solvedCount} tone={solvedCount > 0 ? 'good' : 'default'} />
        </div>
      }
    >
      <BoardWorkspace
        boardLabel="Grandmaster maneuver board"
        railLabel="Maneuver route progress and controls"
        board={
          <BoardFrame className="occ-drill-board-frame">
            <Board
              key={`${item.id}-${stepIdx}-${boardRev}`}
              fen={fen}
              orientation="w"
              interactive={!completed && !replyPending}
              onMove={handleMove}
              bestMove={showHint && currentStep ? currentStep.playerUci : undefined}
            />
          </BoardFrame>
        }
        rail={
          <RailSection
            compact
            eyebrow="Maneuver route"
            title="Step-by-step plan"
            meta={replyPending ? 'Opponent replying…' : `${Math.min(stepIdx + (completed ? 1 : 0), item.steps.length)} of ${item.steps.length} steps`}
          >
            <ol className="occ-maneuver-trail" aria-label="Maneuver steps">
              {item.steps.map((s, idx) => (
                <li
                  key={s.playerUci}
                  className={`occ-step-pill${idx < stepIdx || completed ? ' is-done' : ''}${idx === stepIdx && !completed ? ' is-active' : ''}`}
                  aria-current={idx === stepIdx && !completed ? 'step' : undefined}
                >
                  {idx < stepIdx || completed ? s.playerSan : `Step ${idx + 1} of ${item.steps.length}`}
                </li>
              ))}
            </ol>

            {feedback && (
              <div className="occ-tp-callout is-mint" data-testid="maneuver-feedback">
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>{feedback}</span>
              </div>
            )}

            {wrongMsg && (
              <div className="occ-tp-callout is-warn">
                <span>{wrongMsg}</span>
              </div>
            )}

            {!completed ? (
              <div className="button-row">
                <button type="button" className="secondary compact" data-testid="maneuver-hint" onClick={() => setShowHint(true)}>
                  <Lightbulb size={14} aria-hidden="true" /> Show Route Arrow
                </button>
                <button type="button" className="ghost compact" onClick={() => loadManeuver(index)}>
                  <RotateCcw size={14} aria-hidden="true" /> Restart
                </button>
              </div>
            ) : (
              <div className="button-row">
                <button type="button" className="primary compact" data-testid="maneuver-next" onClick={() => loadManeuver(index + 1)}>
                  Next GM Maneuver <ArrowRight size={15} aria-hidden="true" />
                </button>
                <button type="button" className="secondary compact" onClick={() => loadManeuver(index)}>
                  Replay
                </button>
              </div>
            )}
          </RailSection>
        }
      />
      <VideoLessonBand placement="drill:maneuvers" title="Piece improvement and plans" />
    </BoardPageLayout>
  );
}
