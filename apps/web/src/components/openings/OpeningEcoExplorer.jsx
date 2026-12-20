import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { getOpeningEcoCatalog, hydrateEcoVariation } from '../../data/opening-eco-tree.js';

const PAGE_STEP = 30;
const INITIAL_GROUPS = 10;

export function OpeningEcoExplorer({
  openingSlug,
  activeVariationId = '',
  onSelectVariation,
  testId = 'opening-eco-explorer',
  compact = false,
}) {
  const catalog = useMemo(() => getOpeningEcoCatalog(openingSlug), [openingSlug]);
  const [query, setQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState('all');
  const [showAllGroups, setShowAllGroups] = useState(false);
  const [limit, setLimit] = useState(PAGE_STEP);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.lines.filter((line) => {
      if (activeGroup !== 'all' && line.subFamily !== activeGroup) return false;
      if (!q) return true;
      return `${line.eco} ${line.fullName} ${line.subFamily} ${line.rawMoves}`.toLowerCase().includes(q);
    });
  }, [catalog.lines, activeGroup, query]);

  if (!catalog.total) return null;

  const visibleGroups = showAllGroups ? catalog.groups : catalog.groups.slice(0, INITIAL_GROUPS);
  const visibleLines = filtered.slice(0, limit);
  const remaining = Math.max(0, filtered.length - visibleLines.length);

  return (
    <div className={`og-eco-browser${compact ? ' is-compact' : ''}`} data-testid={testId}>
      <div className="og-eco-head">
        <div>
          <strong>All {catalog.total} documented {catalog.label} variations</strong>
          <small>{catalog.groups.length} variation families · every move annotated with opening ideas</small>
        </div>
        <span className="og-eco-count" data-testid={`${testId}-count`}>{filtered.length} shown</span>
      </div>

      <label className="og-eco-search" aria-label={`Search all ${catalog.label} variations`}>
        <Search size={14} aria-hidden="true" />
        <input
          type="search"
          data-testid={`${testId}-search`}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(PAGE_STEP);
          }}
          placeholder={`Search ${catalog.label} lines, ECO code, or moves (e.g. Poisoned Pawn, B90)…`}
        />
      </label>

      {catalog.groups.length > 1 && (
        <div className="og-eco-groups" role="group" aria-label="Filter by variation family">
          <button
            type="button"
            className={`og-eco-chip${activeGroup === 'all' ? ' is-active' : ''}`}
            aria-pressed={activeGroup === 'all'}
            onClick={() => {
              setActiveGroup('all');
              setLimit(PAGE_STEP);
            }}
          >
            All <span>{catalog.total}</span>
          </button>
          {visibleGroups.map((grp) => (
            <button
              key={grp.name}
              type="button"
              className={`og-eco-chip${activeGroup === grp.name ? ' is-active' : ''}`}
              aria-pressed={activeGroup === grp.name}
              data-testid={`${testId}-family-${grp.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}`}
              onClick={() => {
                setActiveGroup((prev) => (prev === grp.name ? 'all' : grp.name));
                setLimit(PAGE_STEP);
              }}
            >
              {grp.name} <span>{grp.count}</span>
            </button>
          ))}
          {catalog.groups.length > INITIAL_GROUPS && (
            <button
              type="button"
              className="og-eco-chip is-more"
              onClick={() => setShowAllGroups((prev) => !prev)}
            >
              {showAllGroups ? 'Show fewer' : `+${catalog.groups.length - INITIAL_GROUPS} more families`}
            </button>
          )}
        </div>
      )}

      {visibleLines.length > 0 ? (
        <>
          <div className="og-eco-list" role="list" aria-label={`${catalog.label} ECO variations`}>
            {visibleLines.map((entry) => {
              const isActive = activeVariationId === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="listitem"
                  className={`og-eco-row${isActive ? ' is-active' : ''}`}
                  aria-pressed={isActive}
                  data-testid={`${testId}-line`}
                  onClick={() => onSelectVariation?.(hydrateEcoVariation(entry))}
                >
                  <span className="og-eco-row-top">
                    <span className="og-eco-badge">{entry.eco}</span>
                    <strong className="og-eco-row-name">{entry.name}</strong>
                  </span>
                  <span className="og-eco-row-moves">{entry.rawMoves}</span>
                </button>
              );
            })}
          </div>
          {remaining > 0 && (
            <button
              type="button"
              className="og-eco-show-more"
              data-testid={`${testId}-more`}
              onClick={() => setLimit((prev) => prev + PAGE_STEP)}
            >
              Show {Math.min(PAGE_STEP, remaining)} more variations ({remaining} remaining)
            </button>
          )}
        </>
      ) : (
        <p className="og-muted">No matching variations for “{query}”.</p>
      )}
    </div>
  );
}
