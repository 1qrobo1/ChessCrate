import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import core from '@openchesscoach/core';
import {
  AlertCircle, AlertTriangle, ArrowDownToLine, ArrowUpDown, Loader2,
  Search, SkipBack, SkipForward, UserPlus, WifiOff
} from 'lucide-react';
import {
  ChartColumnIncreasingIcon, ChevronLeftIcon, ChevronRightIcon, DeleteIcon,
  ExternalLinkIcon, RefreshCwIcon, SparklesIcon, UploadIcon, XIcon
} from './icons/animated/index.js';
import { Board, BoardAppearanceControl, BoardSoundControl } from './Board.jsx';
import { MoveQualityIcon } from './MoveQualityIcon.jsx';
import { useEngineHealth } from './shared.jsx';
import { BoardFrame, EmptyState, FilterBar } from './ui/Primitives.jsx';
import { PlatformIcon } from './ui/PlatformIcon.jsx';
import { gradeOverallGameForSide } from '../utils/review-metrics.js';
import { buildSideGameSummary } from '../state/game-rating.js';
import {
  START_FEN,
  pgnKey
} from '../state/library.js';
import {
  BOARD_ORIENTATION_EVENT, BOARD_ORIENTATION_KEY,
  normalizeBoardOrientation, readBoardOrientation, readInteractionPreferences,
  saveBoardOrientation, saveInteractionPreferences
} from '../state/appearance.js';
import {
  accountDisplayName, accountNameForGame, endingText, formatTimeControl, gameIdentityKeys,
  outcomePresentation, parsePgnText, relativeSyncLabel
} from '../state/game-library.js';
import { useGameImport } from '../state/game-import.js';
import {
  SYNC_PREFERENCES_EVENT,
  SYNC_PREFERENCES_KEY,
  readSyncPreferences
} from '../state/sync-auto-review.js';
import { useGlobalBoardShortcuts } from '../utils/board-shortcuts.js';
import { friendlyErrorMessage } from '../utils/friendly-errors.js';
import { isReviewGamesPanelHidden, resolveReviewMobileView } from '../state/mobile-layout.js';
import {
  LANDSCAPE_DESKTOP_EVENT,
  LANDSCAPE_DESKTOP_KEY,
  MOBILE_IMMERSIVE_QUERY,
  MOBILE_LANDSCAPE_QUERY,
  ORIENTATION_LANDSCAPE_QUERY,
  readCurrentViewportState
} from '../state/immersive-layout.js';

import { createDemoGameEntry } from '../data/demo-game.js';
import { toBoardColor } from '../utils/featured-side.js';
import {
  canUseClientWorkerEngine,
  clientEnginePool,
  estimateReviewDurationSeconds
} from '../engine/stockfish-worker-pool.js';
import {
  ENGINE_PERF_MODE_EVENT,
  readEnginePerfMode,
  saveEnginePerfMode
} from '../engine/browser-compute-boost.js';

const { replayPgn } = core;
const ROW_HEIGHT = 80;
const OVERSCAN = 4;
const VIRTUAL_LIST_LABEL = 'Your games. Use Up and Down to select a game, then Enter to review or open it.';

function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => (typeof window === 'undefined' ? false : window.matchMedia(query).matches));
  useEffect(() => {
    const media = window.matchMedia(query);
    const sync = () => setMatches(media.matches);
    sync();
    media.addEventListener?.('change', sync);
    return () => media.removeEventListener?.('change', sync);
  }, [query]);
  return matches;
}

function useFocusTrap(ref, active, onClose) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!active || !ref.current) return undefined;
    const node = ref.current;
    const previous = document.activeElement;
    const timer = window.setTimeout(() => {
      const first = node.querySelector('[data-autofocus]') || node.querySelector('button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])');
      first?.focus?.();
    }, 0);
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = [...node.querySelectorAll('button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])')]
        .filter((element) => !element.disabled && element.getAttribute('aria-hidden') !== 'true' && element.offsetParent !== null);
      if (!focusable.length) { event.preventDefault(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKey);
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [active, ref]);
}

async function readPgnFiles(files) {
  const texts = [];
  const errors = [];
  for (const file of files) {
    const name = String(file?.name || 'file');
    if (!/\.(pgn|txt)$/i.test(name)) {
      errors.push({ label: name, message: 'Choose a .pgn file.' });
      continue;
    }
    if (Number(file.size) > 8 * 1024 * 1024) {
      errors.push({ label: name, message: 'This file is larger than 8 MB.' });
      continue;
    }
    try { texts.push(await file.text()); }
    catch (_error) { errors.push({ label: name, message: 'Could not read this file.' }); }
  }
  return { text: texts.filter(Boolean).join('\n\n'), errors };
}

function dragHasFiles(event) {
  return Array.from(event?.dataTransfer?.types || []).includes('Files');
}

function accuracyText(value) {
  if (value === null || value === undefined || value === '') return '—';
  const number = Number(value);
  return Number.isFinite(number) ? `${Math.round(number)}%` : '—';
}

function reviewAccuracy(review, color) {
  const raw = review?.summaries?.[color]?.accuracy;
  if (raw === null || raw === undefined || raw === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

export function GameReviewHome({
  pgn = '', library = [], games = [], accounts = [], accountSync = null, connectedProfile = null, onLoadOlderGames = null, gameImport: sharedGameImport = null, initialGameKey = '',
  message = '', busy = false, batchBusy = false, batchStatus = null, onReview, onReviewBatch, onCancelBatch,
  onOpenReview, onAddGames, onRemoveGame, onOpenAccountSettings
}) {
  const compact = useMediaQuery('(max-width: 1199px)');
  const [isPhone, setIsPhone] = useState(() => readCurrentViewportState().isMobileViewport);
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const queries = [
      window.matchMedia(MOBILE_IMMERSIVE_QUERY),
      window.matchMedia(MOBILE_LANDSCAPE_QUERY),
      window.matchMedia(ORIENTATION_LANDSCAPE_QUERY)
    ];
    const sync = () => setIsPhone(readCurrentViewportState().isMobileViewport);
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
  const engine = useEngineHealth();
  const [selectedKey, setSelectedKey] = useState(initialGameKey || '');
  const [accountFilter, setAccountFilter] = useState('all');
  const [filter, setFilter] = useState(() => {
    if (typeof window === 'undefined') return 'all';
    const requested = new URLSearchParams(window.location.search).get('filter');
    return requested === 'losses' || requested === 'to-review' ? requested : 'all';
  });
  const [query, setQuery] = useState('');
  const [mobileGamesOpen, setMobileGamesOpen] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [dropOverlay, setDropOverlay] = useState(false);
  const [notice, setNotice] = useState('');
  const [syncFeedback, setSyncFeedback] = useState('');
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [pendingRemoveGame, setPendingRemoveGame] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [orientation, setOrientation] = useState(() => readBoardOrientation() || 'w');
  const [syncPrefs, setSyncPrefs] = useState(() => readSyncPreferences());
  const [positionIndex, setPositionIndex] = useState(-1);
  const dialogOpenRef = useRef(false);
  const dragDepth = useRef(0);
  const gamesPanelRef = useRef(null);
  const gamesButtonRef = useRef(null);
  const homeRootRef = useRef(null);
  dialogOpenRef.current = Boolean(dialog);

  useEffect(() => {
    const syncPreferences = (event) => setSyncPrefs(event?.detail || readSyncPreferences());
    const onStorage = (event) => {
      if (event.key === SYNC_PREFERENCES_KEY) syncPreferences();
    };
    window.addEventListener(SYNC_PREFERENCES_EVENT, syncPreferences);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SYNC_PREFERENCES_EVENT, syncPreferences);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const addGames = useCallback((incoming) => {
    if (!incoming?.length) return;
    onAddGames?.(incoming);
  }, [onAddGames]);

  const localGameImport = useGameImport({ accounts: sharedGameImport ? [] : accounts, onAddGames: addGames, games });
  const gameImport = sharedGameImport || localGameImport;
  const autoSyncedAccountsRef = useRef('');
  const accountSignature = useMemo(
    () => accounts.map((account) => `${account.id}:${account.provider}:${account.username}`).sort().join('|'),
    [accounts]
  );

  const reviewBySource = useMemo(() => {
    const map = new Map();
    for (const item of Array.isArray(library) ? library : []) {
      if (!item) continue;
      if (item.sourceKey && !map.has(item.sourceKey)) map.set(item.sourceKey, item);
      if (item.review?.pgn) {
        try {
          const key = pgnKey(item.review.pgn);
          if (key && !map.has(key)) map.set(key, item);
        } catch (_error) { /* Ignore malformed saved PGNs in the picker lookup. */ }
      }
    }
    return map;
  }, [library]);
  const reviewFor = useCallback((game) => {
    if (!game?.sourceKey) return null;
    const item = reviewBySource.get(game.sourceKey);
    return item?.review && Array.isArray(item.review.records) && item.review.records.length > 0 ? item : null;
  }, [reviewBySource]);

  const syncGames = useCallback(async ({ force = false, full = false } = {}) => {
    if (force) setSyncFeedback('');
    const result = await gameImport.syncAll({ force, full });
    if (result?.message) setSyncFeedback(result.message);
    if (result?.added > 0 && result.newestGame?.key) {
      setSelectedKey(result.newestGame.key);
    }
    return result;
  }, [gameImport.syncAll]);

  useEffect(() => {
    if (!accountSignature || autoSyncedAccountsRef.current === accountSignature) return;
    autoSyncedAccountsRef.current = accountSignature;
    void syncGames({ force: false });
  }, [accountSignature, syncGames]);

  const handleManualSync = useCallback(async () => {
    await syncGames({ force: true });
  }, [syncGames]);

  const handleFullResync = useCallback(async () => {
    await syncGames({ force: true, full: true });
  }, [syncGames]);

  const handleRemoveGame = useCallback((game) => {
    if (!game) return;
    onRemoveGame?.(game);
    setNotice('');
    setSyncFeedback('');
  }, [onRemoveGame]);

  const requestRemoveGame = useCallback((game) => {
    if (!game) return;
    setNotice('');
    setPendingRemoveGame(game);
  }, []);

  const confirmRemoveGame = useCallback(() => {
    const game = pendingRemoveGame;
    setPendingRemoveGame(null);
    if (game) handleRemoveGame(game);
  }, [handleRemoveGame, pendingRemoveGame]);

  const accountFilterOptions = useMemo(() => accounts.map((account) => ({
    id: account.id,
    label: accountDisplayName(account),
    provider: account.provider
  })), [accounts]);

  const filteredGames = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return games.filter((game) => {
      if (accountFilter !== 'all' && game.accountId !== accountFilter) return false;
      const reviewed = Boolean(reviewFor(game));
      if (filter === 'to-review' && reviewed) return false;
      if (filter === 'losses' && game.outcome !== 'loss') return false;
      if (!needle) return true;
      return `${game.opponent} ${game.opening} ${game.white} ${game.black} ${game.accountLabel} ${game.result || ''} ${game.outcome || ''}`.toLowerCase().includes(needle);
    });
  }, [accountFilter, filter, games, query, reviewFor]);

  const unreviewedGames = useMemo(() => filteredGames.filter((game) => !reviewFor(game)), [filteredGames, reviewFor]);
  const batchTarget = unreviewedGames.slice(0, syncPrefs.reviewNextCount);
  const isFullAccountImport = syncPrefs.syncMode === 'full'
    || Object.values(gameImport.accountStatus || {}).some((entry) => entry?.fullAccount);

  const selectedGame = useMemo(() => (
    filteredGames.find((game) => game.key === selectedKey)
    || filteredGames.find((game) => game.key === games[0]?.key)
    || filteredGames[0]
    || null
  ), [filteredGames, games, selectedKey]);

  useEffect(() => {
    if (selectedGame && selectedGame.key !== selectedKey) setSelectedKey(selectedGame.key);
  }, [selectedGame, selectedKey]);

  useEffect(() => {
    if (initialGameKey) setSelectedKey(initialGameKey);
  }, [initialGameKey]);

  useEffect(() => {
    const saved = readBoardOrientation();
    if (saved) setOrientation(saved);
    else setOrientation(selectedGame?.userColor === 'b' ? 'b' : 'w');
    setReviewError('');
  }, [selectedGame?.key]);

  useEffect(() => {
    const syncOrientation = (event) => {
      const next = normalizeBoardOrientation(event?.detail ?? readBoardOrientation());
      if (next) setOrientation(next);
    };
    const syncStorage = (event) => { if (event.key === BOARD_ORIENTATION_KEY) syncOrientation(); };
    window.addEventListener(BOARD_ORIENTATION_EVENT, syncOrientation);
    window.addEventListener('storage', syncStorage);
    return () => {
      window.removeEventListener(BOARD_ORIENTATION_EVENT, syncOrientation);
      window.removeEventListener('storage', syncStorage);
    };
  }, []);

  const flipBoard = () => setOrientation((value) => saveBoardOrientation(value === 'w' ? 'b' : 'w'));
  const toggleSound = () => saveInteractionPreferences({ sounds: !readInteractionPreferences().sounds });

  const selectedReview = selectedGame ? reviewFor(selectedGame) : null;
  const parsedSelected = useMemo(() => {
    // A saved review already stores every record; never replay its PGN just to
    // show the picker board or the reviewed-game handoff.
    const storedRecords = selectedReview?.review?.records;
    const expectedPlies = Number(selectedGame?.moveCount) || 0;
    if (Array.isArray(storedRecords) && storedRecords.length && (!expectedPlies || storedRecords.length >= expectedPlies)) {
      const last = storedRecords[storedRecords.length - 1];
      return {
        headers: selectedReview.review.headers || {},
        records: storedRecords,
        finalFen: last?.fen || selectedGame?.finalFen || START_FEN
      };
    }
    if (!selectedGame?.pgn) return { records: [], finalFen: START_FEN };
    try { return replayPgn(selectedGame.pgn); }
    catch (_error) { return { records: [], finalFen: selectedGame.finalFen || START_FEN }; }
  }, [selectedGame, selectedReview]);
  const records = parsedSelected.records || [];
  const finalIndex = records.length - 1;

  useEffect(() => {
    setPositionIndex(finalIndex);
  }, [selectedGame?.key, finalIndex]);

  const safeIndex = Math.min(positionIndex, finalIndex);
  const activeRecord = safeIndex >= 0 ? records[safeIndex] : null;
  const boardFen = activeRecord?.fen || selectedGame?.finalFen || START_FEN;
  const timelineMove = activeRecord?.uci
    ? { from: activeRecord.uci.slice(0, 2), to: activeRecord.uci.slice(2, 4), id: `${selectedGame?.key}-${safeIndex}` }
    : null;
  const userAccuracy = selectedReview ? reviewAccuracy(selectedReview.review, selectedGame.userColor) : null;
  const opponentAccuracy = selectedReview ? reviewAccuracy(selectedReview.review, selectedGame.userColor === 'w' ? 'b' : 'w') : null;

  useEffect(() => {
    if (!gameImport.lastSyncAt) return undefined;
    const tick = () => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        setNow(Date.now());
      }
    };
    const timer = window.setInterval(tick, 60_000);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', tick);
    };
  }, [gameImport.lastSyncAt]);

  const activePhoneView = isPhone ? resolveReviewMobileView() : null;
  const gamesPanelHidden = isReviewGamesPanelHidden({
    compact,
    isPhone,
    mobileGamesOpen,
    activePhoneView
  });

  useEffect(() => {
    if (!compact || isPhone) setMobileGamesOpen(false);
  }, [compact, isPhone]);

  useEffect(() => {
    if (!mobileGamesOpen || isPhone) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [mobileGamesOpen, isPhone]);

  const closeMobileGames = useCallback(() => setMobileGamesOpen(false), []);
  useFocusTrap(gamesPanelRef, compact && !isPhone && mobileGamesOpen, closeMobileGames);

  useEffect(() => {
    if (!gamesPanelRef.current) return;
    gamesPanelRef.current.inert = gamesPanelHidden;
  }, [gamesPanelHidden]);

  const openAddGames = useCallback((text = '', trigger = null) => {
    const origin = (() => {
      if (!trigger || typeof window === 'undefined') return undefined;
      const rect = trigger.getBoundingClientRect();
      const x = rect.left + rect.width / 2 - window.innerWidth / 2;
      const y = rect.top + rect.height / 2 - window.innerHeight / 2;
      return `calc(50% + ${Math.round(x)}px) calc(50% + ${Math.round(y)}px)`;
    })();
    setNotice('');
    setDialog({ key: Date.now(), text, origin });
  }, []);
  const closeAddGames = useCallback(() => setDialog(null), []);

  // A PGN handed off from another page (for example an opening model game's
  // "Send to Game Review") opens the import dialog prefilled so the player can
  // add and review it right away.
  useEffect(() => {
    if (!pgn || !String(pgn).trim()) return;
    setDialog((current) => current || { key: Date.now(), text: pgn, origin: undefined });
  }, [pgn]);

  useEffect(() => {
    const isTyping = (target) => target instanceof HTMLElement && (
      target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
    const onPaste = (event) => {
      if (dialogOpenRef.current || isTyping(event.target)) return;
      const text = event.clipboardData?.getData('text/plain') || '';
      if (!text.trim()) return;
      event.preventDefault();
      openAddGames(text);
    };
    const onDragEnter = (event) => {
      if (!dragHasFiles(event) || dialogOpenRef.current) return;
      event.preventDefault();
      dragDepth.current += 1;
      setDropOverlay(true);
    };
    const onDragOver = (event) => {
      if (!dragHasFiles(event) || dialogOpenRef.current) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    };
    const onDragLeave = (event) => {
      if (!dragHasFiles(event) || dialogOpenRef.current) return;
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDropOverlay(false);
    };
    const onDrop = async (event) => {
      if (!dragHasFiles(event) || dialogOpenRef.current) return;
      event.preventDefault();
      dragDepth.current = 0;
      setDropOverlay(false);
      const { text, errors } = await readPgnFiles(event.dataTransfer.files || []);
      if (errors.length) setNotice(errors.map((error) => `${error.label}: ${error.message}`).join(' '));
      if (text) openAddGames(text);
    };
    window.addEventListener('paste', onPaste);
    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [openAddGames]);

  const boardStackRef = useRef(null);
  const boardToolbarRef = useRef(null);
  const focusRafRef = useRef(null);
  useEffect(() => () => {
    if (focusRafRef.current) {
      window.cancelAnimationFrame(focusRafRef.current);
      focusRafRef.current = null;
    }
  }, []);
  const stepToPosition = useCallback((nextIndex) => {
    setPositionIndex(Math.max(-1, Math.min(finalIndex, nextIndex)));
    if (focusRafRef.current) window.cancelAnimationFrame(focusRafRef.current);
    focusRafRef.current = window.requestAnimationFrame(() => {
      focusRafRef.current = null;
      boardStackRef.current?.focus();
    });
  }, [finalIndex]);

  useGlobalBoardShortcuts({
    containerRef: boardStackRef,
    controlsRef: boardToolbarRef,
    enabled: !dialog,
    onPrev: () => { if (records.length) setPositionIndex((value) => Math.max(-1, value - 1)); },
    onNext: () => { if (records.length) setPositionIndex((value) => Math.min(finalIndex, value + 1)); },
    onFirst: () => { if (records.length) setPositionIndex(-1); },
    onLast: () => { if (records.length) setPositionIndex(finalIndex); },
    onFlip: flipBoard,
    onToggleSound: toggleSound
  });

  const startReview = async (game, options = {}) => {
    if (!game || !onReview) return;
    setSubmitting(true);
    setReviewError('');
    try {
      const result = await onReview(game.pgn, {
        importSource: game.provider,
        username: game.username,
        id: game.externalId,
        url: game.url,
        accountId: game.accountId,
        accountLabel: game.accountLabel,
        title: game.title || '',
        ...(game.username && toBoardColor(game.userColor) ? { userColor: toBoardColor(game.userColor) } : {}),
        ...(toBoardColor(game.featuredSide) ? { featuredSide: toBoardColor(game.featuredSide) === 'b' ? 'black' : 'white' } : {})
      }, options);
      if (result?.ok === false) setReviewError(friendlyErrorMessage([result.error, result.hint].filter(Boolean).join(' '), 'The review could not start. Check the game and try again.'));
    } catch (error) {
      setReviewError(friendlyErrorMessage(error, 'The review could not start. Check the game and try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const activate = (game, options = {}) => {
    if (!game) return;
    const saved = reviewFor(game);
    if (saved && !options.force) onOpenReview?.(saved);
    else void startReview(game, options);
  };

  const handleTryDemoGame = useCallback(() => {
    const demo = createDemoGameEntry();
    if (!demo) return;
    onAddGames?.([demo]);
    setSelectedKey(demo.key);
    setFilter('all');
    setAccountFilter('all');
    setQuery('');
    setDialog(null);
    void startReview(demo);
  }, [onAddGames, startReview]);

  const syncText = (() => {
    if (gameImport.syncing) return 'syncing…';
    if (!gameImport.online) return 'offline';
    if (gameImport.overallState === 'rate-limited') return 'rate-limited';
    if (gameImport.overallState === 'partial') return 'partial · retry in Add games';
    if (gameImport.lastSyncAt) return relativeSyncLabel(gameImport.lastSyncAt, now);
    if (games.length) return 'saved on this device';
    return accounts.length ? 'waiting to sync' : 'add a PGN or connect an account';
  })();
  const canLoadOlder = Boolean(
    onLoadOlderGames
    && ((connectedProfile && !connectedProfile.isDemo && ['chesscom', 'lichess'].includes(String(connectedProfile.provider || '').toLowerCase()) && connectedProfile.username)
      || accounts.length > 0)
  );
  const handleLoadOlderGames = async () => {
    if (!canLoadOlder || loadingOlder) return;
    setLoadingOlder(true);
    setSyncFeedback('Loading older games…');
    try {
      const result = await onLoadOlderGames();
      if (result?.ok && result.added > 0) {
        setSyncFeedback(`Loaded ${result.added} older game${result.added === 1 ? '' : 's'}.`);
      } else if (result?.ok) {
        setSyncFeedback('No older games found.');
      } else {
        setSyncFeedback(result?.error || 'Could not load older games right now.');
      }
    } catch (err) {
      setSyncFeedback(friendlyErrorMessage(err, 'Could not load older games right now.'));
    } finally {
      setLoadingOlder(false);
    }
  };
  const countLabel = `${games.length} game${games.length === 1 ? '' : 's'} · ${syncText}`;

  const showNoAccounts = accounts.length === 0;
  const showImportingEmpty = !games.length && accounts.length > 0 && gameImport.syncing;
  const noMatches = games.length > 0 && filteredGames.length === 0;

  const isEmptyHome = !games.length && !showImportingEmpty;
  const showHeaderActions = games.length > 0 || accounts.length > 0 || isPhone;

  const gamesPanel = <div
    className={`gr-games-column ${mobileGamesOpen ? 'is-open' : ''}${isPhone && activePhoneView === 'games' ? ' is-phone-active' : ''}`}
    aria-label="Your games"
    aria-hidden={gamesPanelHidden ? 'true' : undefined}
    ref={gamesPanelRef}
  >
    <div className="gr-games-heading">
      <div>
        <h1>Your games</h1>
        <div className="gr-games-count" aria-live="polite">{countLabel}</div>
        {(syncFeedback || gameImport.syncing) && (
          <div className="gr-sync-feedback" data-testid="sync-feedback" role="status" aria-live="polite">
            {gameImport.syncing ? 'Syncing connected accounts…' : syncFeedback}
          </div>
        )}
      </div>
      {showHeaderActions && (
        <div className="gr-games-heading-actions">
          {showNoAccounts && games.length > 0 && onOpenAccountSettings && (
            <button
              type="button"
              className="gr-sync"
              data-testid="gr-header-connect-account"
              onClick={() => onOpenAccountSettings()}
              title="Connect a Chess.com or Lichess account"
            >
              <UserPlus size={15} aria-hidden="true" />
              Connect account
            </button>
          )}
          {games.length > 0 && (
            <button
              type="button"
              className="gr-sync"
              data-testid="try-demo-game-header"
              disabled={busy || submitting}
              onClick={handleTryDemoGame}
              title="Load a bundled demo game into Game Review"
            >
              <SparklesIcon size={15} aria-hidden="true" />
              Demo
            </button>
          )}
          {accounts.length > 0 && (
            <>
              <button
                className="gr-sync"
                type="button"
                data-testid="gr-sync-now"
                onClick={() => { void handleManualSync(); }}
                disabled={gameImport.syncing || !gameImport.online}
                title={!gameImport.online ? 'You are offline.' : 'Sync new games from connected accounts'}
              >
                {gameImport.syncing ? <Loader2 className="gr-spin" size={16} aria-hidden="true" /> : <RefreshCwIcon size={16} aria-hidden="true" />}
                Sync
              </button>
              <button
                className="gr-sync gr-sync-secondary"
                type="button"
                data-testid="gr-full-resync"
                onClick={() => { void handleFullResync(); }}
                disabled={gameImport.syncing || !gameImport.online}
                title={!gameImport.online ? 'You are offline.' : 'Re-check the full archive window for connected accounts'}
              >
                Full resync
              </button>
            </>
          )}
          {canLoadOlder && (
            <button
              className="gr-sync gr-sync-secondary"
              type="button"
              data-testid="gr-load-older"
              onClick={() => { void handleLoadOlderGames(); }}
              disabled={loadingOlder || gameImport.syncing || !gameImport.online}
              title={!gameImport.online ? 'You are offline.' : 'Load older games from your account archive'}
            >
              {loadingOlder ? <Loader2 className="gr-spin" size={14} aria-hidden="true" /> : null}
              Load older
            </button>
          )}
          {isPhone && (
            <button
              type="button"
              className="gr-phone-add-btn"
              data-testid="gr-phone-add-pgn"
              onClick={(event) => openAddGames('', event.currentTarget)}
            >
              <UploadIcon size={14} aria-hidden="true" />
              Add PGN
            </button>
          )}
          <button className="gr-games-close" type="button" onClick={closeMobileGames} aria-label="Close Your games" data-autofocus>
            <XIcon size={18} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
    {isPhone && (reviewError || message) && (
      <p className="gr-summary-error" role="alert">{reviewError || message}</p>
    )}

    {accounts.length > 1 && <div className="gr-account-chips" role="group" aria-label="Filter by account">
      <button type="button" className={accountFilter === 'all' ? 'is-active' : ''} aria-pressed={accountFilter === 'all'} onClick={() => setAccountFilter('all')}>All accounts</button>
      {accountFilterOptions.map((account) => <button
        type="button"
        key={account.id}
        className={accountFilter === account.id ? 'is-active' : ''}
        aria-pressed={accountFilter === account.id}
        title={`${account.label} · ${account.provider === 'chesscom' ? 'Chess.com' : 'Lichess'}`}
        onClick={() => setAccountFilter(account.id)}
      >
        {(account.provider === 'chesscom' || account.provider === 'lichess')
          ? <PlatformIcon platform={account.provider} size={15} decorative />
          : null}
        {account.label}
      </button>)}
    </div>}

    {games.length > 0 && (
      <FilterBar
        className="gr-filter-row"
        searchId="gr-games-search"
        searchLabel="Search opponent or opening"
        searchPlaceholder="Opponent or opening"
        searchValue={query}
        onSearchChange={setQuery}
        segmentLabel="Filter games"
        activeSegment={filter}
        onSegmentChange={setFilter}
        segments={[
          { id: 'all', label: 'All' },
          { id: 'to-review', label: 'To review' },
          { id: 'losses', label: 'Losses' }
        ]}
      />
    )}

    {(batchBusy || batchStatus?.complete || (batchTarget.length > 1 && onReviewBatch && engine.available === true)) && (
      <div className="gr-batch-bar" data-testid="batch-review-bar">
        {batchBusy ? (
          <>
            <span className="gr-batch-status">
              <Loader2 className="gr-spin" size={14} aria-hidden="true" />
              {batchStatus?.source === 'sync' ? 'Auto-reviewing' : 'Reviewing'} {batchStatus?.done || 0} of {batchStatus?.total || 0}{batchStatus?.current ? ` · ${batchStatus.current}` : '…'}
            </span>
            <button type="button" className="ghost compact" data-testid="batch-review-cancel" onClick={() => onCancelBatch?.()}>Cancel</button>
          </>
        ) : batchStatus?.complete ? (
          <>
            <span className="gr-batch-status">
              {batchStatus.source === 'sync' ? 'Auto-review' : 'Batch review'} {batchStatus.cancelled ? 'cancelled' : 'complete'}: {Math.max(0, batchStatus.done - (batchStatus.failed || 0))} reviewed
              {batchStatus.failed ? ` · ${batchStatus.failed} failed` : ''}.
            </span>
            {batchTarget.length > 0 && onReviewBatch && engine.available === true && (
              <button type="button" className="secondary compact" onClick={() => onReviewBatch(batchTarget)}>
                Review next {batchTarget.length}
              </button>
            )}
          </>
        ) : (
          <>
            <span className="gr-batch-status">
              <span>{unreviewedGames.length} unreviewed game{unreviewedGames.length === 1 ? '' : 's'}</span>
              {batchTarget.length >= 50 && (
                <span
                  className="gr-batch-cpu-hint"
                  data-testid="batch-compute-hint"
                  title="Local Stockfish analysis uses sustained CPU for large batches. Adjust batch size in Settings."
                >
                  <AlertTriangle size={12} aria-hidden="true" /> Heavy local CPU
                </span>
              )}
            </span>
            <button type="button" className="secondary compact" data-testid="review-batch-button" disabled={busy || submitting} onClick={() => onReviewBatch(batchTarget)}>
              <ChartColumnIncreasingIcon size={14} aria-hidden="true" /> Review next {batchTarget.length}
            </button>
          </>
        )}
      </div>
    )}

    <div className="gr-games-list-region">
      {showNoAccounts && !games.length
        ? <EmptyState
          className="gr-empty"
          testId="games-empty-no-accounts"
          icon={UploadIcon}
          title="Bring in your first game"
          description="Connect an account or add a PGN to review your games."
          actions={
            <div className="gr-empty-actions">
              {onOpenAccountSettings && (
                <button
                  className="gr-primary gr-compact"
                  type="button"
                  data-testid="gr-empty-connect-account"
                  onClick={() => onOpenAccountSettings()}
                >
                  <UserPlus size={15} aria-hidden="true" />
                  Connect account
                </button>
              )}
              <button
                className={`${onOpenAccountSettings ? 'gr-secondary' : 'gr-primary'} gr-compact`}
                type="button"
                data-testid="gr-empty-add-games"
                onClick={(event) => openAddGames('', event.currentTarget)}
              >
                Add games
              </button>
            </div>
          }
        />
        : showImportingEmpty
          ? <EmptyState
            className="gr-empty"
            testId="games-empty-importing"
            loading
            title={isFullAccountImport ? 'Importing your full account history' : 'Importing your recent games'}
            description={isFullAccountImport ? 'Walking your full archive can take a few minutes. Newest games appear first.' : 'New games appear newest first as each account finishes.'}
          />
          : noMatches
            ? <EmptyState
              className="gr-empty"
              testId="games-empty-filtered"
              icon={Search}
              title="No games match"
              description="Try another opponent or opening, or clear the filters."
              actions={
                <button className="gr-secondary" type="button" onClick={() => { setQuery(''); setFilter('all'); setAccountFilter('all'); }}>Clear filters</button>
              }
            />
            : games.length
              ? <GameList
                games={filteredGames}
                selectedKey={selectedGame?.key || ''}
                reviewFor={reviewFor}
                accounts={accounts}
                onSelect={(game) => setSelectedKey(game.key)}
                onActivate={(game) => activate(game)}
                activateOnClick={isPhone}
                documentScroll={isPhone}
                onRemoveGame={requestRemoveGame}
              />
              : <EmptyState
                className="gr-empty"
                testId="games-empty"
                icon={UploadIcon}
                title="No games here yet"
                description="Drop a PGN, paste one with Ctrl V, or add games below."
              />}
    </div>

    <button className="gr-dropbar" type="button" onClick={(event) => openAddGames('', event.currentTarget)}>
      <UploadIcon size={18} aria-hidden="true" />
      <span>Drop a PGN anywhere, or paste with Ctrl V</span>
      <strong>Add games</strong>
    </button>
  </div>;

  return <div ref={homeRootRef} className={`gr-home${isEmptyHome ? ' is-empty-home' : ''}${isPhone ? ` is-phone-view-${activePhoneView}` : ''}`} data-testid="game-review-home">
    {notice && <div className="gr-home-notice" role="alert"><AlertCircle size={16} aria-hidden="true" />{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss notice"><XIcon size={14} aria-hidden="true" /></button></div>}
    {pendingRemoveGame && (
      <div className="gr-home-notice gr-remove-confirm" role="alertdialog" aria-label="Confirm removing game" data-testid="gr-remove-confirm">
        <AlertTriangle size={16} aria-hidden="true" />
        <span>Remove {pendingRemoveGame.white || 'White'} vs {pendingRemoveGame.black || 'Black'}? This deletes the game and its saved review.</span>
        <button type="button" className="primary compact" data-testid="gr-confirm-remove" onClick={confirmRemoveGame}>Yes, remove</button>
        <button type="button" className="ghost compact" data-testid="gr-cancel-remove" onClick={() => setPendingRemoveGame(null)}>Cancel</button>
      </div>
    )}
    {!isPhone && compact && <div className="gr-compact-head">
      <button ref={gamesButtonRef} type="button" className="gr-games-toggle" onClick={() => setMobileGamesOpen(true)}>
        <span>Your games</span>
        <small aria-hidden="true">{games.length}</small>
      </button>
    </div>}
    {compact && !isPhone && mobileGamesOpen && <button type="button" className="gr-slide-backdrop" aria-label="Close Your games" onClick={closeMobileGames} />}
    {gamesPanel}

    {!isPhone && <section className="gr-board-column" aria-label="Selected game board">
      <div
        ref={boardStackRef}
        className="gr-board-stack"
        data-testid="home-board-focus"
        tabIndex={0}
        role="group"
        aria-label="Selected game board. Use Left and Right arrow keys to step through moves, or Up and Down to jump to the start or end."
        onClick={(event) => event.currentTarget.focus()}
      >
        <div className={`gr-player-strip ${orientation === 'w' ? 'opponent black' : 'opponent white'}`}>
          <span className="gr-color-square" aria-hidden="true" />
          <strong>{selectedGame ? selectedGame.opponent : 'Opponent'}</strong>
          <span className="gr-player-rating">{selectedGame?.opponentRating || 'Unrated'}</span>
        </div>
        <BoardFrame className="gr-board-frame">
          <Board
            fen={boardFen}
            timelineMove={timelineMove}
            orientation={orientation}
            resetKey={selectedGame?.key || 'empty-board'}
            showAppearance={false}
            arrowNavigation
            keyboardTabIndex={-1}
          />
        </BoardFrame>
        <div className={`gr-player-strip ${orientation === 'w' ? 'you white' : 'you black'}`}>
          <span className="gr-color-square" aria-hidden="true" />
          <strong>You</strong>
          <span className="gr-player-rating">{selectedGame?.youRating || 'Unrated'}</span>
        </div>
      </div>
      <div className="gr-board-toolbar" ref={boardToolbarRef} role="group" aria-label="Board controls">
        <button type="button" className="gr-icon-button" aria-label="Go to the starting position" title="First move" disabled={!records.length || safeIndex <= -1} onClick={() => stepToPosition(-1)}><SkipBack size={17} aria-hidden="true" /></button>
        <button type="button" className="gr-icon-button" aria-label="Previous move" title="Previous move" disabled={!records.length || safeIndex <= -1} onClick={() => stepToPosition(safeIndex - 1)}><ChevronLeftIcon size={18} aria-hidden="true" /></button>
        <button type="button" className="gr-icon-button" aria-label="Next move" title="Next move" disabled={!records.length || safeIndex >= finalIndex} onClick={() => stepToPosition(safeIndex + 1)}><ChevronRightIcon size={18} aria-hidden="true" /></button>
        <button type="button" className="gr-icon-button" aria-label="Go to the final position" title="Last move" disabled={!records.length || safeIndex >= finalIndex} onClick={() => stepToPosition(finalIndex)}><SkipForward size={17} aria-hidden="true" /></button>
        <span className="gr-toolbar-divider" aria-hidden="true" />
        <button type="button" className="gr-icon-button" data-testid="home-flip" aria-label="Flip board" aria-pressed={orientation === 'b'} title="Flip & save board side (F)" onClick={flipBoard}><ArrowUpDown size={17} aria-hidden="true" /></button>
        <BoardSoundControl className="gr-icon-button" />
        <div className="gr-board-settings"><BoardAppearanceControl /></div>
      </div>
    </section>}

    {!isPhone && !isEmptyHome && <aside className="gr-summary-column" aria-label="Selected game summary">
      {selectedGame
        ? <SummaryCard
          game={selectedGame}
          reviewItem={selectedReview}
          userAccuracy={userAccuracy}
          opponentAccuracy={opponentAccuracy}
          engine={engine}
          busy={busy || submitting}
          error={reviewError || (message ? friendlyErrorMessage(message, '') : '')}
          onReview={() => activate(selectedGame)}
          onOpenReview={() => selectedReview && onOpenReview?.(selectedReview)}
          onRemove={onRemoveGame ? () => requestRemoveGame(selectedGame) : null}
          onOpenAccountSettings={onOpenAccountSettings}
        />
        : <EmptyState
          className="gr-summary-card gr-summary-empty"
          icon={SparklesIcon}
          title="Select a game to review"
          description="Pick any game from Your games to preview its final position and run Stockfish analysis."
        />}
    </aside>}

    {dialog && <AddGamesDialog
      key={dialog.key}
      initialText={dialog.text ?? pgn}
      origin={dialog.origin}
      games={games}
      accounts={accounts}
      statuses={gameImport.statuses}
      syncing={gameImport.syncing}
      online={gameImport.online}
      lastSyncAt={gameImport.lastSyncAt}
      syncAll={syncGames}
      cancel={gameImport.cancel}
      retry={gameImport.retry}
      onAddGames={onAddGames}
      onReviewGame={(game) => startReview(game)}
      onTryDemoGame={handleTryDemoGame}
      onOpenAccountSettings={onOpenAccountSettings}
      onClose={closeAddGames}
    />}

    {dropOverlay && <div className="gr-drop-overlay" role="status" aria-live="polite">
      <ArrowDownToLine size={34} aria-hidden="true" />
      <strong>Drop PGN files to add games</strong>
      <span>Multi-game files are fine. Nothing is uploaded.</span>
    </div>}
  </div>;
}

function GameList({ games, selectedKey, reviewFor, accounts, onSelect, onActivate, activateOnClick = false, documentScroll = false, onRemoveGame }) {
  const scrollerRef = useRef(null);
  const spacerRef = useRef(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(420);
  const [docRange, setDocRange] = useState({ start: 0, end: 0 });
  const selectedIndex = Math.max(0, games.findIndex((game) => game.key === selectedKey));
  const selectedGame = games[selectedIndex] || null;

  useEffect(() => {
    if (documentScroll) return undefined;
    const node = scrollerRef.current;
    if (!node) return undefined;
    const sync = () => setViewportHeight(node.clientHeight || 420);
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(node);
    return () => observer.disconnect();
  }, [documentScroll]);

  useEffect(() => {
    if (documentScroll) return;
    const node = scrollerRef.current;
    if (!node || !games.length) return;
    const top = selectedIndex * ROW_HEIGHT;
    if (top < node.scrollTop) node.scrollTop = top;
    else if (top + ROW_HEIGHT > node.scrollTop + node.clientHeight) node.scrollTop = top + ROW_HEIGHT - node.clientHeight;
    setScrollTop(node.scrollTop);
  }, [documentScroll, games.length, selectedIndex]);

  /* Mobile: the page (document) is the only scroller, so window the rows
     against the viewport instead of an inner overflow container. */
  useEffect(() => {
    if (!documentScroll || !games.length) return undefined;
    const update = () => {
      const spacer = spacerRef.current;
      if (!spacer) return;
      const rect = spacer.getBoundingClientRect();
      if (!rect.height) return;
      const visibleTop = Math.max(0, -rect.top);
      const visibleBottom = Math.min(rect.height, window.innerHeight - rect.top);
      const start = Math.max(0, Math.floor(visibleTop / ROW_HEIGHT) - OVERSCAN);
      const end = Math.min(games.length, Math.ceil(Math.max(0, visibleBottom) / ROW_HEIGHT) + OVERSCAN);
      setDocRange((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    const resizeObserver = typeof ResizeObserver !== 'undefined' && spacerRef.current ? new ResizeObserver(update) : null;
    resizeObserver?.observe(spacerRef.current);
    const intersectionObserver = typeof IntersectionObserver !== 'undefined' && spacerRef.current
      ? new IntersectionObserver(update, { rootMargin: '200px 0px' })
      : null;
    intersectionObserver?.observe(spacerRef.current);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
    };
  }, [documentScroll, games.length]);

  useEffect(() => {
    if (!documentScroll || !games.length) return;
    const spacer = spacerRef.current;
    if (!spacer || !spacer.getBoundingClientRect().height) return;
    const rowTop = spacer.getBoundingClientRect().top + window.scrollY + selectedIndex * ROW_HEIGHT;
    const rowBottom = rowTop + ROW_HEIGHT;
    const viewTop = window.scrollY;
    const viewBottom = viewTop + window.innerHeight;
    if (rowTop < viewTop) window.scrollTo({ top: Math.max(0, rowTop - 16) });
    else if (rowBottom > viewBottom) window.scrollTo({ top: rowBottom - window.innerHeight + 16 });
  }, [documentScroll, games.length, selectedIndex]);

  if (!games.length) return null;
  const start = documentScroll ? docRange.start : Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const fallbackEnd = Math.ceil((typeof window !== 'undefined' ? window.innerHeight : 844) / ROW_HEIGHT) + OVERSCAN * 2;
  const end = documentScroll
    ? Math.min(games.length, docRange.end || Math.max(start + fallbackEnd, 1))
    : Math.min(games.length, Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT) + OVERSCAN);
  const visible = games.slice(start, end);

  const onKeyDown = (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    let next = null;
    if (event.key === 'ArrowDown') next = Math.min(games.length - 1, selectedIndex + 1);
    else if (event.key === 'ArrowUp') next = Math.max(0, selectedIndex - 1);
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = games.length - 1;
    else if (event.key === 'PageDown') next = Math.min(games.length - 1, selectedIndex + 8);
    else if (event.key === 'PageUp') next = Math.max(0, selectedIndex - 8);
    else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onActivate(selectedGame);
      return;
    } else return;
    event.preventDefault();
    onSelect(games[next]);
  };

  return <div
    className="gr-game-list"
    ref={scrollerRef}
    role="grid"
    tabIndex={0}
    aria-label={VIRTUAL_LIST_LABEL}
    aria-rowcount={games.length}
    aria-activedescendant={selectedGame ? `game-row-${selectedGame.key}` : undefined}
    onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
    onKeyDown={onKeyDown}
    onFocus={() => { if (selectedGame) onSelect(selectedGame); }}
  >
    <div className="gr-game-list-spacer" ref={spacerRef} style={{ height: games.length * ROW_HEIGHT }}>
      {visible.map((game, offset) => {
        const index = start + offset;
        const saved = reviewFor(game);
        const accuracy = saved ? reviewAccuracy(saved.review, game.userColor) : null;
        const overallGrade = saved ? gradeOverallGameForSide(saved.review, saved.review?.records, game.userColor) : null;
        const outcome = outcomePresentation(game.outcome);
        const account = accountNameForGame(game, accounts);
        return <div
          id={`game-row-${game.key}`}
          key={game.key}
          className={`gr-game-row ${game.key === selectedKey ? 'is-selected' : ''}`}
          role="row"
          aria-selected={game.key === selectedKey}
          aria-rowindex={index + 1}
          aria-label={`${outcome.label} against ${game.opponent}, ${game.timeControlLabel}, ${game.dateLabel}, ${game.opening}. ${saved ? `Reviewed, ${accuracyText(accuracy)} accuracy${overallGrade ? `, ${overallGrade.label}` : ''}.` : 'Not reviewed.'}`}
          style={{ top: index * ROW_HEIGHT }}
          onClick={() => {
            onSelect(game);
            if (activateOnClick) onActivate(game);
          }}
        >
          <span className={`gr-result-result ${outcome.className}`} role="gridcell" aria-label={outcome.label}>
            <b aria-hidden="true">{outcome.symbol}</b>
            <span>{outcome.label}</span>
          </span>
          <span className="gr-game-main" role="gridcell">
            <strong title={`vs ${game.opponent} · ${game.opponentRating || 'Unrated'}`}>vs {game.opponent}</strong>
            <small>
              <span className="gr-game-opening" title={game.opening}>{game.opening}</span>
              <span className="gr-game-meta" title={`${game.timeControlLabel} · ${game.dateLabel} · ${account}`}>
                {game.opponentRating || 'Unrated'} · {game.dateLabel}{saved ? '' : ' · Unreviewed'}
              </span>
            </small>
          </span>
          <span className="gr-game-action" role="gridcell">
            {saved
              ? <span className="gr-game-score-wrap">
                {overallGrade && (
                  <span
                    className={`quality-notation ${overallGrade.type}`}
                    data-testid="gr-game-grade-icon"
                    title={`Overall game score: ${overallGrade.label}`}
                    aria-hidden="true"
                  >
                    <MoveQualityIcon type={overallGrade.type} size={11} strokeWidth={2.9} />
                  </span>
                )}
                <span className="gr-game-score-text"><strong>{accuracyText(accuracy)}</strong><small>accuracy</small></span>
              </span>
              : <button type="button" tabIndex={-1} className="gr-review-button" aria-label={`Review game against ${game.opponent}`} onClick={(event) => { event.stopPropagation(); onActivate(game); }}>Review</button>}
          </span>
          {onRemoveGame && (
            <button
              type="button"
              tabIndex={-1}
              className="gr-game-remove"
              data-testid="gr-remove-game"
              aria-label={`Remove game against ${game.opponent}`}
              title="Remove game and its review"
              onClick={(event) => { event.stopPropagation(); onRemoveGame(game); }}
            >
              <DeleteIcon size={14} aria-hidden="true" />
            </button>
          )}
        </div>;
      })}
    </div>
  </div>;
}

export function ratingTooltipText(summary) {
  const method = summary.knownRating !== null
    ? `Estimated performance Elo for this game: the calibrated benchmark curve (accuracy, ACPL, blunders, mistakes) blended with the PGN rating (${summary.knownRating}) as an anchor, which carries more weight in short games.`
    : 'Estimated performance Elo for this game: inverted from the calibrated benchmark curve (accuracy, ACPL, blunders, mistakes). No PGN rating was available, so this is pure move performance.';
  return `${method} Single-game variance is wide, so treat it as a snapshot of this game, not a rating change.`;
}

export function qualityTooltipText(summary) {
  const quality = summary.quality;
  if (!quality) return '';
  return `Game Quality: ${quality.label} — ${quality.reason}. Graded from non-book move classifications across ${summary.nonBookMoves} rated move${summary.nonBookMoves === 1 ? '' : 's'}.`;
}

function SideGameMetrics({ summary, side }) {
  const ratingTipId = useId();
  const qualityTipId = useId();
  const ratingTip = ratingTooltipText(summary);
  const qualityTip = qualityTooltipText(summary);
  const hasAnchor = summary.knownRating !== null;
  return <div className="gr-summary-rating">
    <span className="gr-summary-rating-key">Game Rating</span>
    {summary.rating !== null
      ? <span
        className="gr-rating-tip-trigger gr-rating-value"
        tabIndex={0}
        role="note"
        aria-label={`Game Rating ${summary.rating}${hasAnchor ? `, versus PGN rating ${summary.knownRating}` : ''}`}
        aria-describedby={ratingTipId}
        data-testid={`gr-game-rating-${side}`}
      >
        {summary.rating}
        <span className="gr-rating-tooltip" role="tooltip" id={ratingTipId}>{ratingTip}</span>
      </span>
      : <span className="gr-rating-value is-empty" data-testid={`gr-game-rating-${side}`}>—</span>}
    {summary.quality && <span
      className="gr-rating-tip-trigger gr-quality-pill"
      tabIndex={0}
      role="note"
      aria-label={`Game Quality ${summary.quality.label}: ${summary.quality.reason}`}
      aria-describedby={qualityTipId}
      data-tone={summary.quality.tone}
      data-testid={`gr-game-quality-${side}`}
    >
      {summary.quality.label}
      <span className="gr-rating-tooltip" role="tooltip" id={qualityTipId}>{qualityTip}</span>
    </span>}
  </div>;
}

function SummaryCard({ game, reviewItem, userAccuracy, opponentAccuracy, engine, busy, error, onReview, onOpenReview, onRemove, onOpenAccountSettings }) {
  const [perfMode, setPerfMode] = useState(() => readEnginePerfMode());
  useEffect(() => {
    const sync = () => setPerfMode(readEnginePerfMode());
    window.addEventListener(ENGINE_PERF_MODE_EVENT, sync);
    return () => window.removeEventListener(ENGINE_PERF_MODE_EVENT, sync);
  }, []);
  const activeWorkers = useMemo(() => clientEnginePool.reviewConcurrency(), [perfMode]);
  const outcome = outcomePresentation(game.outcome);
  const title = game.outcome === 'loss'
    ? `Lost to ${game.opponent}`
    : game.outcome === 'win' ? `Won against ${game.opponent}`
      : game.outcome === 'draw' ? `Drew with ${game.opponent}` : `Playing ${game.opponent}`;
  const engineReady = engine.available === true;
  const hostLocked = Boolean(engine.hostLocked || engine.requiresPin || engine.adminLocked);
  const actionLabel = reviewItem ? 'Open review' : hostLocked ? 'Unlock host features' : engine.available === null ? 'Checking engine…' : engine.warmingUp ? 'Engine is warming up' : engineReady ? 'Review game' : 'Engine unavailable';
  const disabled = !reviewItem && (busy || !engineReady || hostLocked);
  const engineReason = engine.error || (engine.warmingUp ? 'Stockfish is starting.' : 'No ready Stockfish worker was found.');
  const engineFix = engine.hint || 'Start the local API and Stockfish, then reload this page.';
  const isTurbo = perfMode === 'turbo';
  const estSeconds = estimateReviewDurationSeconds({
    plies: Number(game?.plies || 64),
    concurrency: activeWorkers,
    fastMode: false
  });
  const note = reviewItem
    ? 'Saved on this device — opens immediately.'
    : engineReady
      ? `Standard MultiPV=3 (~${estSeconds}s · ${activeWorkers} worker${activeWorkers === 1 ? '' : 's'}).${engine.busyWorkers > 0 || engine.queueLength > 0 ? ' The engine is busy; this review will wait its turn.' : ''} Saved locally.`
      : `${engineReason} ${engineFix}`;
  const handleTogglePerfMode = (nextMode) => {
    setPerfMode(saveEnginePerfMode(nextMode));
  };
  return <div className="gr-summary-card" data-guide-target="review-picker-card">
    <span className="gr-eyebrow">Selected game</span>
    <h2>{title}</h2>
    <p className="gr-summary-ending">{endingText(game)} · {game.userColor === 'w' ? 'White' : 'Black'}</p>
    <div className="gr-summary-facts">
      <div><span>Time control</span><strong>{game.timeControlLabel || formatTimeControl(game.timeControl)}</strong></div>
      <div><span>Played</span><strong>{game.dateLabel}</strong></div>
      <div><span>Opening</span><strong>{game.opening}</strong></div>
      <div><span>Account</span><strong>{game.accountLabel || game.providerName}{game.providerName && game.accountLabel && game.accountLabel.toLowerCase() !== game.providerName.toLowerCase() ? <small>{game.providerName}</small> : null}</strong></div>
    </div>
    <div className="gr-summary-rule" />
    {reviewItem && (() => {
      const review = reviewItem.review;
      const userColor = game.userColor === 'w' ? 'w' : 'b';
      const oppColor = userColor === 'w' ? 'b' : 'w';
      const result = review?.headers?.Result || game.result || '';
      const userGrade = gradeOverallGameForSide(review, review?.records, userColor);
      const oppGrade = gradeOverallGameForSide(review, review?.records, oppColor);
      const userSummary = buildSideGameSummary(review, userColor, {
        knownRating: userColor === 'w' ? game.whiteRating : game.blackRating,
        result
      });
      const oppSummary = buildSideGameSummary(review, oppColor, {
        knownRating: oppColor === 'w' ? game.whiteRating : game.blackRating,
        result
      });
      return <div className="gr-summary-accuracy" aria-label="Accuracy, Game Rating and Game Quality">
        <div className="gr-summary-acc-cell">
          <strong className="gr-summary-acc-val">
            {userGrade && (
              <span className={`quality-notation ${userGrade.type}`} data-testid="gr-summary-grade-you" title={`Overall score: ${userGrade.label}`}>
                <MoveQualityIcon type={userGrade.type} size={11} strokeWidth={2.9} />
              </span>
            )}
            {accuracyText(userAccuracy)}
          </strong>
          <span className="gr-summary-acc-label">Your accuracy</span>
          {userSummary && <SideGameMetrics summary={userSummary} side="you" />}
        </div>
        <div className="gr-summary-acc-cell">
          <strong className="gr-summary-acc-val">
            {oppGrade && (
              <span className={`quality-notation ${oppGrade.type}`} data-testid="gr-summary-grade-opp" title={`Opponent overall score: ${oppGrade.label}`}>
                <MoveQualityIcon type={oppGrade.type} size={11} strokeWidth={2.9} />
              </span>
            )}
            {accuracyText(opponentAccuracy)}
          </strong>
          <span className="gr-summary-acc-label">Opponent</span>
          {oppSummary && <SideGameMetrics summary={oppSummary} side="opp" />}
        </div>
      </div>;
    })()}
    {!reviewItem && canUseClientWorkerEngine() && <div className="gr-speed-row">
      <span className="gr-speed-label">CPU power</span>
      <div className="gr-speed-toggle" role="group" aria-label="CPU performance mode" data-testid="review-cpu-boost-toggle">
        <button
          type="button"
          className={!isTurbo ? 'is-active' : ''}
          aria-pressed={!isTurbo}
          data-testid="review-cpu-balanced"
          title="Balanced multi-worker Stockfish"
          onClick={() => handleTogglePerfMode('balanced')}
        >Balanced</button>
        <button
          type="button"
          className={isTurbo ? 'is-active' : ''}
          aria-pressed={isTurbo}
          data-testid="review-cpu-turbo"
          title="Use all available CPU threads with browser Wake Lock boost"
          onClick={() => handleTogglePerfMode('turbo')}
        >Turbo</button>
      </div>
    </div>}
    <button
      type="button"
      className="gr-primary gr-review-primary"
      disabled={disabled}
      onClick={reviewItem ? onOpenReview : onReview}
      title={disabled && !hostLocked ? `${engineReason} ${engineFix}` : undefined}
    >
      {busy && !reviewItem ? <Loader2 className="gr-spin" size={18} aria-hidden="true" /> : reviewItem ? <ChartColumnIncreasingIcon size={18} aria-hidden="true" /> : <ChartColumnIncreasingIcon size={18} aria-hidden="true" />}
      {busy && !reviewItem ? 'Starting review…' : actionLabel}
    </button>
    {onRemove && (
      <button
        type="button"
        className="gr-remove-game"
        data-testid="gr-summary-remove"
        disabled={busy}
        onClick={onRemove}
        title="Delete this game, its saved review, and its blunder drills from this device"
      >
        <DeleteIcon size={14} aria-hidden="true" /> Remove game
      </button>
    )}
    {hostLocked && <button type="button" className="gr-unlock-link" onClick={onOpenAccountSettings}>Open host settings</button>}
    <p className={`gr-engine-note ${!engineReady && !reviewItem ? 'is-warning' : ''}`}>{note}</p>
    {error && <p className="gr-summary-error" role="alert">{error}</p>}
    {game.url
      ? <a className="gr-provider-link" href={game.url} target="_blank" rel="noopener noreferrer">
        <PlatformIcon platform={game.provider} size={15} decorative />
        Open on {game.providerName}<ExternalLinkIcon size={14} aria-hidden="true" />
      </a>
      : <div className="gr-provider-link is-static">{game.provider === 'analysis' ? 'From Analysis board · stored on this device' : game.provider === 'demo' ? 'Demo game · stored on this device' : 'Local PGN · stored on this device'}</div>}
  </div>;
}

function AddGamesDialog({
  initialText = '', origin, games, accounts, statuses, syncing, online, lastSyncAt,
  syncAll, cancel, retry, onAddGames, onReviewGame, onTryDemoGame, onOpenAccountSettings, onClose
}) {
  const [text, setText] = useState(initialText || '');
  const [fileErrors, setFileErrors] = useState([]);
  const [dropActive, setDropActive] = useState(false);
  const [adding, setAdding] = useState(false);
  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const startedRef = useRef(false);
  useFocusTrap(dialogRef, true, onClose);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    if (accounts.length) syncAll?.({ force: false });
  }, [accounts.length, syncAll]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  const parsed = useMemo(() => (text.trim() ? parsePgnText(text) : { games: [], errors: [] }), [text]);
  const { newGames, duplicates } = useMemo(() => {
    const known = new Set();
    for (const game of games) {
      for (const key of gameIdentityKeys(game)) known.add(key);
    }
    const unique = [];
    let duplicateCount = 0;
    for (const game of parsed.games) {
      const identities = [...gameIdentityKeys(game)];
      if (identities.some((key) => known.has(key))) duplicateCount += 1;
      else {
        unique.push(game);
        for (const key of identities) known.add(key);
      }
    }
    return { newGames: unique, duplicates: duplicateCount };
  }, [games, parsed.games]);

  const errors = [...fileErrors, ...parsed.errors];
  const foundLabel = parsed.games.length
    ? `${parsed.games.length} game${parsed.games.length === 1 ? '' : 's'} found · ${duplicates ? `${duplicates} already in your library` : 'none already in your library'}`
    : text.trim() ? 'No readable games yet' : 'Add a PGN to see games here';

  const readFiles = async (files) => {
    setFileErrors([]);
    const { text: next, errors: readErrors } = await readPgnFiles(files || []);
    setFileErrors(readErrors);
    if (next) setText((current) => current.trim() ? `${current.trim()}\n\n${next}` : next);
  };

  const add = async (reviewFirst) => {
    if (!newGames.length) return;
    setAdding(true);
    const first = newGames[0];
    onAddGames(newGames);
    onClose();
    if (reviewFirst && first) await onReviewGame(first);
  };

  const progressAccounts = accounts.map((account) => {
    const status = statuses?.[account.id] || {};
    const state = status.state || (lastSyncAt ? 'connected' : 'idle');
    return { account, status, state };
  });

  return <div
    className="gr-dialog-backdrop"
    onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
  >
    <section
      className="gr-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gr-add-games-title"
      ref={dialogRef}
      style={origin ? { transformOrigin: origin } : undefined}
    >
      <header className="gr-dialog-head">
        <h2 id="gr-add-games-title">Add games</h2>
        <button type="button" className="gr-dialog-close" onClick={onClose} aria-label="Close Add games" data-autofocus>
          <XIcon size={20} aria-hidden="true" />
        </button>
      </header>
      <div className="gr-dialog-scroll">
        <div
          className={`gr-dropzone ${dropActive ? 'is-active' : ''}`}
          onDragOver={(event) => { event.preventDefault(); setDropActive(true); }}
          onDragLeave={() => setDropActive(false)}
          onDrop={(event) => { event.preventDefault(); event.stopPropagation(); setDropActive(false); void readFiles(event.dataTransfer.files); }}
        >
          <UploadIcon size={24} aria-hidden="true" />
          <strong>Drop PGN files here</strong>
          <div className="gr-dropzone-hint">
            <button type="button" className="gr-dropzone-choose" onClick={() => inputRef.current?.click()}>or choose files</button>
            <span>· multi-game PGNs are fine</span>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept=".pgn,application/x-chess-pgn,text/plain"
            multiple
            hidden
            onChange={(event) => { void readFiles(event.target.files); event.target.value = ''; }}
          />
        </div>

        <label className="gr-paste">
          <span className="sr-only">Or paste a PGN here</span>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={'Or paste a PGN here…\n1. e4 c5 2. Nf3 d6 3. d4 cxd4 …'}
            spellCheck="false"
          />
        </label>

        <div className="gr-dialog-detected">
          <p aria-live="polite" data-testid="detected-games">{foundLabel}</p>
          {newGames.length > 0 && <div className="gr-dialog-add-actions">
            <button type="button" className="gr-primary" onClick={() => { void add(true); }} disabled={adding}>
              {adding ? <Loader2 className="gr-spin" size={16} aria-hidden="true" /> : null}
              Add {newGames.length} and review the first
            </button>
            <button type="button" className="gr-dialog-link" onClick={() => { void add(false); }} disabled={adding}>Add {newGames.length} only</button>
          </div>}
        </div>

        {errors.length > 0 && <div className="gr-parse-errors" role="alert">
          <div><AlertCircle size={16} aria-hidden="true" /><strong>{errors.length} game{errors.length === 1 ? '' : 's'} could not be read</strong></div>
          <ul>{errors.map((error, index) => <li key={`${error.label}-${index}`}><span>{error.label}</span>{error.message}</li>)}</ul>
        </div>}

        <section className="gr-auto-import" aria-label="Auto-import from accounts">
          <div className="gr-auto-import-title"><span>Auto-import from accounts</span>{!online && <small><WifiOff size={13} aria-hidden="true" /> offline</small>}</div>
          {accounts.length === 0
            ? <div className="gr-auto-empty">
              <p>No accounts connected. Add one in Settings → Accounts and recent games import automatically.</p>
            </div>
            : <div className="gr-account-import-list">
              {progressAccounts.map(({ account, status, state }) => {
                const importing = state === 'importing';
                const total = Math.max(1, Number(status.total) || 0);
                const done = Math.min(total, Number(status.done) || 0);
                const percent = importing ? Math.round((done / total) * 100) : 100;
                const isError = ['partial', 'offline', 'rate-limited', 'error', 'cancelled'].includes(state);
                const text = importing
                  ? `importing… ${done} of ${total}`
                  : state === 'partial' ? `partial${status.imported ? ` · ${status.imported} new` : ''}`
                    : state === 'offline' ? 'offline'
                      : state === 'rate-limited' ? 'rate-limited'
                        : state === 'cancelled' ? 'cancelled'
                          : state === 'error' ? 'needs attention'
                            : state === 'connected' && status.lastResult ? status.lastResult
                              : state === 'idle' ? 'waiting to sync'
                                : 'up to date';
                return <div className={`gr-account-import-row ${importing ? 'is-importing' : ''} ${isError ? 'is-error' : ''}`} key={account.id} data-testid={`account-import-${account.id}`}>
                  <div className="gr-account-import-head">
                    <strong>
                      <PlatformIcon platform={account.provider} size={14} decorative />
                      {accountDisplayName(account)} <small>· {account.provider === 'chesscom' ? 'Chess.com' : 'Lichess'}</small>
                    </strong>
                    <span>{text}</span>
                  </div>
                  {importing && <div className="gr-import-progress" role="progressbar" aria-label={`Importing ${accountDisplayName(account)}`} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}><span style={{ width: `${percent}%` }} /></div>}
                  {isError && <div className="gr-account-import-error">
                    <span>{status.error || (state === 'rate-limited' ? 'Wait a minute before retrying.' : 'Check the provider and retry.')}</span>
                    <button type="button" onClick={() => retry?.(account)} disabled={syncing}>Retry</button>
                  </div>}
                </div>;
              })}
            </div>}
          <div className="gr-auto-import-actions">
            {syncing
              ? <button type="button" className="gr-secondary" onClick={cancel}>Cancel import</button>
              : <>
                <button type="button" className="gr-secondary" onClick={() => syncAll?.({ force: true })} disabled={!accounts.length || !online}>Sync accounts</button>
                <button type="button" className="gr-secondary" data-testid="dialog-full-resync" onClick={() => syncAll?.({ force: true, full: true })} disabled={!accounts.length || !online}>Full resync</button>
              </>}
            <button type="button" className="gr-secondary" onClick={() => { onClose(); onOpenAccountSettings?.(); }}>Manage accounts</button>
            {onTryDemoGame && (
              <button type="button" className="gr-secondary" data-testid="dialog-try-demo-game" onClick={() => onTryDemoGame()}>
                <SparklesIcon size={14} aria-hidden="true" /> Try a Demo Game
              </button>
            )}
          </div>
        </section>
      </div>
    </section>
  </div>;
}
