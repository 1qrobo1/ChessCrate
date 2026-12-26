import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { Database, RotateCcw, Search, Trophy } from 'lucide-react';
import core from '@openchesscoach/core';
import { Board } from './Board.jsx';
import {
  BoardFrame,
  BoardWorkspace,
  EmptyState,
  BoardPageLayout,
  FilterBar,
  RailSection
} from './ui/Primitives.jsx';
import { CURATED_OPENING_MODELS } from '../data/advanced-drills-bank.js';
import { rankOpeningModels } from '../utils/drill-engines.js';
import { STORAGE_KEYS } from '../config/app-constants.js';
import { START_FEN } from '../state/library.js';
import { fenPositionKey, findLocalOpeningMatchesAsync } from '../utils/opening-model-matches.js';
import { analysisPositionPath, navigateToPath, readSearchParam } from './drill-handoffs.js';
import './hubs/hubs.css';

const { ECO_CATALOG = [] } = core;

// Bounded LRU of matched local model rows keyed by position + data revision so
// revisiting a position doesn't rescan the library.
const LOCAL_MATCH_CACHE_MAX = 16;
const localMatchCache = new Map();
const objectRevisionIds = new WeakMap();
let nextObjectRevisionId = 1;
function revisionId(value) {
  if (!value || typeof value !== 'object') return 0;
  let id = objectRevisionIds.get(value);
  if (!id) {
    id = nextObjectRevisionId;
    nextObjectRevisionId += 1;
    objectRevisionIds.set(value, id);
  }
  return id;
}
function localMatchCacheKey(fen, games, library) {
  return `${fenPositionKey(fen)}|${revisionId(games)}|${revisionId(library)}`;
}
function readLocalMatchCache(key) {
  if (!localMatchCache.has(key)) return null;
  const value = localMatchCache.get(key);
  localMatchCache.delete(key);
  localMatchCache.set(key, value);
  return value;
}
function writeLocalMatchCache(key, rows) {
  localMatchCache.set(key, rows);
  while (localMatchCache.size > LOCAL_MATCH_CACHE_MAX) {
    localMatchCache.delete(localMatchCache.keys().next().value);
  }
}

function normalizeFen(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    return new Chess(raw).fen();
  } catch (_error) {
    return '';
  }
}

function ecoCatalogFen(eco) {
  const code = String(eco || '').trim().toUpperCase();
  if (!code) return '';
  const exact = ECO_CATALOG.find((row) => String(row?.[0] || '').toUpperCase() === code);
  const entry = exact || ECO_CATALOG.find((row) => String(row?.[0] || '').toUpperCase().startsWith(code));
  if (!entry?.[3]) return '';
  return normalizeFen(entry[3]);
}

export function OpeningModelsExplorer({
  games = [],
  library = [],
  onNavigate,
  embedded = false,
  initialEco = '',
  initialFen = ''
}) {
  const requestedEco = String(initialEco || readSearchParam('eco') || '').trim().toUpperCase();
  const requestedFen = normalizeFen(initialFen || readSearchParam('fen') || '');
  const presetForEco = useMemo(
    () => CURATED_OPENING_MODELS.find((model) => (
      requestedEco && (model.eco.toUpperCase() === requestedEco || model.eco.toUpperCase().startsWith(requestedEco))
    )) || null,
    [requestedEco]
  );
  const catalogFen = useMemo(() => ecoCatalogFen(requestedEco), [requestedEco]);
  const startingFen = requestedFen
    || presetForEco?.fen
    || catalogFen
    || (requestedEco ? START_FEN : CURATED_OPENING_MODELS[0].fen);

  const [fen, setFen] = useState(startingFen);
  const [fenInput, setFenInput] = useState(startingFen);
  const [activeEco, setActiveEco] = useState(requestedEco || presetForEco?.eco || '');
  const [color, setColor] = useState('w');
  const [source, setSource] = useState('masters'); // 'masters' | 'lichess'
  const [loading, setLoading] = useState(false);
  const [liveRows, setLiveRows] = useState([]);
  const [liveSource, setLiveSource] = useState('');
  const [liveNote, setLiveNote] = useState('');
  const [fenError, setFenError] = useState('');
  const [boardRev, setBoardRev] = useState(0);

  const matchedPreset = useMemo(() => {
    const key = fenPositionKey(fen);
    return CURATED_OPENING_MODELS.find((model) => fenPositionKey(model.fen) === key) || null;
  }, [fen]);

  const activeEcoLabel = activeEco || matchedPreset?.eco || '';
  const activeOpeningLabel = matchedPreset?.opening || (activeEcoLabel ? `ECO ${activeEcoLabel}` : 'Opening position');
  const lichessToken = useMemo(() => {
    try { return String(localStorage.getItem(STORAGE_KEYS.lichessToken) || '').trim(); } catch (_error) { return ''; }
  }, []);

  const matchKey = localMatchCacheKey(fen, games, library);
  const [localMatchState, setLocalMatchState] = useState(() => {
    const cached = readLocalMatchCache(matchKey);
    return { key: matchKey, rows: cached || [], scanning: !cached };
  });

  // Scan saved games for this position off the render path (chunked async).
  // Stored review records supply FENs directly; chess.js replay is only a
  // fallback for games without records, so no O(games × plies) sync scan runs.
  useEffect(() => {
    const cached = readLocalMatchCache(matchKey);
    if (cached) {
      setLocalMatchState({ key: matchKey, rows: cached, scanning: false });
      return undefined;
    }
    const controller = new AbortController();
    setLocalMatchState({ key: matchKey, rows: [], scanning: true });
    void findLocalOpeningMatchesAsync({
      games,
      library,
      targetFen: fen,
      signal: controller.signal,
      chunkBudgetMs: 10
    })
      .then((rows) => {
        if (controller.signal.aborted || rows === null) return;
        writeLocalMatchCache(matchKey, rows);
        setLocalMatchState({ key: matchKey, rows, scanning: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setLocalMatchState({ key: matchKey, rows: [], scanning: false });
      });
    return () => controller.abort();
  }, [matchKey, fen, games, library]);

  const localMatches = localMatchState.key === matchKey ? localMatchState.rows : [];
  const localScanning = localMatchState.key === matchKey ? localMatchState.scanning : true;

  const rankedModels = useMemo(() => {
    if (source === 'lichess') {
      return liveSource === 'lichess' && liveRows.length
        ? rankOpeningModels(liveRows, { color })
        : [];
    }
    const combined = [
      ...(liveSource === 'masters' ? liveRows : []),
      ...(matchedPreset ? matchedPreset.records : []),
      ...localMatches
    ];
    return combined.length ? rankOpeningModels(combined, { color }) : [];
  }, [source, liveSource, liveRows, matchedPreset, localMatches, color]);

  const searchPositionModels = async (targetFen = fen, targetSource = source) => {
    const validFen = normalizeFen(targetFen);
    if (!validFen) {
      setFenError('Enter a valid FEN position before searching.');
      setLiveNote('');
      return;
    }
    setFenError('');
    setLiveNote('');
    setLiveRows([]);
    setLiveSource('');
    const savedMastersCount = (matchedPreset?.records?.length || 0) + localMatches.length;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setLiveNote(targetSource === 'masters'
        ? (savedMastersCount
            ? `You are offline. Showing saved Masters models for ${activeOpeningLabel}.`
            : 'You are offline. Connect to the internet, then query Masters / OTB again.')
        : 'You are offline. Connect to the internet, then query Lichess 2000+ again.');
      return;
    }
    const token = (() => {
      try { return localStorage.getItem(STORAGE_KEYS.lichessToken)?.trim() || ''; } catch (_e) { return ''; }
    })();
    if (!token) {
      setLiveNote(targetSource === 'masters'
        ? (savedMastersCount
            ? `Showing saved Masters models for ${activeOpeningLabel}. Add an optional Lichess token in Settings → Accounts for live Explorer lookups.`
            : 'Lichess Explorer requires a free personal access token. Add an optional one in Settings → Accounts.')
        : 'Lichess Explorer requires a free personal access token. Add an optional one in Settings → Accounts, then query Lichess 2000+ again.');
      return;
    }
    setLoading(true);
    try {
      const endpoint = targetSource === 'lichess' ? 'lichess' : 'masters';
      const params = new URLSearchParams({
        fen: validFen,
        moves: '5',
        topGames: '15',
        recentGames: targetSource === 'lichess' ? '8' : '0'
      });
      if (targetSource === 'lichess') {
        params.set('ratings', '2000,2200,2500');
        params.set('speeds', 'blitz,rapid,classical');
      }
      const headers = { Accept: 'application/json', Authorization: `Bearer ${token}` };
      const response = await fetch(`https://explorer.lichess.org/${endpoint}?${params}`, { headers, credentials: 'omit' });
      if (!response.ok) throw new Error(`Explorer returned HTTP ${response.status}`);
      const data = await response.json();
      const rawGames = [...(data.topGames || []), ...(data.recentGames || [])];
      const normalized = rawGames.map((game) => ({
        white: game.white?.name || 'White',
        black: game.black?.name || 'Black',
        whiteRating: game.white?.rating,
        blackRating: game.black?.rating,
        title: targetSource === 'masters' ? 'GM' : 'Lichess 2000+',
        result: game.winner === 'white' ? '1-0' : game.winner === 'black' ? '0-1' : '1/2-1/2',
        year: game.year || '',
        sampleTitle: `${game.white?.name || 'White'} vs ${game.black?.name || 'Black'}`
      }));
      setLiveRows(normalized);
      setLiveSource(targetSource);
      setLiveNote(
        normalized.length
          ? `Live ${targetSource === 'lichess' ? 'Lichess 2000+' : 'Masters'} Explorer returned ${normalized.length} model games${data.opening?.name ? ` (${data.opening.eco || ''} ${data.opening.name})` : ''}.`
          : targetSource === 'masters'
            ? `No Masters games found for this position.${savedMastersCount ? ' Showing saved Masters models.' : ''}`
            : 'No Lichess 2000+ games found for this position.'
      );
    } catch (_error) {
      setLiveRows([]);
      setLiveSource('');
      setLiveNote(targetSource === 'masters'
        ? (savedMastersCount
            ? `Live Explorer is unavailable. Showing saved Masters models for ${activeOpeningLabel}.`
            : 'Live Explorer is unavailable. Try again later.')
        : 'Live Explorer is unavailable. Try again later.');
    } finally {
      setLoading(false);
    }
  };

  const handleBoardMove = (_move, nextFen) => {
    setFen(nextFen);
    setFenInput(nextFen);
    setActiveEco('');
    setLiveRows([]);
    setLiveSource('');
    setLiveNote('');
    setFenError('');
  };

  const applyFen = (event) => {
    event.preventDefault();
    const valid = normalizeFen(fenInput);
    if (!valid) {
      setFenError('Enter a valid FEN position.');
      setLiveNote('');
      return;
    }
    setFen(valid);
    setFenInput(valid);
    setActiveEco('');
    setFenError('');
    setLiveRows([]);
    setLiveSource('');
    setBoardRev((value) => value + 1);
    searchPositionModels(valid, source);
  };

  const selectPreset = (preset) => {
    setFen(preset.fen);
    setFenInput(preset.fen);
    setActiveEco(preset.eco);
    setLiveRows([]);
    setLiveSource('');
    setLiveNote('');
    setFenError('');
    setBoardRev((value) => value + 1);
  };

  const resetPosition = () => {
    setFen(START_FEN);
    setFenInput(START_FEN);
    setActiveEco('');
    setLiveRows([]);
    setLiveSource('');
    setLiveNote('');
    setFenError('');
    setBoardRev((value) => value + 1);
  };

  const go = (path) => navigateToPath(path, onNavigate);
  const openModel = (row) => {
    go(analysisPositionPath({
      fen,
      opening: activeOpeningLabel,
      eco: activeEcoLabel,
      title: `${row.title} ${row.player} · ${row.sampleTitle}`
    }));
  };

  const sourceSegments = [
    { id: 'masters', label: 'Masters / OTB', testId: 'models-source-masters' },
    { id: 'lichess', label: 'Lichess 2000+', testId: 'models-source-lichess' }
  ];

  const colorSegments = [
    { id: 'w', label: 'White Models', testId: 'models-color-w' },
    { id: 'b', label: 'Black Models', testId: 'models-color-b' }
  ];

  const sourceFilter = (
    <FilterBar
      segments={sourceSegments}
      activeSegment={source}
      onSegmentChange={(nextSource) => {
        setSource(nextSource);
        setLiveRows([]);
        setLiveSource('');
        setLiveNote('');
        searchPositionModels(fen, nextSource);
      }}
      segmentLabel="Database source"
    />
  );

  const content = (
    <>
      <div className="occ-hub-section-head">
        <div>
          <span className="eyebrow">GM Models</span>
          <h2>{activeEcoLabel ? `${activeEcoLabel} · ${activeOpeningLabel}` : activeOpeningLabel}</h2>
        </div>
        <span className="occ-model-eco-chip">{activeEcoLabel || 'Custom position'}</span>
      </div>

      <div className="occ-preset-row" role="group" aria-label="Popular opening positions">
        {CURATED_OPENING_MODELS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={matchedPreset?.id === preset.id ? 'primary compact' : 'secondary compact'}
            onClick={() => selectPreset(preset)}
          >
            {preset.eco} · {preset.opening}
          </button>
        ))}
      </div>

      <BoardWorkspace
        boardLabel="Opening position matrix board"
        railLabel="Ranked opening models"
        board={
          <>
            <BoardFrame className="occ-drill-board-frame">
              <Board
                key={`models-${boardRev}`}
                fen={fen}
                orientation={color}
                interactive
                onMove={handleBoardMove}
              />
            </BoardFrame>
            <form className="occ-fen-form" onSubmit={applyFen}>
              <label htmlFor="opening-models-fen" className="sr-only">Position FEN</label>
              <input
                id="opening-models-fen"
                type="text"
                value={fenInput}
                onChange={(event) => { setFenInput(event.target.value); setFenError(''); }}
                placeholder="Paste FEN or make moves on the board…"
                aria-invalid={fenError ? 'true' : undefined}
              />
              <button type="submit" className="secondary compact" disabled={loading}>
                <Search size={14} aria-hidden="true" /> {loading ? 'Searching…' : 'Search'}
              </button>
              <button type="button" className="ghost compact" onClick={resetPosition}>
                <RotateCcw size={14} aria-hidden="true" /> Reset
              </button>
            </form>
            {fenError && <p className="occ-model-error" role="alert">{fenError}</p>}
          </>
        }
        rail={
          <RailSection className="occ-drill-panel">
            <FilterBar
              segments={colorSegments}
              activeSegment={color}
              onSegmentChange={setColor}
              segmentLabel="Model color"
            >
              <button
                type="button"
                className="secondary compact"
                data-testid="models-search-btn"
                disabled={loading}
                onClick={() => searchPositionModels(fen, source)}
              >
                <Search size={14} aria-hidden="true" /> {loading ? 'Querying…' : 'Query Live DB'}
              </button>
            </FilterBar>

            {liveNote && <p className="occ-drill-sub" role="status">{liveNote}</p>}
            {localScanning && (
              <p className="occ-drill-sub" role="status" data-testid="opening-models-scanning">
                Scanning your saved games for this position…
              </p>
            )}

            {rankedModels.length > 0 ? (
              <div className="occ-models-list" data-testid="opening-models-list">
                {rankedModels.map((row, idx) => (
                  <button
                    type="button"
                    className="occ-model-row"
                    key={`${row.player}-${idx}`}
                    onClick={() => openModel(row)}
                    title={`Open ${row.player} model position in Analysis`}
                  >
                    <div className="occ-model-rank">#{idx + 1}</div>
                    <div className="occ-model-copy">
                      <strong>
                        <Trophy size={13} aria-hidden="true" /> {row.title} {row.player}
                      </strong>
                      <small>{row.sampleTitle}{row.year ? ` (${row.year})` : ''} · {row.rating} Elo</small>
                    </div>
                    <div className="occ-model-stats">
                      <strong>{row.scorePct}%</strong>
                      <small>{row.games} games ({row.wins}W-{row.draws}D-{row.losses}L)</small>
                    </div>
                  </button>
                ))}
              </div>
            ) : localScanning ? null : (
              <EmptyState
                icon={<Database size={20} aria-hidden="true" />}
                title={source === 'lichess' ? 'No live Lichess models loaded' : 'No opening models found'}
                description={source === 'lichess'
                  ? (liveNote.startsWith('You are offline.')
                      ? 'You are offline. Connect to the internet, then query Lichess 2000+ again.'
                      : liveNote.startsWith('Live Explorer is unavailable.')
                        ? 'Live Explorer is unavailable. Try again later, or switch to Masters / OTB for curated models.'
                        : lichessToken
                          ? 'No live Lichess 2000+ models are loaded for this position. Query the live database, or switch to Masters / OTB for curated models.'
                          : 'Add a free Lichess token in Settings and query the live database, or switch to Masters / OTB for curated models.')
                  : 'Pick a curated opening preset above or query the live database for this position.'}
                action={
                  <button type="button" className="primary compact" onClick={() => searchPositionModels(fen, source)} disabled={loading}>
                    {loading ? 'Querying…' : 'Query Live DB'}
                  </button>
                }
              />
            )}

            {onNavigate && (
              <div className="button-row">
                <button type="button" className="secondary compact" onClick={() => onNavigate('/gm-games')}>
                  Guess Moves from GM Games
                </button>
                <button type="button" className="ghost compact" onClick={() => onNavigate('/openings?tab=trainer')}>
                  Open Opening Trainer
                </button>
              </div>
            )}
          </RailSection>
        }
      />
    </>
  );

  if (embedded) {
    return (
      <section className="occ-hub-embedded occ-models-embedded" data-testid="opening-models-page">
        {sourceFilter}
        {content}
      </section>
    );
  }

  return (
    <BoardPageLayout
      className="occ-drill-page"
      testId="opening-models-page"
      eyebrow="Opening Models"
      title="Opening Models"
      actions={sourceFilter}
    >
      {content}
    </BoardPageLayout>
  );
}
