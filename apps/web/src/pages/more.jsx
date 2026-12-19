import { useMemo, useState } from 'react';
import {
  ChevronRight,
  Compass,
  MessageSquare,
  Search,
  UserRound,
  X
} from 'lucide-react';
import { buildMobileMoreGroups } from '../state/mobile-nav.js';
import { PageIcon } from '../components/topbar.jsx';
import { SocialButtons } from '../components/SocialButtons.jsx';
import { prefetchRoute } from '../routes/lazy-pages.js';
import './more.css';

const GROUP_DESCRIPTIONS = Object.freeze({
  'Play & Review': 'Core workspaces, analysis, and game study',
  Practice: 'Bots, coach, master games, and focused drills',
  Progress: 'Playing style, strengths, and time management',
  Settings: 'Engine, accounts, storage, and appearance'
});

function matchesQuery(item, groupTitle, normalizedQuery) {
  if (!normalizedQuery) return true;
  const hay = [
    item.label,
    item.title,
    item.subtitle,
    groupTitle,
    ...(item.keywords || [])
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return normalizedQuery
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => hay.includes(term));
}

export function MorePage({
  onNavigate,
  onOpenSearch,
  onOpenFeedback,
  onReplayGuide
}) {
  const [query, setQuery] = useState('');
  const [activeGroup, setActiveGroup] = useState('All');

  const allGroups = useMemo(() => buildMobileMoreGroups(), []);
  const totalFeatureCount = useMemo(
    () => allGroups.reduce((sum, group) => sum + group.items.length, 0),
    [allGroups]
  );

  const normalizedQuery = query.trim().toLowerCase();

  const visibleGroups = useMemo(() => {
    return allGroups
      .filter((group) => activeGroup === 'All' || group.title === activeGroup)
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => matchesQuery(item, group.title, normalizedQuery))
      }))
      .filter((group) => group.items.length > 0);
  }, [allGroups, activeGroup, normalizedQuery]);

  const matchedCount = useMemo(
    () => visibleGroups.reduce((sum, group) => sum + group.items.length, 0),
    [visibleGroups]
  );

  const go = (target, settingsTarget) => {
    if (settingsTarget !== undefined) onNavigate?.(target, settingsTarget);
    else onNavigate?.(target);
  };

  return (
    <div className="occ-more-page" data-testid="more-page">
      <header className="occ-more-header">
        <div className="occ-more-title-block">
          <h1>More</h1>
          <p>{totalFeatureCount} tools, drills, and settings organized by workflow</p>
        </div>

        <div className="occ-more-quick-actions" role="group" aria-label="Quick actions">
          {onOpenSearch && (
            <button
              type="button"
              className="occ-more-action-btn"
              data-testid="mobile-more-search"
              onClick={() => onOpenSearch()}
            >
              <Search size={16} aria-hidden="true" />
              <span>Search</span>
            </button>
          )}
          <button
            type="button"
            className="occ-more-action-btn"
            data-testid="mobile-more-connect-account"
            onClick={() => go('settings', 'accounts')}
          >
            <UserRound size={16} aria-hidden="true" />
            <span>Connect account</span>
          </button>
          {onOpenFeedback && (
            <button
              type="button"
              className="occ-more-action-btn"
              data-testid="mobile-more-feedback"
              onClick={() => onOpenFeedback()}
            >
              <MessageSquare size={16} aria-hidden="true" />
              <span>Suggest a change</span>
            </button>
          )}
        </div>
      </header>

      <div className="occ-more-controls">
        <label className="occ-more-search-field">
          <Search size={16} aria-hidden="true" className="occ-more-search-icon" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter features, drills, or settings..."
            aria-label="Filter features"
            data-testid="more-filter-input"
          />
          {query && (
            <button
              type="button"
              className="occ-more-search-clear"
              aria-label="Clear filter"
              onClick={() => setQuery('')}
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </label>

        <div
          className="occ-more-category-rail"
          role="tablist"
          aria-label="Feature categories"
        >
          {['All', ...allGroups.map((group) => group.title)].map((name) => {
            const isActive = activeGroup === name;
            return (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`occ-more-chip${isActive ? ' is-active' : ''}`}
                data-testid={`more-category-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                onClick={() => setActiveGroup(name)}
              >
                {name}
              </button>
            );
          })}
        </div>
      </div>

      {visibleGroups.length === 0 ? (
        <section className="occ-more-empty" data-testid="more-empty-state">
          <h2>No matching features</h2>
          <p>Try another keyword or clear your filter to view all {totalFeatureCount} destinations.</p>
          <button
            type="button"
            className="occ-more-action-btn"
            onClick={() => {
              setQuery('');
              setActiveGroup('All');
            }}
          >
            <span>Show all features</span>
          </button>
        </section>
      ) : (
        <div className="occ-more-groups" data-testid="more-groups-list">
          {normalizedQuery && (
            <p className="occ-more-result-meta">
              Showing {matchedCount} of {totalFeatureCount} features
            </p>
          )}

          {visibleGroups.map((group) => {
            const description = GROUP_DESCRIPTIONS[group.title] || '';
            return (
              <section
                key={group.title}
                className="occ-more-group"
                aria-labelledby={`occ-more-group-${group.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
              >
                <div className="occ-more-group-head">
                  <div>
                    <h2 id={`occ-more-group-${group.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
                      {group.title}
                    </h2>
                    {description && <p>{description}</p>}
                  </div>
                  <span className="occ-more-group-count">{group.items.length}</span>
                </div>

                <div className="occ-more-list">
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="occ-more-row"
                      data-testid={`mobile-more-item-${item.id}`}
                      data-route={item.path}
                      onPointerEnter={() => prefetchRoute(item.path)}
                      onFocus={() => prefetchRoute(item.path)}
                      onClick={() => go(item.path)}
                    >
                      <span className="occ-more-row-icon" aria-hidden="true">
                        <PageIcon name={item.icon} size={18} strokeWidth={1.85} />
                      </span>
                      <span className="occ-more-row-copy">
                        <span className="occ-more-row-title">{item.label}</span>
                        {item.subtitle && (
                          <span className="occ-more-row-subtitle">{item.subtitle}</span>
                        )}
                      </span>
                      <ChevronRight
                        size={17}
                        strokeWidth={2}
                        aria-hidden="true"
                        className="occ-more-row-chevron"
                      />
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <section className="occ-more-group occ-more-community" aria-labelledby="occ-more-community-title">
        <div className="occ-more-group-head">
          <div>
            <h2 id="occ-more-community-title">Help &amp; Community</h2>
            <p>Tour the app, share feedback, or connect with ChessCrate</p>
          </div>
        </div>

        <div className="occ-more-community-card">
          {onReplayGuide && (
            <button
              type="button"
              className="occ-more-row"
              data-testid="more-replay-guide"
              onClick={() => onReplayGuide()}
            >
              <span className="occ-more-row-icon" aria-hidden="true">
                <Compass size={18} strokeWidth={1.85} />
              </span>
              <span className="occ-more-row-copy">
                <span className="occ-more-row-title">Interactive Guide</span>
                <span className="occ-more-row-subtitle">Walk through ChessCrate features step by step</span>
              </span>
              <ChevronRight
                size={17}
                strokeWidth={2}
                aria-hidden="true"
                className="occ-more-row-chevron"
              />
            </button>
          )}
          <div className="occ-more-social-row">
            <SocialButtons variant="mobile" />
          </div>
        </div>
      </section>
    </div>
  );
}
