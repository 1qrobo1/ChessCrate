import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { ChevronLeft, Search, X } from 'lucide-react';
import { fetchEngineHealth, requestReview } from './api/client.js';
import { useEdgeSwipeBack, useHorizontalSwipe, usePullDownAction, useScrollRubberBand } from './utils/apple-gestures.js';
import { useSheetSwipeDismiss } from './utils/sheet-gesture.js';
import { hasBlockingDialogOpen } from './utils/board-shortcuts.js';
import { canUseClientWorkerEngine, clientEnginePool } from './engine/stockfish-worker-pool.js';
import {
  START_FEN, findSavedReview, matchesReviewGameParam, mergeReviewLibraries, nextReviewId, normalizeLibraryLimit, persistLibrary, pgnKey, readAISettings,
  readLibraryLimit, readReviewDatabase, readStoredLibrary, readTrainingProgress, saveAISettings,
  saveLibraryLimit, saveTrainingProgress, shortGameIdFor
} from './state/library.js';
import { useAccountSync } from './state/account-sync.js';
import { useGameImport } from './state/game-import.js';
import { gameFromPgn, gameFromReview, gameRecordKeys, mergeGames, migrateGames, persistGames, readStoredGames, removeGameRecords } from './state/game-library.js';
import { trainingLibraryFor } from './state/training-accounts.js';
import { ReviewPage } from './components/review.jsx';
import { AnalysisWorkspace } from './components/analysis.jsx';
import { AppShellNav } from './components/AppShellNav.jsx';
import { PageSkeleton } from './components/ui/PageSkeleton.jsx';
import { MorePage } from './pages/more.jsx';
import {
  LazyAnalysisBoardPage, LazyAuditPage, LazyCoachPage, LazyDnaPage, LazyEndgameHubPage,
  LazyEvalDrillPage, LazyLibraryPage, LazyManeuversPage,
  LazyOpeningsPage, LazyPacingPage,
  LazyProphylaxisPage, LazyPuzzleTrainingPage, LazySettingsPage, LazySparringPage,
  LazyTelemetryPage, LazyVisualizationPage
} from './routes/lazy-pages.js';
import { CodebaseExportToast } from './components/CodebaseExportToast.jsx';
import { CommandPalette } from './components/command-menu.jsx';
import { PWAInstallTip } from './components/PWAInstallTip.jsx';
import { AccountOnboarding } from './components/AccountOnboarding.jsx';
import { InteractiveGuide, markInteractiveGuideSeen } from './components/InteractiveGuide.jsx';
import { BackgroundReviewPill } from './components/BackgroundReviewPill.jsx';
import { BetaBanner } from './components/BetaBanner.jsx';
import { FeedbackModal } from './components/FeedbackModal.jsx';
import { PageErrorBoundary } from './components/PageErrorBoundary.jsx';
import { DEMO_PROFILE_USERNAME, createOnboardingDemoGames } from './data/demo-game.js';
import {
  USER_PROFILE_EVENT,
  readAccountOnboarding,
  readUserProfileFromDb,
  resolveConnectedProfile,
  saveAccountOnboarding,
  shouldLaunchFirstRunOnboarding
} from './state/account-onboarding.js';
import {
  BG_REVIEW_COMPLETE_EVENT,
  DEFAULT_ACCOUNT_FETCH_LIMIT,
  DEFAULT_AUTO_REVIEW_LIMIT,
  backgroundReviewQueue,
  fetchRecentProviderGames
} from './state/background-review-queue.js';
import { registerSW } from 'virtual:pwa-register';
import { pathToSection, routeMetadataForSection, sectionToPath, settingsTabForSection } from './routes/flat-routes.js';
import {
  IMMERSIVE_REVIEW_PATH,
  LANDSCAPE_DESKTOP_EVENT,
  LANDSCAPE_DESKTOP_KEY,
  MOBILE_IMMERSIVE_QUERY,
  MOBILE_LANDSCAPE_QUERY,
  ORIENTATION_LANDSCAPE_QUERY,
  isImmersiveCoachActive,
  isImmersiveRoute,
  readCurrentViewportState,
  shouldMountGlobalNav,
  syncViewportModeDocumentAttributes
} from './state/immersive-layout.js';
import {
  NAV_PAGES, addFolder, defaultLayout, deleteFolder, matchesShortcut, moveItem, readNavLayoutResult,
  removeItem, renameFolder, resizeItem, restoreItem, saveNavLayout, setFolderPages, setGrid,
  setIconOnly, setShortcut, setSlashToggle, togglePin
} from './state/navigation.js';
import { itemLabel } from './components/bar-editor.jsx';
import { todayKey } from './utils/dates.js';
import { buildAnalysisPath } from './state/analysis-board.js';
import { toBoardColor } from './utils/featured-side.js';
import { yieldToEventLoop } from './utils/event-loop-yield.js';
import {
  LOCAL_BACKUP_RESTORED_EVENT,
  LOCAL_DATA_WIPED_EVENT
} from './state/local-backup.js';
import { addPuzzleReview, readPuzzleReviews, removePuzzleReview, writePuzzleReviews } from './state/puzzle-reviews.js';
import { DashboardPage } from './pages/dashboard.jsx';
import { migrateReportPracticeStorage } from './state/report-progress.js';
import { hydrateUiAppearance } from './state/ui-styles.js';
import './styles/tokens.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import './styles.css';
import './navigation.css';
import './navigation-pages.css';
import './account.css';
import './review.css';
import './game-review-home.css';
import './typography.css';
import './layout-fixes.css';
import './ui-styles.css';
import './mobile.css';
import './settings-unified.css';
import './workspace-consistency.css';
import './codebase-export-toast.css';
import './mobile-liquid-glass.css';
import './apple-redesign.css';
import './routes/route-split.css';
import './pages/hub-fixes.css';
import './desktop-utilization.css';
import './styles/adaptive-layout.css';

// Run before React reads training progress for the first time: older builds
// stored Report-card drills inside the puzzle-training store. The migration is
// idempotent and leaves a byte-identical training store when there is nothing
// to move.
migrateReportPracticeStorage();
hydrateUiAppearance();
syncViewportModeDocumentAttributes();
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let isEmbeddedPreview = false;
  try {
    isEmbeddedPreview = window.self !== window.top;
  } catch (_err) {
    isEmbeddedPreview = true;
  }
  const hostname = String(window.location?.hostname || '');
  const isPreviewHost = isEmbeddedPreview
    || /(^|\.)ais-(?:dev|pre)-.+\.run\.app$/i.test(hostname)
    || hostname === 'localhost'
    || hostname === '127.0.0.1';
  if (isPreviewHost) {
    navigator.serviceWorker.getRegistrations()
      .then((registrations) => Promise.all(registrations.map((reg) => reg.unregister())))
      .catch(() => {});
    if (typeof window.caches?.keys === 'function') {
      window.caches.keys()
        .then((keys) => Promise.all(keys.filter((key) => /workbox|precache|vite-pwa/i.test(key)).map((key) => window.caches.delete(key))))
        .catch(() => {});
    }
  } else {
    registerSW({ immediate: true });
  }
}

// A tab left open across a deploy can ask for a lazy chunk that no longer
// exists. Reload once so the tab picks up the new build. The timestamp guard
// stops a reload loop when the chunk is still missing after the reload.
if (typeof window !== 'undefined') {
  const PRELOAD_RELOAD_KEY = 'occ.preloadReloadAt';
  window.addEventListener('vite:preloadError', (event) => {
    let lastReload = 0;
    try {
      lastReload = Number(window.sessionStorage.getItem(PRELOAD_RELOAD_KEY) || 0);
      if (Date.now() - lastReload < 15000) return;
      window.sessionStorage.setItem(PRELOAD_RELOAD_KEY, String(Date.now()));
    } catch (_error) {
      return;
    }
    event.preventDefault?.();
    window.location.reload();
  });
}

class AppErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (this.state.error) {
      return <main className="main"><section className="page"><div className="error">Review failed to render: {this.state.error.message}</div></section></main>;
    }
    return this.props.children;
  }
}

// Only convert library items that are not already present in the game list.
// Saved reviews already carry their parsed records, so warm boots and cold
// restores never replay every PGN through chess.js. The work is chunked off
// the render path so the shell paints immediately even with hundreds of saved
// reviews; `signal.aborted` returns null so stale runs never touch state.
async function collectMissingLibraryGamesAsync(currentGames, library, { signal = null, chunkBudgetMs = 10 } = {}) {
  const current = Array.isArray(currentGames) ? currentGames : [];
  const existing = new Set();
  for (const game of current) {
    if (game?.sourceKey) existing.add(game.sourceKey);
    if (game?.key) existing.add(game.key);
  }
  const items = Array.isArray(library) ? library : [];
  const missing = [];
  let sliceStart = performance.now();
  for (let index = 0; index < items.length; index += 1) {
    if (signal?.aborted) return null;
    const item = items[index];
    if (item && !(item.sourceKey && existing.has(item.sourceKey))) {
      const converted = gameFromReview(item);
      if (converted && !existing.has(converted.key) && !(converted.sourceKey && existing.has(converted.sourceKey))) {
        missing.push(converted);
        if (converted.sourceKey) existing.add(converted.sourceKey);
        if (converted.key) existing.add(converted.key);
      }
    }
    if (index < items.length - 1 && performance.now() - sliceStart >= chunkBudgetMs) {
      await yieldToEventLoop();
      if (signal?.aborted) return null;
      sliceStart = performance.now();
    }
  }
  return missing;
}

function RedirectWithSearch({ to }) {
  const location = useLocation();
  return <Navigate to={`${to}${location.search || ''}${location.hash || ''}`} replace />;
}

function RedirectWithParams({ to, params = {} }) {
  const location = useLocation();
  const search = new URLSearchParams(location.search || '');
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const query = search.toString();
  return <Navigate to={`${to}${query ? `?${query}` : ''}${location.hash || ''}`} replace />;
}

function CatchAllRedirect() {
  const location = useLocation();
  // Old Grandmaster Games bookmark: keep the route table compact by aliasing
  // /telemetry to the finalized /gm-games destination here.
  if (location.pathname === '/telemetry') return <Navigate to="/gm-games" replace />;
  return <Navigate to="/dashboard" replace />;
}

function App() {
  const location = useLocation();
  const routerNavigate = useNavigate();
  const section = pathToSection(location.pathname);
  const routeParts = location.pathname.replace(/^\/+|\/+$/g, '').split('/');
  const [settingsSection, setSettingsSection] = useState(() => (routeParts[0] === 'settings' && routeParts[1] ? routeParts[1] : 'review'));
  const [reviewImmersive, setReviewImmersive] = useState(() => isImmersiveRoute(location.pathname));
  const [reviewImmersivePly, setReviewImmersivePly] = useState(-1);
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => syncViewportModeDocumentAttributes(readCurrentViewportState()).isMobileViewport
  );
  const [navLayout, setNavLayout] = useState(() => readNavLayoutResult().layout);
  const [searchOpen, setSearchOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideStep, setGuideStep] = useState(0);
  const [editingBar, setEditingBar] = useState(false);
  const [selectedBarKey, setSelectedBarKey] = useState(null);
  const [barAnnouncement, setBarAnnouncement] = useState('');
  const barLabel = (key) => itemLabel(navLayout, key);
  const [pgn, setPgn] = useState('');
  const [review, setReview] = useState(null);
  const [reviewingGame, setReviewingGame] = useState(null);
  const [reviewProgress, setReviewProgress] = useState(null);
  const [reviewFocusKey, setReviewFocusKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const initialDataRef = useRef(null);
  if (initialDataRef.current === null) {
    const storedLibrary = readStoredLibrary();
    initialDataRef.current = {
      library: storedLibrary,
      // Missing library→game rows are rebuilt asynchronously after first paint.
      games: readStoredGames()
    };
  }
  const [library, setLibrary] = useState(initialDataRef.current.library);
  const [games, setGames] = useState(initialDataRef.current.games);
  const [libraryLimit, setLibraryLimit] = useState(readLibraryLimit);
  const libraryRef = useRef(library);
  libraryRef.current = library;
  const gamesRef = useRef(games);
  gamesRef.current = games;

  // Resolve a saved review to a short, stable URL ID shared by /review and
  // /immersive-review deep links (never serialize the full PGN into the query).
  const reviewGameKeyFor = (targetReview = review, targetGame = reviewingGame) => {
    const targetPgn = targetReview?.pgn || '';
    if (targetPgn) {
      const libraryItem = libraryRef.current.find((item) => item?.review === targetReview || item?.review?.pgn === targetPgn);
      if (libraryItem) {
        const shortId = shortGameIdFor(libraryItem);
        if (shortId) return shortId;
      }
    }
    if (targetGame) {
      const shortId = shortGameIdFor(targetGame);
      if (shortId) return shortId;
    }
    if (targetPgn) {
      const gameItem = (Array.isArray(games) ? games : []).find((item) => item?.pgn === targetPgn);
      if (gameItem) {
        const shortId = shortGameIdFor(gameItem);
        if (shortId) return shortId;
      }
      try { return shortGameIdFor(pgnKey(targetPgn)); } catch (_error) { return ''; }
    }
    return '';
  };
  const [libraryReady, setLibraryReady] = useState(false);
  // True once the one-time boot rebuild of missing game rows has settled, so
  // derived heavy pages (e.g. /dna) don't start work that a games-identity
  // change immediately aborts and repeats.
  const [gamesHydrated, setGamesHydrated] = useState(false);
  const [libraryLoadError, setLibraryLoadError] = useState('');
  const [storageWarning, setStorageWarning] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchStatus, setBatchStatus] = useState(null);
  const batchBusyRef = useRef(false);
  const batchAbortRef = useRef(null);
  const interactiveAbortRef = useRef(null);
  const cancelBatchRef = useRef(false);
  const lastPublishRef = useRef(0);

  useEffect(() => () => {
    cancelBatchRef.current = true;
    batchAbortRef.current?.abort();
    batchAbortRef.current = null;
    interactiveAbortRef.current?.abort?.();
    interactiveAbortRef.current = null;
  }, []);
  const [trainingProgress, setTrainingProgress] = useState(readTrainingProgress);
  const [puzzleReviews, setPuzzleReviews] = useState(readPuzzleReviews);
  const [puzzleAnalysis, setPuzzleAnalysis] = useState(null);
  const [analysisHandoff, setAnalysisHandoff] = useState(null);
  const [boardPlan, setBoardPlan] = useState(null);
  const consumedReviewQueryRef = useRef('');
  const accountSync = useAccountSync(trainingProgress);
  const addImportedGames = React.useCallback((incoming) => {
    if (!incoming?.length) return;
    setGames((current) => mergeGames(current, incoming));
  }, []);
  const gameImport = useGameImport({
    accounts: accountSync.accounts,
    onAddGames: addImportedGames,
    games
  });
  const autoSyncedAccountsRef = useRef('');
  const connectedAccountSignature = useMemo(
    () => (accountSync.accounts || []).map((account) => `${account.id}:${account.provider}:${account.username}`).sort().join('|'),
    [accountSync.accounts]
  );
  useEffect(() => {
    if (!connectedAccountSignature || autoSyncedAccountsRef.current === connectedAccountSignature) return;
    autoSyncedAccountsRef.current = connectedAccountSignature;
    void gameImport.syncAll({ force: false });
  }, [connectedAccountSignature, gameImport.syncAll]);
  const trainingLibrary = useMemo(
    () => trainingLibraryFor(library, accountSync.settings),
    [library, accountSync.settings]
  );
  const [aiSettings, setAISettings] = useState(readAISettings);
  const [aiOnboardingOpen, setAIOnboardingOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [demoBannerDismissed, setDemoBannerDismissed] = useState(false);
  const [quickImportFocusNonce, setQuickImportFocusNonce] = useState(0);
  const demoLoadingRef = useRef(false);
  const [accountOnboarding, setAccountOnboarding] = useState(readAccountOnboarding);
  const [onboardingSessionActive, setOnboardingSessionActive] = useState(false);

  // Hydrate persisted profile from IndexedDB & keep in sync across events
  useEffect(() => {
    let active = true;
    readUserProfileFromDb().then((stored) => {
      if (!active || !stored) return;
      setAccountOnboarding((current) => {
        if ((stored.updatedAt || 0) > (current.updatedAt || 0) || (!current.username && stored.username)) {
          return { ...current, ...stored };
        }
        return current;
      });
    });
    const onProfileEvent = (event) => {
      if (event?.detail && typeof event.detail === 'object') {
        setAccountOnboarding((current) => ({ ...current, ...event.detail }));
      }
    };
    window.addEventListener(USER_PROFILE_EVENT, onProfileEvent);
    return () => {
      active = false;
      window.removeEventListener(USER_PROFILE_EVENT, onProfileEvent);
    };
  }, []);

  // Hydrate background-review-queue from IndexedDB on boot/reload, resume pending jobs,
  // and reactively merge completed reviews into unified library + games state.
  useEffect(() => {
    let active = true;
    backgroundReviewQueue.hydrate().then(() => {
      if (!active) return;
      const snap = backgroundReviewQueue.status();
      if (snap.pending > 0 && snap.state === 'idle') {
        void backgroundReviewQueue.start();
      }
    });
    const onBgComplete = (event) => {
      const savedEntry = event?.detail?.review;
      if (!savedEntry) return;
      const merged = mergeReviewLibraries([savedEntry], libraryRef.current);
      libraryRef.current = merged;
      setLibrary(merged);
      const converted = gameFromReview(savedEntry);
      if (converted) {
        setGames((current) => mergeGames(current, [converted]));
      }
    };
    window.addEventListener(BG_REVIEW_COMPLETE_EVENT, onBgComplete);
    return () => {
      active = false;
      window.removeEventListener(BG_REVIEW_COMPLETE_EVENT, onBgComplete);
    };
  }, []);

  const connectedProfile = useMemo(
    () => resolveConnectedProfile({ accountOnboarding, accountSync, library }),
    [accountOnboarding, accountSync, library]
  );

  // Warm one Stockfish 19 WASM worker during browser idle after first paint so
  // the first review starts fast. Offline-safe and non-blocking: skipped when
  // offline, and any boot failure is swallowed without touching the console.
  useEffect(() => {
    if (typeof window === 'undefined' || !canUseClientWorkerEngine()) return undefined;
    let cancelled = false;
    const warm = () => {
      if (cancelled) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      void clientEnginePool.prewarmReview(1, { initialMultiPv: 1 }).catch(() => {});
    };
    let idleId = null;
    let timerId = null;
    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(warm, { timeout: 3000 });
    } else {
      timerId = window.setTimeout(warm, 1200);
    }
    return () => {
      cancelled = true;
      if (idleId !== null && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idleId);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, []);

  // Global bridge for the AI "Open in Analysis" action: the shared sheet can
  // dispatch this event from any lazy page, and the shell routes to /analysis
  // with the exact position in the query string so the target page can mount.
  useEffect(() => {
    const onOpenAnalysis = (event) => {
      const detail = event?.detail;
      if (!detail || typeof detail !== 'object') return;
      event.preventDefault?.();
      setAnalysisHandoff({ ...detail, id: detail.id || Date.now() });
      const params = new URLSearchParams();
      if (detail.pgn) params.set('pgn', detail.pgn);
      if (detail.fen) params.set('fen', detail.fen);
      if (detail.ply !== undefined && detail.ply !== null) params.set('ply', String(detail.ply));
      if (detail.opening) params.set('opening', detail.opening);
      if (detail.eco) params.set('eco', detail.eco);
      if (detail.orientation === 'w' || detail.orientation === 'b') params.set('orientation', detail.orientation);
      if (detail.title) params.set('title', detail.title);
      const query = params.toString();
      routerNavigate(`/analysis${query ? `?${query}` : ''}`);
      setReviewImmersive(false);
    };
    window.addEventListener('occ:open-analysis', onOpenAnalysis);
    return () => window.removeEventListener('occ:open-analysis', onOpenAnalysis);
  }, [routerNavigate]);

  // Global bridge for coach board-plan highlights: stores arrows/squares so
  // highlights dispatched from /coach (before navigating to /analysis) render
  // immediately once the Analysis board mounts.
  useEffect(() => {
    const onBoardPlanHighlight = (event) => {
      const detail = event?.detail;
      if (!detail || typeof detail !== 'object') return;
      const arrows = Array.isArray(detail.arrows) ? detail.arrows.slice(0, 4) : [];
      const squares = Array.isArray(detail.squares) ? detail.squares.slice(0, 8) : [];
      const plan = typeof detail.plan === 'string' ? detail.plan : '';
      const clearPrevious = detail.clearPrevious !== false;
      setBoardPlan((prev) => ({
        id: detail.id || Date.now(),
        arrows: clearPrevious ? arrows : [...(prev?.arrows || []), ...arrows].slice(0, 4),
        squares: clearPrevious ? squares : [...new Set([...(prev?.squares || []), ...squares])].slice(0, 8),
        plan: plan || (clearPrevious ? '' : (prev?.plan || ''))
      }));
    };
    window.addEventListener('occ:board-plan-highlight', onBoardPlanHighlight);
    return () => window.removeEventListener('occ:board-plan-highlight', onBoardPlanHighlight);
  }, []);

  // Global bridge for "Send to Game Review" from opening model games and other
  // pages: the sender dispatches occ:open-review with a PGN, and the shell
  // clears any active review and routes to /review with that PGN loaded.
  useEffect(() => {
    const onOpenReview = (event) => {
      const detail = event?.detail;
      if (!detail || typeof detail !== 'object') return;
      const nextPgn = typeof detail.pgn === 'string' ? detail.pgn : '';
      if (!nextPgn.trim()) return;
      event.preventDefault?.();
      setPgn(nextPgn);
      setReview(null);
      setReviewImmersive(false);
      setReviewImmersivePly(-1);
      setReviewingGame(null);
      setReviewProgress(null);
      setReviewFocusKey('');
      routerNavigate('/review');
    };
    window.addEventListener('occ:open-review', onOpenReview);
    return () => window.removeEventListener('occ:open-review', onOpenReview);
  }, [routerNavigate]);

  // Deep links load an exact saved review and optional practice mode from the
  // library or from a shared review link: /review?game=<key>&practice=1&ply=<n>.
  // The key can be a saved source key, a `pgn:<sourceKey>` game key, a title,
  // or a PGN hash.
  useEffect(() => {
    if (location.pathname !== '/review' || !libraryReady) return;
    const params = new URLSearchParams(location.search);
    const gameParam = params.get('game');
    if (!gameParam) return;
    const queryKey = `${location.key}:${location.search}`;
    if (consumedReviewQueryRef.current === queryKey) return;
    consumedReviewQueryRef.current = queryKey;
    const found = libraryRef.current.find((item) => {
      if (!item) return false;
      if (matchesReviewGameParam(item, gameParam)) return true;
      if (item.sourceKey && `pgn:${item.sourceKey}` === gameParam) return true;
      const headers = item.review?.headers || {};
      const title = `${headers.White || 'White'} vs ${headers.Black || 'Black'}`;
      return gameParam === item.title || gameParam === title;
    });
    if (found?.review) {
      setReview(found.review);
      setReviewImmersive(false);
      const rawPly = params.get('ply');
      const parsedPly = rawPly === null || rawPly === '' ? -1 : Number(rawPly);
      setReviewImmersivePly(Number.isFinite(parsedPly) ? Math.floor(parsedPly) : -1);
      setReviewingGame(null);
      setReviewProgress(null);
      setReviewFocusKey('');
    } else {
      // Not a saved review yet: select the matching game in the Game Review
      // picker (a freshly fetched or sample game) instead of dropping the
      // deep link on the first game in the list.
      const matchedGame = (Array.isArray(games) ? games : []).find((game) => {
        if (!game) return false;
        if (matchesReviewGameParam(game, gameParam)) return true;
        const title = `${game.white || 'White'} vs ${game.black || 'Black'}`;
        return game.title === gameParam || title === gameParam;
      });
      setReview(null);
      setReviewImmersive(false);
      setReviewImmersivePly(-1);
      setReviewFocusKey(matchedGame?.key || gameParam);
    }
  }, [location.pathname, location.search, location.key, libraryReady, games]);

  // Keep the document title, meta description and canonical URL in sync with
  // the active route so shared links and crawlers see route-specific metadata.
  useEffect(() => {
    const meta = routeMetadataForSection(section, location.pathname);
    document.title = meta.title;
    let description = document.querySelector('meta[name="description"]');
    if (!description) {
      description = document.createElement('meta');
      description.setAttribute('name', 'description');
      document.head.appendChild(description);
    }
    description.setAttribute('content', meta.description);
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', meta.canonical);
  }, [section, location.pathname]);
  useEffect(() => {
    setReviewImmersive(isImmersiveRoute(location.pathname));
    const parts = location.pathname.replace(/^\/+|\/+$/g, '').split('/');
    if (parts[0] === 'settings' && parts[1]) {
      setSettingsSection(parts[1] === 'account' ? 'accounts' : parts[1]);
    }
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    readReviewDatabase().catch((error) => {
      if (active) setLibraryLoadError(error.message || 'Could not restore saved reviews from browser storage.');
      return [];
    }).then((saved) => {
      if (!active) return;
      const currentLibrary = libraryRef.current;
      const merged = mergeReviewLibraries(currentLibrary, saved);
      const libraryChanged = merged.length !== currentLibrary.length
        || merged.some((item, index) => item !== currentLibrary[index]);
      if (libraryChanged) {
        libraryRef.current = merged;
        setLibrary(merged);
      }
      setLibraryReady(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const onBackupRestored = (event) => {
      const nextLibrary = Array.isArray(event?.detail?.library) ? event.detail.library : [];
      libraryRef.current = nextLibrary;
      setLibrary(nextLibrary);
      setGames(migrateGames(nextLibrary, readStoredGames()));
      setAccountOnboarding(readAccountOnboarding());
      setTrainingProgress(readTrainingProgress());
      setNavLayout(readNavLayoutResult().layout);
      setAISettings(readAISettings());
      hydrateUiAppearance();
    };
    const onDataWiped = () => {
      libraryRef.current = [];
      setLibrary([]);
      setGames([]);
      setReview(null);
      setAccountOnboarding(readAccountOnboarding());
      setTrainingProgress(readTrainingProgress());
      setNavLayout(readNavLayoutResult().layout);
      hydrateUiAppearance();
    };
    window.addEventListener(LOCAL_BACKUP_RESTORED_EVENT, onBackupRestored);
    window.addEventListener(LOCAL_DATA_WIPED_EVENT, onDataWiped);
    return () => {
      window.removeEventListener(LOCAL_BACKUP_RESTORED_EVENT, onBackupRestored);
      window.removeEventListener(LOCAL_DATA_WIPED_EVENT, onDataWiped);
    };
  }, []);

  useEffect(() => {
    if (!libraryReady) return;
    persistLibrary(library).then(setStorageWarning);
  }, [library, libraryReady]);
  useEffect(() => {
    if (!libraryReady) return undefined;
    const controller = new AbortController();
    const baseGames = gamesRef.current;
    collectMissingLibraryGamesAsync(baseGames, library, { signal: controller.signal })
      .then((missing) => {
        if (controller.signal.aborted) return;
        if (missing && missing.length) setGames((current) => mergeGames(current, missing));
        setGamesHydrated(true);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setGamesHydrated(true);
        console.warn('[games] could not rebuild game list from saved reviews:', error);
      });
    return () => controller.abort();
  }, [library, libraryReady]);
  const gamesSaveRef = useRef(games);
  gamesSaveRef.current = games;
  useEffect(() => {
    if (!libraryReady) return undefined;
    const timer = window.setTimeout(() => { persistGames(gamesSaveRef.current); }, 350);
    return () => window.clearTimeout(timer);
  }, [games, libraryReady]);
  useEffect(() => {
    const flush = () => { persistGames(gamesSaveRef.current); };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);
  useEffect(() => { saveLibraryLimit(libraryLimit); }, [libraryLimit]);
  useEffect(() => {
    saveTrainingProgress(trainingProgress);
  }, [trainingProgress]);
  useEffect(() => {
    saveAISettings(aiSettings);
  }, [aiSettings]);
  useEffect(() => { saveNavLayout(navLayout); }, [navLayout]);
  // One keyboard layer for the shell: the remappable search shortcut, the
  // optional slash alias, and g-then-letter page jumps (the hints the palette
  // shows). Typing in a field keeps the slash and page-jump keys.
  useEffect(() => {
    let pendingGoto = false;
    let resetTimer = 0;
    const onKeyDown = (event) => {
      const target = event.target;
      const typing = target instanceof HTMLElement && (
        target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable);
      // Only the configured shortcut opens the palette. Ctrl/Cmd+K is the
      // default, not a permanent second shortcut.
      if (matchesShortcut(event, navLayout.search.shortcut)) {
        event.preventDefault();
        setSearchOpen((current) => !current);
        return;
      }
      const dialogOpen = hasBlockingDialogOpen();
      if (!typing && !dialogOpen && navLayout.search.slash && event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (typing || dialogOpen || event.metaKey || event.ctrlKey || event.altKey) return;
      if (!pendingGoto && event.key.toLowerCase() === 'g') {
        pendingGoto = true;
        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => { pendingGoto = false; }, 1200);
        return;
      }
      if (!pendingGoto) return;
      const page = NAV_PAGES.find((entry) => entry.hint === event.key.toLowerCase());
      pendingGoto = false;
      window.clearTimeout(resetTimer);
      if (page) { event.preventDefault(); navigate(page.id); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => { window.removeEventListener('keydown', onKeyDown); window.clearTimeout(resetTimer); };
  }, [navLayout.search]);
  useEffect(() => {
    const queries = [
      window.matchMedia(MOBILE_IMMERSIVE_QUERY),
      window.matchMedia(MOBILE_LANDSCAPE_QUERY),
      window.matchMedia(ORIENTATION_LANDSCAPE_QUERY)
    ];
    const syncViewport = () => {
      const next = syncViewportModeDocumentAttributes(readCurrentViewportState());
      setIsMobileViewport(next.isMobileViewport);
    };
    const onStorage = (event) => {
      if (event.key === LANDSCAPE_DESKTOP_KEY) syncViewport();
    };
    syncViewport();
    queries.forEach((mql) => mql.addEventListener('change', syncViewport));
    window.addEventListener(LANDSCAPE_DESKTOP_EVENT, syncViewport);
    window.addEventListener('storage', onStorage);
    return () => {
      queries.forEach((mql) => mql.removeEventListener('change', syncViewport));
      window.removeEventListener(LANDSCAPE_DESKTOP_EVENT, syncViewport);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  // Restore /immersive-review?game=<key>&ply=<n> after a full reload. The
  // exact saved game and ply are restored; a stale or unknown game link falls
  // back to the picker instead of opening a different review.
  useEffect(() => {
    if (!reviewImmersive || review || !libraryReady) return;
    const params = new URLSearchParams(window.location.search);
    const gameParam = params.get('game');
    const rawPly = params.get('ply');
    const parsedPly = rawPly === null || rawPly === '' ? -1 : Number(rawPly);
    const nextPly = Number.isFinite(parsedPly) ? Math.max(-1, Math.floor(parsedPly)) : -1;
    if (gameParam) {
      const found = libraryRef.current.find((item) => {
        if (!item) return false;
        if (matchesReviewGameParam(item, gameParam)) return true;
        if (item.sourceKey && `pgn:${item.sourceKey}` === gameParam) return true;
        const headers = item.review?.headers || {};
        const title = `${headers.White || 'White'} vs ${headers.Black || 'Black'}`;
        return gameParam === item.title || gameParam === title;
      });
      if (found?.review) {
        setReview(found.review);
        setReviewImmersivePly(nextPly);
        setReviewingGame(null);
        setReviewProgress(null);
        return;
      }
      setReviewImmersive(false);
      setReviewImmersivePly(-1);
      if (isImmersiveRoute(location.pathname)) routerNavigate('/review', { replace: true });
      return;
    }
    if (library.length > 0 && library[0]?.review) {
      setReview(library[0].review);
      setReviewImmersivePly(-1);
    } else {
      setReviewImmersive(false);
      setReviewImmersivePly(-1);
      if (isImmersiveRoute(location.pathname)) {
        routerNavigate('/review', { replace: true });
      }
    }
  }, [reviewImmersive, review, libraryReady, library, location.pathname, routerNavigate]);

  // Keep the active game and ply in the URL with replaceState so refreshing
  // mid-game restores the exact position without adding Back entries.
  const syncImmersiveUrl = (plyValue, targetReview = review) => {
    if (typeof window === 'undefined' || !isImmersiveRoute(window.location.pathname)) return;
    const numeric = Number(plyValue);
    const safePly = Number.isFinite(numeric) ? Math.max(-1, Math.floor(numeric)) : -1;
    try {
      const url = new URL(window.location.href);
      const gameKey = reviewGameKeyFor(targetReview);
      if (gameKey) url.searchParams.set('game', gameKey);
      else url.searchParams.delete('game');
      if (safePly >= 0) url.searchParams.set('ply', String(safePly));
      else url.searchParams.delete('ply');
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    } catch (_error) { /* Keep the review usable if history updates are restricted. */ }
  };
  const handleImmersivePlyChange = (plyValue) => {
    const numeric = Number(plyValue);
    const safePly = Number.isFinite(numeric) ? Math.max(-1, Math.floor(numeric)) : -1;
    setReviewImmersivePly(safePly);
    syncImmersiveUrl(safePly);
  };
  const enterImmersiveReview = (ply = -1) => {
    const numeric = Number(ply);
    const safePly = Number.isFinite(numeric) ? Math.max(-1, Math.floor(numeric)) : -1;
    setReviewImmersivePly(safePly);
    setReviewImmersive(true);
    const params = new URLSearchParams();
    const gameKey = reviewGameKeyFor(review);
    if (gameKey) params.set('game', gameKey);
    if (safePly >= 0) params.set('ply', String(safePly));
    const query = params.toString();
    if (!isImmersiveRoute(location.pathname)) {
      routerNavigate(`${IMMERSIVE_REVIEW_PATH}${query ? `?${query}` : ''}`);
    } else {
      syncImmersiveUrl(safePly);
    }
  };
  const exitImmersiveReview = () => {
    setReviewImmersive(false);
    setReviewImmersivePly(-1);
    if (isImmersiveRoute(location.pathname)) {
      const key = reviewGameKeyFor(review);
      routerNavigate(key ? `/review?game=${encodeURIComponent(key)}` : '/review');
    }
  };
  const navigate = (nextTarget, settingsTarget) => {
    if (nextTarget === 'immersive-review' || nextTarget === IMMERSIVE_REVIEW_PATH) {
      enterImmersiveReview(-1);
      return;
    }
    const targetPath = sectionToPath(nextTarget, settingsTarget);
    const resolvedSection = pathToSection(targetPath);
    if (resolvedSection === 'settings') {
      const targetTab = settingsTabForSection(nextTarget) || settingsTarget || targetPath.split('/')[2] || 'review';
      setSettingsSection(targetTab);
    }
    if (resolvedSection === 'review') setReviewFocusKey('');
    setReviewImmersive(false);
    routerNavigate(targetPath);
  };

  // Clicking Game Review from global navigation always clears any active review
  // and returns the user to the Game Picker.
  const navigateFromNav = (nextTarget, settingsTarget) => {
    const targetPath = sectionToPath(nextTarget, settingsTarget);
    const resolvedSection = pathToSection(targetPath);
    if (resolvedSection === 'review') {
      setReview(null);
      setReviewImmersive(false);
      setReviewImmersivePly(-1);
      setReviewingGame(null);
      setReviewProgress(null);
      setReviewFocusKey('');
    }
    navigate(nextTarget, settingsTarget);
  };

  // Both the setup wizard and the Quick Tour are strictly opt-in. Cold
  // arrivals and deep links never block on a modal or auto-launch the tour.
  const handleReplayGuide = () => {
    setGuideStep(0);
    navigateFromNav('dashboard');
    setGuideOpen(true);
  };
  const showAccountOnboarding = libraryReady && shouldLaunchFirstRunOnboarding({
    activeSession: onboardingSessionActive
  });

  // Edit-mode actions announce through one live region; the bar itself stays
  // free of storage details so it can render the same layout the settings page
  // and the imported file use.
  const removeBarItem = (key) => {
    const label = barLabel(key);
    setNavLayout((current) => removeItem(current, key));
    setSelectedBarKey(null);
    setBarAnnouncement(label + ' removed. Add it back from the tray.');
  };
  const moveBarItem = (key, target, announceMove = false) => {
    setNavLayout((current) => moveItem(current, key, target));
    if (announceMove) setBarAnnouncement(barLabel(key) + ' moved to position ' + (target + 1) + '.');
  };
  const resizeBarItem = (key, width, quiet = false) => {
    setNavLayout((current) => resizeItem(current, key, width));
    if (!quiet) setBarAnnouncement(barLabel(key) + ' is ' + Math.round(width) + ' pixels wide.');
  };
  const toggleBarIconOnly = (key, iconOnly) => {
    setNavLayout((current) => setIconOnly(current, key, iconOnly));
    setBarAnnouncement(barLabel(key) + (iconOnly ? ' is icon only.' : ' shows its label.'));
  };
  const restoreBarItem = (key) => {
    setNavLayout((current) => restoreItem(current, key));
    setBarAnnouncement(barLabel(key) + ' added back to the bar.');
  };
  const setBarGrid = ({ lock, size } = {}) => {
    setNavLayout((current) => setGrid(current, { lock, size }));
    if (typeof lock === 'boolean') setBarAnnouncement(lock ? 'Grid lock on.' : 'Grid lock off.');
    if (size) setBarAnnouncement('Grid set to ' + size + ' pixels.');
  };
  const startBarEditing = () => {
    setEditingBar(true);
    setBarAnnouncement('Top bar edit mode. Tab to an item, arrows move it.');
  };
  const finishBarEditing = () => {
    setEditingBar(false);
    setSelectedBarKey(null);
    setBarAnnouncement('Top bar saved in this browser.');
  };
  const reorderPins = (from, to) => setNavLayout((current) => {
    const fromKey = 'pin:' + current.pinned[from];
    const toKey = 'pin:' + current.pinned[to];
    if (!current.pinned[from] || !current.pinned[to]) return current;
    const targetIndex = current.items.findIndex((item) => item.key === toKey);
    return targetIndex < 0 ? current : moveItem(current, fromKey, targetIndex);
  });
  const requestAIFeature = (feature) => {
    if (!aiSettings.setupComplete) { setAIOnboardingOpen(true); return false; }
    return Boolean(aiSettings.enabled && aiSettings.features[feature]);
  };
  const chooseAIOnboarding = (enabled) => {
    setAISettings((current) => ({ ...current, setupComplete: true, enabled }));
    setAIOnboardingOpen(false);
  };

  const reviewAndSave = async (sourcePgn, metadata = {}, queue = 'interactive', options = {}) => {
    if (!String(sourcePgn || '').trim()) throw new Error('The game has no PGN to review.');
    const sourceKey = pgnKey(sourcePgn);
    const existing = findSavedReview(libraryRef.current, sourceKey);
    if (existing && !options.force) return { review: existing.review, cached: true };

    let savedReviewId = null;
    let pendingSyzygy = null;
    const applySyzygyUpdate = (patchedReview) => {
      if (!patchedReview || !savedReviewId) return;
      // Only patch the exact saved review this request produced. If the user
      // removed the game or replaced it with a re-review while tablebase
      // reconciliation was in flight, ignore the late update.
      const target = libraryRef.current.find((item) => item.id === savedReviewId);
      if (!target) return;
      const updatedLibrary = libraryRef.current.map((item) => (
        item.id === savedReviewId ? { ...item, review: patchedReview } : item
      ));
      libraryRef.current = updatedLibrary;
      setLibrary(updatedLibrary);
      setReview((current) => (current && pgnKey(current.pgn) === sourceKey ? patchedReview : current));
      options.onSyzygyUpdate?.(patchedReview);
    };
    const handleSyzygyUpdate = (patchedReview) => {
      if (!patchedReview) return;
      // Tablebase reconciliation can finish before the review is saved.
      if (!savedReviewId) {
        pendingSyzygy = patchedReview;
        return;
      }
      applySyzygyUpdate(patchedReview);
    };

    const data = await requestReview(sourcePgn, queue, {
      ...options,
      deferSyzygy: options.deferSyzygy ?? (queue === 'interactive'),
      onSyzygyUpdate: handleSyzygyUpdate
    });
    if (options.signal?.aborted) throw new DOMException('Aborted', 'AbortError');

    const saved = {
      id: nextReviewId(libraryRef.current),
      sourceKey,
      title: metadata.title || `${data.headers?.White || 'White'} vs ${data.headers?.Black || 'Black'}`,
      ...(metadata.importSource ? {
        importSource: metadata.importSource,
        username: metadata.username,
        externalId: metadata.id || metadata.url,
        ...(metadata.accountId ? { accountId: metadata.accountId } : {}),
        ...(metadata.accountLabel ? { accountLabel: metadata.accountLabel } : {}),
        ...(toBoardColor(metadata.userColor) ? { userColor: toBoardColor(metadata.userColor) } : {}),
        ...(toBoardColor(metadata.featuredSide) ? { featuredSide: toBoardColor(metadata.featuredSide) === 'b' ? 'black' : 'white' } : {})
      } : {}),
      review: data
    };
    // Never drop older reviews when the target is reached. The library page
    // warns when the target is exceeded and offers an explicit trim action.
    const nextLibrary = [saved, ...libraryRef.current.filter((item) => !findSavedReview([item], sourceKey))];
    libraryRef.current = nextLibrary;
    setLibrary(nextLibrary);
    savedReviewId = saved.id;
    if (pendingSyzygy) {
      const pending = pendingSyzygy;
      pendingSyzygy = null;
      applySyzygyUpdate(pending);
    }
    return { review: data, cached: false };
  };

  const recordPuzzleReview = (record) => setPuzzleReviews((current) => {
    const next = addPuzzleReview(current, record);
    writePuzzleReviews(next);
    return next;
  });
  const deletePuzzleReview = (id) => setPuzzleReviews((current) => {
    const next = removePuzzleReview(current, id);
    writePuzzleReviews(next);
    return next;
  });
  const openPuzzleAnalysis = (record, returnTo = 'puzzles') => {
    const resolvedReturnTo = record?.returnTo || returnTo || 'puzzles';
    setPuzzleAnalysis({ ...record, returnTo: resolvedReturnTo });
    setAnalysisHandoff({
      id: Date.now(),
      fen: record?.prevFen || record?.fen || '',
      orientation: record?.orientation === 'b' ? 'b' : 'w',
      solutionLine: Array.isArray(record?.solutionLine) ? record.solutionLine : [],
      solution: Array.isArray(record?.solution) ? record.solution : [],
      puzzle: {
        title: record?.title || 'Puzzle analysis',
        source: record?.source || 'Puzzle',
        solved: Boolean(record?.solved),
        reason: record?.reason || '',
        solutionSan: Array.isArray(record?.solutionSan) ? record.solutionSan : [],
        playedLine: Array.isArray(record?.playedLine) ? record.playedLine : [],
        themes: Array.isArray(record?.themes) ? record.themes : [],
        rating: record?.rating || null,
        coachSummary: record?.coachSummary || null,
        returnTo: resolvedReturnTo
      }
    });
    navigate('analysis');
  };
  const completeDailyTask = (taskId) => setTrainingProgress((current) => {
    const key = todayKey();
    const items = current.daily?.[key] || [];
    return items.includes(taskId) ? current : { ...current, daily: { ...current.daily, [key]: [...items, taskId] } };
  });
  const cancelInteractiveReview = () => {
    interactiveAbortRef.current?.abort?.();
    interactiveAbortRef.current = null;
  };

  const runReview = async (sourcePgn = pgn, metadata = {}, options = {}) => {
    if (!String(sourcePgn || '').trim()) { setMessage('Add moves to the board or import a PGN before starting a review.'); return { ok: false, error: 'The game has no moves.' }; }
    interactiveAbortRef.current?.abort?.();
    const controller = new AbortController();
    interactiveAbortRef.current = controller;
    setBusy(true); setMessage(''); setReviewProgress(null);
    try {
      const result = await reviewAndSave(sourcePgn, metadata, 'interactive', {
        ...options,
        signal: controller.signal,
        onProgress: (progress) => { if (!controller.signal.aborted) setReviewProgress(progress); }
      });
      if (controller.signal.aborted) return { ok: false, error: 'Review cancelled.', cancelled: true };
      setReview(result.review);
      setReviewImmersive(false);
      setReviewImmersivePly(-1);
      setReviewingGame(null);
      setReviewProgress(null);
      // Keep the finished review in the URL so a reload reopens it instead of
      // dropping back to the picker.
      const reviewedKey = reviewGameKeyFor(result.review, metadata);
      if (reviewedKey && window.location.pathname === '/review') {
        routerNavigate(`/review?game=${encodeURIComponent(reviewedKey)}`, { replace: true });
      }
      return { ok: true, review: result.review };
    } catch (error) {
      if (error?.name === 'AbortError' || controller.signal.aborted) {
        setMessage('');
        setReviewingGame(null);
        setReviewProgress(null);
        return { ok: false, error: 'Review cancelled.', cancelled: true };
      }
      setMessage(error.message);
      setReviewingGame(null);
      setReviewProgress(null);
      return { ok: false, error: error.message, hint: error.hint };
    } finally {
      if (interactiveAbortRef.current === controller) interactiveAbortRef.current = null;
      setBusy(false);
    }
  };

  const runHomeReview = async (sourcePgn, metadata = {}, options = {}) => {
    setReviewingGame({ pgn: sourcePgn, ...metadata, fastMode: false });
    return runReview(sourcePgn, metadata, { ...options, fastMode: false });
  };

  // One-click demo loader: adds the bundled 5-game demo set immediately so
  // Dashboard, Review, DNA and Pacing fill in, then lets the background queue
  // fast-review the games so the 8x8 Blunder Heatmap fills with demo blunders.
  const handleLoadDemoGames = async () => {
    if (demoLoadingRef.current) return { ok: false, busy: true };
    demoLoadingRef.current = true;
    try {
      const demoGames = createOnboardingDemoGames();
      if (!demoGames.length) return { ok: false };
      await backgroundReviewQueue.clear();
      addImportedGames(demoGames);
      const next = saveAccountOnboarding({
        provider: 'demo',
        username: DEMO_PROFILE_USERNAME,
        isDemo: true,
        completed: true,
        skipped: false,
        importedCount: demoGames.length
      });
      setAccountOnboarding(next);
      setDemoBannerDismissed(false);
      await backgroundReviewQueue.enqueueGames(demoGames, {
        provider: 'demo',
        username: DEMO_PROFILE_USERNAME,
        depth: 10,
        autoStart: true
      });
      return { ok: true, count: demoGames.length };
    } finally {
      demoLoadingRef.current = false;
    }
  };

  // Quick Start import: fetches browser-direct from Chess.com/Lichess, enqueues
  // local Stockfish review, marks the profile as real (clears demo mode), and
  // opens the populated Game Review picker.
  const handleQuickImport = async ({ provider = 'chesscom', username = '' } = {}) => {
    const cleanProvider = provider === 'lichess' ? 'lichess' : 'chesscom';
    const providerLabel = cleanProvider === 'lichess' ? 'Lichess' : 'Chess.com';
    const trimmed = String(username || '').trim();
    if (!trimmed) throw new Error(`Enter your ${providerLabel} username to import games.`);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error("You're offline. Reconnect to import games, or try demo games.");
    }
    const result = await backgroundReviewQueue.importAndEnqueue({
      provider: cleanProvider,
      username: trimmed,
      limit: DEFAULT_ACCOUNT_FETCH_LIMIT,
      autoReviewLimit: DEFAULT_AUTO_REVIEW_LIMIT,
      autoStart: true
    });
    const fetched = Array.isArray(result?.games) ? result.games : [];
    if (!fetched.length) throw new Error(`No recent standard games found for ${trimmed} on ${providerLabel}.`);
    addImportedGames(fetched);
    const next = saveAccountOnboarding({
      provider: cleanProvider,
      username: trimmed,
      isDemo: false,
      completed: true,
      skipped: false,
      importedCount: fetched.length
    });
    setAccountOnboarding(next);
    setDemoBannerDismissed(false);
    markInteractiveGuideSeen();
    setReview(null);
    setReviewImmersive(false);
    setReviewImmersivePly(-1);
    setReviewingGame(null);
    setReviewProgress(null);
    navigate('review');
    return { ok: true, count: fetched.length };
  };

  const handleDemoImportClick = () => {
    if (location.pathname !== '/dashboard') navigate('dashboard');
    setQuickImportFocusNonce((value) => value + 1);
  };

  const cancelReviewBatch = () => {
    cancelBatchRef.current = true;
    batchAbortRef.current?.abort();
  };

  const runReviewBatch = async (incomingGames, options = {}) => {
    if (batchBusyRef.current || !Array.isArray(incomingGames) || !incomingGames.length) return;
    const seenKeys = new Set();
    const queue = [];
    for (const game of incomingGames) {
      if (!game?.pgn || !String(game.pgn).trim()) continue;
      const key = game.sourceKey || pgnKey(game.pgn);
      if (key && (seenKeys.has(key) || findSavedReview(libraryRef.current, key))) continue;
      if (key) seenKeys.add(key);
      queue.push(game);
    }
    if (!queue.length) {
      options.onProgress?.({ source: options.source || 'manual', total: 0, done: 0, skipped: 0, failed: 0, active: 0, current: '', complete: true, cancelled: false });
      return;
    }
    const source = options.source === 'sync' ? 'sync' : options.source === 'onboarding' ? 'onboarding' : 'manual';
    batchBusyRef.current = true;
    cancelBatchRef.current = false;
    const controller = new AbortController();
    batchAbortRef.current = controller;
    setBatchBusy(true);
    const initialSnapshot = { source, total: queue.length, done: 0, skipped: 0, failed: 0, active: 0, current: '', complete: false, cancelled: false };
    setBatchStatus(initialSnapshot);
    options.onProgress?.(initialSnapshot);
    let skipped = 0;
    let failed = 0;
    let done = 0;
    let nextIndex = 0;
    const activeGames = new Map();
    let concurrency = canUseClientWorkerEngine() ? 1 : 2;
    try {
      const status = await fetchEngineHealth();
      if (status?.engine?.available === false) {
        setBatchStatus(null);
        return;
      }
      if (status?.engine?.runtime === 'browser-worker') {
        // Each browser-worker game review already uses the bounded WASM pool;
        // running multiple games simultaneously multiplies WASM RAM usage.
        concurrency = 1;
      } else {
        const reportedWorkers = Number(status?.engine?.workers);
        if (Number.isInteger(reportedWorkers) && reportedWorkers > 0) concurrency = Math.min(3, reportedWorkers);
      }
    } catch (_error) { /* Fall back to the default concurrency. */ }
    concurrency = Math.min(concurrency, queue.length);
    const publishProgress = (force = false) => {
      const now = Date.now();
      if (!force && now - lastPublishRef.current < 150) return;
      lastPublishRef.current = now;
      const snapshot = {
        source, total: queue.length, done, skipped, failed, active: activeGames.size,
        current: [...activeGames.values()].slice(0, 3).join(', '), complete: false, cancelled: false
      };
      setBatchStatus(snapshot);
      options.onProgress?.(snapshot);
    };
    const reviewNextGame = async () => {
      while (!cancelBatchRef.current && !controller.signal.aborted) {
        const gameIndex = nextIndex;
        if (gameIndex >= queue.length) return;
        nextIndex += 1;
        const game = queue[gameIndex];
        const gameTitle = `${game.white || 'White'} vs ${game.black || 'Black'}`;
        activeGames.set(gameIndex, gameTitle);
        publishProgress(done === 0);
        try {
          const result = await reviewAndSave(game.pgn, {
            importSource: game.importSource || game.provider,
            username: game.username,
            id: game.id || game.externalId,
            url: game.url,
            accountId: game.accountId,
            accountLabel: game.accountLabel,
            ...(game.username && toBoardColor(game.userColor) ? { userColor: toBoardColor(game.userColor) } : {}),
            ...(toBoardColor(game.featuredSide) ? { featuredSide: toBoardColor(game.featuredSide) === 'b' ? 'black' : 'white' } : {})
          }, 'batch', {
            signal: controller.signal,
            fastMode: false
          });
          if (result.cached) skipped += 1;
          done += 1;
        } catch (error) {
          if (cancelBatchRef.current || controller.signal.aborted || error?.name === 'AbortError') return;
          failed += 1;
          done += 1;
        } finally {
          activeGames.delete(gameIndex);
          if (!cancelBatchRef.current && !controller.signal.aborted) publishProgress(true);
        }
        if (concurrency === 1 && !cancelBatchRef.current && !controller.signal.aborted) {
          await new Promise((resolve) => {
            const onAbort = () => { window.clearTimeout(timer); resolve(); };
            const timer = window.setTimeout(() => {
              controller.signal.removeEventListener('abort', onAbort);
              resolve();
            }, 50);
            controller.signal.addEventListener('abort', onAbort, { once: true });
          });
        }
      }
    };
    try {
      await Promise.all(Array.from({ length: concurrency }, () => reviewNextGame()));
      const cancelled = cancelBatchRef.current || controller.signal.aborted;
      const finalSnapshot = { source, total: queue.length, done, skipped, failed, active: 0, current: '', complete: true, cancelled };
      setBatchStatus(finalSnapshot);
      options.onProgress?.(finalSnapshot);
    } finally {
      batchAbortRef.current = null;
      batchBusyRef.current = false;
      setBatchBusy(false);
    }
  };

  // Open an unreviewed library game on the Game Review board, focused on that
  // game, without starting engine analysis until the user asks for it.
  const openLibraryGame = (game) => {
    setReview(null);
    setReviewImmersive(false);
    navigate('review');
    setReviewFocusKey(game.key);
  };

  // Start Stockfish review directly from a Library unreviewed row without
  // losing the rest of the imported games list.
  const reviewLibraryGame = (game) => {
    if (!game?.pgn) return;
    setReview(null);
    setReviewImmersive(false);
    setReviewFocusKey(game.key);
    navigate('review');
    void runHomeReview(game.pgn, {
      importSource: game.provider,
      username: game.username,
      id: game.externalId,
      url: game.url,
      accountId: game.accountId,
      accountLabel: game.accountLabel,
      ...(game.username && toBoardColor(game.userColor) ? { userColor: toBoardColor(game.userColor) } : {}),
      ...(toBoardColor(game.featuredSide) ? { featuredSide: toBoardColor(game.featuredSide) === 'b' ? 'black' : 'white' } : {})
    }, { fastMode: false });
  };

  const handleLoadOlderGames = async () => {
    const fallbackAccount = (accountSync.accounts || [])[0] || null;
    const rawProvider = connectedProfile?.provider === 'lichess' || connectedProfile?.provider === 'chesscom'
      ? connectedProfile.provider
      : (fallbackAccount?.provider === 'lichess' || fallbackAccount?.provider === 'chesscom' ? fallbackAccount.provider : '');
    const rawUsername = String(connectedProfile?.username || fallbackAccount?.username || '').trim();
    if (!rawProvider || !rawUsername || connectedProfile?.isDemo) {
      return { ok: false, added: 0, error: 'Connect a Chess.com or Lichess account first.' };
    }
    const existing = gamesSaveRef.current || [];
    const accountGames = existing.filter((game) =>
      String(game?.provider || '').toLowerCase() === rawProvider
      && (!game?.username || String(game.username).toLowerCase() === rawUsername.toLowerCase())
    );
    const oldestPlayed = accountGames.reduce((min, game) => {
      const ts = Number(game?.playedAt) || 0;
      return ts > 0 && (min === 0 || ts < min) ? ts : min;
    }, 0);
    const excludeKeys = new Set();
    for (const game of existing) {
      if (game?.key) excludeKeys.add(game.key);
      if (game?.sourceKey) excludeKeys.add(game.sourceKey);
      if (game?.url) excludeKeys.add(game.url);
      if (game?.externalId) excludeKeys.add(game.externalId);
    }
    const fetched = await fetchRecentProviderGames({
      provider: rawProvider,
      username: rawUsername,
      limit: DEFAULT_ACCOUNT_FETCH_LIMIT,
      beforeTimestamp: oldestPlayed,
      excludeKeys
    });
    if (!fetched.length) {
      return { ok: true, added: 0 };
    }
    const existingKeys = new Set(existing.map((game) => game?.sourceKey || game?.key).filter(Boolean));
    const added = fetched.filter((game) => !existingKeys.has(game?.sourceKey || game?.key));
    if (added.length) {
      addImportedGames(added);
    }
    return { ok: true, added: added.length, total: existing.length + added.length };
  };

  // Open a saved review and keep it in the URL, so a reload or a shared link
  // lands on the same game (and ply) instead of dropping back to the picker.
  const openSavedReview = (item, ply = -1) => {
    if (!item?.review) return;
    setReview(item.review);
    setReviewImmersive(false);
    setReviewImmersivePly(ply);
    setReviewingGame(null);
    setReviewProgress(null);
    setReviewFocusKey('');
    const key = shortGameIdFor(item);
    if (key) routerNavigate(`/review?game=${encodeURIComponent(key)}${ply >= 0 ? `&ply=${ply}` : ''}`);
    else routerNavigate('/review');
  };

  // DNA collection cards hand back the saved review plus the exact ply. Resolve
  // the library entry by game id so the /review deep link restores the game
  // and lands on the same move the card previewed.
  const openDnaGame = (reviewObj, ply = -1, entry = null) => {
    if (!reviewObj) return;
    const safePly = Number.isFinite(Number(ply)) ? Math.max(-1, Math.floor(Number(ply))) : -1;
    const gameId = entry?.gameId;
    const pool = [
      ...(Array.isArray(trainingLibrary) ? trainingLibrary : []),
      ...(Array.isArray(libraryRef.current) ? libraryRef.current : [])
    ];
    const matched = gameId !== undefined && gameId !== null
      ? pool.find((item) => item && (
        String(item.id ?? '') === String(gameId)
        || (item.sourceKey && String(item.sourceKey) === String(gameId))
        || (item.key && String(item.key) === String(gameId))
      ))
      : null;
    if (matched?.review) {
      openSavedReview(matched, safePly);
      return;
    }
    setReview(reviewObj);
    setReviewImmersive(false);
    setReviewImmersivePly(safePly);
    setReviewingGame(null);
    setReviewProgress(null);
    setReviewFocusKey('');
    navigate('review');
  };

  // Remove a game (reviewed or not) along with its saved review and any
  // matching blunder-drill records, updating every view immediately.
  const removeStoredGame = React.useCallback((target) => {
    if (!target || typeof target !== 'object') return;
    const result = removeGameRecords({ games: gamesSaveRef.current, library: libraryRef.current, target });
    if (!result.tokens.length) return;
    if (result.library.length !== libraryRef.current.length) {
      libraryRef.current = result.library;
      setLibrary(result.library);
    }
    if (result.games.length !== gamesSaveRef.current.length) {
      gamesSaveRef.current = result.games;
      setGames(result.games);
      persistGames(result.games);
    }
    const tokens = new Set(result.tokens);
    if (review && gameRecordKeys(review).some((key) => tokens.has(key))) {
      setReview(null);
      setReviewImmersive(false);
      setReviewImmersivePly(-1);
    }
    const focusTokens = new Set([...tokens, ...gameRecordKeys(target)]);
    setReviewFocusKey((current) => (current && focusTokens.has(current) ? '' : current));
    try {
      Promise.resolve(backgroundReviewQueue.removeGames?.(result.tokens)).catch(() => {});
    } catch (_error) { /* Background queue may not be hydrated. */ }
  }, [review]);

  const analysisPathForReviewItem = React.useCallback((item) => {
    const review = item?.review;
    if (!review) return '/analysis';
    const records = Array.isArray(review.records) ? review.records : [];
    const lastIndex = records.length - 1;
    const last = lastIndex >= 0 ? records[lastIndex] : null;
    const fen = last?.fen || START_FEN;
    return buildAnalysisPath({
      pgn: review.pgn || '',
      fen,
      ply: lastIndex,
      opening: review.headers?.Opening || item?.opening || '',
      eco: review.headers?.ECO || item?.eco || '',
      title: item?.title || ''
    });
  }, []);
  const analysisPathForGame = React.useCallback((game) => buildAnalysisPath({
    pgn: game?.pgn || '',
    fen: game?.finalFen || '',
    opening: game?.opening || '',
    eco: game?.eco || '',
    orientation: game?.userColor === 'b' ? 'b' : 'w',
    title: game ? `${game.white || 'White'} vs ${game.black || 'Black'}` : ''
  }), []);

  const sendAnalysisGameToReview = React.useCallback((payload) => {
    const pgnText = String(payload?.pgn || '').trim();
    if (!pgnText) return { ok: false, error: 'Play or load moves before sending to Game Review.' };
    const headers = payload?.headers && typeof payload.headers === 'object' ? payload.headers : {};
    const uniqueId = `analysis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    let game;
    try {
      game = gameFromPgn(pgnText, {
        provider: 'analysis',
        importSource: 'analysis',
        externalId: uniqueId,
        accountLabel: 'Analysis',
        importedAt: Date.now()
      });
    } catch (error) {
      return { ok: false, error: error?.message || 'This analysis could not be saved.' };
    }
    const explicitTitle = headers.Event && String(headers.Event).trim() && String(headers.Event).trim() !== 'Analysis'
      ? String(headers.Event).trim()
      : '';
    const hasPlayers = Boolean(String(headers.White || '').trim() || String(headers.Black || '').trim());
    const title = explicitTitle
      || (hasPlayers ? `${headers.White || 'White'} vs ${headers.Black || 'Black'}` : 'Analysis board game');
    const record = {
      ...game,
      title,
      importSource: 'analysis',
      source: 'analysis'
    };
    setGames((current) => {
      const next = [record, ...current.filter((item) => item.key !== record.key && item.sourceKey !== record.sourceKey)];
      gamesSaveRef.current = next;
      persistGames(next);
      return next;
    });
    setReview(null);
    setReviewImmersive(false);
    setReviewImmersivePly(-1);
    setReviewingGame(null);
    setReviewProgress(null);
    setMessage('');
    // navigate('review') clears any stale focus key, so set the new game's key
    // afterwards to keep it selected when the review home mounts.
    navigate('review');
    setReviewFocusKey(record.key);
    return { ok: true, game: record };
  }, [navigate]);

  const recordTrainingAttempt = (candidate, correct, seconds, mode) => {
    setTrainingProgress((current) => {
      const firstSolve = correct && !current.solved[candidate.puzzleKey];
      return {
        ...current,
        rating: Math.max(100, current.rating + (firstSolve ? 12 : 0)),
        attempts: current.attempts + 1,
        correct: current.correct + (correct ? 1 : 0),
        solved: correct ? { ...current.solved, [candidate.puzzleKey]: true } : current.solved,
        solveTimes: correct ? [...current.solveTimes, { seconds, at: Date.now(), key: candidate.puzzleKey, mode }].slice(-100) : current.solveTimes
      };
    });
  };
  const navigationSettings = {
    layout: navLayout,
    onNavigate: navigate,
    onOpenSettingsSection: (target) => navigate('settings', target),
    onTogglePin: (pageId) => setNavLayout((current) => togglePin(current, pageId)),
    onAddFolder: (name) => setNavLayout((current) => addFolder(current, name)),
    onRenameFolder: (id, name) => setNavLayout((current) => renameFolder(current, id, name)),
    onSetFolderPages: (id, pages) => setNavLayout((current) => setFolderPages(current, id, pages)),
    onDeleteFolder: (id) => setNavLayout((current) => deleteFolder(current, id)),
    onShortcut: (shortcut) => setNavLayout((current) => setShortcut(current, shortcut)),
    onSlashToggle: (slash) => setNavLayout((current) => setSlashToggle(current, slash)),
    onGridLock: (lock) => setBarGrid({ lock }),
    onGridSize: (size) => setBarGrid({ size }),
    onCustomiseBar: startBarEditing,
    onReorderPins: reorderPins,
    onMoveItem: moveBarItem,
    onReplaceLayout: (layout) => { setNavLayout(layout); setSelectedBarKey(null); setBarAnnouncement('Imported settings applied.'); }
  };
  const isImmersiveMode = isImmersiveCoachActive({
    section,
    hasReview: Boolean(review),
    reviewImmersive,
    pathname: location.pathname
  });
  const mountGlobalNav = shouldMountGlobalNav({ isImmersiveMode, isMobileViewport });

  useEffect(() => {
    document.documentElement.classList.toggle('occ-immersive-coach', !mountGlobalNav);
    return () => {
      document.documentElement.classList.remove('occ-immersive-coach');
    };
  }, [mountGlobalNav]);

  const onboardingSheetRef = useRef(null);
  const onboardingBackdropRef = useRef(null);
  const onboardingGestures = useSheetSwipeDismiss({
    onClose: () => setAIOnboardingOpen(false),
    sheetRef: onboardingSheetRef,
    backdropRef: onboardingBackdropRef
  });

  const canEdgeSwipeBack = isMobileViewport && !searchOpen && !aiOnboardingOpen && (
    Boolean(reviewImmersive && review) || Boolean(section === 'review' && review) || section !== 'dashboard'
  );
  const edgeBack = useEdgeSwipeBack({
    enabled: canEdgeSwipeBack,
    onBack: () => {
      if (reviewImmersive && review) {
        exitImmersiveReview();
        return;
      }
      if (section === 'review' && review) {
        setReview(null);
        setReviewImmersive(false);
        setReviewImmersivePly(-1);
        return;
      }
      if (window.history.length > 1) {
        routerNavigate(-1);
      } else {
        navigate('dashboard');
      }
    }
  });

  const spotlightPull = usePullDownAction({
    enabled: isMobileViewport && mountGlobalNav && !searchOpen && !aiOnboardingOpen && !reviewImmersive,
    onTrigger: () => setSearchOpen(true)
  });

  const mainContentRef = useRef(null);
  useScrollRubberBand({
    enabled: isMobileViewport && mountGlobalNav && !searchOpen && !aiOnboardingOpen && !reviewImmersive,
    targetRef: mainContentRef,
    allowTop: false
  });

  const MOBILE_SWIPE_TABS = ['dashboard', 'review', 'analysis', 'puzzles'];
  const activeMobileTabIdx = MOBILE_SWIPE_TABS.indexOf(section);
  useHorizontalSwipe({
    enabled: isMobileViewport && mountGlobalNav && !searchOpen && !aiOnboardingOpen && !reviewImmersive && !review && activeMobileTabIdx >= 0,
    onSwipeLeft: () => {
      if (activeMobileTabIdx >= 0 && activeMobileTabIdx < MOBILE_SWIPE_TABS.length - 1) {
        navigate(MOBILE_SWIPE_TABS[activeMobileTabIdx + 1]);
      }
    },
    onSwipeRight: () => {
      if (activeMobileTabIdx > 0) {
        navigate(MOBILE_SWIPE_TABS[activeMobileTabIdx - 1]);
      }
    }
  });

  // Isolated Mobile State B (Immersive Coach): physically omit AppShellNav
  // (global header & bottom tab bar) and standard scrollable <main> chrome
  // from the React tree so the 100dvh flexbox layout is completely unconstrained.
  if (!mountGlobalNav && review) {
    return (
      <div className="app-shell occ review-app is-immersive-coach" data-testid="immersive-coach-root">
        <AnalysisWorkspace
          review={review}
          library={library}
          games={games}
          ratingAccounts={accountSync.accounts}
          connectedProfile={connectedProfile}
          reviewingGame={reviewingGame}
          initialPly={reviewImmersivePly}
          onPlyChange={handleImmersivePlyChange}
          onBackToSummary={exitImmersiveReview}
          onAttempt={recordTrainingAttempt}
          aiSettings={aiSettings}
        />
        {edgeBack.active && (
          <div
            className={`occ-apple-edge-back${edgeBack.ready ? ' is-ready' : ''}`}
            data-testid="apple-edge-back-indicator"
            aria-hidden="true"
            style={{
              opacity: Math.min(1, 0.25 + edgeBack.progress * 0.75),
              transform: `translate3d(${Math.min(28, edgeBack.offsetX * 0.35 - 12)}px, -50%, 0) scale(${0.88 + edgeBack.progress * 0.14})`
            }}
          >
            <ChevronLeft size={18} strokeWidth={2.4} />
            <span>Back</span>
          </div>
        )}
      </div>
    );
  }

  const handleProfileConnected = (profile = {}) => {
    // Connecting an account or loading the demo profile completes the first-run
    // flow; never auto-launch the guided tour after this point.
    markInteractiveGuideSeen();
    const next = saveAccountOnboarding({
      provider: profile.provider || accountOnboarding.provider,
      username: profile.username || accountOnboarding.username,
      focus: profile.focus || accountOnboarding.focus,
      isDemo: Boolean(profile.isDemo),
      importedCount: profile.importedCount || accountOnboarding.importedCount || 0
    });
    setAccountOnboarding(next);
    setOnboardingSessionActive(true);
  };

  const handleOnboardingComplete = (summary = {}) => {
    markInteractiveGuideSeen();
    const next = saveAccountOnboarding({
      completed: true,
      skipped: false,
      provider: summary.provider || accountOnboarding.provider,
      username: summary.username || accountOnboarding.username,
      focus: summary.focus || accountOnboarding.focus,
      isDemo: summary.isDemo !== undefined ? Boolean(summary.isDemo) : accountOnboarding.isDemo,
      importedCount: summary.importedCount || accountOnboarding.importedCount || 0,
      reviewedCount: summary.reviewedCount || library.length
    });
    setAccountOnboarding(next);
    setOnboardingSessionActive(false);
  };

  const handleOnboardingSkip = () => {
    markInteractiveGuideSeen();
    const next = saveAccountOnboarding({ skipped: true });
    setAccountOnboarding(next);
    setOnboardingSessionActive(false);
  };

  const handleRelaunchOnboarding = () => {
    setOnboardingSessionActive(true);
    navigate('dashboard');
  };

  return <div className={'app-shell occ ' + (section === 'review' && review ? 'review-app' : '')}>
    <a href="#main-content" className="occ-skip-link">Skip to main content</a>
    {mountGlobalNav && (
      <AppShellNav
        isMobileViewport={isMobileViewport}
        searchOpen={searchOpen}
        layout={navLayout}
        section={section}
        rating={trainingProgress.rating}
        ratingView={accountSync.view}
        onNavigate={navigateFromNav}
        onTogglePin={(pageId) => setNavLayout((current) => togglePin(current, pageId))}
        onCreateFolder={(name) => setNavLayout((current) => addFolder(current, name))}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSettings={() => navigate('settings', 'review')}
        onOpenFeedback={() => setFeedbackOpen(true)}
        onCustomise={startBarEditing}
        editing={editingBar}
        selectedKey={selectedBarKey}
        announcement={barAnnouncement}
        onDone={finishBarEditing}
        onSelectItem={(key) => setSelectedBarKey((current) => current === key ? null : key)}
        onRemoveItem={removeBarItem}
        onMoveItem={moveBarItem}
        onResizeItem={resizeBarItem}
        onToggleIconOnly={toggleBarIconOnly}
        onReset={() => { setNavLayout(defaultLayout()); setSelectedBarKey(null); setBarAnnouncement('Default layout restored.'); }}
        onRestore={restoreBarItem}
        onReplaceLayout={(layout) => { setNavLayout(layout); setSelectedBarKey(null); setBarAnnouncement('Imported layout applied.'); }}
        onGridLock={(lock) => setBarGrid({ lock })}
        onGridSize={(size) => setBarGrid({ size })}
      />
    )}
    <main id="main-content" ref={mainContentRef} className="main" tabIndex={-1}>
      <BetaBanner onOpenFeedback={() => setFeedbackOpen(true)} />
      {libraryReady && connectedProfile.isDemo && !demoBannerDismissed && (
        <div className="occ-demo-strip" role="region" aria-label="Demo games notice" data-testid="demo-mode-strip">
          <div className="occ-demo-strip-inner">
            <span className="occ-demo-strip-text">
              Viewing demo games ·{' '}
              <button type="button" className="occ-demo-strip-link" data-testid="demo-import-link" onClick={handleDemoImportClick}>
                Import your username
              </button>
            </span>
            <button
              type="button"
              className="occ-demo-strip-close"
              data-testid="demo-mode-strip-dismiss"
              onClick={() => setDemoBannerDismissed(true)}
              aria-label="Dismiss demo notice"
              title="Dismiss notice"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
      {storageWarning && <div className="error storage-warning">{storageWarning}</div>}
      <div className="workspace-screen" key={`${section}-${section === 'review' ? review ? 'reviewed' : 'draft' : ''}`}>
        <PageErrorBoundary resetKey={location.pathname} onGoHome={() => navigate('dashboard')}>
          {showAccountOnboarding ? (
            <AccountOnboarding
              library={library}
              onAddGames={addImportedGames}
              initialProvider={connectedProfile.provider === 'lichess' ? 'lichess' : 'chesscom'}
              initialUsername={connectedProfile.username}
              initialFocus={connectedProfile.focus}
              onProfileConnected={handleProfileConnected}
              onComplete={handleOnboardingComplete}
              onSkip={handleOnboardingSkip}
              onNavigate={(route) => navigate(route.replace(/^\//, ''))}
            />
          ) : (
            <Suspense fallback={<PageSkeleton section={section} />}>
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage library={trainingLibrary} games={games} progress={trainingProgress} ratingView={accountSync.view} accountSync={accountSync} connectedProfile={connectedProfile} aiSettings={aiSettings} onNavigate={navigate} onOpenGame={(item) => openSavedReview(item)} onAttempt={recordTrainingAttempt} onLoadDemoGames={handleLoadDemoGames} onQuickImport={handleQuickImport} quickImportFocusNonce={quickImportFocusNonce} isMobileViewport={isMobileViewport} onOpenSearch={() => setSearchOpen(true)} onOpenSettings={() => navigate('settings', 'review')} />} />

          {/* Flagship Flat Command-Driven Routes (non-nested top-level paths) */}
                        <Route path="/gm-games" element={<LazyTelemetryPage onNavigate={navigate} onOpenSearch={() => setSearchOpen(true)} />} />
          <Route path="/prophylaxis" element={<LazyProphylaxisPage library={trainingLibrary} connectedProfile={connectedProfile} onNavigate={navigate} onOpenSearch={() => setSearchOpen(true)} />} />
          <Route path="/audit" element={<LazyAuditPage library={trainingLibrary} games={games} connectedProfile={connectedProfile} onNavigate={navigate} onLoadDemoGames={handleLoadDemoGames} onOpenSearch={() => setSearchOpen(true)} />} />
          <Route path="/pacing" element={<LazyPacingPage library={trainingLibrary} games={games} connectedProfile={connectedProfile} onNavigate={navigate} onAddGames={addImportedGames} onLoadDemoGames={handleLoadDemoGames} onOpenSearch={() => setSearchOpen(true)} />} />
          <Route path="/visualization" element={<LazyVisualizationPage onNavigate={navigate} onOpenSearch={() => setSearchOpen(true)} />} />
          <Route path="/openings" element={<LazyOpeningsPage library={trainingLibrary} games={games} accountSync={accountSync} connectedProfile={connectedProfile} onDailyComplete={() => completeDailyTask('opening')} onOpenReview={() => navigate('review')} onNavigate={navigate} />} />
          <Route path="/opening" element={<RedirectWithSearch to="/openings" />} />
          <Route path="/opening-weakness" element={<RedirectWithParams to="/openings" params={{ tab: 'weakness' }} />} />
          <Route path="/woodpecker" element={<RedirectWithParams to="/puzzles" params={{ mode: 'woodpecker' }} />} />
          <Route path="/mate-drill" element={<RedirectWithParams to="/puzzles" params={{ mode: 'mate' }} />} />
          <Route path="/quiet-moves" element={<RedirectWithParams to="/puzzles" params={{ mode: 'quiet' }} />} />
          <Route path="/eval-drill" element={<LazyEvalDrillPage onNavigate={navigate} />} />
          <Route path="/intuition-storm" element={<RedirectWithParams to="/puzzles" params={{ mode: 'storm' }} />} />
          <Route path="/maneuvers" element={<LazyManeuversPage />} />
          <Route path="/endgames" element={<LazyEndgameHubPage library={trainingLibrary} progress={trainingProgress} ratingView={accountSync.view} aiSettings={aiSettings} onAIFeatureRequest={requestAIFeature} onOpenSettings={() => navigate('settings', 'coach')} onAttempt={recordTrainingAttempt} onPuzzleComplete={recordPuzzleReview} onAnalysePuzzle={(record) => openPuzzleAnalysis(record, 'puzzles')} onWoodpeckerCycle={(cycle, complete = false) => setTrainingProgress((current) => ({ ...current, woodpeckerCycle: cycle, woodpeckerComplete: complete, woodpeckerCyclesCompleted: complete ? current.woodpeckerCyclesCompleted + 1 : current.woodpeckerCyclesCompleted }))} onReview={() => navigate('review')} />} />
          <Route path="/sandbox" element={<LazyAnalysisBoardPage handoff={analysisHandoff} boardPlan={boardPlan} variant="sandbox" onSendToReview={sendAnalysisGameToReview} />} />
          <Route path="/matrix" element={<RedirectWithParams to="/openings" params={{ tab: 'models' }} />} />

          {/* Core Workspace Routes */}
          <Route path="/review" element={<ReviewPage pgn={pgn} setPgn={setPgn} review={review} immersive={reviewImmersive} immersivePly={reviewImmersivePly} onEnterImmersive={enterImmersiveReview} onExitImmersive={exitImmersiveReview} onImmersivePlyChange={handleImmersivePlyChange} busy={busy} reviewProgress={reviewProgress} message={message} onReview={runHomeReview} onReviewBatch={runReviewBatch} batchBusy={batchBusy} batchStatus={batchStatus} onCancelBatch={cancelReviewBatch} onNewGame={() => { setReview(null); setReviewImmersive(false); setReviewImmersivePly(-1); setReviewingGame(null); setReviewProgress(null); setPgn(''); setMessage(''); setReviewFocusKey(''); routerNavigate('/review', { replace: true }); }} ratingAccounts={accountSync.accounts} onOpenAccountSettings={() => navigate('settings', 'accounts')} library={library} games={games} onAddGames={addImportedGames} onRemoveGame={removeStoredGame} gameImport={gameImport} accountSync={accountSync} connectedProfile={connectedProfile} onLoadOlderGames={handleLoadOlderGames} reviewingGame={reviewingGame} initialGameKey={reviewFocusKey} onOpenReview={(item) => openSavedReview(item)} onPracticeBlunders={() => navigate('/audit?tab=queue')} onAttempt={recordTrainingAttempt} aiSettings={aiSettings} onCancelReview={cancelInteractiveReview} />} />
          <Route path="/immersive-review" element={<ReviewPage pgn={pgn} setPgn={setPgn} review={review} immersive={reviewImmersive} immersivePly={reviewImmersivePly} onEnterImmersive={enterImmersiveReview} onExitImmersive={exitImmersiveReview} onImmersivePlyChange={handleImmersivePlyChange} busy={busy} reviewProgress={reviewProgress} message={message} onReview={runHomeReview} onReviewBatch={runReviewBatch} batchBusy={batchBusy} batchStatus={batchStatus} onCancelBatch={cancelReviewBatch} onNewGame={() => { setReview(null); setReviewImmersive(false); setReviewImmersivePly(-1); setReviewingGame(null); setReviewProgress(null); setPgn(''); setMessage(''); setReviewFocusKey(''); routerNavigate('/review', { replace: true }); }} ratingAccounts={accountSync.accounts} onOpenAccountSettings={() => navigate('settings', 'accounts')} library={library} games={games} onAddGames={addImportedGames} onRemoveGame={removeStoredGame} gameImport={gameImport} accountSync={accountSync} connectedProfile={connectedProfile} onLoadOlderGames={handleLoadOlderGames} reviewingGame={reviewingGame} initialGameKey={reviewFocusKey} onOpenReview={(item) => openSavedReview(item)} onPracticeBlunders={() => navigate('/audit?tab=queue')} onAttempt={recordTrainingAttempt} aiSettings={aiSettings} onCancelReview={cancelInteractiveReview} />} />
          <Route path="/daily" element={<Navigate to="/dashboard" replace />} />
          <Route path="/library" element={<LazyLibraryPage library={library} games={games} puzzleReviews={puzzleReviews} loading={!libraryReady} loadError={libraryLoadError} limit={libraryLimit} onLimitChange={(value) => setLibraryLimit(normalizeLibraryLimit(value))} connectedProfile={connectedProfile} onLoadOlderGames={handleLoadOlderGames} onOpenReview={() => navigate('review')} onOpen={(item) => openSavedReview(item)} onOpenGame={openLibraryGame} onReviewGame={reviewLibraryGame} onRemoveGame={removeStoredGame} onDelete={(id) => { const item = libraryRef.current.find((entry) => entry.id === id); if (item && removeStoredGame) { removeStoredGame(item); return; } const nextLibrary = libraryRef.current.filter((entry) => entry.id !== id); libraryRef.current = nextLibrary; setLibrary(nextLibrary); }} onOpenInAnalysis={(item) => routerNavigate(analysisPathForReviewItem(item))} onOpenGameInAnalysis={(game) => routerNavigate(analysisPathForGame(game))} onPracticeReview={(item) => { const key = shortGameIdFor(item); if (key) routerNavigate(`/review?game=${encodeURIComponent(key)}&practice=1`); }} onOpenPuzzleReview={(item) => openPuzzleAnalysis(item, 'library')} onDeletePuzzleReview={deletePuzzleReview} onTrim={() => { const nextLibrary = libraryRef.current.slice(0, libraryLimit); libraryRef.current = nextLibrary; setLibrary(nextLibrary); }} />} />
          <Route path="/puzzles" element={<LazyPuzzleTrainingPage key="puzzles" mode="puzzles" library={trainingLibrary} progress={trainingProgress} ratingView={accountSync.view} aiSettings={aiSettings} onAIFeatureRequest={requestAIFeature} onOpenSettings={() => navigate('settings', 'coach')} onAttempt={recordTrainingAttempt} onPuzzleComplete={recordPuzzleReview} onAnalysePuzzle={(record) => openPuzzleAnalysis(record, 'puzzles')} onWoodpeckerCycle={(cycle, complete = false) => setTrainingProgress((current) => ({ ...current, woodpeckerCycle: cycle, woodpeckerComplete: complete, woodpeckerCyclesCompleted: complete ? current.woodpeckerCyclesCompleted + 1 : current.woodpeckerCyclesCompleted }))} onReview={() => navigate('review')} />} />
          <Route path="/shield" element={<RedirectWithParams to="/puzzles" params={{ mode: 'shield' }} />} />
          <Route path="/training" element={<RedirectWithParams to="/audit" params={{ tab: 'queue' }} />} />
          <Route path="/conversion" element={<RedirectWithParams to="/endgames" params={{ tab: 'conversion' }} />} />
          <Route path="/analysis" element={<LazyAnalysisBoardPage handoff={analysisHandoff} boardPlan={boardPlan} onNavigate={navigate} onSendToReview={sendAnalysisGameToReview} />} />
          <Route path="/puzzle-analysis" element={<RedirectWithSearch to="/analysis" />} />
          <Route path="/coach" element={<LazyCoachPage review={review} selectedPly={reviewImmersivePly >= 0 ? reviewImmersivePly : null} library={trainingLibrary} games={games} aiSettings={aiSettings} onAIFeatureRequest={requestAIFeature} onEnableLocalCoach={() => setAISettings((current) => ({ ...current, setupComplete: true, enabled: true, features: { ...current.features, coachChat: true } }))} onOpenSettings={() => navigate('settings', 'coach')} onBackToReview={review ? () => navigate('review') : null} />} />
          <Route path="/sparring" element={<LazySparringPage onReviewGame={(gamePgn, meta) => { navigate('review'); runHomeReview(gamePgn, meta); }} onAnalyzeGame={(payload) => { setAnalysisHandoff({ ...payload, id: Date.now() }); navigate('analysis'); }} />} />
          <Route path="/leaderboard" element={<Navigate to="/dna" replace />} />
          <Route path="/dna" element={<LazyDnaPage library={trainingLibrary} games={games} progress={trainingProgress} accountSync={accountSync} connectedProfile={connectedProfile} aiSettings={aiSettings} hydrating={!libraryReady || !gamesHydrated} onOpenGame={openDnaGame} onNavigate={navigate} onLoadDemoGames={handleLoadDemoGames} />} />
          <Route path="/account" element={<Navigate to="/settings/accounts" replace />} />
          <Route path="/courses" element={<Navigate to="/dashboard" replace />} />
          <Route path="/styles" element={<Navigate to="/settings/appearance" replace />} />
          <Route path="/settings" element={<LazySettingsPage aiSettings={aiSettings} setAISettings={setAISettings} activeSection={settingsSection} onSelectSection={setSettingsSection} accountSync={accountSync} gameImport={gameImport} navigation={navigationSettings} connectedProfile={connectedProfile} onRelaunchOnboarding={handleRelaunchOnboarding} onReplayGuide={handleReplayGuide} library={library} games={games} />} />
          <Route path="/settings/:tab" element={<LazySettingsPage aiSettings={aiSettings} setAISettings={setAISettings} activeSection={settingsSection} onSelectSection={setSettingsSection} accountSync={accountSync} gameImport={gameImport} navigation={navigationSettings} connectedProfile={connectedProfile} onRelaunchOnboarding={handleRelaunchOnboarding} onReplayGuide={handleReplayGuide} library={library} games={games} />} />
          <Route path="/more" element={<MorePage onNavigate={navigate} onOpenSearch={() => setSearchOpen(true)} onOpenFeedback={() => setFeedbackOpen(true)} onReplayGuide={handleReplayGuide} />} />
                        <Route path="*" element={<CatchAllRedirect />} />
            </Routes>
            </Suspense>
          )}
        </PageErrorBoundary>
      </div>
    </main>
    {/* Floating, out-of-flow status pill: rendered outside <main> so it never
        becomes a flex/grid footer slot or steals viewport height. */}
    <BackgroundReviewPill
      hidden={showAccountOnboarding}
      onOpenAudit={() => navigate('audit')}
    />
    {aiOnboardingOpen && (
      <div
        ref={onboardingBackdropRef}
        className="ai-onboarding-backdrop"
        onPointerDown={(event) => { if (event.target === event.currentTarget) setAIOnboardingOpen(false); }}
      >
        <section
          ref={onboardingSheetRef}
          className="ai-onboarding panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ai-onboarding-title"
          {...(isMobileViewport ? onboardingGestures : {})}
        >
          {isMobileViewport && <div className="occ-palette-drag-zone" aria-hidden="true"><span className="occ-palette-drag-pill" /></div>}
          <span className="eyebrow">Optional · stays in your browser</span>
          <h2 id="ai-onboarding-title">Enable ChessCrate Coach?</h2>
          <p>ChessCrate Coach can create puzzle clues, explain solutions, and answer questions about your games. You can use the built-in coach, connect local Ollama, or add a cloud API in Settings. Cloud providers receive the game and position details needed to answer your request.</p>
          <div className="button-row">
            <button className="primary compact" onClick={() => chooseAIOnboarding(true)}>Enable AI features</button>
            <button className="secondary compact" onClick={() => chooseAIOnboarding(false)}>No thanks</button>
          </div>
          <small>You can change this any time in Settings.</small>
        </section>
      </div>
    )}
    {edgeBack.active && (
      <div
        className={`occ-apple-edge-back${edgeBack.ready ? ' is-ready' : ''}`}
        data-testid="apple-edge-back-indicator"
        aria-hidden="true"
        style={{
          opacity: Math.min(1, 0.25 + edgeBack.progress * 0.75),
          transform: `translate3d(${Math.min(28, edgeBack.offsetX * 0.35 - 12)}px, -50%, 0) scale(${0.88 + edgeBack.progress * 0.14})`
        }}
      >
        <ChevronLeft size={18} strokeWidth={2.4} />
        <span>Back</span>
      </div>
    )}
    {spotlightPull.active && (
      <div
        className={`occ-apple-spotlight-pull${spotlightPull.ready ? ' is-ready' : ''}`}
        data-testid="apple-spotlight-pull-indicator"
        aria-hidden="true"
        style={{
          opacity: Math.min(1, 0.2 + spotlightPull.progress * 0.8),
          transform: `translate3d(-50%, ${Math.min(48, spotlightPull.offsetY * 0.55 - 14)}px, 0) scale(${0.9 + spotlightPull.progress * 0.1})`
        }}
      >
        <Search size={14} strokeWidth={2.3} />
        <span>{spotlightPull.ready ? 'Release for Spotlight' : 'Pull for Spotlight'}</span>
      </div>
    )}
    <CommandPalette
      open={searchOpen}
      onClose={() => setSearchOpen(false)}
      onNavigate={navigateFromNav}
      onOpenSettings={() => navigate('settings', 'review')}
      onOpenFeedback={() => setFeedbackOpen(true)}
      ratingView={accountSync.view}
      currentPath={location.pathname}
    />
    <InteractiveGuide
      open={guideOpen && !showAccountOnboarding}
      stepIndex={guideStep}
      onStepChange={setGuideStep}
      onClose={() => setGuideOpen(false)}
      onNavigate={navigateFromNav}
    />
    <FeedbackModal
      open={feedbackOpen}
      onClose={() => setFeedbackOpen(false)}
      currentPath={location.pathname}
    />
    <PWAInstallTip hidden={section === 'more'} />
    {section === 'settings' && <CodebaseExportToast />}
  </div>;
}

createRoot(document.getElementById('root')).render(
  <MotionConfig reducedMotion="user">
    <LazyMotion features={domAnimation}>
      <AppErrorBoundary>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AppErrorBoundary>
    </LazyMotion>
  </MotionConfig>
);
