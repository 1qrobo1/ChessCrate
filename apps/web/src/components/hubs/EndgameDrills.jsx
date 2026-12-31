import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronRight, Layers, RotateCcw, Shuffle } from 'lucide-react';
import { Board } from '../Board.jsx';
import { BoardFrame, BoardWorkspace, RailSection } from '../ui/Primitives.jsx';
import { EndgameGroupMenu } from './EndgameGroupMenu.jsx';
import { ENDGAME_TRAINER_BANK } from '../../data/endgame-bank.js';
import { ENDGAME_MATERIAL_DB } from '../../data/endgame-material-db.js';
import {
  ENDGAME_GROUP_DEFS,
  buildEndgameGroupTree,
  classifyStudyGroup,
  formatStandardEval,
  normalizeEndgameStudy
} from '../../utils/endgame-material.js';
import { buildTechniqueHint, gradeEndgameMove } from '../../utils/endgame-evaluator.js';
import { buildGroundedCommentary } from '../../utils/grounded-commentary.js';
import { formatSourceAttribution } from '../../utils/player-copy.js';
import { playPuzzleResultFeedback } from '../../utils/audio.js';

function normalizeDrill(item, index, sourceKind = 'cc0') {
  const fen = item?.prevFen || item?.fen || '';
  const base = normalizeEndgameStudy({
    ...item,
    fen,
    turn: item?.turn || (item?.color === 'b' ? 'b' : 'w'),
    objective: sourceKind === 'material' ? item?.objective : (item?.objective || 'win')
  });
  const solution = Array.isArray(item?.solution)
    ? item.solution.map((u) => String(u || '').toLowerCase()).filter(Boolean)
    : (item?.answerUci ? [String(item.answerUci).toLowerCase()] : []);
  return {
    puzzleKey: item?.puzzleKey || item?.id || `endgame-drill-${index}`,
    sourceKind,
    source: sourceKind === 'material' ? (item?.title || item?.materialLabel || 'Endgame Database') : (item?.source || 'Endgame Drill'),
    category: base.category || 'endgame',
    color: base.turn === 'b' ? 'b' : 'w',
    prevFen: fen,
    answerUci: String(item?.answerUci || solution[0] || '').toLowerCase(),
    solution,
    lineSan: Array.isArray(item?.lineSan) ? item.lineSan : [],
    goal: item?.goal || '',
    keyPrinciple: item?.keyPrinciple || '',
    evalText: item?.evalText || '',
    group: base.group,
    materialLabel: base.materialLabel,
    objective: base.objective,
    promptLabel: sourceKind === 'material'
      ? base.promptLabel
      : `${base.turn === 'b' ? 'Black' : 'White'} to play — find the best move`,
    themes: Array.isArray(item?.themes) ? item.themes : [],
    rating: Number(item?.rating) || 1200
  };
}

const SOURCE_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'material', label: 'Material DB' },
  { id: 'cc0', label: 'CC0 Puzzles' }
];

const OBJECTIVE_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'win', label: 'Win' },
  { id: 'draw', label: 'Draw' },
  { id: 'mate', label: 'Mate' }
];

export function EndgameDrills({ progress = {}, onAttempt = null }) {
  const allDrills = useMemo(() => {
    const cc0 = ENDGAME_TRAINER_BANK.map((item, i) => normalizeDrill(item, i, 'cc0'));
    const mat = ENDGAME_MATERIAL_DB.map((item, i) => normalizeDrill(item, i, 'material'));
    return [...mat, ...cc0].filter((item) => item.prevFen && item.answerUci);
  }, []);

  const [sourceFilter, setSourceFilter] = useState('all');
  const [groupFilter, setGroupFilter] = useState('all');
  const [materialFilter, setMaterialFilter] = useState('all');
  const [objectiveFilter, setObjectiveFilter] = useState('all');
  const [menuOpen, setMenuOpen] = useState(false);

  const sourceAndObjectivePool = useMemo(
    () => allDrills.filter((d) => {
      if (sourceFilter !== 'all' && d.sourceKind !== sourceFilter) return false;
      if (objectiveFilter !== 'all' && d.objective !== objectiveFilter) return false;
      return true;
    }),
    [allDrills, sourceFilter, objectiveFilter]
  );

  const groupTree = useMemo(
    () => buildEndgameGroupTree(sourceAndObjectivePool),
    [sourceAndObjectivePool]
  );

  const drills = useMemo(() => {
    const groupDef = groupFilter !== 'all' ? ENDGAME_GROUP_DEFS.find((d) => d.id === groupFilter) : null;
    const coreSet = groupDef ? new Set(groupDef.core) : new Set();
    return sourceAndObjectivePool.filter((d) => {
      if (groupFilter !== 'all' && classifyStudyGroup(d) !== groupFilter) return false;
      if (materialFilter === '__other__') {
        if (coreSet.has(d.materialLabel)) return false;
      } else if (materialFilter !== 'all' && d.materialLabel !== materialFilter) {
        return false;
      }
      return true;
    });
  }, [sourceAndObjectivePool, groupFilter, materialFilter]);

  const activeMenuLabel = useMemo(() => {
    if (materialFilter === '__other__') {
      const def = ENDGAME_GROUP_DEFS.find((d) => d.id === groupFilter);
      return def ? `${def.label} · Other` : 'Other combinations';
    }
    if (materialFilter !== 'all') return materialFilter;
    if (groupFilter !== 'all') {
      return ENDGAME_GROUP_DEFS.find((d) => d.id === groupFilter)?.label || 'Filtered group';
    }
    return 'All endgames';
  }, [groupFilter, materialFilter]);

  const [index, setIndex] = useState(0);
  const [fen, setFen] = useState(() => drills[0]?.prevFen || '');
  const [orientation, setOrientation] = useState(() => (drills[0]?.color === 'b' ? 'b' : 'w'));
  const [lineStep, setLineStep] = useState(0);
  const [feedback, setFeedback] = useState('idle');
  const [message, setMessage] = useState('');
  const [boardRev, setBoardRev] = useState(0);
  const startedAtRef = useRef(Date.now());
  const moveSeqRef = useRef(0);

  // Keep index valid when filters narrow the pool
  useEffect(() => {
    setIndex(0);
  }, [sourceFilter, groupFilter, materialFilter, objectiveFilter]);

  const current = drills[index] || null;
  const solvedMap = progress?.solved || {};

  useEffect(() => {
    moveSeqRef.current += 1;
    const next = drills[index] || null;
    setFen(next?.prevFen || '');
    setOrientation(next?.color === 'b' ? 'b' : 'w');
    setLineStep(0);
    setFeedback('idle');
    setMessage('');
    setBoardRev((value) => value + 1);
    startedAtRef.current = Date.now();
  }, [index, drills]);

  const resetPosition = () => {
    if (!current) return;
    moveSeqRef.current += 1;
    setFen(current.prevFen);
    setOrientation(current.color === 'b' ? 'b' : 'w');
    setLineStep(0);
    setFeedback('idle');
    setMessage('');
    setBoardRev((value) => value + 1);
  };

  const goTo = (nextIndex) => {
    if (!drills.length) return;
    setIndex(Math.max(0, Math.min(drills.length - 1, nextIndex)));
  };

  const goRandom = () => {
    if (drills.length <= 1) return;
    let next = Math.floor(Math.random() * drills.length);
    if (next === index) next = (next + 1) % drills.length;
    setIndex(next);
  };

  const handleMove = async (move, nextFen) => {
    if (!current || feedback !== 'idle') return;
    const seq = ++moveSeqRef.current;
    const uci = `${move.from}${move.to}${move.promotion || ''}`.toLowerCase();
    const fenBefore = fen || current.prevFen;
    const expectedUci = current.solution?.[lineStep] || current.answerUci;

    const grade = await gradeEndgameMove({
      fenBefore,
      playedUci: uci,
      solutionUci: expectedUci,
      objective: current.objective
    });
    if (seq !== moveSeqRef.current) return;

    if (grade.correct) {
      // Multi-move line continuation when following the exact main line
      const replyUci = grade.exactMatch ? current.solution?.[lineStep + 1] : null;
      if (replyUci && current.solution?.[lineStep + 2]) {
        try {
          const chess = new Chess(nextFen);
          const reply = chess.move({
            from: replyUci.slice(0, 2),
            to: replyUci.slice(2, 4),
            ...(replyUci[4] ? { promotion: replyUci[4] } : {})
          });
          if (reply) {
            playPuzzleResultFeedback(true);
            setFen(chess.fen());
            setLineStep(lineStep + 2);
            setFeedback('idle');
            setBoardRev((value) => value + 1);
            setMessage(`Good move: ${move.san}. Opponent played ${reply.san} — continue!`);
            return;
          }
        } catch (_err) {
          // Complete drill cleanly if reply cannot be played.
        }
      }

      playPuzzleResultFeedback(true);
      setFen(nextFen);
      setFeedback('correct');
      const commentary = buildGroundedCommentary({
        fenBefore,
        fenAfter: nextFen,
        move: { color: move.color, san: move.san, piece: move.piece, captured: move.captured || null, to: move.to, promotion: move.promotion || null },
        playerColor: current.color,
        themes: current.themes
      });
      const extra = grade.reason || current.keyPrinciple || commentary.detail;
      setMessage(`Correct: ${move.san}. ${extra}`);
      const elapsed = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      onAttempt?.(current, true, elapsed, 'endgames');
      return;
    }

    playPuzzleResultFeedback(false);
    setFeedback('wrong');
    const hint = buildTechniqueHint(fenBefore, {
      objective: current.objective,
      keyPrinciple: current.keyPrinciple
    });
    const detail = grade.reason ? `${grade.reason} ${hint}` : hint;
    setMessage(`${move.san} is not the recommended move for this objective. ${detail}`);
    setBoardRev((value) => value + 1);
    onAttempt?.(current, false, 0, 'endgames');
  };

  const objClass = current?.objective === 'draw' ? 'is-draw' : current?.objective === 'mate' ? 'is-mate' : 'is-win';

  return (
    <BoardWorkspace
      className="occ-endgame-drills-workspace"
      testId="endgame-drills"
      boardLabel="Endgame drill board"
      railLabel="Endgame drill controls"
      board={
        <BoardFrame className="occ-drill-board-frame">
          <Board
            key={`${current?.puzzleKey || 'empty'}-${boardRev}`}
            fen={fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'}
            orientation={orientation}
            interactive={Boolean(current) && feedback === 'idle'}
            onMove={current && feedback === 'idle' ? handleMove : undefined}
            bestMove={current && feedback === 'correct' ? current.answerUci : undefined}
          />
        </BoardFrame>
      }
      rail={
        <RailSection
          className="occ-drill-panel occ-endgame-drill-panel"
          eyebrow={current ? `Endgame Drill · ${index + 1} of ${drills.length}` : 'Endgame Drills'}
          title={current ? (current.sourceKind === 'material' ? current.source : formatSourceAttribution(current.source.replace(/^Endgame Trainer ·\s*/i, '')).label) : 'No matching drills'}
          meta={current ? `Rated ${current.rating}` : ''}
        >
          <div className="occ-drill-filter-stack">
            <div className="occ-study-objective-pills" role="group" aria-label="Filter drill source" data-testid="endgame-drill-source-filter">
              {SOURCE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={sourceFilter === opt.id ? 'primary compact' : 'secondary compact'}
                  aria-pressed={sourceFilter === opt.id}
                  onClick={() => setSourceFilter(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={`occ-eg-menu-toggle${menuOpen ? ' is-open' : ''}`}
              aria-expanded={menuOpen}
              data-testid="endgame-drill-group-toggle"
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <span className="occ-eg-tree-left">
                <Layers size={14} aria-hidden="true" />
                <span>{activeMenuLabel}</span>
              </span>
              <span className="occ-eg-tree-right">
                <span className="occ-eg-tree-count">{drills.length}</span>
                {menuOpen ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
              </span>
            </button>
            {menuOpen && (
              <EndgameGroupMenu
                tree={groupTree}
                totalCount={sourceAndObjectivePool.length}
                activeGroup={groupFilter}
                activeMaterial={materialFilter}
                testId="endgame-drill-group-menu"
                onSelect={(nextGroup, nextMat) => {
                  setGroupFilter(nextGroup);
                  setMaterialFilter(nextMat);
                  if (nextMat !== '__other__') setMenuOpen(false);
                }}
              />
            )}
            <div className="occ-study-objective-pills" role="group" aria-label="Filter drills by objective" data-testid="endgame-drill-objective-filter">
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
          </div>

          {current ? (
            <>
              <div className={`occ-study-objective ${objClass}`} data-testid="endgame-drill-objective">
                <span className="occ-study-material-tag">{current.materialLabel}</span>
                <strong className="occ-study-prompt-tag">{current.promptLabel}</strong>
              </div>
              <p className="occ-drill-sub">
                {current.goal || `Find the strongest ${current.category === 'pawn' ? 'pawn' : current.category === 'rook' ? 'rook' : current.category === 'minor' ? 'minor-piece' : 'queen'} endgame move.`}
              </p>
              {feedback !== 'idle' && (
                <div
                  className={`occ-conversion-feedback${feedback === 'correct' ? ' is-good' : ' is-bad'}`}
                  role="status"
                  data-testid="endgame-drill-feedback"
                >
                  <strong>{feedback === 'correct' ? 'Correct' : 'Not quite'}{current.evalText ? ` · Eval ${formatStandardEval(current.evalText, current.color)}` : ''}</strong>
                  <span>{message}</span>
                  {feedback === 'correct' && current.lineSan.length > 1 && (
                    <small className="occ-drill-line-hint">Main line: {current.lineSan.join(' ')}</small>
                  )}
                </div>
              )}
              {feedback === 'wrong' && (
                <div className="button-row occ-conversion-actions">
                  <button type="button" className="primary compact" data-testid="endgame-drill-try-again" onClick={resetPosition}>
                    <RotateCcw size={14} aria-hidden="true" /> Try again
                  </button>
                  <button type="button" className="secondary compact" data-testid="endgame-drill-skip" onClick={() => goTo(index + 1)}>
                    Skip
                  </button>
                </div>
              )}
              {feedback === 'correct' && (
                <div className="button-row occ-conversion-actions">
                  <button type="button" className="primary compact" data-testid="endgame-drill-next" onClick={() => goTo(index + 1)}>
                    Next drill <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
              <div className="button-row occ-conversion-nav" data-testid="endgame-drill-nav">
                <button type="button" className="secondary compact" disabled={index <= 0} onClick={() => goTo(index - 1)}>
                  <ArrowLeft size={14} aria-hidden="true" /> Previous
                </button>
                <button type="button" className="secondary compact" disabled={drills.length <= 1} onClick={goRandom}>
                  <Shuffle size={14} aria-hidden="true" /> Random
                </button>
                <button type="button" className="secondary compact" disabled={index >= drills.length - 1} onClick={() => goTo(index + 1)}>
                  Next <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
              <p className="occ-conversion-note">
                {solvedMap[current.puzzleKey]
                  ? 'Solved before — replay to keep the pattern sharp.'
                  : `${current.sourceKind === 'material' ? 'Material Endgame Database' : 'Lichess CC0 Puzzle'} · Rated ${current.rating}.`}
              </p>
            </>
          ) : (
            <div className="button-row">
              <button
                type="button"
                className="secondary compact"
                onClick={() => {
                  setSourceFilter('all');
                  setGroupFilter('all');
                  setMaterialFilter('all');
                  setObjectiveFilter('all');
                }}
              >
                Reset filters
              </button>
            </div>
          )}
        </RailSection>
      }
    />
  );
}
