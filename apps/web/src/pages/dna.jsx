import { useEffect, useState } from 'react';
import {
  Activity, BookOpen, Bomb, Crown, Flame, Hourglass, Loader2, Minus, Puzzle,
  Sparkles, Swords, Target, TrendingDown, TrendingUp, Trophy
} from 'lucide-react';
import { Board } from '../components/Board.jsx';
import {
  OpeningsReportView,
  BlundersReportView,
  TacticsReportView,
  ConversionReportView,
  ClockReportView,
  balancedGridColumns
} from '../components/DnaDeepReports.jsx';
import { buildDnaEloProfileAsync } from '../state/dna-elo.js';
import {
  buildBlundersReportAsync,
  buildClockReportAsync,
  buildConversionReportAsync,
  buildOpeningsReportAsync,
  buildTacticsReportAsync
} from '../state/dna-reports.js';
import { BAND_LABELS } from '../state/dna.js';
import { readAISettings } from '../state/library.js';
import { AiExplainButton } from '../components/AiExplainButton.jsx';
import { ShareCardButton } from '../components/ShareCardButton.jsx';
import { renderChessDnaCard } from '../utils/share-cards.js';
import { useAdaptiveCramped } from '../components/ui/adaptive-disclosure.jsx';
import { BentoCard,
  EmptyState,
  FilterBar,
  HubPageLayout,
  RailSection
} from '../components/ui/Primitives.jsx';
import { ExplainMoreButton } from '../components/ui/ExplainMoreButton.jsx';
import {
  navigateToPath,
  openingWeaknessPath,
  trainingDrillPath
} from '../components/drill-handoffs.js';
import { useHorizontalTabFades } from '../components/useHorizontalTabFades.js';
import '../components/hubs/hubs.css';
import './dna-fixes.css';

const DNA_PRACTICE_PATHS = Object.freeze({
  opening: () => openingWeaknessPath(),
  blunders: () => trainingDrillPath({ theme: 'critical' }),
  tactics: () => trainingDrillPath({ theme: 'tactics' }),
  conversion: () => '/endgames?tab=conversion',
  clock: () => '/pacing'
});

const REPORT_TABS = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'opening', label: 'Openings', icon: BookOpen },
  { id: 'blunders', label: 'Blunders', icon: Bomb },
  { id: 'tactics', label: 'Tactics', icon: Puzzle },
  { id: 'conversion', label: 'Conversion', icon: Crown },
  { id: 'clock', label: 'Clock', icon: Hourglass }
];

const DNA_ICONS = {
  opening: BookOpen,
  blunders: Bomb,
  tactics: Puzzle,
  conversion: Crown,
  clock: Hourglass
};

const TACTICS_TABS = [
  { id: 'brilliant', label: 'Brilliant', icon: Sparkles },
  { id: 'tactics', label: 'Tactics', icon: Puzzle },
  { id: 'hanging', label: 'Hanging', icon: Swords },
  { id: 'mates', label: 'Mates', icon: Crown }
];

// Keep every tactics bucket deduplicated by (gameId, ply) so the tab badge
// always matches the cards actually rendered for that bucket.
function dedupeTacticsEntries(entries = []) {
  const seen = new Set();
  const out = [];
  for (const entry of Array.isArray(entries) ? entries : []) {
    if (!entry) continue;
    const key = entry.gameId !== undefined && entry.gameId !== null && entry.ply !== undefined && entry.ply !== null
      ? `${entry.gameId}:${entry.ply}`
      : String(entry.id ?? `${out.length}`);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(entry);
  }
  return out;
}

const TIME_CONTROL_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'rapid', label: 'Rapid' },
  { id: 'blitz', label: 'Blitz' },
  { id: 'bullet', label: 'Bullet' }
];

const RANGE_OPTIONS = [
  { days: 0, label: 'All time' },
  { days: 90, label: 'Last 90 days' },
  { days: 365, label: 'Last year' }
];

const DEEP_REPORT_TABS = new Set(['opening', 'conversion', 'clock']);
const EMPTY_LIBRARY = [];
const EMPTY_GAMES = [];
const EMPTY_PROGRESS = {};

// Bounded revision-keyed cache of finished DNA profiles. Revisiting a route
// with the same library/games/filters revision resolves synchronously without
// any loading flicker; the oldest entry is evicted past PROFILE_CACHE_LIMIT.
const PROFILE_CACHE_LIMIT = 4;
const profileCache = new Map();
const revisionIds = new WeakMap();
let nextRevisionId = 1;

function revisionId(value) {
  if (!value || typeof value !== 'object') return `v:${String(value ?? '')}`;
  let id = revisionIds.get(value);
  if (!id) {
    id = nextRevisionId;
    nextRevisionId += 1;
    revisionIds.set(value, id);
  }
  return `r:${id}`;
}

function accountSyncRevision(accountSync) {
  if (!accountSync) return 'none';
  return [
    revisionId(accountSync.settings),
    revisionId(accountSync.cache),
    revisionId(accountSync.view),
    revisionId(accountSync.rows),
    accountSync.online === false ? 'offline' : 'online',
    accountSync.primaryId ?? ''
  ].join(',');
}

function profileRunKey({ library, games, progress, accountSync, timeControl, rangeDays }) {
  return [
    revisionId(library),
    revisionId(games),
    revisionId(progress),
    accountSyncRevision(accountSync),
    timeControl,
    rangeDays
  ].join('|');
}

function readProfileCache(key) {
  if (!key || !profileCache.has(key)) return null;
  const value = profileCache.get(key);
  profileCache.delete(key);
  profileCache.set(key, value);
  return value;
}

function writeProfileCache(key, value) {
  if (!key || !value) return;
  if (profileCache.has(key)) profileCache.delete(key);
  profileCache.set(key, value);
  while (profileCache.size > PROFILE_CACHE_LIMIT) {
    const oldest = profileCache.keys().next().value;
    profileCache.delete(oldest);
  }
}

function LoadingPanel({ testId, label }) {
  return (
    <section
      className="panel"
      data-testid={testId}
      aria-live="polite"
      style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '20px 24px' }}
    >
      <Loader2 size={18} className="gr-spin" aria-hidden="true" />
      <span>{label}</span>
    </section>
  );
}

function EloGauge({ elo = null, max = 3000 }) {
  const safeElo = Number.isFinite(Number(elo)) && elo !== null ? Math.max(0, Math.min(max, Number(elo))) : 0;
  const ratio = safeElo / max;
  const cx = 130;
  const cy = 128;
  const r = 88;
  // Arc sweeps from 210 deg (bottom-left) clockwise to -30 deg (bottom-right) = 240 deg total
  const startDeg = 210;
  const totalSweep = 240;
  const degToRad = (deg) => (deg * Math.PI) / 180;
  const pointAt = (deg, radius = r) => ({
    x: cx + radius * Math.cos(degToRad(deg)),
    y: cy - radius * Math.sin(degToRad(deg))
  });
  const arcPath = (fromDeg, toDeg) => {
    const start = pointAt(fromDeg);
    const end = pointAt(toDeg);
    const sweep = Math.abs(fromDeg - toDeg);
    const largeArc = sweep > 180 ? 1 : 0;
    return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  };
  const endDeg = startDeg - totalSweep;
  const activeDeg = startDeg - totalSweep * ratio;
  const needleTip = pointAt(activeDeg, r - 12);
  const needleTail = pointAt(activeDeg, r - 28);
  const ticks = [0, 500, 1000, 1500, 2000, 2500, 3000];

  return (
    <div className="dna-gauge" data-testid="dna-elo-gauge">
      <svg viewBox="0 0 260 196" role="img" aria-label={`Estimated Elo: ${safeElo || 'not enough data'}`}>
        <path className="dna-gauge-track" d={arcPath(startDeg, endDeg)} />
        {safeElo > 0 && (
          <path className="dna-gauge-fill" d={arcPath(startDeg, activeDeg)} />
        )}
        {safeElo > 0 && (
          <line
            className="dna-gauge-needle"
            x1={needleTail.x}
            y1={needleTail.y}
            x2={needleTip.x}
            y2={needleTip.y}
          />
        )}
        {ticks.map((tick) => {
          const deg = startDeg - (tick / max) * totalSweep;
          const labelPt = pointAt(deg, r + 21);
          const tickOut = pointAt(deg, r + 6);
          const tickIn = pointAt(deg, r - 2);
          return (
            <g key={tick}>
              <line className="dna-gauge-tick" x1={tickIn.x} y1={tickIn.y} x2={tickOut.x} y2={tickOut.y} />
              <text className="dna-gauge-tick-label" x={labelPt.x} y={labelPt.y + 3} textAnchor="middle">
                {tick}
              </text>
            </g>
          );
        })}
        <text className="dna-gauge-value" x={cx} y={cy + 6} textAnchor="middle">
          {safeElo > 0 ? safeElo : '—'}
        </text>
        <text className="dna-gauge-caption" x={cx} y={cy + 30} textAnchor="middle">
          Estimated Elo
        </text>
      </svg>
    </div>
  );
}

function RatingSparkChart({ rating }) {
  const points = rating?.points || [];
  if (points.length < 2) {
    return (
      <div className="dna-spark-empty">
        <TrendingUp size={20} aria-hidden="true" />
        <p>Import or review rated games to plot your Elo curve over time.</p>
      </div>
    );
  }
  const width = 460;
  const height = 166;
  const pad = { left: 42, right: 16, top: 22, bottom: 26 };
  const vals = points.map((p) => p.rating);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const span = Math.max(20, rawMax - rawMin);
  const minVal = Math.floor((rawMin - span * 0.18) / 5) * 5;
  const maxVal = Math.ceil((rawMax + span * 0.18) / 5) * 5;

  const firstTs = points[0].date;
  const lastTs = points[points.length - 1].date;
  const tsSpan = Math.max(1, lastTs - firstTs);
  const xAt = (ts, idx) => (tsSpan <= 1
    ? pad.left + (idx / Math.max(1, points.length - 1)) * (width - pad.left - pad.right)
    : pad.left + ((ts - firstTs) / tsSpan) * (width - pad.left - pad.right));
  const yAt = (val) => height - pad.bottom - ((val - minVal) / Math.max(1, maxVal - minVal)) * (height - pad.top - pad.bottom);

  const coords = points.map((p, idx) => ({ x: xAt(p.date, idx), y: yAt(p.rating), rating: p.rating, date: p.date }));
  const lineD = coords.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
  const areaD = `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${height - pad.bottom} L ${coords[0].x.toFixed(1)} ${height - pad.bottom} Z`;

  let peakPt = coords[0];
  let lowPt = coords[0];
  for (const pt of coords) {
    if (pt.rating >= peakPt.rating) peakPt = pt;
    if (pt.rating <= lowPt.rating) lowPt = pt;
  }

  const yTicks = [minVal, Math.round((minVal + maxVal) / 2), maxVal];
  const fmtDate = (ms) => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });

  return (
    <div className="dna-spark-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Rating progression from ${rating.lowest} to ${rating.highest}`}>
        <defs>
          <linearGradient id="dnaSparkGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--dna-accent-amber, var(--occ-mint))" stopOpacity="0.26" />
            <stop offset="100%" stopColor="var(--dna-accent-amber, var(--occ-mint))" stopOpacity="0.01" />
          </linearGradient>
        </defs>
        {yTicks.map((tick) => (
          <g key={tick}>
            <line className="dna-spark-grid" x1={pad.left} x2={width - pad.right} y1={yAt(tick)} y2={yAt(tick)} />
            <text className="dna-spark-axis" x={pad.left - 8} y={yAt(tick) + 3} textAnchor="end">{tick}</text>
          </g>
        ))}
        <path d={areaD} fill="url(#dnaSparkGrad)" />
        <path className="dna-spark-line" d={lineD} />
        <circle className="dna-spark-dot" cx={peakPt.x} cy={peakPt.y} r="3.5" />
        <text className="dna-spark-callout" x={Math.min(width - 48, Math.max(pad.left + 28, peakPt.x))} y={Math.max(13, peakPt.y - 8)} textAnchor="middle">
          Peak {peakPt.rating}
        </text>
        {lowPt !== peakPt && (
          <>
            <circle className="dna-spark-dot" cx={lowPt.x} cy={lowPt.y} r="3.5" />
            <text className="dna-spark-callout" x={Math.min(width - 48, Math.max(pad.left + 28, lowPt.x))} y={Math.min(height - pad.bottom - 4, lowPt.y + 14)} textAnchor="middle">
              Low {lowPt.rating}
            </text>
          </>
        )}
        <text className="dna-spark-axis" x={pad.left} y={height - 6}>{fmtDate(firstTs)}</text>
        <text className="dna-spark-axis" x={width - pad.right} y={height - 6} textAnchor="end">{fmtDate(lastTs)}</text>
      </svg>
      <div className="dna-spark-foot">
        <span>Now <strong className="is-amber">{rating.now}</strong></span>
        <span>Highest <strong>{rating.highest}</strong></span>
        <span>Lowest <strong>{rating.lowest}</strong></span>
      </div>
    </div>
  );
}

function evidenceTitle(item) {
  const move = item.moveNumber
    ? `${item.moveNumber}${item.playerColor === 'w' ? '.' : '...'} ${item.san}`
    : item.san;
  return `${move || 'Position'} · ${item.label}`;
}

function trendTone(delta) {
  if (!Number.isFinite(delta) || delta === 0) return 'flat';
  return delta > 0 ? 'up' : 'down';
}

function formatTopPercent(value) {
  if (!Number.isFinite(value)) return '—';
  return value < 10 ? value.toFixed(1) : String(Math.round(value));
}

function formatPeerRank(peer) {
  if (!peer || !Number.isFinite(peer.percentile)) return '—';
  return peer.tier === 'Below average'
    ? `Bottom ${formatTopPercent(peer.percentile)}%`
    : `Top ${formatTopPercent(peer.topPercent)}%`;
}

function formatPeerMean(key, mean) {
  if (!Number.isFinite(mean)) return '—';
  if (key === 'accuracy') return `${mean.toFixed(1)}%`;
  if (key === 'acpl') return `${Math.round(mean)} cp`;
  return String(Number(mean.toFixed(2)));
}

function peerTone(tier) {
  if (tier === 'Above average') return 'good';
  if (tier === 'Below average') return 'watch';
  return 'steady';
}

const LOSS_PEER_KEYS = new Set(['acpl', 'blundersPerGame', 'mistakesPerGame']);

function formatPeerOutcome(key, tier) {
  if (!LOSS_PEER_KEYS.has(key)) return tier;
  if (tier === 'Above average') return 'Better than average';
  if (tier === 'Below average') return 'Worse than average';
  return tier;
}

export function DnaPage({ library = EMPTY_LIBRARY, games = EMPTY_GAMES, progress = EMPTY_PROGRESS, accountSync = null, connectedProfile = null, aiSettings = null, hydrating = false, onOpenGame, onNavigate, onLoadDemoGames = null }) {
  const resolvedAi = aiSettings ?? readAISettings();
  const adaptiveCramped = useAdaptiveCramped('hub');
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  useEffect(() => { setBreakdownOpen(false); }, [adaptiveCramped]);
  const [demoBusy, setDemoBusy] = useState(false);
  const [activeReport, setActiveReport] = useState('overview');
  const [timeControl, setTimeControl] = useState('all');
  const [dnaSubnavRef] = useHorizontalTabFades(activeReport);
  // All time is the default so older saved games are never hidden on first load.
  const [rangeDays, setRangeDays] = useState(0);
  const [tacticTab, setTacticTab] = useState('tactics');
  const [dnaTacticsTabsRef] = useHorizontalTabFades(tacticTab);
  const [hoveredCell, setHoveredCell] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileProgress, setProfileProgress] = useState(null);
  const [deepReport, setDeepReport] = useState({ key: null, report: null });
  const [tacticsState, setTacticsState] = useState({ key: null, report: null, done: 0, total: 0 });
  const [blundersState, setBlundersState] = useState({ key: null, report: null, done: 0, total: 0 });

  const runKey = profileRunKey({ library, games, progress, accountSync, timeControl, rangeDays });

  useEffect(() => {
    if (hydrating) {
      setProfile(null);
      setProfileProgress(null);
      return undefined;
    }
    const cached = readProfileCache(runKey);
    if (cached) {
      setProfile(cached);
      setProfileProgress(null);
      return undefined;
    }
    const controller = new AbortController();
    setProfile(null);
    setProfileProgress(null);
    // Progress only drives the loading label; throttle state updates so the
    // chunk loop paints a handful of times instead of on every chunk (slow in
    // Firefox where each render/paint can cost tens of milliseconds).
    let lastProgressAt = 0;
    let lastProgressStage = '';
    buildDnaEloProfileAsync({
      library,
      games,
      progress,
      accountSync,
      timeControl,
      rangeDays,
      signal: controller.signal,
      chunkBudgetMs: 10,
      onProgress: (next) => {
        if (controller.signal.aborted) return;
        const stage = next?.stage || '';
        const now = performance.now();
        if (stage === lastProgressStage && now - lastProgressAt < 200) return;
        lastProgressAt = now;
        lastProgressStage = stage;
        setProfileProgress(next);
      }
    }).then((nextProfile) => {
      if (nextProfile && !controller.signal.aborted) {
        writeProfileCache(runKey, nextProfile);
        setProfile(nextProfile);
        setProfileProgress(null);
      }
    }).catch((err) => {
      console.error('[dna] profile error:', err);
    });
    return () => controller.abort();
    // runKey is a stable revision key covering library/games/progress/accountSync/filters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey, hydrating]);

  useEffect(() => {
    if (activeReport !== 'tactics' || !profile) return undefined;
    const items = profile.analyzedItems || [];
    const controller = new AbortController();
    const tacticsKey = `${timeControl}|${rangeDays}|${items.length}|${profile.baselineElo}`;
    setTacticsState({ key: tacticsKey, report: null, done: 0, total: items.length });
    let lastProgressAt = 0;

    buildTacticsReportAsync(items, profile, {
      signal: controller.signal,
      chunkBudgetMs: 10,
      onProgress: ({ done, total }) => {
        if (controller.signal.aborted) return;
        const now = performance.now();
        if (done < total && now - lastProgressAt < 200) return;
        lastProgressAt = now;
        setTacticsState((prev) => (prev.key === tacticsKey ? { ...prev, done, total } : prev));
      }
    }).then((report) => {
      if (report && !controller.signal.aborted) {
        setTacticsState({ key: tacticsKey, report, done: report.gamesCount, total: report.gamesCount });
      }
    }).catch((err) => {
      console.error('[dna] tactics report error:', err);
    });

    return () => controller.abort();
  }, [activeReport, profile, timeControl, rangeDays]);

  useEffect(() => {
    if (activeReport !== 'blunders' || !profile) return undefined;
    const items = profile.analyzedItems || [];
    const controller = new AbortController();
    const blundersKey = `${timeControl}|${rangeDays}|${items.length}|${profile.baselineElo}`;
    setBlundersState({ key: blundersKey, report: null, done: 0, total: items.length });
    let lastProgressAt = 0;

    buildBlundersReportAsync(items, profile, {
      signal: controller.signal,
      chunkBudgetMs: 10,
      onProgress: ({ done, total }) => {
        if (controller.signal.aborted) return;
        const now = performance.now();
        if (done < total && now - lastProgressAt < 200) return;
        lastProgressAt = now;
        setBlundersState((prev) => (prev.key === blundersKey ? { ...prev, done, total } : prev));
      }
    }).then((report) => {
      if (report && !controller.signal.aborted) {
        setBlundersState({ key: blundersKey, report, done: report.gamesCount, total: report.gamesCount });
      }
    }).catch((err) => {
      console.error('[dna] blunders report error:', err);
    });

    return () => controller.abort();
  }, [activeReport, profile, timeControl, rangeDays]);

  const deepRunKey = DEEP_REPORT_TABS.has(activeReport) && profile
    ? `${activeReport}|${timeControl}|${rangeDays}|${(profile.analyzedItems || []).length}|${profile.baselineElo}`
    : '';

  useEffect(() => {
    if (!deepRunKey || !profile) return undefined;
    const items = profile.analyzedItems || [];
    const controller = new AbortController();
    setDeepReport({ key: deepRunKey, report: null });
    const builder = activeReport === 'opening'
      ? buildOpeningsReportAsync
      : activeReport === 'conversion'
        ? buildConversionReportAsync
        : buildClockReportAsync;
    builder(items, profile, {
      signal: controller.signal,
      chunkBudgetMs: 10
    }).then((report) => {
      if (report && !controller.signal.aborted) {
        setDeepReport({ key: deepRunKey, report });
      }
    }).catch((err) => {
      console.error('[dna] deep report error:', err);
    });
    return () => controller.abort();
    // deepRunKey covers activeReport/profile revision/timeControl/rangeDays.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deepRunKey]);

  const activeDeepReport = deepRunKey && deepReport.key === deepRunKey ? deepReport.report : null;
  const baselineElo = profile?.baselineElo ?? 0;
  const hasBaseline = Boolean(profile) && (profile.hasAnyGames || profile.rating.now !== null);
  const activeTactics = dedupeTacticsEntries(profile?.tacticsCollection?.[tacticTab] || []);
  const overviewTactics = activeTactics.slice(0, 4);
  const baselineMin = Math.max(400, baselineElo - 350);
  const baselineMax = Math.min(2900, baselineElo + 350);
  const pillarPercent = (elo) => {
    if (!Number.isFinite(elo)) return 0;
    return Math.max(10, Math.min(96, ((elo - baselineMin) / Math.max(1, baselineMax - baselineMin)) * 100));
  };
  const baselineLinePct = Math.max(12, Math.min(88, ((baselineElo - baselineMin) / Math.max(1, baselineMax - baselineMin)) * 100));
  const displayName = connectedProfile?.isDemo ? connectedProfile.username : profile?.playerName;

  const eloBarPercent = (elo) => {
    if (!Number.isFinite(elo)) return 0;
    return Math.max(8, Math.min(100, ((elo - 400) / (2600 - 400)) * 100));
  };

  const rangeSegments = RANGE_OPTIONS.map((opt) => ({ id: String(opt.days), label: opt.label }));
  const loadDemoGames = async () => {
    if (demoBusy || !onLoadDemoGames) return;
    setDemoBusy(true);
    try { await onLoadDemoGames(); } finally { setDemoBusy(false); }
  };

  return (
    <HubPageLayout
      className="dna-v2"
      testId="dna-elo-page"
      eyebrow={profile
        ? `Chess DNA · ${profile.providerLabel} · ${profile.totalGames} game${profile.totalGames === 1 ? '' : 's'} · ${profile.reviewedGames} analyzed`
        : 'Chess DNA · Analyzing saved games'}
      title="Chess DNA"
      actions={
        <div className="button-row" style={{ flexWrap: 'wrap', gap: 10 }}>
          {profile && (
            <ShareCardButton
              renderCard={() => {
                const scored = (profile.weakestFirst || []).filter((p) => Number.isFinite(p?.elo));
                const focusNext = scored[0]?.displayLabel || '';
                const strongest = scored.length > 0 ? scored[scored.length - 1]?.displayLabel || '' : '';
                return renderChessDnaCard({
                  playerName: displayName,
                  estimatedElo: profile.estimatedElo ?? profile.baselineElo ?? null,
                  gamesAnalyzed: profile.reviewedGames || profile.totalGames || 0,
                  strongest,
                  focusNext,
                  pillars: (profile.pillars || []).map((p) => ({
                    id: p.id,
                    label: p.displayLabel || p.label || p.id,
                    score: p.score ?? null,
                    elo: p.elo ?? null,
                    band: p.band || 'steady'
                  }))
                });
              }}
              label="Share DNA Card"
              testId="share-dna-card"
              title="Copy or share your Chess DNA profile card"
            />
          )}
          {profile && (
            <AiExplainButton
              aiSettings={resolvedAi}
              prompt={`Analyze my Chess DNA profile for ${displayName} (baseline ${profile.baselineElo} Elo across ${profile.totalGames} games): ${(profile.weakestFirst || []).map((d) => `${d.displayLabel} ${d.elo ?? 'unrated'}`).join(', ')}. Give me a concise improvement plan.`}
              review={library?.[0]?.review || null}
              label="Explain more with AI"
              testId="ai-explain-more-dna-page"
              compact
            />
          )}
          <FilterBar
            segments={TIME_CONTROL_OPTIONS}
            activeSegment={timeControl}
            onSegmentChange={setTimeControl}
            segmentLabel="Filter by time control"
          />
          <FilterBar
            segments={rangeSegments}
            activeSegment={String(rangeDays)}
            onSegmentChange={(val) => setRangeDays(Number(val))}
            segmentLabel="Filter by date range"
          />
        </div>
      }
    >

      {!hydrating && library.length === 0 && games.length === 0 && onLoadDemoGames && (
        <div className="occ-empty-demo-strip" data-testid="dna-empty-demo">
          <span>No games yet. Load five demo games to explore Chess DNA.</span>
          <button type="button" className="secondary compact" data-testid="dna-load-demo" onClick={loadDemoGames} disabled={demoBusy}>
            {demoBusy ? <Loader2 size={14} className="gr-spin" aria-hidden="true" /> : <Sparkles size={14} aria-hidden="true" />}
            {demoBusy ? 'Loading demo…' : 'Load Demo Games'}
          </button>
        </div>
      )}

      {/* Deep-Dive Report Sub-Navigation */}
      <nav ref={dnaSubnavRef} className="dna-subnav" aria-label="Chess DNA reports" data-testid="dna-report-tabs">
        {REPORT_TABS.map((tab) => {
          const Icon = tab.icon;
          const pillar = tab.id !== 'overview' ? (profile?.pillars?.find((p) => p.id === tab.id) || null) : null;
          return (
            <button
              key={tab.id}
              type="button"
              className={`dna-subnav-btn${activeReport === tab.id ? ' is-active' : ''}`}
              aria-current={activeReport === tab.id ? 'page' : undefined}
              onClick={() => setActiveReport(tab.id)}
              data-testid={`dna-tab-${tab.id}`}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{tab.label}</span>
              {pillar?.elo ? <small>{pillar.elo}</small> : null}
            </button>
          );
        })}
      </nav>

      {activeReport === 'opening' ? (
        activeDeepReport ? (
          <OpeningsReportView report={activeDeepReport} onBack={() => setActiveReport('overview')} />
        ) : (
          <LoadingPanel testId="dna-opening-loading" label="Analyzing opening patterns…" />
        )
      ) : activeReport === 'blunders' ? (
        blundersState.report ? (
          <BlundersReportView report={blundersState.report} onBack={() => setActiveReport('overview')} onOpenGame={onOpenGame} />
        ) : (
          <LoadingPanel
            testId="dna-blunders-loading"
            label={`Analyzing blunder patterns…${blundersState.total > 0 ? ` ${blundersState.done}/${blundersState.total} games` : ''}`}
          />
        )
      ) : activeReport === 'tactics' ? (
        tacticsState.report ? (
          <TacticsReportView report={tacticsState.report} onBack={() => setActiveReport('overview')} onOpenGame={onOpenGame} />
        ) : (
          <LoadingPanel
            testId="dna-tactics-loading"
            label={`Analyzing tactical motifs…${tacticsState.total > 0 ? ` ${tacticsState.done}/${tacticsState.total} games` : ''}`}
          />
        )
      ) : activeReport === 'conversion' ? (
        activeDeepReport ? (
          <ConversionReportView report={activeDeepReport} onBack={() => setActiveReport('overview')} onOpenGame={onOpenGame} />
        ) : (
          <LoadingPanel testId="dna-conversion-loading" label="Analyzing conversion patterns…" />
        )
      ) : activeReport === 'clock' ? (
        activeDeepReport ? (
          <ClockReportView report={activeDeepReport} onBack={() => setActiveReport('overview')} />
        ) : (
          <LoadingPanel testId="dna-clock-loading" label="Analyzing clock usage…" />
        )
      ) : !profile ? (
        <LoadingPanel
          testId="dna-profile-loading"
          label={`Analyzing your saved games…${profileProgress?.done ? ` ${profileProgress.done} analyzed` : ''}`}
        />
      ) : <>

      {/* Panel 1: How you are playing (Gauge + Win rate / Accuracy / Rating + Sparkline) */}
      <BentoCard className="dna-overview" title="How you are playing">
        <div className="dna-overview-grid">
          <EloGauge elo={profile.estimatedElo} />

          <div className="dna-overview-stats">
            <div className="dna-stat-row">
              <div className="dna-stat-label">
                <Trophy size={14} aria-hidden="true" />
                <span>Win rate</span>
              </div>
              {profile.last30.total > 0 && (
                <div className="dna-wdl-bar" aria-label={`${profile.last30.won} won, ${profile.last30.drawn} drawn, ${profile.last30.lost} lost`}>
                  <i className="is-win" style={{ width: `${(profile.last30.won / profile.last30.total) * 100}%` }} />
                  <i className="is-draw" style={{ width: `${(profile.last30.drawn / profile.last30.total) * 100}%` }} />
                  <i className="is-loss" style={{ width: `${(profile.last30.lost / profile.last30.total) * 100}%` }} />
                </div>
              )}
              <strong className="dna-stat-big">{profile.winRate !== null ? `${profile.winRate}%` : '—'}</strong>
            </div>

            <div className="dna-stat-row">
              <div className="dna-stat-label">
                <Target size={14} aria-hidden="true" />
                <span>Accuracy</span>
              </div>
              <strong className="dna-stat-big">{profile.averageAccuracy !== null ? `${profile.averageAccuracy}%` : '—'}</strong>
            </div>

            <div className="dna-stat-row">
              <div className="dna-stat-label">
                <Activity size={14} aria-hidden="true" />
                <span>Rating</span>
                {profile.topPercent !== null && <span className="dna-top-pct">Top {profile.topPercent}%</span>}
              </div>
              <div className="dna-rating-line">
                <strong className="dna-stat-big">{profile.rating.now ?? '—'}</strong>
                {profile.rating.delta !== 0 && (
                  <span className={`dna-elo-delta ${profile.rating.delta > 0 ? 'up' : 'down'}`}>
                    {profile.rating.delta > 0 ? `↑ +${profile.rating.delta}` : `↓ ${profile.rating.delta}`}
                  </span>
                )}
              </div>
            </div>
          </div>

          <RatingSparkChart rating={profile.rating} />
        </div>

        {profile.peerComparisons.length > 0 && (
          <div
            className="dna-peer-compare"
            id="dna-region-peer"
            data-adaptive-region="dna-peer"
            hidden={adaptiveCramped && !breakdownOpen}
            data-testid="dna-peer-compare"
          >
            <div className="dna-peer-head">
              <strong>How you compare</strong>
              <span>Against rated {profile.peerElo} Elo peers</span>
            </div>
            <ul className="dna-peer-list">
              {profile.peerComparisons.map((entry) => (
                <li
                  key={entry.key}
                  className={`dna-peer-item is-${peerTone(entry.peer.tier)}`}
                  title={entry.peer.deltaText}
                >
                  <span className="dna-peer-metric">{entry.label}</span>
                  <span className="dna-peer-you">You: <strong>{entry.formattedValue}</strong></span>
                  <span className="dna-peer-avg">{entry.peerElo} avg: <strong>{formatPeerMean(entry.key, entry.peer.peerMean)}</strong></span>
                  <span className="dna-peer-tier">{formatPeerRank(entry.peer)} · {formatPeerOutcome(entry.key, entry.peer.tier)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {profile.calibration.totalGames > 0 && (
          <p className="dna-calibration-note" data-testid="dna-calibration-note">
            Calibrated on {profile.calibration.totalGames.toLocaleString()} real Chess.com games analyzed with Stockfish 19
            {profile.calibration.reviewDepth ? ` at depth ${profile.calibration.reviewDepth}` : ''}.
            {' '}Peer averages and your estimated Elo come from that measured sample, not a guessed formula.
          </p>
        )}
      </BentoCard>

      {adaptiveCramped && (
        <div className="occ-adaptive-disclosure-bar" data-testid="dna-adaptive-bar">
          <button
            type="button"
            className="occ-adaptive-toggle"
            data-adaptive-toggle="dna-breakdown"
            aria-expanded={breakdownOpen}
            aria-controls={[
              ...(profile?.peerComparisons?.length > 0 ? ['dna-region-peer'] : []),
              'dna-region-last30',
              'dna-region-activity',
              'dna-region-tactics'
            ].join(' ')}
            onClick={() => setBreakdownOpen((v) => !v)}
          >
            {breakdownOpen ? 'Show less' : 'Show full breakdown'}
          </button>
        </div>
      )}

      {/* Panel 2: Your last 30 games (Flat RailSection) */}
      <RailSection
        divided
        id="dna-region-last30"
        adaptiveRegion="dna-last30"
        hidden={adaptiveCramped && !breakdownOpen}
        className="dna-last30"
        title="Your last 30 games"
        meta={
          <div className="dna-last30-summary">
            <span><b className="dot is-win" /> {profile.last30.won} won</span>
            <span><b className="dot is-draw" /> {profile.last30.drawn} drawn</span>
            <span><b className="dot is-loss" /> {profile.last30.lost} lost</span>
            {profile.last30.bestStreak >= 2 && (
              <span className="dna-streak-count"><Flame size={14} aria-hidden="true" /> {profile.last30.bestStreak}</span>
            )}
          </div>
        }
      >
        {profile.last30.items.length > 0 ? (
          <div className="dna-last30-tiles" data-testid="dna-last30-strip">
            {profile.last30.items.map((item, idx) => (
              <span
                key={`${item.key || item.id || idx}`}
                className={`dna-tile is-${item.outcome}${idx === profile.last30.items.length - 1 ? ' is-latest' : ''}`}
                title={`${item.title} · ${item.outcome}${item.rating ? ` (${item.rating})` : ''}`}
              >
                {item.onStreak ? <Flame size={13} aria-hidden="true" /> : null}
              </span>
            ))}
            {Array.from({ length: Math.max(0, 30 - profile.last30.items.length) }).map((_, idx) => (
              <span key={`empty-${idx}`} className="dna-tile is-empty" aria-hidden="true" />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Activity size={18} aria-hidden="true" />}
            title="No recent games yet"
            description="Review a game to fill your last 30 results."
            action={onNavigate ? (
              <button type="button" className="primary compact" onClick={() => onNavigate('review')}>
                Review a game
              </button>
            ) : null}
          />
        )}
      </RailSection>

      {/* Panel 3: Your Elos (5 vertical pillars) + Activity Heatmap */}
      <div className="dna-middle-grid">
        <BentoCard
          className="dna-pillars-card"
          testId="dna-elo-pillars"
          title="Your Elos"
          meta={hasBaseline ? `Baseline ${profile.baselineElo} Elo` : 'Import games to establish baseline'}
        >
          <div className="dna-pillars-stage">
            <div className="dna-pillars-baseline-label">
              <span>Rating</span>
              <strong>{hasBaseline ? profile.baselineElo : '—'}</strong>
              {profile.topPercent !== null && <small>Top {profile.topPercent}%</small>}
            </div>
            <div className="dna-pillars-bars">
              {hasBaseline && (
                <div
                  className="dna-baseline-rule"
                  style={{ bottom: `calc(${baselineLinePct}% + 36px)` }}
                  aria-hidden="true"
                />
              )}
              {profile.pillars.map((dim) => {
                const Icon = DNA_ICONS[dim.id] || Activity;
                const pct = pillarPercent(dim.elo);
                const above = dim.elo !== null && dim.elo >= profile.baselineElo;
                return (
                  <button
                    type="button"
                    className="dna-pillar-col is-clickable"
                    key={dim.id}
                    data-pillar={dim.id}
                    onClick={() => setActiveReport(dim.id)}
                    title={dim.peer
                      ? `Open ${dim.displayLabel} report · ${dim.peer.elo} avg score ${dim.peer.mean} · ${formatPeerRank(dim.peer)}`
                      : `Open ${dim.displayLabel} report`}
                  >
                    <span className={`dna-pillar-elo${dim.elo === null ? ' is-empty' : above ? ' is-above' : ' is-below'}`}>
                      {dim.elo !== null ? dim.elo : '—'}
                    </span>
                    <div className="dna-pillar-track">
                      <div
                        className={`dna-pillar-fill${above ? ' is-above' : ''}`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="dna-pillar-icon" aria-hidden="true"><Icon size={16} /></span>
                    <span className="dna-pillar-name">{dim.displayLabel}</span>
                    {dim.peer && (
                      <span className="dna-pillar-peer">{formatPeerRank(dim.peer)}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </BentoCard>

        <BentoCard
          id="dna-region-activity"
          adaptiveRegion="dna-activity"
          hidden={adaptiveCramped && !breakdownOpen}
          className="dna-activity-card"
          title="Activity"
          meta={
            <div className="dna-activity-totals">
              <span><strong>{profile.activity.totalPlayed}</strong> games</span>
              <span aria-hidden="true">·</span>
              <span><strong>{profile.activity.totalReviewed}</strong> analyzed</span>
            </div>
          }
        >
          <div className="dna-heatmap" role="grid" aria-label="12-week chess activity">
            {profile.activity.weeks.map((week, wIdx) => (
              <div className="dna-heatmap-col" key={wIdx}>
                {week.map((cell) => (
                  <span
                    role="gridcell"
                    tabIndex={0}
                    key={cell.date}
                    className={`dna-heat-cell lvl-${cell.level}${cell.isToday ? ' is-today' : ''}${cell.reviewed > 0 ? ' has-review' : ''}`}
                    title={`${cell.label}: ${cell.played} games, ${cell.reviewed} analyzed`}
                    aria-label={`${cell.label}: ${cell.played} games, ${cell.reviewed} analyzed`}
                    onMouseEnter={() => setHoveredCell(cell)}
                    onFocus={() => setHoveredCell(cell)}
                  />
                ))}
              </div>
            ))}
          </div>
          <div className="dna-heatmap-foot">
            <span>
              {hoveredCell
                ? `${hoveredCell.label} · ${hoveredCell.played} game${hoveredCell.played === 1 ? '' : 's'}${hoveredCell.reviewed ? ` · ${hoveredCell.reviewed} analyzed` : ''}`
                : 'Last 12 weeks · dot = analyzed game'}
            </span>
          </div>
        </BentoCard>
      </div>

      {/* Panel 4: Chess DNA Report — Your five parts, weakest first (Flat RailSection) */}
      <RailSection
        divided
        className="dna-report-v2"
        testId="dna-weakest-first"
        eyebrow="Chess DNA report"
        title="Your five parts, weakest first"
        meta={`${profile.reviewedGames} analyzed game${profile.reviewedGames === 1 ? '' : 's'}${profile.commonControl ? ` · ${profile.commonControl}` : ''}`}
      >

        <div className="dna-rows">
          {profile.weakestFirst.map((dim) => {
            const Icon = DNA_ICONS[dim.id] || Activity;
            const tone = trendTone(dim.eloDelta);
            const TrendIcon = tone === 'up' ? TrendingUp : tone === 'down' ? TrendingDown : Minus;
            const deltaText = Number.isFinite(dim.eloDelta) && dim.eloDelta !== 0
              ? `${dim.eloDelta > 0 ? '+' : ''}${dim.eloDelta}`
              : '—';

            return (
              <article className={`dna-row${dim.elo === null ? ' is-empty' : ''}`} key={dim.id} data-dimension={dim.id}>
                <span className="dna-row-icon" aria-hidden="true"><Icon size={18} /></span>
                <div className="dna-row-main">
                  <div className="dna-row-top">
                    <button type="button" className="dna-row-label-btn" onClick={() => setActiveReport(dim.id)}>
                      <span className="dna-row-label">{dim.displayLabel}</span>
                      <span className="dna-row-open-hint">View report →</span>
                    </button>
                    <span className={`dna-band ${dim.band}`}>{dim.band === 'insufficient' ? 'Not enough data' : (BAND_LABELS[dim.band] || dim.band)}</span>
                    <span className="dna-row-score" data-testid={`dna-elo-${dim.id}`}>
                      {dim.elo === null ? '—' : dim.elo}
                      <small>{dim.elo === null ? 'no data' : ' Elo'}</small>
                    </span>
                  </div>
                  <div
                    className="dna-track"
                    role="img"
                    aria-label={`${dim.displayLabel}: ${dim.elo === null ? 'not enough data yet' : `${dim.elo} Elo`}`}
                  >
                    <i style={{ width: `${eloBarPercent(dim.elo)}%` }} />
                  </div>
                  <small className="dna-row-detail">{dim.detail}</small>
                  <small className="dna-row-meta">
                    {dim.sample.games} game{dim.sample.games === 1 ? '' : 's'} · {dim.sample.moves} move{dim.sample.moves === 1 ? '' : 's'}
                    {dim.estimatedFromSmallSample ? ' · early estimate' : ` · confidence: ${dim.confidence}`}
                  </small>
                  {dim.peer && (
                    <small className="dna-row-peer" title={dim.peer.deltaText}>
                      {dim.peer.elo} avg: {dim.peer.mean} · {formatPeerRank(dim.peer)} · {dim.peer.tier}
                    </small>
                  )}
                  <div className="button-row" data-testid={`dna-actions-${dim.id}`}>
                    <button
                      type="button"
                      className="secondary compact"
                      data-testid={`dna-practice-${dim.id}`}
                      onClick={() => navigateToPath((DNA_PRACTICE_PATHS[dim.id] || (() => '/audit?tab=queue'))(), onNavigate)}
                    >
                      Train {dim.displayLabel.toLowerCase()}
                    </button>
                    {dim.evidence.length > 0 && (
                      <ExplainMoreButton
                        compact
                        testId={`explain-more-dna-${dim.id}`}
                        sheetTitle={`Explain your ${dim.displayLabel.toLowerCase()} report`}
                        onNavigate={onNavigate}
                        context={{
                          fen: dim.evidence[0]?.fen || dim.evidence[0]?.prevFen || '',
                          opening: `Chess DNA · ${dim.displayLabel}`,
                          openingStats: dim.elo === null ? 'Not enough rated moves yet.' : `${dim.elo} Elo from ${dim.sample.games} games and ${dim.sample.moves} moves.`,
                          threat: dim.detail,
                          title: `Chess DNA · ${dim.displayLabel}`,
                          playedMove: dim.evidence[0]?.san || '',
                          bestMove: dim.evidence[0]?.bestMoveSan || dim.evidence[0]?.bestMove || '',
                          stockfishPv: dim.evidence[0]?.bestMoveSan || dim.evidence[0]?.bestMove || ''
                        }}
                      />
                    )}
                  </div>
                  {dim.evidence.length > 0 && (
                    <details className="dna-evidence">
                      <summary>Key moves ({dim.evidence.length})</summary>
                      <ul>
                        {dim.evidence.map((item, index) => (
                          <li key={`${item.gameKey}-${item.ply}-${index}`}>
                            <strong>{evidenceTitle(item)}</strong>
                            <small>
                              {item.winDrop === null ? '' : `-${item.winDrop} win%`}
                              {item.opponent ? ` · vs ${item.opponent}` : ''}
                              {item.date ? ` · ${item.date}` : ''}
                            </small>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
                <span className={`dna-delta ${tone}`} title={dim.trend?.note || 'Elo trend across recent games'}>
                  <TrendIcon size={13} aria-hidden="true" />
                  {deltaText}
                </span>
              </article>
            );
          })}
        </div>
        <p className="dna-caption">
          {hasBaseline
            ? `Estimated from your games against rated ${profile.baselineElo} Elo peers.`
            : 'Review games to build your Elo baseline.'}
          {profile.calibration.totalGames > 0
            ? ` Calibrated on ${profile.calibration.totalGames.toLocaleString()} real Chess.com games analyzed with Stockfish 19${profile.calibration.reviewDepth ? ` at depth ${profile.calibration.reviewDepth}` : ''}.`
            : ''}
        </p>
      </RailSection>

      {/* Panel 5: Tactics collection (Flat RailSection so thumbnail boards never sit inside a card) */}
      <RailSection
        divided
        id="dna-region-tactics"
        adaptiveRegion="dna-tactics"
        hidden={adaptiveCramped && !breakdownOpen}
        className="dna-tactics-card"
        testId="dna-tactics-collection"
        title="Tactics collection"
        meta="From analyzed games"
      >
        <div className="dna-tactics-layout">
          <div ref={dnaTacticsTabsRef} className="dna-tactics-tabs" role="tablist" aria-label="Tactics categories">
            {TACTICS_TABS.map((tab) => {
              const Icon = tab.icon;
              // Match the badge to the cards actually shown for this tab.
              const bucket = dedupeTacticsEntries(profile.tacticsCollection[tab.id] || []);
              const count = (tab.id === tacticTab ? overviewTactics : bucket.slice(0, 4)).length;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={tacticTab === tab.id}
                  className={`dna-tactics-tab${tacticTab === tab.id ? ' is-active' : ''}`}
                  onClick={() => setTacticTab(tab.id)}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{tab.label}</span>
                  <small>{count}</small>
                </button>
              );
            })}
          </div>
          <div
            className={`dna-tactics-grid${overviewTactics.length === 1 ? ' is-single' : ''}`}
            style={{
              '--dna-cols': balancedGridColumns(overviewTactics.length, 4),
              '--dna-cols-sm': balancedGridColumns(overviewTactics.length, 2)
            }}
          >
            {overviewTactics.length > 0 ? overviewTactics.map((entry) => (
              <button
                type="button"
                key={entry.id}
                className="dna-tactic-tile"
                onClick={() => entry.review && onOpenGame?.(entry.review, Number.isFinite(Number(entry.ply)) ? Number(entry.ply) : -1, entry)}
              >
                <div className="dna-tactic-board">
                    <Board
                      fen={entry.prevFen}
                      orientation={entry.color === 'b' ? 'b' : 'w'}
                      bestMove={entry.bestMoveUci || undefined}
                      showCoordinates={false}
                      showFooter={false}
                    />
                  </div>
                  <div className="dna-tactic-meta">
                    <strong>{entry.motifLabel}</strong>
                    <span>{entry.moveNumber}{entry.color === 'b' ? '...' : '.'} {entry.san} · {entry.gameTitle}</span>
                  </div>
                </button>
              )) : (
                <EmptyState
                  icon={tacticTab === 'brilliant' ? <Sparkles size={20} aria-hidden="true" /> : <Puzzle size={20} aria-hidden="true" />}
                  title={tacticTab === 'brilliant' ? 'No brilliant moves yet' : `No ${tacticTab} moments yet`}
                  description={tacticTab === 'brilliant'
                    ? 'Only moves classified exactly as Brilliant appear here. Great and Best moves stay in their own buckets.'
                    : `No ${tacticTab} moments in your games yet.`}
                  action={onNavigate ? (
                    <button type="button" className="primary compact" onClick={() => onNavigate('review')}>
                      Review a game
                    </button>
                  ) : null}
                />
              )}
            </div>
          </div>
      </RailSection>
      </>}
    </HubPageLayout>
  );
}
