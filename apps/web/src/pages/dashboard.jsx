import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowRight, BookOpen, Check, Clock, Compass, Dna, Flame, Loader2, Play, Search,
  Settings, Sparkles, Target, Trophy, Wrench
} from 'lucide-react';
import { activityStreak, buildDailyPlan, dailyTaskEvidence } from '../state/insights.js';
import { buildDnaEloProfile } from '../state/dna-elo.js';
import { computeDashboardAnalytics } from '../state/dashboard-stats.js';
import { readOpeningProgress } from '../state/openings.js';
import { readOpeningDrillProgress } from '../state/openingDrills.js';
import { TrainingAccountScope } from '../components/training-account-scope.jsx';
import { DashboardPuzzleWidget } from '../components/DashboardPuzzleWidget.jsx';
import { MoveQualityIcon } from '../components/MoveQualityIcon.jsx';
import { AiExplainButton } from '../components/AiExplainButton.jsx';
import { isAiExplainAvailable } from '../components/ai-explain-utils.js';
import { BentoCard, EmptyState, HubPageLayout, MetricTile } from '../components/ui/Primitives.jsx';
import { useAdaptiveCramped } from '../components/ui/adaptive-disclosure.jsx';
import { BrandLogo } from '../components/BrandLogo.jsx';
import { buildNextBestStep } from './dashboard-next-step.js';
import '../components/hubs/hubs.css';

const PRIMARY_DESKTOP_ACTIONS = Object.freeze([
  { id: 'review', label: 'Review Game', icon: Activity },
  { id: 'puzzles', label: 'Puzzles', icon: Target },
  { id: 'openings', label: 'Openings', icon: BookOpen },
  { id: 'pacing', label: 'Clock', icon: Clock },
  { id: 'audit', label: 'Blunders', icon: Wrench }
]);

const MOBILE_QUICK_TRAINERS = Object.freeze([
  { id: 'puzzles', title: 'Puzzles', meta: 'Offline + Lichess', icon: Target, accent: 'mint' },
  { id: 'endgames', title: 'Endgames', meta: 'Pawn · Rook · Minor', icon: Trophy, accent: 'amber' },
  { id: 'openings', title: 'Openings', meta: '3,865 ECO · SRS', icon: BookOpen, accent: 'cyan' },
  { id: 'pacing', title: 'Clock', meta: 'Time trouble', icon: Clock, accent: 'amber' },
  { id: 'audit', title: 'Blunders', meta: 'Fix mistakes', icon: Wrench, accent: 'coral' },
  { id: 'telemetry', title: 'Guess GM', meta: 'Titled games', icon: Compass, accent: 'violet' }
]);

const MOVE_QUALITY_ITEMS = Object.freeze([
  { key: 'brilliant', type: 'brilliant', label: 'Brilliant' },
  { key: 'great', type: 'great', label: 'Great' },
  { key: 'best', type: 'best', label: 'Best' },
  { key: 'inaccuracy', type: 'inaccuracy', label: 'Inacc.' },
  { key: 'mistake', type: 'mistake', label: 'Mistake' },
  { key: 'miss', type: 'miss', label: 'Miss' },
  { key: 'blunder', type: 'blunder', label: 'Blunder' }
]);

function AccuracyTrendSparkline({ points }) {
  if (!Array.isArray(points) || points.length < 2) {
    return (
      <p className="dash-empty-inline">
        Review at least 2 games to plot your algorithmic accuracy curve.
      </p>
    );
  }
  const width = 420;
  const height = 88;
  const padX = 12;
  const padY = 12;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const minAcc = Math.max(0, Math.min(...points.map((p) => p.accuracy)) - 8);
  const maxAcc = Math.min(100, Math.max(...points.map((p) => p.accuracy)) + 5);
  const span = Math.max(12, maxAcc - minAcc);

  const coords = points.map((pt, idx) => ({
    x: padX + (idx / (points.length - 1)) * innerW,
    y: padY + (1 - (pt.accuracy - minAcc) / span) * innerH,
    ...pt
  }));
  const linePath = coords.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;
  const last = coords[coords.length - 1];
  const first = coords[0];
  const delta = Math.round((last.accuracy - first.accuracy) * 10) / 10;

  return (
    <div className="dash-trend-box" data-testid="dash-accuracy-trend">
      <div className="dash-trend-head">
        <span>Accuracy trend ({points.length} games)</span>
        <strong className={delta >= 0 ? 'is-pos' : 'is-neg'}>
          {last.accuracy.toFixed(1)}% ({delta >= 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)})
        </strong>
      </div>
      <svg className="dash-trend-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Accuracy trend across ${points.length} reviewed games`}>
        <defs>
          <linearGradient id="dashAccFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--occ-mint)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--occ-mint)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1={padX} y1={padY + innerH * 0.5} x2={width - padX} y2={padY + innerH * 0.5} className="dash-trend-grid" />
        <path d={areaPath} fill="url(#dashAccFill)" />
        <path d={linePath} className="dash-trend-line" />
        {coords.map((pt) => (
          <circle
            key={pt.id}
            cx={pt.x}
            cy={pt.y}
            r={pt.blunders > 0 ? 3.4 : 2.6}
            className={`dash-trend-dot${pt.blunders > 0 ? ' has-blunder' : ''}`}
          >
            <title>{`${pt.title}: ${pt.accuracy.toFixed(1)}%${pt.blunders ? ` (${pt.blunders} blunder${pt.blunders === 1 ? '' : 's'})` : ''}`}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
}

function QuickStartStrip({
  connectedProfile = null,
  isDemoMode = false,
  onQuickImport,
  onLoadDemoGames,
  focusSignal = 0
}) {
  const [provider, setProvider] = useState(() => (connectedProfile?.provider === 'lichess' ? 'lichess' : 'chesscom'));
  const [username, setUsername] = useState('');
  const [importing, setImporting] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (focusSignal > 0 && inputRef.current) {
      inputRef.current.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
      inputRef.current.focus?.();
    }
  }, [focusSignal]);

  const providerLabel = provider === 'lichess' ? 'Lichess' : 'Chess.com';

  const handleImport = async (event) => {
    event.preventDefault();
    if (importing || demoBusy) return;
    const trimmed = username.trim();
    if (!trimmed) {
      setError(`Enter your ${providerLabel} username to import games.`);
      setStatus('');
      inputRef.current?.focus();
      return;
    }
    if (!/^[A-Za-z0-9_-]+$/.test(trimmed)) {
      setError(`Enter a valid ${providerLabel} username (letters, numbers, hyphens, or underscores only).`);
      setStatus('');
      inputRef.current?.focus();
      return;
    }
    setImporting(true);
    setError('');
    setStatus(`Importing games from ${providerLabel}…`);
    try {
      const result = await onQuickImport?.({ provider, username: trimmed });
      const count = Number(result?.count) || 0;
      setStatus(count ? `Imported ${count} game${count === 1 ? '' : 's'} — opening Game Review…` : 'Import complete.');
    } catch (err) {
      setError(String(err?.message || 'Could not import games right now. Check your connection and try again.'));
      setStatus('');
    } finally {
      setImporting(false);
    }
  };

  const handleDemo = async () => {
    if (demoBusy || importing) return;
    setDemoBusy(true);
    setError('');
    setStatus('Loading demo games…');
    try {
      await onLoadDemoGames?.();
      setStatus('Demo games loaded — reviewing in the background.');
    } catch (_err) {
      setError('Could not load demo games right now. Please try again.');
      setStatus('');
    } finally {
      setDemoBusy(false);
    }
  };

  return (
    <section className="dash-quick-start" data-testid="dash-quick-start" aria-label="Quick start">
      <form className="dash-quick-import" onSubmit={handleImport} noValidate>
        <div className="dash-quick-copy">
          <strong>Start with your games</strong>
          <span>{isDemoMode ? 'Import your username to switch to your own games.' : 'Import recent games or explore with demo games.'}</span>
        </div>
        <div className="dash-quick-controls">
          <div className="dash-quick-toggle" role="group" aria-label="Import platform">
            <button
              type="button"
              className={provider === 'chesscom' ? 'is-active' : ''}
              aria-pressed={provider === 'chesscom'}
              data-testid="quick-import-chesscom"
              onClick={() => setProvider('chesscom')}
              disabled={importing}
            >
              Chess.com
            </button>
            <button
              type="button"
              className={provider === 'lichess' ? 'is-active' : ''}
              aria-pressed={provider === 'lichess'}
              data-testid="quick-import-lichess"
              onClick={() => setProvider('lichess')}
              disabled={importing}
            >
              Lichess
            </button>
          </div>
          <label htmlFor="quick-import-username" className="sr-only">{providerLabel} username</label>
          <input
            ref={inputRef}
            id="quick-import-username"
            data-testid="quick-import-username"
            type="text"
            value={username}
            onChange={(event) => { setUsername(event.target.value); if (error) setError(''); }}
            placeholder="Username"
            autoComplete="username"
            disabled={importing || demoBusy}
          />
          <button type="submit" className="primary compact dash-quick-import-btn" data-testid="quick-import-submit" disabled={importing || demoBusy}>
            {importing ? <Loader2 size={14} className="gr-spin" aria-hidden="true" /> : null}
            {importing ? 'Importing…' : 'Import Games'}
          </button>
        </div>
        {(status || error) && (
          <p
            className={`dash-quick-status${error ? ' is-error' : ''}`}
            data-testid={error ? 'quick-import-error' : 'quick-import-status'}
            role={error ? 'alert' : 'status'}
            aria-live="polite"
          >
            {error || status}
          </p>
        )}
      </form>
      {!isDemoMode && (
        <button
          type="button"
          className="dash-quick-demo"
          data-testid="quick-try-demo"
          onClick={handleDemo}
          disabled={demoBusy || importing}
        >
          {demoBusy ? <Loader2 size={15} className="gr-spin" aria-hidden="true" /> : <Sparkles size={15} aria-hidden="true" />}
          <span>{demoBusy ? 'Loading demo…' : 'Try Demo Games'}</span>
        </button>
      )}
    </section>
  );
}

export function DashboardPage({
  library, games = [], progress, ratingView, accountSync, connectedProfile = null, aiSettings = null,
  onNavigate, onOpenGame, onAttempt, onLoadDemoGames = null, onTryDemoGame = null, onQuickImport = null,
  quickImportFocusNonce = 0,
  isMobileViewport = false, onOpenSearch, onOpenSettings
}) {
  const adaptiveCramped = useAdaptiveCramped('hub');
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  useEffect(() => { setBreakdownOpen(false); }, [adaptiveCramped]);

  const view = ratingView || {
    state: 'estimated',
    rating: progress.rating,
    providerLabel: null,
    timeControl: null,
    title: 'Estimated training rating. This is not an account rating.'
  };
  const ratingValue = view.rating ?? (view.state === 'estimated' ? progress.rating : '—');
  const ratingLabel = view.state === 'not-connected'
    ? 'Account'
    : view.state === 'estimated'
      ? 'Estimated'
      : (view.timeControl || 'Rapid');

  const { tasks } = useMemo(() => buildDailyPlan(library), [library]);
  const openingProgress = useMemo(() => readOpeningProgress(), [library, progress]);
  const openingDrillProgress = useMemo(() => readOpeningDrillProgress(), [library, progress]);
  const completed = useMemo(
    () => dailyTaskEvidence({ library, progress, openingProgress, openingDrillProgress }).completedIds,
    [library, progress, openingProgress, openingDrillProgress]
  );
  const done = tasks.filter((task) => completed.includes(task.id)).length;
  const nextTask = tasks.find((task) => !completed.includes(task.id) && task.available) || tasks[0];
  const nextBestStep = useMemo(
    () => buildNextBestStep({ library, games, progress }),
    [library, games, progress]
  );
  const nextStepNode = (
    <section
      className="dash-next-step"
      data-testid="dash-next-best-step"
      aria-label="Next best step"
      style={{
        display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px',
        padding: '14px 16px', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', background: 'var(--card)', color: 'var(--card-foreground)'
      }}
    >
      <div style={{ display: 'grid', gap: '3px', minWidth: 0, flex: '1 1 240px' }}>
        <span className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Sparkles size={12} aria-hidden="true" /> {nextBestStep.eyebrow} · {nextBestStep.meta}
        </span>
        <strong style={{ fontSize: 'var(--text-lg)' }} data-testid="dash-next-best-step-title">{nextBestStep.title}</strong>
        <span style={{ color: 'var(--muted-foreground)', fontSize: 'var(--text-sm)' }}>{nextBestStep.description}</span>
      </div>
      <button type="button" className="primary compact" data-testid="dash-next-best-step-action" onClick={() => onNavigate(nextBestStep.route)}>
        {nextBestStep.actionLabel} <ArrowRight size={14} aria-hidden="true" />
      </button>
    </section>
  );

  const dnaProfile = useMemo(
    () => buildDnaEloProfile({ library, games, progress, accountSync, rangeDays: 0, includeTacticsCollection: false }),
    [library, games, progress, accountSync]
  );
  const scopeGames = useMemo(() => [...library, ...games], [library, games]);
  const streak = useMemo(
    () => activityStreak({ library, progress, openingProgress, openingDrillProgress }),
    [library, progress, openingProgress, openingDrillProgress]
  );

  const analytics = useMemo(
    () => computeDashboardAnalytics({
      library,
      games,
      progress,
      accountSync,
      openingProgress,
      openingDrillProgress,
      dnaProfile
    }),
    [library, games, progress, accountSync, openingProgress, openingDrillProgress, dnaProfile]
  );

  const aiEnabled = isAiExplainAvailable(aiSettings);
  const latest = analytics.recentGames[0] || null;
  const weakestPillar = analytics.weakestPillar;
  const hasAnyGames = games.length > 0 || library.length > 0 || analytics.overview.totalGamesTracked > 0;
  const loadDemo = onLoadDemoGames || onTryDemoGame;
  const isDemoMode = Boolean(connectedProfile?.isDemo);
  const showQuickStart = Boolean(loadDemo && onQuickImport && (!hasAnyGames || isDemoMode));
  const quickStartNode = showQuickStart ? (
    <QuickStartStrip
      connectedProfile={connectedProfile}
      isDemoMode={isDemoMode}
      onQuickImport={onQuickImport}
      onLoadDemoGames={loadDemo}
      focusSignal={quickImportFocusNonce}
    />
  ) : null;

  const dnaAiPrompt = useMemo(() => {
    const pillarSummary = analytics.dnaPillars
      .map((p) => `${p.label}: ${p.elo !== null ? `${p.elo} Elo` : 'unrated'}`)
      .join(', ');
    return [
      `Analyze my current Chess DNA profile (baseline ${analytics.overview.baselineElo} Elo): ${pillarSummary}.`,
      analytics.overview.avgAccuracy !== null ? `My average reviewed accuracy is ${analytics.overview.avgAccuracy}% with ${analytics.overview.blundersPerGame} blunders/game.` : '',
      weakestPillar ? `My weakest pillar is ${weakestPillar.label}. Give me a concrete 3-step training focus.` : 'Give me a concrete training focus.'
    ].filter(Boolean).join(' ');
  }, [analytics, weakestPillar]);

  // ── MOBILE DASHBOARD: task-first hierarchy (Plan → Snapshot → Trainers) ────
  if (isMobileViewport) {
    const mobileRatingLabel = view.state === 'not-connected' ? 'Rating' : ratingLabel;
    const mobileShortcuts = aiEnabled
      ? [...MOBILE_QUICK_TRAINERS, { id: 'coach', title: 'Coach AI', meta: 'Ask about games', icon: Sparkles, accent: 'mint' }]
      : MOBILE_QUICK_TRAINERS;

    return (
      <HubPageLayout className="dash dash-mobile" testId="dash-mobile-view">
        <div className="dash-mobile-utils" data-testid="dash-mobile-utils">
          <div className="dash-mobile-utils-left">
            <BrandLogo size={20} showBeta={false} className="dash-mobile-brand" />
            <span className="dash-mobile-utils-date">
              {new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
            </span>
            <span className="dash-mobile-streak-chip" aria-label={`${streak} day streak`}>
              <Flame size={13} strokeWidth={2.2} aria-hidden="true" />
              <span>{streak}d</span>
            </span>
          </div>
          <div className="dash-mobile-utils-actions">
            {onOpenSearch && (
              <button
                type="button"
                className="dash-mobile-util-btn"
                onClick={onOpenSearch}
                aria-label="Search pages and actions"
              >
                <Search size={19} strokeWidth={1.85} aria-hidden="true" />
              </button>
            )}
            {onOpenSettings && (
              <button
                type="button"
                className="dash-mobile-util-btn"
                onClick={onOpenSettings}
                aria-label="Settings"
              >
                <Settings size={19} strokeWidth={1.85} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="dash-mobile-stack">
          {quickStartNode}
          {nextStepNode}
          <BentoCard
            className="dash-card dash-plan"
            eyebrow={`${new Date().toLocaleDateString(undefined, { weekday: 'long' })} · Daily plan`}
            meta={`${done}/${tasks.length} done`}
            testId="dash-daily-plan"
            titleId="dash-plan-title"
            footer={
              <button
                type="button"
                className="primary dash-start"
                onClick={() => (nextTask.id === 'review' && nextTask.gameItem ? onOpenGame(nextTask.gameItem) : onNavigate(nextTask.section))}
              >
                <Play size={15} aria-hidden="true" />
                {nextTask.id === 'review' ? 'Start review' : 'Continue plan'}
              </button>
            }
          >
            <h1 id="dash-plan-title" className="dash-mobile-plan-title">Today’s training</h1>
            <ol className="dash-tasks">
              {tasks.map((task, index) => (
                <li className={completed.includes(task.id) ? 'is-done' : undefined} key={task.id}>
                  <button
                    type="button"
                    className="dash-task-button"
                    onClick={() => (task.id === 'review' && task.gameItem ? onOpenGame(task.gameItem) : onNavigate(task.section))}
                  >
                    <span className="dash-task-number">
                      {completed.includes(task.id) ? <Check size={15} aria-label="Done" /> : String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="dash-task-title">{task.title}</span>
                    <span className="dash-task-minutes">{task.minutes}m</span>
                  </button>
                </li>
              ))}
            </ol>
          </BentoCard>

          <DashboardPuzzleWidget
            progress={progress}
            onAttempt={onAttempt}
            onOpenPuzzles={() => onNavigate('puzzles')}
          />

          <BentoCard className="dash-card dash-mobile-snapshot" ariaLabel="Quick snapshot" compact>
            <div className="dash-numbers-row">
              <MetricTile inset label={mobileRatingLabel} value={ratingValue} title={view.title} />
              <MetricTile
                inset
                label={analytics.overview.avgAccuracy !== null ? 'Avg accuracy' : 'Solved'}
                value={analytics.overview.avgAccuracy !== null ? `${analytics.overview.avgAccuracy}%` : analytics.overview.puzzlesSolved}
                badge={analytics.overview.overallGrade ? (
                  <span
                    className={`quality-notation ${analytics.overview.overallGrade.type}`}
                    data-testid="dash-mobile-overall-icon"
                    title={`Overall game score: ${analytics.overview.overallGrade.label}`}
                    aria-label={`Overall game classification: ${analytics.overview.overallGrade.label}`}
                  >
                    <MoveQualityIcon type={analytics.overview.overallGrade.type} size={10} strokeWidth={2.9} />
                  </span>
                ) : null}
              />
              <MetricTile inset label="Streak" value={`${streak}d`} />
            </div>

            <div className="dash-mobile-snapshot-links">
              {latest ? (
                <button type="button" className="dash-mobile-continue-row" onClick={() => onOpenGame(latest.item)}>
                  <div className="dash-mobile-game-info">
                    <strong>{latest.title}</strong>
                    <span>{latest.opening}{latest.accuracy !== null ? ` · ${latest.accuracy}%` : ''}</span>
                  </div>
                  <div className="dash-mobile-game-trail">
                    {latest.overallGrade && (
                      <span
                        className={`quality-notation ${latest.overallGrade.type}`}
                        title={`Overall game score: ${latest.overallGrade.label}`}
                        aria-label={`Overall game score: ${latest.overallGrade.label}`}
                      >
                        <MoveQualityIcon type={latest.overallGrade.type} size={11} strokeWidth={2.9} />
                      </span>
                    )}
                    <ArrowRight size={15} aria-hidden="true" />
                  </div>
                </button>
              ) : hasAnyGames ? (
                <button
                  type="button"
                  className="dash-mobile-continue-row"
                  data-testid="dash-mobile-continue-review"
                  onClick={() => onNavigate('review')}
                >
                  <div className="dash-mobile-game-info">
                    <strong>Open your saved games</strong>
                    <span>{games.length || library.length || analytics.overview.totalGamesTracked} game{(games.length || library.length || analytics.overview.totalGamesTracked) === 1 ? '' : 's'} ready in Game Review</span>
                  </div>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  className="dash-mobile-continue-row"
                  data-testid="dash-mobile-try-demo"
                  onClick={() => (loadDemo ? loadDemo() : onNavigate('review'))}
                >
                  <div className="dash-mobile-game-info">
                    <strong>Try Demo Games</strong>
                    <span>Instant Stockfish review · no account needed</span>
                  </div>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              )}

              <button type="button" className="dash-mobile-dna-link" onClick={() => onNavigate('dna')}>
                <span><Dna size={14} aria-hidden="true" /> Full Stats &amp; Chess DNA</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </BentoCard>
        </div>

        <nav className="dash-mobile-quick-rail" aria-label="Quick training modes" data-testid="dash-mobile-quick-rail">
          {mobileShortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`dash-mobile-quick-card is-${item.accent}`}
                data-testid={`dash-quick-${item.id}`}
                onClick={() => onNavigate(item.id)}
              >
                <span className="dash-mobile-quick-icon" aria-hidden="true">
                  <Icon size={17} strokeWidth={2} />
                </span>
                <strong>{item.title}</strong>
                <span>{item.meta}</span>
              </button>
            );
          })}
        </nav>
      </HubPageLayout>
    );
  }

  // ── DESKTOP DASHBOARD: Compact Header + KPI Strip + Plan/Puzzle + Deep Stats ──
  const { overview, moveQuality, phaseAccuracy, dnaPillars, recentGames, accuracyTrend } = analytics;
  const todayLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

  return (
    <HubPageLayout
      className="dash dash-desktop"
      testId="dash-desktop-view"
      eyebrow={<><Flame size={12} aria-hidden="true" /> {todayLabel} · {streak}d streak</>}
      title="Dashboard"
      actions={
        <div className="dash-top-bar">
          <nav className="dash-top-shortcuts" aria-label="Quick training shortcuts" data-testid="dash-top-shortcuts">
            {PRIMARY_DESKTOP_ACTIONS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="dash-shortcut-btn"
                  data-testid={`dash-shortcut-${item.id}`}
                  onClick={() => onNavigate(item.id)}
                >
                  <Icon size={14} strokeWidth={2} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            {aiEnabled && (
              <button
                type="button"
                className="dash-shortcut-btn is-ai"
                data-testid="dash-shortcut-coach"
                onClick={() => onNavigate('coach')}
              >
                <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
                <span>Coach AI</span>
              </button>
            )}
          </nav>
          {aiEnabled && (
            <div className="dash-mode-divider" data-testid="dash-ai-mode-status">
              <span className="is-ai-on">AI Coach enabled</span>
            </div>
          )}
        </div>
      }
    >
      {quickStartNode}
      {nextStepNode}

      {/* Row 1: KPI strip */}
      <section className="dash-kpi-strip" aria-label="Algorithmic performance summary" data-testid="dash-kpi-strip">
        <MetricTile
          className="dash-kpi-cell"
          title={view.title}
          label={`${ratingLabel} Rating`}
          value={ratingValue}
          sub={`${overview.totalGamesTracked} tracked game${overview.totalGamesTracked === 1 ? '' : 's'}`}
        />

        <MetricTile
          className="dash-kpi-cell"
          label="Avg Accuracy"
          value={overview.avgAccuracy !== null ? `${overview.avgAccuracy.toFixed(1)}%` : '—'}
          badge={overview.overallGrade ? (
            <span
              className={`quality-notation ${overview.overallGrade.type}`}
              data-testid="dash-overall-grade-icon"
              role="img"
              aria-label={`Overall game classification: ${overview.overallGrade.label}`}
              title={`Overall game score: ${overview.overallGrade.label} (${overview.overallGrade.score}%)`}
            >
              <MoveQualityIcon type={overview.overallGrade.type} size={11} strokeWidth={2.9} />
            </span>
          ) : null}
          sub={overview.gamesReviewed > 0 ? `Across ${overview.gamesReviewed} reviewed` : 'Review a game to derive'}
        />

        <MetricTile
          className="dash-kpi-cell"
          label="Record · Win Rate"
          value={overview.record.winRate !== null ? `${overview.record.winRate.toFixed(0)}%` : '—'}
          sub={overview.record.total > 0
            ? `${overview.record.wins}W · ${overview.record.draws}D · ${overview.record.losses}L`
            : 'No completed games yet'}
        />

        <MetricTile
          className="dash-kpi-cell"
          label="Puzzles Solved"
          value={overview.puzzlesSolved}
          sub={overview.puzzleSolveRate !== null
            ? `${overview.puzzleSolveRate.toFixed(0)}% solve rate`
            : `${overview.openingLinesDrilled} opening lines drilled`}
        />

        <MetricTile
          className="dash-kpi-cell"
          label="Blunders / Game"
          value={overview.blundersPerGame !== null ? overview.blundersPerGame.toFixed(1) : '—'}
          tone={overview.blundersPerGame !== null && overview.blundersPerGame >= 2 ? 'danger' : 'default'}
          sub={`${streak} day activity streak`}
        />
      </section>

      {/* Row 2: Daily Personalized Plan (Left) + Interactive Tactic Puzzle (Right) */}
      <div className="dash-grid dash-grid-hero">
        <BentoCard
          className="dash-card dash-plan-col"
          eyebrow={`${new Date().toLocaleDateString(undefined, { weekday: 'long' })} · Daily plan`}
          title="Today’s plan"
          titleId="dash-plan-title"
          meta={`${done} of ${tasks.length} done`}
          testId="dash-daily-plan"
          footer={
            <>
              <button
                type="button"
                className="primary dash-start"
                onClick={() => (nextTask.id === 'review' && nextTask.gameItem ? onOpenGame(nextTask.gameItem) : onNavigate(nextTask.section))}
              >
                <Play size={15} aria-hidden="true" />
                {nextTask.id === 'review' ? 'Start with review' : 'Continue plan'}
              </button>
              <span className="dash-plan-inline-note">Plan updates as you review and train.</span>
            </>
          }
        >
          <ol className="dash-tasks">
            {tasks.map((task, index) => (
              <li className={completed.includes(task.id) ? 'is-done' : undefined} key={task.id}>
                <button
                  type="button"
                  className="dash-task-button"
                  onClick={() => (task.id === 'review' && task.gameItem ? onOpenGame(task.gameItem) : onNavigate(task.section))}
                >
                  <span className="dash-task-number">
                    {completed.includes(task.id) ? <Check size={16} aria-label="Done" /> : String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="dash-task-title">{task.title}</span>
                  <span className="dash-task-minutes">{task.minutes} min</span>
                </button>
              </li>
            ))}
          </ol>
        </BentoCard>

        <div className="dash-puzzle-col">
          <DashboardPuzzleWidget
            progress={progress}
            onAttempt={onAttempt}
            onOpenPuzzles={() => onNavigate('puzzles')}
          />
        </div>
      </div>

      {adaptiveCramped && (
        <div className="occ-adaptive-disclosure-bar" data-testid="dash-adaptive-bar">
          <button
            type="button"
            className="occ-adaptive-toggle"
            data-adaptive-toggle="dashboard-breakdown"
            aria-expanded={breakdownOpen}
            aria-controls="dash-phase-breakdown dash-telemetry-col"
            onClick={() => setBreakdownOpen((v) => !v)}
          >
            {breakdownOpen ? 'Show less' : 'Show full breakdown'}
          </button>
        </div>
      )}

      {/* Row 3: Statistics-Heavy Desktop Cockpit */}
      <div className="dash-grid dash-grid-analytics" data-testid="dash-analytics-cockpit">
        {/* Left: 5-Pillar Chess DNA + Algorithmic Phase Accuracy */}
        <BentoCard
          className="dash-card dash-dna-col"
          eyebrow="Chess DNA"
          title="Performance by skill"
          titleId="dash-dna-title"
          action={
            <button type="button" className="dash-link-btn" onClick={() => onNavigate('dna')}>
              Open Chess DNA <ArrowRight size={13} aria-hidden="true" />
            </button>
          }
          footer={
            <>
              <button
                type="button"
                className="dash-ghost-sm"
                onClick={() => onNavigate(weakestPillar?.route || 'dna')}
              >
                Train {(weakestPillar?.label || 'tactics').toLowerCase()}
              </button>
              <AiExplainButton
                aiSettings={aiSettings}
                prompt={dnaAiPrompt}
                review={library?.[0]?.review || null}
                label="Explain my DNA with AI"
                testId="ai-explain-more-dna"
                compact
              />
            </>
          }
        >
          <TrainingAccountScope accountSync={accountSync} library={scopeGames} compact />

          <div className="dash-dna-pillars" data-testid="dash-dna-pillars">
            {dnaPillars.map((pillar) => (
              <button
                type="button"
                key={pillar.id}
                className="dash-pillar-row"
                onClick={() => onNavigate(pillar.route)}
              >
                <span className="dash-pillar-name">{pillar.label}</span>
                <div className={`dash-bar ${pillar.tone}`}>
                  <i style={{ width: `${pillar.pct}%` }} />
                </div>
                <strong className="dash-pillar-elo">{pillar.elo === null ? '—' : `${pillar.elo}`}</strong>
                <span className={`dash-pillar-delta ${pillar.delta === null ? '' : pillar.delta >= 0 ? 'is-pos' : 'is-neg'}`}>
                  {pillar.delta === null ? '' : pillar.delta >= 0 ? `+${pillar.delta}` : `${pillar.delta}`}
                </span>
              </button>
            ))}
          </div>

          <div
            className="dash-phase-block"
            id="dash-phase-breakdown"
            data-adaptive-region="dashboard-phase"
            hidden={adaptiveCramped && !breakdownOpen}
            data-testid="dash-phase-accuracy"
          >
            <span className="dash-sub-label">Phase &amp; tactics classification</span>
            <div className="dash-phase-grid">
              {Object.entries(phaseAccuracy).map(([key, phase]) => (
                <div className="dash-phase-item" key={key} data-testid={`dash-phase-${key}`}>
                  <div className="dash-phase-top">
                    <span className="dash-phase-name">{phase.label}</span>
                    {phase.grade && (
                      <span
                        className={`quality-notation ${phase.grade.type}`}
                        data-testid={`dash-phase-icon-${key}`}
                        role="img"
                        aria-label={`${phase.label} classification: ${phase.grade.label}`}
                        title={`${phase.label}: ${phase.grade.label} (${phase.grade.score}%)`}
                      >
                        <MoveQualityIcon type={phase.grade.type} size={11} strokeWidth={2.9} />
                      </span>
                    )}
                  </div>
                  <strong className="dash-phase-val">{phase.accuracy !== null ? `${phase.accuracy.toFixed(1)}%` : '—'}</strong>
                  <span className="dash-phase-meta">
                    {phase.moves > 0
                      ? `${phase.grade ? `${phase.grade.label} · ` : ''}${phase.moves} moves`
                      : 'No data'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </BentoCard>

        {/* Right: Move Quality Distribution + Accuracy Trend + Recent Reviewed Games */}
        <BentoCard
          id="dash-telemetry-col"
          adaptiveRegion="dashboard-telemetry"
          hidden={adaptiveCramped && !breakdownOpen}
          className="dash-card dash-telemetry-col"
          eyebrow="Move Quality & Accuracy"
          title={moveQuality.totalMoves > 0 ? `${moveQuality.totalMoves} classified moves` : 'Move quality'}
          titleId="dash-telemetry-title"
          meta={moveQuality.goodRate !== null
            ? `${moveQuality.goodRate.toFixed(0)}% sound · ${moveQuality.errorRate?.toFixed(0) ?? 0}% errors`
            : null}
        >
          <div className="dash-mq-grid" data-testid="dash-move-quality">
            {MOVE_QUALITY_ITEMS.map((item) => (
              <div className="dash-mq-cell" key={item.key}>
                <span className={`quality-notation ${item.type}`} aria-hidden="true">
                  <MoveQualityIcon type={item.type} size={11} strokeWidth={2.9} />
                </span>
                <strong className="dash-mq-count">{moveQuality[item.key]}</strong>
                <span className="dash-mq-label">{item.label}</span>
              </div>
            ))}
          </div>

          <AccuracyTrendSparkline points={accuracyTrend} />

          <div className="dash-recent-block" data-testid="dash-recent-games">
            <div className="dash-recent-head">
              <span className="dash-sub-label">Recent reviewed games</span>
              <button type="button" className="dash-link-btn" onClick={() => onNavigate('review')}>
                Review game <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>

            {recentGames.length > 0 ? (
              <div className="dash-recent-table" role="list">
                {recentGames.slice(0, 4).map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    role="listitem"
                    className="dash-recent-row"
                    onClick={() => onOpenGame(row.item)}
                  >
                    <span className={`dash-result-dot is-${row.result || 'neutral'}`} aria-hidden="true" />
                    <div className="dash-recent-main">
                      <strong>{row.title}</strong>
                      <span>{row.opening}{row.movesCount ? ` · ${row.movesCount} moves` : ''}</span>
                    </div>
                    <span className="dash-recent-blunders">
                      {row.blunders > 0 ? `${row.blunders} bl.` : '0 bl.'}
                    </span>
                    <span className="dash-recent-score">
                      {row.overallGrade && (
                        <span
                          className={`quality-notation ${row.overallGrade.type}`}
                          data-testid="dash-recent-grade-icon"
                          role="img"
                          aria-label={`Overall game score: ${row.overallGrade.label}`}
                          title={`Overall game score: ${row.overallGrade.label}`}
                        >
                          <MoveQualityIcon type={row.overallGrade.type} size={10} strokeWidth={2.9} />
                        </span>
                      )}
                      <strong className={`dash-recent-acc${row.accuracy !== null && row.accuracy >= 80 ? ' is-good' : ''}`}>
                        {row.accuracy !== null ? `${row.accuracy.toFixed(1)}%` : '—'}
                      </strong>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                compact
                icon={Activity}
                title="No reviewed games yet"
                description="Import a PGN or review a game to add stats."
                actions={
                  <button type="button" className="dash-ghost-sm" onClick={() => onNavigate('review')}>Review a game</button>
                }
              />
            )}
          </div>
        </BentoCard>
      </div>
    </HubPageLayout>
  );
}
