import { useCallback, useMemo, useState } from 'react';
import { Activity, Settings2, Swords, TrendingUp, UserRound } from 'lucide-react';
import {
  PLAYER_PROVIDERS, PLAYER_RANGES, PLAYER_TIME_CONTROLS,
  accountSummary, buildPlayerGames, colorBreakdown, formatAccountDate, formatRatingDate,
  openingBreakdown, phaseBreakdown, ratingEstimate, ratingSeries
} from '../state/player-account.js';
import {
  RATING_ESTIMATE_MIN_POINTS, RATING_HISTORY_RANGES, RATING_TIME_CONTROLS, accountTagLabel, historyStats,
  lichessHistoryNotice, timeControlLabel
} from '../state/rating.js';
import { TrainingAccountScope } from '../components/training-account-scope.jsx';
import { singleTrainingAccountForEstimate } from '../state/training-accounts.js';
import {
  Button, EmptyState, FocusedColumnLayout, MetricTile, RailSection, Separator
} from '../components/ui/Primitives.jsx';
import { PlatformIcon } from '../components/ui/PlatformIcon.jsx';
import { useGameImport } from '../state/game-import.js';
import { mergeGames, persistGames, readStoredGames } from '../state/game-library.js';

const providerLabel = (id) => PLAYER_PROVIDERS.find((provider) => provider.id === id)?.label || id;

function samplePoints(points = [], limit = 420) {
  if (points.length <= limit) return points;
  const step = (points.length - 1) / (limit - 1);
  return Array.from({ length: limit }, (_, index) => points[Math.round(index * step)]);
}

function buildCleanRatingTicks(rawMin, rawMax) {
  const span = Math.max(80, rawMax - rawMin);
  const pad = Math.max(40, span * 0.14);
  const candidates = [50, 100, 150, 200, 250, 300, 400, 500];
  const step = candidates.find((s) => (span + pad * 2) / s <= 5) || 500;
  const minRating = Math.max(0, Math.floor((rawMin - pad) / step) * step);
  const maxRating = Math.ceil((rawMax + pad) / step) * step;
  const ticks = [];
  for (let v = minRating; v <= maxRating; v += step) {
    ticks.push(v);
  }
  return { minRating, maxRating, ticks };
}

function selectCleanChartMarkers(points) {
  if (points.length <= 28) return points;
  const keepIndices = new Set([0, points.length - 1]);
  let peakIdx = 0;
  let lowIdx = 0;
  for (let i = 1; i < points.length; i += 1) {
    if (points[i].rating > points[peakIdx].rating) peakIdx = i;
    if (points[i].rating < points[lowIdx].rating) lowIdx = i;
  }
  keepIndices.add(peakIdx);
  keepIndices.add(lowIdx);
  const stride = Math.max(1, Math.floor(points.length / 12));
  for (let i = stride; i < points.length - 1; i += stride) {
    keepIndices.add(i);
  }
  return Array.from(keepIndices).sort((a, b) => a - b).map((idx) => points[idx]);
}

function RatingChart({ points, estimate, label = 'Rating history', totalPoints = points.length }) {
  const width = 900;
  const height = 300;
  const pad = { left: 56, right: 24, top: 20, bottom: 42 };
  const allRatings = points.flatMap((point) => [point.rating]);
  if (estimate) allRatings.push(...estimate.points.flatMap((point) => [point.lower, point.upper]));
  const rawMin = Math.min(...allRatings);
  const rawMax = Math.max(...allRatings);
  const { minRating, maxRating, ticks } = buildCleanRatingTicks(rawMin, rawMax);
  const firstDate = points[0].date;
  const lastDate = points[points.length - 1].date;
  const dateSpan = Math.max(1, lastDate - firstDate);
  const x = (date) => firstDate === lastDate
    ? pad.left + (width - pad.left - pad.right) / 2
    : pad.left + (date - firstDate) / dateSpan * (width - pad.left - pad.right);
  const y = (rating) => height - pad.bottom - (rating - minRating) / Math.max(1, maxRating - minRating) * (height - pad.top - pad.bottom);

  // Deduplicate identical-timestamp spikes by keeping the last chronological rating per exact timestamp
  const plotPoints = [];
  for (const pt of points) {
    const prev = plotPoints[plotPoints.length - 1];
    if (prev && prev.date === pt.date) {
      plotPoints[plotPoints.length - 1] = pt;
    } else {
      plotPoints.push(pt);
    }
  }

  const lineCoords = plotPoints.map((point) => `${x(point.date).toFixed(1)},${y(point.rating).toFixed(1)}`);
  const line = lineCoords.join(' ');
  const baselineY = (height - pad.bottom).toFixed(1);
  const area = plotPoints.length > 1
    ? `${x(plotPoints[0].date).toFixed(1)},${baselineY} ${line} ${x(plotPoints[plotPoints.length - 1].date).toFixed(1)},${baselineY}`
    : '';
  const fitted = estimate ? estimate.points.map((point) => `${x(point.date).toFixed(1)},${y(point.fitted).toFixed(1)}`).join(' ') : '';
  const upper = estimate ? estimate.points.map((point) => `${x(point.date).toFixed(1)},${y(point.upper).toFixed(1)}`).join(' ') : '';
  const lower = estimate ? estimate.points.map((point) => `${x(point.date).toFixed(1)},${y(point.lower).toFixed(1)}`).join(' ') : '';
  const band = estimate
    ? [...estimate.points.map((point) => `${x(point.date).toFixed(1)},${y(point.upper).toFixed(1)}`), ...estimate.points.slice().reverse().map((point) => `${x(point.date).toFixed(1)},${y(point.lower).toFixed(1)}`)].join(' ')
    : '';
  const visibleMarkers = selectCleanChartMarkers(plotPoints);
  const markerRadius = plotPoints.length > 28 ? 3.2 : 4;
  const latest = points[points.length - 1];
  const gradId = `occ-rating-area-${totalPoints}-${firstDate}`;
  return <div className="account-chart">
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${label}: ${totalPoints} rating points${points.length < totalPoints ? ` (${points.length} shown)` : ''}. Latest rating ${latest.rating}.`}>
      <title>{`${label} from ${formatRatingDate(firstDate)} to ${formatRatingDate(lastDate)}`}</title>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--occ-mint)" stopOpacity="0.18" />
          <stop offset="100%" stopColor="var(--occ-mint)" stopOpacity="0.0" />
        </linearGradient>
      </defs>
      {ticks.map((tick) => <g key={tick}>
        <line className="account-chart-grid" x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} />
        <text className="account-chart-axis" x={pad.left - 12} y={y(tick) + 4} textAnchor="end">{Math.round(tick)}</text>
      </g>)}
      {estimate && <>
        <polygon className="account-chart-band" points={band} />
        <polyline className="account-chart-band-edge" points={upper} />
        <polyline className="account-chart-band-edge" points={lower} />
        <polyline className="account-chart-fit" points={fitted} />
      </>}
      {area && <polygon className="account-chart-area" fill={`url(#${gradId})`} points={area} />}
      {plotPoints.length > 1 && <polyline className="account-chart-line" points={line} />}
      {visibleMarkers.map((point, index) => <circle
        key={`${point.date}-${point.gameId || index}`}
        className={`account-chart-point ${point.result || 'unknown'}`}
        cx={x(point.date)}
        cy={y(point.rating)}
        r={markerRadius}
      ><title>{`${formatRatingDate(point.date)} · ${point.rating}${point.username ? ` · ${point.username}` : ''}${point.title ? ` · ${point.title}` : ''}`}</title></circle>)}
      <text className="account-chart-axis" x={pad.left} y={height - 14}>{formatRatingDate(firstDate)}</text>
      <text className="account-chart-axis" x={width - pad.right} y={height - 14} textAnchor="end">{formatRatingDate(lastDate)}</text>
    </svg>
  </div>;
}

function StatTile({ label, value, note, empty = false }) {
  return <MetricTile
    label={label}
    value={value}
    detail={note}
    className={`account-stat${empty ? ' is-empty' : ''}`}
  />;
}

function AccountRatingSection({ accountSync, onOpenSettings }) {
  const settings = accountSync?.settings || { accounts: [], timeControl: 'rapid' };
  const rows = accountSync?.rows || [];
  const selected = rows.find((row) => row.primary) || rows[0] || null;
  const timeControl = settings.timeControl || 'rapid';
  const controlLabel = timeControlLabel(timeControl);
  const [historyRange, setHistoryRange] = useState('all');
  const points = selected && accountSync?.accountHistory ? accountSync.accountHistory(selected.id, timeControl, { range: historyRange }) : [];
  const stats = useMemo(() => historyStats(points), [points]);
  const chartPoints = useMemo(() => samplePoints(points), [points]);
  const estimate = useMemo(() => ratingEstimate(points), [points]);
  const source = selected?.provider === 'chesscom' ? 'Chess.com monthly game archives' : selected?.provider === 'lichess' ? 'Lichess rating history' : '';
  const historyNotice = selected ? lichessHistoryNotice(selected.entry, timeControl) : '';
  const coverage = selected && accountSync?.historyCoverage ? accountSync.historyCoverage(selected.id) : null;
  const historyState = selected?.status?.historyState || 'idle';
  const historyProgress = selected?.status?.historyProgress || null;
  const historyError = selected?.status?.historyError || '';
  const now = accountSync?.now || Date.now();
  const historyWait = Math.max(0, Math.ceil(((Number(selected?.status?.nextRetryAt) || 0) - now) / 1000));
  const canLoadOlder = selected?.provider === 'chesscom' && coverage && (!coverage.known || coverage.hasOlder);
  const rangeLabel = RATING_HISTORY_RANGES.find((range) => range.id === historyRange)?.label || 'Last 24 months';
  return <RailSection className="account-live" testId="account-live">
    <div className="account-section-head account-live-head">
      <div>
        <span className="eyebrow">Synced account · read-only public profile</span>
        <h2 id="account-live-title">{selected ? `${selected.label} rating` : 'Account rating'}{selected?.tag && <span className={`account-tag-badge ${selected.tag}`}>{accountTagLabel(selected.tag)}</span>}</h2>
        <p>{selected ? `${selected.providerLabel} @${selected.username} · ${source || 'public rating data'}` : 'Connect a public username to read a rating.'}</p>
      </div>
      <div className="account-live-selectors">
        <label htmlFor="account-primary-select">Primary account
          <span className="account-selector-line">
            <select
              id="account-primary-select"
              value={selected?.id || ''}
              onChange={(event) => accountSync?.setPrimary(event.target.value)}
              disabled={!rows.length}
              data-testid="account-selector"
            >
              {!rows.length && <option value="">No accounts</option>}
              {rows.map((row) => <option value={row.id} key={row.id}>{row.tag ? `${accountTagLabel(row.tag)} · ` : ''}{row.label} · {row.providerLabel} (@{row.username})</option>)}
            </select>
            {selected?.tag && <span className={`account-tag-badge ${selected.tag}`}>{accountTagLabel(selected.tag)}</span>}
          </span>
        </label>
        <label htmlFor="account-time-control-select">Time control
          <select id="account-time-control-select" value={timeControl} onChange={(event) => accountSync?.setTimeControl(event.target.value)} data-testid="account-time-control">
            {RATING_TIME_CONTROLS.map((control) => <option value={control} key={control}>{timeControlLabel(control)}</option>)}
          </select>
        </label>
        <label htmlFor="account-history-range-select">History
          <select id="account-history-range-select" value={historyRange} onChange={(event) => setHistoryRange(event.target.value)} data-testid="account-history-range">
            {RATING_HISTORY_RANGES.map((range) => <option value={range.id} key={range.id}>{range.label}</option>)}
          </select>
        </label>
        {canLoadOlder && <div className="account-history-load">
          {historyState === 'loading' || historyState === 'cancelling'
            ? <><span role="status">{historyState === 'cancelling' ? 'Cancelling older history…' : `Loading older history ${historyProgress?.done || 0}/${historyProgress?.total || '…'} months…`}</span><button className="ghost compact" type="button" disabled={historyState === 'cancelling'} onClick={() => accountSync?.cancelHistory?.(selected.id)}>Cancel</button></>
            : <button className="secondary compact" type="button" disabled={historyWait > 0} title={historyWait > 0 ? `Provider rate limit: retry in ${historyWait}s` : undefined} onClick={() => accountSync?.loadOlderHistory?.(selected.id)}>{historyWait > 0 ? `Retry older history in ${historyWait}s` : 'Load older history'}</button>}
        </div>}
      </div>
    </div>

    {!selected
      ? <EmptyState
          icon={UserRound}
          title="No account connected"
          description="Connect a username in Settings → Accounts."
          action={<button className="primary compact" type="button" onClick={onOpenSettings}>Connect account</button>}
        />
      : <>
        <div className="account-live-status">
          <span className={`account-sync ${selected.state}`}><i aria-hidden="true" />{selected.statusLabel}</span>
          <span>{selected.detail}</span>
          {selected.rating !== null && <strong>{selected.rating} {controlLabel}</strong>}
        </div>
        {historyError && <div className="error account-history-error" role="alert">{historyError}</div>}
        {points.length
          ? <>
            <RatingChart points={chartPoints} estimate={estimate} totalPoints={points.length} label={`${selected.label} (${selected.providerLabel}) ${controlLabel}`} />
            <div className="account-chart-foot">
              <span><i className="account-legend-line" aria-hidden="true" />{source} · {selected.label} · {controlLabel} · {rangeLabel}</span>
              {estimate
                ? <span><i className="account-legend-band" aria-hidden="true" />{estimate.label} · ±{Math.round(estimate.margin)} rating</span>
                : <span className="account-chart-hint">Need {Math.max(0, RATING_ESTIMATE_MIN_POINTS - points.length)} more {controlLabel.toLowerCase()} rating point{RATING_ESTIMATE_MIN_POINTS - points.length === 1 ? '' : 's'} for an estimate range.</span>}
            </div>
          </>
          : <EmptyState
              icon={TrendingUp}
              title={selected.state === 'syncing' ? 'Loading rating history…' : historyNotice || `No ${controlLabel.toLowerCase()} rating history`}
              description={selected.state === 'syncing' ? `Reading ${selected.providerLabel} for ${selected.label}.` : historyNotice ? `${historyNotice}.` : `No ${controlLabel.toLowerCase()} rating points for ${selected.label} in this range.`}
            />}
        {coverage?.known && !coverage.hasOlder && <p className="account-chart-hint">All available {selected.providerLabel} months are cached.</p>}
        <div className="account-stats account-live-stats" aria-label={`${selected.label} synced account totals`}>
          <StatTile label="Current rating" value={selected.rating ?? stats?.current ?? 'No data'} note={`${controlLabel} · ${selected.providerLabel}`} empty={(selected.rating ?? stats?.current) == null} />
          <StatTile label={selected.provider === 'chesscom' ? 'Games in history' : 'Rating points'} value={stats?.points || 0} note={`${source || 'Public provider history'} · ${rangeLabel}`} empty={!stats?.points} />
          <StatTile label="Score" value={stats?.score == null ? 'No result data' : `${stats.score}%`} note={stats?.hasResults ? `${stats.wins} W · ${stats.draws} D · ${stats.losses} L` : 'No game results in this history'} empty={stats?.score == null} />
          <StatTile label="Peak rating" value={stats?.peak ?? 'No data'} note={stats?.change == null ? 'No rating points yet' : `${stats.change >= 0 ? '+' : ''}${stats.change} over ${rangeLabel.toLowerCase()}`} empty={stats?.peak == null} />
        </div>
        <p className="account-live-note">Last synced {selected.lastSynced}.</p>
      </>}
  </RailSection>;
}

function GameSyncPanel({ accountSync }) {
  const accounts = accountSync?.accounts || accountSync?.settings?.accounts || [];
  const [storedGames, setStoredGames] = useState(() => readStoredGames());
  const [feedback, setFeedback] = useState('');
  const [feedbackError, setFeedbackError] = useState('');
  const handleAddGames = useCallback((incoming) => {
    if (!Array.isArray(incoming) || !incoming.length) return;
    setStoredGames((current) => {
      const next = mergeGames(current, incoming);
      persistGames(next);
      return next;
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('occ:games-imported', { detail: incoming }));
    }
  }, []);
  const gameImport = useGameImport({ accounts, onAddGames: handleAddGames, games: storedGames });
  const runSync = async (full = false) => {
    setFeedbackError('');
    setFeedback(full ? 'Checking every month…' : 'Checking for new games…');
    try {
      const result = full ? await gameImport.fullResync() : await gameImport.syncAll({ force: false });
      if (!accounts.length) {
        setFeedback('');
        setFeedbackError('Connect an account in Settings → Accounts first.');
        return;
      }
      const message = result?.message || (Number(result?.added) > 0 ? `Added ${result.added} new game${result.added === 1 ? '' : 's'}` : 'Already up to date');
      setFeedback(message);
    } catch (_error) {
      setFeedback('');
      setFeedbackError('Sync failed. Check the account and try again.');
    }
  };
  if (!accounts.length) return null;
  return <RailSection className="account-game-sync" testId="account-game-sync">
    <div className="account-section-head">
      <div>
        <span className="eyebrow">New games · local library</span>
        <h2 id="account-game-sync-title">Game sync</h2>
        <p>Checks only games added since the last sync. Your saved reviews and drills stay in place.</p>
      </div>
    </div>
    <div className="button-row">
      <Button variant="primary" size="compact" data-testid="account-sync-games" disabled={gameImport.syncing || !gameImport.online} onClick={() => void runSync(false)}>
        {gameImport.syncing ? 'Checking…' : 'Sync games'}
      </Button>
      <Button variant="secondary" size="compact" data-testid="account-full-resync" disabled={gameImport.syncing || !gameImport.online} onClick={() => void runSync(true)}>
        Full resync
      </Button>
      {gameImport.syncing && <Button variant="ghost" size="compact" data-testid="account-sync-cancel" onClick={() => gameImport.cancel()}>Cancel</Button>}
    </div>
    <p role="status" aria-live="polite" data-testid="account-sync-feedback" style={{ margin: '8px 0 0', color: 'var(--muted-foreground)', fontSize: 'var(--text-sm)' }}>
      {feedbackError || feedback || 'Ready to check for new games.'}
    </p>
  </RailSection>;
}

export function PlayerAccountPage({ library = [], accountSync, onOpenSettings, onReview, onRelaunchOnboarding = null }) {
  const games = useMemo(() => buildPlayerGames(library), [library]);
  const [provider, setProvider] = useState('all');
  const [timeControl, setTimeControl] = useState('all');
  const [range, setRange] = useState('all');
  const stats = useMemo(() => accountSummary(games), [games]);
  const openings = useMemo(() => openingBreakdown(games), [games]);
  const colors = useMemo(() => colorBreakdown(games), [games]);
  const phases = useMemo(() => phaseBreakdown(games), [games]);
  const ratings = useMemo(() => ratingSeries(games, { provider, timeControl, range }), [games, provider, timeControl, range]);
  const estimateAccount = useMemo(
    () => singleTrainingAccountForEstimate(library, accountSync?.settings),
    [library, accountSync?.settings]
  );
  const estimatePoints = useMemo(() => {
    if (!estimateAccount || provider === 'all' || timeControl === 'all' || provider !== estimateAccount.provider) return [];
    return ratings.filter((point) => String(point.username || '').trim().toLowerCase() === estimateAccount.username.toLowerCase());
  }, [ratings, estimateAccount, provider, timeControl]);
  const estimate = useMemo(
    () => estimateAccount && estimatePoints.length === ratings.length ? ratingEstimate(estimatePoints) : null,
    [estimateAccount, estimatePoints.length, ratings.length]
  );
  const providerOptions = [...new Set(games.map((game) => game.provider))];
  const timeOptions = [...new Set(games.map((game) => game.timeControl))];
  const latestRating = stats.latestRating === null ? (games.length ? 'Not available' : 'No games') : Math.round(stats.latestRating);
  const hasRatings = games.some((game) => Number.isFinite(game.rating) && Number.isFinite(game.date));
  const localUsernames = useMemo(() => [...new Set(ratings.map((point) => String(point.username || '').trim()).filter(Boolean))], [ratings]);
  const localAccountLabel = localUsernames.length === 0
    ? 'PGN account'
    : localUsernames.length <= 2
      ? localUsernames.join(' + ')
      : `${localUsernames.slice(0, 2).join(' + ')} + ${localUsernames.length - 2} more`;
  const rows = accountSync?.rows || [];
  const timeControlLabelValue = timeControlLabel(accountSync?.settings?.timeControl || 'rapid');

  return <FocusedColumnLayout
    className="account-page"
    eyebrow="Player account"
    title="Account"
    actions={
      <div className="button-row">
        {typeof onRelaunchOnboarding === 'function' && (
          <button className="ghost compact" type="button" data-testid="account-rerun-onboarding" onClick={onRelaunchOnboarding}>
            Quick Setup
          </button>
        )}
        {rows.length > 0
          ? <button className="ghost compact" type="button" onClick={onOpenSettings}><Settings2 size={15} aria-hidden="true" />Manage accounts</button>
          : <button className="primary compact" type="button" onClick={onOpenSettings}>Connect account</button>}
      </div>
    }
  >
    <RailSection className="account-accounts">
      <div className="account-section-head">
        <div><span className="eyebrow">Accounts</span><h2 id="account-connections-title">Connected profiles</h2></div>
        {rows.length > 0 && <button className="ghost compact" type="button" onClick={onOpenSettings}><Settings2 size={15} aria-hidden="true" />Manage accounts</button>}
      </div>
      <p className="account-section-note">Read-only public profiles for the selected time control ({timeControlLabelValue}).</p>
      {rows.length
        ? <div className="account-list">
          {rows.map((row) => <div className="account-row" key={row.id}>
            <span className={`account-mark ${row.provider}`} aria-hidden="true">
              <PlatformIcon platform={row.provider} size={18} decorative />
            </span>
            <div className="account-row-name"><strong>{row.label}{row.tag && <span className={`account-tag-badge ${row.tag}`}>{accountTagLabel(row.tag)}</span>}</strong><span>{row.providerLabel} · @{row.username}</span></div>
            <span className={`account-sync ${row.state}`}><i aria-hidden="true" />{row.statusLabel}{row.primary ? ' · primary' : ''}</span>
            <span className="account-row-meta">{row.rating !== null ? `${row.rating} ${timeControlLabelValue}` : `No ${timeControlLabelValue} rating`} · synced {row.lastSynced}</span>
          </div>)}
        </div>
        : <EmptyState
            icon={UserRound}
            title="No profiles connected"
            description="Connect a username to sync a rating."
            action={<button className="primary compact" type="button" onClick={onOpenSettings}>Connect account</button>}
          />}
    </RailSection>

    {rows.length > 0 && <AccountRatingSection accountSync={accountSync} onOpenSettings={onOpenSettings} />}
    <GameSyncPanel accountSync={accountSync} />

    <Separator />

    <section className="account-local" aria-labelledby="account-local-title">
      <header className="account-local-head">
        <span className="eyebrow">Local games</span>
        <h2 id="account-local-title">Local games</h2>
        <p>From reviewed games in this browser.</p>
        <TrainingAccountScope accountSync={accountSync} library={library} />
      </header>

      <section className="account-stats" aria-label="Local reviewed-game totals">
        <StatTile label="Local analyzed games" value={stats.games} note={stats.games ? `${stats.resultGames} with a recorded result` : 'No identified-player games yet'} empty={!stats.games} />
        <StatTile label="Latest game rating" value={latestRating} note={stats.latestRatingDate ? `${stats.latestRatingUsername || 'PGN'} · ${stats.latestRatingProvider ? providerLabel(stats.latestRatingProvider) : 'PGN'} ${stats.latestRatingTimeControl ? PLAYER_TIME_CONTROLS.find((item) => item.id === stats.latestRatingTimeControl)?.label || stats.latestRatingTimeControl : ''} · ${formatAccountDate(stats.latestRatingDate)}` : hasRatings ? 'No dated rating found' : 'Import a rated game to show this'} empty={stats.latestRating === null} />
        <StatTile label="Score" value={stats.score === null ? 'No results' : `${stats.score}%`} note={stats.games ? stats.resultGames ? `${stats.counts.win} W · ${stats.counts.draw} D · ${stats.counts.loss} L` : 'Results are missing from the game headers' : 'Review a game with a result'} empty={stats.score === null} />
        <StatTile label="Average accuracy" value={stats.averageAccuracy === null ? 'Not available' : `${stats.averageAccuracy}%`} note={stats.averageAccuracy === null ? 'A game review adds accuracy' : 'Across analyzed games only'} empty={stats.averageAccuracy === null} />
      </section>

      <RailSection className="account-rating">
        <div className="account-section-head account-rating-head">
          <div><span className="eyebrow">Game ratings</span><h2 id="rating-trend-title">Rating trend</h2></div>
          <div className="account-selectors">
            <label htmlFor="local-provider-select">Provider<select id="local-provider-select" value={provider} onChange={(event) => setProvider(event.target.value)}><option value="all">All providers</option>{providerOptions.map((id) => <option key={id} value={id}>{providerLabel(id)}</option>)}</select></label>
            <label htmlFor="local-time-control-select">Time control<select id="local-time-control-select" value={timeControl} onChange={(event) => setTimeControl(event.target.value)}><option value="all">All time controls</option>{timeOptions.map((id) => <option key={id} value={id}>{PLAYER_TIME_CONTROLS.find((item) => item.id === id)?.label || id}</option>)}</select></label>
            <label htmlFor="local-range-select">Range<select id="local-range-select" value={range} onChange={(event) => setRange(event.target.value)}>{PLAYER_RANGES.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
          </div>
        </div>
        {ratings.length
          ? <>
            <RatingChart points={ratings} estimate={estimate} label={`Local game ratings · ${localAccountLabel} · ${providerLabel(provider)} · ${timeControl === 'all' ? 'all time controls' : PLAYER_TIME_CONTROLS.find((item) => item.id === timeControl)?.label || timeControl}`} />
            <div className="account-chart-foot">
              <span><i className="account-legend-line" aria-hidden="true" />Game ratings · PGN headers · {localAccountLabel} · {providerLabel(provider)} · {timeControl === 'all' ? 'all time controls' : PLAYER_TIME_CONTROLS.find((item) => item.id === timeControl)?.label || timeControl}</span>
              {estimate
                ? <span><i className="account-legend-band" aria-hidden="true" />{estimate.label} · ±{Math.round(estimate.margin)} rating</span>
                : <span className="account-chart-hint">{!estimateAccount || provider === 'all' || timeControl === 'all'
                  ? 'Estimate needs one account and one time control.'
                  : estimatePoints.length !== ratings.length
                    ? 'Estimate needs ratings from one account only; filter to that account.'
                    : `Need ${Math.max(0, RATING_ESTIMATE_MIN_POINTS - estimatePoints.length)} more dated rating${RATING_ESTIMATE_MIN_POINTS - estimatePoints.length === 1 ? '' : 's'} for an estimate range.`}</span>}
            </div>
          </>
          : <EmptyState
              icon={TrendingUp}
              title={games.length ? 'No rated games in this view' : 'No local game ratings imported'}
              description={games.length ? 'No rated games match this filter.' : 'Review a rated game to see a rating trend.'}
              action={!games.length ? <button className="primary compact" type="button" onClick={onReview}>Open Game Review</button> : null}
            />}
      </RailSection>

      <div className="account-lower">
        <RailSection className="account-openings">
          <div className="account-section-head"><div><span className="eyebrow">Local repertoire</span><h2 id="openings-title">Openings by win rate</h2></div><span className="account-count">{openings.length} line{openings.length === 1 ? '' : 's'}</span></div>
          {openings.length ? <div className="account-opening-list">{openings.map((opening) => <div className="account-opening-row" key={opening.name}>
            <div className="account-opening-name"><strong>{opening.name}</strong><span>{opening.games} game{opening.games === 1 ? '' : 's'} · {opening.win}W {opening.draw}D {opening.loss}L</span></div>
            <div className="account-bar" role="img" aria-label={`${opening.name}: ${opening.winRate}% win rate`}><i style={{ width: `${opening.winRate}%` }} /></div>
            <strong className="account-opening-rate">{opening.winRate}%</strong>
          </div>)}</div> : <EmptyState icon={Swords} title="No completed local games yet" description="Review a game with a result first." action={<button className="primary compact" type="button" onClick={onReview}>Open Game Review</button>} />}
        </RailSection>

        <RailSection className="account-breakdown">
          <div className="account-section-head"><div><span className="eyebrow">Local stats</span><h2 id="breakdown-title">By colour and phase</h2></div><Activity size={20} aria-hidden="true" /></div>
          <div className="account-colours">
            {colors.map((colour) => <div className="account-colour-row" key={colour.color}>
              <div><strong>{colour.label}</strong><span>{colour.games ? `${colour.win}W ${colour.draw}D ${colour.loss}L` : 'No games'}</span></div>
              <div className="account-bar" role="img" aria-label={`${colour.label}: ${colour.score === null ? 'no score' : `${colour.score}% score`}`}><i style={{ width: `${colour.score ?? 0}%` }} /></div>
              <strong>{colour.score === null ? 'Not available' : `${colour.score}%`}</strong>
            </div>)}
          </div>
          <div className="account-phase-head"><h3>Critical moves by phase</h3></div>
          <div className="account-phases">
            {phases.map((phase) => <div className="account-phase-row" key={phase.id}>
              <div><strong>{phase.label}</strong><span>{phase.moves ? `${phase.critical} of ${phase.moves} moves` : 'No moves'}</span></div>
              <div className="account-bar phase" role="img" aria-label={`${phase.label}: ${phase.rate === null ? 'no moves' : `${phase.rate}% critical moves`}`}><i style={{ width: `${phase.rate ?? 0}%` }} /></div>
              <strong>{phase.rate === null ? 'No data' : `${phase.rate}%`}</strong>
            </div>)}
          </div>
        </RailSection>
      </div>

      <p className="account-source-note">Local games: {games.length}. Account figures come from the selected public profile.</p>
    </section>
  </FocusedColumnLayout>;
}
