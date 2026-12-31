import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { AlertCircle, CheckCircle2, Search, ShieldAlert } from 'lucide-react';
import core from '@openchesscoach/core';
import { SAMPLE_TIMED_GAMES } from '../data/advanced-drills-bank.js';
import { CURATED_GM_GAMES } from '../data/gm-games-bank.js';
import { analyzeOpeningWeaknesses } from '../utils/drill-engines.js';
import { fetchRecentProviderGames } from '../state/background-review-queue.js';
import { DEMO_PROFILE_USERNAME, createOnboardingDemoGames } from '../data/demo-game.js';
import { START_FEN } from '../state/library.js';
import { dedupeLocalGames } from '../utils/local-games-dedupe.js';
import { normalizeEcoFenKey } from '../utils/opening-model-matches.js';
import { BentoCard, EmptyState, FilterBar, MetricTile } from './ui/Primitives.jsx';
import { PlatformIcon } from './ui/PlatformIcon.jsx';
import { ExplainMoreButton } from './ui/ExplainMoreButton.jsx';
import {
  analysisPositionPath,
  filterRowsByEco,
  navigateToPath,
  readSearchParam
} from './drill-handoffs.js';
import './hubs/hubs.css';

const { ECO_CATALOG = [] } = core;

function openingFenForRow(row) {
  const code = String(row?.eco || '').trim().toUpperCase();
  if (code) {
    const exact = ECO_CATALOG.find((entry) => String(entry?.[0] || '').toUpperCase() === code);
    const entry = exact || ECO_CATALOG.find((item) => String(item?.[0] || '').toUpperCase().startsWith(code));
    if (entry?.[3]) {
      const normalized = normalizeEcoFenKey(entry[3]);
      if (normalized) return normalized;
    }
  }
  if (row?.samplePgn) {
    try {
      const parsed = new Chess();
      parsed.loadPgn(row.samplePgn);
      const history = parsed.history();
      const replay = new Chess();
      for (const san of history.slice(0, 12)) replay.move(san);
      return replay.fen();
    } catch (_error) { /* fall through */ }
  }
  return START_FEN;
}

function curatedGmGamesFor(query = '') {
  const needle = String(query || '').trim().toLowerCase();
  const rows = Array.isArray(CURATED_GM_GAMES) ? CURATED_GM_GAMES : [];
  const matched = needle
    ? rows.filter((game) => `${game.white || ''} ${game.black || ''} ${game.title || ''} ${game.event || ''}`.toLowerCase().includes(needle))
    : rows;
  return (matched.length ? matched : rows).map((game) => ({
    pgn: game.pgn,
    white: game.white,
    black: game.black,
    result: game.result,
    eco: game.eco,
    opening: game.opening,
    title: game.title
  }));
}

export function OpeningWeaknessFinder({
  library = [],
  games = [],
  connectedProfile = null,
  onNavigate,
  embedded = false,
  initialEco = '',
  initialFen = ''
}) {
  const [source, setSource] = useState(() => (connectedProfile?.provider === 'chesscom' ? 'chesscom' : 'lichess'));
  const [query, setQuery] = useState(() => connectedProfile?.username || '');
  const [userEdited, setUserEdited] = useState(false);
  const [colorFilter, setColorFilter] = useState('both'); // 'both' | 'w' | 'b'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [scanFailed, setScanFailed] = useState(false);
  const [fetchedGames, setFetchedGames] = useState([]);
  const [fetchedIsDemo, setFetchedIsDemo] = useState(false);
  const [customScopeLabel, setCustomScopeLabel] = useState('');
  const [ecoFilter, setEcoFilter] = useState(() => initialEco || readSearchParam('eco') || readSearchParam('opening'));
  const [weakLimit, setWeakLimit] = useState(6);
  const [strengthLimit, setStrengthLimit] = useState(6);
  useEffect(() => {
    setWeakLimit(6);
    setStrengthLimit(6);
  }, [ecoFilter]);
  const focusFen = String(initialFen || readSearchParam('fen') || '').trim();

  useEffect(() => {
    if (!userEdited && connectedProfile?.username) {
      setQuery(connectedProfile.username);
      if (connectedProfile.provider === 'chesscom' || connectedProfile.provider === 'lichess') {
        setSource(connectedProfile.provider);
      }
    }
  }, [connectedProfile?.username, connectedProfile?.provider, userEdited]);

  const localGames = useMemo(() => {
    // One canonical identity per game so saved game rows and reviewed library
    // entries are never counted twice.
    return dedupeLocalGames({
      games,
      library,
      include: (game) => Boolean(game?.pgn),
      mapLibraryItem: (item) => ({
        pgn: item?.review?.pgn,
        white: item?.review?.headers?.White,
        black: item?.review?.headers?.Black,
        result: item?.review?.headers?.Result,
        eco: item?.review?.headers?.ECO,
        opening: item?.review?.headers?.Opening,
        userColor: item?.userColor,
        featuredSide: item?.featuredSide
      })
    });
  }, [games, library]);

  const activeGames = useMemo(() => {
    if (fetchedGames.length) return fetchedGames;
    return localGames.length ? localGames : SAMPLE_TIMED_GAMES;
  }, [fetchedGames, localGames]);

  const effectivePlayer = fetchedGames.length
    ? query.trim()
    : (query.trim() || connectedProfile?.username || DEMO_PROFILE_USERNAME);

  const scopeLabel = customScopeLabel || (
    localGames.length
      ? `${connectedProfile?.username && !connectedProfile?.isDemo ? `${connectedProfile.username} · ` : ''}${localGames.length} saved games`
      : connectedProfile?.isDemo
        ? 'Demo profile · sample games'
        : 'Sample games — enter a player to scan'
  );

  const analysis = useMemo(
    () => analyzeOpeningWeaknesses(activeGames, { username: effectivePlayer, colorFilter }),
    [activeGames, effectivePlayer, colorFilter]
  );

  const runScan = async (event) => {
    event.preventDefault();
    setScanFailed(false);
    const trimmed = query.trim();
    if (!trimmed) {
      setError('Enter a Lichess username, Chess.com username, or OTB player name.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      let list = [];
      let isDemo = false;
      if (connectedProfile?.isDemo && trimmed.toLowerCase() === String(connectedProfile.username || DEMO_PROFILE_USERNAME).toLowerCase()) {
        list = createOnboardingDemoGames();
        isDemo = true;
      } else if (source === 'otb') {
        list = curatedGmGamesFor(trimmed);
      } else {
        list = await fetchRecentProviderGames({ provider: source, username: trimmed, limit: 40 });
      }
      if (!list.length) {
        setError(`No opening games found for “${trimmed}”. Try another spelling or switch platform.`);
      } else {
        setFetchedGames(list);
        setFetchedIsDemo(isDemo);
        setCustomScopeLabel(
          isDemo
            ? `Demo · ${trimmed} · ${list.length} games`
            : `${source === 'otb' ? 'OTB / GM' : source.toUpperCase()} · ${trimmed} · ${list.length} games scanned`
        );
      }
    } catch (_error) {
      setError('Could not fetch this player’s games right now. Check your connection or try another username.');
      setScanFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const scanUnavailable = scanFailed && !fetchedGames.length && !localGames.length;
  const visibleWeaknesses = useMemo(() => filterRowsByEco(analysis.weaknesses, ecoFilter), [analysis.weaknesses, ecoFilter]);
  const visibleStrengths = useMemo(() => filterRowsByEco(analysis.strengths, ecoFilter), [analysis.strengths, ecoFilter]);
  const go = (path) => navigateToPath(path, onNavigate);

  return (
    <div className={embedded ? 'occ-weakness-embedded occ-hub-embedded' : 'occ-drill-page'} data-testid="opening-weakness-finder">
      <BentoCard
        compact
        className="occ-drill-head"
        eyebrow={<><ShieldAlert size={12} aria-hidden="true" /> Repertoire Scanner · Lichess, Chess.com &amp; OTB</>}
        meta={scopeLabel}
      >
        <FilterBar
          segmentLabel="Player source"
          activeSegment={source}
          onSegmentChange={setSource}
          segments={[
            { id: 'lichess', label: 'Lichess', icon: <PlatformIcon platform="lichess" size={15} decorative /> },
            { id: 'chesscom', label: 'Chess.com', icon: <PlatformIcon platform="chesscom" size={15} decorative /> },
            { id: 'otb', label: 'OTB / GM' }
          ]}
          actions={
            <div className="occ-filter-segments" role="group" data-segmented="true" aria-label="Color filter">
              {[
                { id: 'both', label: 'Both' },
                { id: 'w', label: 'White' },
                { id: 'b', label: 'Black' }
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`occ-filter-seg-btn${colorFilter === opt.id ? ' is-active' : ''}`}
                  aria-pressed={colorFilter === opt.id}
                  onClick={() => setColorFilter(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          }
        />

        <form className="occ-lookup-bar" onSubmit={runScan}>
          <label htmlFor="owf-player" className="sr-only">Player name or username</label>
          <input
            id="owf-player"
            data-testid="owf-player-input"
            type="text"
            value={query}
            onChange={(event) => { setUserEdited(true); setQuery(event.target.value); }}
            placeholder={source === 'otb' ? 'OTB player name (e.g. MagnusCarlsen)' : `${source === 'lichess' ? 'Lichess' : 'Chess.com'} username`}
          />
          <button type="submit" className="primary compact" data-testid="owf-scan-btn" disabled={loading}>
            <Search size={14} aria-hidden="true" /> {loading ? 'Scanning…' : 'Find Weaknesses'}
          </button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
        {ecoFilter && (
          <div className="button-row" data-testid="owf-eco-filter" role="status">
            <span>Showing ECO {ecoFilter}</span>
            <button type="button" className="ghost compact" onClick={() => setEcoFilter('')}>Show all lines</button>
          </div>
        )}
        {focusFen && (
          <div className="button-row" data-testid="owf-focus-fen" role="status">
            <span>Focused position from link</span>
            <button
              type="button"
              className="secondary compact"
              onClick={() => go(analysisPositionPath({ fen: focusFen, title: 'Opening weakness position' }))}
            >
              Open in Analysis
            </button>
          </div>
        )}

        <div className="occ-metric-grid">
          <MetricTile
            inset
            label="Games Scanned"
            value={scanUnavailable ? '—' : activeGames.length}
            sub={scanUnavailable
              ? 'Scan unavailable'
              : (fetchedGames.length
                ? (fetchedIsDemo ? 'Demo games' : `${source === 'otb' ? 'OTB' : source.toUpperCase()} games`)
                : (games.length || library.length ? 'Local library' : 'Sample repertoire'))}
          />
          <MetricTile
            inset
            label="Priority Leaks"
            value={scanUnavailable ? '—' : analysis.weaknesses.length}
            tone={!scanUnavailable && analysis.weaknesses.length > 0 ? 'danger' : 'default'}
            sub={scanUnavailable ? 'Scan unavailable' : (analysis.weaknesses[0] ? `Lowest: ${analysis.weaknesses[0].eco} (${analysis.weaknesses[0].scorePct}%)` : 'No leaks detected')}
          />
          <MetricTile
            inset
            label="Reliable Weapons"
            value={scanUnavailable ? '—' : analysis.strengths.length}
            tone={!scanUnavailable && analysis.strengths.length > 0 ? 'accent' : 'default'}
            sub={scanUnavailable ? 'Scan unavailable' : (analysis.strengths[0] ? `Top: ${analysis.strengths[0].eco} (${analysis.strengths[0].scorePct}%)` : 'Scan to discover')}
          />
        </div>
      </BentoCard>

      {scanUnavailable ? (
        <BentoCard compact className="occ-report-card" title="Scan unavailable" testId="owf-scan-error">
          <EmptyState
            compact
            icon={AlertCircle}
            title="Could not scan this player"
            description="Check the connection or try another username."
          />
        </BentoCard>
      ) : (
      <div className="occ-two-col-grid">
        <BentoCard
          className="occ-report-card"
          eyebrow={<><AlertCircle size={12} aria-hidden="true" /> Priority Opening Weaknesses</>}
          title={`Lowest-Scoring Lines (${visibleWeaknesses.length})`}
          testId="owf-weaknesses-list"
        >
          {visibleWeaknesses.length ? (
            <>
            <div className="occ-weakness-cards">
              {visibleWeaknesses.slice(0, weakLimit).map((row) => {
                const rowFen = openingFenForRow(row);
                return (
                  <article className={`occ-weakness-row is-${row.severity}`} key={row.key} data-eco={row.eco}>
                    <div className="occ-weakness-top">
                      <strong><span className="gm-eco-tag">{row.eco}</span> {row.opening}</strong>
                      <span className="occ-weakness-score">{row.scorePct}% ({row.side === 'w' ? 'White' : 'Black'})</span>
                    </div>
                    <small>{row.games} games · {row.wins}W-{row.draws}D-{row.losses}L · avg {row.avgMoves} moves</small>
                    <p>{row.advice}</p>
                    <div className="button-row">
                      <button
                        type="button"
                        className="secondary compact"
                        data-testid={`owf-inspect-${row.eco}`}
                        onClick={() => go(analysisPositionPath({
                          fen: rowFen,
                          opening: row.opening,
                          eco: row.eco,
                          title: `${row.eco} ${row.opening}`
                        }))}
                      >
                        Inspect Line
                      </button>
                      <button
                        type="button"
                        className="secondary compact"
                        data-testid={`owf-drill-${row.eco}`}
                        onClick={() => go(`/openings?tab=trainer&eco=${encodeURIComponent(row.eco)}`)}
                      >
                        Drill Opening
                      </button>
                      <button
                        type="button"
                        className="ghost compact"
                        data-testid={`owf-models-${row.eco}`}
                        onClick={() => go(`/openings?tab=models&eco=${encodeURIComponent(row.eco)}&fen=${encodeURIComponent(rowFen)}`)}
                      >
                        Study GM Models
                      </button>
                      <ExplainMoreButton
                        compact
                        testId={`explain-more-weakness-${row.eco}`}
                        sheetTitle="Explain this opening leak"
                        context={{
                          title: `${row.eco} ${row.opening} · ${row.side === 'w' ? 'White' : 'Black'}`,
                          opening: `${row.eco} ${row.opening}`,
                          openingStats: `${row.scorePct}% score across ${row.games} games (${row.wins}W-${row.draws}D-${row.losses}L). Average game length ${row.avgMoves} moves.`,
                          threat: row.advice,
                          fen: rowFen
                        }}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
            {visibleWeaknesses.length > weakLimit ? (
              <div className="button-row owf-show-more">
                <button type="button" className="secondary compact" data-testid="owf-show-more-weaknesses" onClick={() => setWeakLimit((limit) => limit + 6)}>
                  Show more weaknesses ({Math.min(visibleWeaknesses.length, weakLimit + 6)} of {visibleWeaknesses.length})
                </button>
              </div>
            ) : null}
            </>
          ) : (
            <EmptyState
              compact
              icon={CheckCircle2}
              title="No losing lines detected"
              description={ecoFilter ? `No priority lines match ${ecoFilter}. Show all lines to see the full report.` : 'Try Both colors or scan another player.'}
            />
          )}
        </BentoCard>

        <BentoCard
          className="occ-report-card"
          eyebrow={<><CheckCircle2 size={12} aria-hidden="true" /> Best Performing Lines</>}
          title={`Reliable Weapons (${visibleStrengths.length})`}
          testId="owf-strengths-list"
        >
          {visibleStrengths.length ? (
            <>
            <div className="occ-weakness-cards">
              {visibleStrengths.slice(0, strengthLimit).map((row) => (
                <article className="occ-weakness-row is-solid" key={row.key}>
                  <div className="occ-weakness-top">
                    <strong><span className="gm-eco-tag">{row.eco}</span> {row.opening}</strong>
                    <span className="occ-weakness-score is-good">{row.scorePct}% ({row.side === 'w' ? 'White' : 'Black'})</span>
                  </div>
                  <small>{row.games} games · {row.wins}W-{row.draws}D-{row.losses}L</small>
                </article>
              ))}
            </div>
            {visibleStrengths.length > strengthLimit ? (
              <div className="button-row owf-show-more">
                <button type="button" className="secondary compact" data-testid="owf-show-more-strengths" onClick={() => setStrengthLimit((limit) => limit + 6)}>
                  Show more weapons ({Math.min(visibleStrengths.length, strengthLimit + 6)} of {visibleStrengths.length})
                </button>
              </div>
            ) : null}
            </>
          ) : (
            <EmptyState
              compact
              icon={Search}
              title="No top weapons yet"
              description="Scan a player to find your best lines."
            />
          )}
        </BentoCard>
      </div>
      )}
    </div>
  );
}
