import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  analyzePosition, fetchOfflinePuzzles, fetchPublicPuzzles, streamAnalysis
} from '../api/client.js';
import {
  readWoodpeckerPool, saveWoodpeckerPool
} from '../state/library.js';
import { normalizePublicWoodpeckerPuzzles } from '../state/training.js';
import {
  advanceCursorAfterAnalysis, clearPuzzleCursor, puzzleCursorKey,
  readPuzzleCursor, resolveInitialPuzzleIndex, savePuzzleCursor
} from '../state/puzzle-cursor.js';
import { STARTER_BLUNDER_SHIELD } from '../data/training-presets.js';
import { STORAGE_KEYS } from '../config/app-constants.js';
import { OFFLINE_PUZZLE_CATALOG_SIZE, queryOfflinePuzzleDatabase } from '../state/puzzle-database.js';
import { playPuzzleResultFeedback } from '../utils/audio.js';
import { sanForUci } from '../utils/chess.js';
import { buildLinePreview } from '../state/analysis-board.js';
import {
  classifyEvalDrop, describeConsequence, describeEvalDrop, describeSafeMove,
  evalDropForPlayer, formatSourceAttribution, severityLabel
} from '../utils/player-copy.js';
import { Board } from '../components/Board.jsx';
import { BoardFrame, BoardPageLayout, EmptyState, FilterBar, MetricTile, RailSection } from '../components/ui/Primitives.jsx';
import { PuzzleSolver } from '../components/PuzzleSolver.jsx';
import { ExplainMoreButton } from '../components/ui/ExplainMoreButton.jsx';
import { ExternalLichessLink, externalLinksVisible } from '../components/shared.jsx';
import { LICHESS_PUZZLE_LINKS } from '../data/external-links.js';
import { Check, RefreshCw, ShieldAlert, Target, Trophy, X } from 'lucide-react';
import { trainingRatingTooltip } from '../state/rating.js';
import { compactPuzzleModeLabel } from '../state/mobile-layout.js';
import { PuzzleHubTabs } from '../components/puzzles/PuzzleHubTabs.jsx';
import { MateDrill } from '../components/puzzles/MateDrill.jsx';
import { QuietMovesDrill } from '../components/puzzles/QuietMovesDrill.jsx';
import { IntuitionStorm } from '../components/IntuitionStorm.jsx';
import './puzzles-hub.css';

const HUB_MODE_TO_INTERNAL = Object.freeze({
  tactics: 'puzzles',
  woodpecker: 'woodpecker',
  mate: 'mate',
  quiet: 'quiet',
  storm: 'storm',
  shield: 'shield'
});

const INTERNAL_TO_HUB_MODE = Object.freeze({
  puzzles: 'tactics',
  woodpecker: 'woodpecker',
  mate: 'mate',
  quiet: 'quiet',
  storm: 'storm',
  shield: 'shield'
});

const HUB_INTERNAL_MODES = new Set(Object.values(HUB_MODE_TO_INTERNAL));

function readHubModeFromUrl() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = new URLSearchParams(window.location.search).get('mode');
    return raw && HUB_MODE_TO_INTERNAL[raw] ? HUB_MODE_TO_INTERNAL[raw] : null;
  } catch (_error) {
    return null;
  }
}

function writeHubModeToUrl(hubModeId) {
  if (typeof window === 'undefined') return;
  try {
    const params = new URLSearchParams(window.location.search);
    params.set('mode', hubModeId);
    const query = params.toString();
    const nextUrl = `/puzzles${query ? `?${query}` : ''}${window.location.hash || ''}`;
    window.history.pushState({}, '', nextUrl);
  } catch (_error) {
    // Keep the tab usable even if history updates are restricted.
  }
}

function resolveLegacyMode(modeProp, initialSubMode = 'all') {
  if (modeProp === 'woodpecker') {
    if (initialSubMode === 'mate') return 'mate';
    if (initialSubMode === 'quiet') return 'quiet';
    return 'woodpecker';
  }
  if (modeProp === 'shield') return 'shield';
  if (modeProp === 'intuition' || modeProp === 'storm') return 'storm';
  return 'puzzles';
}

const WOODPECKER_CYCLES_KEY = STORAGE_KEYS.woodpeckerCycleTimes;

const WOODPECKER_SUBMODES = Object.freeze([
  { id: 'all', label: 'All Sprints', themes: [] },
  { id: 'endgames', label: 'Endgame Trainer', themes: ['endgame', 'promotion', 'pawnendgame', 'rookendgame', 'king', 'opposition'] }
]);

function matchesWoodpeckerSubMode(puzzle, subModeId) {
  if (!subModeId || subModeId === 'all') return true;
  const spec = WOODPECKER_SUBMODES.find((entry) => entry.id === subModeId);
  if (!spec || !spec.themes.length) return true;
  const themes = (Array.isArray(puzzle?.themes) ? puzzle.themes : []).map((t) => String(t).toLowerCase());
  return spec.themes.some((needle) => themes.some((t) => t.includes(needle)));
}

function matchesEndgameCategory(puzzle, categoryId) {
  if (!categoryId || categoryId === 'all') return true;
  if (puzzle?.endgameCategory === categoryId) return true;
  const themes = (Array.isArray(puzzle?.themes) ? puzzle.themes : []).map((t) => String(t).toLowerCase());
  if (categoryId === 'pawn') return themes.some((t) => t.includes('pawn') || t.includes('opposition') || t.includes('promotion') || t.includes('zugzwang'));
  if (categoryId === 'rook') return themes.some((t) => t.includes('rook'));
  if (categoryId === 'minor') return themes.some((t) => t.includes('bishop') || t.includes('knight') || t.includes('minor'));
  if (categoryId === 'queen') return themes.some((t) => t.includes('queen'));
  return true;
}

function lichessThemeForSelection(mode, subModeId, endgameCategory) {
  if (mode !== 'woodpecker') return 'mix';
  if (subModeId === 'endgames') {
    if (endgameCategory === 'pawn') return 'pawnEndgame';
    if (endgameCategory === 'rook') return 'rookEndgame';
    if (endgameCategory === 'minor') return 'minorEndgame';
    if (endgameCategory === 'queen') return 'queenEndgame';
    return 'endgame';
  }
  return 'mix';
}

function initialPuzzlePoolState(mode, subMode) {
  if (mode !== 'puzzles' && mode !== 'woodpecker') {
    return { positions: [], theme: null, themed: false };
  }
  const saved = readWoodpeckerPool();
  if (saved.length) return { positions: saved, theme: null, themed: false };
  const theme = lichessThemeForSelection(mode, subMode || 'all', 'all');
  const count = mode === 'woodpecker' ? 24 : 30;
  try {
    const data = queryOfflinePuzzleDatabase({ count, theme });
    const positions = normalizePublicWoodpeckerPuzzles(data.puzzles).slice(0, count);
    return {
      positions,
      theme,
      themed: mode === 'woodpecker' && Boolean(subMode) && subMode !== 'all'
    };
  } catch (_error) {
    return { positions: [], theme, themed: false };
  }
}

function dedupeByPuzzleKey(items) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const key = String(item?.puzzleKey || item?.prevFen || '');
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function readWoodpeckerCycleTimes() {
  try {
    const raw = JSON.parse(localStorage.getItem(WOODPECKER_CYCLES_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((item) => item && Number.isFinite(Number(item.avgSeconds))) : [];
  } catch (_error) {
    return [];
  }
}

function saveWoodpeckerCycleTimes(entries) {
  try {
    localStorage.setItem(WOODPECKER_CYCLES_KEY, JSON.stringify(entries.slice(-5)));
  } catch (_error) {
    // Ignore storage quota errors in restricted environments.
  }
}

function primaryThemeLabel(themes = []) {
  const list = Array.isArray(themes) ? themes : [];
  const first = list.find((t) => t && t !== 'clubPlayer' && t !== 'middlegame' && t !== 'endgame') || list[0] || 'Tactics';
  return String(first)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase());
}

function tierForRating(rating) {
  const r = Number(rating);
  if (!Number.isFinite(r) || r <= 0) return 'Club Player';
  if (r < 1100) return 'Beginner';
  if (r < 1500) return 'Club Player';
  if (r < 1900) return 'Tournament';
  return 'Master';
}

export function PuzzleTrainingPage({ mode: modeProp, initialSubMode = 'all', embedded = false, library, progress, ratingView, aiSettings, onAIFeatureRequest, onOpenSettings, onAttempt, onPuzzleComplete, onAnalysePuzzle, onWoodpeckerCycle, onReview }) {
  const legacyMode = resolveLegacyMode(modeProp, initialSubMode);
  const [hubMode, setHubMode] = useState(() => (embedded ? legacyMode : (readHubModeFromUrl() || legacyMode)));
  const mode = embedded ? legacyMode : (hubMode || legacyMode);
  const isHubMode = HUB_INTERNAL_MODES.has(mode);
  const activeHubId = INTERNAL_TO_HUB_MODE[mode] || 'tactics';
  const ratingTitle = trainingRatingTooltip(progress);
  const [woodpeckerSubMode, setWoodpeckerSubMode] = useState(initialSubMode || 'all');
  const [endgameCategory, setEndgameCategory] = useState('all');
  useEffect(() => {
    setWoodpeckerSubMode(initialSubMode || 'all');
    if (initialSubMode !== 'endgames') setEndgameCategory('all');
  }, [initialSubMode, mode]);
  useEffect(() => {
    if (embedded) return undefined;
    const syncModeFromUrl = () => {
      setHubMode(readHubModeFromUrl() || resolveLegacyMode(modeProp, initialSubMode));
    };
    syncModeFromUrl();
    window.addEventListener('popstate', syncModeFromUrl);
    return () => window.removeEventListener('popstate', syncModeFromUrl);
  }, [embedded, modeProp, initialSubMode]);
  const changeHubMode = (nextHubId) => {
    const nextMode = HUB_MODE_TO_INTERNAL[nextHubId];
    if (!nextMode) return;
    setHubMode(nextMode);
    writeHubModeToUrl(nextHubId);
  };
  const [initialPoolState] = useState(() => initialPuzzlePoolState(mode, initialSubMode || 'all'));
  const [publicPool, setPublicPool] = useState(() => initialPoolState.positions);
  const [poolSource, setPoolSource] = useState(() => (initialPoolState.positions.length ? 'offline' : null));
  const [puzzleSource, setPuzzleSource] = useState('offline'); // 'offline' (bundled 1,521 Lichess CC0 DB) | 'online' (live 6.15M Lichess CC0 DB)
  const [themedPools, setThemedPools] = useState(() => {
    if (!initialPoolState.themed || !initialPoolState.positions.length || !initialPoolState.theme) return {};
    return { [`offline:${initialPoolState.theme}`]: initialPoolState.positions };
  });
  const [publicPoolStatus, setPublicPoolStatus] = useState('');
  const [poolError, setPoolError] = useState('');
  const [poolLoading, setPoolLoading] = useState(false);
  const [poolRefresh, setPoolRefresh] = useState(0);
  const requestedPoolRefresh = useRef(0);
  const [woodpeckerCycles, setWoodpeckerCycles] = useState(readWoodpeckerCycleTimes);
  const [cycleSolveTimes, setCycleSolveTimes] = useState([]);
  useEffect(() => { saveWoodpeckerCycleTimes(woodpeckerCycles); }, [woodpeckerCycles]);

  const activeLichessTheme = lichessThemeForSelection(mode, woodpeckerSubMode, endgameCategory);

  const candidates = useMemo(() => {
    if (mode === 'mate' || mode === 'quiet' || mode === 'storm') return [];
    if (mode === 'puzzles') {
      return publicPool.length ? [...publicPool] : [];
    }
    if (mode === 'woodpecker') {
      const poolKey = `${puzzleSource}:${activeLichessTheme}`;
      const onlineThemed = themedPools[poolKey] || [];
      const basePool = publicPool;
      const databasePool = dedupeByPuzzleKey([...onlineThemed, ...basePool]);
      if (woodpeckerSubMode === 'endgames') {
        return databasePool.filter((item) => (
          matchesWoodpeckerSubMode(item, 'endgames') && matchesEndgameCategory(item, endgameCategory)
        ));
      }
      if (woodpeckerSubMode === 'quiet') {
        return databasePool.filter((item) => matchesWoodpeckerSubMode(item, 'quiet'));
      }
      return databasePool.filter((item) => matchesWoodpeckerSubMode(item, woodpeckerSubMode));
    }
    return [...STARTER_BLUNDER_SHIELD];
  }, [
    activeLichessTheme,
    endgameCategory,
    mode,
    poolRefresh,
    poolSource,
    publicPool,
    puzzleSource,
    themedPools,
    woodpeckerSubMode
  ]);

  useEffect(() => {
    if (mode !== 'puzzles' && mode !== 'woodpecker') return undefined;
    const refreshing = poolRefresh !== requestedPoolRefresh.current;
    const isThemedSubMode = mode === 'woodpecker' && woodpeckerSubMode !== 'all';
    const poolKey = `${puzzleSource}:${activeLichessTheme}`;
    const existingThemed = themedPools[poolKey] || [];

    if (!refreshing && isThemedSubMode && existingThemed.length > 0) {
      setPublicPoolStatus(
        puzzleSource === 'offline'
          ? `Offline database ready (${existingThemed.length} ${activeLichessTheme} puzzles loaded · ${OFFLINE_PUZZLE_CATALOG_SIZE.toLocaleString()} total).`
          : `Online database (${existingThemed.length} ${activeLichessTheme} puzzles loaded).`
      );
      return undefined;
    }

    // Preserve the active saved puzzle set when returning from /analysis so the
    // background-advanced puzzle appears immediately without overwriting the pool.
    if (!refreshing && !isThemedSubMode && puzzleSource === 'offline' && poolSource === 'offline' && publicPool.length > 0) {
      setPublicPoolStatus(`Offline database · ${publicPool.length} of ${OFFLINE_PUZZLE_CATALOG_SIZE.toLocaleString()} verified puzzles ready`);
      return undefined;
    }
    if (!refreshing && !isThemedSubMode && puzzleSource === 'online' && poolSource === 'online' && publicPool.length > 0) {
      setPublicPoolStatus(`Online database · ${publicPool.length} verified puzzles ready`);
      return undefined;
    }

    requestedPoolRefresh.current = poolRefresh;
    const controller = new AbortController();
    setPoolLoading(true);
    setPoolError('');
    setPublicPoolStatus(
      puzzleSource === 'offline'
        ? `Loading from the offline database (${OFFLINE_PUZZLE_CATALOG_SIZE.toLocaleString()} puzzles)…`
        : `Loading a fresh ${activeLichessTheme} set from the online database…`
    );
    const targetCount = mode === 'woodpecker' ? 24 : 30;
    const loader = puzzleSource === 'offline'
      ? fetchOfflinePuzzles(targetCount, { theme: activeLichessTheme, signal: controller.signal })
      : fetchPublicPuzzles(targetCount, { theme: activeLichessTheme, source: 'online', signal: controller.signal });

    loader
      .then((data) => {
        if (controller.signal.aborted) return;
        const normalized = normalizePublicWoodpeckerPuzzles(data.puzzles);
        if (!normalized.length) throw new Error('The Lichess puzzle database returned no playable positions.');
        const positions = normalized.slice(0, targetCount);
        const totalAvail = Number(data?.totalMatching || data?.catalogSize || positions.length);
        const isOfflineSource = data?.mode === 'offline' || puzzleSource === 'offline';
        if (isThemedSubMode) {
          setThemedPools((prev) => ({ ...prev, [poolKey]: positions }));
          setPublicPoolStatus(
            isOfflineSource
              ? `Offline database · ${positions.length} loaded (${totalAvail.toLocaleString()} matching)`
              : `Online database · ${positions.length} fresh ${activeLichessTheme} puzzles`
          );
        } else {
          saveWoodpeckerPool(positions);
          setPublicPool(positions);
          setPoolSource(isOfflineSource ? 'offline' : 'online');
          setPublicPoolStatus(
            isOfflineSource
              ? `Offline database · ${positions.length} of ${totalAvail.toLocaleString()} verified puzzles`
              : `Online database · ${positions.length} new puzzles ready`
          );
        }
        setPoolError('');
      })
      .catch((error) => {
        if (error?.name === 'AbortError' || controller.signal.aborted) return;
        const sourceLabel = puzzleSource === 'online' ? 'Online' : 'Offline';
        const message = `Could not load the ${sourceLabel} puzzle database right now. Check your connection and try again.`;
        setPoolError(message);
        if (isThemedSubMode) {
          setPublicPoolStatus(message);
        } else if (publicPool.length && poolSource && poolSource !== puzzleSource) {
          setPublicPoolStatus(`Could not switch to ${sourceLabel} database. Showing ${publicPool.length} ${poolSource} puzzles.`);
          setPuzzleSource(poolSource);
        } else if (publicPool.length) {
          setPublicPoolStatus(`Could not fetch a new database set. Showing ${publicPool.length} active puzzles.`);
        } else {
          setPublicPoolStatus(message);
        }
      })
      .finally(() => { if (!controller.signal.aborted) setPoolLoading(false); });
    return () => { controller.abort(); setPoolLoading(false); };
  }, [activeLichessTheme, mode, poolRefresh, puzzleSource, woodpeckerSubMode]);

  const labels = {
    puzzles: ['Puzzles'],
    woodpecker: ['Woodpecker Sprints'],
    shield: ['Blunder Fix']
  };

  const cursorKey = puzzleCursorKey(mode, woodpeckerSubMode, endgameCategory);
  const [index, setIndex] = useState(() => resolveInitialPuzzleIndex(candidates, readPuzzleCursor(cursorKey)));
  useEffect(() => {
    const saved = readPuzzleCursor(cursorKey);
    setIndex(resolveInitialPuzzleIndex(candidates, saved));
  }, [cursorKey, mode, woodpeckerSubMode, endgameCategory]);
  // Ensure that if a freshly loaded pool happens to place the previously analyzed
  // puzzle at the current index, we still advance to a new puzzle.
  useEffect(() => {
    const saved = readPuzzleCursor(cursorKey);
    if (!saved?.skipPuzzleKey || candidates.length <= 1) return;
    const currentItem = candidates[Math.min(index, candidates.length - 1)];
    if (currentItem?.puzzleKey === saved.skipPuzzleKey) {
      const resolved = resolveInitialPuzzleIndex(candidates, saved);
      if (resolved !== index) setIndex(resolved);
    }
  }, [candidates, cursorKey, index]);
  const [cycle, setCycle] = useState(progress.woodpeckerCycle || 1);
  const [feedback, setFeedback] = useState('');
  const [chosenShieldKind, setChosenShieldKind] = useState('');
  const [ratingGain, setRatingGain] = useState(0);
  const [cycleComplete, setCycleComplete] = useState(mode === 'woodpecker' && Boolean(progress.woodpeckerComplete));
  const [analysisPosition, setAnalysisPosition] = useState(null);
  const [analysisEvaluation, setAnalysisEvaluation] = useState(null);
  const [analysisMoves, setAnalysisMoves] = useState([]);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [analysisTimeline, setAnalysisTimeline] = useState(null);
  const [boardRevision, setBoardRevision] = useState(0);
  const [shieldLine, setShieldLine] = useState(null);
  const [shieldRefutation, setShieldRefutation] = useState(null);
  const [shieldLineLoading, setShieldLineLoading] = useState(false);
  const shieldLineTimer = useRef(null);
  const shieldRefutationController = useRef(null);
  const analysisRequestId = useRef(0);
  const analysisController = useRef(null);
  const startedAt = useRef(Date.now());
  const safeIndex = candidates.length ? Math.min(index, candidates.length - 1) : 0;
  const current = candidates[safeIndex];
  const currentKey = current?.puzzleKey;
  const usesSequenceSolver = ['puzzles', 'woodpecker'].includes(mode);
  const bestMoveLabel = sanForUci(current?.prevFen, current?.answerUci) || current?.classification?.bestMove || current?.answerUci;

  // Deterministic order per puzzleKey so the two choices never jump mid-render.
  const shieldChoices = useMemo(() => {
    if (!current || mode !== 'shield') return [];
    let hash = 0;
    const keyStr = String(current.puzzleKey || '');
    for (let i = 0; i < keyStr.length; i += 1) hash = (hash * 31 + keyStr.charCodeAt(i)) % 997;
    const list = [
      { kind: 'blunder', san: current.san, uci: current.uci },
      { kind: 'good', san: bestMoveLabel, uci: current.answerUci }
    ];
    return hash % 2 === 0 ? list : [list[1], list[0]];
  }, [bestMoveLabel, current, mode]);

  const currentCycleAverage = useMemo(() => {
    if (cycleSolveTimes.length) {
      return cycleSolveTimes.reduce((sum, s) => sum + s, 0) / cycleSolveTimes.length;
    }
    if (woodpeckerCycles.length) {
      return Number(woodpeckerCycles[woodpeckerCycles.length - 1].avgSeconds) || 0;
    }
    const woodpeckerTimes = (progress.solveTimes || []).filter((item) => item.mode === 'woodpecker');
    if (woodpeckerTimes.length) {
      const recent = woodpeckerTimes.slice(-6);
      return recent.reduce((sum, item) => sum + Number(item.seconds || 0), 0) / recent.length;
    }
    return 0;
  }, [cycleSolveTimes, woodpeckerCycles, progress.solveTimes]);

  const abortPuzzleRequests = () => {
    analysisController.current?.abort();
    analysisController.current = null;
  };

  useEffect(() => () => {
    abortPuzzleRequests();
    if (shieldLineTimer.current) window.clearInterval(shieldLineTimer.current);
    shieldRefutationController.current?.abort();
  }, []);

  useEffect(() => {
    analysisRequestId.current += 1;
    abortPuzzleRequests();
    if (shieldLineTimer.current) { window.clearInterval(shieldLineTimer.current); shieldLineTimer.current = null; }
    shieldRefutationController.current?.abort();
    shieldRefutationController.current = null;
    startedAt.current = Date.now();
    setFeedback(''); setChosenShieldKind(''); setRatingGain(0);
    setShieldLine(null); setShieldRefutation(null); setShieldLineLoading(false);
    setAnalysisPosition(null); setAnalysisEvaluation(null); setAnalysisMoves([]); setAnalysisLoading(false); setAnalysisError('');
    setAnalysisTimeline(null);
  }, [currentKey, safeIndex]);

  const evaluateAnalysisPosition = async (fen) => {
    analysisController.current?.abort();
    const controller = new AbortController();
    analysisController.current = controller;
    const requestId = ++analysisRequestId.current;
    setAnalysisLoading(true);
    setAnalysisError('');
    setAnalysisEvaluation(null);
    let lastPublish = 0;
    const receiveEvent = (event, data) => {
      if (requestId !== analysisRequestId.current) return;
      const now = Date.now();
      if (event !== 'complete' && now - lastPublish < 120) return;
      lastPublish = now;
      setAnalysisEvaluation(data);
    };
    try {
      await streamAnalysis(fen, { depth: 18, signal: controller.signal, onEvent: receiveEvent });
    } catch (error) {
      if (error.name !== 'AbortError' && requestId === analysisRequestId.current) setAnalysisError(error.message);
    } finally {
      if (requestId === analysisRequestId.current) {
        setAnalysisLoading(false);
        if (analysisController.current === controller) analysisController.current = null;
      }
    }
  };

  const beginSolutionAnalysis = (fen, san, move) => {
    setAnalysisPosition({ puzzleKey: currentKey, fen });
    setAnalysisMoves([san]);
    setAnalysisEvaluation(null);
    if (move) setAnalysisTimeline({ puzzleKey: currentKey, move: { id: `${Date.now()}-${move.from}-${move.to}`, from: move.from, to: move.to } });
    evaluateAnalysisPosition(fen);
  };

  const complete = (candidate, safe = true) => {
    const elapsed = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000));
    playPuzzleResultFeedback(safe);
    setRatingGain(safe && !progress.solved?.[candidate.puzzleKey] ? 12 : 0);
    onAttempt(candidate, safe, elapsed, mode);
    setFeedback(safe ? 'correct' : 'incorrect');
  };

  const stopShieldLine = () => {
    if (shieldLineTimer.current) {
      window.clearInterval(shieldLineTimer.current);
      shieldLineTimer.current = null;
    }
  };

  const startShieldLine = (steps) => {
    stopShieldLine();
    if (!Array.isArray(steps) || !steps.length) return;
    setShieldLine({ puzzleKey: currentKey, steps, index: 0 });
    if (steps.length <= 1) return;
    let nextIndex = 1;
    shieldLineTimer.current = window.setInterval(() => {
      if (nextIndex >= steps.length) {
        stopShieldLine();
        return;
      }
      const index = nextIndex;
      nextIndex += 1;
      setShieldLine((prev) => (prev && prev.puzzleKey === currentKey ? { ...prev, index } : prev));
      if (nextIndex >= steps.length) stopShieldLine();
    }, 700);
  };

  const resetShieldLine = () => {
    stopShieldLine();
    shieldRefutationController.current?.abort();
    shieldRefutationController.current = null;
    setShieldLine(null);
    setShieldRefutation(null);
    setShieldLineLoading(false);
  };

  const chooseShieldMove = (kind) => {
    if (!current || feedback) return;
    resetShieldLine();
    setChosenShieldKind(kind);
    if (kind === 'good') {
      const position = new Chess(current.prevFen);
      const move = position.move({ from: current.answerUci.slice(0, 2), to: current.answerUci.slice(2, 4), ...(current.answerUci[4] ? { promotion: current.answerUci[4] } : {}) });
      complete(current);
      if (move) beginSolutionAnalysis(position.fen(), move.san, move);
    } else {
      playPuzzleResultFeedback(false);
      onAttempt(current, false, 0, mode);
      setFeedback('unsafe');
    }
  };

  const nextPosition = () => {
    if (!candidates.length) return;
    if (mode === 'woodpecker' && safeIndex >= candidates.length - 1) {
      // Record this cycle's average solve time and repeat the EXACT same set for Cycles 1–5
      const avg = cycleSolveTimes.length
        ? Number((cycleSolveTimes.reduce((sum, s) => sum + s, 0) / cycleSolveTimes.length).toFixed(1))
        : Number(currentCycleAverage.toFixed(1)) || 0;
      if (avg > 0) {
        setWoodpeckerCycles((prev) => {
          const filtered = prev.filter((item) => item.cycle !== cycle);
          return [...filtered, { cycle, avgSeconds: avg, count: candidates.length }].sort((a, b) => a.cycle - b.cycle);
        });
      }
      setCycleSolveTimes([]);
      if (cycle >= 5) {
        setCycleComplete(true);
        onWoodpeckerCycle?.(5, true);
        return;
      }
      const nextCycle = cycle + 1;
      setCycle(nextCycle);
      onWoodpeckerCycle?.(nextCycle, false);
      savePuzzleCursor(cursorKey, { index: 0, skipPuzzleKey: current?.puzzleKey || '' });
      setIndex(0);
    } else {
      const nextIdx = (safeIndex + 1) % candidates.length;
      savePuzzleCursor(cursorKey, { index: nextIdx, skipPuzzleKey: current?.puzzleKey || '' });
      setIndex(nextIdx);
    }
    resetShieldLine();
    setFeedback(''); setChosenShieldKind('');
  };

  const seeWhyOnBoard = async () => {
    if (!current || !feedback) return;
    if (shieldLine?.puzzleKey === currentKey) {
      startShieldLine(shieldLine.steps);
      return;
    }
    if (feedback === 'correct') {
      const pv = Array.isArray(current.classification?.sfPvUci) && current.classification.sfPvUci.length
        ? current.classification.sfPvUci
        : [current.answerUci, ...(Array.isArray(analysisEvaluation?.pv) ? analysisEvaluation.pv : [])];
      const steps = buildLinePreview(current.prevFen, pv, 8);
      if (steps.length) startShieldLine(steps);
      return;
    }
    shieldRefutationController.current?.abort();
    const controller = new AbortController();
    shieldRefutationController.current = controller;
    setShieldLineLoading(true);
    try {
      const afterBlunder = new Chess(current.prevFen);
      const played = afterBlunder.move({
        from: current.uci.slice(0, 2),
        to: current.uci.slice(2, 4),
        ...(current.uci[4] ? { promotion: current.uci[4] } : {})
      });
      if (!played) throw new Error('Could not replay the move.');
      const data = await analyzePosition(afterBlunder.fen(), { depth: 14, signal: controller.signal });
      if (controller.signal.aborted) return;
      const pv = Array.isArray(data?.pv) && data.pv.length ? data.pv : (data?.bestMoveUci ? [data.bestMoveUci] : []);
      const consequence = describeConsequence({
        fenBefore: current.prevFen,
        playedUci: current.uci,
        playedSan: current.san,
        pvUci: pv,
        playerColor: current.color,
        dropCp: current.classification?.gapCp,
        beforeCp: current.classification?.beforeCp,
        afterCp: current.classification?.afterCp,
        score: data?.score || null
      });
      setShieldRefutation({ puzzleKey: currentKey, text: consequence.text });
      const steps = buildLinePreview(current.prevFen, [current.uci, ...pv], 8);
      if (steps.length) startShieldLine(steps);
    } catch (error) {
      if (error?.name === 'AbortError' || controller.signal.aborted) return;
      const steps = buildLinePreview(current.prevFen, [current.uci], 2);
      if (steps.length) startShieldLine(steps);
    } finally {
      if (!controller.signal.aborted) setShieldLineLoading(false);
    }
  };

  const handleAnalyseFromPuzzle = (record) => {
    // Simultaneously advance to the next puzzle in the background and persist the
    // cursor so returning to the puzzles page always presents a brand-new puzzle.
    const nextCursor = advanceCursorAfterAnalysis(candidates, safeIndex, record?.puzzleKey || current?.puzzleKey || '');
    savePuzzleCursor(cursorKey, nextCursor);
    nextPosition();
    const returnTarget = mode === 'woodpecker' && woodpeckerSubMode === 'endgames' ? 'endgames' : mode;
    onAnalysePuzzle?.({ ...record, returnTo: returnTarget });
  };

  const restartCycle = () => {
    clearPuzzleCursor(cursorKey);
    setIndex(0); setCycle(1); setCycleComplete(false); setCycleSolveTimes([]); setWoodpeckerCycles([]);
    resetShieldLine();
    setFeedback(''); setChosenShieldKind('');
    onWoodpeckerCycle?.(1, false);
  };

  const refreshPublicPositions = () => {
    clearPuzzleCursor(cursorKey);
    setIndex(0); resetShieldLine(); setFeedback(''); setChosenShieldKind('');
    setPoolError('');
    if (mode === 'woodpecker') {
      setCycle(1);
      setCycleComplete(false);
      setCycleSolveTimes([]);
      setWoodpeckerCycles([]);
      setThemedPools({});
      setPublicPool([]);
      setPoolSource(null);
      onWoodpeckerCycle?.(1, false);
    }
    setPoolRefresh((value) => value + 1);
  };

  const changePuzzleSource = (nextSource) => {
    if (!nextSource || nextSource === puzzleSource) return;
    setPuzzleSource(nextSource);
    setIndex(0);
    setPoolError('');
  };

  const pageTitle = mode === 'puzzles'
    ? 'Tactics'
    : mode === 'woodpecker'
      ? 'Woodpecker'
      : mode === 'mate'
        ? 'Mate Drill'
        : mode === 'quiet'
          ? 'Quiet Moves'
          : mode === 'storm'
            ? 'Intuition Storm'
            : 'Blunder Fix';

  const activeShieldStep = shieldLine && shieldLine.puzzleKey === currentKey
    ? shieldLine.steps[shieldLine.index] || null
    : null;
  const nextShieldStep = shieldLine && shieldLine.puzzleKey === currentKey
    ? shieldLine.steps[shieldLine.index + 1] || null
    : null;
  const displayedFen = activeShieldStep
    ? activeShieldStep.fenAfter
    : (analysisPosition && analysisPosition.puzzleKey === currentKey ? analysisPosition.fen : current?.prevFen);

  const bestReplyLabel = feedback === 'correct' && analysisPosition && analysisPosition.puzzleKey === currentKey
    ? sanForUci(analysisPosition.fen, analysisEvaluation?.bestMoveUci)
    : '';
  const bestLine = [bestMoveLabel, bestReplyLabel].filter(Boolean).join(' ');

  const shieldVerdict = useMemo(() => {
    if (!current) {
      return { heading: 'Choose the safe move', reason: 'Two moves from a real game. One is a blunder; one is the best move. Choose the safe move.', severity: '' };
    }
    const cls = current.classification || {};
    const gap = Number(cls.gapCp);
    const drop = Number.isFinite(gap)
      ? gap
      : evalDropForPlayer({ beforeCp: cls.beforeCp, afterCp: cls.afterCp, playerColor: current.color });
    if (feedback === 'correct') {
      return {
        heading: `Good eye — ${bestMoveLabel}`,
        reason: `${describeSafeMove({ san: bestMoveLabel, safeEvalCp: cls.safeEvalCp ?? cls.beforeCp, playerColor: current.color })}.`,
        severity: 'safe'
      };
    }
    if (feedback === 'unsafe') {
      const severity = classifyEvalDrop(drop);
      const refutationText = shieldRefutation?.puzzleKey === currentKey ? shieldRefutation.text : '';
      const consequence = refutationText || describeEvalDrop({
        dropCp: drop,
        beforeCp: cls.beforeCp,
        afterCp: cls.afterCp,
        playerColor: current.color
      });
      return {
        heading: `${severityLabel(severity)} — ${current.san}`,
        reason: `${current.san} ${consequence}. ${bestMoveLabel} was the safe move.`,
        severity
      };
    }
    return {
      heading: 'Choose the safe move',
      reason: 'Two moves from a real game. One is a blunder; one is the best move. Choose the safe move.',
      severity: ''
    };
  }, [bestMoveLabel, current, currentKey, feedback, shieldRefutation]);
  const shieldSource = current ? formatSourceAttribution(current) : { label: '', caption: '', url: '' };

  const openShieldAnalysis = () => {
    if (!current) return;
    const solutionUci = Array.isArray(current.classification?.sfPvUci) && current.classification.sfPvUci.length
      ? current.classification.sfPvUci
      : [current.answerUci];
    const solutionLine = buildLinePreview(current.prevFen, solutionUci, 10);
    const solutionSan = solutionLine.map((step) => step.san);
    const playedMove = feedback === 'unsafe'
      ? { san: current.san, uci: current.uci, color: current.color }
      : { san: bestMoveLabel, uci: current.answerUci, color: current.color };
    const record = {
      id: `${current.puzzleKey}-shield-${Date.now().toString(36)}`,
      puzzleKey: current.puzzleKey,
      title: `Puzzle ${current.sourceId || current.puzzleId || current.puzzleKey}`,
      source: current.source || 'Puzzle',
      sourceId: current.sourceId || current.puzzleId || current.puzzleKey,
      sourceKey: current.sourceKey || current.puzzleKey,
      themes: current.themes || [],
      rating: current.rating || null,
      mode: 'shield',
      index: safeIndex,
      total: candidates.length,
      prevFen: current.prevFen,
      orientation: current.color === 'b' ? 'b' : 'w',
      solution: solutionUci,
      solutionLine,
      solutionSan,
      playedLine: [playedMove],
      yourLine: [playedMove],
      coachSummary: { headline: shieldVerdict.heading, detail: shieldVerdict.reason },
      solved: feedback === 'correct',
      reason: feedback === 'correct' ? 'safe-move' : 'blunder',
      hintsUsed: 0,
      seconds: Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)),
      ratingBefore: Number(current.rating) || 0,
      ratingChange: ratingGain,
      ratingAfter: (Number(current.rating) || 0) + ratingGain,
      completedAt: new Date().toISOString(),
      returnTo: 'shield'
    };
    onAnalysePuzzle?.(record);
  };

  const solvedInSet = candidates.filter((candidate) => progress.solved?.[candidate.puzzleKey]).length;
  const woodpeckerSolvedInCycle = Math.min(candidates.length, cycleSolveTimes.length);
  const woodpeckerProgressPct = candidates.length
    ? Math.min(100, (woodpeckerSolvedInCycle / candidates.length) * 100)
    : 0;

  const HeadingTag = embedded ? 'h2' : 'h1';
  const headerEyebrow = mode === 'puzzles'
    ? 'Puzzles · Tactics'
    : mode === 'woodpecker'
      ? 'Puzzles · Woodpecker'
      : mode === 'mate'
        ? 'Puzzles · Mate Drill'
        : mode === 'quiet'
          ? 'Puzzles · Quiet Moves'
          : mode === 'storm'
            ? 'Puzzles · Intuition Storm'
            : 'Puzzles · Blunder Fix';
  const headerActions = mode === 'puzzles' ? (
    <div className="opening-header-kpis" title={ratingTitle}>
      <MetricTile inset label="Training Elo" value={progress.rating} tone="accent" />
      <MetricTile inset label="In this set" value={`${solvedInSet}/${candidates.length}`} />
    </div>
  ) : null;
  const filterControls = (
    <>
      {mode === 'puzzles' && (
        <FilterBar
          segmentTestId="puzzle-source-toggle"
          segmentLabel="Puzzle database source"
          segments={[
            { id: 'offline', label: 'Offline DB (1,521)', testId: 'puzzle-source-offline' },
            { id: 'online', label: 'Online DB (6.15M)', testId: 'puzzle-source-online' }
          ]}
          activeSegment={puzzleSource}
          onSegmentChange={changePuzzleSource}
          actions={
            <>
              <span className="occ-bento-card-meta public-puzzle-status" role="status">{publicPoolStatus}</span>
              <button type="button" className="ghost compact" disabled={poolLoading} onClick={refreshPublicPositions}>
                <RefreshCw size={13} aria-hidden="true" /> {poolLoading ? 'Loading…' : 'New set'}
              </button>
            </>
          }
        />
      )}
    </>
  );
  const RootTag = embedded ? 'div' : BoardPageLayout;
  const rootProps = embedded
    ? { className: 'occ-embedded-drills puzzle-page' }
    : {
        className: `puzzle-layout puzzle-page puzzle-mode-${mode}${isHubMode ? ' puzzle-hub-page' : ''}`,
        eyebrow: headerEyebrow,
        title: pageTitle,
        actions: headerActions
      };

  return (
    <RootTag {...rootProps}>
      {!embedded && isHubMode && (
        <PuzzleHubTabs activeId={activeHubId} onChange={changeHubMode} />
      )}

      {(mode === 'puzzles' || mode === 'woodpecker') && (
        <div className="puzzle-mobile-hud" data-testid="puzzle-mobile-hud">
          <div className="puzzle-mobile-hud-left">
            <strong>{compactPuzzleModeLabel(mode)}</strong>
            <span className="puzzle-mobile-hud-meta">
              {mode === 'puzzles'
                ? `${progress.rating} Elo · ${solvedInSet}/${candidates.length}`
                : `Cycle ${cycle}/5 · ${safeIndex + 1}/${candidates.length}`}
            </span>
          </div>
          <div className="puzzle-mobile-hud-actions">
            <button
              type="button"
              className={`puzzle-mobile-source${puzzleSource === 'online' ? ' is-online' : ''}`}
              data-testid="puzzle-mobile-source-toggle"
              aria-pressed={puzzleSource === 'online'}
              onClick={() => changePuzzleSource(puzzleSource === 'offline' ? 'online' : 'offline')}
            >
              {puzzleSource === 'offline' ? 'Offline 1.5k' : 'Online 6.15M'}
            </button>
            <button
              type="button"
              className="puzzle-mobile-refresh"
              disabled={poolLoading}
              onClick={refreshPublicPositions}
            >
              <RefreshCw size={14} aria-hidden="true" />
              <span>{poolLoading ? 'Loading…' : 'New set'}</span>
            </button>
          </div>
        </div>
      )}

      {poolError && candidates.length > 0 && (
        <p className="error" role="alert" data-testid="puzzle-db-error">{poolError}</p>
      )}

      {mode !== 'woodpecker' && (mode === 'puzzles' || embedded) && (embedded ? (
        <RailSection
          compact
          className="training-hero"
          testId={`training-header-${mode}`}
          eyebrow={headerEyebrow}
          title={pageTitle}
          action={headerActions}
        >
          {filterControls}
        </RailSection>
      ) : (
        <div className="puzzle-controls" data-testid={`training-header-${mode}`}>
          {filterControls}
        </div>
      ))}

      {/* Woodpecker progress and sub-mode filters */}
      {mode === 'woodpecker' && (
        <RailSection
          compact
          className="woodpecker-v2"
          testId="woodpecker-summary"
          ariaLabel="Woodpecker cycle progress"
        >
          <div className="woodpecker-v2-top">
            <div className="woodpecker-v2-heading">
              {embedded && <HeadingTag className="occ-page-shell-title">{pageTitle}</HeadingTag>}
              <div className="woodpecker-v2-kicker">
                <strong className="is-amber">{primaryThemeLabel(current?.themes)}</strong>
                <span aria-hidden="true">·</span>
                <span>{tierForRating(current?.rating)}</span>
                <span aria-hidden="true">·</span>
                <span>Position {safeIndex + 1} / {candidates.length}</span>
              </div>
            </div>
            <div className="woodpecker-v2-actions">
              <span className="woodpecker-cycle-badge" data-testid="woodpecker-cycle-badge">Cycle {cycle} / 5</span>
              <div className="puzzle-source-toggle" role="group" data-segmented="true" aria-label="Puzzle database source" data-testid="woodpecker-source-toggle">
                <button
                  type="button"
                  className={puzzleSource === 'offline' ? 'primary compact' : 'secondary compact'}
                  aria-pressed={puzzleSource === 'offline'}
                  onClick={() => changePuzzleSource('offline')}
                >
                  Offline
                </button>
                <button
                  type="button"
                  className={puzzleSource === 'online' ? 'primary compact' : 'secondary compact'}
                  aria-pressed={puzzleSource === 'online'}
                  onClick={() => changePuzzleSource('online')}
                >
                  Online
                </button>
              </div>
              <button
                type="button"
                className="ghost compact woodpecker-new-set"
                data-testid="woodpecker-new-set"
                disabled={poolLoading}
                onClick={refreshPublicPositions}
                title="Load a new tactic set and restart at Cycle 1"
              >
                <RefreshCw size={13} aria-hidden="true" /> New set
              </button>
            </div>
          </div>

          <p className="woodpecker-explainer">
            Woodpecker repeats the same set for five cycles. Cycle 1 builds recognition; later cycles test how fast you recall each pattern.
          </p>

          <ol className="woodpecker-cycle-track" data-testid="woodpecker-cycle-track" aria-label="Woodpecker cycles 1 to 5">
            {[1, 2, 3, 4, 5].map((c) => {
              const saved = woodpeckerCycles.find((entry) => entry.cycle === c);
              const isCurrent = c === cycle;
              const liveAvg = isCurrent && cycleSolveTimes.length
                ? (cycleSolveTimes.reduce((sum, s) => sum + s, 0) / cycleSolveTimes.length).toFixed(1)
                : null;
              const stateLabel = saved ? `${saved.avgSeconds.toFixed(1)}s` : liveAvg ? `${liveAvg}s` : isCurrent ? 'Now' : 'Next';
              return (
                <li
                  key={c}
                  className={`woodpecker-cycle-step${isCurrent ? ' is-active' : ''}${saved ? ' is-done' : ''}`}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  <strong>Cycle {c}</strong>
                  <span>{stateLabel}</span>
                </li>
              );
            })}
          </ol>

          <div className="occ-metric-grid woodpecker-v2-metrics">
            <MetricTile
              inset
              label="Average Solve"
              value={
                <span data-testid="woodpecker-avg-solve">
                  {currentCycleAverage > 0 ? `${currentCycleAverage.toFixed(1)}s` : '—'}
                </span>
              }
              tone="mint"
            />
            <MetricTile
              inset
              label="Set Progress"
              value={`${woodpeckerSolvedInCycle} / ${candidates.length}`}
              sub={`${Math.round(woodpeckerProgressPct)}% of Cycle ${cycle}`}
            />
            <MetricTile
              inset
              label="Database"
              value={puzzleSource === 'offline' ? 'Offline' : 'Lichess'}
              sub={publicPoolStatus}
              title={publicPoolStatus}
            />
          </div>

          <div className="woodpecker-v2-bar" role="progressbar" aria-valuenow={Math.round(woodpeckerProgressPct)} aria-valuemin={0} aria-valuemax={100}>
            <i style={{ width: `${woodpeckerProgressPct}%` }} />
          </div>
        </RailSection>
      )}

      {mode === 'storm' ? (
        <IntuitionStorm embedded />
      ) : mode === 'mate' ? (
        <MateDrill onAttempt={onAttempt} />
      ) : mode === 'quiet' ? (
        <QuietMovesDrill onAttempt={onAttempt} />
      ) : current && !cycleComplete ? (
        usesSequenceSolver ? (
          <PuzzleSolver
            key={`${current.puzzleKey}-${safeIndex}-${cycle}`}
            puzzle={current}
            mode={mode}
            index={safeIndex}
            total={candidates.length}
            cycle={cycle}
            ratingBefore={progress.rating}
            autoAdvanceOnSolve={mode === 'woodpecker' && woodpeckerSubMode === 'mate'}
            onResult={(solved, seconds) => {
              if (mode === 'woodpecker' && Number.isFinite(Number(seconds))) {
                setCycleSolveTimes((prev) => [...prev, Math.max(0.5, Number(seconds))]);
              }
              const firstSolve = solved && !progress.solved?.[current.puzzleKey];
              onAttempt(current, solved, seconds, mode);
              return firstSolve ? 12 : 0;
            }}
            onComplete={(record) => {
              onPuzzleComplete?.(record);
              if (mode === 'woodpecker') onWoodpeckerCycle?.(cycle, false);
            }}
            onNext={nextPosition}
            onAnalysePuzzle={handleAnalyseFromPuzzle}
          />
        ) : (
          /* Upgraded Blunder Shield (Image 4) */
          <section className="shield-v2" key={`${current.puzzleKey}-${safeIndex}`} data-testid="training-session-shield">
            <div className="shield-v2-layout">
              <BoardFrame className="shield-v2-board">
                <Board
                  key={`${current.puzzleKey}-${safeIndex}-${boardRevision}`}
                  fen={displayedFen}
                  orientation={current.color === 'b' ? 'b' : 'w'}
                  timelineMove={activeShieldStep
                    ? { id: `shield-line-${shieldLine.index}-${activeShieldStep.uci}`, from: activeShieldStep.from, to: activeShieldStep.to }
                    : (analysisTimeline?.puzzleKey === currentKey ? analysisTimeline.move : null)}
                  bestMove={shieldLine && shieldLine.puzzleKey === currentKey
                    ? (nextShieldStep ? nextShieldStep.uci : null)
                    : (feedback === 'unsafe' ? current.answerUci : null)}
                />
              </BoardFrame>
              <div className="shield-v2-panel">
                <div className="shield-v2-meta">
                  <span className="shield-v2-turn" data-testid="shield-side-to-move">
                    {current.color === 'b' ? 'Black to move' : 'White to move'}
                  </span>
                  <span className="shield-v2-count" data-testid="shield-progress" aria-label={`Position ${safeIndex + 1} of ${candidates.length}`}>
                    {safeIndex + 1} / {candidates.length}
                  </span>
                  <span className="shield-v2-rating" data-testid="shield-rating">
                    Rating {Number(current.rating) || 1500}
                  </span>
                </div>

                <div className="shield-v2-choices" role="group" aria-label="Choose the safe move">
                  {shieldChoices.map((choice) => {
                    const isPicked = chosenShieldKind === choice.kind;
                    const isGood = choice.kind === 'good';
                    const stateClass = feedback
                      ? isGood
                        ? ' is-safe'
                        : isPicked
                          ? ' is-trap'
                          : ' is-muted'
                      : '';
                    return (
                      <button
                        key={choice.kind}
                        type="button"
                        data-testid={`shield-choice-${choice.kind}`}
                        className={`shield-v2-choice${stateClass}`}
                        disabled={Boolean(feedback)}
                        onClick={() => chooseShieldMove(choice.kind)}
                      >
                        <span className={`shield-v2-dot${stateClass}`} aria-hidden="true">
                          {feedback && isGood ? <Check size={14} /> : feedback && isPicked ? <X size={14} /> : null}
                        </span>
                        <strong>{choice.san}</strong>
                      </button>
                    );
                  })}
                </div>

                <div className={`shield-v2-prompt${feedback === 'correct' ? ' is-good' : feedback === 'unsafe' ? ' is-bad' : ''}`} role="status">
                  <span className="shield-v2-prompt-icon" aria-hidden="true">
                    {feedback === 'correct' ? <Check size={16} /> : feedback === 'unsafe' ? <X size={16} /> : <ShieldAlert size={16} />}
                  </span>
                  <div className="shield-v2-prompt-copy">
                    <span className="shield-v2-prompt-label" data-testid="shield-verdict">
                      {shieldVerdict.heading}
                    </span>
                    <p data-testid="shield-reason">{shieldVerdict.reason}</p>
                    {shieldLine && shieldLine.puzzleKey === currentKey && (
                      <p className="shield-v2-line" data-testid="shield-line">
                        {shieldLine.steps.map((step) => step.san).join(' ')}
                      </p>
                    )}
                  </div>
                </div>

                {feedback && (
                  <div className="shield-v2-actions">
                    {feedback === 'correct' && (
                      <span className="shield-v2-gain">
                        {ratingGain ? `+${ratingGain} Training Elo` : 'Trap dodged'}
                      </span>
                    )}
                    <div className="button-row">
                      <button
                        type="button"
                        className="secondary compact"
                        data-testid="shield-see-why"
                        disabled={shieldLineLoading}
                        onClick={seeWhyOnBoard}
                      >
                        {shieldLineLoading ? 'Checking…' : shieldLine?.puzzleKey === currentKey ? 'Replay line' : 'See why on board'}
                      </button>
                      <button
                        type="button"
                        className="secondary compact"
                        data-testid="shield-open-analysis"
                        onClick={openShieldAnalysis}
                      >
                        Open in Analysis
                      </button>
                      <ExplainMoreButton
                        compact
                        testId="explain-more-shield"
                        sheetTitle="Explain this position"
                        context={{
                          fen: current.prevFen,
                          playedMove: current.san,
                          bestMove: bestMoveLabel,
                          stockfishPv: bestLine,
                          opening: '',
                          title: shieldSource.label,
                          orientation: current.color
                        }}
                      />
                      {feedback === 'unsafe' && (
                        <button
                          type="button"
                          className="secondary compact"
                          data-testid="shield-try-again"
                          onClick={() => {
                            resetShieldLine();
                            setFeedback('');
                            setChosenShieldKind('');
                            setBoardRevision((r) => r + 1);
                          }}
                        >
                          Try again
                        </button>
                      )}
                      <button type="button" className="primary compact" onClick={nextPosition}>
                        Next dilemma →
                      </button>
                    </div>
                  </div>
                )}
                <div className="shield-v2-footer">
                  {shieldSource.url && externalLinksVisible() ? (
                    <a
                      className="shield-v2-source"
                      data-testid="shield-source"
                      href={shieldSource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {shieldSource.caption}
                    </a>
                  ) : (
                    <span className="shield-v2-source" data-testid="shield-source">{shieldSource.caption}</span>
                  )}
                </div>
              </div>
            </div>
          </section>
        )
      ) : cycleComplete ? (
        <EmptyState
          icon={Trophy}
          title="Woodpecker 5-cycle run complete"
          description={`Pattern speed across cycles: ${woodpeckerCycles.map((c) => `C${c.cycle} ${c.avgSeconds.toFixed(1)}s`).join(' → ') || 'recorded'}.`}
          actions={
            <button type="button" className="primary compact" onClick={refreshPublicPositions}>Start a fresh 5-cycle set</button>
          }
        />
      ) : (
        <EmptyState
          loading={Boolean((mode === 'puzzles' || mode === 'woodpecker') && poolLoading)}
          icon={Target}
          title={mode === 'puzzles' || mode === 'woodpecker'
            ? (poolLoading
              ? 'Loading puzzles…'
              : poolError
                ? 'Puzzle database unavailable'
                : 'No positions match this filter')
            : 'No positions yet'}
          description={mode === 'puzzles' || mode === 'woodpecker'
            ? (poolLoading
              ? 'Loading verified puzzles from the offline database.'
              : poolError || 'Try a fresh database set.')
            : 'Open Game Review to load fresh positions.'}
          actions={mode === 'puzzles' || mode === 'woodpecker' ? (
            <button type="button" className="primary compact" disabled={poolLoading} onClick={refreshPublicPositions}>
              {poolError ? 'Try again' : 'Load new set'}
            </button>
          ) : (
            <button type="button" className="primary compact" onClick={onReview}>Open Game Review</button>
          )}
        />
      )}

      {externalLinksVisible() && (
        <RailSection divided className="resources-card puzzles-external-card" testId="puzzles-external-card" ariaLabel="More puzzles on Lichess">
          <h3>More puzzles on Lichess</h3>
          {LICHESS_PUZZLE_LINKS.map((link) => <ExternalLichessLink key={link.path} path={link.path} label={link.label} />)}
        </RailSection>
      )}
    </RootTag>
  );
}
