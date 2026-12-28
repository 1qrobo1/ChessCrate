import { useEffect, useState } from 'react';

function docIsMobile() {
  return typeof document !== 'undefined' && document.documentElement.dataset.viewportMode === 'mobile';
}

/** True while the shell is in the phone/landscape-phone mobile mode. */
export function useAdaptiveMobile() {
  const [mobile, setMobile] = useState(docIsMobile);
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const sync = () => setMobile((prev) => {
      const next = docIsMobile();
      return prev === next ? prev : next;
    });
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-viewport-mode'] });
    window.addEventListener('resize', sync);
    return () => {
      mo.disconnect();
      window.removeEventListener('resize', sync);
    };
  }, []);
  return mobile;
}

/**
 * Container-driven disclosure state.
 *  - 'hub': cramped when the main workspace is narrower than 1200px.
 *  - 'analysis': cramped when the workspace is short (<= 740px) or narrow (<= 1000px).
 * Returns false on mobile (no adaptive disclosures there) and when the main
 * element is missing.
 */
export function useAdaptiveCramped(mode = 'hub') {
  const [cramped, setCramped] = useState(false);
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const read = () => {
      if (docIsMobile()) return false;
      const main = document.querySelector('.occ.app-shell > .main.main') || document.querySelector('.main.main');
      if (!main) return false;
      if (mode === 'analysis') {
        const h = main.clientHeight;
        const w = main.clientWidth;
        if (h > 0 && h <= 740) return true;
        return w > 0 && w <= 1000;
      }
      const w = main.clientWidth;
      return w > 0 && w < 1200;
    };
    let raf = 0;
    const sync = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        raf = 0;
        setCramped((prev) => {
          const next = read();
          return prev === next ? prev : next;
        });
      });
    };
    sync();
    const main = document.querySelector('.occ.app-shell > .main.main') || document.querySelector('.main.main');
    let ro = null;
    if (main && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(sync);
      ro.observe(main);
    }
    window.addEventListener('resize', sync);
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-viewport-mode'] });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', sync);
      mo.disconnect();
    };
  }, [mode]);
  return cramped;
}
