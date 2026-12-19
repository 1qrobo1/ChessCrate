import { useEffect, useRef, useState } from 'react';

const BLOCKED_SELECTOR = [
  '.cm-board-stage',
  '.cm-chessboard',
  '.occ-board-wrap',
  '[data-gesture-ignore="true"]',
  'input',
  'textarea',
  'select',
  '[contenteditable="true"]',
  '[role="slider"]'
].join(', ');

/**
 * Determine whether a gesture starting on `target` must be ignored so chess
 * piece dragging, sliders, text inputs, and horizontal scrollers stay native.
 */
export function isGestureBlockedTarget(target, { horizontal = false } = {}) {
  if (!target || typeof target !== 'object') return false;
  if (typeof target.closest === 'function' && target.closest(BLOCKED_SELECTOR)) {
    return true;
  }
  if (!horizontal) return false;
  let node = target;
  let guard = 0;
  while (node && guard < 12) {
    guard += 1;
    if (typeof node.scrollWidth === 'number' && typeof node.clientWidth === 'number') {
      if (node.scrollWidth > node.clientWidth + 6) {
        let overflowX = '';
        if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function' && node instanceof Element) {
          overflowX = window.getComputedStyle(node).overflowX || '';
        } else if (node.style?.overflowX) {
          overflowX = node.style.overflowX;
        }
        if (overflowX === 'auto' || overflowX === 'scroll') return true;
      }
    }
    node = node.parentElement || null;
  }
  return false;
}

function rubberBandPositive(distance, limit) {
  const safeDist = Math.max(0, Number(distance) || 0);
  const safeLimit = Math.max(1, Number(limit) || 120);
  return (safeDist * safeLimit) / (safeDist + safeLimit);
}

export function computeEdgeBackProgress(dx, maxWidth = 140) {
  const safeDx = Math.max(0, Number(dx) || 0);
  const safeMax = Math.max(40, Number(maxWidth) || 140);
  const damped = safeDx <= safeMax ? safeDx : safeMax + rubberBandPositive(safeDx - safeMax, 60);
  return {
    offsetX: Math.round(damped * 10) / 10,
    progress: Math.max(0, Math.min(1, damped / 88)),
    ready: damped >= 72
  };
}

export function shouldCommitEdgeBack({ offsetX, velocityX = 0, threshold = 72 } = {}) {
  const x = Number(offsetX) || 0;
  const vx = Number(velocityX) || 0;
  return x >= threshold || (x >= 34 && vx >= 0.45);
}

export function computePullDownProgress(dy, threshold = 74) {
  const safeDy = Math.max(0, Number(dy) || 0);
  const safeThreshold = Math.max(40, Number(threshold) || 74);
  const damped = rubberBandPositive(safeDy, safeThreshold * 2.1);
  return {
    offsetY: Math.round(damped * 10) / 10,
    progress: Math.max(0, Math.min(1, damped / safeThreshold)),
    ready: damped >= safeThreshold
  };
}

export function shouldTriggerPullDown({ offsetY, velocityY = 0, threshold = 74 } = {}) {
  const y = Number(offsetY) || 0;
  const vy = Number(velocityY) || 0;
  return y >= threshold || (y >= 46 && vy >= 0.55);
}

export function computeTabScrubIndex({ clientX, rectLeft, rectWidth, tabCount }) {
  const count = Math.max(1, Math.floor(Number(tabCount) || 1));
  const width = Math.max(1, Number(rectWidth) || 1);
  const rel = ((Number(clientX) || 0) - (Number(rectLeft) || 0)) / width;
  const clamped = Math.max(0, Math.min(0.999999, rel));
  return Math.floor(clamped * count);
}

export function resolveHorizontalSwipeAction({
  dx,
  dy,
  vx = 0,
  minDistance = 64,
  maxSlope = 0.58
} = {}) {
  const x = Number(dx) || 0;
  const y = Number(dy) || 0;
  const absX = Math.abs(x);
  const absY = Math.abs(y);
  if (absX < 28) return null;
  if (absY > absX * maxSlope) return null;
  const speed = Math.abs(Number(vx) || 0);
  if (absX < minDistance && !(absX >= 36 && speed >= 0.48)) return null;
  return x < 0 ? 'left' : 'right';
}

function triggerLightHaptic() {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try { navigator.vibrate(10); } catch (_err) { /* ignore */ }
  }
}

/**
 * iOS Left-Edge Interactive Swipe Back gesture.
 * Dragging rightward from the left 28px edge slides in a Liquid Glass chevron
 * indicator and triggers `onBack` upon commit.
 */
export function useEdgeSwipeBack({ enabled = false, edgeWidth = 28, onBack } = {}) {
  const [gesture, setGesture] = useState({ active: false, offsetX: 0, progress: 0, ready: false });
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      setGesture({ active: false, offsetX: 0, progress: 0, ready: false });
      return undefined;
    }

    let tracking = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastTime = 0;
    let velocityX = 0;
    let engaged = false;

    const reset = () => {
      tracking = false;
      engaged = false;
      setGesture({ active: false, offsetX: 0, progress: 0, ready: false });
    };

    const handleStart = (clientX, clientY, target) => {
      if (clientX > edgeWidth) return;
      if (isGestureBlockedTarget(target, { horizontal: false })) return;
      tracking = true;
      engaged = false;
      startX = clientX;
      startY = clientY;
      lastX = clientX;
      lastTime = performance.now();
      velocityX = 0;
    };

    const handleMove = (clientX, clientY, cancelable, preventDefault) => {
      if (!tracking) return;
      const dx = clientX - startX;
      const dy = clientY - startY;
      if (!engaged) {
        if (Math.abs(dy) > 16 && Math.abs(dy) > Math.abs(dx)) {
          tracking = false;
          return;
        }
        if (dx > 10 && dx > Math.abs(dy) * 1.2) {
          engaged = true;
        } else {
          return;
        }
      }
      if (cancelable) preventDefault();
      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      velocityX = (clientX - lastX) / dt;
      lastX = clientX;
      lastTime = now;
      const state = computeEdgeBackProgress(dx);
      setGesture({ active: true, ...state });
    };

    const handleEnd = () => {
      if (!tracking) return;
      const finalDx = lastX - startX;
      const wasEngaged = engaged;
      const state = computeEdgeBackProgress(finalDx);
      reset();
      if (wasEngaged && shouldCommitEdgeBack({ offsetX: state.offsetX, velocityX })) {
        triggerLightHaptic();
        onBackRef.current?.();
      }
    };

    const onTouchStart = (event) => {
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      handleStart(touch.clientX, touch.clientY, event.target);
    };
    const onTouchMove = (event) => {
      if (!tracking || event.touches.length !== 1) return;
      const touch = event.touches[0];
      handleMove(touch.clientX, touch.clientY, event.cancelable, () => event.preventDefault());
    };
    const onPointerDown = (event) => {
      if (event.pointerType === 'touch') return;
      if (event.button !== 0) return;
      handleStart(event.clientX, event.clientY, event.target);
    };
    const onPointerMove = (event) => {
      if (event.pointerType === 'touch' || !tracking) return;
      handleMove(event.clientX, event.clientY, false, () => {});
    };
    const onPointerUp = (event) => {
      if (event.pointerType === 'touch') return;
      handleEnd();
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', handleEnd, { passive: true });
    window.addEventListener('touchcancel', reset, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', reset, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', handleEnd);
      window.removeEventListener('touchcancel', reset);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', reset);
    };
  }, [enabled, edgeWidth]);

  return gesture;
}

/**
 * iOS Pull-Down Spotlight Search / Pull-to-Refresh gesture.
 * Engages only when the scroll position is at the top (scrollTop <= 2) and the
 * user pulls downward outside interactive boards and form inputs.
 */
export function usePullDownAction({
  enabled = false,
  threshold = 74,
  scrollContainerRef = null,
  onTrigger
} = {}) {
  const [pull, setPull] = useState({ active: false, offsetY: 0, progress: 0, ready: false });
  const onTriggerRef = useRef(onTrigger);
  onTriggerRef.current = onTrigger;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      setPull({ active: false, offsetY: 0, progress: 0, ready: false });
      return undefined;
    }

    let tracking = false;
    let engaged = false;
    let startX = 0;
    let startY = 0;
    let lastY = 0;
    let lastTime = 0;
    let velocityY = 0;

    const isAtTop = () => {
      const container = scrollContainerRef?.current;
      if (container && typeof container.scrollTop === 'number') {
        return container.scrollTop <= 2;
      }
      const docTop = window.scrollY || document.documentElement?.scrollTop || 0;
      const contentEl = document.querySelector('.occ-content');
      const contentTop = contentEl ? contentEl.scrollTop : 0;
      return docTop <= 2 && contentTop <= 2;
    };

    const reset = () => {
      tracking = false;
      engaged = false;
      setPull({ active: false, offsetY: 0, progress: 0, ready: false });
    };

    const handleStart = (clientX, clientY, target) => {
      if (!isAtTop()) return;
      if (clientX <= 28) return; // yield to edge-back swipe
      if (isGestureBlockedTarget(target, { horizontal: false })) return;
      tracking = true;
      engaged = false;
      startX = clientX;
      startY = clientY;
      lastY = clientY;
      lastTime = performance.now();
      velocityY = 0;
    };

    const handleMove = (clientX, clientY, cancelable, preventDefault) => {
      if (!tracking) return;
      const dx = clientX - startX;
      const dy = clientY - startY;
      if (!engaged) {
        if (dy < -8 || Math.abs(dx) > Math.abs(dy) * 0.9) {
          tracking = false;
          return;
        }
        if (dy > 14 && isAtTop()) {
          engaged = true;
        } else {
          return;
        }
      }
      if (dy <= 0) {
        reset();
        return;
      }
      if (cancelable) preventDefault();
      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      velocityY = (clientY - lastY) / dt;
      lastY = clientY;
      lastTime = now;
      const next = computePullDownProgress(dy, threshold);
      setPull({ active: true, ...next });
    };

    const handleEnd = () => {
      if (!tracking) return;
      const finalDy = lastY - startY;
      const wasEngaged = engaged;
      const state = computePullDownProgress(finalDy, threshold);
      reset();
      if (wasEngaged && shouldTriggerPullDown({ offsetY: state.offsetY, velocityY, threshold })) {
        triggerLightHaptic();
        onTriggerRef.current?.();
      }
    };

    const onTouchStart = (event) => {
      if (event.touches.length !== 1) return;
      const touch = event.touches[0];
      handleStart(touch.clientX, touch.clientY, event.target);
    };
    const onTouchMove = (event) => {
      if (!tracking || event.touches.length !== 1) return;
      const touch = event.touches[0];
      handleMove(touch.clientX, touch.clientY, event.cancelable, () => event.preventDefault());
    };
    const onPointerDown = (event) => {
      if (event.pointerType === 'touch' || event.button !== 0) return;
      handleStart(event.clientX, event.clientY, event.target);
    };
    const onPointerMove = (event) => {
      if (event.pointerType === 'touch' || !tracking) return;
      handleMove(event.clientX, event.clientY, false, () => {});
    };
    const onPointerUp = (event) => {
      if (event.pointerType === 'touch') return;
      handleEnd();
    };

    const targetEl = scrollContainerRef?.current || window;
    targetEl.addEventListener('touchstart', onTouchStart, { passive: true });
    targetEl.addEventListener('touchmove', onTouchMove, { passive: false });
    targetEl.addEventListener('touchend', handleEnd, { passive: true });
    targetEl.addEventListener('touchcancel', reset, { passive: true });
    targetEl.addEventListener('pointerdown', onPointerDown, { passive: true });
    targetEl.addEventListener('pointermove', onPointerMove, { passive: true });
    targetEl.addEventListener('pointerup', onPointerUp, { passive: true });
    targetEl.addEventListener('pointercancel', reset, { passive: true });

    return () => {
      targetEl.removeEventListener('touchstart', onTouchStart);
      targetEl.removeEventListener('touchmove', onTouchMove);
      targetEl.removeEventListener('touchend', handleEnd);
      targetEl.removeEventListener('touchcancel', reset);
      targetEl.removeEventListener('pointerdown', onPointerDown);
      targetEl.removeEventListener('pointermove', onPointerMove);
      targetEl.removeEventListener('pointerup', onPointerUp);
      targetEl.removeEventListener('pointercancel', reset);
    };
  }, [enabled, threshold, scrollContainerRef]);

  return pull;
}

/**
 * Horizontal Swipe Switcher for mobile tabs/views (e.g., Summary <-> Insights <-> Key moments,
 * or Games <-> Board). Automatically ignores chessboards and horizontal scrollers.
 */
export function useHorizontalSwipe({
  enabled = false,
  containerRef = null,
  onSwipeLeft,
  onSwipeRight,
  minDistance = 64
} = {}) {
  const leftRef = useRef(onSwipeLeft);
  const rightRef = useRef(onSwipeRight);
  leftRef.current = onSwipeLeft;
  rightRef.current = onSwipeRight;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined;
    const node = containerRef?.current || window;

    let tracking = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let lastTime = 0;
    let vx = 0;

    const handleStart = (clientX, clientY, target) => {
      if (clientX <= 28) return; // yield to iOS left-edge swipe back
      if (isGestureBlockedTarget(target, { horizontal: true })) return;
      tracking = true;
      startX = clientX;
      startY = clientY;
      lastX = clientX;
      lastY = clientY;
      lastTime = performance.now();
      vx = 0;
    };

    const handleMove = (clientX, clientY) => {
      if (!tracking) return;
      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      vx = (clientX - lastX) / dt;
      lastX = clientX;
      lastY = clientY;
      lastTime = now;
    };

    const handleEnd = () => {
      if (!tracking) return;
      tracking = false;
      const action = resolveHorizontalSwipeAction({
        dx: lastX - startX,
        dy: lastY - startY,
        vx,
        minDistance
      });
      if (action === 'left') {
        triggerLightHaptic();
        leftRef.current?.();
      } else if (action === 'right') {
        triggerLightHaptic();
        rightRef.current?.();
      }
    };

    const reset = () => { tracking = false; };

    const onTouchStart = (event) => {
      if (event.touches.length !== 1) return;
      const t = event.touches[0];
      handleStart(t.clientX, t.clientY, event.target);
    };
    const onTouchMove = (event) => {
      if (!tracking || event.touches.length !== 1) return;
      const t = event.touches[0];
      handleMove(t.clientX, t.clientY);
    };
    const onPointerDown = (event) => {
      if (event.pointerType === 'touch' || event.button !== 0) return;
      handleStart(event.clientX, event.clientY, event.target);
    };
    const onPointerMove = (event) => {
      if (event.pointerType === 'touch' || !tracking) return;
      handleMove(event.clientX, event.clientY);
    };
    const onPointerUp = (event) => {
      if (event.pointerType === 'touch') return;
      handleEnd();
    };

    node.addEventListener('touchstart', onTouchStart, { passive: true });
    node.addEventListener('touchmove', onTouchMove, { passive: true });
    node.addEventListener('touchend', handleEnd, { passive: true });
    node.addEventListener('touchcancel', reset, { passive: true });
    node.addEventListener('pointerdown', onPointerDown, { passive: true });
    node.addEventListener('pointermove', onPointerMove, { passive: true });
    node.addEventListener('pointerup', onPointerUp, { passive: true });
    node.addEventListener('pointercancel', reset, { passive: true });

    return () => {
      node.removeEventListener('touchstart', onTouchStart);
      node.removeEventListener('touchmove', onTouchMove);
      node.removeEventListener('touchend', handleEnd);
      node.removeEventListener('touchcancel', reset);
      node.removeEventListener('pointerdown', onPointerDown);
      node.removeEventListener('pointermove', onPointerMove);
      node.removeEventListener('pointerup', onPointerUp);
      node.removeEventListener('pointercancel', reset);
    };
  }, [enabled, containerRef, minDistance]);
}

/**
 * Apple UIScrollView rubber-band constant (iOS canonical damping coefficient).
 */
export const APPLE_RUBBER_BAND_CONSTANT = 0.55;

/**
 * Apple UIScrollView hyperbolic rubber-band damping formula:
 * f(x, d, c) = (x * d * c) / (d + c * x)
 * Short pulls track fluidly; deeper pulls asymptotically resist.
 */
export function computeAppleRubberBand(distance, dimension = 844, constant = APPLE_RUBBER_BAND_CONSTANT) {
  const x = Number(distance) || 0;
  if (x === 0) return 0;
  const sign = x < 0 ? -1 : 1;
  const abs = Math.abs(x);
  const d = Math.max(120, Number(dimension) || 844);
  const c = Math.max(0.05, Math.min(1, Number(constant) || APPLE_RUBBER_BAND_CONSTANT));
  const offset = (abs * d * c) / (d + c * abs);
  return Math.round(sign * offset * 100) / 100;
}

/**
 * Resolve whether a vertical drag delta (positive = finger moving down / pulling top,
 * negative = finger moving up / pulling bottom) is overscrolling past a document boundary.
 */
export function resolveScrollBoundaryOverscroll({
  scrollTop = 0,
  clientHeight = 844,
  scrollHeight = 844,
  deltaY = 0,
  tolerance = 2,
  allowTop = true,
  allowBottom = true
} = {}) {
  const top = Math.max(0, Number(scrollTop) || 0);
  const ch = Math.max(1, Number(clientHeight) || 844);
  const sh = Math.max(ch, Number(scrollHeight) || ch);
  const dy = Number(deltaY) || 0;
  const tol = Math.max(0, Number(tolerance) || 0);
  const atTop = top <= tol;
  const atBottom = top + ch >= sh - tol;
  if (allowTop && dy > 0 && atTop) return { edge: 'top', overscroll: dy };
  if (allowBottom && dy < 0 && atBottom) return { edge: 'bottom', overscroll: dy };
  return { edge: null, overscroll: 0 };
}

function hasScrollableAncestor(target, deltaY, rootEl) {
  if (!target || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return false;
  }
  let node = target instanceof Element ? target : target.parentElement;
  let guard = 0;
  while (node && node !== rootEl && node !== document.body && node !== document.documentElement && guard < 16) {
    guard += 1;
    const cs = window.getComputedStyle(node);
    const oy = cs.overflowY;
    if ((oy === 'auto' || oy === 'scroll' || oy === 'overlay') && node.scrollHeight > node.clientHeight + 2) {
      if (deltaY > 0 && node.scrollTop > 1) return true;
      if (deltaY < 0 && node.scrollTop + node.clientHeight < node.scrollHeight - 1) return true;
    }
    node = node.parentElement;
  }
  return false;
}

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Apple UIScrollView-style rubber-band overscroll bounce on the mobile content shell.
 * Animates compositor-only `transform: translate3d(0, y, 0)` directly on `targetRef`
 * with zero per-frame React state updates, clears transform on settle, and yields to
 * chessboards, form inputs, sliders, modals, and inner scroll containers.
 * Defaults to bottom-edge only (`allowTop: false`) so top pull-down Spotlight never overlaps.
 */
export function useScrollRubberBand({
  enabled = false,
  targetRef = null,
  maxOffset = 96,
  allowTop = false,
  allowBottom = true
} = {}) {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined;
    const el = targetRef?.current;
    if (!el) return undefined;

    let tracking = false;
    let engaged = false;
    let startX = 0;
    let startY = 0;
    let anchorY = 0;
    let currentOffset = 0;
    let wheelAccum = 0;
    let wheelSettleTimer = null;
    let cleanupTimer = null;
    let rafId = 0;

    const getScrollMetrics = () => {
      const doc = document.documentElement;
      return {
        scrollTop: window.scrollY || doc.scrollTop || 0,
        clientHeight: window.innerHeight || doc.clientHeight || 844,
        scrollHeight: Math.max(doc.scrollHeight || 0, document.body?.scrollHeight || 0)
      };
    };

    const clearStyles = () => {
      if (cleanupTimer) {
        window.clearTimeout(cleanupTimer);
        cleanupTimer = null;
      }
      el.style.transition = '';
      el.style.transform = '';
      el.style.willChange = '';
      el.removeAttribute('data-rubber-band');
      currentOffset = 0;
    };

    const applyOffset = (offsetPx) => {
      const clamped = Math.max(-maxOffset, Math.min(maxOffset, offsetPx));
      currentOffset = clamped;
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        if (cleanupTimer) {
          window.clearTimeout(cleanupTimer);
          cleanupTimer = null;
        }
        el.setAttribute('data-rubber-band', 'active');
        el.style.willChange = 'transform';
        el.style.transition = 'none';
        el.style.transform = `translate3d(0, ${clamped.toFixed(2)}px, 0)`;
      });
    };

    const springBack = () => {
      if (wheelSettleTimer) {
        window.clearTimeout(wheelSettleTimer);
        wheelSettleTimer = null;
      }
      wheelAccum = 0;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (Math.abs(currentOffset) < 0.5) {
        clearStyles();
        return;
      }
      currentOffset = 0;
      if (prefersReducedMotion()) {
        clearStyles();
        return;
      }
      el.setAttribute('data-rubber-band', 'settling');
      el.style.transition = 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1)';
      el.style.transform = 'translate3d(0, 0, 0)';
      if (cleanupTimer) window.clearTimeout(cleanupTimer);
      cleanupTimer = window.setTimeout(clearStyles, 480);
    };

    const onTouchStart = (event) => {
      if (prefersReducedMotion()) return;
      if (event.touches.length !== 1) return;
      const t = event.touches[0];
      if (t.clientX <= 28) return; // yield to iOS left-edge swipe back
      if (isGestureBlockedTarget(event.target, { horizontal: false })) return;
      if (event.target.closest?.('.occ-palette, .occ-mobile-sheet, .occ-feedback-dialog, [role="dialog"]')) return;
      if (cleanupTimer) {
        window.clearTimeout(cleanupTimer);
        cleanupTimer = null;
      }
      tracking = true;
      engaged = false;
      startX = t.clientX;
      startY = t.clientY;
      anchorY = t.clientY;
    };

    const onTouchMove = (event) => {
      if (!tracking || event.touches.length !== 1) return;
      const t = event.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;

      if (!engaged) {
        if (Math.abs(dx) > Math.abs(dy) * 1.1 && Math.abs(dx) > 8) {
          tracking = false;
          return;
        }
        if (Math.abs(dy) < 6) return;
        const metrics = getScrollMetrics();
        const { edge } = resolveScrollBoundaryOverscroll({ ...metrics, deltaY: dy, allowTop, allowBottom });
        if (!edge || hasScrollableAncestor(event.target, dy, el)) return;
        engaged = true;
        anchorY = t.clientY;
      }

      const rawPull = t.clientY - anchorY;
      const metrics = getScrollMetrics();
      const { edge } = resolveScrollBoundaryOverscroll({ ...metrics, deltaY: rawPull, allowTop, allowBottom });
      if (!edge) {
        if (currentOffset !== 0) springBack();
        return;
      }
      const damped = computeAppleRubberBand(rawPull, metrics.clientHeight, APPLE_RUBBER_BAND_CONSTANT);
      applyOffset(damped);
    };

    const onTouchEnd = () => {
      if (!tracking) return;
      tracking = false;
      if (engaged) {
        engaged = false;
        springBack();
      }
    };

    const onWheel = (event) => {
      if (prefersReducedMotion()) return;
      if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      if (isGestureBlockedTarget(event.target, { horizontal: false })) return;
      if (event.target.closest?.('.occ-palette, .occ-mobile-sheet, .occ-feedback-dialog, [role="dialog"]')) return;
      // Wheel down (deltaY > 0) pushes content up (finger moving up / negative pull)
      const pullDir = -event.deltaY;
      if (Math.abs(pullDir) < 1) return;
      const metrics = getScrollMetrics();
      const { edge } = resolveScrollBoundaryOverscroll({ ...metrics, deltaY: pullDir, allowTop, allowBottom });
      if (!edge || hasScrollableAncestor(event.target, pullDir, el)) return;

      wheelAccum = Math.max(-280, Math.min(280, wheelAccum + pullDir * 0.65));
      const damped = computeAppleRubberBand(wheelAccum, metrics.clientHeight, APPLE_RUBBER_BAND_CONSTANT);
      applyOffset(damped);

      if (wheelSettleTimer) window.clearTimeout(wheelSettleTimer);
      wheelSettleTimer = window.setTimeout(springBack, 110);
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: true });

    return () => {
      if (wheelSettleTimer) window.clearTimeout(wheelSettleTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      clearStyles();
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('wheel', onWheel);
    };
  }, [enabled, targetRef, maxOffset, allowTop, allowBottom]);
}

