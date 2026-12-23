import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { MessageSquareIcon, SearchIcon, SettingsIcon, XIcon } from './icons/animated/index.js';
import { groupCommandPaletteResults } from '../state/command-palette.js';
import {
  SHEET_SPRING_TRANSITION,
  shouldDismissBottomSheet
} from '../utils/swipe-physics.js';
import {
  LANDSCAPE_DESKTOP_EVENT,
  LANDSCAPE_DESKTOP_KEY,
  MOBILE_IMMERSIVE_QUERY,
  MOBILE_LANDSCAPE_QUERY,
  ORIENTATION_LANDSCAPE_QUERY,
  readCurrentViewportState
} from '../state/immersive-layout.js';
import { PageIcon } from './topbar.jsx';
import { prefetchRoute } from '../routes/lazy-pages.js';

/**
 * Global Ctrl+K / Cmd+K Command Palette.
 *
 * - Desktop (> 768px or mobile landscape desktop mode): Centered overlay with keyboard navigation.
 * - Mobile (portrait <= 768px): Native-grade Framer Motion pull-to-dismiss bottom sheet
 *   with spring physics and top drag handle.
 */
export function CommandPalette({ open, onClose, onNavigate, onOpenSettings, onOpenFeedback, ratingView = null, currentPath = '' }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [isMobile, setIsMobile] = useState(
    () => readCurrentViewportState().isMobileViewport
  );
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const dragControls = useDragControls();

  const groups = useMemo(() => groupCommandPaletteResults(query), [query]);
  const flat = useMemo(() => groups.flatMap((group) => group.items), [groups]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const queries = [
      window.matchMedia(MOBILE_IMMERSIVE_QUERY),
      window.matchMedia(MOBILE_LANDSCAPE_QUERY),
      window.matchMedia(ORIENTATION_LANDSCAPE_QUERY)
    ];
    const sync = () => setIsMobile(readCurrentViewportState().isMobileViewport);
    const onStorage = (event) => { if (event.key === LANDSCAPE_DESKTOP_KEY) sync(); };
    sync();
    queries.forEach((mql) => mql.addEventListener('change', sync));
    window.addEventListener(LANDSCAPE_DESKTOP_EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      queries.forEach((mql) => mql.removeEventListener('change', sync));
      window.removeEventListener(LANDSCAPE_DESKTOP_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return undefined;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery('');
    setActive(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => {
      window.clearTimeout(timer);
      const previous = previousFocusRef.current;
      if (previous && previous.isConnected) previous.focus?.();
    };
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const entry = flat[active];
    if (entry?.path) prefetchRoute(entry.path);
  }, [open, active, flat]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onCloseRef.current?.();
    };
    // Capture on document so Escape always closes on the first press, even
    // when focus sits on the trigger button or inside the sheet.
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const choose = (entry) => {
    if (!entry) return;
    onClose();
    onNavigate(entry.path);
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onCloseRef.current?.();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => (flat.length ? (index + 1) % flat.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => (flat.length ? (index - 1 + flat.length) % flat.length : 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(flat[active]);
    } else if (event.key === 'Tab') {
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = [...dialog.querySelectorAll('input:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')]
        .filter((element) => element.getAttribute('aria-hidden') !== 'true' && element.getClientRects().length > 0);
      if (!focusable.length) { event.preventDefault(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialog.contains(active))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (active === last || !dialog.contains(active))) { event.preventDefault(); first.focus(); }
    }
  };

  let optionIndex = -1;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="occ-palette-backdrop"
          data-testid="command-palette-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onPointerDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
        >
          <motion.section
            ref={dialogRef}
            className={`occ-palette${isMobile ? ' is-mobile-sheet' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-label="Command Palette"
            data-testid="command-palette"
            data-presentation={isMobile ? 'bottom-sheet' : 'modal'}
            onKeyDown={onKeyDown}
            initial={isMobile ? { y: '100%' } : { opacity: 0, y: -12, scale: 0.98 }}
            animate={isMobile ? { y: 0 } : { opacity: 1, y: 0, scale: 1 }}
            exit={isMobile ? { y: '100%' } : { opacity: 0, y: -8, scale: 0.98 }}
            transition={SHEET_SPRING_TRANSITION}
            drag={isMobile ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.45 }}
            onDragEnd={(_, info) => {
              if (isMobile && shouldDismissBottomSheet({ offsetY: info.offset.y, velocityY: info.velocity.y })) {
                onClose();
              }
            }}
          >
            {isMobile && (
              <>
                <div
                  className="occ-palette-drag-zone"
                  data-testid="command-palette-drag-handle"
                  aria-label="Pull down to dismiss Spotlight"
                  onPointerDown={(event) => dragControls.start(event)}
                >
                  <span className="occ-palette-drag-pill" aria-hidden="true" />
                </div>
                <div className="occ-palette-mobile-head">
                  <div>
                    <strong>Search &amp; Jump</strong>
                  </div>
                  <div className="occ-palette-mobile-actions">
                    {onOpenFeedback && (
                      <button
                        type="button"
                        className="occ-palette-mobile-btn"
                        data-testid="mobile-feedback-trigger"
                        aria-label="Suggest a change"
                        title="Suggest a change"
                        onClick={() => { onClose(); onOpenFeedback(); }}
                      >
                        <MessageSquareIcon size={15} aria-hidden="true" />
                        <span>Suggest a change</span>
                      </button>
                    )}
                    {onOpenSettings && (
                      <button
                        type="button"
                        className="occ-palette-mobile-btn"
                        aria-label="Open Settings"
                        onClick={() => { onClose(); onOpenSettings(); }}
                      >
                        <SettingsIcon size={15} aria-hidden="true" />
                        <span>Settings</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="occ-palette-mobile-close"
                      aria-label="Close search"
                      onClick={onClose}
                    >
                      <XIcon size={17} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </>
            )}

            <div className="occ-palette-field">
              <SearchIcon size={18} aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-controls="occ-palette-results"
                aria-autocomplete="list"
                aria-activedescendant={flat[active] ? `occ-option-${flat[active].id}` : undefined}
                aria-label="Search modules, training, or database"
                placeholder="Type a module or chess keyword (guess, clock, mate, structure)…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <kbd className="occ-kbd">esc</kbd>
            </div>

            <div className="occ-palette-results" id="occ-palette-results" role="listbox" aria-label="Command directory" ref={listRef}>
              {flat.length === 0 && (
                <p className="occ-palette-empty">
                  No module matches “{query.trim()}”. Try keywords like guess, clock, mate, tactics, blindfold, or structure.
                </p>
              )}
              {groups.map((group) => (
                <div className="occ-palette-group" key={group.name} role="group" aria-label={group.name}>
                  <div className="occ-palette-group-header" aria-hidden="true">
                    {group.name}
                  </div>
                  {group.items.map((entry) => {
                    optionIndex += 1;
                    const itemIndex = optionIndex;
                    const isActive = itemIndex === active;
                    const isCurrent = currentPath === entry.path;
                    return (
                      <button
                        id={`occ-option-${entry.id}`}
                        key={`${entry.group}-${entry.id}`}
                        type="button"
                        role="option"
                        tabIndex={-1}
                        aria-selected={isActive}
                        data-active={isActive || undefined}
                        data-route={entry.path}
                        className={`occ-palette-row${isActive ? ' is-active' : ''}${isCurrent ? ' is-current' : ''}`}
                        style={{ width: '100%', border: 0, background: isActive ? 'var(--occ-mint-tint)' : 'transparent', font: 'inherit', color: 'inherit', textAlign: 'left' }}
                        onPointerEnter={() => { setActive(itemIndex); prefetchRoute(entry.path); }}
                        onFocus={() => { setActive(itemIndex); prefetchRoute(entry.path); }}
                        onPointerDown={(event) => event.preventDefault()}
                        onClick={() => choose(entry)}
                      >
                        <PageIcon name={entry.icon} size={16} />
                        <span className="occ-palette-copy">
                          <span className="occ-palette-label">{entry.title}</span>
                          <span className="occ-palette-subtitle">{entry.subtitle}</span>
                        </span>
                        <span className="occ-palette-path">{entry.path}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <footer className="occ-palette-foot">
              <span><kbd className="occ-kbd">↑</kbd><kbd className="occ-kbd">↓</kbd> navigate</span>
              <span><kbd className="occ-kbd">↵</kbd> open route</span>
              <span><kbd className="occ-kbd">esc</kbd> close</span>
            </footer>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export const CommandMenu = CommandPalette;
