import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { readInteractionPreferences } from '../../state/appearance.js';
import { playFeedbackTones } from '../../utils/audio.js';
import './mobile-pgn-dial.css';

const TAU = 0.16;
const RUBBER_BAND = 0.25;
const TAP_SLOP = 5;
const RAPID_VELOCITY = 650;
const MAX_VELOCITY = 4000;
const GESTURE_EVENT = 'occ:ply-gesture';
const NEXT_SPRING_OMEGA = 26;
const QUALITY_LABELS = {
  brilliant: 'Brilliant',
  great: 'Great move',
  best: 'Best move',
  excellent: 'Excellent',
  good: 'Good',
  book: 'Book move',
  'only-move': 'Only move',
  forced: 'Only Legal Move',
  inaccuracy: 'Inaccuracy',
  mistake: 'Mistake',
  miss: 'Miss',
  blunder: 'Blunder'
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function prefersReducedMotion() {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  } catch (_error) {
    return false;
  }
}

function dispatchGesture(mode) {
  try {
    window.dispatchEvent(new CustomEvent(GESTURE_EVENT, { detail: { mode } }));
  } catch (_error) { /* non-browser environment */ }
}

function vibrateTick() {
  try {
    navigator.vibrate?.(4);
  } catch (_error) { /* haptics optional */ }
}

function playSoftTick() {
  try {
    if (!readInteractionPreferences().sounds) return;
    playFeedbackTones([[720, 0, 0.025]]);
  } catch (_error) { /* audio optional */ }
}

/**
 * Inertial flat-disc PGN scrubber for mobile review and analysis.
 *
 * Pointer velocity is sampled over the last ~90 ms and projected with
 * x + v * tau; the nearest ply chip is snapped to dead center and a critically
 * damped spring coasts the strip to rest. Rubber-band resistance is 0.25x at
 * the first and last ply, and pointerdown catches an in-flight coast at once.
 */
export function MobilePgnDial({
  moves = [],
  currentPly = -1,
  onSelectPly,
  className = '',
  testId = 'mobile-pgn-dial',
  ariaLabel = 'Move timeline. Swipe left or right to scrub through moves.'
}) {
  const safeMoves = Array.isArray(moves) ? moves : [];
  const count = safeMoves.length;
  const [activePly, setActivePly] = useState(currentPly);
  const [visualMode, setVisualMode] = useState('idle');
  const rootRef = useRef(null);
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const chipRefs = useRef([]);
  const centersRef = useRef([]);
  const widthRef = useRef(0);
  const offsetRef = useRef(0);
  const rafRef = useRef(null);
  const settleTimerRef = useRef(null);
  const pointerRef = useRef(null);
  const modeRef = useRef('idle');
  const activeRef = useRef(currentPly);
  const lastEmittedRef = useRef(currentPly);
  const lastGestureRef = useRef('idle');
  const suppressClickRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const onSelectRef = useRef(onSelectPly);
  onSelectRef.current = onSelectPly;

  const movesKey = useMemo(
    () => safeMoves.map((move) => `${move?.moveNumber || ''}${move?.color || ''}${move?.san || ''}${move?.classification?.type || ''}`).join('|'),
    [safeMoves]
  );

  const nearestIndexForOffset = useCallback((offset) => {
    const centers = centersRef.current;
    const width = widthRef.current;
    let best = -1;
    let bestDistance = Infinity;
    for (let i = 0; i < count; i += 1) {
      const center = centers[i];
      if (center == null) continue;
      const distance = Math.abs(offset + center - width / 2);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    }
    return best;
  }, [count]);

  const snapForIndex = useCallback((index) => {
    const width = widthRef.current;
    const centers = centersRef.current;
    if (!width || !count) return 0;
    const center = centers[clamp(index, 0, count - 1)];
    return center == null ? 0 : width / 2 - center;
  }, [count]);

  const emitGestureMode = useCallback((mode) => {
    if (lastGestureRef.current === mode) return;
    lastGestureRef.current = mode;
    dispatchGesture(mode);
  }, []);

  const applyOffset = useCallback((offset) => {
    offsetRef.current = offset;
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(${offset}px, 0, 0)`;
    }
    const width = widthRef.current;
    const centers = centersRef.current;
    const chips = chipRefs.current;
    const half = Math.max(120, width * 0.42);
    for (let i = 0; i < chips.length; i += 1) {
      const el = chips[i];
      const center = centers[i];
      if (!el || center == null) continue;
      const distance = Math.abs(offset + center - width / 2);
      const t = Math.min(1, distance / half);
      const opacity = 0.55 + 0.45 * (1 - t);
      const scale = 0.9 + 0.1 * (1 - t);
      el.style.opacity = opacity.toFixed(3);
      el.style.transform = `translateZ(0) scale(${scale.toFixed(3)})`;
    }
  }, []);

  const stopRaf = useCallback(() => {
    if (rafRef.current != null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const tickForPly = useCallback(() => {
    vibrateTick();
    playSoftTick();
  }, []);

  const finishSettle = useCallback(() => {
    stopRaf();
    modeRef.current = 'idle';
    setVisualMode('settling');
    emitGestureMode('settle');
    if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current);
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      emitGestureMode('idle');
      setVisualMode('idle');
    }, 150);
  }, [emitGestureMode, stopRaf]);

  const measure = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport || !count) return;
    const width = viewport.clientWidth || 0;
    if (!width) return;
    widthRef.current = width;
    const centers = [];
    for (let i = 0; i < count; i += 1) {
      const el = chipRefs.current[i];
      centers[i] = el ? el.offsetLeft + el.offsetWidth / 2 : null;
    }
    centersRef.current = centers;
    if (modeRef.current === 'idle' && !pointerRef.current) {
      const active = activeRef.current;
      const index = active >= 0 ? clamp(active, 0, count - 1) : 0;
      const center = centers[index];
      applyOffset(center == null ? 0 : width / 2 - center);
    } else {
      applyOffset(offsetRef.current);
    }
  }, [applyOffset, count]);

  const springTo = useCallback((targetOffset, initialVelocity, omega, { gestureMode = 'drag', onDone } = {}) => {
    stopRaf();
    if (!count) {
      onDone?.();
      return;
    }
    if (reducedMotionRef.current) {
      applyOffset(targetOffset);
      onDone?.();
      return;
    }
    const startOffset = offsetRef.current;
    const A = startOffset - targetOffset;
    // Keep the critically damped spring monotonic (no overshoot past the target).
    const criticalVelocity = -omega * A;
    const boundedVelocity = A > 0
      ? Math.max(initialVelocity, criticalVelocity)
      : A < 0
        ? Math.min(initialVelocity, criticalVelocity)
        : initialVelocity;
    const B = boundedVelocity + omega * A;
    const startTime = performance.now();
    modeRef.current = 'coast';
    setVisualMode('coast');
    let lastRapid = null;
    const step = (now) => {
      const t = Math.max(0, (now - startTime) / 1000);
      const decay = Math.exp(-omega * t);
      const x = targetOffset + (A + B * t) * decay;
      const v = (B - omega * (A + B * t)) * decay;
      const rapid = gestureMode === 'drag' && Math.abs(v) > RAPID_VELOCITY;
      const mode = rapid ? 'rapid' : gestureMode;
      if (mode !== lastRapid) {
        lastRapid = mode;
        emitGestureMode(mode);
      }
      applyOffset(x);
      const nearest = nearestIndexForOffset(x);
      if (gestureMode === 'drag' && nearest >= 0 && nearest !== activeRef.current) {
        activeRef.current = nearest;
        setActivePly(nearest);
        tickForPly();
        if (lastEmittedRef.current !== nearest) {
          lastEmittedRef.current = nearest;
          onSelectRef.current?.(nearest);
        }
      }
      if ((Math.abs(x - targetOffset) < 0.35 && Math.abs(v) < 6) || t > 1.5) {
        applyOffset(targetOffset);
        rafRef.current = null;
        if (gestureMode === 'drag') {
          const finalIndex = nearestIndexForOffset(targetOffset);
          if (finalIndex >= 0 && finalIndex !== activeRef.current) {
            activeRef.current = finalIndex;
            setActivePly(finalIndex);
            tickForPly();
            if (lastEmittedRef.current !== finalIndex) {
              lastEmittedRef.current = finalIndex;
              onSelectRef.current?.(finalIndex);
            }
          }
        }
        onDone?.();
        return;
      }
      rafRef.current = window.requestAnimationFrame(step);
    };
    rafRef.current = window.requestAnimationFrame(step);
  }, [applyOffset, count, emitGestureMode, nearestIndexForOffset, stopRaf, tickForPly]);

  const selectIndex = useCallback((rawIndex, { emit = true, tick = true } = {}) => {
    if (!count) return;
    const next = rawIndex < 0 ? -1 : clamp(rawIndex, 0, count - 1);
    if (activeRef.current !== next) {
      activeRef.current = next;
      setActivePly(next);
      if (tick) tickForPly();
    }
    if (emit && lastEmittedRef.current !== next) {
      lastEmittedRef.current = next;
      onSelectRef.current?.(next);
    }
    if (settleTimerRef.current) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    const centerIndex = next < 0 ? 0 : next;
    springTo(snapForIndex(centerIndex), 0, NEXT_SPRING_OMEGA, { gestureMode: 'step', onDone: finishSettle });
  }, [count, finishSettle, snapForIndex, springTo, tickForPly]);

  // Keep reduced-motion preference current.
  useEffect(() => {
    reducedMotionRef.current = prefersReducedMotion();
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => { reducedMotionRef.current = mq.matches; };
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  // Measure chip centers after layout, font load, and width changes.
  useLayoutEffect(() => {
    measure();
  }, [measure, movesKey]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => measure());
    observer.observe(viewport);
    const track = trackRef.current;
    if (track) observer.observe(track);
    return () => observer.disconnect();
  }, [measure]);

  useEffect(() => {
    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => { if (!cancelled) measure(); }).catch(() => {});
    }
    return () => { cancelled = true; };
  }, [measure]);

  // Sync external ply changes (transport buttons, autoplay, keyboard shortcuts).
  useEffect(() => {
    activeRef.current = currentPly;
    lastEmittedRef.current = currentPly;
    setActivePly(currentPly);
    if (!count) return;
    if (pointerRef.current || modeRef.current !== 'idle') return;
    const index = currentPly >= 0 ? clamp(currentPly, 0, count - 1) : 0;
    if (!widthRef.current || centersRef.current[index] == null) return;
    if (settleTimerRef.current) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    const targetOffset = snapForIndex(index);
    if (Math.abs(offsetRef.current - targetOffset) < 0.35) {
      applyOffset(targetOffset);
      return;
    }
    springTo(targetOffset, 0, NEXT_SPRING_OMEGA, { gestureMode: 'step', onDone: finishSettle });
  }, [applyOffset, count, currentPly, finishSettle, snapForIndex, springTo]);

  useEffect(() => () => {
    stopRaf();
    if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current);
    dispatchGesture('idle');
  }, [stopRaf]);

  const handlePointerDown = (event) => {
    if (!count || pointerRef.current) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    suppressClickRef.current = false;
    stopRaf();
    if (settleTimerRef.current) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    modeRef.current = 'drag';
    setVisualMode('drag');
    emitGestureMode('drag');
    const target = event.target instanceof Element ? event.target.closest('[data-dial-ply]') : null;
    const downChipIndex = target ? Number(target.getAttribute('data-dial-ply')) : null;
    const now = performance.now();
    pointerRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      lastTime: now,
      startOffset: offsetRef.current,
      samples: [{ x: event.clientX, t: now }],
      downChipIndex: Number.isFinite(downChipIndex) ? downChipIndex : null,
      dragging: false
    };
  };

  const handlePointerMove = (event) => {
    const p = pointerRef.current;
    if (!p || event.pointerId !== p.id) return;
    const dx = event.clientX - p.startX;
    const dy = event.clientY - p.startY;
    if (!p.dragging) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 6) {
        pointerRef.current = null;
        modeRef.current = 'idle';
        setVisualMode('idle');
        emitGestureMode('idle');
        return;
      }
      if (Math.abs(dx) <= TAP_SLOP) return;
      p.dragging = true;
      try { viewportRef.current?.setPointerCapture?.(p.id); } catch (_error) { /* optional */ }
      setVisualMode('drag');
      emitGestureMode('drag');
    }
    event.preventDefault?.();
    const now = performance.now();
    p.samples.push({ x: event.clientX, t: now });
    if (p.samples.length > 12) p.samples.shift();
    p.lastX = event.clientX;
    p.lastTime = now;
    let next = p.startOffset + dx;
    const minOffset = snapForIndex(count - 1);
    const maxOffset = snapForIndex(0);
    if (reducedMotionRef.current) {
      next = clamp(next, Math.min(minOffset, maxOffset), Math.max(minOffset, maxOffset));
    } else if (next > maxOffset) {
      next = maxOffset + (next - maxOffset) * RUBBER_BAND;
    } else if (next < minOffset) {
      next = minOffset + (next - minOffset) * RUBBER_BAND;
    }
    applyOffset(next);
    const nearest = nearestIndexForOffset(next);
    if (nearest >= 0 && nearest !== activeRef.current) {
      activeRef.current = nearest;
      setActivePly(nearest);
      tickForPly();
      if (lastEmittedRef.current !== nearest) {
        lastEmittedRef.current = nearest;
        onSelectRef.current?.(nearest);
      }
    }
  };

  const finishPointer = (event, cancelled = false) => {
    const p = pointerRef.current;
    if (!p || event.pointerId !== p.id) return;
    pointerRef.current = null;
    try {
      if (viewportRef.current?.hasPointerCapture?.(p.id)) viewportRef.current.releasePointerCapture(p.id);
    } catch (_error) { /* optional */ }
    if (!p.dragging) {
      const targetIndex = p.downChipIndex != null ? p.downChipIndex : nearestIndexForOffset(offsetRef.current);
      if (targetIndex != null && targetIndex >= 0) {
        suppressClickRef.current = true;
        window.setTimeout(() => { suppressClickRef.current = false; }, 90);
        selectIndex(targetIndex, { emit: true, tick: true });
      } else {
        modeRef.current = 'idle';
        setVisualMode('idle');
        emitGestureMode('idle');
      }
      return;
    }
    suppressClickRef.current = true;
    window.setTimeout(() => { suppressClickRef.current = false; }, 90);
    const now = performance.now();
    let velocity = 0;
    if (!cancelled) {
      const samples = p.samples.filter((sample) => now - sample.t <= 96);
      if (samples.length >= 2 && now - p.lastTime <= 90) {
        const first = samples[0];
        const last = samples[samples.length - 1];
        const dt = (last.t - first.t) / 1000;
        if (dt > 0.008) velocity = clamp((last.x - first.x) / dt, -MAX_VELOCITY, MAX_VELOCITY);
      }
    }
    const projected = offsetRef.current + velocity * TAU;
    let targetIndex = nearestIndexForOffset(cancelled ? offsetRef.current : projected);
    if (targetIndex < 0) targetIndex = clamp(activeRef.current >= 0 ? activeRef.current : 0, 0, Math.max(0, count - 1));
    const targetOffset = snapForIndex(targetIndex);
    const resolvedVelocity = cancelled ? 0 : velocity;
    if (reducedMotionRef.current || Math.abs(offsetRef.current - targetOffset) < 0.35) {
      activeRef.current = targetIndex;
      setActivePly(targetIndex);
      if (lastEmittedRef.current !== targetIndex) {
        lastEmittedRef.current = targetIndex;
        onSelectRef.current?.(targetIndex);
      }
      applyOffset(targetOffset);
      finishSettle();
      return;
    }
    const omega = Math.abs(resolvedVelocity) > 750 ? 12.5 : 20;
    springTo(targetOffset, resolvedVelocity, omega, { gestureMode: 'drag', onDone: finishSettle });
  };

  const handleKeyDown = (event) => {
    if (!count) return;
    const base = activeRef.current >= 0 ? activeRef.current : -1;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      if (base > 0) selectIndex(base - 1, { emit: true, tick: true });
      else if (base === 0) selectIndex(-1, { emit: true, tick: true });
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      event.stopPropagation();
      selectIndex(Math.min(count - 1, base + 1), { emit: true, tick: true });
    } else if (event.key === 'Home') {
      event.preventDefault();
      event.stopPropagation();
      selectIndex(-1, { emit: true, tick: true });
    } else if (event.key === 'End') {
      event.preventDefault();
      event.stopPropagation();
      selectIndex(count - 1, { emit: true, tick: true });
    }
  };

  const handleChipClick = (event, index) => {
    if (suppressClickRef.current) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    selectIndex(index, { emit: true, tick: true });
  };

  if (!count) return null;
  const tabbableIndex = activePly >= 0 ? clamp(activePly, 0, count - 1) : 0;

  return (
    <div
      ref={rootRef}
      className={`occ-mobile-pgn-dial${visualMode === 'drag' ? ' is-dragging' : ''}${visualMode === 'coast' ? ' is-coasting' : ''}${visualMode === 'settling' ? ' is-settling' : ''}${className ? ` ${className}` : ''}`}
      data-testid={testId}
      data-active-ply={activePly}
      data-mode={visualMode}
      onKeyDown={handleKeyDown}
    >
      <span className="occ-mobile-pgn-dial-notch" aria-hidden="true" />
      <div
        ref={viewportRef}
        className="occ-mobile-pgn-dial-viewport"
        role="group"
        aria-label={ariaLabel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => finishPointer(event, false)}
        onPointerCancel={(event) => finishPointer(event, true)}
      >
        <div ref={trackRef} className="occ-mobile-pgn-dial-track" role="presentation">
          {safeMoves.map((move, index) => {
            const type = move?.classification?.type || '';
            const isActive = activePly === index;
            const isWhite = move?.color === 'w';
            const label = [
              `Move ${move?.moveNumber ?? ''}${isWhite ? '.' : '...'} ${move?.san || ''}`.replace(/\s+/g, ' ').trim(),
              type ? QUALITY_LABELS[type] || type : ''
            ].filter(Boolean).join(', ');
            return (
              <button
                key={`${index}-${move?.san || ''}-${move?.moveNumber || ''}`}
                ref={(el) => { chipRefs.current[index] = el; }}
                type="button"
                className={`occ-mobile-pgn-dial-chip${isActive ? ' is-active' : ''}${isWhite ? ' is-white' : ' is-black'}`}
                data-dial-ply={index}
                data-ply={index}
                tabIndex={index === tabbableIndex ? 0 : -1}
                aria-label={label}
                aria-current={isActive ? 'step' : undefined}
                onClick={(event) => handleChipClick(event, index)}
              >
                {isWhite && <span className="occ-mobile-pgn-dial-num">{move?.moveNumber}.</span>}
                <span className="occ-mobile-pgn-dial-san">{move?.san}</span>
                {type && (
                  <span className={`occ-mobile-pgn-dial-dot is-${type}`} data-type={type} aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default MobilePgnDial;
