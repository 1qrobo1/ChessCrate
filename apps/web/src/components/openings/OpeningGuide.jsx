import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Pause, Play, RotateCcw, Search } from 'lucide-react';
import { EmptyState } from '../ui/Primitives.jsx';
import { useUrlSearch } from '../hubs/useUrlTab.js';
import { EmbeddedVideoLesson } from '../EmbeddedVideoLesson.jsx';
import { lessonsForPlacement } from '../../data/curated-video-lessons.js';
import { OpeningStrategyStrip, ReplayBoard } from './OpeningBoardOverlays.jsx';
import { StudyImporter } from './StudyImporter.jsx';
import { OpeningEcoExplorer } from './OpeningEcoExplorer.jsx';
import { annotateOpeningMoves } from '../../utils/opening-move-annotator.js';
import { STORAGE_KEYS } from '../../config/app-constants.js';
import {
  FEATURED_OPENINGS,
  OPENING_COLOR_OPTIONS,
  OPENING_STYLE_OPTIONS,
  filterFeaturedOpenings,
  getFeaturedOpening,
  openingMatchesEco,
  openingPgnToMoves,
  relatedOpenings
} from '../../data/openings-guide.js';
import './openings-guide.css';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const JUMP_SECTIONS = Object.freeze([
  { id: 'dossier-essentials', label: 'Essentials' },
  { id: 'dossier-variations', label: 'Variations' },
  { id: 'dossier-strategy', label: 'Strategy' },
  { id: 'dossier-traps', label: 'Traps' },
  { id: 'dossier-model-games', label: 'Model Games' },
  { id: 'dossier-human-lessons', label: 'Human Lessons' },
  { id: 'dossier-related', label: 'Related' }
]);

const LIVE_BANDS = Object.freeze([
  { band: 1000, label: '1000' },
  { band: 1200, label: '1200' },
  { band: 1400, label: '1400' },
  { band: 1600, label: '1600' },
  { band: 1800, label: '1800' },
  { band: 2000, label: '2000' },
  { band: 2200, label: '2200' },
  { band: 2500, label: '2400+' }
]);

const EXPLORER_HOSTS = Object.freeze(['https://explorer.lichess.org']);

function readOptionalLichessToken() {
  try {
    return typeof localStorage !== 'undefined'
      ? (localStorage.getItem(STORAGE_KEYS.lichessToken)?.trim() || '')
      : '';
  } catch (_error) {
    return '';
  }
}

function readOpeningSlug(search) {
  try {
    return String(new URLSearchParams(search || '').get('opening') || '').trim().toLowerCase();
  } catch (_error) {
    return '';
  }
}

function writeOpeningUrl(slug) {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('tab', 'guide');
    if (slug) url.searchParams.set('opening', slug);
    else url.searchParams.delete('opening');
    window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
    window.dispatchEvent(new Event('popstate'));
  } catch (_error) {
    /* Keep the directory usable if history updates are restricted. */
  }
}

function pgnHeaders(pgn) {
  const headers = {};
  const re = /^\[([A-Za-z0-9_]+)\s+"([^"]*)"\]/gm;
  let match;
  let guard = 0;
  while ((match = re.exec(String(pgn || ''))) && guard < 24) {
    headers[match[1]] = match[2];
    guard += 1;
  }
  return headers;
}

function collectLocalGames(games, library) {
  const byKey = new Map();
  const add = (pgn, meta = {}) => {
    const text = String(pgn || '').trim();
    if (!text) return;
    const key = `${text.length}:${text.slice(0, 160)}:${text.slice(-80)}`;
    if (byKey.has(key)) return;
    const headers = pgnHeaders(text);
    byKey.set(key, {
      eco: headers.ECO || meta.eco || '',
      opening: headers.Opening || meta.opening || '',
      white: headers.White || meta.white || '',
      black: headers.Black || meta.black || '',
      result: headers.Result || meta.result || '*',
      username: meta.username || ''
    });
  };
  for (const game of Array.isArray(games) ? games : []) {
    if (game?.pgn) {
      add(game.pgn, {
        eco: game.eco,
        opening: game.opening,
        white: game.white,
        black: game.black,
        result: game.result,
        username: game.username
      });
    }
  }
  for (const item of Array.isArray(library) ? library : []) {
    const pgn = item?.review?.pgn || item?.pgn;
    if (pgn) {
      add(pgn, {
        eco: item?.review?.headers?.ECO || item?.eco,
        opening: item?.review?.headers?.Opening || item?.opening,
        white: item?.review?.headers?.White || item?.white,
        black: item?.review?.headers?.Black || item?.black,
        result: item?.review?.headers?.Result || item?.result,
        username: item?.username
      });
    }
  }
  return [...byKey.values()];
}

function computeOpeningStats(opening, localGames, usernames) {
  let count = 0;
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let hasUser = false;
  const userSet = usernames instanceof Set ? usernames : new Set();
  for (const game of localGames) {
    if (!openingMatchesEco(opening, game.eco, game.opening)) continue;
    count += 1;
    const white = String(game.white || '').toLowerCase();
    const black = String(game.black || '').toLowerCase();
    const userIsWhite = userSet.has(white);
    const userIsBlack = userSet.has(black);
    if (!userIsWhite && !userIsBlack) continue;
    hasUser = true;
    const result = String(game.result || '*');
    if (result === '1/2-1/2') {
      draws += 1;
    } else if (result === '1-0') {
      if (userIsWhite) wins += 1;
      else losses += 1;
    } else if (result === '0-1') {
      if (userIsBlack) wins += 1;
      else losses += 1;
    }
  }
  const decided = wins + draws + losses;
  const winRate = decided > 0 ? Math.round((wins / decided) * 100) : 0;
  return { count, wins, draws, losses, hasUser, winRate };
}

function lichessAnalysisUrl(fen) {
  return `https://lichess.org/analysis/standard/${String(fen || START_FEN).replace(/ /g, '_')}`;
}

function explorerUrl(host, fen, band) {
  const params = new URLSearchParams({
    variant: 'standard',
    fen,
    speeds: 'blitz,rapid,classical',
    ratings: String(band),
    topGames: '0',
    recentGames: '0',
    moves: '0'
  });
  return `${host}/lichess?${params.toString()}`;
}

async function fetchExplorerJson(url, outerSignal, timeoutMs = 4000, token = '') {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (outerSignal) {
    if (outerSignal.aborted) controller.abort();
    else outerSignal.addEventListener('abort', onAbort, { once: true });
  }
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(url, {
      headers,
      credentials: 'omit',
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`Explorer returned HTTP ${response.status}`);
    return await response.json();
  } finally {
    window.clearTimeout(timer);
    outerSignal?.removeEventListener?.('abort', onAbort);
  }
}

async function fetchExplorerBand(host, fen, band, signal, token = '') {
  const data = await fetchExplorerJson(explorerUrl(host, fen, band), signal, 4000, token);
  const white = Math.max(0, Number(data?.white) || 0);
  const draws = Math.max(0, Number(data?.draws) || 0);
  const black = Math.max(0, Number(data?.black) || 0);
  return { white, draws, black, games: white + draws + black };
}

async function loadLiveStats(fen, signal, token = '') {
  if (!token) throw new Error('Lichess token required');
  // Probe the canonical Lichess Opening Explorer host; an offline or blocked
  // network settles in one timeout window.
  let winner;
  try {
    winner = await Promise.any(EXPLORER_HOSTS.map(async (host) => ({
      host,
      probe: await fetchExplorerBand(host, fen, 1600, signal, token)
    })));
  } catch (error) {
    if (signal?.aborted) throw error;
    throw error?.errors?.[0] || error || new Error('Lichess Explorer is unavailable.');
  }
  const { host, probe } = winner;
  const rest = await Promise.all(
    LIVE_BANDS.filter((item) => item.band !== 1600).map(async (item) => ({
      ...item,
      ...(await fetchExplorerBand(host, fen, item.band, signal, token))
    }))
  );
  const bands = LIVE_BANDS.map((item) => (
    item.band === 1600
      ? { ...item, ...probe }
      : rest.find((entry) => entry.band === item.band)
  ));
  const totals = bands.reduce(
    (acc, item) => ({
      white: acc.white + item.white,
      draws: acc.draws + item.draws,
      black: acc.black + item.black,
      games: acc.games + item.games
    }),
    { white: 0, draws: 0, black: 0, games: 0 }
  );
  return { host, bands, totals };
}

function useReplay(totalSteps, resetKey) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setStep(0);
    setPlaying(false);
  }, [resetKey]);

  useEffect(() => {
    if (!playing) return undefined;
    if (step >= totalSteps) {
      setPlaying(false);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setStep((current) => {
        const next = Math.min(totalSteps, current + 1);
        if (next >= totalSteps) setPlaying(false);
        return next;
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [playing, step, totalSteps]);

  const prev = useCallback(() => {
    setPlaying(false);
    setStep((current) => Math.max(0, current - 1));
  }, []);

  const next = useCallback(() => {
    setPlaying(false);
    setStep((current) => Math.min(totalSteps, current + 1));
  }, [totalSteps]);

  const reset = useCallback(() => {
    setPlaying(false);
    setStep(0);
  }, []);

  const togglePlay = useCallback(() => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (totalSteps <= 0) return;
    if (step >= totalSteps) setStep(0);
    setPlaying(true);
  }, [playing, step, totalSteps]);

  const goTo = useCallback((target) => {
    setPlaying(false);
    setStep(Math.max(0, Math.min(totalSteps, Number(target) || 0)));
  }, [totalSteps]);

  return { step, playing, prev, next, reset, togglePlay, goTo };
}

function scrollToSection(id) {
  if (typeof document === 'undefined') return;
  const target = document.getElementById(id);
  if (target?.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function LiveStatsPanel({ fen }) {
  const [state, setState] = useState(() => (readOptionalLichessToken()
    ? { status: 'loading', data: null }
    : { status: 'needs-token', data: null }));

  useEffect(() => {
    const token = readOptionalLichessToken();
    if (!token) {
      setState({ status: 'needs-token', data: null });
      return undefined;
    }
    const controller = new AbortController();
    setState({ status: 'loading', data: null });
    loadLiveStats(fen, controller.signal, token)
      .then((data) => {
        if (controller.signal.aborted) return;
        setState({ status: 'ready', data });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setState({ status: 'error', data: null });
      });
    return () => controller.abort();
  }, [fen]);

  const analysisUrl = lichessAnalysisUrl(fen);
  const totals = state.data?.totals || null;
  const bands = state.data?.bands || [];
  const maxGames = Math.max(1, ...bands.map((item) => item.games));
  const whitePct = totals?.games ? Math.round((totals.white / totals.games) * 100) : 0;
  const drawPct = totals?.games ? Math.round((totals.draws / totals.games) * 100) : 0;
  const blackPct = Math.max(0, 100 - whitePct - drawPct);

  return (
    <div className="og-live-panel" data-testid="live-stats-panel">
      <div className="og-live-head">
        <strong>Live Lichess Explorer</strong>
        <span>Blitz · Rapid · Classical</span>
      </div>
      {state.status === 'needs-token' && (
        <div className="og-offline-note" data-testid="live-token-note">
          <strong>Using local opening guide statistics.</strong>
          <p>Lichess now requires a free personal access token for live Explorer queries. Add an optional token in Settings → Accounts, or open this line directly on Lichess.</p>
          <a className="og-inline-link" href={analysisUrl} target="_blank" rel="noopener noreferrer">Open on Lichess ↗</a>
        </div>
      )}
      {state.status === 'loading' && (
        <p className="og-muted" data-testid="live-loading" role="status">Loading live Lichess statistics…</p>
      )}
      {state.status === 'error' && (
        <div className="og-offline-note" data-testid="live-offline-note">
          <strong>Live Lichess statistics are unavailable right now.</strong>
          <p>Open this position on Lichess to see current game counts and results.</p>
          <a className="og-inline-link" href={analysisUrl} target="_blank" rel="noopener noreferrer">Open on Lichess ↗</a>
        </div>
      )}
      {state.status === 'ready' && totals && totals.games === 0 && (
        <div className="og-offline-note" data-testid="live-empty">
          <strong>No rated Lichess games found for this position.</strong>
          <a className="og-inline-link" href={analysisUrl} target="_blank" rel="noopener noreferrer">Open on Lichess ↗</a>
        </div>
      )}
      {state.status === 'ready' && totals && totals.games > 0 && (
        <>
          <div
            className="og-rating-bar"
            data-testid="rating-popularity-bar"
            role="img"
            aria-label={`Games by rating band, ${totals.games.toLocaleString()} total`}
          >
            {bands.map((item) => {
              const height = item.games > 0 ? Math.max(4, Math.round((item.games / maxGames) * 100)) : 0;
              return (
                <div
                  key={item.band}
                  className="og-rating-col"
                  data-testid={`rating-band-${item.band}`}
                  title={`${item.label}: ${item.games.toLocaleString()} games`}
                >
                  <span className="og-rating-fill" style={{ height: `${height}%` }} />
                  <span className="og-rating-label">{item.label}</span>
                  <span className="og-rating-count">{item.games.toLocaleString()}</span>
                </div>
              );
            })}
          </div>
          <div className="og-wdl" data-testid="live-wdl">
            <div
              className="og-wdl-bar"
              role="img"
              aria-label={`White ${whitePct}%, draws ${drawPct}%, Black ${blackPct}%`}
            >
              <span className="og-wdl-white" style={{ width: `${whitePct}%` }} />
              <span className="og-wdl-draw" style={{ width: `${drawPct}%` }} />
              <span className="og-wdl-black" style={{ width: `${blackPct}%` }} />
            </div>
            <div className="og-wdl-legend">
              <span>White <strong>{whitePct}%</strong></span>
              <span>Draws <strong>{drawPct}%</strong></span>
              <span>Black <strong>{blackPct}%</strong></span>
              <span>{totals.games.toLocaleString()} games</span>
            </div>
          </div>
          <a className="og-inline-link" href={analysisUrl} target="_blank" rel="noopener noreferrer">Open on Lichess ↗</a>
        </>
      )}
    </div>
  );
}

function EssentialsSection({ opening, stats, onNavigate }) {
  const weaknessHref = `/openings?tab=weakness&eco=${encodeURIComponent(opening.ecoStart)}`;
  const statsText = stats?.count
    ? (stats.hasUser
      ? `${stats.count} game${stats.count === 1 ? '' : 's'} · ${stats.winRate}% win rate · ${stats.wins}W ${stats.draws}D ${stats.losses}L`
      : `${stats.count} local game${stats.count === 1 ? '' : 's'} found.`)
    : 'No local games in this opening yet.';
  return (
    <section id="dossier-essentials" className="og-section" data-testid="dossier-essentials">
      <h3>Essentials</h3>
      <div className="og-essentials-grid">
        <dl className="og-fact-grid">
          <div>
            <dt>Starting moves</dt>
            <dd>{opening.startingMoves}</dd>
          </div>
          <div>
            <dt>Color</dt>
            <dd>{opening.color === 'black' ? 'Black' : 'White'}</dd>
          </div>
          <div>
            <dt>Style</dt>
            <dd>{opening.styles.join(', ')}</dd>
          </div>
          <div>
            <dt>Complexity</dt>
            <dd>{opening.complexity}</dd>
          </div>
          <div>
            <dt>Good for</dt>
            <dd>{opening.goodFor.join(', ')}</dd>
          </div>
          <div>
            <dt>ECO range</dt>
            <dd>{opening.ecoRange} · {opening.variationCount} named lines</dd>
          </div>
          <div className="is-wide">
            <dt>Named variations</dt>
            <dd>{opening.variations.map((variation) => variation.name).join(' · ')}</dd>
          </div>
          <div className="is-wide">
            <dt>Notable players</dt>
            <dd>{opening.notablePlayers.join(', ')}</dd>
          </div>
        </dl>
        <LiveStatsPanel fen={opening.strategy.strategyFen} />
      </div>
      <div className="og-your-stats" data-testid="your-stats">
        <div className="og-your-stats-main">
          <strong>Your Stats in This Opening</strong>
          <span data-testid="your-stats-text">{statsText}</span>
        </div>
        <a
          className="og-btn-link"
          data-testid="your-stats-weakness-link"
          href={weaknessHref}
          onClick={(event) => {
            if (typeof onNavigate === 'function') {
              event.preventDefault();
              onNavigate(weaknessHref);
            }
          }}
        >
          Open in Weakness Finder
        </a>
      </div>
    </section>
  );
}

function VariationsSection({ opening, onNavigate }) {
  const [variationId, setVariationId] = useState(opening.variations[0]?.id || '');
  const [ecoVariation, setEcoVariation] = useState(null);

  useEffect(() => {
    setVariationId(opening.variations[0]?.id || '');
    setEcoVariation(null);
  }, [opening.slug]);

  const curatedVariation = opening.variations.find((item) => item.id === variationId) || opening.variations[0];
  const variation = ecoVariation || curatedVariation;

  const annotatedMoves = useMemo(() => {
    if (!variation?.moves?.length) return [];
    if (variation.moves[0]?.explanation) return variation.moves;
    return annotateOpeningMoves(variation.moves, {
      variationName: variation.name,
      ecoCode: variation.eco,
    });
  }, [variation]);

  const moves = annotatedMoves;
  const positions = variation?.positions || [];
  const replay = useReplay(moves.length, `${opening.slug}:${variation?.id || ''}`);
  const step = Math.min(replay.step, moves.length);
  const currentFen = positions[step] || positions[0] || opening.strategy.strategyFen;
  const currentMove = step > 0 ? moves[step - 1] : null;
  const timelineMove = step > 0 && moves[step - 1]
    ? { id: `${variation.id}-${step}`, from: moves[step - 1].from, to: moves[step - 1].to }
    : null;
  const sparringHref = `/sparring?fen=${encodeURIComponent(currentFen)}`;
  const analysisHref = `/analysis?fen=${encodeURIComponent(currentFen)}&opening=${encodeURIComponent(opening.name)}&eco=${encodeURIComponent(variation?.eco || opening.ecoStart)}`;
  const go = (href) => (event) => {
    if (typeof onNavigate === 'function') {
      event.preventDefault();
      onNavigate(href);
    }
  };

  if (!variation) return null;

  return (
    <section id="dossier-variations" className="og-section" data-testid="dossier-variations">
      <h3>Variations &amp; Annotated Lines</h3>
      <p className="og-section-sub">Pick any signature line or browse all {opening.variationCount}+ documented ECO variations—every move explains the idea behind it.</p>
      <div className="og-pill-list" role="group" aria-label="Featured opening variations">
        {opening.variations.map((item) => (
          <button
            key={item.id}
            type="button"
            className="og-pill"
            data-testid="variation-pill"
            data-variation-id={item.id}
            aria-pressed={!ecoVariation && item.id === curatedVariation?.id}
            onClick={() => {
              setEcoVariation(null);
              setVariationId(item.id);
            }}
          >
            <span>{item.name}</span>
            <small>{item.eco}</small>
          </button>
        ))}
      </div>
      <div className="og-board-row">
        <div className="og-board-column">
          <ReplayBoard
            fen={currentFen}
            orientation={opening.color === 'black' ? 'b' : 'w'}
            timelineMove={timelineMove}
            testId="variation-board"
            ariaLabel={`${opening.name} ${variation.name} board`}
          />
          <div className="og-controls">
            <button type="button" className="og-btn-link" data-testid="variation-prev" disabled={step <= 0} onClick={replay.prev}>
              <ArrowLeft size={14} aria-hidden="true" /> Prev
            </button>
            <button type="button" className="og-btn-link" data-testid="variation-next" disabled={step >= moves.length} onClick={replay.next}>
              Next <ArrowRight size={14} aria-hidden="true" />
            </button>
            <button type="button" className="og-btn-link" data-testid="variation-play" onClick={replay.togglePlay}>
              {replay.playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
              {replay.playing ? 'Pause' : 'Play'}
            </button>
            <button type="button" className="og-btn-link" data-testid="variation-reset" onClick={replay.reset}>
              <RotateCcw size={14} aria-hidden="true" /> Reset
            </button>
          </div>
        </div>
        <div className="og-board-column">
          <div className="og-replay-meta">
            <strong>{variation.name} · {variation.eco}</strong>
            <span>{variation.ecoName}</span>
          </div>
          <div className="og-move-coach" data-testid="variation-move-coach">
            <span className="og-move-coach-kicker">
              {currentMove
                ? `${Math.floor((step - 1) / 2) + 1}${(step - 1) % 2 === 0 ? '.' : '…'} ${currentMove.san} — Move ${step} of ${moves.length}`
                : `Line overview · ${moves.length} moves`}
            </span>
            <strong>
              {currentMove?.headline || `${variation.name} (${variation.eco})`}
            </strong>
            <p>
              {currentMove?.explanation || 'Press Next or click any move below to see the strategic idea, pawn break, and tactical goal behind every ply.'}
            </p>
          </div>
          <p className="og-replay-line" data-testid="variation-line">{variation.lineSan}</p>
          <ol className="og-move-list" aria-label="Variation moves">
            {moves.map((move, index) => (
              <li key={`${variation.id}-${index}`}>
                <button
                  type="button"
                  className={`og-move-btn${step === index + 1 ? ' is-current' : ''}`}
                  data-testid={`variation-move-${index}`}
                  onClick={() => replay.goTo(index + 1)}
                >
                  {Math.floor(index / 2) + 1}{index % 2 === 0 ? '.' : '…'} {move.san}
                </button>
              </li>
            ))}
          </ol>
          <div className="og-btn-row">
            <a className="og-btn-link" data-testid="practice-variation" href={sparringHref} onClick={go(sparringHref)}>
              Practice This Variation
            </a>
            <a className="og-btn-link" data-testid="variation-open-analysis" href={analysisHref} onClick={go(analysisHref)}>
              Open in Analysis
            </a>
          </div>
        </div>
      </div>
      <OpeningEcoExplorer
        openingSlug={opening.slug}
        activeVariationId={ecoVariation?.id || ''}
        testId="opening-eco-explorer"
        onSelectVariation={(selectedEco) => {
          if (!selectedEco) return;
          setEcoVariation(selectedEco);
          replay.goTo(1);
        }}
      />
    </section>
  );
}

function TrapsSection({ opening }) {
  const [trapId, setTrapId] = useState(opening.traps[0]?.id || '');
  const trap = opening.traps.find((item) => item.id === trapId) || opening.traps[0];
  const moves = trap?.moves || [];
  const positions = trap?.positions || [];
  const replay = useReplay(moves.length, `${opening.slug}:trap:${trap?.id || ''}`);
  const step = Math.min(replay.step, moves.length);
  const currentFen = positions[step] || positions[0] || opening.strategy.strategyFen;
  const timelineMove = step > 0 && moves[step - 1]
    ? { id: `${trap.id}-${step}`, from: moves[step - 1].from, to: moves[step - 1].to }
    : null;

  if (!trap) return null;

  const outcome = trap.isCheckmate
    ? 'with checkmate'
    : trap.materialGain >= 2
      ? `and wins ${trap.materialGain} points of material`
      : 'and takes the advantage';

  return (
    <section id="dossier-traps" className="og-section" data-testid="dossier-traps">
      <h3>Traps &amp; Tactics</h3>
      <p className="og-section-sub">Step through classic traps move by move and see the exact punishment.</p>
      <div className="og-pill-list" role="group" aria-label="Opening traps">
        {opening.traps.map((item) => (
          <button
            key={item.id}
            type="button"
            className="og-pill"
            data-testid="trap-item"
            data-trap-id={item.id}
            aria-pressed={item.id === trap.id}
            onClick={() => setTrapId(item.id)}
          >
            <span>{item.title}</span>
            <small>{item.winningSide === 'w' ? 'White wins' : 'Black wins'}</small>
          </button>
        ))}
      </div>
      <div className="og-board-row">
        <div className="og-board-column">
          <ReplayBoard
            fen={currentFen}
            orientation="w"
            timelineMove={timelineMove}
            testId="trap-board"
            ariaLabel={`${trap.title} board`}
          />
          <div className="og-controls">
            <button type="button" className="og-btn-link" data-testid="trap-prev" disabled={step <= 0} onClick={replay.prev}>
              <ArrowLeft size={14} aria-hidden="true" /> Prev
            </button>
            <button type="button" className="og-btn-link" data-testid="trap-next" disabled={step >= moves.length} onClick={replay.next}>
              Next <ArrowRight size={14} aria-hidden="true" />
            </button>
            <button type="button" className="og-btn-link" data-testid="trap-play" onClick={replay.togglePlay}>
              {replay.playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
              {replay.playing ? 'Pause' : 'Play'}
            </button>
            <button type="button" className="og-btn-link" data-testid="trap-reset" onClick={replay.reset}>
              <RotateCcw size={14} aria-hidden="true" /> Reset
            </button>
          </div>
        </div>
        <div className="og-board-column">
          <div className="og-replay-meta">
            <strong>{trap.title}</strong>
            <span>{trap.winningSide === 'w' ? 'White' : 'Black'} punishes the mistake {outcome}.</span>
          </div>
          <p className="og-replay-line" data-testid="trap-line">{trap.movesSan}</p>
          <ol className="og-move-list" aria-label="Trap moves">
            {moves.map((move, index) => (
              <li key={`${trap.id}-${index}`}>
                <button
                  type="button"
                  className={`og-move-btn${step === index + 1 ? ' is-current' : ''}`}
                  data-testid={`trap-move-${index}`}
                  onClick={() => replay.goTo(index + 1)}
                >
                  {Math.floor(index / 2) + 1}{index % 2 === 0 ? '.' : '…'} {move.san}
                </button>
              </li>
            ))}
          </ol>
          <p className="og-lesson" data-testid="trap-lesson">{trap.lesson}</p>
        </div>
      </div>
    </section>
  );
}

function ModelGamesSection({ opening, onNavigate }) {
  const [gameId, setGameId] = useState(opening.modelGames[0]?.id || '');
  const game = opening.modelGames.find((item) => item.id === gameId) || opening.modelGames[0];
  const parsed = useMemo(() => (game?.pgn ? openingPgnToMoves(game.pgn) : null), [game?.pgn]);
  const moves = parsed?.moves || [];
  const positions = parsed?.positions || [];
  const replay = useReplay(moves.length, `${opening.slug}:game:${game?.id || ''}`);
  const step = Math.min(replay.step, moves.length);
  const currentFen = positions[step] || positions[0] || START_FEN;
  const timelineMove = step > 0 && moves[step - 1]
    ? { id: `${game.id}-${step}`, from: moves[step - 1].from, to: moves[step - 1].to }
    : null;

  if (!game) return null;

  const title = `${game.white} vs ${game.black}`;
  const analysisHref = `/analysis?pgn=${encodeURIComponent(game.pgn)}&title=${encodeURIComponent(title)}`;
  const sendToReview = () => {
    if (typeof window === 'undefined' || !game.pgn) return;
    window.dispatchEvent(new CustomEvent('occ:open-review', { detail: { pgn: game.pgn, title } }));
  };

  return (
    <section id="dossier-model-games" className="og-section" data-testid="dossier-model-games">
      <h3>Model Games</h3>
      <p className="og-section-sub">Replay historical master games in this opening, then send one to Analysis or Game Review.</p>
      <div className="og-games-layout">
        <div className="og-game-list" role="group" aria-label="Model games">
          {opening.modelGames.map((item) => (
            <button
              key={item.id}
              type="button"
              className="og-game-item"
              data-testid="model-game-item"
              data-game-id={item.id}
              aria-pressed={item.id === game.id}
              onClick={() => setGameId(item.id)}
            >
              <strong>{item.white} vs {item.black}</strong>
              <span>{item.event}{item.year ? ` · ${item.year}` : ''} · {item.result}</span>
            </button>
          ))}
        </div>
        <div className="og-board-column">
          <div className="og-replay-meta">
            <strong>{title}</strong>
            <span>
              {game.event}{game.site ? `, ${game.site}` : ''}{game.year ? ` · ${game.year}` : ''} · {game.result} · ECO {game.eco}
            </span>
          </div>
          {!parsed && (
            <p className="og-muted" role="alert">This game record could not be replayed.</p>
          )}
          <div className="og-board-row">
            <div className="og-board-column">
              <ReplayBoard
                fen={currentFen}
                orientation="w"
                timelineMove={timelineMove}
                testId="model-game-board"
                ariaLabel={`${title} replay board`}
              />
              <div className="og-controls">
                <button type="button" className="og-btn-link" data-testid="model-game-prev" disabled={step <= 0} onClick={replay.prev}>
                  <ArrowLeft size={14} aria-hidden="true" /> Prev
                </button>
                <button type="button" className="og-btn-link" data-testid="model-game-next" disabled={step >= moves.length} onClick={replay.next}>
                  Next <ArrowRight size={14} aria-hidden="true" />
                </button>
                <button type="button" className="og-btn-link" data-testid="model-game-play" onClick={replay.togglePlay}>
                  {replay.playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
                  {replay.playing ? 'Pause' : 'Play'}
                </button>
                <button type="button" className="og-btn-link" data-testid="model-game-reset" onClick={replay.reset}>
                  <RotateCcw size={14} aria-hidden="true" /> Reset
                </button>
              </div>
            </div>
            <div className="og-board-column">
              <ol className="og-move-list" aria-label="Model game moves">
                {moves.map((move, index) => (
                  <li key={`${game.id}-${index}`}>
                    <button
                      type="button"
                      className={`og-move-btn${step === index + 1 ? ' is-current' : ''}`}
                      data-testid={`model-game-move-${index}`}
                      onClick={() => replay.goTo(index + 1)}
                    >
                      {Math.floor(index / 2) + 1}{index % 2 === 0 ? '.' : '…'} {move.san}
                    </button>
                  </li>
                ))}
              </ol>
              <div className="og-btn-row">
                <a
                  className="og-btn-link"
                  data-testid="model-game-open-analysis"
                  href={analysisHref}
                  onClick={(event) => {
                    if (typeof onNavigate === 'function') {
                      event.preventDefault();
                      onNavigate(analysisHref);
                    }
                  }}
                >
                  Open in Analysis
                </a>
                <button type="button" className="og-btn-link" data-testid="send-to-review" onClick={sendToReview}>
                  Send to Game Review
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function RelatedSection({ opening, onOpenOpening }) {
  const related = useMemo(() => relatedOpenings(opening.slug), [opening.slug]);
  return (
    <section id="dossier-related" className="og-section" data-testid="dossier-related">
      <h3>Related Openings</h3>
      <div className="og-related-grid">
        {related.map((item) => (
          <article key={item.slug} className="og-related-card" data-testid={`related-opening-${item.slug}`}>
            <strong>{item.name}</strong>
            <span className="og-tag">{item.ecoRange}</span>
            <p className="og-related-preview">{item.variationPreview}</p>
            <button type="button" className="og-btn-link" onClick={() => onOpenOpening(item.slug)}>
              Explore Opening
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

function OpeningDossier({ opening, stats, onNavigate, onOpenOpening, onBack }) {
  const lessons = lessonsForPlacement(`opening:${opening.slug}`);
  return (
    <div className="og-root og-dossier" data-testid="opening-dossier">
      <div className="og-dossier-top">
        <button type="button" className="og-btn-link" data-testid="dossier-back" onClick={onBack}>
          <ArrowLeft size={14} aria-hidden="true" /> All openings
        </button>
        <div className="og-dossier-head-tags">
          <span className="og-tag is-accent">{opening.ecoRange}</span>
          <span className="og-tag">{opening.color === 'black' ? 'Black' : 'White'}</span>
          {opening.styles.map((style) => (
            <span key={style} className="og-tag">{style}</span>
          ))}
        </div>
      </div>
      <div className="og-dossier-head">
        <div className="og-dossier-title">
          <span className="og-eyebrow">Opening Dossier</span>
          <h2>{opening.name}</h2>
          <p>{opening.startingMoves} · {opening.variationCount} named lines · {opening.complexity} complexity</p>
        </div>
      </div>
      <nav className="og-jumpbar" data-testid="dossier-jumpbar" aria-label="Dossier sections">
        {JUMP_SECTIONS.map((section) => (
          <button
            key={section.id}
            type="button"
            data-testid={`jump-${section.id}`}
            onClick={() => scrollToSection(section.id)}
          >
            {section.label}
          </button>
        ))}
      </nav>
      <EssentialsSection opening={opening} stats={stats} onNavigate={onNavigate} />
      <VariationsSection opening={opening} onNavigate={onNavigate} />
      <section id="dossier-strategy" className="og-section" data-testid="dossier-strategy">
        <h3>Strategy</h3>
        <p className="og-section-sub">Toggle the three layers to see typical pawn breaks and key squares for {opening.name}.</p>
        <OpeningStrategyStrip opening={opening} />
      </section>
      <TrapsSection opening={opening} />
      <ModelGamesSection opening={opening} onNavigate={onNavigate} />
      <section id="dossier-human-lessons" className="og-section" data-testid="dossier-human-lessons">
        <h3>Human Lessons</h3>
        <p className="og-section-sub">Watch a curated lesson on the main ideas, then import a public Lichess study with its move notes.</p>
        {lessons.length > 0 && (
          <div className="occ-video-grid" data-count={lessons.length} data-testid="opening-video-lessons">
            {lessons.map((lesson) => (
              <EmbeddedVideoLesson key={lesson.id} lesson={lesson} />
            ))}
          </div>
        )}
        <StudyImporter />
      </section>
      <RelatedSection opening={opening} onOpenOpening={onOpenOpening} />
    </div>
  );
}

function OpeningDirectory({ invalidSlug, statsBySlug, onOpenOpening }) {
  const [query, setQuery] = useState('');
  const [color, setColor] = useState('all');
  const [style, setStyle] = useState('all');
  const [visibleLimit, setVisibleLimit] = useState(12);
  const filtered = useMemo(
    () => filterFeaturedOpenings({ color, style, query }),
    [color, style, query]
  );
  useEffect(() => {
    setVisibleLimit(12);
  }, [query, color, style]);
  const clearFilters = () => {
    setQuery('');
    setColor('all');
    setStyle('all');
  };

  return (
    <div className="og-root og-directory" data-testid="opening-guide-directory">
      <div className="og-directory-head">
        <h2>Opening Guide</h2>
        <p>Pick a featured opening to see its main lines, plans, traps and model games.</p>
      </div>
      {invalidSlug && (
        <p className="og-muted" role="status" data-testid="opening-not-found">
          That opening was not found. Choose one from the directory below.
        </p>
      )}
      <div className="og-controls">
        <label className="og-search">
          <Search size={15} aria-hidden="true" />
          <span className="sr-only">Search openings</span>
          <input
            data-testid="opening-guide-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search openings, ECO, style…"
            autoComplete="off"
            aria-label="Search openings"
          />
        </label>
        <div className="og-filter-group" role="group" aria-label="Filter by color">
          {OPENING_COLOR_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className="og-filter-btn"
              data-testid={`guide-color-${option.id}`}
              aria-pressed={color === option.id}
              onClick={() => setColor(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="og-filter-group" role="group" aria-label="Filter by style">
          <button
            type="button"
            className="og-filter-btn"
            data-testid="guide-style-all"
            aria-pressed={style === 'all'}
            onClick={() => setStyle('all')}
          >
            All styles
          </button>
          {OPENING_STYLE_OPTIONS.map((label) => (
            <button
              key={label}
              type="button"
              className="og-filter-btn"
              data-testid={`guide-style-${label.toLowerCase()}`}
              aria-pressed={style === label}
              onClick={() => setStyle(label)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="og-result-count" data-testid="guide-result-count">
        {filtered.length} opening{filtered.length === 1 ? '' : 's'}
      </p>
      {filtered.length > 0 ? (
        <>
        <div className="og-directory-grid">
          {filtered.slice(0, visibleLimit).map((opening) => {
            const stats = statsBySlug[opening.slug];
            const statsText = stats?.count
              ? (stats.hasUser
                ? `${stats.count} game${stats.count === 1 ? '' : 's'} · ${stats.winRate}% win rate`
                : `${stats.count} local game${stats.count === 1 ? '' : 's'}`)
              : 'No local games yet';
            return (
              <button
                key={opening.slug}
                type="button"
                className="og-card"
                data-testid={`opening-card-${opening.slug}`}
                onClick={() => onOpenOpening(opening.slug)}
              >
                <span className="og-card-top">
                  <span className="og-card-name">{opening.name}</span>
                  <span className="og-tag is-accent">{opening.color === 'black' ? 'Black' : 'White'}</span>
                </span>
                <span className="og-card-moves">{opening.startingMoves}</span>
                <span className="og-card-meta">
                  <span className="og-tag">{opening.ecoRange}</span>
                  {opening.styles.map((item) => (
                    <span key={item} className="og-tag">{item}</span>
                  ))}
                  <span className="og-tag">{opening.variationCount} lines</span>
                </span>
                <span className="og-card-foot">
                  <span className="og-card-stats">{statsText}</span>
                  <span className="og-card-cta">Explore Opening →</span>
                </span>
              </button>
            );
          })}
        </div>
        {filtered.length > visibleLimit ? (
          <div className="og-directory-more button-row">
            <button type="button" className="secondary compact" data-testid="opening-guide-show-more" onClick={() => setVisibleLimit((limit) => limit + 12)}>
              Show more openings ({Math.min(filtered.length, visibleLimit + 12)} of {filtered.length})
            </button>
          </div>
        ) : null}
        </>
      ) : (
        <EmptyState
          title="No openings match these filters"
          description="Try a different search or clear the filters."
          action={
            <button type="button" className="secondary compact" onClick={clearFilters}>
              Clear filters
            </button>
          }
        />
      )}
    </div>
  );
}

export function OpeningGuide({
  library = [],
  games = [],
  connectedProfile = null,
  onNavigate = null
}) {
  const search = useUrlSearch();
  const slug = readOpeningSlug(search);
  const opening = slug ? getFeaturedOpening(slug) : null;
  const localGames = useMemo(() => collectLocalGames(games, library), [games, library]);
  const usernames = useMemo(() => {
    const set = new Set();
    if (connectedProfile?.username) set.add(String(connectedProfile.username).trim().toLowerCase());
    for (const game of localGames) {
      if (game.username) set.add(String(game.username).trim().toLowerCase());
    }
    return set;
  }, [connectedProfile, localGames]);
  const statsBySlug = useMemo(() => {
    const map = {};
    for (const item of FEATURED_OPENINGS) {
      map[item.slug] = computeOpeningStats(item, localGames, usernames);
    }
    return map;
  }, [localGames, usernames]);

  const openOpening = useCallback((nextSlug) => {
    writeOpeningUrl(nextSlug);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const backToDirectory = useCallback(() => {
    writeOpeningUrl('');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  if (opening) {
    return (
      <OpeningDossier
        key={opening.slug}
        opening={opening}
        stats={statsBySlug[opening.slug]}
        onNavigate={onNavigate}
        onOpenOpening={openOpening}
        onBack={backToDirectory}
      />
    );
  }

  return (
    <OpeningDirectory
      invalidSlug={Boolean(slug)}
      statsBySlug={statsBySlug}
      onOpenOpening={openOpening}
    />
  );
}

export default OpeningGuide;
