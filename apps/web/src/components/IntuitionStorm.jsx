import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Flame, Pause, Play, RotateCcw, Timer, Trophy } from 'lucide-react';
import { Board } from './Board.jsx';
import { BoardFrame, BoardPageLayout, EmptyState } from './ui/Primitives.jsx';
import { INTUITION_STORM_POOL } from '../data/human-cc0-pools.js';
import { playPuzzleResultFeedback } from '../utils/audio.js';
import { formatSourceAttribution } from '../utils/player-copy.js';
import '../pages/puzzles-hub.css';

const STORM_SECONDS = 180;
const BEST_SCORE_KEY = 'openchesscoach.intuitionStormBest';

function readBestScore() {
  try { return Math.max(0, Number(localStorage.getItem(BEST_SCORE_KEY) || 0)); } catch (_err) { return 0; }
}

function formatClock(sec) {
  const safe = Math.max(0, Math.floor(sec));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

export function IntuitionStorm({ embedded = false }) {
  const pool = useMemo(
    () => INTUITION_STORM_POOL.filter((p) => p?.prevFen && p?.answerUci),
    []
  );

  const [phase, setPhase] = useState('ready'); // 'ready' | 'running' | 'paused' | 'finished'
  const [secondsLeft, setSecondsLeft] = useState(STORM_SECONDS);
  const [cursor, setCursor] = useState(0);
  const [goodMoves, setGoodMoves] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [bestScore, setBestScore] = useState(readBestScore);
  const [flash, setFlash] = useState(null); // null | 'good' | 'miss'
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [boardRev, setBoardRev] = useState(0);
  const advanceTimerRef = useRef(null);

  const current = pool.length ? pool[cursor % pool.length] : null;

  useEffect(() => () => { window.clearTimeout(advanceTimerRef.current); }, []);

  useEffect(() => {
    if (phase !== 'running' || confirmEnd) return undefined;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setPhase('finished');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, confirmEnd]);

  useEffect(() => {
    if (phase === 'finished' && goodMoves > bestScore) {
      setBestScore(goodMoves);
      try { localStorage.setItem(BEST_SCORE_KEY, String(goodMoves)); } catch (_err) { /* ignore */ }
    }
  }, [phase, goodMoves, bestScore]);

  const startStorm = () => {
    if (!pool.length) return;
    window.clearTimeout(advanceTimerRef.current);
    setPhase('running');
    setSecondsLeft(STORM_SECONDS);
    setCursor(Math.floor(Math.random() * pool.length));
    setGoodMoves(0);
    setAttempts(0);
    setStreak(0);
    setBestStreak(0);
    setFlash(null);
    setConfirmEnd(false);
    setBoardRev((r) => r + 1);
  };

  const pauseStorm = () => {
    if (phase === 'running') {
      window.clearTimeout(advanceTimerRef.current);
      setConfirmEnd(false);
      setPhase('paused');
    } else if (phase === 'paused') {
      setPhase('running');
    }
  };

  const requestEndRun = () => {
    if (phase === 'finished' || phase === 'ready') return;
    window.clearTimeout(advanceTimerRef.current);
    setConfirmEnd(true);
  };

  const confirmEndRun = () => {
    window.clearTimeout(advanceTimerRef.current);
    setConfirmEnd(false);
    setPhase('finished');
  };

  const handleMove = (move, nextFen) => {
    if (phase !== 'running' || confirmEnd || !current || flash) return;
    const playedUci = `${move.from}${move.to}${move.promotion || ''}`.toLowerCase();
    const expectedUci = String(current.answerUci || current.solution?.[0] || '').toLowerCase();
    let isMate = false;
    try { isMate = new Chess(nextFen).isCheckmate(); } catch (_err) { /* ignore */ }
    const ok = playedUci === expectedUci || isMate;

    playPuzzleResultFeedback(ok);
    setFlash(ok ? 'good' : 'miss');
    setAttempts((a) => a + 1);
    if (ok) {
      setGoodMoves((g) => g + 1);
      setStreak((s) => {
        const next = s + 1;
        setBestStreak((b) => Math.max(b, next));
        return next;
      });
    } else {
      setStreak(0);
    }

    advanceTimerRef.current = window.setTimeout(() => {
      setFlash(null);
      setCursor((c) => (c + 1) % pool.length);
      setBoardRev((r) => r + 1);
    }, 340);
  };

  const skipPosition = () => {
    if (phase !== 'running' || confirmEnd) return;
    setCursor((c) => (c + 1) % pool.length);
    setBoardRev((r) => r + 1);
  };

  const accuracy = attempts ? Math.round((goodMoves / attempts) * 100) : 0;

  const content = (
    <section className="intuition-storm-hub" data-testid="intuition-storm-page">
      <div className="storm-stats-strip" aria-label="Intuition Storm live stats">
        <div className="storm-stat">
          <span><Timer size={11} aria-hidden="true" /> Clock</span>
          <strong data-testid="storm-clock">{formatClock(secondsLeft)}</strong>
        </div>
        <div className="storm-stat is-score">
          <span>Score</span>
          <strong data-testid="storm-score">{goodMoves}</strong>
        </div>
        <div className="storm-stat">
          <span>Streak</span>
          <strong data-testid="storm-streak">{streak}</strong>
        </div>
        <div className="storm-stat">
          <span><Trophy size={11} aria-hidden="true" /> Best</span>
          <strong>{bestScore}</strong>
        </div>
      </div>

      {current ? (
        <div className="storm-grid">
          <BoardFrame className={`storm-board-frame${flash === 'good' ? ' is-flash-good' : flash === 'miss' ? ' is-flash-miss' : ''}`}>
            <Board
              key={`${current.puzzleKey}-${boardRev}`}
              fen={current.prevFen}
              orientation={current.color === 'b' ? 'b' : 'w'}
              interactive={phase === 'running' && !confirmEnd && !flash}
              onMove={phase === 'running' && !confirmEnd ? handleMove : undefined}
            />
          </BoardFrame>

          <aside className="storm-panel">
            {phase === 'ready' && (
              <div data-testid="storm-ready">
                <span className="eyebrow">3:00 Blitz</span>
                <h2>Ready to start?</h2>
                <p>Find the best move in {pool.length} random positions before the clock runs out.</p>
                <div className="button-row">
                  <button type="button" className="primary compact" data-testid="storm-start-btn" onClick={startStorm}>
                    <Play size={15} aria-hidden="true" /> Start 3:00 Storm
                  </button>
                </div>
              </div>
            )}

            {phase === 'running' && (
              <div data-testid="storm-running">
                <span className="eyebrow">{current.color === 'b' ? 'Black' : 'White'} to play</span>
                <h2>Find the strongest move</h2>
                <p>{current.source ? formatSourceAttribution(current).caption : 'Random training position'}</p>
                <div className="storm-metrics">
                  <div className="storm-metric">
                    <span>Accuracy</span>
                    <strong>{accuracy}%</strong>
                    <small>{goodMoves} / {attempts}</small>
                  </div>
                  <div className="storm-metric">
                    <span>Best Streak</span>
                    <strong>{bestStreak}</strong>
                    <small>current: {streak}</small>
                  </div>
                </div>
                {confirmEnd ? (
                  <div className="storm-confirm" role="alertdialog" aria-label="End this run?">
                    <p>End this run now? Your score will be saved.</p>
                    <div className="button-row">
                      <button type="button" className="primary compact" data-testid="storm-confirm-end-btn" onClick={confirmEndRun}>
                        End run
                      </button>
                      <button type="button" className="secondary compact" data-testid="storm-keep-playing-btn" onClick={() => setConfirmEnd(false)}>
                        Keep playing
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="button-row">
                    <button type="button" className="secondary compact" data-testid="storm-pause-btn" onClick={pauseStorm}>
                      <Pause size={14} aria-hidden="true" /> Pause
                    </button>
                    <button type="button" className="secondary compact" onClick={skipPosition}>
                      Skip position
                    </button>
                    <button type="button" className="ghost compact" data-testid="storm-end-btn" onClick={requestEndRun}>
                      End Run
                    </button>
                  </div>
                )}
              </div>
            )}

            {phase === 'paused' && (
              <div data-testid="storm-paused">
                <span className="eyebrow">Paused</span>
                <h2>Storm paused</h2>
                <p>Your clock is stopped. Resume when you are ready.</p>
                {confirmEnd ? (
                  <div className="storm-confirm" role="alertdialog" aria-label="End this run?">
                    <p>End this run now? Your score will be saved.</p>
                    <div className="button-row">
                      <button type="button" className="primary compact" data-testid="storm-confirm-end-btn" onClick={confirmEndRun}>
                        End run
                      </button>
                      <button type="button" className="secondary compact" data-testid="storm-keep-playing-btn" onClick={() => setConfirmEnd(false)}>
                        Keep playing
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="button-row">
                    <button type="button" className="primary compact" data-testid="storm-resume-btn" onClick={pauseStorm}>
                      <Play size={14} aria-hidden="true" /> Resume
                    </button>
                    <button type="button" className="ghost compact" data-testid="storm-end-btn" onClick={requestEndRun}>
                      End Run
                    </button>
                  </div>
                )}
              </div>
            )}

            {phase === 'finished' && (
              <div data-testid="storm-finished">
                <span className="eyebrow">Storm Complete</span>
                <h2>{goodMoves} good moves in 3 minutes</h2>
                <p>
                  Accuracy: <strong>{accuracy}%</strong> ({goodMoves} of {attempts} attempts) · Best streak: <strong>{bestStreak}</strong> · All-time best: <strong>{bestScore}</strong>.
                </p>
                <div className="button-row">
                  <button type="button" className="primary compact" data-testid="storm-restart-btn" onClick={startStorm}>
                    <RotateCcw size={15} aria-hidden="true" /> Play Again
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      ) : (
        <EmptyState
          icon={Flame}
          title="No intuition puzzles available"
          description="The puzzle database returned no playable positions."
        />
      )}
    </section>
  );

  if (embedded) return content;

  return (
    <BoardPageLayout
      className="occ-drill-page puzzle-page puzzle-mode-storm"
      eyebrow={<><Flame size={13} aria-hidden="true" /> 3-Minute Blitz</>}
      title="Intuition Storm"
    >
      {content}
    </BoardPageLayout>
  );
}
