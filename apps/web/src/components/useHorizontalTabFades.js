import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

const EDGE_TOLERANCE = 4;

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function updateFades(nav) {
  if (!nav) return;
  const canScrollLeft = nav.scrollLeft > EDGE_TOLERANCE;
  const canScrollRight = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - EDGE_TOLERANCE;
  nav.dataset.fadeLeft = canScrollLeft ? 'true' : 'false';
  nav.dataset.fadeRight = canScrollRight ? 'true' : 'false';
}

function scrollActiveIntoView(nav, smooth) {
  const active = nav.querySelector('.is-active, [aria-selected="true"], [aria-current="page"]');
  if (!active) return;
  const navRect = nav.getBoundingClientRect();
  const activeRect = active.getBoundingClientRect();
  const centered = nav.scrollLeft
    + (activeRect.left - navRect.left)
    - (nav.clientWidth - activeRect.width) / 2;
  const maxLeft = Math.max(0, nav.scrollWidth - nav.clientWidth);
  const left = Math.max(0, Math.min(maxLeft, centered));
  if (smooth && typeof nav.scrollTo === 'function') {
    nav.scrollTo({ left, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  } else {
    nav.scrollLeft = left;
  }
}

/**
 * Attach to a horizontally scrolling tab strip. Centers the active tab before
 * paint on mount and keeps data-fade-left / data-fade-right edge hints in sync
 * with scroll, resize, font load, and tab label mutations.
 */
export function useHorizontalTabFades(activeKey) {
  const navRef = useRef(null);
  const mountedRef = useRef(false);

  const sync = useCallback(() => {
    updateFades(navRef.current);
  }, []);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    scrollActiveIntoView(nav, mountedRef.current);
    mountedRef.current = true;
    updateFades(nav);
  }, [activeKey]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return undefined;
    const onChange = () => updateFades(nav);
    nav.addEventListener('scroll', onChange, { passive: true });
    window.addEventListener('resize', onChange);

    let resizeObserver;
    if (typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(onChange);
      resizeObserver.observe(nav);
    }

    let mutationObserver;
    if (typeof MutationObserver === 'function') {
      mutationObserver = new MutationObserver(onChange);
      mutationObserver.observe(nav, { childList: true, subtree: true, characterData: true });
    }

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(onChange).catch(() => {});
    }
    onChange();

    return () => {
      nav.removeEventListener('scroll', onChange);
      window.removeEventListener('resize', onChange);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
    };
  }, []);

  return [navRef, sync];
}
