import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  BookOpen, FlipVertical, RotateCcw, Shuffle, Sparkles
} from 'lucide-react';
import { Board } from './Board.jsx';
import { requestBotMove } from '../api/client.js';
import { ENDGAME_CATEGORIES, ENDGAME_TRAINER_BANK, STARTER_CONVERSION_SET } from '../data/endgame-bank.js';
import { ENDGAME_STUDY_GAMES } from '../data/advanced-drills-bank.js';
import { computeEndgameTypeStats } from '../utils/drill-engines.js';
import { formatSourceAttribution } from '../utils/player-copy.js';
import { START_FEN } from '../state/library.js';
import { ConversionTrainer } from './hubs/ConversionTrainer.jsx';
import { EndgameDrills } from './hubs/EndgameDrills.jsx';
import { useUrlTab } from './hubs/useUrlTab.js';
import { ExplainMoreButton } from './ui/ExplainMoreButton.jsx';
import { VideoLessonBand } from './EmbeddedVideoLesson.jsx';
import { BentoCard, BoardFrame, BoardPageLayout, BoardWorkspace, EmptyState, FilterBar, MetricTile, RailSection } from './ui/Primitives.jsx';
import './hubs/hubs.css';

const MAIA_LEVELS = [
  { id: 'maia_1100', elo: 1100, label: 'Maia 1100' },
  { id: 'maia_1300', elo: 1300, label: 'Maia 1300' },
  { id: 'maia_1500', elo: 1500, label: 'Maia 1500' },
  { id: 'maia_1700', elo: 1700, label: 'Maia 1700' },
  { id: 'maia_1900', elo: 1900, label: 'Maia 1900' }
];

function endgameResultLabel(chess) {
  if (chess.isCheckmate()) return chess.turn() === 'w' ? 'Checkmate — Black wins' : 'Checkmate — White wins';
  if (chess.isStalemate()) return 'Stalemate — Draw';
  if (chess.isInsufficientMaterial()) return 'Insufficient material — Draw';
  if (chess.isThreefoldRepetition()) return 'Threefold repetition — Draw';
  if (chess.isDraw()) return 'Draw';
  return '';
}

function studySide(fen) {
  return String(fen || '').split(' ')[1] === 'b' ? 'b' : 'w';
}

export function EndgameHub({
  library,
  progress,
  ratingView,
  aiSettings,
  onAIFeatureRequest,
  onOpenSettings,
  onAttempt,
  onPuzzleComplete,
  onAnalysePuzzle,
  onWoodpeckerCycle,
  onReview
}) {
  const [rawTab, setTab] = useUrlTab(['classic', 'maia', 'conversion', 'drills', 'stats'], 'classic');
  const tab = rawTab === 'stats' ? 'classic' : rawTab;
  const [catFilter, setCatFilter] = useState('all');
  const [maiaLevel, setMaiaLevel] = useState(MAIA_LEVELS[3]);
  const [selectedStudyId, setSelectedStudyId] = useState(ENDGAME_STUDY_GAMES[0]?.id || '');
  const [randomStudy, setRandomStudy] = useState(null);

  const filteredStudies = useMemo(() => {
    if (catFilter === 'all') return ENDGAME_STUDY_GAMES;
    return ENDGAME_STUDY_GAMES.filter((item) => (item.category || item.type) === catFilter);
  }, [catFilter]);

  const activeStudy = useMemo(
    () => randomStudy || filteredStudies.find((study) => study.id === selectedStudyId) || filteredStudies[0] || ENDGAME_STUDY_GAMES[0],
    [randomStudy, filteredStudies, selectedStudyId]
  );

  const [fen, setFen] = useState(() => activeStudy?.fen || START_FEN);
  const [orientation, setOrientation] = useState(() => studySide(activeStudy?.fen));
  const [moveHistory, setMoveHistory] = useState([]);
  const [thinking, setThinking] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [gameOverText, setGameOverText] = useState('');
  const [boardRev, setBoardRev] = useState(0);
  const abortRef = useRef(null);

  const typeStats = useMemo(
    () => computeEndgameTypeStats(ENDGAME_TRAINER_BANK, progress?.solved || {}, STARTER_CONVERSION_SET),
    [progress?.solved]
  );

  useEffect(() => () => { abortRef.current?.abort(); }, []);

  useEffect(() => {
    if (!activeStudy) return;
    abortRef.current?.abort();
    setFen(activeStudy.fen);
    setOrientation(studySide(activeStudy.fen));
    setMoveHistory([]);
    setThinking(false);
    setStatusNote(`Your turn (${studySide(activeStudy.fen) === 'b' ? 'Black' : 'White'}) against ${maiaLevel.label}. ${activeStudy.goal || activeStudy.keyIdea || ''}`);
    setGameOverText('');
    setBoardRev((value) => value + 1);
  }, [activeStudy?.id]);

  useEffect(() => {
    if (!activeStudy) return;
    setStatusNote((previous) => {
      if (gameOverText) return previous;
      const side = studySide(activeStudy.fen) === 'b' ? 'Black' : 'White';
      const base = moveHistory.length
        ? `Playing ${activeStudy.title} vs ${maiaLevel.label}.`
        : `Your turn (${side}) against ${maiaLevel.label}.`;
      return `${base} ${activeStudy.goal || activeStudy.keyIdea || ''}`;
    });
  }, [maiaLevel.id]);

  const loadPosition = (study) => {
    abortRef.current?.abort();
    setRandomStudy(null);
    setSelectedStudyId(study.id);
    setFen(study.fen);
    setOrientation(studySide(study.fen));
    setMoveHistory([]);
    setThinking(false);
    setStatusNote(`Playing ${study.title} vs ${maiaLevel.label}. ${study.goal || study.keyIdea || ''}`);
    setGameOverText('');
    setBoardRev((value) => value + 1);
  };

  const loadRandomEndgame = () => {
    const pool = [
      ...ENDGAME_STUDY_GAMES,
      ...ENDGAME_TRAINER_BANK.map((item) => ({
        id: item.puzzleKey,
        title: formatSourceAttribution(item.source.replace(/^Endgame Trainer ·\s*/i, '')).label,
        category: item.category || 'pawn',
        goal: 'Find the best move in this endgame position.',
        fen: item.prevFen,
        players: `Endgame Bank · ${item.rating || 1400}`
      }))
    ];
    const filtered = catFilter === 'all' ? pool : pool.filter((item) => (item.category || item.type) === catFilter);
    const list = filtered.length ? filtered : pool;
    const pick = list[Math.floor(Math.random() * list.length)];
    if (!pick) return;
    abortRef.current?.abort();
    setRandomStudy(pick);
    setSelectedStudyId(pick.id);
    setFen(pick.fen);
    setOrientation(studySide(pick.fen));
    setMoveHistory([]);
    setThinking(false);
    setStatusNote(`Random endgame: ${pick.title}. ${pick.goal || pick.keyIdea || ''}`);
    setGameOverText('');
    setBoardRev((value) => value + 1);
  };

  const handlePlayerMove = async (move, nextFen) => {
    if (thinking || gameOverText) return;
    setFen(nextFen);
    setMoveHistory((previous) => [...previous, move.san]);
    const chess = new Chess(nextFen);
    const endLabel = endgameResultLabel(chess);
    if (endLabel) {
      setGameOverText(endLabel);
      setStatusNote(endLabel);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setThinking(true);
    setStatusNote(`${maiaLevel.label} is thinking…`);

    try {
      const reply = await requestBotMove(
        { fen: nextFen, personaId: maiaLevel.id, targetElo: maiaLevel.elo },
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;
      const rawMove = reply?.move;
      const uci = String(
        typeof rawMove === 'string' ? rawMove : (rawMove?.uci || reply?.bestMoveUci || '')
      ).trim();
      let played = null;
      if (/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(uci)) {
        try {
          played = chess.move({
            from: uci.slice(0, 2),
            to: uci.slice(2, 4),
            ...(uci[4] ? { promotion: uci[4].toLowerCase() } : {})
          });
        } catch (_error) {
          played = null;
        }
      }
      if (!played) {
        const legal = chess.moves({ verbose: true });
        if (legal.length) played = chess.move(legal[0]);
      }
      if (played) {
        setFen(chess.fen());
        setMoveHistory((previous) => [...previous, played.san]);
        const end = endgameResultLabel(chess);
        if (end) {
          setGameOverText(end);
          setStatusNote(end);
        } else {
          setStatusNote(`${maiaLevel.label} played ${played.san}. Your turn.`);
        }
      }
    } catch (error) {
      if (error?.name !== 'AbortError') {
        const legal = chess.moves({ verbose: true });
        if (legal.length) {
          const fallbackMove = chess.move(legal[0]);
          setFen(chess.fen());
          setMoveHistory((previous) => [...previous, fallbackMove.san]);
          setStatusNote(`${maiaLevel.label} played ${fallbackMove.san}. Your turn.`);
        }
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setThinking(false);
      }
    }
  };

  const workspaceTabs = [
    { id: 'classic', label: 'Classic Endgames', testId: 'endgame-tab-classic' },
    { id: 'maia', label: 'Play vs Maia', testId: 'endgame-tab-maia' },
    { id: 'conversion', label: 'Conversion', testId: 'endgame-tab-conversion' },
    { id: 'drills', label: 'Endgame Drills', testId: 'endgame-tab-drills' }
  ];

  const categorySegments = ENDGAME_CATEGORIES.map((category) => ({
    id: category.id,
    label: category.label
  }));

  const studyList = (
    <RailSection
      divided
      compact
      eyebrow={<><BookOpen size={13} aria-hidden="true" /> Study Endgames</>}
      title="Classical positions"
      meta={`${filteredStudies.length} classics`}
    >
      <FilterBar
        segments={categorySegments}
        activeSegment={catFilter}
        onSegmentChange={setCatFilter}
        segmentLabel="Filter endgame type"
      />
      {filteredStudies.length > 0 ? (
        <div className="occ-study-list">
          {filteredStudies.map((study) => (
            <button
              key={study.id}
              type="button"
              data-testid={`endgame-study-${study.id}`}
              className={`occ-study-item${activeStudy?.id === study.id ? ' is-active' : ''}`}
              onClick={() => loadPosition(study)}
            >
              <div className="occ-study-item-top">
                <span className="occ-mono-accent">{String(study.category || study.type || 'endgame').toUpperCase()}</span>
                <small>{study.players || study.source || 'Classic Study'}</small>
              </div>
              <strong>{study.title}</strong>
              <small>{study.goal}</small>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState
          compact
          icon={BookOpen}
          title="No studies in this category"
          description="Switch back to All to browse every classical endgame study."
          actions={
            <button type="button" className="secondary compact" onClick={() => setCatFilter('all')}>
              Show all studies
            </button>
          }
        />
      )}
    </RailSection>
  );

  return (
    <BoardPageLayout
      className="occ-drill-page"
      testId="endgame-hub-page"
      eyebrow="Endgames"
      title="Endgames Hub"
      actions={
        <FilterBar
          segments={workspaceTabs}
          activeSegment={tab}
          onSegmentChange={setTab}
          segmentLabel="Endgames workspace tabs"
        />
      }
    >
      <span className="occ-hub-scroll-hint">Swipe tabs →</span>

      {tab === 'classic' && (
        <>
          <BoardWorkspace
            testId="endgame-classic-arena"
            boardLabel="Classic endgame study board"
            railLabel="Classic endgame study list"
            board={
              <BoardFrame className="occ-drill-board-frame">
                <Board
                  key={`eg-classic-${boardRev}`}
                  fen={activeStudy?.fen || START_FEN}
                  orientation={activeStudy?.orientation === 'b' ? 'b' : studySide(activeStudy?.fen)}
                  interactive={false}
                />
              </BoardFrame>
            }
            rail={
              <>
                <RailSection
                  compact
                  eyebrow={<><Sparkles size={13} aria-hidden="true" /> Classic Endgames</>}
                  title={activeStudy?.title || 'Classic Endgame'}
                  meta={activeStudy?.players || 'Classic Study'}
                >
                  <p className="occ-drill-note">{activeStudy?.goal || activeStudy?.keyIdea || 'Study the key technique, then test it against Maia.'}</p>
                  <div className="button-row">
                    <button
                      type="button"
                      className="primary compact"
                      data-testid="endgame-classic-play-maia"
                      onClick={() => {
                        if (activeStudy) loadPosition(activeStudy);
                        setTab('maia');
                      }}
                    >
                      Play vs Maia
                    </button>
                    <button type="button" className="secondary compact" data-testid="endgame-classic-random" onClick={loadRandomEndgame}>
                      <Shuffle size={14} aria-hidden="true" /> Random Endgame
                    </button>
                  </div>
                </RailSection>
                {studyList}
              </>
            }
          />

          {activeStudy?.id && (
            <VideoLessonBand
              placement={`endgame:${activeStudy.id}`}
              eyebrow="Video lesson"
              title="Watch this technique"
            />
          )}

          <section className="occ-hub-section" data-testid="endgame-stats-grid">
            <div className="occ-hub-section-head">
              <div>
                <span className="eyebrow">Category Statistics</span>
                <h2>Endgame mastery by type</h2>
              </div>
              <small>{typeStats.reduce((sum, stat) => sum + stat.solved, 0)} solved across {typeStats.reduce((sum, stat) => sum + stat.total, 0)} positions</small>
            </div>
            <div className="occ-endgame-stats-grid">
              {typeStats.map((stat) => (
                <BentoCard
                  key={stat.id}
                  compact
                  className="occ-endgame-stat-card"
                  title={stat.label}
                  meta={`${stat.masteryPct}%`}
                  footer={
                    <div className="button-row">
                      <button
                        type="button"
                        className="secondary compact"
                        onClick={() => {
                          setCatFilter(stat.id === 'conversion' ? 'all' : stat.id);
                          setTab('maia');
                        }}
                      >
                        Practice vs Maia
                      </button>
                      <button
                        type="button"
                        className="ghost compact"
                        onClick={() => setTab('drills')}
                      >
                        Open drills
                      </button>
                    </div>
                  }
                >
                  <div className="occ-bar-track" role="progressbar" aria-valuenow={stat.masteryPct} aria-valuemin={0} aria-valuemax={100}>
                    <i style={{ width: `${Math.max(4, stat.masteryPct)}%` }} />
                  </div>
                  <div className="occ-metric-grid">
                    <MetricTile inset label="Solved" value={`${stat.solved} / ${stat.total}`} />
                    <MetricTile inset label="Avg rating" value={stat.avgRating} />
                  </div>
                </BentoCard>
              ))}
            </div>
          </section>
        </>
      )}

      {tab === 'maia' && (
        <BoardWorkspace
          testId="endgame-maia-arena"
          boardLabel="Endgame sparring board"
          railLabel="Endgame sparring controls and study list"
          board={
            <BoardFrame className="occ-drill-board-frame">
              <Board
                key={`eg-maia-${boardRev}`}
                fen={fen}
                orientation={orientation}
                interactive={!thinking && !gameOverText}
                onMove={thinking || gameOverText ? undefined : handlePlayerMove}
              />
            </BoardFrame>
          }
          rail={
            <>
              <RailSection
                compact
                eyebrow={<><Sparkles size={13} aria-hidden="true" /> Play vs Maia</>}
                title={activeStudy?.title || 'Endgame Practice'}
                meta={maiaLevel.label}
              >
                <p className="occ-drill-note" data-testid="endgame-maia-status">{statusNote}</p>

                <div className="occ-field-row">
                  <label htmlFor="endgame-maia-elo">Maia strength</label>
                  <select
                    id="endgame-maia-elo"
                    data-testid="endgame-maia-select"
                    value={maiaLevel.id}
                    onChange={(event) => {
                      const next = MAIA_LEVELS.find((level) => level.id === event.target.value) || MAIA_LEVELS[3];
                      setMaiaLevel(next);
                    }}
                  >
                    {MAIA_LEVELS.map((level) => (
                      <option key={level.id} value={level.id}>{level.label}</option>
                    ))}
                  </select>
                </div>

                <div className="button-row">
                  <button type="button" className="primary compact" data-testid="endgame-random-btn" onClick={loadRandomEndgame}>
                    <Shuffle size={14} aria-hidden="true" /> Random Endgame
                  </button>
                  <button
                    type="button"
                    className="secondary compact"
                    onClick={() => activeStudy && loadPosition(activeStudy)}
                  >
                    <RotateCcw size={14} aria-hidden="true" /> Reset
                  </button>
                  <button
                    type="button"
                    className="ghost compact"
                    onClick={() => setOrientation((previous) => (previous === 'w' ? 'b' : 'w'))}
                  >
                    <FlipVertical size={14} aria-hidden="true" /> Flip
                  </button>
                </div>

                {gameOverText && (
                  <>
                    <div className="occ-result-banner is-good" role="status">
                      <strong>{gameOverText}</strong>
                    </div>
                    <div className="button-row">
                      <ExplainMoreButton
                        compact
                        aiSettings={aiSettings}
                        testId="explain-more-endgame"
                        sheetTitle="Explain this endgame"
                        context={{
                          fen,
                          playedMove: moveHistory[moveHistory.length - 1] || '',
                          bestMove: activeStudy?.goal || activeStudy?.keyIdea || '',
                          opening: activeStudy?.category ? `${activeStudy.category} endgame` : 'Endgame',
                          threat: activeStudy?.goal || activeStudy?.keyIdea || '',
                          title: activeStudy?.title || 'Endgame'
                        }}
                      />
                      <button type="button" className="secondary compact" onClick={() => activeStudy && loadPosition(activeStudy)}>
                        Play again
                      </button>
                    </div>
                  </>
                )}

                <div className="occ-move-tape">
                  <span className="eyebrow">Moves Played ({moveHistory.length})</span>
                  <p className="occ-mono-line">
                    {moveHistory.length ? moveHistory.join(' · ') : 'Make a move on the board to spar against Maia.'}
                  </p>
                </div>
              </RailSection>

              {studyList}
            </>
          }
        />
      )}

      {tab === 'conversion' && (
        <ConversionTrainer library={library} onAttempt={onAttempt} />
      )}

      {tab === 'drills' && (
        <EndgameDrills progress={progress} onAttempt={onAttempt} />
      )}
    </BoardPageLayout>
  );
}
