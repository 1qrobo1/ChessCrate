import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CheckCircle2, Loader2, Pause, Play, X } from 'lucide-react';
import { Button } from './ui/Primitives.jsx';
import { backgroundReviewQueue } from '../state/background-review-queue.js';

function formatGameLabel(activeGame) {
  if (!activeGame) return '';
  if (activeGame.title && String(activeGame.title).trim()) return String(activeGame.title).trim();
  const white = activeGame.white ? String(activeGame.white).trim() : '';
  const black = activeGame.black ? String(activeGame.black).trim() : '';
  if (white && black) return `${white} vs ${black}`;
  return white || black || '';
}

/**
 * Quiet, compact status toast for background Stockfish 19 reviews. It renders
 * outside <main> as a fixed, out-of-flow floating pill anchored bottom-right
 * (above the mobile tab bar). The dock wrapper is an invisible, click-through
 * fit-content slot (transparent, no border/shadow/blur, pointer-events: none)
 * and only the pill itself is interactive, so it never reserves a full-width
 * bar or steals viewport height from the page.
 */
export function BackgroundReviewPill({ hidden = false, onOpenAudit }) {
  const location = useLocation();
  const [status, setStatus] = useState(() => backgroundReviewQueue.status());
  const [dismissedKey, setDismissedKey] = useState(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const interactionPaused = hovered || focused;
  const lastGameLabelRef = useRef('');
  const previousPathRef = useRef(location.pathname);
  const remainingMsRef = useRef(5000);
  const timerStartedAtRef = useRef(0);

  useEffect(() => {
    return backgroundReviewQueue.subscribeStatus(setStatus);
  }, []);

  const total = status.total || 0;
  const done = status.completed || 0;
  const failed = status.failed || 0;
  const blunders = status.blunderCount || 0;
  const active = (status.pending || 0) > 0 || status.state === 'running' || status.state === 'paused';
  const finished = !active && total > 0 && (done > 0 || failed > 0);
  const stateKey = `${status.state}:${total}:${done}:${failed}:${status.pending || 0}`;

  const currentGameLabel = formatGameLabel(status.activeGame);
  if (currentGameLabel) {
    lastGameLabelRef.current = currentGameLabel;
  }
  const gameLabel = currentGameLabel || (finished ? lastGameLabelRef.current : '');

  useEffect(() => {
    if (active && dismissedKey && !dismissedKey.startsWith(`${status.state}:${total}:`)) {
      setDismissedKey(null);
    }
  }, [active, dismissedKey, status.state, total]);

  const visible = !hidden && (active || finished) && total > 0 && dismissedKey !== stateKey;

  // A completed review toast dismisses itself after five seconds, pausing
  // while the pointer or keyboard focus is inside it. A new completion resets
  // the timer, and route changes dismiss the toast immediately.
  useEffect(() => {
    remainingMsRef.current = 5000;
  }, [stateKey, visible]);

  useEffect(() => {
    if (!visible || !finished || interactionPaused) return undefined;
    timerStartedAtRef.current = Date.now();
    const timer = window.setTimeout(() => setDismissedKey(stateKey), Math.max(0, remainingMsRef.current));
    return () => {
      window.clearTimeout(timer);
      const elapsed = Date.now() - timerStartedAtRef.current;
      remainingMsRef.current = Math.max(0, remainingMsRef.current - elapsed);
    };
  }, [visible, finished, interactionPaused, stateKey]);

  useEffect(() => {
    if (previousPathRef.current === location.pathname) return;
    previousPathRef.current = location.pathname;
    setHovered(false);
    setFocused(false);
    if (finished) setDismissedKey(stateKey);
  }, [location.pathname, finished, stateKey]);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    if (visible) {
      document.body.dataset.bgPillActive = 'true';
    } else {
      delete document.body.dataset.bgPillActive;
    }
    return () => {
      delete document.body.dataset.bgPillActive;
    };
  }, [visible]);

  if (!visible) return null;

  const isPaused = status.state === 'paused';
  const pillState = finished ? 'finished' : (isPaused ? 'paused' : 'running');
  const blunderWord = blunders === 1 ? 'blunder' : 'blunders';
  const statusPrefix = finished
    ? `Review complete ${done}/${total}`
    : isPaused
      ? `Paused ${done}/${total}`
      : `Reviewing ${Math.min(total, done + 1)}/${total}`;
  const customDetail = status.statusText ? String(status.statusText).trim() : '';
  const summaryLine = [
    statusPrefix,
    gameLabel || null,
    customDetail || `${blunders} ${blunderWord}`
  ].filter(Boolean).join(' • ');

  return (
    <div className="occ-bg-review-dock" data-testid="background-review-dock">
      <div
        className="occ-bg-review-pill"
        role="status"
        aria-live="polite"
        data-testid="background-review-pill"
        data-state={pillState}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
        }}
      >
        {finished
          ? <CheckCircle2 size={14} className="occ-bg-review-pill-done-icon" aria-hidden="true" />
          : (!isPaused && <Loader2 size={14} className="spin occ-bg-review-pill-spinner" aria-hidden="true" />)}
        <span className="occ-bg-review-pill-text" title={summaryLine}>
          {summaryLine}
        </span>
        {!finished && (
          <Button
            variant="secondary"
            size="compact"
            className="occ-bg-review-pill-btn"
            data-testid="background-review-pill-toggle"
            aria-label={isPaused ? 'Resume background review' : 'Pause background review'}
            onClick={() => {
              if (isPaused) void backgroundReviewQueue.resume();
              else backgroundReviewQueue.pause();
            }}
          >
            {isPaused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
          </Button>
        )}
        {typeof onOpenAudit === 'function' && blunders > 0 && (
          <Button
            variant="secondary"
            size="compact"
            className="occ-bg-review-pill-btn"
            data-testid="background-review-pill-drill"
            onClick={() => onOpenAudit()}
          >
            Drill
          </Button>
        )}
        <Button
          variant="ghost"
          size="compact"
          className="occ-bg-review-pill-btn occ-bg-review-pill-close"
          data-testid="background-review-pill-close"
          aria-label="Dismiss background review status"
          onClick={() => setDismissedKey(stateKey)}
        >
          <X size={13} aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
