import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import {
  BookOpen, CheckCircle2, Flame, Globe, Lightbulb, Plus, RotateCcw, Search, Trash2, Upload
} from 'lucide-react';
import core from '@openchesscoach/core';
import { Board } from './Board.jsx';
import { BoardFrame } from './ui/Primitives.jsx';
import {
  STARTER_LISTUDY_DECKS,
  formatSrsInterval,
  listDeckCards,
  parseMultiChapterStudyPgn,
  readCustomListudyDecks,
  readListudyProgress,
  reviewSrsCard,
  saveCustomListudyDecks,
  saveListudyProgress,
  summarizeDeckSrs
} from '../state/listudy-srs.js';
import { formatMobileDeckSummary } from '../state/mobile-layout.js';

const ECO_VOLUMES = Object.freeze([
  { id: '', label: 'All ECO' },
  { id: 'A', label: 'A · Flank' },
  { id: 'B', label: 'B · Semi-Open' },
  { id: 'C', label: 'C · Open & French' },
  { id: 'D', label: 'D · Closed & Queen' },
  { id: 'E', label: 'E · Indian' }
]);

export function ListudyTrainer({ onDailyComplete, onProgressChange = null, startDueSignal = 0 }) {
  const [customDecks, setCustomDecks] = useState(readCustomListudyDecks);
  const [progress, setProgress] = useState(readListudyProgress);
  const [activeDeckId, setActiveDeckId] = useState(null);
  const [queue, setQueue] = useState([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [status, setStatus] = useState('idle'); // idle | wrong | hint | revealed | correct | done
  const [firstTry, setFirstTry] = useState(true);
  const [usedHint, setUsedHint] = useState(false);
  const [boardFen, setBoardFen] = useState('');
  const [boardRev, setBoardRev] = useState(0);
  const [lastInterval, setLastInterval] = useState('');
  const [sessionStats, setSessionStats] = useState({ right: 0, wrong: 0, streak: 0 });
  const [importOpen, setImportOpen] = useState(false);
  const [importTitle, setImportTitle] = useState('');
  const [importSide, setImportSide] = useState('w');
  const [importPgn, setImportPgn] = useState('');
  const [importError, setImportError] = useState('');
  const [sideFilter, setSideFilter] = useState('all'); // all | w | b
  const [deckQuery, setDeckQuery] = useState('');
  const [deckEco, setDeckEco] = useState('');
  const [deckLimit, setDeckLimit] = useState(8);
  const [ecoBrowserOpen, setEcoBrowserOpen] = useState(false);
  const [ecoQuery, setEcoQuery] = useState('');
  const [ecoVolume, setEcoVolume] = useState('');
  const [addedEcoKeys, setAddedEcoKeys] = useState({});

  const allDecks = useMemo(
    () => [...customDecks, ...STARTER_LISTUDY_DECKS],
    [customDecks]
  );

  const visibleDecks = useMemo(() => {
    const q = deckQuery.trim().toLowerCase();
    const vol = String(deckEco || '').trim().toUpperCase();
    return allDecks.filter((d) => {
      if (sideFilter !== 'all' && d.side !== sideFilter) return false;
      if (vol && !String(d.eco || '').toUpperCase().startsWith(vol)) return false;
      if (!q) return true;
      const chapterNames = (d.chapters || []).map((c) => c.name || '').join(' ');
      return `${d.title || ''} ${d.eco || ''} ${d.description || ''} ${chapterNames}`.toLowerCase().includes(q);
    });
  }, [allDecks, sideFilter, deckEco, deckQuery]);
  const whiteDeckCount = useMemo(() => allDecks.filter((d) => d.side === 'w').length, [allDecks]);
  const blackDeckCount = useMemo(() => allDecks.filter((d) => d.side === 'b').length, [allDecks]);
  useEffect(() => {
    setDeckLimit(8);
  }, [sideFilter, deckEco, deckQuery]);

  const ecoCatalog = useMemo(() => {
    const catalog = Array.isArray(core?.ECO_CATALOG) ? core.ECO_CATALOG : [];
    const q = ecoQuery.trim().toLowerCase();
    const volume = String(ecoVolume || '').trim().toUpperCase();
    const entries = [];
    let matched = 0;
    for (const row of catalog) {
      const eco = String(row?.[0] || '').trim();
      const name = String(row?.[1] || '').trim();
      const pgn = String(row?.[2] || '').trim();
      if (volume && !eco.toUpperCase().startsWith(volume)) continue;
      if (q && !`${eco} ${name} ${pgn}`.toLowerCase().includes(q)) continue;
      matched += 1;
      if (entries.length < 36) {
        entries.push({ eco, name, pgn, moves: pgn ? pgn.split(/\s+/) : [], fen: String(row?.[3] || '') });
      }
    }
    return { entries, total: catalog.length, matched };
  }, [ecoQuery, ecoVolume]);
  const ecoEntries = ecoBrowserOpen ? ecoCatalog.entries : [];
  const ecoMeta = { total: ecoCatalog.total, matched: ecoCatalog.matched, source: 'local-eco' }; const ecoLoading = false; const ecoError = '';

  const deckSummaries = useMemo(() => {
    const now = Date.now();
    const map = new Map();
    for (const deck of allDecks) {
      map.set(deck.id, summarizeDeckSrs(deck, progress, now));
    }
    return map;
  }, [allDecks, progress]);

  const totalDue = [...deckSummaries.values()].reduce((s, d) => s + d.due, 0);
  const totalMastered = [...deckSummaries.values()].reduce((s, d) => s + d.mastered, 0);
  const totalCards = [...deckSummaries.values()].reduce((s, d) => s + d.total, 0);

  const activeDeck = allDecks.find((d) => d.id === activeDeckId) || null;
  const currentCard = queue[queueIndex] || null;

  const startDeckDrill = (deck, onlyDue = true) => {
    const cards = listDeckCards(deck);
    const dueCards = onlyDue
      ? cards.filter((c) => !progress[c.cardId] || Number(progress[c.cardId].dueAt || 0) <= Date.now())
      : cards;
    const drillQueue = dueCards.length ? dueCards : cards;
    if (!drillQueue.length) return;
    setActiveDeckId(deck.id);
    setQueue(drillQueue);
    setQueueIndex(0);
    setBoardFen(drillQueue[0].fenBefore);
    setBoardRev((r) => r + 1);
    setStatus('idle');
    setFirstTry(true);
    setUsedHint(false);
    setLastInterval('');
    setSessionStats({ right: 0, wrong: 0, streak: 0 });
  };

  useEffect(() => {
    if (!startDueSignal) return;
    const now = Date.now();
    const nextDeck = allDecks.find((deck) => summarizeDeckSrs(deck, progress, now).due > 0);
    if (nextDeck) startDeckDrill(nextDeck, true);
  }, [startDueSignal]);

  const commitCardOutcome = (card, isCleanSuccess) => {
    const nextState = reviewSrsCard(progress[card.cardId], {
      correctFirstTry: isCleanSuccess,
      usedHint
    });
    const nextProgress = { ...progress, [card.cardId]: nextState };
    setProgress(nextProgress);
    saveListudyProgress(nextProgress);
    onProgressChange?.();
    setLastInterval(formatSrsInterval(nextState.intervalMs));
  };

  const handleBoardMove = (move, nextFen) => {
    if (!currentCard || status === 'correct' || status === 'revealed' || status === 'done') return;
    const playedUci = `${move.from}${move.to}${move.promotion || ''}`;
    const expectedClean = currentCard.expectedSan.replace(/[+#?!]+/g, '');
    const actualClean = String(move.san || '').replace(/[+#?!]+/g, '');
    const isMatch = playedUci === currentCard.expectedUci || actualClean === expectedClean;

    if (isMatch) {
      const clean = firstTry && !usedHint;
      commitCardOutcome(currentCard, clean);
      setBoardFen(nextFen || currentCard.fenAfter);
      setStatus('correct');
      setSessionStats((s) => ({
        right: s.right + 1,
        wrong: s.wrong,
        streak: clean ? s.streak + 1 : 0
      }));
    } else {
      setFirstTry(false);
      setStatus('wrong');
      setBoardRev((r) => r + 1);
      setSessionStats((s) => ({ ...s, wrong: s.wrong + 1, streak: 0 }));
    }
  };

  const revealMove = () => {
    if (!currentCard) return;
    setFirstTry(false);
    setUsedHint(true);
    commitCardOutcome(currentCard, false);
    setBoardFen(currentCard.fenAfter);
    setStatus('revealed');
    setSessionStats((s) => ({ ...s, wrong: s.wrong + 1, streak: 0 }));
  };

  const advanceCard = () => {
    const nextIdx = queueIndex + 1;
    if (nextIdx >= queue.length) {
      setStatus('done');
      onDailyComplete?.();
      return;
    }
    const nextCard = queue[nextIdx];
    setQueueIndex(nextIdx);
    setBoardFen(nextCard.fenBefore);
    setBoardRev((r) => r + 1);
    setStatus('idle');
    setFirstTry(true);
    setUsedHint(false);
    setLastInterval('');
  };

  const handleImportStudy = (event) => {
    event.preventDefault();
    setImportError('');
    const parsed = parseMultiChapterStudyPgn(importPgn, {
      title: importTitle.trim() || 'Custom PGN Study',
      side: importSide
    });
    if (!parsed) {
      setImportError('Could not parse valid chess moves from that PGN. Check the notation and try again.');
      return;
    }
    const next = [parsed, ...customDecks];
    setCustomDecks(next);
    saveCustomListudyDecks(next);
    onProgressChange?.();
    setImportOpen(false);
    setImportTitle('');
    setImportPgn('');
  };

  const importEcoLine = (entry, side) => {
    if (!entry?.pgn) return;
    const studyPgn = `[Event "${entry.name}"]\n${entry.pgn}`;
    const parsed = parseMultiChapterStudyPgn(studyPgn, {
      title: `${entry.name} (${entry.eco})`,
      side
    });
    if (!parsed) return;
    const enriched = {
      ...parsed,
      eco: entry.eco || 'ECO',
      description: `Imported from Lichess ECO (${entry.eco}): ${entry.pgn}`
    };
    const next = [enriched, ...customDecks];
    setCustomDecks(next);
    saveCustomListudyDecks(next);
    onProgressChange?.();
    setAddedEcoKeys((prev) => ({
      ...prev,
      [`${entry.eco}-${entry.name}-${side}`]: true
    }));
  };

  const deleteCustomDeck = (deckId) => {
    const next = customDecks.filter((d) => d.id !== deckId);
    setCustomDecks(next);
    saveCustomListudyDecks(next);
    onProgressChange?.();
    if (activeDeckId === deckId) {
      setActiveDeckId(null);
      setQueue([]);
    }
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setImportPgn(text);
      if (!importTitle.trim()) setImportTitle(file.name.replace(/\.pgn$/i, ''));
      setImportError('');
    } catch (_error) {
      setImportError('Could not read that PGN file.');
    }
    event.target.value = '';
  };

  if (activeDeck && currentCard && status !== 'done') {
    const cardState = progress[currentCard.cardId];
    const boxNum = cardState ? Number(cardState.box) : 0;
    const movesPlayedBefore = currentCard.chapterMoves
      .slice(0, currentCard.ply)
      .map((m, i) => (i % 2 === 0 ? `${Math.floor(i / 2) + 1}.${m.san}` : m.san))
      .join(' ');

    return (
      <section className="listudy-drill" data-testid="listudy-drill-stage">
        <div className="listudy-drill-top">
          <button
            type="button"
            className="secondary compact"
            onClick={() => { setActiveDeckId(null); setQueue([]); }}
          >
            ← All Studies
          </button>
          <div className="listudy-drill-progress">
            <strong>{activeDeck.title}</strong>
            <span>{currentCard.chapterName} · Card {queueIndex + 1} / {queue.length}</span>
          </div>
          <div className="listudy-drill-kpis">
            <span><Flame size={14} aria-hidden="true" /> {sessionStats.streak} streak</span>
            <span>Box {boxNum}/5</span>
          </div>
        </div>

        <div className="listudy-drill-body">
          <BoardFrame className="listudy-board-col">
            <Board
              fen={boardFen || currentCard.fenBefore}
              orientation={currentCard.side}
              resetKey={boardRev}
              bestMove={status === 'hint' || status === 'revealed' ? currentCard.expectedUci : null}
              onMove={status === 'correct' || status === 'revealed' ? undefined : handleBoardMove}
            />
          </BoardFrame>

          <div className="listudy-coach-col">
            <span className="eyebrow">
              Listudy Spaced Repetition · Move {currentCard.moveNumber}{currentCard.side === 'w' ? '.' : '...'} ({currentCard.side === 'w' ? 'White' : 'Black'})
            </span>

            {movesPlayedBefore && (
              <p className="listudy-line-pgn">{movesPlayedBefore}</p>
            )}

            <h2 className={`listudy-status-heading is-${status}`}>
              {status === 'correct'
                ? `Correct — ${currentCard.expectedSan}!`
                : status === 'revealed'
                  ? `Repertoire move: ${currentCard.expectedSan}`
                  : status === 'wrong'
                    ? 'Not your study move — try again'
                    : status === 'hint'
                      ? `Hint: move the piece from ${currentCard.from.toUpperCase()}`
                      : `Play your ${currentCard.side === 'w' ? 'White' : 'Black'} repertoire move`}
            </h2>

            {(status === 'correct' || status === 'revealed') && currentCard.comment && (
              <p className="listudy-move-comment">{currentCard.comment}</p>
            )}

            {lastInterval && (status === 'correct' || status === 'revealed') && (
              <p className="listudy-interval-note">
                <CheckCircle2 size={15} aria-hidden="true" /> Scheduled in <strong>{lastInterval}</strong> (Leitner Box {progress[currentCard.cardId]?.box ?? 0})
              </p>
            )}

            <div className="listudy-drill-actions">
              {(status === 'idle' || status === 'wrong' || status === 'hint') && (
                <>
                  <button
                    type="button"
                    className="secondary compact"
                    onClick={() => { setUsedHint(true); setStatus('hint'); }}
                  >
                    <Lightbulb size={14} aria-hidden="true" /> Show Hint Arrow
                  </button>
                  <button type="button" className="ghost compact" onClick={revealMove}>
                    Reveal Move
                  </button>
                </>
              )}
              {(status === 'correct' || status === 'revealed') && (
                <button
                  type="button"
                  className="primary compact"
                  data-testid="listudy-next-card"
                  onClick={advanceCard}
                >
                  {queueIndex + 1 >= queue.length ? 'Finish Session' : 'Next Position →'}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (activeDeck && status === 'done') {
    const accuracy = sessionStats.right + sessionStats.wrong > 0
      ? Math.round((sessionStats.right / (sessionStats.right + sessionStats.wrong)) * 100)
      : 100;
    return (
      <section className="listudy-complete panel" data-testid="listudy-session-complete">
        <span className="eyebrow">Spaced Repetition Complete</span>
        <h2>{activeDeck.title}</h2>
        <p>You drilled {queue.length} repertoire positions with <strong>{accuracy}%</strong> recall accuracy. Easy cards now wait longer; missed moves return soon.</p>
        <div className="button-row">
          <button type="button" className="primary compact" onClick={() => startDeckDrill(activeDeck, false)}>
            <RotateCcw size={14} aria-hidden="true" /> Drill Full Deck Again
          </button>
          <button type="button" className="secondary compact" onClick={() => { setActiveDeckId(null); setQueue([]); setStatus('idle'); }}>
            Back to Studies
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="listudy-hub" data-testid="listudy-trainer">
      <div className="listudy-mobile-bar" data-testid="listudy-mobile-bar">
        <span className="listudy-mobile-summary">
          {formatMobileDeckSummary({ due: totalDue, mastered: totalMastered, total: totalCards })}
        </span>
        <div className="button-row">
          <button
            type="button"
            className="secondary compact"
            onClick={() => setEcoBrowserOpen((open) => !open)}
          >
            <Globe size={14} aria-hidden="true" /> ECO DB
          </button>
          <button
            type="button"
            className="primary compact"
            onClick={() => setImportOpen((open) => !open)}
          >
            <Plus size={14} aria-hidden="true" /> Import
          </button>
        </div>
      </div>

      <div className="listudy-hub-header is-compact-bar">
        <div className="listudy-hub-title">
          <h2>Spaced repetition decks</h2>
          <span>{allDecks.length} built-in &amp; saved decks · Leitner + SM-2 recall up to 21 days</span>
        </div>
        <div className="listudy-hub-stats">
          <div>
            <strong>{totalDue}</strong>
            <span>Due now</span>
          </div>
          <div>
            <strong>{totalMastered}</strong>
            <span>Mastered</span>
          </div>
          <div>
            <strong>{totalCards}</strong>
            <span>Total cards</span>
          </div>
          <button
            type="button"
            className={ecoBrowserOpen ? 'primary compact' : 'secondary compact'}
            data-testid="listudy-open-eco-db"
            onClick={() => setEcoBrowserOpen((open) => !open)}
          >
            <Globe size={14} aria-hidden="true" /> {ecoBrowserOpen ? 'Hide ECO DB' : 'Browse ECO DB'}
          </button>
          <button
            type="button"
            className="primary compact"
            data-testid="listudy-open-import"
            onClick={() => setImportOpen((open) => !open)}
          >
            <Plus size={14} aria-hidden="true" /> Import PGN Study
          </button>
        </div>
      </div>

      {ecoBrowserOpen && (
        <section className="panel eco-db-browser" data-testid="eco-db-browser" aria-label="Online ECO Opening Database">
          <div className="eco-db-head">
            <div>
              <h3>Online ECO Opening Catalog</h3>
              <span className="eyebrow">
                {ecoMeta.total > 0
                  ? `${ecoMeta.matched.toLocaleString()} matches · ${ecoMeta.total.toLocaleString()} named lines (ECO A00–E99)`
                  : 'ECO A00–E99'}
              </span>
            </div>
            <button
              type="button"
              className="ghost compact"
              onClick={() => setEcoBrowserOpen(false)}
            >
              Close
            </button>
          </div>

          <div className="eco-db-controls">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              data-testid="eco-db-search"
              value={ecoQuery}
              onChange={(e) => setEcoQuery(e.target.value)}
              placeholder="Search opening name, ECO code, or moves (e.g. Sicilian Najdorf, B90, London, King's Indian)..."
              aria-label="Search ECO opening catalog"
            />
          </div>

          <div className="eco-db-vol-row" role="group" aria-label="Filter by ECO volume">
            {ECO_VOLUMES.map((vol) => (
              <button
                key={vol.id || 'all'}
                type="button"
                className={ecoVolume === vol.id ? 'primary compact' : 'secondary compact'}
                aria-pressed={ecoVolume === vol.id}
                onClick={() => setEcoVolume(vol.id)}
              >
                {vol.label}
              </button>
            ))}
          </div>

          {ecoError && <p className="error" role="alert">{ecoError}</p>}

          {ecoLoading ? (
            <p className="eco-db-pgn">Searching ECO database…</p>
          ) : ecoEntries.length === 0 ? (
            <p className="eco-db-pgn">No opening lines matched that query. Try another opening name or ECO volume.</p>
          ) : (
            <div className="eco-db-results" data-testid="eco-db-results">
              {ecoEntries.map((entry) => {
                const whiteAdded = Boolean(addedEcoKeys[`${entry.eco}-${entry.name}-w`]);
                const blackAdded = Boolean(addedEcoKeys[`${entry.eco}-${entry.name}-b`]);
                return (
                  <article className="eco-db-card" key={`${entry.eco}-${entry.name}-${entry.pgn}`}>
                    <div>
                      <div className="eco-db-card-top">
                        <strong>{entry.name}</strong>
                        <span className="opening-side-tag">{entry.eco}</span>
                      </div>
                      <p className="eco-db-pgn">{entry.pgn}</p>
                    </div>
                    <div className="eco-db-actions">
                      <button
                        type="button"
                        className={whiteAdded ? 'primary compact' : 'secondary compact'}
                        data-testid={`eco-add-white-${entry.eco}`}
                        onClick={() => importEcoLine(entry, 'w')}
                      >
                        {whiteAdded ? 'Added (White)' : '+ White Deck'}
                      </button>
                      <button
                        type="button"
                        className={blackAdded ? 'primary compact' : 'secondary compact'}
                        data-testid={`eco-add-black-${entry.eco}`}
                        onClick={() => importEcoLine(entry, 'b')}
                      >
                        {blackAdded ? 'Added (Black)' : '+ Black Deck'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {importOpen && (
        <form className="listudy-import panel" onSubmit={handleImportStudy} data-testid="listudy-import-form">
          <div className="listudy-import-head">
            <h3>Import Multi-Chapter PGN Study</h3>
            <label className="secondary compact listudy-upload-btn">
              <Upload size={14} aria-hidden="true" /> Load .pgn file
              <input type="file" accept=".pgn,text/plain" onChange={handleFileUpload} hidden />
            </label>
          </div>
          <div className="listudy-import-row">
            <label>
              Study title
              <input
                type="text"
                value={importTitle}
                onChange={(e) => setImportTitle(e.target.value)}
                placeholder="e.g. Vienna Gambit Repertoire"
              />
            </label>
            <label>
              Train as
              <select value={importSide} onChange={(e) => setImportSide(e.target.value)}>
                <option value="w">White</option>
                <option value="b">Black</option>
              </select>
            </label>
          </div>
          <label>
            PGN chapters (paste one or more [Event "..."] chapters with optional {'{comments}'})
            <textarea
              rows={5}
              value={importPgn}
              onChange={(e) => setImportPgn(e.target.value)}
              placeholder={'[Event "Chapter 1"]\n1. e4 e5 2. Nc3 Nf6 3. f4 {Vienna Gambit thrust!}'}
            />
          </label>
          {importError && <p className="error" role="alert">{importError}</p>}
          <div className="button-row">
            <button type="submit" className="primary compact">Create SRS Study Deck</button>
            <button type="button" className="secondary compact" onClick={() => setImportOpen(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="listudy-side-filters">
        <div className="listudy-side-pills" role="group" aria-label="Filter decks by color">
          <button
            type="button"
            className={sideFilter === 'all' ? 'primary compact' : 'secondary compact'}
            aria-pressed={sideFilter === 'all'}
            onClick={() => setSideFilter('all')}
          >
            All Repertoires ({allDecks.length})
          </button>
          <button
            type="button"
            className={sideFilter === 'w' ? 'primary compact' : 'secondary compact'}
            aria-pressed={sideFilter === 'w'}
            onClick={() => setSideFilter('w')}
          >
            White ({whiteDeckCount})
          </button>
          <button
            type="button"
            className={sideFilter === 'b' ? 'primary compact' : 'secondary compact'}
            aria-pressed={sideFilter === 'b'}
            onClick={() => setSideFilter('b')}
          >
            Black ({blackDeckCount})
          </button>
        </div>
        <div className="listudy-filter-tools">
          <label className="listudy-deck-search" aria-label="Search repertoire decks">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              data-testid="listudy-deck-search"
              value={deckQuery}
              onChange={(event) => setDeckQuery(event.target.value)}
              placeholder="Search opening, ECO, or variation…"
            />
          </label>
          <div className="listudy-eco-pills" role="group" aria-label="Filter decks by ECO volume">
            {ECO_VOLUMES.map((vol) => (
              <button
                key={vol.id || 'all'}
                type="button"
                className={deckEco === vol.id ? 'primary compact' : 'secondary compact'}
                aria-pressed={deckEco === vol.id}
                onClick={() => setDeckEco(vol.id)}
              >
                {vol.id || 'All'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {visibleDecks.length === 0 ? (
        <div className="panel listudy-empty-filter">
          <p>No repertoire decks match that filter.</p>
          <button
            type="button"
            className="secondary compact"
            onClick={() => { setSideFilter('all'); setDeckEco(''); setDeckQuery(''); }}
          >
            Reset filters
          </button>
        </div>
      ) : null}

      <div className="listudy-deck-grid">
        {visibleDecks.slice(0, deckLimit).map((deck) => {
          const summary = deckSummaries.get(deck.id) || { total: 0, due: 0, mastered: 0, masteryPct: 0, boxes: [0, 0, 0, 0, 0, 0] };
          return (
            <article className="panel listudy-deck-card" key={deck.id} data-testid={`listudy-deck-${deck.id}`}>
              <div className="listudy-deck-meta">
                <span className={`opening-side-tag is-${deck.side}`}>
                  {deck.side === 'w' ? 'White' : 'Black'} · {deck.eco}
                </span>
                <span className="listudy-due-count">
                  {summary.due > 0 ? `${summary.due} due` : 'All caught up'}
                </span>
              </div>

              <h3>{deck.title}</h3>
              <p>{deck.description}</p>

              <div className="listudy-boxes-strip" aria-label={`Leitner box distribution for ${deck.title}`}>
                {summary.boxes.map((count, boxIdx) => (
                  <div className="listudy-box-col" key={boxIdx} title={`Box ${boxIdx}: ${count} cards`}>
                    <span
                      className={`listudy-box-fill is-b${boxIdx}`}
                      style={{ height: `${summary.total ? Math.max(count ? 18 : 4, Math.round((count / summary.total) * 100)) : 4}%` }}
                    />
                    <small>B{boxIdx}</small>
                  </div>
                ))}
              </div>

              <div className="listudy-deck-foot">
                <span><BookOpen size={13} aria-hidden="true" /> {deck.chapters.length} chapter{deck.chapters.length === 1 ? '' : 's'} · {summary.masteryPct}% mastered</span>
                <div className="listudy-deck-btns">
                  {deck.custom && (
                    <button
                      type="button"
                      className="ghost compact"
                      aria-label={`Delete ${deck.title}`}
                      onClick={() => deleteCustomDeck(deck.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    className="primary compact"
                    data-testid={`start-listudy-${deck.id}`}
                    onClick={() => startDeckDrill(deck, true)}
                  >
                    {summary.due > 0 ? `Drill (${summary.due})` : 'Practice All'}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {visibleDecks.length > deckLimit ? (
        <div className="listudy-deck-more button-row">
          <button
            type="button"
            className="secondary compact"
            data-testid="listudy-show-more-decks"
            onClick={() => setDeckLimit((limit) => limit + 8)}
          >
            Show more decks ({Math.min(visibleDecks.length, deckLimit + 8)} of {visibleDecks.length})
          </button>
        </div>
      ) : null}
    </section>
  );
}
