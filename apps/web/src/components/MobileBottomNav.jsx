import { useEffect, useMemo, useState } from 'react';
import { Menu } from 'lucide-react';
import {
  MOBILE_PRIMARY_TABS,
  resolveMobileActiveTab
} from '../state/mobile-nav.js';
import { PageIcon } from './topbar.jsx';
import { GlassLayer, GlassLens, GlassStyles } from './liquid-glass';
import { UI_STYLE_EVENT } from '../state/ui-styles.js';
import { prefetchRoute } from '../routes/lazy-pages.js';

function readDocumentDarkTone() {
  if (typeof document === 'undefined') return true;
  return document.documentElement.dataset.uiTone !== 'light';
}

export function MobileBottomNav({ section, searchOpen = false, onNavigate }) {
  const [isDarkTone, setIsDarkTone] = useState(readDocumentDarkTone);

  const activeTab = resolveMobileActiveTab(section);

  useEffect(() => {
    const syncTone = () => setIsDarkTone(readDocumentDarkTone());
    window.addEventListener(UI_STYLE_EVENT, syncTone);
    return () => window.removeEventListener(UI_STYLE_EVENT, syncTone);
  }, []);

  const selectedTabId = searchOpen || activeTab === 'more' ? 'more' : activeTab;

  const barOptics = useMemo(() => ({
    dispersion: 0,
    caustic: 0,
    mirror: 0.25,
    borderColor: isDarkTone ? '#ffffff' : '#0f172a',
    borderAlpha: isDarkTone ? 0.14 : 0.08,
    borderWidth: 1,
    dark: {
      tint: 0.72,
      tintColor: '#12151a',
      borderColor: '#ffffff',
      borderAlpha: 0.14
    }
  }), [isDarkTone]);

  return (
    <>
      <GlassStyles />
      <nav
        data-glass-host=""
        aria-label="Mobile navigation"
        className="occ-mobile-tabbar"
        data-testid="mobile-bottom-nav"
      >
        <GlassLayer
          material="clear"
          tint={isDarkTone ? 0.72 : 0.76}
          blur={0.48}
          swell={false}
          pull={false}
          optics={barOptics}
        />

        <div
          role="tablist"
          aria-orientation="horizontal"
          aria-label="Mobile navigation tabs"
          data-glass-host=""
          className="occ-mobile-tabbar-grid"
        >
          <GlassLens value={selectedTabId} orientation="horizontal" />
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
                    data-glass-highlight=""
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
                data-glass-highlight=""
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
    </>
  );
}
