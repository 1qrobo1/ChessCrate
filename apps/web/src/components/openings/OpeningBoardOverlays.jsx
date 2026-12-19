import { useId, useMemo, useState } from 'react';
import { Board } from '../Board.jsx';
import { BoardFrame } from '../ui/Primitives.jsx';
import { STRATEGY_OVERLAY_TYPES } from '../../data/openings-guide.js';

/**
 * Square board rendered inside the shared BoardFrame/Board primitives.
 * Never place this inside a Card; used directly in flat dossier sections.
 */
export function ReplayBoard({ fen, orientation = 'w', timelineMove = null, testId = undefined, ariaLabel = undefined }) {
  return (
    <BoardFrame className="og-board-frame" testId={testId} ariaLabel={ariaLabel}>
      <div className="og-board-stage">
        <Board
          fen={fen}
          orientation={orientation}
          interactive={false}
          timelineMove={timelineMove || undefined}
          showFooter={false}
          showAppearance={false}
        />
      </div>
    </BoardFrame>
  );
}

function squareCenter(square) {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  return { x: file + 0.5, y: 7 - rank + 0.5 };
}

function squareCell(square) {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  return { left: file * 12.5, top: (7 - rank) * 12.5 };
}

const OVERLAY_LABELS = Object.freeze({
  white: 'White’s Typical Pawn Breaks',
  black: 'Black’s Typical Pawn Breaks',
  key: 'Key Structure & Squares'
});

/**
 * Visual Strategy Strip: three toggleable overlays (White pawn breaks, Black
 * pawn breaks, key structure & squares) drawn over the opening's strategy FEN.
 * Every arrow and highlight uses coordinates from openings-guide.js.
 */
export function OpeningStrategyStrip({ opening }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [active, setActive] = useState({ white: false, black: false, key: false });
  const strategy = opening.strategy;

  const toggle = (id) => setActive((prev) => ({ ...prev, [id]: !prev[id] }));

  const { arrows, squares, legend } = useMemo(() => {
    const nextArrows = [];
    const squareMap = new Map();
    const nextLegend = [];
    const addSquare = (square, kind) => {
      const key = `${kind}:${square}`;
      if (!squareMap.has(key)) squareMap.set(key, { square, kind });
    };
    if (active.white) {
      for (const item of strategy.whitePawnBreaks) {
        nextArrows.push({ ...item, kind: 'white' });
        addSquare(item.from, 'white');
        addSquare(item.to, 'white');
      }
      nextLegend.push({
        kind: 'white',
        label: OVERLAY_LABELS.white,
        text: strategy.whitePawnBreaks.map((item) => `${item.from}–${item.to}`).join(' · ')
      });
    }
    if (active.black) {
      for (const item of strategy.blackPawnBreaks) {
        nextArrows.push({ ...item, kind: 'black' });
        addSquare(item.from, 'black');
        addSquare(item.to, 'black');
      }
      nextLegend.push({
        kind: 'black',
        label: OVERLAY_LABELS.black,
        text: strategy.blackPawnBreaks.map((item) => `${item.from}–${item.to}`).join(' · ')
      });
    }
    if (active.key) {
      for (const item of strategy.keyArrows) {
        nextArrows.push({ ...item, kind: 'key' });
        addSquare(item.from, 'key');
        addSquare(item.to, 'key');
      }
      for (const square of strategy.keySquares) addSquare(square, 'key');
      nextLegend.push({
        kind: 'key',
        label: OVERLAY_LABELS.key,
        text: [...strategy.keyArrows.map((item) => `${item.from}→${item.to}`), strategy.keySquares.join(' · ')].join(' · ')
      });
    }
    return { arrows: nextArrows, squares: [...squareMap.values()], legend: nextLegend };
  }, [active, strategy]);

  return (
    <div className="og-strategy" data-testid="opening-strategy">
      <div className="og-strategy-toggles" role="group" aria-label="Strategy overlays">
        {STRATEGY_OVERLAY_TYPES.map((overlay) => (
          <button
            key={overlay.id}
            type="button"
            className="og-toggle-chip"
            data-testid={`strategy-toggle-${overlay.id}`}
            aria-pressed={active[overlay.id]}
            onClick={() => toggle(overlay.id)}
          >
            <span className={`og-chip-dot og-chip-dot-${overlay.id}`} aria-hidden="true" />
            {overlay.label}
          </button>
        ))}
      </div>
      <div className="og-board-row">
        <BoardFrame className="og-board-frame" testId="strategy-board" ariaLabel={`${opening.name} strategy board`}>
          <div className="og-board-stage">
            <Board
              fen={strategy.strategyFen}
              orientation="w"
              interactive={false}
              showFooter={false}
              showAppearance={false}
            />
            <div className="og-board-overlay" data-testid="strategy-overlay" aria-hidden="true">
              <svg className="og-overlay-svg" viewBox="0 0 8 8" preserveAspectRatio="none">
                <defs>
                  {['white', 'black', 'key'].map((kind) => (
                    <marker
                      key={kind}
                      id={`og-arrow-head-${kind}-${uid}`}
                      viewBox="0 0 10 10"
                      refX="7.5"
                      refY="5"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 0 L 10 5 L 0 10 z" className={`og-arrow-head-${kind}`} />
                    </marker>
                  ))}
                </defs>
                {arrows.map((arrow, index) => {
                  const from = squareCenter(arrow.from);
                  const to = squareCenter(arrow.to);
                  return (
                    <line
                      key={`${arrow.kind}-${arrow.from}-${arrow.to}-${index}`}
                      data-testid="overlay-arrow"
                      data-arrow={`${arrow.from}-${arrow.to}`}
                      data-overlay={arrow.kind}
                      className={`og-overlay-arrow og-overlay-arrow-${arrow.kind}`}
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      markerEnd={`url(#og-arrow-head-${arrow.kind}-${uid})`}
                    />
                  );
                })}
              </svg>
              {squares.map((item, index) => {
                const cell = squareCell(item.square);
                return (
                  <span
                    key={`${item.kind}-${item.square}-${index}`}
                    className={`og-overlay-square og-overlay-square-${item.kind}`}
                    data-testid="overlay-square"
                    data-square={item.square}
                    data-overlay={item.kind}
                    style={{ left: `${cell.left}%`, top: `${cell.top}%` }}
                  />
                );
              })}
            </div>
          </div>
        </BoardFrame>
        <div className="og-strategy-side">
          <p className="og-strategy-note og-muted">
            Toggle any layer to see typical pawn breaks and key squares on the board.
          </p>
          {legend.length ? (
            <ul className="og-strategy-legend" data-testid="strategy-legend">
              {legend.map((item) => (
                <li key={item.kind} data-overlay={item.kind}>
                  <strong>{item.label}:</strong> {item.text}
                </li>
              ))}
            </ul>
          ) : (
            <p className="og-muted">No layer selected.</p>
          )}
        </div>
      </div>
    </div>
  );
}
