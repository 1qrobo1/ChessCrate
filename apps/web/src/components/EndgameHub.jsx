import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  BookOpen, Eye, EyeOff, FlipVertical, RotateCcw, Search, Shuffle, Sparkles
} from 'lucide-react';
import { Board } from './Board.jsx';
import { requestBotMove } from '../api/client.js';
import { ENDGAME_TRAINER_BANK, STARTER_CONVERSION_SET } from '../data/endgame-bank.js';
import { ENDGAME_STUDY_GAMES } from '../data/advanced-drills-bank.js';
import { EXPANDED_ENDGAME_COURSES } from '../data/expanded-endgames.js';
import { ENDGAME_MATERIAL_DB } from '../data/endgame-material-db.js';
import {
  ENDGAME_GROUP_DEFS,
  buildEndgameGroupTree,
  classifyStudyGroup,
  formatStandardEval,
  normalizeEndgameStudy
} from '../utils/endgame-material.js';
import { checkSyzygyWdlDrop, pickSyzygyBestDefense } from '../utils/endgame-evaluator.js';
import { computeEndgameTypeStats } from '../utils/drill-engines.js';
import { formatSourceAttribution } from '../utils/player-copy.js';
import { START_FEN } from '../state/library.js';
import { ConversionTrainer } from './hubs/ConversionTrainer.jsx';
import { EndgameDrills } from './hubs/EndgameDrills.jsx';
import { EndgameGroupMenu } from './hubs/EndgameGroupMenu.jsx';
import { useUrlTab } from './hubs/useUrlTab.js';
import { ExplainMoreButton } from './ui/ExplainMoreButton.jsx';
import { InlineFeedbackStrip } from './InlineFeedbackStrip.jsx';
import { ShareCardButton } from './ShareCardButton.jsx';
import { renderTrainingMilestoneCard } from '../utils/share-cards.js';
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

const OBJECTIVE_OPTIONS = [
  { id: 'all', label: 'All Goals' },
  { id: 'win', label: 'Win' },
  { id: 'draw', label: 'Draw' },
  { id: 'mate', label: 'Mate' }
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

  const allStudies = useMemo(
    () => [
      ...ENDGAME_STUDY_GAMES,
      ...EXPANDED_ENDGAME_COURSES,
      ...ENDGAME_MATERIAL_DB
    ].map(normalizeEndgameStudy),
    []
  );

  const videoStudyIds = useMemo(
    () => new Set(ENDGAME_STUDY_GAMES.map((study) => study.id)),
    []
  );

  const [groupFilter, setGroupFilter] = useState('all');
  const [materialFilter, setMaterialFilter] = useState('all');
  const [objectiveFilter, setObjectiveFilter] = useState('all');
  const [studyQuery, setStudyQuery] = useState('');
  const [showLineInMaia, setShowLineInMaia] = useState(false);
  const [maiaLevel, setMaiaLevel] = useState(MAIA_LEVELS[3]);
  const [selectedStudyId, setSelectedStudyId] = useState(ENDGAME_STUDY_GAMES[0]?.id || '');
  const [randomStudy, setRandomStudy] = useState(null);
  const [visibleStudyLimit, setVisibleStudyLimit] = useState(40);

  useEffect(() => {
    setVisibleStudyLimit(40);
  }, [groupFilter, materialFilter, objectiveFilter, studyQuery]);

  const objectivePool = useMemo(() => {
    if (objectiveFilter === 'all') return allStudies;
    return allStudies.filter((item) => item.objective === objectiveFilter);
  }, [allStudies, objectiveFilter]);

  const groupTree = useMemo(
    () => buildEndgameGroupTree(objectivePool),
    [objectivePool]
  );

  const filteredStudies = useMemo(() => {
    const q = studyQuery.trim().toLowerCase();
    const groupDef = groupFilter !== 'all' ? ENDGAME_GROUP_DEFS.find((d) => d.id === groupFilter) : null;
    const coreSet = groupDef ? new Set(groupDef.core) : new Set();

    return objectivePool.filter((item) => {
      if (groupFilter === 'minor') {
        const g = classifyStudyGroup(item);
        if (g !== 'bishop' && g !== 'knight') return false;
      } else if (groupFilter !== 'all' && classifyStudyGroup(item) !== groupFilter) {
        return false;
      }
      if (materialFilter === '__other__') {
        if (coreSet.has(item.materialLabel)) return false;
      } else if (materialFilter !== 'all' && item.materialLabel !== materialFilter) {
        return false;
      }
      if (!q) return true;
      return `${item.title || ''} ${item.materialLabel || ''} ${item.materialKey || ''} ${item.promptLabel || ''} ${item.technique || ''} ${item.players || ''} ${item.goal || ''} ${item.keyPrinciple || ''} ${item.category || ''} ${item.group || ''}`.toLowerCase().includes(q);
    });
  }, [objectivePool, groupFilter, materialFilter, studyQuery]);

  const activeStudy = useMemo(
    () => randomStudy || filteredStudies.find((study) => study.id === selectedStudyId) || filteredStudies[0] || allStudies[0],
    [randomStudy, filteredStudies, selectedStudyId, allStudies]
  );

  const [fen, setFen] = useState(() => activeStudy?.fen || START_FEN);
  const [orientation, setOrientation] = useState(() => studySide(activeStudy?.fen));
  const [moveHistory, setMoveHistory] = useState([]);
  const [thinking, setThinking] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [gameOverText, setGameOverText] = useState('');
  const [syzygyUsed, setSyzygyUsed] = useState(false);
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
    setShowLineInMaia(false);
    setStatusNote(`${activeStudy.promptLabel} against ${maiaLevel.label}. ${activeStudy.goal || activeStudy.keyIdea || ''}`);
    setGameOverText('');
    setSyzygyUsed(false);
    setBoardRev((value) => value + 1);
  }, [activeStudy?.id]);

  useEffect(() => {
    if (!activeStudy) return;
    setStatusNote((previous) => {
      if (gameOverText) return previous;
      const base = moveHistory.length
        ? `Playing ${activeStudy.title} vs ${maiaLevel.label}.`
        : `${activeStudy.promptLabel} against ${maiaLevel.label}.`;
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
    setShowLineInMaia(false);
    setStatusNote(`${study.promptLabel} vs ${maiaLevel.label}. ${study.goal || study.keyIdea || ''}`);
    setGameOverText('');
    setBoardRev((value) => value + 1);
  };

  const loadRandomEndgame = () => {
    const useFiltered = filteredStudies.length > 0 && (groupFilter !== 'all' || materialFilter !== 'all' || objectiveFilter !== 'all' || studyQuery.trim());
    const pool = useFiltered
      ? filteredStudies
      : [
          ...allStudies,
          ...ENDGAME_TRAINER_BANK.map((item) => normalizeEndgameStudy({
            id: item.puzzleKey,
            title: formatSourceAttribution(item.source.replace(/^Endgame Trainer ·\s*/i, '')).label,
            category: item.category || 'pawn',
            goal: 'Find the best move in this endgame position.',
            fen: item.prevFen,
            players: `Endgame Bank · ${item.rating || 1400}`
          }))
        ];
    const candidates = pool.length > 1 ? pool.filter((item) => item.id !== activeStudy?.id) : pool;
    const pick = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
    if (!pick) return;
    abortRef.current?.abort();
    setRandomStudy(pick);
    setSelectedStudyId(pick.id);
    setFen(pick.fen);
    setOrientation(studySide(pick.fen));
    setMoveHistory([]);
    setThinking(false);
    setShowLineInMaia(false);
    setStatusNote(`${pick.promptLabel}: ${pick.title}. ${pick.goal || pick.keyIdea || ''}`);
    setGameOverText('');
    setSyzygyUsed(false);
    setBoardRev((value) => value + 1);
  };

  const clearAllFilters = () => {
    setGroupFilter('all');
    setMaterialFilter('all');
    setObjectiveFilter('all');
    setStudyQuery('');
  };

  const handlePlayerMove = async (move, nextFen) => {
    if (thinking || gameOverText) return;
    const fenBeforeMove = fen;
    const playedUci = `${move.from}${move.to}${move.promotion || ''}`.toLowerCase();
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

    // Non-blocking Syzygy WDL-drop check for <= 7-piece positions (degrades to null offline).
    const wdlDropPromise = checkSyzygyWdlDrop({
      fenBefore: fenBeforeMove,
      playedUci,
      signal: controller.signal
    });

    const formatWithWdlNote = async (baseNote) => {
      const drop = await wdlDropPromise;
      if (controller.signal.aborted || !drop) return baseNote;
      setSyzygyUsed(true);
      const hint = drop.bestUci ? ` Better was ${drop.bestUci}.` : '';
      return `${baseNote} · Tablebase alert: ${move.san} dropped ${drop.wdlBefore} → ${drop.wdlAfter}.${hint}`;
    };

    const pickFallbackMove = async () => {
      const tbReply = await pickSyzygyBestDefense(nextFen, { signal: controller.signal });
      if (tbReply?.uci) {
        setSyzygyUsed(true);
        try {
          const playedTb = chess.move({
            from: tbReply.uci.slice(0, 2),
            to: tbReply.uci.slice(2, 4),
            ...(tbReply.uci[4] ? { promotion: tbReply.uci[4] } : {})
          });
          if (playedTb) return { played: playedTb, fallbackSource: 'tablebase' };
        } catch (_err) {
          // Fall through to local heuristic fallback.
        }
      }
      const legal = chess.moves({ verbose: true });
      if (!legal.length) return { played: null, fallbackSource: 'none' };
      const ranked = [...legal].sort((a, b) => {
        const aScore = (a.san.includes('#') ? 1000 : 0) + (a.san.includes('+') ? 40 : 0) + (a.captured ? 25 : 0) - Math.abs(a.to.charCodeAt(0) - 100.5) - Math.abs(Number(a.to[1]) - 4.5);
        const bScore = (b.san.includes('#') ? 1000 : 0) + (b.san.includes('+') ? 40 : 0) + (b.captured ? 25 : 0) - Math.abs(b.to.charCodeAt(0) - 100.5) - Math.abs(Number(b.to[1]) - 4.5);
        return bScore - aScore;
      });
      return { played: chess.move(ranked[0]), fallbackSource: 'fallback' };
    };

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
      let fallbackSource = 'maia';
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
        const fallback = await pickFallbackMove();
        played = fallback.played;
        fallbackSource = fallback.fallbackSource;
      }
      if (played) {
        setFen(chess.fen());
        setMoveHistory((previous) => [...previous, played.san]);
        const end = endgameResultLabel(chess);
        if (end) {
          setGameOverText(end);
          setStatusNote(end);
        } else {
          const baseNote = fallbackSource === 'tablebase'
            ? `Tablebase defense replied ${played.san}. Your turn.`
            : fallbackSource === 'fallback'
              ? `${maiaLevel.label} was unavailable — played fallback move ${played.san}. Your turn.`
              : `${maiaLevel.label} played ${played.san}. Your turn.`;
          const finalNote = await formatWithWdlNote(baseNote);
          if (!controller.signal.aborted) setStatusNote(finalNote);
        }
      }
    } catch (error) {
      if (error?.name !== 'AbortError') {
        const { played: fallbackMove, fallbackSource } = await pickFallbackMove();
        if (fallbackMove && !controller.signal.aborted) {
          setFen(chess.fen());
          setMoveHistory((previous) => [...previous, fallbackMove.san]);
          const end = endgameResultLabel(chess);
          if (end) {
            setGameOverText(end);
            setStatusNote(end);
          } else {
            const baseNote = fallbackSource === 'tablebase'
              ? `${maiaLevel.label} offline — tablebase replied ${fallbackMove.san}. Your turn.`
              : `${maiaLevel.label} offline — played fallback move ${fallbackMove.san}. Your turn.`;
            const finalNote = await formatWithWdlNote(baseNote);
            if (!controller.signal.aborted) setStatusNote(finalNote);
          }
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

  const renderObjectiveCallout = (study, showEval = false) => {
    if (!study) return null;
    const objClass = study.objective === 'draw' ? 'is-draw' : study.objective === 'mate' ? 'is-mate' : 'is-win';
    return (
      <div className={`occ-study-objective ${objClass}`} data-testid="endgame-active-objective">
        <span className="occ-study-material-tag">{study.materialLabel}</span>
        <span className="occ-study-objective-right">
          <strong className="occ-study-prompt-tag">{study.promptLabel}</strong>
          {showEval && study.evalText && (
            <span className="occ-study-eval-tag" data-testid="endgame-active-eval">{formatStandardEval(study.evalText, study.turn)}</span>
          )}
        </span>
      </div>
    );
  };

  const activeFilterSummary = useMemo(() => {
    if (materialFilter === '__other__') {
      const def = ENDGAME_GROUP_DEFS.find((d) => d.id === groupFilter);
      return def ? `${def.label} · Other` : 'Other combinations';
    }
    if (materialFilter !== 'all') return materialFilter;
    if (groupFilter === 'minor') return 'Minor pieces';
    if (groupFilter !== 'all') {
      return ENDGAME_GROUP_DEFS.find((d) => d.id === groupFilter)?.label || 'Filtered';
    }
    return 'All material groups';
  }, [groupFilter, materialFilter]);

  const studyList = (
    <RailSection
      divided
      compact
      eyebrow={<><BookOpen size={13} aria-hidden="true" /> Endgame Database</>}
      title={activeFilterSummary}
      meta={`${filteredStudies.length} of ${allStudies.length}`}
    >
      <EndgameGroupMenu
        tree={groupTree}
        totalCount={objectivePool.length}
        activeGroup={groupFilter}
        activeMaterial={materialFilter}
        testId="endgame-group-menu"
        onSelect={(nextGroup, nextMat) => {
          setGroupFilter(nextGroup);
          setMaterialFilter(nextMat);
        }}
      />
      <div className="occ-study-objective-pills" role="group" aria-label="Filter by objective" data-testid="endgame-objective-filter">
        {OBJECTIVE_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={objectiveFilter === opt.id ? 'primary compact' : 'secondary compact'}
            aria-pressed={objectiveFilter === opt.id}
            onClick={() => setObjectiveFilter(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <label className="occ-study-search" aria-label="Search endgame courses">
        <Search size={14} aria-hidden="true" />
        <input
          type="search"
          data-testid="endgame-study-search"
          value={studyQuery}
          onChange={(event) => setStudyQuery(event.target.value)}
          placeholder="Search bishop vs 3 pawns, draw, Lucena…"
        />
      </label>
      {filteredStudies.length > 0 ? (
        <div className="occ-study-list">
          {filteredStudies.slice(0, visibleStudyLimit).map((study) => {
            const objClass = study.objective === 'draw' ? 'is-draw' : study.objective === 'mate' ? 'is-mate' : 'is-win';
            return (
              <button
                key={study.id}
                type="button"
                data-testid={`endgame-study-${study.id}`}
                className={`occ-study-item${activeStudy?.id === study.id ? ' is-active' : ''}`}
                onClick={() => loadPosition(study)}
              >
                <div className="occ-study-item-top">
                  <span className="occ-mono-accent">{study.materialLabel}</span>
                  <span className={`occ-study-goal-tag ${objClass}`}>{study.promptLabel}</span>
                </div>
                <strong>{study.title}</strong>
                <small>{study.goal}</small>
              </button>
            );
          })}
          {filteredStudies.length > visibleStudyLimit && (
            <button
              type="button"
              className="secondary compact"
              data-testid="endgame-studies-load-more"
              onClick={() => setVisibleStudyLimit((prev) => prev + 40)}
            >
              Show 40 more ({filteredStudies.length - visibleStudyLimit} remaining)
            </button>
          )}
        </div>
      ) : (
        <EmptyState
          compact
          icon={BookOpen}
          title="No matching endgame positions"
          description="Clear your filters or search to browse all verified material combinations."
          actions={
            <button type="button" className="secondary compact" onClick={clearAllFilters}>
              Show all positions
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
                  eyebrow={<><Sparkles size={13} aria-hidden="true" /> {activeStudy?.technique || 'Endgame Database'}</>}
                  title={activeStudy?.title || 'Classic Endgame'}
                  meta={activeStudy?.level || `${allStudies.length} positions`}
                >
                  {renderObjectiveCallout(activeStudy, true)}
                  <p className="occ-drill-note">{activeStudy?.goal || activeStudy?.keyIdea || 'Study the key technique, then test it against Maia.'}</p>
                  {activeStudy?.keyPrinciple && (
                    <p className="occ-study-principle">
                      <strong>Key rule:</strong> {activeStudy.keyPrinciple}
                    </p>
                  )}
                  {Array.isArray(activeStudy?.lineSan) && activeStudy.lineSan.length > 0 && (
                    <p className="occ-study-line" data-testid="endgame-verified-line">
                      <strong>Verified line:</strong> {activeStudy.lineSan.join(' ')}
                    </p>
                  )}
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

          {activeStudy?.id && videoStudyIds.has(activeStudy.id) && (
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
              <small>{typeStats.reduce((sum, stat) => sum + stat.solved, 0)} solved across {typeStats.reduce((sum, stat) => sum + stat.total, 0)} CC0 drills · {allStudies.length} database positions</small>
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
                          setGroupFilter(stat.id === 'minor' ? 'minor' : stat.id);
                          setMaterialFilter('all');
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
                {renderObjectiveCallout(activeStudy)}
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

                <div className="occ-maia-action-row">
                  <button type="button" className="primary compact" data-testid="endgame-random-btn" onClick={loadRandomEndgame}>
                    <Shuffle size={14} aria-hidden="true" /> Random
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

                {Array.isArray(activeStudy?.lineSan) && activeStudy.lineSan.length > 0 && (
                  <div className="occ-study-hint-wrap">
                    <button
                      type="button"
                      className="secondary compact"
                      data-testid="endgame-maia-reveal-line"
                      onClick={() => setShowLineInMaia((prev) => !prev)}
                    >
                      {showLineInMaia ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                      {showLineInMaia ? 'Hide solution line' : 'Show key rule & line'}
                    </button>
                    {showLineInMaia && (
                      <>
                        {activeStudy?.evalText && (
                          <p className="occ-study-principle">
                            <strong>Engine eval:</strong> {formatStandardEval(activeStudy.evalText, activeStudy.turn)}
                          </p>
                        )}
                        {activeStudy?.keyPrinciple && (
                          <p className="occ-study-principle">
                            <strong>Key rule:</strong> {activeStudy.keyPrinciple}
                          </p>
                        )}
                        <p className="occ-study-line">
                          <strong>Verified line:</strong> {activeStudy.lineSan.join(' ')}
                        </p>
                      </>
                    )}
                  </div>
                )}

                {gameOverText && (
                  <>
                    <div className="occ-result-banner is-good" role="status">
                      <strong>{gameOverText}</strong>
                    </div>
                    <div className="button-row">
                      <ShareCardButton
                        renderCard={() => renderTrainingMilestoneCard({
                          kind: 'endgame',
                          title: activeStudy?.title || 'Endgame Complete',
                          subtitle: gameOverText,
                          primaryStatLabel: 'Moves',
                          primaryStatValue: String(moveHistory.length),
                          secondaryStatLabel: 'Level',
                          secondaryStatValue: maiaLevel.label,
                          syzygyVerified: syzygyUsed
                        })}
                        label="Share Milestone"
                        testId="share-endgame-card"
                        title="Copy or share this endgame milestone card"
                      />
                      <ExplainMoreButton
                        compact
                        aiSettings={aiSettings}
                        testId="explain-more-endgame"
                        sheetTitle="Explain this endgame"
                        context={{
                          fen,
                          playedMove: moveHistory[moveHistory.length - 1] || '',
                          bestMove: activeStudy?.goal || activeStudy?.keyIdea || '',
                          opening: activeStudy?.materialLabel || (activeStudy?.category ? `${activeStudy.category} endgame` : 'Endgame'),
                          threat: activeStudy?.promptLabel || activeStudy?.goal || '',
                          title: activeStudy?.title || 'Endgame'
                        }}
                      />
                      <button type="button" className="secondary compact" onClick={() => activeStudy && loadPosition(activeStudy)}>
                        Play again
                      </button>
                    </div>
                    <InlineFeedbackStrip
                      surface="endgames"
                      prompt="Grading & hints helpful?"
                      testId="feedback-pulse-endgames"
                      context={{
                        drillId: activeStudy?.id || '',
                        objective: activeStudy?.objective || '',
                        syzygyUsed
                      }}
                    />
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
