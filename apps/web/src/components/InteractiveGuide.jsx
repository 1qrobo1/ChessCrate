import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Compass, SkipForward, X } from 'lucide-react';
import '../interactive-guide.css';

const GUIDE_STORAGE_KEY = 'occ.interactiveGuide.v1.seen';
const VIEWPORT_MARGIN = 12;
const BUBBLE_GAP = 14;
const RING_PAD = 4;

export const GUIDE_STEPS = [
  {
    id: 'dashboard',
    title: 'Your Chess Dashboard',
    body: 'Track your accuracy, rating trend, and daily training focus from one home screen. Click Dashboard or press Next.',
    selectors: ['[data-guide-target="nav-dashboard"]'],
    route: 'dashboard'
  },
  {
    id: 'review-nav',
    title: 'Open Game Review',
    body: 'Click Game Review to pick any saved game or import recent games from Chess.com and Lichess for Stockfish 19 analysis.',
    selectors: ['[data-guide-target="nav-review"]'],
    route: 'review'
  },
  {
    id: 'review-actions',
    title: 'Review or Practice Mistakes',
    body: 'Start a full move-by-move review or jump straight into Practice mode to replay your own missed tactics.',
    selectors: [
      '[data-guide-target="review-start-cta"]',
      '[data-guide-target="review-picker-card"]',
      '[data-guide-target="nav-review"]'
    ],
    route: 'review'
  },
  {
    id: 'settings-nav',
    title: 'Settings & Customise',
    body: 'Open Settings to switch themes, customise your navigation bar, connect chess accounts, or tune analysis speed. Click Settings now.',
    selectors: ['[data-guide-target="nav-settings"]', '[data-guide-target="nav-more"]'],
    route: 'settings'
  },
  {
    id: 'replay-guide',
    title: 'Replay This Guide Anytime',
    body: 'You can restart this interactive walkthrough from Settings whenever you want—without erasing your saved games or preferences.',
    selectors: [
      '[data-guide-target="settings-replay-guide"]',
      '[data-guide-target="nav-settings"]'
    ],
    route: 'settings'
  }
];

export function hasSeenInteractiveGuide() {
  try {
    return window.localStorage.getItem(GUIDE_STORAGE_KEY) === '1';
  } catch {
    return true;
  }
}

export function markInteractiveGuideSeen() {
  try {
    window.localStorage.setItem(GUIDE_STORAGE_KEY, '1');
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function isElementVisible(el) {
  if (!el || typeof el.getBoundingClientRect !== 'function') return false;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
  return true;
}

function findVisibleTarget(selectors) {
  if (typeof document === 'undefined') return null;
  for (const selector of selectors || []) {
    const matches = document.querySelectorAll(selector);
    for (const el of matches) {
      if (isElementVisible(el)) return el;
    }
  }
  return null;
}

function isBottomBarElement(el, rect, vh) {
  if (!el) return false;
  if (el.closest?.('.occ-mobile-tabbar, .occ-dock')) return true;
  return rect.bottom > vh - 110;
}

function computeBubblePosition(rect, bubbleW, bubbleH, vw, vh, targetEl) {
  if (!rect) {
    return {
      placement: 'center',
      left: Math.max(VIEWPORT_MARGIN, Math.round((vw - bubbleW) / 2)),
      top: Math.max(VIEWPORT_MARGIN, Math.round((vh - bubbleH) / 2)),
      arrowOffset: Math.round(bubbleW / 2)
    };
  }

  const bottomAnchored = isBottomBarElement(targetEl, rect, vh);
  const spaceAbove = rect.top - VIEWPORT_MARGIN;
  const spaceBelow = vh - rect.bottom - VIEWPORT_MARGIN;
  const spaceRight = vw - rect.right - VIEWPORT_MARGIN;
  const spaceLeft = rect.left - VIEWPORT_MARGIN;

  let placement = 'bottom';
  if (bottomAnchored) {
    placement = 'top';
  } else if (rect.left < 280 && spaceRight >= bubbleW + BUBBLE_GAP && vw >= 768) {
    placement = 'right';
  } else if (spaceBelow >= bubbleH + BUBBLE_GAP) {
    placement = 'bottom';
  } else if (spaceAbove >= bubbleH + BUBBLE_GAP) {
    placement = 'top';
  } else if (spaceRight >= bubbleW + BUBBLE_GAP) {
    placement = 'right';
  } else if (spaceLeft >= bubbleW + BUBBLE_GAP) {
    placement = 'left';
  } else {
    placement = spaceAbove >= spaceBelow ? 'top' : 'bottom';
  }

  const targetCenterX = rect.left + rect.width / 2;
  const targetCenterY = rect.top + rect.height / 2;

  let left = VIEWPORT_MARGIN;
  let top = VIEWPORT_MARGIN;
  let arrowOffset = Math.round(bubbleW / 2);

  if (placement === 'top') {
    left = Math.round(targetCenterX - bubbleW / 2);
    left = Math.max(VIEWPORT_MARGIN, Math.min(vw - bubbleW - VIEWPORT_MARGIN, left));
    top = Math.round(rect.top - RING_PAD - BUBBLE_GAP - bubbleH);
    top = Math.max(VIEWPORT_MARGIN, Math.min(rect.top - RING_PAD - 8 - bubbleH, top));
    arrowOffset = Math.round(Math.max(20, Math.min(bubbleW - 20, targetCenterX - left)));
  } else if (placement === 'bottom') {
    left = Math.round(targetCenterX - bubbleW / 2);
    left = Math.max(VIEWPORT_MARGIN, Math.min(vw - bubbleW - VIEWPORT_MARGIN, left));
    top = Math.round(rect.bottom + RING_PAD + BUBBLE_GAP);
    top = Math.max(VIEWPORT_MARGIN, Math.min(vh - bubbleH - VIEWPORT_MARGIN, top));
    arrowOffset = Math.round(Math.max(20, Math.min(bubbleW - 20, targetCenterX - left)));
  } else if (placement === 'right') {
    left = Math.round(rect.right + RING_PAD + BUBBLE_GAP);
    left = Math.max(VIEWPORT_MARGIN, Math.min(vw - bubbleW - VIEWPORT_MARGIN, left));
    top = Math.round(targetCenterY - bubbleH / 2);
    top = Math.max(VIEWPORT_MARGIN, Math.min(vh - bubbleH - VIEWPORT_MARGIN, top));
    arrowOffset = Math.round(Math.max(20, Math.min(bubbleH - 20, targetCenterY - top)));
  } else {
    left = Math.round(rect.left - RING_PAD - BUBBLE_GAP - bubbleW);
    left = Math.max(VIEWPORT_MARGIN, Math.min(vw - bubbleW - VIEWPORT_MARGIN, left));
    top = Math.round(targetCenterY - bubbleH / 2);
    top = Math.max(VIEWPORT_MARGIN, Math.min(vh - bubbleH - VIEWPORT_MARGIN, top));
    arrowOffset = Math.round(Math.max(20, Math.min(bubbleH - 20, targetCenterY - top)));
  }

  return { placement, left, top, arrowOffset };
}

export function InteractiveGuide({ open, stepIndex = 0, onStepChange, onClose, onNavigate }) {
  const bubbleRef = useRef(null);
  const targetElRef = useRef(null);
  const previousFocusRef = useRef(null);
  const [targetRect, setTargetRect] = useState(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900
  }));
  const [bubbleSize, setBubbleSize] = useState({ w: 320, h: 176 });

  const totalSteps = GUIDE_STEPS.length;
  const safeIndex = Math.max(0, Math.min(totalSteps - 1, stepIndex));
  const step = GUIDE_STEPS[safeIndex];
  const isLast = safeIndex === totalSteps - 1;

  const advanceStep = useCallback(() => {
    if (safeIndex + 1 >= totalSteps) {
      markInteractiveGuideSeen();
      onClose?.();
      return;
    }
    const nextStep = GUIDE_STEPS[safeIndex + 1];
    if (nextStep?.route && typeof onNavigate === 'function') {
      if (nextStep.id === 'replay-guide') {
        onNavigate('settings', 'review');
      } else if (nextStep.id === 'review-actions') {
        onNavigate('review');
      }
    }
    onStepChange?.(safeIndex + 1);
  }, [safeIndex, totalSteps, onClose, onStepChange, onNavigate]);

  const skipTour = useCallback(() => {
    markInteractiveGuideSeen();
    onClose?.();
  }, [onClose]);

  const skipStep = useCallback(() => {
    if (safeIndex + 1 >= totalSteps) {
      skipTour();
      return;
    }
    // Skip advances the guide in place without moving the player to another route.
    onStepChange?.(safeIndex + 1);
  }, [safeIndex, totalSteps, onStepChange, skipTour]);

  const measure = useCallback(() => {
    if (!open || !step) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport((prev) => (prev.w === vw && prev.h === vh ? prev : { w: vw, h: vh }));

    const el = findVisibleTarget(step.selectors);
    targetElRef.current = el;
    if (el) {
      const r = el.getBoundingClientRect();
      setTargetRect({
        top: r.top,
        left: r.left,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height
      });
    } else {
      setTargetRect(null);
    }

    if (bubbleRef.current) {
      const br = bubbleRef.current.getBoundingClientRect();
      if (br.width > 0 && br.height > 0) {
        setBubbleSize((prev) => (
          Math.abs(prev.w - br.width) < 1 && Math.abs(prev.h - br.height) < 1
            ? prev
            : { w: br.width, h: br.height }
        ));
      }
    }
  }, [open, step]);

  // Ensure target is scrolled into view when step changes (except fixed nav chrome)
  useEffect(() => {
    if (!open || !step) return;
    const timer = window.setTimeout(() => {
      const el = findVisibleTarget(step.selectors);
      if (el && !el.closest?.('.occ-mobile-tabbar, .occ-sidebar, .occ-dock, .occ-topbar')) {
        el.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
      }
      measure();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, safeIndex, step, measure]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    measure();
    const onResizeOrScroll = () => measure();
    window.addEventListener('resize', onResizeOrScroll, { passive: true });
    window.addEventListener('scroll', onResizeOrScroll, { capture: true, passive: true });
    const interval = window.setInterval(measure, 250);
    return () => {
      window.removeEventListener('resize', onResizeOrScroll);
      window.removeEventListener('scroll', onResizeOrScroll, { capture: true });
      window.clearInterval(interval);
    };
  }, [open, measure]);

  // Keyboard access: focus the guide, keep Tab inside its controls, Esc skips,
  // and restore the trigger when the guide closes.
  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusTimer = window.setTimeout(() => {
      const bubble = bubbleRef.current;
      const first = bubble?.querySelector('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])');
      (first || bubble)?.focus?.();
    }, 40);
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        skipTour();
        return;
      }
      if (event.key !== 'Tab') return;
      const bubble = bubbleRef.current;
      if (!bubble) return;
      const focusable = [...bubble.querySelectorAll('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')]
        .filter((element) => element.getClientRects().length > 0);
      if (!focusable.length) { event.preventDefault(); bubble.focus?.(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !bubble.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !bubble.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown, true);
      const previous = previousFocusRef.current;
      if (previous && previous.isConnected) previous.focus?.();
    };
  }, [open, skipTour]);

  // Clicking the real highlighted control triggers its native action AND advances the guide
  useEffect(() => {
    if (!open) return undefined;
    const onDocumentClick = (event) => {
      const el = targetElRef.current;
      if (!el) return;
      if (bubbleRef.current?.contains(event.target)) return;
      if (el === event.target || el.contains(event.target)) {
        window.setTimeout(() => {
          advanceStep();
        }, 120);
      }
    };
    document.addEventListener('click', onDocumentClick, { capture: true });
    return () => document.removeEventListener('click', onDocumentClick, { capture: true });
  }, [open, advanceStep]);

  const position = useMemo(
    () => computeBubblePosition(targetRect, bubbleSize.w, bubbleSize.h, viewport.w, viewport.h, targetElRef.current),
    [targetRect, bubbleSize.w, bubbleSize.h, viewport.w, viewport.h]
  );

  if (!open || !step) return null;

  const cutout = targetRect
    ? {
        top: Math.max(0, targetRect.top - RING_PAD),
        left: Math.max(0, targetRect.left - RING_PAD),
        right: Math.min(viewport.w, targetRect.right + RING_PAD),
        bottom: Math.min(viewport.h, targetRect.bottom + RING_PAD)
      }
    : null;

  const arrowStyle =
    position.placement === 'top' || position.placement === 'bottom'
      ? { left: `${position.arrowOffset}px` }
      : position.placement === 'left' || position.placement === 'right'
        ? { top: `${position.arrowOffset}px` }
        : undefined;

  return (
    <div
      className="occ-guide-layer"
      data-testid="interactive-guide"
      data-step-id={step.id}
      data-placement={position.placement}
      role="dialog"
      aria-modal="false"
      aria-label={`Interactive guide: ${step.title}`}
    >
      {/* 4-panel backdrop leaving the highlighted control directly clickable */}
      {cutout ? (
        <>
          <div className="occ-guide-dim" style={{ top: 0, left: 0, right: 0, height: `${cutout.top}px` }} />
          <div className="occ-guide-dim" style={{ top: `${cutout.bottom}px`, left: 0, right: 0, bottom: 0 }} />
          <div className="occ-guide-dim" style={{ top: `${cutout.top}px`, left: 0, width: `${cutout.left}px`, height: `${Math.max(0, cutout.bottom - cutout.top)}px` }} />
          <div className="occ-guide-dim" style={{ top: `${cutout.top}px`, left: `${cutout.right}px`, right: 0, height: `${Math.max(0, cutout.bottom - cutout.top)}px` }} />
          <div
            className="occ-guide-ring"
            data-testid="interactive-guide-ring"
            style={{
              top: `${cutout.top}px`,
              left: `${cutout.left}px`,
              width: `${Math.max(0, cutout.right - cutout.left)}px`,
              height: `${Math.max(0, cutout.bottom - cutout.top)}px`
            }}
            aria-hidden="true"
          />
        </>
      ) : (
        <div className="occ-guide-dim" style={{ inset: 0 }} />
      )}

      <div
        ref={bubbleRef}
        className={`occ-guide-bubble is-placement-${position.placement}`}
        data-testid="interactive-guide-bubble"
        tabIndex={-1}
        style={{
          left: `${position.left}px`,
          top: `${position.top}px`
        }}
      >
        {position.placement !== 'center' && (
          <span
            className="occ-guide-arrow"
            data-testid="interactive-guide-arrow"
            style={arrowStyle}
            aria-hidden="true"
          />
        )}

        <div className="occ-guide-head">
          <span className="occ-guide-step-pill" data-testid="interactive-guide-counter">
            <Compass size={13} aria-hidden="true" />
            <span>{safeIndex + 1} of {totalSteps}</span>
          </span>
          <button
            type="button"
            className="occ-guide-close"
            data-testid="interactive-guide-close"
            onClick={skipTour}
            aria-label="Close tour"
            title="Close tour (Esc)"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <h3 className="occ-guide-title">{step.title}</h3>
        <p className="occ-guide-body">{step.body}</p>

        <div className="occ-guide-actions">
          <button
            type="button"
            className="occ-guide-text-btn"
            data-testid="interactive-guide-skip-tour"
            onClick={skipTour}
          >
            Skip tour
          </button>
          <div className="occ-guide-actions-right">
            {!isLast && (
              <button
                type="button"
                className="occ-guide-secondary-btn"
                data-testid="interactive-guide-skip-step"
                onClick={skipStep}
              >
                <SkipForward size={13} aria-hidden="true" />
                <span>Skip step</span>
              </button>
            )}
            <button
              type="button"
              className="occ-guide-primary-btn"
              data-testid="interactive-guide-next"
              onClick={advanceStep}
            >
              <span>{isLast ? 'Finish' : 'Next'}</span>
              {isLast ? <Check size={14} aria-hidden="true" /> : <ArrowRight size={14} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
