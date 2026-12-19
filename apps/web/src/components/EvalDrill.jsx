import { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { ArrowRight, BarChart3, CheckCircle2, Scale, XCircle } from 'lucide-react';
import { Board } from './Board.jsx';
import { buildAnalysisPath } from '../state/analysis-board.js';
import './study-drills.css';
import { BoardFrame, BoardPageLayout, BoardWorkspace, MetricTile, RailSection } from './ui/Primitives.jsx';
import { EVAL_DRILL_POSITIONS } from '../data/advanced-drills-bank.js';
import {
  EVAL_SYMBOLS,
  cpToEvalSymbol,
  formatEvalScore,
  scoreEvalPrediction
} from '../utils/drill-engines.js';
import {
  buildEvalDrillHints,
  buildGroundedCommentary,
  formatPvSan
} from '../utils/grounded-commentary.js';
import { VideoLessonBand } from './EmbeddedVideoLesson.jsx';
import { formatSourceAttribution } from '../utils/player-copy.js';

function playBestMove(fen, uci) {
  if (!fen || !uci) return { move: null, fenAfter: '' };
  try {
    const chess = new Chess(fen);
    const move = chess.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      ...(uci[4] ? { promotion: uci[4] } : {})
    });
    if (!move) return { move: null, fenAfter: '' };
    return { move, fenAfter: chess.fen() };
  } catch (_error) {
    return { move: null, fenAfter: '' };
  }
}

export function EvalDrill({ onNavigate }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState(null);
  const [stats, setStats] = useState({ attempts: 0, exact: 0, points: 0, streak: 0 });

  const pos = EVAL_DRILL_POSITIONS[index % EVAL_DRILL_POSITIONS.length];
  const sfSymbol = useMemo(() => cpToEvalSymbol(pos.sfEvalCp, pos.sfMate ?? null), [pos.sfEvalCp, pos.sfMate]);
  const sfScore = useMemo(() => formatEvalScore(pos.sfEvalCp, pos.sfMate ?? null), [pos.sfEvalCp, pos.sfMate]);
  const turn = useMemo(() => {
    try { return new Chess(pos.fen).turn(); } catch (_err) { return pos.playerColor || 'w'; }
  }, [pos.fen, pos.playerColor]);
  const hints = useMemo(() => buildEvalDrillHints(pos), [pos]);
  const pvSan = useMemo(() => formatPvSan(pos.fen, pos.sfPvUci || []), [pos]);
  const result = useMemo(() => {
    if (!picked) return null;
    const after = playBestMove(pos.fen, pos.sfBestUci);
    const commentary = buildGroundedCommentary({
      fenBefore: pos.fen,
      fenAfter: after.fenAfter,
      move: after.move
        ? { color: after.move.color, san: after.move.san, piece: after.move.piece, captured: after.move.captured || null, to: after.move.to, promotion: after.move.promotion || null }
        : { color: pos.playerColor, san: pos.sfBestSan, to: (pos.sfBestUci || '').slice(2, 4) },
      evalAfter: pos.sfMate ? null : pos.sfEvalCp,
      mate: pos.sfMate ?? null,
      playerColor: pos.playerColor,
      themes: pos.themes || []
    });
    return { verdict: scoreEvalPrediction(picked, sfSymbol), commentary };
  }, [picked, pos, sfSymbol]);

  const handleChoose = (symbol) => {
    if (picked) return;
    setPicked(symbol);
    const outcome = scoreEvalPrediction(symbol, sfSymbol);
    setStats((prev) => ({
      attempts: prev.attempts + 1,
      exact: prev.exact + (outcome.exact ? 1 : 0),
      points: prev.points + outcome.points,
      streak: outcome.distance <= 1 ? prev.streak + 1 : 0
    }));
  };

  const nextPosition = () => {
    setPicked(null);
    setIndex((i) => (i + 1) % EVAL_DRILL_POSITIONS.length);
  };

  const accuracy = stats.attempts ? Math.round((stats.points / (stats.attempts * 100)) * 100) : 0;

  return (
    <BoardPageLayout
      className="occ-drill-page"
      testId="eval-drill-page"
      eyebrow={<><Scale size={13} aria-hidden="true" /> Eval Drill · Position {index + 1} / {EVAL_DRILL_POSITIONS.length}</>}
      title="Eval Drill"
      actions={
        <div className="opening-header-kpis">
          <MetricTile inset label="Accuracy" value={`${accuracy}%`} tone={accuracy >= 70 ? 'good' : 'default'} />
          <MetricTile inset label="Exact" value={`${stats.exact}/${stats.attempts}`} />
          <MetricTile inset label="Streak" value={stats.streak} tone={stats.streak > 0 ? 'accent' : 'default'} />
        </div>
      }
    >
      <BoardWorkspace
        boardLabel="Evaluation drill board"
        railLabel="Evaluation symbol choices"
        board={
          <div className="occ-eval-board-scope">
            <div className="occ-drill-board-meta">
              <strong>{picked ? pos.title : 'Judge the position'}</strong>
              <span>{turn === 'w' ? 'White to move' : 'Black to move'} · Position {index + 1} of {EVAL_DRILL_POSITIONS.length}</span>
            </div>
            <BoardFrame className="occ-drill-board-frame">
              <Board key={pos.id} fen={pos.fen} orientation="w" interactive={false} />
            </BoardFrame>
          </div>
        }
        rail={
          <RailSection
            compact
            eyebrow="Classical assessment"
            title="Choose the right evaluation"
            meta={picked ? `${sfScore} (${sfSymbol})` : '7 symbols'}
          >
            <div className="occ-tp-callout" data-testid="eval-drill-hints">
              <div>
                <strong>What to check</strong>
                <ul className="occ-eval-hint-list">
                  {hints.map((hint) => <li key={hint}>{hint}</li>)}
                </ul>
              </div>
            </div>

            <div className="occ-eval-big-grid" role="group" aria-label="Evaluation choices">
              {EVAL_SYMBOLS.map((item) => {
                const isPicked = picked === item.symbol;
                const isCorrect = Boolean(picked && item.symbol === sfSymbol);
                return (
                  <button
                    key={item.symbol}
                    type="button"
                    data-testid={`eval-choice-${item.symbol}`}
                    disabled={Boolean(picked)}
                    className={`occ-eval-big-btn${isPicked ? ' is-picked' : ''}${isCorrect ? ' is-correct' : ''}`}
                    onClick={() => handleChoose(item.symbol)}
                  >
                    <strong className="occ-eval-big-sym">{item.symbol}</strong>
                    <span className="occ-eval-big-label">{item.short}</span>
                    <small>{item.band}</small>
                  </button>
                );
              })}
            </div>

            {picked && result && (
              <div className={`occ-tp-callout${result.verdict.distance <= 1 ? ' is-mint' : ' is-warn'}`} data-testid="eval-drill-result">
                {result.verdict.distance <= 1 ? <CheckCircle2 size={18} aria-hidden="true" /> : <XCircle size={18} aria-hidden="true" />}
                <div>
                  <strong>{result.verdict.verdict} (+{result.verdict.points} pts)</strong>
                  <p data-testid="eval-drill-sf-score">
                    You chose <strong>{picked}</strong>. Stockfish 19 evaluates this position at <strong>{sfScore} ({sfSymbol})</strong> · Best move: <strong>{pos.sfBestSan}</strong>.
                  </p>
                  <p data-testid="eval-drill-pv">
                    <strong>Top line:</strong> {pvSan.length ? pvSan.join(' ') : pos.sfBestSan}
                  </p>
                  <p data-testid="eval-drill-commentary">{result.commentary.detail}</p>
                  <small>{formatSourceAttribution(pos.source || {}).caption} · Stockfish 19 depth {pos.sfDepth || 12}</small>
                </div>
              </div>
            )}

            {picked && (
              <div className="button-row">
                <button type="button" className="primary compact" data-testid="eval-drill-next" onClick={nextPosition}>
                  Next Position <ArrowRight size={15} aria-hidden="true" />
                </button>
                {onNavigate && (
                  <button
                    type="button"
                    className="secondary compact"
                    data-testid="eval-drill-analyze"
                    onClick={() => onNavigate(buildAnalysisPath({ fen: pos.fen, title: pos.title }))}
                  >
                    <BarChart3 size={14} aria-hidden="true" /> Analyze
                  </button>
                )}
              </div>
            )}
          </RailSection>
        }
      />
      <VideoLessonBand placement="drill:eval" title="How to judge a position" />
    </BoardPageLayout>
  );
}
