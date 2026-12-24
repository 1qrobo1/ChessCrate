import { Menu } from 'lucide-react';
import {
  MOBILE_PRIMARY_TABS,
  resolveMobileActiveTab
} from '../state/mobile-nav.js';
import { PageIcon } from './topbar.jsx';
import { prefetchRoute } from '../routes/lazy-pages.js';

export function MobileBottomNav({ section, searchOpen = false, onNavigate }) {
  const activeTab = resolveMobileActiveTab(section);
  const selectedTabId = searchOpen || activeTab === 'more' ? 'more' : activeTab;

  return (
    <nav
      aria-label="Mobile navigation"
      className="occ-mobile-tabbar"
      data-testid="mobile-bottom-nav"
    >
      <div
        role="tablist"
        aria-orientation="horizontal"
        aria-label="Mobile navigation tabs"
        className="occ-mobile-tabbar-grid"
      >
        {MOBILE_PRIMARY_TABS.map((tab) => {
          const isActive = selectedTabId === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-current={activeTab === tab.id && !searchOpen ? 'page' : undefined}
              className={`occ-mobile-tab${isActive ? ' is-active' : ''}`}
              data-testid={`mobile-tab-${tab.id}`}
              data-guide-target={`nav-${tab.id}`}
              onPointerEnter={() => prefetchRoute(tab.id)}
              onFocus={() => prefetchRoute(tab.id)}
              onClick={() => onNavigate(tab.id)}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="occ-mobile-tab-highlight"
                />
              )}
              <span className="occ-mobile-tab-inner">
                <PageIcon name={tab.icon} size={20} strokeWidth={1.85} />
                <span>{tab.label}</span>
              </span>
            </button>
          );
        })}
        <button
          type="button"
          role="tab"
          aria-selected={selectedTabId === 'more'}
          aria-current={section === 'more' && !searchOpen ? 'page' : undefined}
          className={`occ-mobile-tab${selectedTabId === 'more' ? ' is-active' : ''}`}
          data-testid="mobile-tab-more"
          data-guide-target="nav-more"
          onPointerEnter={() => prefetchRoute('more')}
          onFocus={() => prefetchRoute('more')}
          onClick={() => onNavigate('more')}
        >
          {selectedTabId === 'more' && (
            <span
              aria-hidden="true"
              className="occ-mobile-tab-highlight"
            />
          )}
          <span className="occ-mobile-tab-inner">
            <Menu size={20} strokeWidth={1.85} aria-hidden="true" />
            <span>More</span>
          </span>
        </button>
      </div>
    </nav>
  );
}
