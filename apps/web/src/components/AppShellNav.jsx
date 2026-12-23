import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronRight, ChevronUp,
  Folder, Trophy
} from 'lucide-react';
import {
  MessageSquareIcon, PanelLeftCloseIcon, PanelLeftOpenIcon, SearchIcon, SettingsIcon, XIcon,
  useAnimatedIconMap
} from './icons/animated/index.js';
import { pageById, shortcutLabel } from '../state/navigation.js';
import {
  UI_STYLE_EVENT, applySidebarCollapsed, readNavShell, readSidebarCollapsed
} from '../state/ui-styles.js';
import {
  LANDSCAPE_DESKTOP_EVENT,
  LANDSCAPE_DESKTOP_KEY,
  MOBILE_IMMERSIVE_QUERY,
  MOBILE_LANDSCAPE_QUERY,
  ORIENTATION_LANDSCAPE_QUERY,
  readCurrentViewportState,
  resolveSingleAxisChrome
} from '../state/immersive-layout.js';
import { PageIcon, TopBar } from './topbar.jsx';
import { BarEditStrip } from './bar-editor.jsx';
import { BrandLogo, BrandMark } from './BrandLogo.jsx';
import { SocialButtons } from './SocialButtons.jsx';
import { prefetchRoute } from '../routes/lazy-pages.js';

// The mobile tab bar owns the only WebGL/three.js import in the shell. Keep it
// in its own chunk so desktop first loads never download that runtime, while
// the fixed-position bar mounts as soon as its chunk arrives on phones.
const loadMobileBottomNav = () => import('./MobileBottomNav.jsx');
const MobileBottomNav = lazy(() => loadMobileBottomNav().then((module) => ({ default: module.MobileBottomNav })));
if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  try {
    if (window.matchMedia('(max-width: 768px)').matches) void loadMobileBottomNav();
  } catch (_error) { /* The Suspense boundary still loads the tab bar on mount. */ }
}

function useOutsideDismiss(ref, active, onClose) {
  useEffect(() => {
    if (!active) return undefined;
    const onPointerDown = (e) => { if (!ref.current?.contains(e.target)) onClose(); };
    const onKeyDown = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [ref, active, onClose]);
}

function useFallbackMobileViewport(controlled) {
  const [matches, setMatches] = useState(
    () => readCurrentViewportState().isMobileViewport
  );
  useEffect(() => {
    if (typeof controlled === 'boolean' || typeof window === 'undefined') return undefined;
    const queries = [
      window.matchMedia(MOBILE_IMMERSIVE_QUERY),
      window.matchMedia(MOBILE_LANDSCAPE_QUERY),
      window.matchMedia(ORIENTATION_LANDSCAPE_QUERY)
    ];
    const sync = () => setMatches(readCurrentViewportState().isMobileViewport);
    const onStorage = (event) => { if (event.key === LANDSCAPE_DESKTOP_KEY) sync(); };
    sync();
    queries.forEach((mql) => mql.addEventListener('change', sync));
    window.addEventListener(LANDSCAPE_DESKTOP_EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      queries.forEach((mql) => mql.removeEventListener('change', sync));
      window.removeEventListener(LANDSCAPE_DESKTOP_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, [controlled]);
  return typeof controlled === 'boolean' ? controlled : matches;
}

export function AppShellNav(props) {
  const {
    layout, section, rating, ratingView, onNavigate, onOpenSearch, onOpenSettings, onOpenFeedback,
    editing, selectedKey, onSelectItem, onRemoveItem, onMoveItem,
    onCustomise, onDone, onReset, onGridLock, onGridSize, onReplaceLayout,
    onRestore, announcement, isMobileViewport: controlledMobileViewport
  } = props;

  const isMobileViewport = useFallbackMobileViewport(controlledMobileViewport);
  const [shell, setShell] = useState(readNavShell);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readSidebarCollapsed);
  const [flyoutFolderId, setFlyoutFolderId] = useState(null);
  const [flyoutTop, setFlyoutTop] = useState(140);
  const [dockFlyoutLeft, setDockFlyoutLeft] = useState(null);
  const [openFolders, setOpenFolders] = useState({});
  const [dockOverflowRight, setDockOverflowRight] = useState(false);
  const [sidebarOverflowBelow, setSidebarOverflowBelow] = useState(false);
  const flyoutRef = useRef(null);
  const dockBarRef = useRef(null);
  const sidebarNavRef = useRef(null);
  const navIcons = useAnimatedIconMap();

  useOutsideDismiss(flyoutRef, Boolean(flyoutFolderId), () => setFlyoutFolderId(null));

  useEffect(() => {
    const node = dockBarRef.current;
    if (!node) { setDockOverflowRight(false); return undefined; }
    const sync = () => setDockOverflowRight(node.scrollWidth - node.scrollLeft - node.clientWidth > 2);
    const onWheel = (event) => {
      if (event.ctrlKey || node.scrollWidth <= node.clientWidth + 1) return;
      const vertical = Math.abs(event.deltaY) >= Math.abs(event.deltaX);
      const rawDelta = vertical ? event.deltaY : event.deltaX;
      const delta = event.deltaMode === 1 ? rawDelta * 16 : rawDelta;
      if (!delta) return;
      node.scrollLeft += delta;
      if (vertical) event.preventDefault();
    };
    sync();
    node.addEventListener('scroll', sync, { passive: true });
    node.addEventListener('wheel', onWheel, { passive: false });
    let observer = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(sync);
      observer.observe(node);
    }
    window.addEventListener('resize', sync);
    return () => {
      node.removeEventListener('scroll', sync);
      node.removeEventListener('wheel', onWheel);
      observer?.disconnect();
      window.removeEventListener('resize', sync);
    };
  }, [shell, layout, editing, isMobileViewport]);

  useEffect(() => {
    const node = sidebarNavRef.current;
    if (!node) { setSidebarOverflowBelow(false); return undefined; }
    const sync = () => setSidebarOverflowBelow(node.scrollHeight - node.scrollTop - node.clientHeight > 2);
    sync();
    node.addEventListener('scroll', sync, { passive: true });
    let observer = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(sync);
      observer.observe(node);
    }
    const mutationObserver = typeof MutationObserver !== 'undefined' ? new MutationObserver(sync) : null;
    mutationObserver?.observe(node, { childList: true, subtree: true });
    window.addEventListener('resize', sync);
    return () => {
      node.removeEventListener('scroll', sync);
      observer?.disconnect();
      mutationObserver?.disconnect();
      window.removeEventListener('resize', sync);
    };
  }, [shell, layout, openFolders, sidebarCollapsed, editing]);

  useEffect(() => {
    const sync = (event) => {
      const next = event?.detail?.shell || readNavShell();
      setShell(next);
      setSidebarCollapsed(
        typeof event?.detail?.sidebarCollapsed === 'boolean'
          ? event.detail.sidebarCollapsed
          : readSidebarCollapsed()
      );
    };
    window.addEventListener(UI_STYLE_EVENT, sync);
    return () => window.removeEventListener(UI_STYLE_EVENT, sync);
  }, []);

  const toggleSidebarCollapsed = () => {
    const next = !sidebarCollapsed;
    setFlyoutFolderId(null);
    setSidebarCollapsed(next);
    applySidebarCollapsed(next, { persist: true });
  };

  const toggleSidebarFolder = (folderId, event) => {
    if (sidebarCollapsed) {
      if (flyoutFolderId === folderId) {
        setFlyoutFolderId(null);
      } else {
        const rect = event?.currentTarget?.getBoundingClientRect?.();
        if (rect) {
          const maxTop = Math.max(24, window.innerHeight - 280);
          setFlyoutTop(Math.max(16, Math.min(maxTop, Math.round(rect.top))));
        }
        setFlyoutFolderId(folderId);
      }
      return;
    }
    setOpenFolders((prev) => ({ ...prev, [folderId]: !prev[folderId] }));
  };

  const toggleDockFolder = (folderId, event) => {
    if (flyoutFolderId === folderId) {
      setFlyoutFolderId(null);
      return;
    }
    const wrapRect = flyoutRef.current?.getBoundingClientRect?.();
    const btnRect = event?.currentTarget?.getBoundingClientRect?.();
    if (wrapRect && btnRect) {
      const center = (btnRect.left - wrapRect.left) + (btnRect.width / 2);
      const halfPopover = 120;
      const clamped = Math.max(halfPopover, Math.min(wrapRect.width - halfPopover, center));
      setDockFlyoutLeft(Math.round(clamped));
    } else {
      setDockFlyoutLeft(null);
    }
    setFlyoutFolderId(folderId);
  };

  const moveWithinGroup = (groupEntries, key, delta) => {
    if (!onMoveItem) return;
    const pos = groupEntries.findIndex((entry) => entry.key === key);
    const targetPos = pos + delta;
    if (pos < 0 || targetPos < 0 || targetPos >= groupEntries.length) return;
    const targetKey = groupEntries[targetPos].key;
    const targetLayoutIndex = layout.items.findIndex((item) => item.key === targetKey);
    if (targetLayoutIndex >= 0) onMoveItem(key, targetLayoutIndex);
  };

  const chrome = resolveSingleAxisChrome({
    isMobileViewport,
    isImmersiveMode: false,
    desktopShell: shell
  });

  // =========================================================================
  // MOBILE (<= 768px): THE iOS NATIVE STANDARD
  // Physically unmount ALL top headers and desktop shells from the React tree.
  // Return ONLY the translucent glass bottom tab bar.
  // =========================================================================
  if (chrome.mountMobileTabBar && !chrome.mountDesktopChrome) {
    return (
      <Suspense fallback={null}>
        <MobileBottomNav
          section={section}
          searchOpen={Boolean(props.searchOpen)}
          onNavigate={onNavigate}
          onOpenSearch={onOpenSearch}
          onOpenFeedback={onOpenFeedback}
        />
      </Suspense>
    );
  }

  // =========================================================================
  // DESKTOP (> 768px): ONE VIEWPORT, ONE NAVIGATION AXIS
  // MobileBottomNav is physically omitted from the desktop React tree.
  // =========================================================================
  if (shell === 'topbar') {
    return <TopBar {...props} />;
  }

  const navEntries = layout.items
    .map((item) => {
      if (item.key.startsWith('pin:')) {
        const page = pageById(item.key.slice(4));
        return page ? { kind: 'page', key: item.key, item, page } : null;
      }
      if (item.key.startsWith('folder:')) {
        const folder = layout.folders.find((f) => f.id === item.key.split(':')[1]);
        return folder ? { kind: 'folder', key: item.key, item, folder } : null;
      }
      return null;
    })
    .filter(Boolean);

  const folders = navEntries
    .filter((entry) => entry.kind === 'folder')
    .map((entry) => entry.folder);

  const hint = shortcutLabel(layout.search.shortcut, typeof navigator !== 'undefined' ? navigator.platform : '');
  const view = ratingView || { state: 'estimated', label: `Estimated ${rating}`, title: 'Estimated training rating.' };
  const openAccountOrSettings = () => onNavigate('settings', 'accounts');

  const editStripNode = editing ? (
    <div className="occ-shell-edit-wrap">
      <BarEditStrip
        layout={layout}
        announcement={announcement}
        onDone={onDone}
        onReset={onReset}
        onGridLock={onGridLock}
        onGridSize={onGridSize}
        onReplaceLayout={onReplaceLayout}
        onRestore={onRestore}
      />
    </div>
  ) : null;

  // =========================================================================
  // 1. FLOATING GLASS DOCK SHELL (Single-axis bottom dock, zero top header)
  // =========================================================================
  if (shell === 'dock') {
    const activeFlyout = folders.find((f) => f.id === flyoutFolderId) || null;
    const dockEntries = navEntries.filter((entry) => entry.kind === 'folder' || entry.page.id !== 'dashboard');
    return (
      <>
        {editStripNode}

        <nav className="occ-dock-wrap" aria-label="Floating workspace dock" data-testid="shell-dock" ref={flyoutRef}>
          {activeFlyout && !editing && (
            <div
              className="occ-dock-flyout"
              role="menu"
              aria-label={`${activeFlyout.name} pages`}
              style={dockFlyoutLeft != null ? { left: `${dockFlyoutLeft}px` } : undefined}
            >
              <span className="occ-menu-eyebrow">{activeFlyout.name}</span>
              {activeFlyout.pages.map((pageId) => {
                const page = pageById(pageId);
                if (!page) return null;
                return (
                  <button
                    key={page.id}
                    type="button"
                    role="menuitem"
                    className={`occ-menu-link${section === page.id ? ' is-active' : ''}`}
                    onPointerEnter={() => prefetchRoute(page.id)}
                    onFocus={() => prefetchRoute(page.id)}
                    onClick={() => { setFlyoutFolderId(null); onNavigate(page.id); }}
                  >
                    <PageIcon name={page.icon} size={15} />
                    <span>{page.label}</span>
                  </button>
                );
              })}
            </div>
          )}
          <div ref={dockBarRef} className={`occ-dock-bar${editing ? ' is-editing' : ''}${dockOverflowRight ? ' has-overflow-right' : ''}`}>
            <button
              type="button"
              className="occ-dock-brand"
              onClick={() => onNavigate('dashboard')}
              title="ChessCrate — Today"
              aria-label="ChessCrate home"
            >
              <BrandMark size={24} />
            </button>
            <button
              type="button"
              className={`occ-dock-item${section === 'dashboard' ? ' is-active' : ''}`}
              aria-current={section === 'dashboard' ? 'page' : undefined}
              onClick={() => onNavigate('dashboard')}
              {...navIcons.hoverProps('dock-home')}
            >
              <PageIcon ref={navIcons.setRef('dock-home')} name="home" size={17} />
              <span>Today</span>
            </button>
            {dockEntries.map((entry, idx) => {
              const { key } = entry;
              const isSelected = editing && selectedKey === key;
              if (entry.kind === 'folder') {
                const { folder } = entry;
                const isOpen = !editing && flyoutFolderId === folder.id;
                const hasActiveChild = folder.pages.includes(section);
                return (
                  <div key={key} className={`occ-dock-slot${editing ? ' is-editing' : ''}${isSelected ? ' is-selected' : ''}`} data-bar-item={key}>
                    <button
                      type="button"
                      className={`occ-dock-item${isOpen || (hasActiveChild && !editing) ? ' is-active' : ''}`}
                      aria-expanded={isOpen}
                      aria-haspopup="menu"
                      onClick={(event) => (editing ? onSelectItem?.(key) : toggleDockFolder(folder.id, event))}
                    >
                      <Folder size={16} aria-hidden="true" />
                      <span>{folder.name}</span>
                      {!editing && (
                        <ChevronUp
                          size={13}
                          aria-hidden="true"
                          className={`occ-dock-folder-chevron${isOpen ? ' is-open' : ''}`}
                        />
                      )}
                    </button>
                    {editing && (
                      <span className="occ-nav-edit-controls" role="group" aria-label={`Edit ${folder.name} folder`}>
                        <button
                          type="button"
                          className="occ-nav-edit-btn"
                          disabled={idx === 0}
                          aria-label={`Move ${folder.name} left`}
                          title="Move left"
                          onClick={() => moveWithinGroup(dockEntries, key, -1)}
                        >
                          <ArrowLeft size={12} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="occ-nav-edit-btn"
                          disabled={idx === dockEntries.length - 1}
                          aria-label={`Move ${folder.name} right`}
                          title="Move right"
                          onClick={() => moveWithinGroup(dockEntries, key, 1)}
                        >
                          <ArrowRight size={12} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="occ-nav-edit-btn is-danger"
                          aria-label={`Remove ${folder.name}`}
                          title="Remove from bar"
                          onClick={() => onRemoveItem?.(key)}
                        >
                          <XIcon size={12} aria-hidden="true" />
                        </button>
                      </span>
                    )}
                  </div>
                );
              }
              const { page } = entry;
              return (
                <div key={key} className={`occ-dock-slot${editing ? ' is-editing' : ''}${isSelected ? ' is-selected' : ''}`} data-bar-item={key}>
                  <button
                    type="button"
                    className={`occ-dock-item${section === page.id && !editing ? ' is-active' : ''}`}
                    data-guide-target={`nav-${page.id}`}
                    aria-current={section === page.id ? 'page' : undefined}
                    onPointerEnter={() => { if (!editing) prefetchRoute(page.id); }}
                    onClick={() => (editing ? onSelectItem?.(key) : onNavigate(page.id))}
                    {...navIcons.hoverProps(`dock-${key}`)}
                    onFocus={() => {
                      if (!editing) prefetchRoute(page.id);
                      navIcons.hoverProps(`dock-${key}`).onFocus();
                    }}
                  >
                    <PageIcon ref={navIcons.setRef(`dock-${key}`)} name={page.icon} size={17} />
                    <span>{page.label}</span>
                  </button>
                  {editing && (
                    <span className="occ-nav-edit-controls" role="group" aria-label={`Edit ${page.label}`}>
                      <button
                        type="button"
                        className="occ-nav-edit-btn"
                        disabled={idx === 0}
                        aria-label={`Move ${page.label} left`}
                        title="Move left"
                        onClick={() => moveWithinGroup(dockEntries, key, -1)}
                      >
                        <ArrowLeft size={12} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="occ-nav-edit-btn"
                        disabled={idx === dockEntries.length - 1}
                        aria-label={`Move ${page.label} right`}
                        title="Move right"
                        onClick={() => moveWithinGroup(dockEntries, key, 1)}
                      >
                        <ArrowRight size={12} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="occ-nav-edit-btn is-danger"
                        aria-label={`Remove ${page.label}`}
                        title="Remove from bar"
                        onClick={() => onRemoveItem?.(key)}
                      >
                        <XIcon size={12} aria-hidden="true" />
                      </button>
                    </span>
                  )}
                </div>
              );
            })}
            <span className="occ-dock-divider" aria-hidden="true" />
            <button
              type="button"
              className="occ-dock-item"
              onClick={onOpenSearch}
              title={`Search (${hint})`}
              aria-label={`Search (${hint})`}
              {...navIcons.hoverProps('dock-search')}
            >
              <SearchIcon ref={navIcons.setRef('dock-search')} size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="occ-dock-item"
              onClick={openAccountOrSettings}
              title={view.title}
              aria-label={view.label}
            >
              <Trophy size={16} aria-hidden="true" />
            </button>
            {onOpenFeedback && (
              <button
                type="button"
                className="occ-dock-item"
                data-testid="feedback-trigger"
                onClick={onOpenFeedback}
                title="Suggest a change"
                aria-label="Suggest a change"
                {...navIcons.hoverProps('dock-feedback')}
              >
                <MessageSquareIcon ref={navIcons.setRef('dock-feedback')} size={16} aria-hidden="true" />
              </button>
            )}
            <SocialButtons variant="dock" />
            <button
              type="button"
              className={`occ-dock-item${section === 'settings' ? ' is-active' : ''}`}
              data-testid="dock-settings-btn"
              data-guide-target="nav-settings"
              onClick={onOpenSettings}
              title="Settings & Customise"
              aria-label="Settings"
              aria-current={section === 'settings' ? 'page' : undefined}
              {...navIcons.hoverProps('dock-settings')}
            >
              <SettingsIcon ref={navIcons.setRef('dock-settings')} size={17} aria-hidden="true" />
            </button>
          </div>
        </nav>
      </>
    );
  }

  // =========================================================================
  // 2. UNIFIED COLLAPSIBLE LEFT SIDEBAR SHELL (236px expanded <-> 68px icon rail)
  // One component, same preset icons, same order & groups in both states.
  // =========================================================================
  const activeFlyout = sidebarCollapsed ? (folders.find((f) => f.id === flyoutFolderId) || null) : null;
  const sidebarEntries = navEntries.filter(
    (entry) => entry.kind === 'folder' || (entry.page.id !== 'dashboard' && entry.page.id !== 'settings')
  );

  return (
    <>
      <aside
        className={`occ-sidebar${sidebarCollapsed ? ' is-collapsed' : ''}${editing ? ' is-editing' : ''}`}
        aria-label="Workspace navigation"
        data-testid="shell-sidebar"
        data-collapsed={sidebarCollapsed ? 'true' : 'false'}
        ref={flyoutRef}
      >
        <div className={`occ-sidebar-head${sidebarCollapsed ? ' is-collapsed' : ''}`}>
          <button
            type="button"
            className="occ-sidebar-brand"
            onClick={() => onNavigate('dashboard')}
            title="ChessCrate — Today"
            aria-label="ChessCrate home"
          >
            <BrandLogo size={24} />
          </button>
          <button
            type="button"
            className="occ-sidebar-collapse-btn"
            data-testid="sidebar-collapse-toggle"
            onClick={toggleSidebarCollapsed}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!sidebarCollapsed}
            {...navIcons.hoverProps('sidebar-collapse')}
          >
            {sidebarCollapsed
              ? <PanelLeftOpenIcon ref={navIcons.setRef('sidebar-collapse')} size={17} aria-hidden="true" />
              : <PanelLeftCloseIcon ref={navIcons.setRef('sidebar-collapse')} size={17} aria-hidden="true" />}
          </button>
        </div>

        <button
          type="button"
          className="occ-sidebar-search"
          data-testid="sidebar-command-trigger"
          onClick={onOpenSearch}
          title={`Search (${hint})`}
          aria-label={`Open Command Palette (${hint})`}
          {...navIcons.hoverProps('sidebar-search')}
        >
          <SearchIcon ref={navIcons.setRef('sidebar-search')} size={17} aria-hidden="true" />
          <span className="occ-sidebar-label">Jump to…</span>
          <kbd className="occ-kbd occ-sidebar-label">{hint}</kbd>
        </button>

        <nav
          ref={sidebarNavRef}
          className={`occ-sidebar-nav${sidebarOverflowBelow ? ' has-overflow-below' : ''}`}
          aria-label="Primary navigation"
          aria-expanded={!sidebarCollapsed}
        >
          <div className="occ-sidebar-group" data-testid="sidebar-group-primary">
            <button
              type="button"
              className={`occ-sidebar-link${section === 'dashboard' ? ' is-active' : ''}`}
              data-nav-id="dashboard"
              data-nav-icon="home"
              data-guide-target="nav-dashboard"
              title="Dashboard"
              aria-label="Dashboard"
              aria-current={section === 'dashboard' ? 'page' : undefined}
              onClick={() => onNavigate('dashboard')}
              {...navIcons.hoverProps('sidebar-home')}
            >
              <PageIcon ref={navIcons.setRef('sidebar-home')} name="home" size={17} />
              <span className="occ-sidebar-label">Dashboard</span>
            </button>
            {sidebarEntries.map((entry, idx) => {
              const { key } = entry;
              const isSelected = editing && selectedKey === key;
              if (entry.kind === 'folder') {
                const { folder } = entry;
                const isOpen = sidebarCollapsed
                  ? flyoutFolderId === folder.id
                  : Boolean(openFolders[folder.id]);
                const hasActiveChild = folder.pages.includes(section);
                return (
                  <div key={key} className="occ-sidebar-folder" data-bar-item={key}>
                    <div className={`occ-sidebar-row${editing ? ' is-editing' : ''}${isSelected ? ' is-selected' : ''}`}>
                      <button
                        type="button"
                        className={`occ-sidebar-link${(isOpen || hasActiveChild) && !editing ? ' is-active' : ''}`}
                        data-nav-id={`folder-${folder.id}`}
                        data-nav-icon="folder"
                        title={`${folder.name} folder`}
                        aria-label={`${folder.name} folder`}
                        aria-expanded={isOpen}
                        onClick={(event) => (editing ? onSelectItem?.(key) : toggleSidebarFolder(folder.id, event))}
                      >
                        <Folder size={17} aria-hidden="true" />
                        <span className="occ-sidebar-label">{folder.name}</span>
                        {!sidebarCollapsed && !editing && (
                          <ChevronRight
                            size={14}
                            aria-hidden="true"
                            className={`occ-sidebar-folder-chevron${isOpen ? ' is-open' : ''}`}
                          />
                        )}
                      </button>
                      {editing && !sidebarCollapsed && (
                        <span className="occ-nav-edit-controls" role="group" aria-label={`Edit ${folder.name} folder`}>
                          <button
                            type="button"
                            className="occ-nav-edit-btn"
                            disabled={idx === 0}
                            aria-label={`Move ${folder.name} up`}
                            title="Move up"
                            onClick={() => moveWithinGroup(sidebarEntries, key, -1)}
                          >
                            <ArrowUp size={12} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="occ-nav-edit-btn"
                            disabled={idx === sidebarEntries.length - 1}
                            aria-label={`Move ${folder.name} down`}
                            title="Move down"
                            onClick={() => moveWithinGroup(sidebarEntries, key, 1)}
                          >
                            <ArrowDown size={12} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="occ-nav-edit-btn is-danger"
                            aria-label={`Remove ${folder.name}`}
                            title="Remove from sidebar"
                            onClick={() => onRemoveItem?.(key)}
                          >
                            <XIcon size={12} aria-hidden="true" />
                          </button>
                        </span>
                      )}
                    </div>
                    {!sidebarCollapsed && isOpen && !editing && (
                      <div className="occ-sidebar-sub" role="group" aria-label={`${folder.name} pages`}>
                        {folder.pages.map((pageId) => {
                          const page = pageById(pageId);
                          if (!page) return null;
                          return (
                              <button
                                key={page.id}
                                type="button"
                                className={`occ-sidebar-sub-link${section === page.id ? ' is-active' : ''}`}
                                aria-current={section === page.id ? 'page' : undefined}
                                onPointerEnter={() => prefetchRoute(page.id)}
                                onClick={() => onNavigate(page.id)}
                                {...navIcons.hoverProps(`sub-${page.id}`)}
                                onFocus={() => {
                                  prefetchRoute(page.id);
                                  navIcons.hoverProps(`sub-${page.id}`).onFocus();
                                }}
                              >
                                <PageIcon ref={navIcons.setRef(`sub-${page.id}`)} name={page.icon} size={15} />
                                <span>{page.label}</span>
                              </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }
              const { page } = entry;
              return (
                <div
                  key={key}
                  className={`occ-sidebar-row${editing ? ' is-editing' : ''}${isSelected ? ' is-selected' : ''}`}
                  data-bar-item={key}
                >
                  <button
                    type="button"
                    className={`occ-sidebar-link${section === page.id && !editing ? ' is-active' : ''}`}
                    data-nav-id={page.id}
                    data-nav-icon={page.icon}
                    data-guide-target={`nav-${page.id}`}
                    title={page.label}
                    aria-label={page.label}
                    aria-current={section === page.id ? 'page' : undefined}
                    onPointerEnter={() => { if (!editing) prefetchRoute(page.id); }}
                    onClick={() => (editing ? onSelectItem?.(key) : onNavigate(page.id))}
                    {...navIcons.hoverProps(`sidebar-${key}`)}
                    onFocus={() => {
                      if (!editing) prefetchRoute(page.id);
                      navIcons.hoverProps(`sidebar-${key}`).onFocus();
                    }}
                  >
                    <PageIcon ref={navIcons.setRef(`sidebar-${key}`)} name={page.icon} size={17} />
                    <span className="occ-sidebar-label">{page.label}</span>
                  </button>
                  {editing && !sidebarCollapsed && (
                    <span className="occ-nav-edit-controls" role="group" aria-label={`Edit ${page.label}`}>
                      <button
                        type="button"
                        className="occ-nav-edit-btn"
                        disabled={idx === 0}
                        aria-label={`Move ${page.label} up`}
                        title="Move up"
                        onClick={() => moveWithinGroup(sidebarEntries, key, -1)}
                      >
                        <ArrowUp size={12} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="occ-nav-edit-btn"
                        disabled={idx === sidebarEntries.length - 1}
                        aria-label={`Move ${page.label} down`}
                        title="Move down"
                        onClick={() => moveWithinGroup(sidebarEntries, key, 1)}
                      >
                        <ArrowDown size={12} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="occ-nav-edit-btn is-danger"
                        aria-label={`Remove ${page.label}`}
                        title="Remove from sidebar"
                        onClick={() => onRemoveItem?.(key)}
                      >
                        <XIcon size={12} aria-hidden="true" />
                      </button>
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </nav>

        <div className="occ-sidebar-foot">
          <button
            type="button"
            className={`occ-sidebar-link${section === 'settings' ? ' is-active' : ''}`}
            data-testid="sidebar-settings-btn"
            data-nav-id="settings"
            data-nav-icon="settings"
            data-guide-target="nav-settings"
            title="Settings & Customise"
            aria-label="Settings"
            aria-current={section === 'settings' ? 'page' : undefined}
            onPointerEnter={() => prefetchRoute('settings')}
            onFocus={() => prefetchRoute('settings')}
            onClick={onOpenSettings}
            {...navIcons.hoverProps('sidebar-settings')}
          >
            <SettingsIcon ref={navIcons.setRef('sidebar-settings')} size={17} aria-hidden="true" />
            <span className="occ-sidebar-label">Settings</span>
          </button>
          {onOpenFeedback && (
            <button
              type="button"
              className="occ-sidebar-link occ-feedback-nav-btn"
              data-testid="feedback-trigger"
              data-nav-id="feedback"
              data-nav-icon="feedback"
              title="Suggest a change"
              aria-label="Suggest a change"
              onClick={onOpenFeedback}
              {...navIcons.hoverProps('sidebar-feedback')}
            >
              <MessageSquareIcon ref={navIcons.setRef('sidebar-feedback')} size={17} aria-hidden="true" />
              <span className="occ-sidebar-label">Suggest a change</span>
            </button>
          )}
          <SocialButtons variant="sidebar" />
          <button
            type="button"
            className="occ-sidebar-rating"
            data-nav-id="rating"
            data-nav-icon="trophy"
            onPointerEnter={() => prefetchRoute('settings-accounts')}
            onFocus={() => prefetchRoute('settings-accounts')}
            onClick={openAccountOrSettings}
            title={view.title || view.label}
            aria-label={view.label}
          >
            <Trophy size={17} aria-hidden="true" />
            <span className="occ-sidebar-label">{view.label}</span>
          </button>
        </div>

        {activeFlyout && !editing && (
          <div
            className="occ-rail-flyout"
            role="menu"
            aria-label={`${activeFlyout.name} pages`}
            style={{ top: `${flyoutTop}px` }}
          >
            <span className="occ-menu-eyebrow">{activeFlyout.name}</span>
            {activeFlyout.pages.map((pageId) => {
              const page = pageById(pageId);
              if (!page) return null;
              return (
                <button
                  key={page.id}
                  type="button"
                  role="menuitem"
                  className={`occ-menu-link${section === page.id ? ' is-active' : ''}`}
                  onPointerEnter={() => prefetchRoute(page.id)}
                  onFocus={() => prefetchRoute(page.id)}
                  onClick={() => { setFlyoutFolderId(null); onNavigate(page.id); }}
                >
                  <PageIcon name={page.icon} size={15} />
                  <span>{page.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          className="occ-sidebar-edge-toggle"
          data-testid="sidebar-edge-toggle"
          onClick={toggleSidebarCollapsed}
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!sidebarCollapsed}
          title={sidebarCollapsed ? 'Click edge to expand sidebar' : 'Click edge to collapse sidebar'}
        />
      </aside>
      {editStripNode}
    </>
  );
}
