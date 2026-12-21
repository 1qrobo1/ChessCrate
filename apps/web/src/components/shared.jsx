import { Fragment, useEffect, useMemo, useState } from 'react';
import { ExternalLink, FileText, Target, Trash2 } from 'lucide-react';
import { PlatformIcon } from './ui/PlatformIcon.jsx';
import { fetchEngineHealth } from '../api/client.js';
import { ENGINE_MODE_EVENT } from '../engine/stockfish-worker-pool.js';
import { readInteractionPreferences } from '../state/appearance.js';
import { EXTERNAL_LINK_BASE, IN_THE_MEANTIME_LINKS } from '../data/external-links.js';
import { normalizeLibraryEntry, pgnKey } from '../state/library.js';
import { matchesLibrarySearch } from '../utils/library-search.js';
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
  const safeGames = Array.isArray(games) ? games.filter(Boolean) : [];
  const gameBySource = useMemo(() => {
    const map = new Map();
    for (const game of safeGames) {
      if (game?.sourceKey) map.set(game.sourceKey, game);
      if (game?.key) map.set(game.key, game);
      if (game?.pgn) {
        try {
          const key = pgnKey(game.pgn);
          if (key && !map.has(key)) map.set(key, game);
        } catch (_error) { /* Ignore malformed PGNs in the lookup map. */ }
      }
    }
    return map;
  }, [safeGames]);
  const gameForReviewItem = (item) => {
    if (!item) return null;
    if (item.sourceKey && gameBySource.has(item.sourceKey)) return gameBySource.get(item.sourceKey);
    if (item.review?.pgn) {
      try {
        const key = pgnKey(item.review.pgn);
        if (key && gameBySource.has(key)) return gameBySource.get(key);
      } catch (_error) { /* Ignore malformed saved PGNs. */ }
    }
    return null;
  };
  const safePuzzles = Array.isArray(puzzleReviews) ? puzzleReviews.filter(Boolean) : [];
  const [confirmTrim, setConfirmTrim] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'reviewed' | 'unreviewed' | 'puzzles'
  const [query, setQuery] = useState('');
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderStatus, setOlderStatus] = useState('');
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
  // Join them to saved reviews by the normalized PGN key so every game appears
  // here at most once, whether it has been reviewed or not.
  const savedBySource = useMemo(() => {
    const map = new Map();
    for (const item of safeLibrary) {
      if (item?.sourceKey) {
        map.set(item.sourceKey, item);
      } else {
        const key = item?.review?.pgn ? pgnKey(item.review.pgn) : '';
        if (key && !map.has(key)) map.set(key, item);
      }
    }
    return map;
  }, [safeLibrary]);
  const unreviewedGames = useMemo(
    () => safeGames.filter((game) => !game?.sourceKey || !savedBySource.has(game.sourceKey)),
    [safeGames, savedBySource]
  );

  const normalizedQuery = query.trim().toLowerCase();
  const filteredLibrary = useMemo(() => {
    if (!normalizedQuery) return safeLibrary;
    return safeLibrary.filter((item) => {
      if (matchesLibrarySearch(item, normalizedQuery, 'review')) return true;
      const matchedGame = gameForReviewItem(item);
      return matchedGame ? matchesLibrarySearch(matchedGame, normalizedQuery, 'game') : false;
    });
  }, [safeLibrary, normalizedQuery, gameBySource]);

  const filteredUnreviewed = useMemo(() => {
    if (!normalizedQuery) return unreviewedGames;
    return unreviewedGames.filter((game) => matchesLibrarySearch(game, normalizedQuery, 'game'));
  }, [unreviewedGames, normalizedQuery]);

  const filteredPuzzles = useMemo(() => {
    if (!normalizedQuery) return safePuzzles;
    return safePuzzles.filter((item) => matchesLibrarySearch(item, normalizedQuery, 'puzzle'));
  }, [safePuzzles, normalizedQuery]);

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
  const visibleGameCount = (showReviewed ? filteredLibrary.length : 0) + (showUnreviewed ? filteredUnreviewed.length : 0);
  const hasActiveFilter = filterTab !== 'all' || Boolean(normalizedQuery);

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
        onSegmentChange={setFilterTab}
        segmentLabel="Filter library items"
        searchValue={query}
        onSearchChange={setQuery}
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
                <button type="button" className="secondary compact" onClick={() => { setFilterTab('all'); setQuery(''); }}>
                  Clear filters
                </button>
              ) : null}
            />
          ) : (
            <>
              {showReviewed && filteredLibrary.map((item, idx) => {
                const rowKey = String(item?.id ?? item?.sourceKey ?? `lib-${idx}`);
                const confirmingReview = pendingDelete?.kind === 'review' && pendingDelete.key === rowKey;
                const matchedGame = gameForReviewItem(item);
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
                  <div className="library-row" key={item?.id || `lib-${idx}`}>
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
              {showUnreviewed && filteredUnreviewed.map((game, idx) => {
                const rowKey = String(game?.key ?? game?.sourceKey ?? game?.id ?? `game-${idx}`);
                const confirmingGame = pendingDelete?.kind === 'game' && pendingDelete.key === rowKey;
                const platform = ['chesscom', 'lichess'].includes(String(game?.provider || '').toLowerCase())
                  ? String(game.provider).toLowerCase()
                  : null;
                return (
                  <div className="library-row library-game-row" key={game?.key || game?.id || `game-${idx}`} data-testid="library-unreviewed-game">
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
      )}

      {showPuzzlesSection && (
        <RailSection
          divided
          className="library-list puzzle-review-library"
          testId="puzzle-review-library"
          title="Puzzle reviews"
          meta={`${filteredPuzzles.length} saved`}
        >
          {filteredPuzzles.length === 0 ? (
            <OccEmptyState
              icon={<Target size={20} aria-hidden="true" />}
              title={puzzleReviews.length === 0 ? 'No puzzle reviews saved yet' : 'No matching puzzle reviews'}
              description={puzzleReviews.length === 0
                ? 'Completed puzzles are saved here.'
                : 'Clear the search to see all puzzle reviews.'}
              action={puzzleReviews.length > 0 && hasActiveFilter ? (
                <button type="button" className="secondary compact" onClick={() => { setFilterTab('all'); setQuery(''); }}>
                  Clear filters
                </button>
              ) : null}
            />
          ) : (
            filteredPuzzles.map((item) => (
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

