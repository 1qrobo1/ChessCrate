import { useEffect, useRef } from 'react';

export const PUZZLE_HUB_TABS = Object.freeze([
  { id: 'tactics', label: 'Tactics' },
  { id: 'woodpecker', label: 'Woodpecker' },
  { id: 'mate', label: 'Mate Drill' },
  { id: 'quiet', label: 'Quiet Moves' },
  { id: 'storm', label: 'Intuition Storm' },
  { id: 'shield', label: 'Blunder Shield' }
]);

export function PuzzleHubTabs({ activeId = 'tactics', onChange = null }) {
  const scrollRef = useRef(null);
  const activeRef = useRef(null);

  useEffect(() => {
    const active = activeRef.current;
    const scroller = scrollRef.current;
    if (!active || !scroller) return;
    if (typeof active.scrollIntoView === 'function') {
      active.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' });
    }
  }, [activeId]);

  return (
    <nav className="puzzle-hub-tabs" data-testid="puzzle-hub-tabs" aria-label="Puzzle modes">
      <div className="puzzle-hub-tabs-scroll" role="tablist" aria-label="Choose a puzzle mode" ref={scrollRef}>
        {PUZZLE_HUB_TABS.map((tab) => {
          const isActive = tab.id === activeId;
          return (
            <button
              key={tab.id}
              ref={isActive ? activeRef : null}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={`puzzles-tab-${tab.id}`}
              className={`puzzle-hub-tab${isActive ? ' is-active' : ''}`}
              onClick={() => onChange?.(tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
