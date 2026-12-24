import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Clock, Loader2, Search, Sparkles, Zap } from 'lucide-react';
import { SAMPLE_TIMED_GAMES } from '../data/advanced-drills-bank.js';
import { analyzeTimeManagement } from '../utils/drill-engines.js';
import { fetchRecentProviderGames } from '../state/background-review-queue.js';
import { DEMO_PROFILE_USERNAME, createOnboardingDemoGames } from '../data/demo-game.js';
import { gameFromPgn } from '../state/game-library.js';
import { dedupeLocalGames } from '../utils/local-games-dedupe.js';
import {
  BentoCard,
  EmptyState,
  FilterBar,
  HubPageLayout,
  MetricTile,
  SectionDivider
} from './ui/Primitives.jsx';
import { PlatformIcon } from './ui/PlatformIcon.jsx';
import { ExplainMoreButton } from './ui/ExplainMoreButton.jsx';
import { navigateToPath, reviewGamePath, trainingDrillPath } from './drill-handoffs.js';

const TIME_CONTROLS = [
  { id: 'all', label: 'All Speeds' },
  { id: 'bullet', label: 'Bullet' },
  { id: 'blitz', label: 'Blitz' },
  { id: 'rapid', label: 'Rapid' },
  { id: 'classical', label: 'Classical' }
];

const GAME_AMOUNTS = [10, 25, 50, 100];

export function TimeManagementReport({ library = [], games = [], connectedProfile = null, onNavigate = null, onAddGames = null, onLoadDemoGames = null }) {
  const [demoBusy, setDemoBusy] = useState(false);
  const [platform, setPlatform] = useState(() => (connectedProfile?.provider === 'chesscom' ? 'chesscom' : 'lichess'));
  const [username, setUsername] = useState(() => connectedProfile?.username || '');
  const [userEdited, setUserEdited] = useState(false);
  const [timeControl, setTimeControl] = useState('all');
  const [gameAmount, setGameAmount] = useState(25);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fetchedGames, setFetchedGames] = useState([]);
  const [customReportLabel, setCustomReportLabel] = useState('');

  useEffect(() => {
    if (!userEdited && connectedProfile?.username) {
      setUsername(connectedProfile.username);
      if (connectedProfile.provider === 'chesscom' || connectedProfile.provider === 'lichess') {
        setPlatform(connectedProfile.provider);
      }
    }
  }, [connectedProfile?.username, connectedProfile?.provider, userEdited]);

  const localTimed = useMemo(() => {
    // Dedupe with the same canonical identity as the rest of the app so each
    // reviewed game with clock data is counted once.
    return dedupeLocalGames({
      games,
      library,
      include: (game) => Boolean(game?.pgn && game.pgn.includes('[%clk')),
      mapLibraryItem: (item) => ({
        pgn: item?.review?.pgn,
        white: item?.review?.headers?.White,
        black: item?.review?.headers?.Black,
        result: item?.review?.headers?.Result,
        timeControl: item?.review?.headers?.TimeControl,
        sourceKey: item?.sourceKey || item?.key || (item?.id !== undefined && item?.id !== null ? String(item.id) : ''),
        key: item?.key,
        id: item?.id,
        userColor: item?.userColor,
        featuredSide: item?.featuredSide
      })
    });
  }, [games, library]);

  const sourceGames = useMemo(() => {
    if (fetchedGames.length) return fetchedGames;
    return localTimed.length ? localTimed : SAMPLE_TIMED_GAMES;
  }, [fetchedGames, localTimed]);

  const effectiveUser = username.trim() || connectedProfile?.username || DEMO_PROFILE_USERNAME;
  const isDemoProfile = Boolean(connectedProfile?.isDemo) || String(connectedProfile?.username || '').toLowerCase() === DEMO_PROFILE_USERNAME.toLowerCase();
  const reportLabel = customReportLabel || (
    localTimed.length
      ? `${effectiveUser} · ${localTimed.length} locally reviewed games with clock data`
      : (isDemoProfile
          ? `Demo profile · ${effectiveUser} · Sample Clock Profile (${sourceGames.length} sample games with clock data)`
          : (connectedProfile?.username
              ? `Connected as ${connectedProfile.username} · Sample Clock Profile (click Analyze Clocks to fetch timed games)`
              : 'Sample Clock Profile (enter a Lichess or Chess.com username above)'))
  );

  const report = useMemo(
    () => analyzeTimeManagement(sourceGames, { username: effectiveUser, timeControl, limit: gameAmount }),
    [sourceGames, effectiveUser, timeControl, gameAmount]
  );

  const runAnalysis = async (event) => {
    event.preventDefault();
    const trimmed = username.trim();
    if (!trimmed) {
      setError('Enter a Lichess or Chess.com username.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const isDemo = Boolean(connectedProfile?.isDemo && trimmed.toLowerCase() === String(connectedProfile.username || DEMO_PROFILE_USERNAME).toLowerCase());
      const list = isDemo
        ? (localTimed.length ? localTimed : SAMPLE_TIMED_GAMES)
        : await fetchRecentProviderGames({ provider: platform, username: trimmed, limit: gameAmount });
      if (!list.length) {
        setError(`No standard games found for ${trimmed} on ${platform === 'lichess' ? 'Lichess' : 'Chess.com'}.`);
      } else {
        setFetchedGames(list);
        setCustomReportLabel(isDemo
          ? `Demo · ${trimmed} · ${list.length} sample games`
          : `${platform === 'lichess' ? 'Lichess' : 'Chess.com'} · ${trimmed} · Last ${list.length} games`);
      }
    } catch (err) {
      setError(err.message || 'Could not fetch games right now.');
    } finally {
      setLoading(false);
    }
  };

  const gameSourceKeys = useMemo(() => {
    const map = new Map();
    const add = (key, value) => {
      if (key && value && !map.has(String(key))) map.set(String(key), String(value));
    };
    for (const item of Array.isArray(library) ? library : []) {
      const headers = item?.review?.headers || {};
      const title = item?.title || `${headers.White || 'White'} vs ${headers.Black || 'Black'}`;
      const key = item?.sourceKey || item?.key || (item?.id !== undefined && item?.id !== null ? String(item.id) : '');
      add(title, key);
      add(item?.title, key);
      add(item?.sourceKey, key);
    }
    for (const game of Array.isArray(games) ? games : []) {
      const title = `${game?.white || 'White'} vs ${game?.black || 'Black'}`;
      const key = game?.sourceKey || game?.key || game?.id || '';
      add(title, key);
      add(game?.title, key);
      add(game?.sourceKey, key);
    }
    return map;
  }, [library, games]);

  const libraryKeys = useMemo(() => {
    const keys = new Set();
    for (const item of Array.isArray(library) ? library : []) {
      if (item?.sourceKey) keys.add(String(item.sourceKey));
      if (item?.key) keys.add(String(item.key));
      if (item?.id !== undefined && item?.id !== null) keys.add(String(item.id));
    }
    return keys;
  }, [library]);

  const sourceGameByKey = useMemo(() => {
    const map = new Map();
    for (const game of Array.isArray(sourceGames) ? sourceGames : []) {
      const key = String(game?.sourceKey || game?.key || game?.id || '');
      if (key && !map.has(key)) map.set(key, game);
    }
    return map;
  }, [sourceGames]);

  const savedGameKeys = useMemo(() => {
    const keys = new Set(libraryKeys);
    for (const game of Array.isArray(games) ? games : []) {
      if (game?.sourceKey) keys.add(String(game.sourceKey));
      if (game?.key) keys.add(String(game.key));
      if (game?.id !== undefined && game?.id !== null) keys.add(String(game.id));
    }
    return keys;
  }, [libraryKeys, games]);

  const reviewTankGame = (tank) => {
    const moveIndex = Number(tank.ply);
    const targetPly = Number.isFinite(moveIndex) && moveIndex > 0 ? moveIndex - 1 : '';
    const key = String(tank.gameKey || gameSourceKeys.get(tank.gameTitle) || '').trim();
    if (key && libraryKeys.has(key)) {
      navigateToPath(reviewGamePath(key, targetPly), onNavigate);
      return;
    }
    const sourceGame = sourceGameByKey.get(key)
      || (Array.isArray(sourceGames) ? sourceGames : []).find((game) => `${game?.white || 'White'} vs ${game?.black || 'Black'}` === tank.gameTitle);
    if (sourceGame?.key) {
      const savedKey = String(sourceGame.sourceKey || sourceGame.key);
      if (fetchedGames.length && !savedGameKeys.has(savedKey) && !savedGameKeys.has(String(sourceGame.key))) {
        onAddGames?.([sourceGame]);
      }
      navigateToPath(reviewGamePath(sourceGame.key, targetPly), onNavigate);
      return;
    }
    // Sample clock-profile games are not saved yet: add the selected sample
    // game to Your games and open it in Game Review instead of linking to an
    // unresolvable title.
    if (sourceGame?.pgn && onAddGames) {
      let sampleGame = null;
      try {
        sampleGame = gameFromPgn(sourceGame.pgn, {
          white: sourceGame.white,
          black: sourceGame.black,
          result: sourceGame.result,
          timeControl: sourceGame.timeControl,
          opening: sourceGame.opening
        });
      } catch (_error) {
        sampleGame = null;
      }
      if (sampleGame?.key) {
        onAddGames([sampleGame]);
        navigateToPath(reviewGamePath(sampleGame.key, targetPly), onNavigate);
        return;
      }
    }
    navigateToPath(reviewGamePath(key || tank.gameTitle, targetPly), onNavigate);
  };

  const loadDemoGames = async () => {
    if (demoBusy || !onLoadDemoGames) return;
    setDemoBusy(true);
    try { await onLoadDemoGames(); } finally { setDemoBusy(false); }
  };

  const maxPhase = Math.max(1, report.avgOpening, report.avgMiddlegame, report.avgEndgame);
  const totalBuckets = Math.max(
    1,
    report.buckets.instant + report.buckets.fast + report.buckets.steady + report.buckets.deep + report.buckets.tank
  );

  const platformSegments = [
    { id: 'lichess', label: 'Lichess', icon: <PlatformIcon platform="lichess" size={15} decorative /> },
    { id: 'chesscom', label: 'Chess.com', icon: <PlatformIcon platform="chesscom" size={15} decorative /> }
  ];

  return (
    <HubPageLayout
      className="occ-drill-page occ-pacing-page"
      testId="time-management-page"
      eyebrow={<><Clock size={13} aria-hidden="true" /> Time Management</>}
      title="Clock & Pacing"
    >
      {library.length === 0 && games.length === 0 && onLoadDemoGames && (
        <div className="occ-empty-demo-strip" data-testid="pacing-empty-demo">
          <span>No saved games yet. Load five demo games to explore pacing.</span>
          <button type="button" className="secondary compact" data-testid="pacing-load-demo" onClick={loadDemoGames} disabled={demoBusy}>
            {demoBusy ? <Loader2 size={14} className="gr-spin" aria-hidden="true" /> : <Sparkles size={14} aria-hidden="true" />}
            {demoBusy ? 'Loading demo…' : 'Load Demo Games'}
          </button>
        </div>
      )}
      <form className="occ-lookup-bar" onSubmit={runAnalysis}>
        <FilterBar
          segments={platformSegments}
          activeSegment={platform}
          onSegmentChange={setPlatform}
          segmentLabel="Platform"
        >
          <label htmlFor="tm-username" className="sr-only">Username</label>
          <input
            id="tm-username"
            data-testid="tm-username"
            type="text"
            value={username}
            onChange={(e) => { setUserEdited(true); setUsername(e.target.value); }}
            placeholder={platform === 'lichess' ? 'Lichess username' : 'Chess.com username'}
          />

          <label htmlFor="tm-tc" className="sr-only">Time control</label>
          <select id="tm-tc" data-testid="tm-time-control" value={timeControl} onChange={(e) => setTimeControl(e.target.value)}>
            {TIME_CONTROLS.map((tc) => (
              <option key={tc.id} value={tc.id}>{tc.label}</option>
            ))}
          </select>

          <label htmlFor="tm-amount" className="sr-only">Game amount</label>
          <select id="tm-amount" data-testid="tm-game-amount" value={gameAmount} onChange={(e) => setGameAmount(Number(e.target.value))}>
            {GAME_AMOUNTS.map((n) => (
              <option key={n} value={n}>Last {n} games</option>
            ))}
          </select>

          <button type="submit" className="primary compact" data-testid="tm-run-btn" disabled={loading}>
            <Search size={14} aria-hidden="true" /> {loading ? 'Analyzing…' : 'Analyze Clocks'}
          </button>
        </FilterBar>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="occ-drill-sub">{reportLabel}</p>

      <div className="occ-metric-grid occ-kpi-grid" data-testid="tm-kpi-grid">
        <MetricTile label="Games with Clocks" value={report.gamesWithClocks} sub={`${report.totalMoves} timed moves`} />
        <MetricTile label="Avg Sec / Move" value={`${report.avgOverall}s`} sub="across all phases" />
        <MetricTile
          label="Time Trouble Rate"
          value={`${report.timeTroublePct}%`}
          sub={`${report.timeTroubleGames} of ${report.gamesWithClocks} games`}
          tone={report.timeTroublePct >= 35 ? 'danger' : 'default'}
        />
        <MetricTile
          label="Scramble Win%"
          value={`${report.timeTroubleWinPct}% / ${report.normalClockWinPct}%`}
          sub={`${report.flagLosses} flag loss${report.flagLosses === 1 ? '' : 'es'}`}
        />
      </div>

      <div className="occ-two-col-grid">
        <BentoCard className="occ-report-card" eyebrow="Clock Spent by Phase" title="Seconds per Move">
          <div className="occ-bar-list">
            {[
              { label: 'Opening (Moves 1–10)', val: report.avgOpening },
              { label: 'Middlegame (Moves 11–30)', val: report.avgMiddlegame },
              { label: 'Endgame (Moves 31+)', val: report.avgEndgame }
            ].map((row) => (
              <div className="occ-bar-row" key={row.label}>
                <div className="occ-bar-head">
                  <span>{row.label}</span>
                  <strong>{row.val}s</strong>
                </div>
                <div className="occ-bar-track">
                  <i style={{ width: `${Math.min(100, (row.val / maxPhase) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>

          <SectionDivider />
          <span className="eyebrow">Move-Time Distribution</span>
          <div className="occ-dist-strip">
            {[
              { label: '<2s', count: report.buckets.instant },
              { label: '2–5s', count: report.buckets.fast },
              { label: '5–15s', count: report.buckets.steady },
              { label: '15–45s', count: report.buckets.deep },
              { label: '45s+', count: report.buckets.tank }
            ].map((b) => (
              <div className="occ-dist-cell" key={b.label}>
                <strong>{Math.round((b.count / totalBuckets) * 100)}%</strong>
                <span>{b.label}</span>
              </div>
            ))}
          </div>
        </BentoCard>

        <BentoCard
          className="occ-report-card"
          eyebrow={<><Zap size={12} aria-hidden="true" /> Coaching Takeaways</>}
          title="Time Management Insights"
        >
          <ul className="occ-insight-list">
            {report.insights.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
          <div className="button-row">
            <button type="button" className="secondary compact" data-testid="tm-review-games" onClick={() => navigateToPath('/review?filter=losses', onNavigate)}>
              Review games with time trouble
            </button>
            <button type="button" className="secondary compact" data-testid="tm-practice-drill" onClick={() => navigateToPath(trainingDrillPath({ theme: 'pacing' }), onNavigate)}>
              Practice critical positions
            </button>
            <ExplainMoreButton
              compact
              testId="explain-more-pacing"
              sheetTitle="Explain this time-management report"
              context={{
                opening: `Pacing · ${reportLabel}`,
                openingStats: `${report.timeTroublePct}% of games reached time trouble (${report.timeTroubleGames} of ${report.gamesWithClocks}). Average ${report.avgOverall}s per move.`,
                threat: report.insights[0] || 'Check where your clock drains fastest.'
              }}
            />
          </div>

          <SectionDivider />
          <span className="eyebrow"><AlertTriangle size={12} aria-hidden="true" /> Slowest Tank Moves</span>
          {report.slowestMoves.length ? (
            <div className="occ-tank-list">
              {report.slowestMoves.map((t, i) => (
                <div className="occ-tank-row" key={`${t.gameTitle}-${t.moveNumber}-${i}`}>
                  <div>
                    <strong>{t.moveNumber}{t.color === 'b' ? '...' : '.'} {t.san}</strong>
                    <small>{t.gameTitle}</small>
                  </div>
                  <div className="button-row">
                    <span className="occ-tank-badge">{t.spent}s spent</span>
                    <button
                      type="button"
                      className="secondary compact"
                      data-testid={`tm-open-game-${i}`}
                      onClick={() => reviewTankGame(t)}
                    >
                      Review game
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Clock size={18} aria-hidden="true" />}
              title="No costly tanks"
              description="No slow moves recorded in this sample."
            />
          )}
        </BentoCard>
      </div>
    </HubPageLayout>
  );
}
