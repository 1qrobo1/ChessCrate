import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowRight, CheckCircle2, FlipVertical, Grid, Lightbulb, Loader2, RefreshCw, Search, Sparkles, Wrench, X } from 'lucide-react';
import { Board } from './Board.jsx';
import { PlatformIcon } from './ui/PlatformIcon.jsx';
import {
  Badge,
  BoardFrame,
  BoardPageLayout,
  BoardWorkspace,
  EmptyState,
  FilterBar,
  MetricTile,
  RailSection,
  Sheet
} from './ui/Primitives.jsx';
import { STARTER_BLUNDER_FIX } from '../data/training-presets.js';
import { extractBlunderGridEntries } from '../utils/drill-engines.js';
import { formatPawns, formatSourceAttribution, pawnUnit } from '../utils/player-copy.js';
import {
  HEAT_FILES,
  HEAT_RANKS,
  blunderCpLoss,
  blunderSourceBadge,
  buildBlunderHeatmap,
  clampBlunderCpLoss,
  filterBlundersForPlayer,
  finiteNumber,
  resolveBestMoveSan,
  resolveBlunderSquares
} from '../utils/blunder-heatmap.js';
import { analyzePosition } from '../api/client.js';
import { backgroundReviewQueue, fetchRecentProviderGames } from '../state/background-review-queue.js';
import { DEMO_PROFILE_USERNAME, createOnboardingDemoGames } from '../data/demo-game.js';
import { toBoardColor } from '../utils/featured-side.js';
import {
  blunderRepeatIntervalLabel,
  classifyBlunderFixMove,
  isBlunderFixAccepted,
  makeBlunderPuzzleKey,
  readBlunderRepeat,
  recordBlunderRepeat,
  resolveBlunderRepeatEntry,
  saveBlunderRepeat
} from '../state/training.js';
import { playPuzzleResultFeedback } from '../utils/audio.js';
import { ExplainMoreButton } from './ui/ExplainMoreButton.jsx';
import { InlineFeedbackStrip } from './InlineFeedbackStrip.jsx';
import { ShareCardButton } from './ShareCardButton.jsx';
import { renderTrainingMilestoneCard } from '../utils/share-cards.js';
import {
  analysisPositionPath,
  navigateToPath,
  reviewGamePath,
  trainingDrillPath
} from './drill-handoffs.js';
import { clearMistakeDrillHandoff, readMistakeDrillHandoff } from '../state/analysis-board.js';
import { useUrlSearch, useUrlTab } from './hubs/useUrlTab.js';
import {
  clampQueueLimit,
  nextQueueStep,
  queueHiddenCount,
  QUEUE_PAGE_SIZE,
  visibleQueueItems
} from '../utils/queue-pagination.js';
import './hubs/hubs.css';
import './blunder-heatmap.css';

const HEAT_PAGE_SIZE = 48;

function normalizeStarterBlunders() {
  return STARTER_BLUNDER_FIX.map((blunder, index) => ({
    id: blunder.puzzleKey || `starter-${index}`,
    puzzleKey: blunder.puzzleKey || `starter-${index}`,
    puzzleId: blunder.puzzleId || blunder.sourceId || '',
    sourceUrl: blunder.sourceUrl || '',
    title: blunder.source || 'Starter Blunder',
    source: blunder.source || 'Starter Blunder',
    platform: 'starter',
    fen: blunder.prevFen,
    prevFen: blunder.prevFen,
    color: blunder.color === 'b' ? 'b' : 'w',
    moveNumber: blunder.moveNumber || 18,
    playedSan: blunder.san || '?',
    playedUci: blunder.uci || '',
    bestSan: resolveBestMoveSan(blunder.prevFen, blunder.classification?.bestMove, blunder.answerUci),
    bestUci: blunder.answerUci,
    answerUci: blunder.answerUci,
    type: blunder.classification?.type || 'blunder',
    evalDrop: Number(blunder.classification?.winDrop || 28),
    winDrop: finiteNumber(blunder.classification?.winDrop),
    centipawnLoss: finiteNumber(blunder.classification?.gapCp),
    beforeCp: finiteNumber(blunder.classification?.beforeCp),
    afterCp: finiteNumber(blunder.classification?.afterCp),
    themes: Array.isArray(blunder.themes) ? blunder.themes : []
  }));
}

function displayBlunderTitle(item) {
  if (!item) return '';
  return formatSourceAttribution({
    source: item.title || item.source || '',
    sourceId: item.puzzleId || item.sourceId || '',
    sourceUrl: item.sourceUrl || ''
  }).label;
}

function normalizeQueuedBlunders(list = []) {
  return (Array.isArray(list) ? list : []).map((blunder) => ({
    id: blunder.id,
    puzzleKey: blunder.id,
    white: blunder.gameMeta?.white || '',
    black: blunder.gameMeta?.black || '',
    title: `${blunder.gameMeta?.white || 'White'} vs ${blunder.gameMeta?.black || 'Black'}`,
    ...(blunder.gameMeta?.featuredSide ? { featuredSide: blunder.gameMeta.featuredSide } : {}),
    source: `${blunder.gameMeta?.provider === 'lichess' ? 'Lichess' : (blunder.gameMeta?.provider === 'demo' ? 'Demo' : 'Chess.com')} · Move ${blunder.moveNumber || 1}`,
    platform: blunder.gameMeta?.provider || 'local',
    fen: blunder.fen,
    prevFen: blunder.fen,
    color: blunder.playerColor || 'w',
    moveNumber: blunder.moveNumber || 1,
    playedSan: blunder.playedBlunderSan || blunder.playedBlunderUci || '?',
    playedUci: blunder.playedBlunderUci || '',
    bestSan: resolveBestMoveSan(blunder.fen, blunder.bestMoveSan, blunder.bestMoveUci),
    bestUci: blunder.bestMoveUci || '',
    answerUci: blunder.bestMoveUci || '',
    type: blunder.classificationType || 'blunder',
    evalDrop: Math.min(95, Math.round((Number(blunder.centipawnLoss) || 250) / 10)),
    centipawnLoss: finiteNumber(blunder.centipawnLoss),
    beforeCp: finiteNumber(blunder.evalBeforeCp),
    afterCp: finiteNumber(blunder.evalAfterCp),
    winDrop: finiteNumber(blunder.winDrop)
  }));
}

function handoffToGridItem(handoff) {
  if (!handoff?.fen) return null;
  const stamp = handoff.at || Date.now();
  const ply = Number(handoff.ply);
  const move = Number(handoff.moveNumber);
  const bestUci = String(handoff.bestMoveUci || '').toLowerCase();
  const bestSan = String(handoff.bestMoveSan || '');
  const canonicalKey = makeBlunderPuzzleKey(handoff.fen, handoff.playedUci);
  const key = canonicalKey || `review-handoff-${stamp}`;
  return {
    id: key,
    puzzleKey: key,
    title: handoff.title || handoff.source || 'Saved review',
    source: handoff.opening || handoff.title || 'Saved review',
    platform: 'review',
    fen: handoff.fen,
    prevFen: handoff.fen,
    color: handoff.color === 'b' ? 'b' : 'w',
    moveNumber: Number.isFinite(move) && move > 0 ? Math.floor(move) : (Number.isFinite(ply) && ply >= 0 ? Math.floor(ply / 2) + 1 : 1),
    playedSan: handoff.moveSan || handoff.playedSan || 'blunder',
    playedUci: handoff.playedUci || '',
    bestSan: resolveBestMoveSan(handoff.fen, bestSan, bestUci),
    bestUci,
    answerUci: bestUci,
    type: ['blunder', 'mistake', 'inaccuracy'].includes(handoff.classificationType) ? handoff.classificationType : 'mistake',
    evalDrop: Number(handoff.evalDrop) || 20,
    winDrop: finiteNumber(handoff.evalDrop),
    centipawnLoss: finiteNumber(handoff.centipawnLoss),
    beforeCp: finiteNumber(handoff.beforeCp),
    afterCp: finiteNumber(handoff.afterCp),
    themes: Array.isArray(handoff.themes) ? handoff.themes : [],
    motifs: Array.isArray(handoff.motifs) ? handoff.motifs : []
  };
}

function themeAliases(theme) {
  if (theme === 'critical') return ['blunder', 'mistake'];
  if (theme === 'tactics') return ['blunder', 'mistake', 'fork', 'pin', 'skewer', 'sacrifice', 'mate', 'discovered', 'hanging'];
  return [theme];
}

function queueStatusFor(item, repeatMap, now) {
  const entry = resolveBlunderRepeatEntry(repeatMap, item);
  if (!entry) return { label: 'New', className: 'is-new' };
  if (Number(entry.dueAt || 0) <= now) return { label: 'Due now', className: 'is-due' };
  if (Number(entry.box || 0) >= 3) return { label: 'Mastered', className: 'is-mastered' };
  return { label: `Review in ${blunderRepeatIntervalLabel(Number(entry.dueAt || 0) - now)}`, className: 'is-scheduled' };
}

export function BlunderFixHub({ library = [], games = [], connectedProfile = null, onNavigate, onLoadDemoGames = null }) {
  const [tab, setTab] = useUrlTab(['grid', 'queue'], 'grid');
  const [demoBusy, setDemoBusy] = useState(false);
  const [platform, setPlatform] = useState(() => (connectedProfile?.provider === 'chesscom' ? 'chesscom' : 'lichess'));
  const [username, setUsername] = useState(() => connectedProfile?.username || '');
  const [userEdited, setUserEdited] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [fetchedEntries, setFetchedEntries] = useState([]);
  const [queuedBlunders, setQueuedBlunders] = useState(() => backgroundReviewQueue.getBlunders());
  const [activeId, setActiveId] = useState(null);
  const [fixedMap, setFixedMap] = useState({});
  const [repeatMap, setRepeatMap] = useState(() => readBlunderRepeat());
  const [attemptMsg, setAttemptMsg] = useState('');
  const [checkingMove, setCheckingMove] = useState(false);
  const [boardRev, setBoardRev] = useState(0);
  const [clueOpen, setClueOpen] = useState(false);
  const [handoffItem, setHandoffItem] = useState(null);
  const [sideFilter, setSideFilter] = useState('all');
  const [squareType, setSquareType] = useState('destination');
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [heatLimit, setHeatLimit] = useState(HEAT_PAGE_SIZE);
  const [queueLimit, setQueueLimit] = useState(QUEUE_PAGE_SIZE);
  const [flipped, setFlipped] = useState(false);
  const solverRef = useRef(null);
  const urlSearch = useUrlSearch();
  const themeFilter = useMemo(() => {
    try { return String(new URLSearchParams(urlSearch).get('theme') || '').trim().toLowerCase(); } catch (_error) { return ''; }
  }, [urlSearch]);

  useEffect(() => {
    const handoff = readMistakeDrillHandoff();
    if (!handoff?.fen) return;
    clearMistakeDrillHandoff();
    const item = handoffToGridItem(handoff);
    if (!item) return;
    setHandoffItem(item);
    setActiveId(item.id);
  }, []);

  useEffect(() => {
    if (!userEdited && connectedProfile?.username) {
      setUsername(connectedProfile.username);
      if (connectedProfile.provider === 'chesscom' || connectedProfile.provider === 'lichess') {
        setPlatform(connectedProfile.provider);
      }
    }
  }, [connectedProfile?.username, connectedProfile?.provider, userEdited]);

  useEffect(() => {
    return backgroundReviewQueue.subscribeBlunders((puzzle) => {
      setQueuedBlunders((previous) => (previous.some((item) => item.id === puzzle.id) ? previous : [...previous, puzzle]));
    });
  }, []);

  useEffect(() => {
    if (tab === 'queue' && activeId === '__grid__') setActiveId(null);
  }, [tab, activeId]);

  const localEntries = useMemo(() => {
    const activePlayer = String(connectedProfile?.username || '').trim();
    // extractBlunderGridEntries stores classification.winDrop in evalDrop.
    const fromLibrary = extractBlunderGridEntries(library, { username: activePlayer }).map((item) => ({
      ...item,
      winDrop: finiteNumber(item.evalDrop)
    }));
    const fromQueue = filterBlundersForPlayer(normalizeQueuedBlunders(queuedBlunders), activePlayer);
    const seen = new Set();
    const merged = [];
    for (const item of [...fromQueue, ...fromLibrary]) {
      const key = `${item.fen}|${item.playedUci || item.playedSan}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
    return merged;
  }, [library, queuedBlunders, connectedProfile?.username]);
  const starterEntries = useMemo(() => normalizeStarterBlunders(), []);

  const gridItems = useMemo(() => {
    const base = fetchedEntries.length ? fetchedEntries : localEntries.length ? localEntries : starterEntries;
    const merged = handoffItem
      ? [handoffItem, ...base.filter((item) => item.id !== handoffItem.id)]
      : base;
    if (!themeFilter) return merged;
    const needles = themeAliases(themeFilter);
    const matched = merged.filter((item) => {
      const motifsText = Array.isArray(item.motifs) ? item.motifs.join(' ') : '';
      const themesText = Array.isArray(item.themes) ? item.themes.join(' ') : '';
      const haystack = `${item.type || ''} ${item.title || ''} ${item.source || ''} ${motifsText} ${themesText}`.toLowerCase();
      return needles.some((needle) => haystack.includes(needle));
    });
    return matched.length ? matched : merged;
  }, [fetchedEntries, localEntries, starterEntries, handoffItem, themeFilter]);

  const activeItem = useMemo(() => {
    if (activeId === '__grid__') return null;
    if (activeId) return gridItems.find((item) => item.id === activeId) || null;
    // Blunder Grid opens on the heatmap; the practice drill opens on demand.
    // The Spaced Repetition Queue keeps its first position ready to practice.
    if (tab === 'queue') return gridItems[0] || null;
    return null;
  }, [gridItems, activeId, tab]);

  const queueItems = useMemo(() => {
    const now = Date.now();
    const rank = (item) => {
      const entry = resolveBlunderRepeatEntry(repeatMap, item);
      if (!entry) return 0;
      if (Number(entry.dueAt || 0) <= now) return 1;
      if (Number(entry.box || 0) >= 3) return 3;
      return 2;
    };
    return [...gridItems].sort((a, b) => rank(a) - rank(b));
  }, [gridItems, repeatMap]);

  const heatmap = useMemo(
    () => buildBlunderHeatmap(gridItems, { side: sideFilter, squareType }),
    [gridItems, sideFilter, squareType]
  );

  const selectedStats = selectedSquare ? heatmap.squares[selectedSquare] || null : null;

  const visibleItems = useMemo(() => {
    if (!selectedSquare) return heatmap.entries.map((entry) => entry.item);
    return heatmap.entries.filter((entry) => entry.square === selectedSquare).map((entry) => entry.item);
  }, [heatmap, selectedSquare]);

  const visibleAvgCp = useMemo(() => {
    const values = visibleItems
      .map((item) => clampBlunderCpLoss(blunderCpLoss(item)))
      .filter((value) => value !== null);
    if (!values.length) return null;
    return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  }, [visibleItems]);

  const hasDemoOrStarter = useMemo(() => gridItems.some((item) => {
    const badge = blunderSourceBadge(item);
    return badge.id === 'demo' || badge.id === 'starter';
  }), [gridItems]);

  useEffect(() => {
    if (selectedSquare && !heatmap.squares[selectedSquare]) setSelectedSquare(null);
  }, [heatmap, selectedSquare]);

  useEffect(() => {
    setHeatLimit(HEAT_PAGE_SIZE);
  }, [selectedSquare, sideFilter, squareType, themeFilter]);

  useEffect(() => {
    setQueueLimit(QUEUE_PAGE_SIZE);
  }, [tab, themeFilter]);

  useEffect(() => {
    // Queue pages shrink when blunders are removed; never leave a stale limit
    // or a collapsed list that hides the "Show more" control.
    setQueueLimit((limit) => clampQueueLimit(limit, queueItems.length));
  }, [queueItems.length]);

  const toggleSquare = (square) => {
    if (!heatmap.squares[square]?.count) return;
    setSelectedSquare((current) => (current === square ? null : square));
  };

  const openDrill = (item) => {
    if (!item) return;
    setActiveId(item.id);
    setAttemptMsg('');
    setBoardRev((value) => value + 1);
    window.requestAnimationFrame(() => {
      const node = solverRef.current;
      if (node && typeof node.scrollIntoView === 'function') {
        node.scrollIntoView({ block: 'start', behavior: 'auto' });
      }
    });
  };

  const loadDemoGames = async () => {
    if (demoBusy || !onLoadDemoGames) return;
    setDemoBusy(true);
    try { await onLoadDemoGames(); } finally { setDemoBusy(false); }
  };

  const hideDrill = () => {
    setActiveId('__grid__');
    setAttemptMsg('');
    // Leaving the queue tab with the grid sentinel would otherwise be undone
    // by the queue's auto-selected first position, so switch to the grid tab.
    if (tab === 'queue') setTab('grid');
    window.requestAnimationFrame(() => {
      const heat = document.querySelector('[data-testid="blunder-heatmap-split"]');
      if (heat && typeof heat.scrollIntoView === 'function') {
        heat.scrollIntoView({ block: 'start', behavior: 'auto' });
      }
    });
  };

  const isItemFixed = (item) => {
    if (!item) return false;
    if (fixedMap[item.id] || (item.puzzleKey && fixedMap[item.puzzleKey])) return true;
    const entry = resolveBlunderRepeatEntry(repeatMap, item);
    return Boolean(entry && (Number(entry.box || 0) >= 1 || entry.lastOutcome === 'solved' || entry.lastOutcome === 'retry-solved'));
  };

  const recordRepeatOutcome = (item, solved) => {
    if (!item) return;
    const key = item.puzzleKey || item.id;
    setRepeatMap((current) => {
      const next = recordBlunderRepeat(current, key, solved, { firstTry: solved, legacyKey: item.legacyPuzzleKey });
      saveBlunderRepeat(next);
      return next;
    });
  };

  const scanUserBlunders = async (event) => {
    event.preventDefault();
    const trimmed = username.trim();
    if (!trimmed) {
      setStatusMsg('Enter a Lichess or Chess.com username to build their visual blunder grid.');
      return;
    }
    setLoading(true);
    setStatusMsg(`Fetching recent ${platform === 'lichess' ? 'Lichess' : 'Chess.com'} games for ${trimmed}…`);
    try {
      const games = (connectedProfile?.isDemo && trimmed.toLowerCase() === String(connectedProfile.username || DEMO_PROFILE_USERNAME).toLowerCase())
        ? createOnboardingDemoGames()
        : await fetchRecentProviderGames({ provider: platform, username: trimmed, limit: 10 });
      if (!games.length) {
        setStatusMsg(`No recent standard games found for ${trimmed} on ${platform === 'lichess' ? 'Lichess' : 'Chess.com'}.`);
        setLoading(false);
        return;
      }

      setStatusMsg(`Scanning ${Math.min(games.length, 6)} games for critical blunder moments…`);
      const discovered = [];
      for (const game of games.slice(0, 6)) {
        if (!game?.pgn) continue;
        try {
          const chess = new Chess();
          chess.loadPgn(game.pgn);
          const verbose = chess.history({ verbose: true });
          const lower = trimmed.toLowerCase();
          const userColor = toBoardColor(game.featuredSide) || toBoardColor(game.userColor) || (String(game.black || '').toLowerCase() === lower ? 'b' : 'w');
          const replay = new Chess();
          const samplePlies = [];
          for (let i = 0; i < verbose.length; i += 1) {
            const move = verbose[i];
            const fenBefore = replay.fen();
            replay.move(move);
            if (move.color === userColor && i >= 12 && i <= 48 && i % 6 === (userColor === 'w' ? 0 : 1)) {
              samplePlies.push({ move, fenBefore, fenAfter: replay.fen(), ply: i + 1 });
            }
          }
          for (const sample of samplePlies.slice(0, 2)) {
            try {
              const before = await analyzePosition(sample.fenBefore, { depth: 10 });
              const after = await analyzePosition(sample.fenAfter, { depth: 10 });
              const sign = userColor === 'w' ? 1 : -1;
              const dropCp = (Number(before?.rawCp || 0) - Number(after?.rawCp || 0)) * sign;
              if (dropCp >= 160 && before?.bestMoveUci) {
                const probe = new Chess(sample.fenBefore);
                const uci = before.bestMoveUci;
                const bestObj = probe.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
                const playedUci = `${sample.move.from}${sample.move.to}${sample.move.promotion || ''}`;
                const puzzleKey = makeBlunderPuzzleKey(sample.fenBefore, playedUci) || `${game.id || game.url || sample.ply}-${sample.fenBefore}`;
                discovered.push({
                  id: puzzleKey,
                  puzzleKey,
                  title: `${game.white || 'White'} vs ${game.black || 'Black'}`,
                  source: `${platform === 'lichess' ? 'Lichess' : 'Chess.com'} · ${trimmed}`,
                  platform,
                  fen: sample.fenBefore,
                  prevFen: sample.fenBefore,
                  color: userColor,
                  moveNumber: Math.ceil(sample.ply / 2),
                  playedSan: sample.move.san,
                  playedUci,
                  bestSan: bestObj?.san || uci,
                  bestUci: uci,
                  answerUci: uci,
                  type: dropCp >= 280 ? 'blunder' : 'mistake',
                  evalDrop: Math.min(95, Math.round(dropCp / 10)),
                  centipawnLoss: Math.round(dropCp)
                });
              }
            } catch (_error) { /* skip position if engine busy */ }
          }
        } catch (_error) { /* skip invalid pgn */ }
      }

      if (discovered.length) {
        setFetchedEntries(discovered);
        setStatusMsg(`Built visual blunder grid with ${discovered.length} critical moments for ${trimmed}.`);
      } else {
        setStatusMsg(`Scanned ${games.length} games for ${trimmed} — no major blunders exceeded threshold; showing your ready fix grid.`);
      }
    } catch (error) {
      setStatusMsg(error.message || 'Could not fetch games right now — showing local & starter blunder grid.');
    } finally {
      setLoading(false);
    }
  };

  const handleFixMove = async (move, nextFen) => {
    if (!activeItem || checkingMove) return;
    const uci = `${move.from}${move.to}${move.promotion || ''}`.toLowerCase();
    let isMate = false;
    try { isMate = new Chess(nextFen).isCheckmate(); } catch (_error) { /* ignore */ }
    const exactMatch = uci === String(activeItem.bestUci || '').toLowerCase() || move.san === activeItem.bestSan || isMate;

    if (exactMatch) {
      playPuzzleResultFeedback(true);
      setFixedMap((previous) => ({ ...previous, [activeItem.id]: true }));
      recordRepeatOutcome(activeItem, true);
      setAttemptMsg(`Fixed! ${move.san} avoids the ${activeItem.playedSan} blunder.`);
      return;
    }

    setCheckingMove(true);
    setAttemptMsg(`Checking ${move.san}…`);
    try {
      const [before, after] = await Promise.all([
        analyzePosition(activeItem.fen, { depth: 10 }),
        analyzePosition(nextFen, { depth: 10 })
      ]);
      const attemptRecord = {
        ply: activeItem.ply || (activeItem.moveNumber || 1) * 2 - (activeItem.color === 'w' ? 1 : 0),
        moveNumber: activeItem.moveNumber || 1,
        color: activeItem.color === 'b' ? 'b' : 'w',
        san: move.san,
        uci,
        captured: move.captured,
        prevFen: activeItem.fen,
        fen: nextFen
      };
      const classified = classifyBlunderFixMove(attemptRecord, before, after);
      if (isBlunderFixAccepted(classified)) {
        playPuzzleResultFeedback(true);
        setFixedMap((previous) => ({ ...previous, [activeItem.id]: true }));
        recordRepeatOutcome(activeItem, true);
        setAttemptMsg(`Fixed! ${move.san} is ${classified.type} and avoids the ${activeItem.playedSan} blunder (engine top: ${activeItem.bestSan}).`);
      } else {
        playPuzzleResultFeedback(false);
        setFixedMap((previous) => {
          if (!previous[activeItem.id]) return previous;
          const next = { ...previous };
          delete next[activeItem.id];
          return next;
        });
        recordRepeatOutcome(activeItem, false);
        setAttemptMsg(`Not quite — ${move.san} is rated ${classified?.type || 'inaccurate'}. Find a good or better move for ${activeItem.color === 'w' ? 'White' : 'Black'}.`);
        setBoardRev((value) => value + 1);
      }
    } catch (_error) {
      setAttemptMsg(`Could not verify ${move.san} right now — the engine hit a temporary error. Your progress was not changed; please try again.`);
      setBoardRev((value) => value + 1);
    } finally {
      setCheckingMove(false);
    }
  };

  const fixedCount = gridItems.filter((item) => isItemFixed(item)).length;
  const go = (path) => navigateToPath(path, onNavigate);
  const sourceKeyForItem = (item) => {
    if (!item) return '';
    if (item.sourceKey) return item.sourceKey;
    const match = (Array.isArray(library) ? library : []).find((entry) => {
      const headers = entry?.review?.headers || {};
      const title = `${headers.White || 'White'} vs ${headers.Black || 'Black'}`;
      return entry?.title === item.title || entry?.title === item.source || title === item.title || title === item.source;
    });
    return match?.sourceKey || '';
  };
  const activeSourceKey = sourceKeyForItem(activeItem);
  const platformSegments = [
    { id: 'lichess', label: 'Lichess', icon: <PlatformIcon platform="lichess" size={15} decorative /> },
    { id: 'chesscom', label: 'Chess.com', icon: <PlatformIcon platform="chesscom" size={15} decorative /> }
  ];
  const tabSegments = [
    { id: 'grid', label: 'Blunder Grid', testId: 'blunder-tab-grid' },
    { id: 'queue', label: 'Spaced Repetition Queue', testId: 'blunder-tab-queue' }
  ];
  const sideSegments = [
    { id: 'all', label: 'All', testId: 'heat-side-all' },
    { id: 'w', label: 'As White', testId: 'heat-side-white' },
    { id: 'b', label: 'As Black', testId: 'heat-side-black' }
  ];
  const typeSegments = [
    { id: 'destination', label: 'Destination Square', testId: 'heat-type-destination' },
    { id: 'origin', label: 'Piece Origin', testId: 'heat-type-origin' }
  ];
  const displayFiles = flipped ? [...HEAT_FILES].reverse() : HEAT_FILES;
  const displayRanks = flipped ? [...HEAT_RANKS].reverse() : HEAT_RANKS;
  const now = Date.now();

  return (
    <BoardPageLayout
      className="occ-drill-page"
      testId="blunder-fix-grid-page"
      eyebrow={<><Wrench size={13} aria-hidden="true" /> Blunder Fix · Mistake review</>}
      title="Blunder Fix"
      actions={
        <div className="occ-drill-stats-strip">
          <MetricTile inset label="Blunders" value={gridItems.length} />
          <MetricTile inset label="Fixed" value={`${fixedCount}/${gridItems.length}`} tone={fixedCount > 0 ? 'accent' : 'default'} />
        </div>
      }
    >
      {library.length === 0 && games.length === 0 && onLoadDemoGames && (
        <div className="occ-empty-demo-strip" data-testid="audit-empty-demo">
          <span>No saved games yet. Load five demo games to fill the heatmap.</span>
          <button type="button" className="secondary compact" data-testid="audit-load-demo" onClick={loadDemoGames} disabled={demoBusy}>
            {demoBusy ? <Loader2 size={14} className="gr-spin" aria-hidden="true" /> : <Sparkles size={14} aria-hidden="true" />}
            {demoBusy ? 'Loading demo…' : 'Load Demo Games'}
          </button>
        </div>
      )}
      <FilterBar
        segments={tabSegments}
        activeSegment={tab}
        onSegmentChange={setTab}
        segmentLabel="Blunder Fix views"
      />

      <form className="occ-lookup-bar" onSubmit={scanUserBlunders}>
        <FilterBar
          segments={platformSegments}
          activeSegment={platform}
          onSegmentChange={setPlatform}
          segmentLabel="Platform"
        >
          <label htmlFor="blunder-grid-username" className="sr-only">Username</label>
          <input
            id="blunder-grid-username"
            data-testid="blunder-grid-username"
            type="text"
            value={username}
            onChange={(event) => { setUserEdited(true); setUsername(event.target.value); }}
            placeholder={platform === 'lichess' ? 'Lichess username (e.g. DrNykterstein)' : 'Chess.com username (e.g. Hikaru)'}
          />
          <button type="submit" className="primary compact" data-testid="blunder-grid-scan" disabled={loading}>
            <Search size={14} aria-hidden="true" /> {loading ? 'Scanning…' : 'Build Blunder Grid'}
          </button>
        </FilterBar>
      </form>
      {statusMsg && <p className="occ-drill-sub" role="status">{statusMsg}</p>}

      {activeItem && (
        <div ref={solverRef} className="occ-blunder-drill-anchor">
          <BoardWorkspace
            className="occ-blunder-active-fix"
            testId="blunder-active-solver"
            boardLabel="Active blunder remediation board"
            railLabel="Blunder remediation details and controls"
            board={
              <BoardFrame className="occ-drill-board-frame">
                <Board
                  key={`${activeItem.id}-${boardRev}`}
                  fen={activeItem.fen}
                  orientation={activeItem.color}
                  interactive={!isItemFixed(activeItem) && !checkingMove}
                  onMove={handleFixMove}
                  bestMove={isItemFixed(activeItem) ? activeItem.bestUci : undefined}
                />
              </BoardFrame>
            }
            rail={
              <RailSection
                className="occ-drill-panel"
                eyebrow={`Fix Blunder · Move ${activeItem.moveNumber} (${activeItem.color === 'w' ? 'White' : 'Black'})`}
                title={displayBlunderTitle(activeItem)}
              >
                <p className="occ-drill-sub">
                  Game blunder played: <strong className="is-danger-text">{activeItem.playedSan}</strong>. Play the winning alternative on the board.
                </p>
                {attemptMsg && (
                  <div
                    className={`occ-tp-callout${isItemFixed(activeItem) ? ' is-mint' : ' is-warn'}`}
                    role="status"
                    data-testid="blunder-fix-feedback"
                  >
                    {isItemFixed(activeItem) && <CheckCircle2 size={16} aria-hidden="true" />}
                    <span>{attemptMsg}</span>
                  </div>
                )}
                <div className="button-row">
                  <button
                    type="button"
                    className="secondary compact"
                    data-testid="blunder-show-clue"
                    onClick={() => setClueOpen(true)}
                  >
                    <Lightbulb size={14} aria-hidden="true" /> Show clue
                  </button>
                  {(isItemFixed(activeItem) || attemptMsg) && (
                    <ExplainMoreButton
                      compact
                      testId="explain-more-blunder-audit"
                      sheetTitle="Explain this blunder"
                      onNavigate={onNavigate}
                      context={{
                        fen: activeItem.fen,
                        playedMove: activeItem.playedSan,
                        bestMove: activeItem.bestSan || activeItem.bestUci,
                        stockfishPv: activeItem.bestSan || activeItem.bestUci,
                        opening: '',
                        title: displayBlunderTitle(activeItem),
                        orientation: activeItem.color
                      }}
                    />
                  )}
                  <button
                    type="button"
                    className="secondary compact"
                    data-testid="blunder-open-analysis"
                    onClick={() => go(analysisPositionPath({ fen: activeItem.fen, opening: '', title: displayBlunderTitle(activeItem) }))}
                  >
                    Open in Analysis
                  </button>
                  {activeSourceKey && (
                    <button
                      type="button"
                      className="secondary compact"
                      data-testid="blunder-review-game"
                      onClick={() => go(reviewGamePath(activeSourceKey))}
                    >
                      Review source game
                    </button>
                  )}
                  <button
                    type="button"
                    className="ghost compact"
                    data-testid="blunder-practice-pattern"
                    onClick={() => go(trainingDrillPath({ theme: activeItem.type }))}
                  >
                    Practice this pattern
                  </button>
                  <button
                    type="button"
                    className="secondary compact"
                    onClick={() => {
                      const index = gridItems.findIndex((item) => item.id === activeItem.id);
                      const next = gridItems[(index + 1) % gridItems.length];
                      setActiveId(next.id);
                      setAttemptMsg('');
                      setBoardRev((value) => value + 1);
                    }}
                  >
                    Next Blunder <ArrowRight size={14} aria-hidden="true" />
                  </button>
                  {fixedCount > 0 && (
                    <ShareCardButton
                      renderCard={() => renderTrainingMilestoneCard({
                        kind: 'blunder-fix',
                        title: 'Blunder Fix Session',
                        subtitle: 'Turning past mistakes into clean conversions',
                        primaryStatLabel: 'Fixed',
                        primaryStatValue: `${fixedCount}/${gridItems.length}`,
                        secondaryStatLabel: 'Rate',
                        secondaryStatValue: `${gridItems.length ? Math.round((fixedCount / gridItems.length) * 100) : 0}%`,
                        syzygyVerified: false
                      })}
                      label="Share Milestone"
                      testId="share-blunder-card"
                      title="Copy or share your Blunder Fix progress card"
                    />
                  )}
                  <button
                    type="button"
                    className="ghost compact"
                    data-testid="blunder-back-to-grid"
                    onClick={hideDrill}
                  >
                    <Grid size={14} aria-hidden="true" /> Back to Grid
                  </button>
                </div>
                {fixedCount > 0 && (
                  <InlineFeedbackStrip
                    surface="audit"
                    prompt="Drills feeling useful?"
                    testId="feedback-pulse-audit"
                    context={{ surface: 'blunder-fix', fixedCount }}
                  />
                )}
              </RailSection>
            }
          />
        </div>
      )}

      {tab === 'queue' ? (
        <RailSection
          divided
          title="Spaced Repetition Queue"
          meta={`${queueItems.length} positions`}
          testId="blunder-queue-list"
        >
          <p className="occ-hub-legend">
            New: not tried yet. Due now: ready to review. Scheduled: next review later. Mastered: answered correctly several times.
          </p>
          {queueItems.length > 0 ? (
            <>
              <div className="occ-blunder-queue-list">
                {visibleQueueItems(queueItems, queueLimit).map((item) => {
                  const status = queueStatusFor(item, repeatMap, now);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`occ-blunder-queue-item${activeItem?.id === item.id ? ' is-active' : ''}`}
                      data-testid={`blunder-queue-${item.id}`}
                      onClick={() => openDrill(item)}
                    >
                      <span className="occ-blunder-queue-copy">
                        <strong>{displayBlunderTitle(item)}</strong>
                        <small>Move {item.moveNumber} · played {item.playedSan} · {item.type}</small>
                      </span>
                      <span className={`occ-blunder-queue-status ${status.className}`}>{status.label}</span>
                    </button>
                  );
                })}
              </div>
              {queueHiddenCount(queueItems.length, queueLimit) > 0 && (
                <button
                  type="button"
                  className="secondary compact occ-heat-show-more"
                  data-testid="blunder-queue-show-more"
                  onClick={() => setQueueLimit((limit) => limit + QUEUE_PAGE_SIZE)}
                >
                  Show {nextQueueStep(queueItems.length, queueLimit)} more of {queueHiddenCount(queueItems.length, queueLimit)} hidden positions
                </button>
              )}
            </>
          ) : (
            <EmptyState
              icon={<Wrench size={20} aria-hidden="true" />}
              title="No blunders queued"
              description="Scan a username or review a game first."
            />
          )}
        </RailSection>
      ) : (
        <section className="occ-heatmap-split" data-testid="blunder-heatmap-split" aria-label="Blunder heatmap and drill list">
          <div className="occ-heatmap-col">
            <div className="occ-heat-controls" data-testid="heat-controls">
              <div className="occ-heat-control-group">
                <span className="occ-heat-control-label">Side</span>
                <div className="occ-filter-segments" role="group" data-segmented="true" aria-label="Filter blunders by side">
                  {sideSegments.map((seg) => (
                    <button
                      key={seg.id}
                      type="button"
                      className={`occ-filter-seg-btn${sideFilter === seg.id ? ' is-active' : ''}`}
                      aria-pressed={sideFilter === seg.id}
                      data-testid={seg.testId}
                      onClick={() => setSideFilter(seg.id)}
                    >
                      {seg.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="occ-heat-control-group">
                <span className="occ-heat-control-label">Square</span>
                <div className="occ-filter-segments" role="group" data-segmented="true" aria-label="Filter blunders by square type">
                  {typeSegments.map((seg) => (
                    <button
                      key={seg.id}
                      type="button"
                      className={`occ-filter-seg-btn${squareType === seg.id ? ' is-active' : ''}`}
                      aria-pressed={squareType === seg.id}
                      data-testid={seg.testId}
                      onClick={() => setSquareType(seg.id)}
                    >
                      {seg.label}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                className={`occ-heat-flip${flipped ? ' is-active' : ''}`}
                data-testid="heat-flip"
                aria-pressed={flipped}
                onClick={() => setFlipped((value) => !value)}
              >
                <FlipVertical size={13} aria-hidden="true" /> Flip Board
              </button>
            </div>

            <BoardFrame className="occ-heatmap-frame">
              <div
                className="occ-heatmap-board"
                data-testid="blunder-heatmap"
                data-sweep-exempt="orphan-bento"
                role="group"
                aria-label={`Blunder heatmap by ${squareType === 'origin' ? 'piece origin' : 'destination'} square`}
              >
                {displayRanks.map((rank, rowIndex) => displayFiles.map((file, colIndex) => {
                  const square = `${file}${rank}`;
                  const stat = heatmap.squares[square] || { count: 0, level: 0, avgCp: null };
                  const isLight = (HEAT_FILES.indexOf(file) + Number(rank)) % 2 === 0;
                  const isSelected = selectedSquare === square;
                  const countLabel = stat.count === 1 ? 'blunder' : 'blunders';
                  const ariaLabel = stat.count
                    ? `${square}: ${stat.count} ${countLabel}${stat.avgCp !== null ? `, average ${formatPawns(stat.avgCp)} ${pawnUnit(stat.avgCp)} lost` : ''}`
                    : `${square}: no blunders`;
                  return (
                    <button
                      key={square}
                      type="button"
                      className={`occ-heat-square${isLight ? ' is-light' : ''}${stat.count ? ` is-heat-${stat.level}` : ''}${isSelected ? ' is-selected' : ''}`}
                      data-testid={`heat-square-${square}`}
                      data-square={square}
                      data-count={stat.count}
                      data-heat-level={stat.level}
                      aria-label={ariaLabel}
                      aria-pressed={isSelected}
                      disabled={!stat.count}
                      onClick={() => toggleSquare(square)}
                    >
                      {rowIndex === 7 && <span className="occ-heat-coord occ-heat-coord-file" aria-hidden="true">{file}</span>}
                      {colIndex === 0 && <span className="occ-heat-coord occ-heat-coord-rank" aria-hidden="true">{rank}</span>}
                      {stat.count > 0 && <span className="occ-heat-count">{stat.count}</span>}
                    </button>
                  );
                }))}
              </div>
            </BoardFrame>

            <div className="occ-heatmap-meta">
              <div className="occ-heat-legend" data-testid="heat-legend" role="img" aria-label="Heat legend from 0 to most blunders">
                <span className="occ-heat-legend-label">0</span>
                <span className="occ-heat-legend-swatches" aria-hidden="true">
                  {[0, 1, 2, 3, 4, 5].map((level) => (
                    <i key={level} className={`occ-heat-swatch${level ? ` is-heat-${level}` : ''}`} />
                  ))}
                </span>
                <span className="occ-heat-legend-label">Most blunders</span>
              </div>

              <div className="occ-heatmap-summary">
                <span><strong>{heatmap.totalCount}</strong> {heatmap.totalCount === 1 ? 'blunder' : 'blunders'}</span>
                <span>Avg drop <strong>{heatmap.avgCp !== null ? `${formatPawns(heatmap.avgCp)} ${pawnUnit(heatmap.avgCp)}` : '—'}</strong></span>
                {heatmap.hotspots[0] && <span>Top square <strong>{heatmap.hotspots[0].square}</strong></span>}
              </div>

              {heatmap.hotspots.length > 0 && (
                <div className="occ-heat-hotspots" data-testid="heat-hotspots" aria-label="Top blunder squares">
                  <span className="occ-heat-hotspots-label">Top squares</span>
                  {heatmap.hotspots.map((spot) => (
                    <button
                      key={spot.square}
                      type="button"
                      className={`occ-heat-chip${selectedSquare === spot.square ? ' is-active' : ''}`}
                      data-testid={`heat-hotspot-${spot.square}`}
                      aria-pressed={selectedSquare === spot.square}
                      onClick={() => toggleSquare(spot.square)}
                    >
                      <strong>{spot.square}</strong> · {spot.count} {spot.count === 1 ? 'blunder' : 'blunders'}
                    </button>
                  ))}
                  {selectedSquare && (
                    <button
                      type="button"
                      className="occ-heat-chip is-clear"
                      data-testid="heat-clear-square"
                      onClick={() => setSelectedSquare(null)}
                    >
                      <X size={12} aria-hidden="true" /> Clear square
                    </button>
                  )}
                </div>
              )}

              {hasDemoOrStarter && (
                <p className="occ-heatmap-note">Demo and starter positions are marked in the list.</p>
              )}
            </div>
          </div>

          <aside className="occ-heatmap-panel" aria-label="Blunder list">
            <div className="occ-heatmap-panel-inner">
              <div className="occ-heatmap-panel-head">
                <div className="occ-heatmap-panel-titles">
                  <span className="eyebrow">Blunder drill list</span>
                  <h2>{selectedSquare ? `Blunders on ${selectedSquare}` : 'All blunders'}</h2>
                  <p>
                    {visibleItems.length} {visibleItems.length === 1 ? 'position' : 'positions'}
                    {' · '}Avg drop {visibleAvgCp !== null ? `${formatPawns(visibleAvgCp)} ${pawnUnit(visibleAvgCp)}` : '—'}
                    {selectedSquare && selectedStats ? ` · ${selectedStats.count} on ${selectedSquare}` : ''}
                  </p>
                </div>
                {selectedSquare && (
                  <button
                    type="button"
                    className="secondary compact"
                    data-testid="heat-clear-square-panel"
                    onClick={() => setSelectedSquare(null)}
                  >
                    Clear square
                  </button>
                )}
              </div>

              {visibleItems.length > 0 ? (
                <>
                <div className="occ-heat-list" data-testid="blunder-heat-list" role="list">
                  {visibleItems.slice(0, heatLimit).map((item) => {
                    const squares = resolveBlunderSquares(item);
                    const cpLoss = blunderCpLoss(item);
                    const winDrop = finiteNumber(item.winDrop);
                    const source = blunderSourceBadge(item);
                    const isFixed = isItemFixed(item);
                    const isActive = activeItem?.id === item.id;
                    return (
                      <article
                        key={item.id}
                        className={`occ-heat-row${isActive ? ' is-active' : ''}`}
                        role="listitem"
                        data-testid={`blunder-heat-row-${item.id}`}
                      >
                        <div className="occ-heat-row-top">
                          <Badge tone="outline" className={`occ-blunder-badge is-${item.type}`}>
                            {isFixed ? 'Fixed' : item.type}
                          </Badge>
                          <Badge tone="outline" className={`occ-heat-source is-${source.id}`}>{source.label}</Badge>
                          <small>Move {item.moveNumber} · {item.color === 'w' ? 'White' : 'Black'}</small>
                        </div>
                        <div className="occ-heat-row-moves">
                          <span className="occ-heat-move is-played">
                            <small>Played</small>
                            <strong>{item.playedSan}</strong>
                          </span>
                          <ArrowRight size={13} aria-hidden="true" />
                          <span className="occ-heat-move is-best">
                            <small>Best</small>
                            <strong>{item.bestSan || item.bestUci || '—'}</strong>
                          </span>
                          <span className="occ-heat-eval">
                            {cpLoss !== null && <strong>−{formatPawns(cpLoss)} {pawnUnit(cpLoss)}</strong>}
                            {winDrop !== null && winDrop > 0 && <small>−{Math.round(winDrop)}% win chance</small>}
                            {cpLoss === null && !(winDrop > 0) && <strong>—</strong>}
                          </span>
                        </div>
                        <div className="occ-heat-row-game">
                          <strong>{displayBlunderTitle(item)}</strong>
                          <small>{squares ? `${squares.from} → ${squares.to}` : formatSourceAttribution(item).label}</small>
                        </div>
                        <div className="occ-heat-row-actions">
                          <button
                            type="button"
                            className={isFixed ? 'secondary compact' : 'primary compact'}
                            data-testid={`fix-blunder-${item.id}`}
                            onClick={() => openDrill(item)}
                          >
                            {isFixed ? <><RefreshCw size={13} aria-hidden="true" /> Replay</> : 'Fix Blunder'}
                          </button>
                          <button
                            type="button"
                            className="secondary compact"
                            data-testid={`heat-open-analysis-${item.id}`}
                            onClick={() => go(analysisPositionPath({ fen: item.fen, opening: '', title: displayBlunderTitle(item) }))}
                          >
                            Open in Analysis
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
                {visibleItems.length > heatLimit && (
                  <button
                    type="button"
                    className="secondary compact occ-heat-show-more"
                    data-testid="blunder-heat-show-more"
                    onClick={() => setHeatLimit((limit) => limit + HEAT_PAGE_SIZE)}
                  >
                    Show {Math.min(HEAT_PAGE_SIZE, visibleItems.length - heatLimit)} more of {visibleItems.length - heatLimit} hidden positions
                  </button>
                )}
                </>
              ) : (
                <EmptyState
                  compact
                  icon={<Wrench size={18} aria-hidden="true" />}
                  title={selectedSquare ? `No blunders on ${selectedSquare}` : 'No blunders queued'}
                  description={selectedSquare ? 'Choose another square or clear the square filter.' : 'Scan a username or review a game first.'}
                  action={!selectedSquare && onNavigate ? (
                    <button type="button" className="primary compact" onClick={() => onNavigate('/review')}>
                      Review a game
                    </button>
                  ) : null}
                />
              )}
            </div>
          </aside>
        </section>
      )}

      <Sheet
        open={clueOpen}
        onClose={() => setClueOpen(false)}
        title="Blunder Fix clue"
        side="right"
      >
        <div className="occ-blunder-clue">
          <p>
            Compare checks, captures, and threats. The move you played allowed the opponent’s idea; find a move that keeps your position safe.
          </p>
          {activeItem && (
            <p>
              Position: {displayBlunderTitle(activeItem)} · Move {activeItem.moveNumber} ({activeItem.color === 'w' ? 'White' : 'Black'} to move).
            </p>
          )}
        </div>
      </Sheet>
    </BoardPageLayout>
  );
}
