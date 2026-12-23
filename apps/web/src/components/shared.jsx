import { Fragment, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, FileText, Target, Trash2 } from 'lucide-react';
import { PlatformIcon } from './ui/PlatformIcon.jsx';
import { fetchEngineHealth } from '../api/client.js';
import { ENGINE_MODE_EVENT } from '../engine/stockfish-worker-pool.js';
import { readInteractionPreferences } from '../state/appearance.js';
import { EXTERNAL_LINK_BASE, IN_THE_MEANTIME_LINKS } from '../data/external-links.js';
import { normalizeLibraryEntry, pgnKey, pgnKeyFromParsed } from '../state/library.js';
import { librarySearchText, matchLibraryHaystack } from '../utils/library-search.js';
import {
  DEFAULT_LIBRARY_PAGE_SIZE,
  LIBRARY_PAGE_SIZES,
  clampLibraryPage,
  libraryPageCount,
  libraryRangeLabel,
  normalizeLibraryPageSize,
  paginateLibraryItems
} from '../utils/library-pagination.js';
import { friendlyErrorMessage } from '../utils/friendly-errors.js';
import { toBoardColor } from '../utils/featured-side.js';
import { formatSourceAttribution } from '../utils/player-copy.js';
import {
  EmptyState as OccEmptyState,
  FilterBar,
  HubPageLayout,
  MetricTile,
  RailSection
} from './ui/Primitives.jsx';

// One presentation contract for every page header: eyebrow, title, optional
// description, and an optional right-hand summary/action block. Page-specific
// classes (daily-hero, training-hero, opening-hero) stay on the section.
// Decorative corner artwork is deliberately absent — Phase 1 removed the
// oversized hero icons, so no component should render them again.
export function PageHeader({ eyebrow, title, description, aside, className = '', children }) {
  return <section className={`hero${className ? ` ${className}` : ''}`}>
    <div>
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
      {children}
    </div>
    {aside}
  </section>;
}

// A block-level empty state with an optional title, explanation, extra content
// and an action. It renders the existing .empty-state surface so no screen
// needs its own dashed-box markup. Inline paragraph notices are left alone.
export function EmptyState({ title, description, action, children, className = '', ...rest }) {
  return <div className={`empty-state${className ? ` ${className}` : ''}`} {...rest}>
    {title && <h3>{title}</h3>}
    {description && <p>{description}</p>}
    {children}
    {action}
  </div>;
}

// External links are plain visible text — never fetched, never embedded.
export function externalLinksVisible() {
  return readInteractionPreferences().externalLinks !== false;
}

// One lichess.org anchor as plain text: opens in a new tab with
// noopener/noreferrer and always shows a visible "Opens lichess.org" hint
// next to the Lucide external-link icon. No logos or other artwork.
export function ExternalLichessLink({ path, label }) {
  return <a className="external-link" data-testid="external-link" data-path={path} href={`${EXTERNAL_LINK_BASE}${path}`} target="_blank" rel="noopener noreferrer">
    <span>{label}</span>
    <ExternalLink size={13} aria-hidden="true" />
    <small>Opens lichess.org</small>
  </a>;
}

const INITIAL_ENGINE_HEALTH = Object.freeze({
  status: 'checking',
  available: null,
  runtime: 'unknown',
  warmingUp: false,
  error: '',
  hint: '',
  path: '',
  workers: 0,
  readyWorkers: 0,
  busyWorkers: 0,
  queueLength: 0,
  lazyStart: false
});

let sharedEngineHealth = INITIAL_ENGINE_HEALTH;
const engineHealthListeners = new Set();
let engineHealthTimer = null;
let engineHealthInFlight = false;
let engineHealthActive = false;

function publishEngineHealth(next) {
  sharedEngineHealth = next;
  for (const listener of engineHealthListeners) {
    listener(next);
  }
}

function clearEngineHealthTimer() {
  if (engineHealthTimer !== null) {
    window.clearTimeout(engineHealthTimer);
    engineHealthTimer = null;
  }
}

function scheduleEngineHealthPoll(delayMs) {
  clearEngineHealthTimer();
  if (engineHealthListeners.size === 0) return;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
  engineHealthTimer = window.setTimeout(() => {
    engineHealthTimer = null;
    pollEngineHealth();
  }, delayMs);
}

async function pollEngineHealth() {
  if (engineHealthInFlight || engineHealthListeners.size === 0) return;
  clearEngineHealthTimer();
  engineHealthInFlight = true;
  let warmingUp = false;
  try {
    const data = await fetchEngineHealth();
    if (engineHealthListeners.size === 0) return;
    const engine = data.engine || {};
    const lazyStart = Boolean(engine.lazyStart && engine.binaryExists);
    const available = Boolean(engine.available || lazyStart);
    const runtime = engine.runtime || 'server';
    warmingUp = Boolean(engine.warmingUp && !available);
    publishEngineHealth({
      status: available ? 'online' : warmingUp ? 'warming' : 'offline',
      available,
      runtime,
      warmingUp,
      error: lazyStart || warmingUp ? '' : engine.lastError || engine.lastProbeError || data.error || '',
      hint: runtime === 'browser-worker'
        ? 'Stockfish 19 runs locally in your browser.'
        : lazyStart ? 'Stockfish starts on demand.' : warmingUp ? 'Stockfish is starting; this usually takes a few seconds.' : engine.hint || data.hint || '',
      path: engine.path || engine.name || '',
      workers: Number(engine.workers) || 0,
      readyWorkers: Number(engine.readyWorkers) || 0,
      busyWorkers: Number(engine.busyWorkers) || 0,
      queueLength: Number(engine.queueLength) || 0,
      lazyStart,
      hostLocked: Boolean(engine.hostLocked || engine.requiresPin || engine.adminLocked || data.hostLocked),
      requiresPin: Boolean(engine.requiresPin || engine.adminLocked),
      adminLocked: Boolean(engine.adminLocked)
    });
  } catch (error) {
    if (engineHealthListeners.size > 0) {
      publishEngineHealth({
        status: 'offline',
        available: false,
        runtime: 'server',
        warmingUp: false,
        error: friendlyErrorMessage(error?.message, 'The local Stockfish engine could not start.'),
        hint: 'Stockfish runs locally in your browser. Reload the page to try again.',
        path: '',
        workers: 0,
        readyWorkers: 0,
        busyWorkers: 0,
        queueLength: 0,
        lazyStart: false,
        hostLocked: false,
        requiresPin: false,
        adminLocked: false
      });
    }
  } finally {
    engineHealthInFlight = false;
    if (engineHealthListeners.size > 0) {
      scheduleEngineHealthPoll(warmingUp ? 2000 : 30000);
    }
  }
}

function handleEngineModeChange() {
  pollEngineHealth();
}

function handleEngineVisibilityChange() {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
    clearEngineHealthTimer();
  } else {
    pollEngineHealth();
  }
}

function subscribeEngineHealth(listener) {
  engineHealthListeners.add(listener);
  if (!engineHealthActive && typeof window !== 'undefined') {
    engineHealthActive = true;
    window.addEventListener(ENGINE_MODE_EVENT, handleEngineModeChange);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleEngineVisibilityChange);
    }
    pollEngineHealth();
  }
  return () => {
    engineHealthListeners.delete(listener);
    if (engineHealthListeners.size === 0 && engineHealthActive && typeof window !== 'undefined') {
      engineHealthActive = false;
      clearEngineHealthTimer();
      window.removeEventListener(ENGINE_MODE_EVENT, handleEngineModeChange);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleEngineVisibilityChange);
      }
    }
  };
}

// Shared engine health probe. `available` is null until the first check lands;
// consumers must not present a green action until it resolves to true. The
// detail fields let the UI explain *why* analysis is unavailable instead of
// leaving a disabled button with no recovery path.
export function useEngineHealth() {
  const [health, setHealth] = useState(sharedEngineHealth);
  useEffect(() => {
    setHealth(sharedEngineHealth);
    return subscribeEngineHealth(setHealth);
  }, []);
  return health;
}

export function useEngineAvailability() {
  return useEngineHealth().available;
}

export function EngineStatus({ compact = false }) {
  const health = useEngineHealth();
  const state = health.available === null ? 'checking' : health.available ? 'online' : health.warmingUp ? 'warming' : 'offline';
  const queued = health.queueLength > 0;
  const busy = health.busyWorkers > 0;
  const isBrowser = health.runtime === 'browser-worker';
  const onlineLabel = queued
    ? `Engine busy · ${health.queueLength} queued`
    : busy ? 'Engine busy' : compact ? (isBrowser ? 'WebWorker ready' : 'Engine ready') : (isBrowser ? 'Stockfish WebWorker ready' : 'Engine API online');
  const label = state === 'online' ? onlineLabel : state === 'offline' ? 'Engine offline' : state === 'warming' ? 'Engine warming up…' : 'Checking engine…';
  const title = state === 'offline' || state === 'warming'
    ? [health.error, health.hint].filter(Boolean).join(' ')
    : state === 'online' && (busy || queued)
      ? `${health.busyWorkers} worker${health.busyWorkers === 1 ? '' : 's'} busy${queued ? `, ${health.queueLength} request${health.queueLength === 1 ? '' : 's'} queued` : ''}.`
      : isBrowser ? (health.path || 'Stockfish 19 running locally in your browser.') : undefined;
  return compact
    ? <span className={`engine-online ${state}`} role="status" aria-live="polite" aria-label={label} title={title || label}><i />{label}</span>
    : <span className={`status engine-status ${state}`} role="status" aria-live="polite" aria-label={label} title={title || label}><i />{label}</span>;
}

export function NavGroup({ title, items, section, onSelect, disabled = false }) {
  // Small "In the meantime" links under the upcoming Opening Trainer and
  // Courses items; hidden entirely when the external-links setting is off.
  const meantime = disabled && externalLinksVisible();
  return <div className={`nav-group${disabled ? ' upcoming-group' : ''}`}><span className="nav-label">{title}</span>{items.map(([id, label, Icon]) => <Fragment key={id}>
    <button className={section === id ? 'nav-item active' : 'nav-item'} aria-label={disabled ? `${label} (upcoming)` : label} title={disabled ? 'Coming soon' : undefined} disabled={disabled} onClick={() => onSelect(id)}><Icon size={18} /><span>{label}</span></button>
    {meantime && IN_THE_MEANTIME_LINKS[id] && <div className="nav-meantime" data-testid="nav-meantime">{IN_THE_MEANTIME_LINKS[id].map((link) => <ExternalLichessLink key={link.path} path={link.path} label={link.label} />)}</div>}
  </Fragment>)}</div>;
}

function librarySourceLabel(value) {
  const id = String(value || '').trim().toLowerCase();
  if (id === 'chesscom' || id === 'chess.com') return 'Chess.com';
  if (id === 'lichess' || id === 'lichess.org') return 'Lichess';
  if (id === 'analysis') return 'Analysis';
  if (id === 'custom') return 'Custom';
  if (id === 'demo') return 'Demo';
  return 'PGN';
}

function libraryGameSource(game) {
  const provider = String(game?.provider || '').trim().toLowerCase();
  if (provider === 'pgn') return 'Local PGN';
  if (provider === 'analysis') return 'From Analysis';
  if (provider === 'custom') return `Custom${game?.username ? ` · ${game.username}` : ''}`;
  if (provider === 'demo') return `Demo${game?.username ? ` · ${game.username}` : ''}`;
  return `${game?.providerName || game?.provider || 'Imported'}${game?.username ? ` · ${game.username}` : ''}`;
}

export function LibraryPage({ library = [], games = [], puzzleReviews = [], loading, loadError, limit = 50, onLimitChange, connectedProfile = null, onLoadOlderGames = null, onOpen, onOpenGame, onReviewGame = null, onOpenReview, onDelete, onRemoveGame = null, onOpenInAnalysis = null, onOpenGameInAnalysis = null, onPracticeReview = null, onOpenPuzzleReview, onDeletePuzzleReview, onTrim }) {
  const safeLibrary = useMemo(
    () => (Array.isArray(library) ? library : []).map(normalizeLibraryEntry).filter((item) => item?.review && Array.isArray(item.review.records)),
    [library]
  );
  const safeGames = useMemo(() => (Array.isArray(games) ? games.filter(Boolean) : []), [games]);
  const safePuzzles = useMemo(() => (Array.isArray(puzzleReviews) ? puzzleReviews.filter(Boolean) : []), [puzzleReviews]);

  // Fast indexes: sourceKey/key lookups never replay a PGN. A lazily built
  // fallback map covers legacy games that only carry raw PGN text.
  const gameIndex = useMemo(() => {
    const map = new Map();
    for (const game of safeGames) {
      if (game?.sourceKey) map.set(game.sourceKey, game);
      if (game?.key) map.set(game.key, game);
    }
    return map;
  }, [safeGames]);
  const legacyPgnIndexRef = useRef({ source: null, map: new Map() });
  const legacyGameForPgnKey = useCallback((key) => {
    if (!key) return null;
    if (legacyPgnIndexRef.current.source !== safeGames) {
      legacyPgnIndexRef.current = { source: safeGames, map: new Map() };
    }
    const cache = legacyPgnIndexRef.current.map;
    if (cache.has(key)) return cache.get(key);
    let found = null;
    for (const game of safeGames) {
      if (!game?.pgn || game?.sourceKey || game?.key) continue;
      try {
        if (pgnKey(game.pgn) === key) { found = game; break; }
      } catch (_error) { /* Ignore malformed PGNs in the lookup map. */ }
    }
    cache.set(key, found);
    return found;
  }, [safeGames]);
  const sourceKeyForReview = useCallback((item) => {
    if (!item) return '';
    if (item.sourceKey) return String(item.sourceKey);
    const review = item.review;
    if (!review) return '';
    try {
      return pgnKeyFromParsed(
        review.headers || {},
        Array.isArray(review.records) ? review.records : [],
        review.pgn || ''
      );
    } catch (_error) {
      return '';
    }
  }, []);
  const findGameByKey = useCallback((key) => {
    if (!key) return null;
    return gameIndex.get(key)
      || gameIndex.get(`pgn:${key}`)
      || legacyGameForPgnKey(key)
      || null;
  }, [gameIndex, legacyGameForPgnKey]);
  const gameForReviewItem = useCallback((item) => {
    if (!item) return null;
    if (item.sourceKey) {
      const direct = findGameByKey(item.sourceKey);
      if (direct) return direct;
    }
    const parsedKey = sourceKeyForReview(item);
    if (parsedKey && parsedKey !== item.sourceKey) return findGameByKey(parsedKey);
    return null;
  }, [findGameByKey, sourceKeyForReview]);

  const [confirmTrim, setConfirmTrim] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'reviewed' | 'unreviewed' | 'puzzles'
  const [query, setQuery] = useState('');
  const [pageSize, setPageSize] = useState(DEFAULT_LIBRARY_PAGE_SIZE);
  const [currentPage, setCurrentPage] = useState(1);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderStatus, setOlderStatus] = useState('');
  const gamesSectionRef = useRef(null);
  const scrollOnPageChangeRef = useRef(false);
  const canLoadOlder = Boolean(
    onLoadOlderGames
    && connectedProfile
    && !connectedProfile.isDemo
    && ['chesscom', 'lichess'].includes(String(connectedProfile.provider || '').toLowerCase())
    && connectedProfile.username
  );
  const handleLoadOlder = async () => {
    if (!canLoadOlder || loadingOlder) return;
    setLoadingOlder(true);
    setOlderStatus('Loading older games…');
    try {
      const result = await onLoadOlderGames();
      if (result?.ok && result.added > 0) {
        setOlderStatus(`Loaded ${result.added} older game${result.added === 1 ? '' : 's'}.`);
      } else if (result?.ok) {
        setOlderStatus('No older games found.');
      } else {
        setOlderStatus(result?.error || 'Could not load older games right now.');
      }
    } catch (err) {
      setOlderStatus(friendlyErrorMessage(err, 'Could not load older games right now.'));
    } finally {
      setLoadingOlder(false);
    }
  };
  const excess = limit > 0 ? Math.max(0, safeLibrary.length - limit) : 0;
  useEffect(() => { if (excess === 0) setConfirmTrim(false); }, [excess]);
  useEffect(() => { setPendingDelete(null); }, [query, filterTab, safeLibrary.length, safeGames.length]);

  // Games imported from Chess.com, Lichess or a PGN live in their own store.
  // Join them to saved reviews by normalized key once per library change so
  // every game appears here at most once, reviewed or not.
  const reviewEntriesBase = useMemo(() => safeLibrary.map((item, index) => ({
    kind: 'review',
    item,
    key: sourceKeyForReview(item),
    rowKey: String(item?.id ?? item?.sourceKey ?? `lib-${index}`),
    index
  })), [safeLibrary, sourceKeyForReview]);
  const savedBySource = useMemo(() => {
    const map = new Map();
    for (const entry of reviewEntriesBase) {
      if (entry.key) map.set(entry.key, entry.item);
    }
    return map;
  }, [reviewEntriesBase]);
  const unreviewedGames = useMemo(
    () => safeGames.filter((game) => !(game?.sourceKey && savedBySource.has(game.sourceKey))),
    [safeGames, savedBySource]
  );

  // Precompute the lowercase searchable text once per library entry. Typing in
  // the search box only tests these haystacks, never players/headers/plies again.
  const reviewEntries = useMemo(() => reviewEntriesBase.map((entry) => {
    const matchedGame = gameForReviewItem(entry.item);
    const reviewText = librarySearchText(entry.item, 'review');
    const haystack = matchedGame
      ? `${reviewText}\u0000${librarySearchText(matchedGame, 'game')}`
      : reviewText;
    return { ...entry, matchedGame, haystack };
  }), [reviewEntriesBase, gameForReviewItem]);
  const unreviewedEntries = useMemo(() => unreviewedGames.map((game, index) => ({
    kind: 'game',
    item: game,
    key: String(game?.key ?? game?.sourceKey ?? ''),
    rowKey: String(game?.key ?? game?.sourceKey ?? game?.id ?? `game-${index}`),
    index,
    haystack: librarySearchText(game, 'game')
  })), [unreviewedGames]);
  const puzzleEntries = useMemo(() => safePuzzles.map((item) => ({
    item,
    haystack: librarySearchText(item, 'puzzle')
  })), [safePuzzles]);

  // Keep typing responsive: React renders the current query immediately and
  // commits the deferred filtering pass at idle priority.
  const deferredQuery = useDeferredValue(query);
  const normalizedQuery = deferredQuery.trim().toLowerCase();
  const filteredReviewEntries = useMemo(() => {
    if (!normalizedQuery) return reviewEntries;
    return reviewEntries.filter((entry) => matchLibraryHaystack(entry.haystack, normalizedQuery));
  }, [reviewEntries, normalizedQuery]);
  const filteredUnreviewedEntries = useMemo(() => {
    if (!normalizedQuery) return unreviewedEntries;
    return unreviewedEntries.filter((entry) => matchLibraryHaystack(entry.haystack, normalizedQuery));
  }, [unreviewedEntries, normalizedQuery]);
  const filteredPuzzleEntries = useMemo(() => {
    if (!normalizedQuery) return puzzleEntries;
    return puzzleEntries.filter((entry) => matchLibraryHaystack(entry.haystack, normalizedQuery));
  }, [puzzleEntries, normalizedQuery]);

  const filterSegments = [
    { id: 'all', label: `All (${safeLibrary.length + unreviewedGames.length})`, testId: 'library-filter-all' },
    { id: 'reviewed', label: `Reviewed (${safeLibrary.length})`, testId: 'library-filter-reviewed' },
    { id: 'unreviewed', label: `Unreviewed (${unreviewedGames.length})`, testId: 'library-filter-unreviewed' },
    { id: 'puzzles', label: `Puzzles (${safePuzzles.length})`, testId: 'library-filter-puzzles' }
  ];

  const showGamesSection = filterTab !== 'puzzles';
  const showReviewed = filterTab === 'all' || filterTab === 'reviewed';
  const showUnreviewed = filterTab === 'all' || filterTab === 'unreviewed';
  const showPuzzlesSection = filterTab === 'all' || filterTab === 'puzzles';
  const filteredGameEntries = useMemo(() => {
    if (filterTab === 'reviewed') return filteredReviewEntries;
    if (filterTab === 'unreviewed') return filteredUnreviewedEntries;
    if (filterTab === 'all') {
      return filteredUnreviewedEntries.length
        ? [...filteredReviewEntries, ...filteredUnreviewedEntries]
        : filteredReviewEntries;
    }
    return [];
  }, [filterTab, filteredReviewEntries, filteredUnreviewedEntries]);
  const visibleGameCount = filterTab === 'puzzles' ? 0 : filteredGameEntries.length;
  const totalGameEntries = visibleGameCount;
  const pageCount = libraryPageCount(totalGameEntries, pageSize);
  const activePage = clampLibraryPage(currentPage, totalGameEntries, pageSize);
  const pageEntries = useMemo(() => {
    if (!showGamesSection || totalGameEntries === 0) return [];
    return paginateLibraryItems(filteredGameEntries, activePage, pageSize).items;
  }, [showGamesSection, totalGameEntries, filteredGameEntries, activePage, pageSize]);
  const rangeLabel = libraryRangeLabel(totalGameEntries, activePage, pageSize);
  const hasActiveFilter = filterTab !== 'all' || Boolean(normalizedQuery);
  const scrollToList = useCallback(() => {
    const node = gamesSectionRef.current;
    if (!node || typeof node.scrollIntoView !== 'function') return;
    const reduceMotion = typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }, []);

  // Clamp the page whenever filtering or deleting shrinks the list.
  useEffect(() => {
    if (activePage !== currentPage) setCurrentPage(activePage);
  }, [activePage, currentPage]);
  useEffect(() => {
    if (!scrollOnPageChangeRef.current) return;
    scrollOnPageChangeRef.current = false;
    scrollToList();
  }, [activePage, pageSize, scrollToList]);

  const resetPage = useCallback(() => {
    scrollOnPageChangeRef.current = false;
    setCurrentPage(1);
  }, []);
  const handleFilterTabChange = useCallback((nextTab) => {
    setFilterTab(nextTab);
    setPendingDelete(null);
    resetPage();
  }, [resetPage]);
  const handleQueryChange = useCallback((nextQuery) => {
    setQuery(nextQuery);
    resetPage();
  }, [resetPage]);
  const handlePageSizeChange = useCallback((value) => {
    setPageSize(normalizeLibraryPageSize(value));
    resetPage();
  }, [resetPage]);
  const clearFilters = useCallback(() => {
    setFilterTab('all');
    setQuery('');
    resetPage();
  }, [resetPage]);
  const goToPage = useCallback((next) => {
    const candidate = typeof next === 'function' ? next(activePage) : next;
    const target = clampLibraryPage(candidate, totalGameEntries, pageSize);
    if (target !== activePage) {
      scrollOnPageChangeRef.current = true;
      setCurrentPage(target);
    }
  }, [activePage, totalGameEntries, pageSize]);

  return (
    <HubPageLayout
      className="library-page"
      testId="library-page"
      eyebrow="Local collection"
      title="Library"
      actions={
        <div className="occ-metric-grid">
          <MetricTile inset label="Reviewed" value={safeLibrary.length} />
          <MetricTile inset label="Unreviewed" value={unreviewedGames.length} />
          <MetricTile inset label="Puzzles" value={safePuzzles.length} />
        </div>
      }
    >
      <FilterBar
        segments={filterSegments}
        activeSegment={filterTab}
        onSegmentChange={handleFilterTabChange}
        segmentLabel="Filter library items"
        searchValue={query}
        onSearchChange={handleQueryChange}
        searchPlaceholder="Search players, openings, or puzzles…"
        searchTestId="library-search"
      />

      <RailSection divided className="library-controls" title="Storage target">
        <label className="library-limit-control">
          Library target
          <input type="number" min="0" max="500" value={limit} onChange={(event) => onLimitChange?.(event.target.value)} />
          <small>{limit === 0 ? 'Unlimited reviews' : `${safeLibrary.length} of ${limit} reviews saved`} · {unreviewedGames.length} game{unreviewedGames.length === 1 ? '' : 's'} not reviewed · 0 means unlimited</small>
        </label>
        {excess > 0 && (
          <div className="library-limit-warning" role="status">
            <strong>{excess} review{excess === 1 ? '' : 's'} over the {limit}-review target.</strong>
            <span>{confirmTrim ? `Remove the ${excess} oldest review${excess === 1 ? '' : 's'}? This cannot be undone.` : 'Nothing has been removed. Raise or remove the target, or delete older reviews yourself.'}</span>
            {confirmTrim ? (
              <div className="button-row">
                <button className="primary compact" type="button" onClick={() => { setConfirmTrim(false); onTrim?.(); }}>Confirm remove {excess}</button>
                <button className="ghost compact" type="button" onClick={() => setConfirmTrim(false)}>Cancel</button>
              </div>
            ) : (
              <button className="secondary compact" type="button" onClick={() => setConfirmTrim(true)}>Remove oldest {excess}</button>
            )}
          </div>
        )}
      </RailSection>

      {showGamesSection && (
        <div className="library-games-section" ref={gamesSectionRef} data-testid="library-games-section">
          <RailSection
            divided
            className="library-list"
            title="Games & reviews"
            meta={`${visibleGameCount} shown`}
          >
          {safeLibrary.length === 0 && unreviewedGames.length === 0 ? (
            loading ? (
              <OccEmptyState icon={<FileText size={20} aria-hidden="true" />} title="Restoring saved reviews" description="Restoring saved reviews from this browser…" />
            ) : loadError ? (
              <OccEmptyState icon={<FileText size={20} aria-hidden="true" />} title="Saved reviews could not be restored" description={friendlyErrorMessage(loadError, 'Saved reviews could not be restored from this browser. Export a backup or try reloading.')} />
            ) : (
              <OccEmptyState icon={<FileText size={20} aria-hidden="true" />} title="No saved reviews yet" description="Review a game to fill your library." action={onOpenReview ? <button type="button" className="primary compact" onClick={onOpenReview}>Open Game Review</button> : null} />
            )
          ) : visibleGameCount === 0 ? (
            <OccEmptyState
              icon={<FileText size={20} aria-hidden="true" />}
              title="No matching games"
              description="Clear the search or filter to see all games."
              action={hasActiveFilter ? (
                <button type="button" className="secondary compact" onClick={clearFilters}>
                  Clear filters
                </button>
              ) : null}
            />
          ) : (
            <>
              <div className="library-pagination-bar library-pagination-top" data-testid="library-pagination-top">
                <span className="library-range" data-testid="library-range" aria-live="polite">{rangeLabel}</span>
                <label className="library-page-size">
                  <span>Page size</span>
                  <select
                    data-testid="library-page-size"
                    aria-label="Games per page"
                    value={pageSize}
                    onChange={(event) => handlePageSizeChange(event.target.value)}
                  >
                    {LIBRARY_PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
                  </select>
                </label>
              </div>
              {pageEntries.filter((entry) => entry.kind === 'review').map((entry, idx) => {
                const item = entry.item;
                const rowKey = entry.rowKey;
                const confirmingReview = pendingDelete?.kind === 'review' && pendingDelete.key === rowKey;
                const matchedGame = entry.matchedGame;
                const headers = item?.review?.headers || {};
                const records = Array.isArray(item?.review?.records) ? item.review.records : [];
                const hasReview = records.length > 0;
                const plyCount = records.length || Number(item?.plyCount || item?.moveCount || matchedGame?.moveCount || 0);
                const whiteName = String(headers.White || item?.white || matchedGame?.white || '').trim();
                const blackName = String(headers.Black || item?.black || matchedGame?.black || '').trim();
                const rawTitle = String(item?.title || '').trim();
                const title = rawTitle && rawTitle !== 'White vs Black'
                  ? rawTitle
                  : (whiteName && blackName ? `${whiteName} vs ${blackName}` : (matchedGame?.title || 'Saved game'));
                const userLower = String(item?.username || '').trim().toLowerCase();
                const featuredColor = toBoardColor(item?.featuredSide) || toBoardColor(item?.userColor)
                  || toBoardColor(matchedGame?.featuredSide) || toBoardColor(matchedGame?.userColor)
                  || (userLower && blackName.toLowerCase() === userLower && whiteName.toLowerCase() !== userLower ? 'b' : null)
                  || (userLower && whiteName.toLowerCase() === userLower && blackName.toLowerCase() !== userLower ? 'w' : null);
                const whiteAcc = item?.review?.summaries?.w?.accuracy;
                const blackAcc = item?.review?.summaries?.b?.accuracy;
                const hasWhiteAcc = whiteAcc !== undefined && whiteAcc !== null && whiteAcc !== '';
                const hasBlackAcc = blackAcc !== undefined && blackAcc !== null && blackAcc !== '';
                const accuracyLabel = !hasReview
                  ? 'Pending review'
                  : featuredColor === 'b' && hasBlackAcc
                    ? `${blackAcc}% accuracy (Black)`
                    : featuredColor === 'w' && hasWhiteAcc
                      ? `${whiteAcc}% accuracy (White)`
                      : (hasWhiteAcc && hasBlackAcc ? `${whiteAcc}% / ${blackAcc}% accuracy` : 'Review saved');
                const metaParts = [];
                if (plyCount > 0) metaParts.push(`${plyCount} plies`);
                metaParts.push(accuracyLabel);
                const sourceLabel = item?.importSource
                  ? ` · ${librarySourceLabel(item.importSource)}${item?.username ? ` · ${item.username}` : ''}`
                  : '';
                const sourcePlatform = ['chesscom', 'lichess'].includes(String(item?.importSource || '').toLowerCase())
                  ? String(item.importSource).toLowerCase()
                  : null;
                const canOpen = hasReview || Boolean(matchedGame) || Boolean(item?.pgn);
                const canAnalyse = hasReview ? Boolean(item?.review?.pgn || records.length) : Boolean(item?.pgn || matchedGame?.pgn);
                return (
                  <div className="library-row" key={entry.rowKey}>
                    <div>
                      <strong className={sourcePlatform ? 'with-icon' : undefined}>
                        {sourcePlatform && <PlatformIcon platform={sourcePlatform} size={15} decorative />}
                        {title}
                      </strong>
                      <span>{metaParts.join(' · ')}{sourceLabel}</span>
                    </div>
                    <div className="button-row library-row-actions">
                      <button
                        type="button"
                        className="secondary compact"
                        data-testid="library-open-review"
                        disabled={!canOpen}
                        title={hasReview ? 'Open this saved review' : 'Open this game in Game Review'}
                        onClick={() => {
                          if (hasReview) onOpen?.(item);
                          else if (matchedGame) onOpenGame?.(matchedGame);
                          else onOpenGame?.(item);
                        }}
                      >
                        Open
                      </button>
                      {hasReview && onPracticeReview && (
                        <button
                          type="button"
                          className="secondary compact"
                          data-testid="library-practice-mistakes"
                          title="Practice the mistakes from this game"
                          onClick={() => onPracticeReview(item)}
                        >
                          Practice Mistakes
                        </button>
                      )}
                      {onOpenInAnalysis && canAnalyse && (
                        <button
                          type="button"
                          className="secondary compact"
                          data-testid="library-open-analysis"
                          title="Open this game on the Analysis board"
                          onClick={() => (hasReview ? onOpenInAnalysis(item) : onOpenGameInAnalysis?.(matchedGame || item))}
                        >
                          Open in Analysis
                        </button>
                      )}
                      {confirmingReview ? (
                        <>
                          <span className="library-confirm-label">Remove this saved review and game?</span>
                          <button
                            type="button"
                            className="primary compact"
                            data-testid="library-confirm-remove-review"
                            onClick={() => {
                              setPendingDelete(null);
                              if (item?.id !== undefined && item?.id !== null) onDelete?.(item.id);
                              else onRemoveGame?.(item);
                            }}
                          >
                            Yes, remove
                          </button>
                          <button
                            type="button"
                            className="ghost compact"
                            data-testid="library-cancel-remove-review"
                            onClick={() => setPendingDelete(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="ghost compact"
                          data-testid="library-remove-review"
                          title="Remove this review and game from the library"
                          onClick={() => setPendingDelete({ kind: 'review', key: rowKey })}
                        >
                          <Trash2 size={14} aria-hidden="true" /> Remove
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              {pageEntries.filter((entry) => entry.kind === 'game').map((entry, idx) => {
                const game = entry.item;
                const rowKey = entry.rowKey;
                const confirmingGame = pendingDelete?.kind === 'game' && pendingDelete.key === rowKey;
                const platform = ['chesscom', 'lichess'].includes(String(game?.provider || '').toLowerCase())
                  ? String(game.provider).toLowerCase()
                  : null;
                return (
                  <div className="library-row library-game-row" key={entry.rowKey} data-testid="library-unreviewed-game">
                    <div>
                      <strong className={platform ? 'with-icon' : undefined}>
                        {platform && <PlatformIcon platform={platform} size={15} decorative />}
                        {game?.white || 'White'} vs {game?.black || 'Black'}
                      </strong>
                      <span>{game?.moveNumber ?? 0} move{(game?.moveNumber ?? 0) === 1 ? '' : 's'} · {game?.timeControlLabel || 'Standard'} · {game?.dateLabel || 'Recent'} · {game?.opening || 'Opening'} · {libraryGameSource(game)} · Unreviewed</span>
                    </div>
                    <div className="button-row library-row-actions">
                      <button
                        type="button"
                        className="primary compact"
                        data-testid="library-open-game-review"
                        title="Review this game with Stockfish"
                        onClick={() => (onReviewGame ? onReviewGame(game) : onOpenGame?.(game))}
                      >
                        Review
                      </button>
                      {onOpenGameInAnalysis && (
                        <button
                          type="button"
                          className="secondary compact"
                          data-testid="library-game-open-analysis"
                          title="Open this game on the Analysis board"
                          onClick={() => onOpenGameInAnalysis(game)}
                        >
                          Open in Analysis
                        </button>
                      )}
                      {onRemoveGame && (confirmingGame ? (
                        <>
                          <span className="library-confirm-label">Remove this game?</span>
                          <button
                            type="button"
                            className="primary compact"
                            data-testid="library-confirm-remove-game"
                            onClick={() => { setPendingDelete(null); onRemoveGame(game); }}
                          >
                            Yes, remove
                          </button>
                          <button
                            type="button"
                            className="ghost compact"
                            data-testid="library-cancel-remove-game"
                            onClick={() => setPendingDelete(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="ghost compact"
                          data-testid="library-remove-game"
                          title="Remove this game from the library"
                          onClick={() => setPendingDelete({ kind: 'game', key: rowKey })}
                        >
                          <Trash2 size={14} aria-hidden="true" /> Remove
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
              <div className="library-pagination-bar library-pagination-bottom" data-testid="library-pagination">
                <span className="library-page-status" data-testid="library-page-status">Page {activePage} of {pageCount}</span>
                <div className="library-page-buttons" role="group" aria-label="Library pagination">
                  <button type="button" className="secondary compact" data-testid="library-page-first" disabled={activePage <= 1} onClick={() => goToPage(1)}>First</button>
                  <button type="button" className="secondary compact" data-testid="library-page-prev" disabled={activePage <= 1} onClick={() => goToPage(activePage - 1)}>Prev</button>
                  <button type="button" className="secondary compact" data-testid="library-page-next" disabled={activePage >= pageCount} onClick={() => goToPage(activePage + 1)}>Next</button>
                  <button type="button" className="secondary compact" data-testid="library-page-last" disabled={activePage >= pageCount} onClick={() => goToPage(pageCount)}>Last</button>
                </div>
              </div>
            </>
          )}
          {canLoadOlder && (
            <div className="library-row" data-testid="library-load-older-row">
              <div>
                <strong>Older games</strong>
                <span>{olderStatus || `Load more archived games from ${librarySourceLabel(connectedProfile.provider)} · ${connectedProfile.username}.`}</span>
              </div>
              <div className="button-row library-row-actions">
                <button
                  type="button"
                  className="secondary compact"
                  data-testid="library-load-older"
                  disabled={loadingOlder}
                  onClick={() => { void handleLoadOlder(); }}
                >
                  {loadingOlder ? 'Loading…' : 'Load older games'}
                </button>
              </div>
            </div>
          )}
          </RailSection>
        </div>
      )}

      {showPuzzlesSection && (
        <RailSection
          divided
          className="library-list puzzle-review-library"
          testId="puzzle-review-library"
          title="Puzzle reviews"
          meta={`${filteredPuzzleEntries.length} saved`}
        >
          {filteredPuzzleEntries.length === 0 ? (
            <OccEmptyState
              icon={<Target size={20} aria-hidden="true" />}
              title={puzzleReviews.length === 0 ? 'No puzzle reviews saved yet' : 'No matching puzzle reviews'}
              description={puzzleReviews.length === 0
                ? 'Completed puzzles are saved here.'
                : 'Clear the search to see all puzzle reviews.'}
              action={puzzleReviews.length > 0 && hasActiveFilter ? (
                <button type="button" className="secondary compact" onClick={clearFilters}>
                  Clear filters
                </button>
              ) : null}
            />
          ) : (
            filteredPuzzleEntries.map(({ item }) => (
              <div className="library-row puzzle-review-row" key={item.id} data-testid="puzzle-review-row">
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.solved ? 'Solved' : 'Failed'} · {item.hintsUsed || 0} hint{(item.hintsUsed || 0) === 1 ? '' : 's'} · {Math.floor((item.seconds || 0) / 60)}:{String((item.seconds || 0) % 60).padStart(2, '0')} · {item.solutionSan?.length || 0} plies</span>
                  <small>{formatSourceAttribution(item).label}</small>
                  {item.solutionSan?.length ? <code className="puzzle-review-line">{item.solutionSan.join(' ')}</code> : null}
                </div>
                <div className="button-row">
                  <button className="secondary compact" onClick={() => onOpenPuzzleReview?.(item)}>Analyse</button>
                  <button className="ghost compact" onClick={() => onDeletePuzzleReview?.(item.id)}>Delete</button>
                </div>
              </div>
            ))
          )}
        </RailSection>
      )}
    </HubPageLayout>
  );
}

