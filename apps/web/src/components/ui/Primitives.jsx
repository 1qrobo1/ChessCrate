import { isValidElement, useEffect, useId, useRef } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import './primitives.css';

/* ── Shared UI components with backward-compatible legacy aliases ────────── */

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={`occ-btn occ-btn-${variant}${size === 'compact' ? ' is-compact' : size === 'icon' ? ' is-icon' : ''}${className ? ` ${className}` : ''}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Badge({ tone = 'default', className = '', children, ...props }) {
  return (
    <span className={`occ-badge occ-badge-${tone}${className ? ` ${className}` : ''}`} {...props}>
      {children}
    </span>
  );
}

export function Input({ className = '', ...props }) {
  return <input className={`occ-input${className ? ` ${className}` : ''}`} {...props} />;
}

export function Tabs({ items = [], active = '', onChange = null, label = 'Tabs', className = '' }) {
  return (
    <div className={`occ-tabs${className ? ` ${className}` : ''}`} role="tablist" aria-label={label}>
      {items.map((item) => {
        const id = typeof item === 'string' ? item : item.id;
        const itemLabel = typeof item === 'string' ? item : item.label;
        const isActive = active === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`occ-tab${isActive ? ' is-active' : ''}`}
            onClick={() => onChange?.(id)}
          >
            {itemLabel}
          </button>
        );
      })}
    </div>
  );
}

export function Sheet({ open = false, onClose = null, title = null, side = 'right', className = '', children }) {
  const titleId = useId();
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || typeof document === 'undefined') return undefined;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      const preferred = panel?.querySelector('[data-autofocus]');
      const first = preferred || panel?.querySelector('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
      (first || closeRef.current)?.focus?.();
    }, 0);
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = [...panel.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
        .filter((element) => element.getAttribute('aria-hidden') !== 'true' && element.getClientRects().length > 0);
      if (!focusable.length) { event.preventDefault(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !panel.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown, true);
      const previous = previousFocusRef.current;
      if (previous && previous.isConnected) previous.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div
      className="occ-sheet-root"
      data-side={side}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : 'Panel'}
    >
      <button type="button" className="occ-sheet-backdrop" aria-label="Close" tabIndex={-1} onClick={onClose} />
      <div ref={panelRef} className={`occ-sheet${className ? ` ${className}` : ''}`}>
        <header className="occ-sheet-head">
          {title && <h2 id={titleId} className="occ-sheet-title">{title}</h2>}
          <button ref={closeRef} type="button" className="occ-sheet-close" aria-label="Close" onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        <div className="occ-sheet-body">{children}</div>
      </div>
    </div>
  );
}

export function PageShell({
  eyebrow = null,
  title = null,
  subtitle = null,
  actions = null,
  compact = false,
  wide = false,
  className = '',
  testId = undefined,
  children
}) {
  const hasHeader = Boolean(eyebrow || title || subtitle || actions);
  return (
    <div
      className={`occ-page-shell${wide ? ' is-wide' : ''}${className ? ` ${className}` : ''}`.trim()}
      data-testid={testId}
    >
      {hasHeader && (
        <header className={`occ-page-shell-head${compact ? ' is-compact' : ''}`}>
          <div className="occ-page-shell-titles">
            {eyebrow && <span className="occ-page-shell-eyebrow">{eyebrow}</span>}
            {title && <h1 className="occ-page-shell-title">{title}</h1>}
            {subtitle && <p className="occ-page-shell-sub">{subtitle}</p>}
          </div>
          {actions && <div className="occ-page-shell-actions">{actions}</div>}
        </header>
      )}
      {children}
    </div>
  );
}

/* ── Layout Archetypes ─────────────────────────────────────────────────────
   Every route uses exactly one of these four shared layouts:
   - BoardPageLayout       2-column board-first workspace, compact header, no subtitle
   - ReviewWorkspaceLayout board-first review workspace (454px desktop board)
   - HubPageLayout         compact header + responsive module grid
   - FocusedColumnLayout   constrained single column with flat separator sections
   ────────────────────────────────────────────────────────────────────────── */

export function BoardPageLayout({
  eyebrow = null,
  title = null,
  actions = null,
  className = '',
  testId = undefined,
  ariaLabel = undefined,
  children
}) {
  const hasHeader = Boolean(eyebrow || title || actions);
  return (
    <div
      className={`page occ-layout occ-layout-board${className ? ` ${className}` : ''}`}
      data-layout="board"
      data-testid={testId}
      aria-label={ariaLabel}
    >
      {hasHeader && (
        <header className="occ-layout-head">
          <div className="occ-layout-head-titles">
            {eyebrow && <span className="occ-layout-eyebrow">{eyebrow}</span>}
            {title && <h1 className="occ-layout-title">{title}</h1>}
          </div>
          {actions && <div className="occ-layout-actions">{actions}</div>}
        </header>
      )}
      {children}
    </div>
  );
}

export function ReviewWorkspaceLayout({
  className = '',
  testId = undefined,
  ariaLabel = 'Review workspace',
  innerRef = undefined,
  children
}) {
  return (
    <div
      ref={innerRef}
      className={`occ-review-layout${className ? ` ${className}` : ''}`}
      data-layout="review"
      data-testid={testId}
      aria-label={ariaLabel}
    >
      {children}
    </div>
  );
}

export function HubPageLayout({
  eyebrow = null,
  title = null,
  subtitle = null,
  actions = null,
  className = '',
  testId = undefined,
  children
}) {
  const hasHeader = Boolean(eyebrow || title || subtitle || actions);
  return (
    <div
      className={`page occ-layout occ-layout-hub${className ? ` ${className}` : ''}`}
      data-layout="hub"
      data-testid={testId}
    >
      {hasHeader && (
        <header className="occ-layout-head">
          <div className="occ-layout-head-titles">
            {eyebrow && <span className="occ-layout-eyebrow">{eyebrow}</span>}
            {title && <h1 className="occ-layout-title">{title}</h1>}
            {subtitle && <p className="occ-layout-sub">{subtitle}</p>}
          </div>
          {actions && <div className="occ-layout-actions">{actions}</div>}
        </header>
      )}
      <div className="occ-layout-body">{children}</div>
    </div>
  );
}

export function FocusedColumnLayout({
  eyebrow = null,
  title = null,
  subtitle = null,
  actions = null,
  className = '',
  testId = undefined,
  children
}) {
  const hasHeader = Boolean(eyebrow || title || actions);
  return (
    <div
      className={`page occ-layout occ-layout-focused${className ? ` ${className}` : ''}`}
      data-layout="focused"
      data-testid={testId}
    >
      {hasHeader && (
        <header className="occ-layout-head">
          <div className="occ-layout-head-titles">
            {eyebrow && <span className="occ-layout-eyebrow">{eyebrow}</span>}
            {title && <h1 className="occ-layout-title">{title}</h1>}
          </div>
          {actions && <div className="occ-layout-actions">{actions}</div>}
        </header>
      )}
      {subtitle && <p className="occ-layout-sub">{subtitle}</p>}
      {children}
    </div>
  );
}

export function Card({
  eyebrow = null,
  title = null,
  subtitle = null,
  titleId = undefined,
  meta = null,
  action = null,
  footer = null,
  compact = false,
  className = '',
  testId = undefined,
  ariaLabel = undefined,
  id = undefined,
  hidden = false,
  adaptiveRegion = undefined,
  children
}) {
  const hasHeader = Boolean(eyebrow || title || subtitle || meta || action);
  return (
    <section
      id={id}
      hidden={hidden || undefined}
      data-adaptive-region={adaptiveRegion}
      className={`occ-card occ-bento-card${compact ? ' is-compact' : ''}${className ? ` ${className}` : ''}`}
      data-testid={testId}
      aria-labelledby={titleId}
      aria-label={!titleId ? ariaLabel : undefined}
    >
      {hasHeader && (
        <div className="occ-bento-card-head">
          <div className="occ-bento-card-head-main">
            {eyebrow && <span className="occ-bento-card-eyebrow">{eyebrow}</span>}
            {title && <h2 id={titleId} className="occ-bento-card-title">{title}</h2>}
            {subtitle && <p className="occ-bento-card-subtitle">{subtitle}</p>}
          </div>
          {(meta || action) && (
            <div className="occ-bento-card-head-right">
              {meta && <span className="occ-bento-card-meta">{meta}</span>}
              {action}
            </div>
          )}
        </div>
      )}
      <div className="occ-bento-card-body">{children}</div>
      {footer && <div className="occ-bento-card-foot">{footer}</div>}
    </section>
  );
}

export const BentoCard = Card;

export function MetricTile({
  label,
  value,
  sub = null,
  badge = null,
  tone = 'default',
  inset = false,
  title = undefined,
  className = '',
  testId = undefined
}) {
  return (
    <div
      className={`occ-metric-tile${inset ? ' is-inset' : ''}${tone !== 'default' ? ` is-${tone}` : ''}${className ? ` ${className}` : ''}`}
      title={title}
      data-testid={testId}
    >
      <span className="occ-metric-label">{label}</span>
      <div className="occ-metric-value-row">
        <strong className="occ-metric-value">{value}</strong>
        {badge}
      </div>
      {sub && <span className="occ-metric-sub">{sub}</span>}
    </div>
  );
}

export function FilterBar({
  searchValue = undefined,
  onSearchChange = null,
  searchPlaceholder = 'Search…',
  searchId = undefined,
  searchLabel = 'Search',
  searchTestId = undefined,
  segments = null,
  activeSegment = '',
  onSegmentChange = null,
  segmentLabel = 'Filter',
  segmentTestId = undefined,
  actions = null,
  children = null,
  className = '',
  testId = undefined
}) {
  const showSearch = typeof onSearchChange === 'function';
  const showSegments = Array.isArray(segments) && segments.length > 0 && typeof onSegmentChange === 'function';
  const trailing = actions || children;
  return (
    <div className={`occ-filter-bar${className ? ` ${className}` : ''}`} data-testid={testId}>
      {showSearch && (
        <label className="occ-filter-search" htmlFor={searchId}>
          <Search size={15} aria-hidden="true" />
          <span className="sr-only">{searchLabel}</span>
          <input
            id={searchId}
            data-testid={searchTestId}
            type="search"
            autoComplete="off"
            aria-label={searchLabel}
            value={searchValue ?? ''}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={searchPlaceholder}
          />
        </label>
      )}
      {showSegments && (
        <div className="occ-filter-segments" role="group" data-segmented="true" aria-label={segmentLabel} data-testid={segmentTestId}>
          {segments.map((seg) => {
            const isActive = activeSegment === seg.id;
            return (
              <button
                key={seg.id}
                type="button"
                className={`occ-filter-seg-btn${isActive ? ' is-active' : ''}`}
                aria-pressed={isActive}
                data-testid={seg.testId}
                disabled={seg.disabled}
                onClick={() => onSegmentChange(seg.id)}
              >
                {seg.icon ? <span className="occ-filter-seg-icon" aria-hidden="true">{seg.icon}</span> : null}
                {seg.label}
              </button>
            );
          })}
        </div>
      )}
      {trailing && <div className="occ-filter-actions">{trailing}</div>}
    </div>
  );
}

export function EmptyState({
  icon: Icon = null,
  title,
  description = null,
  actions = null,
  action = null,
  loading = false,
  compact = false,
  className = '',
  testId = undefined
}) {
  const renderedActions = actions || action;
  return (
    <div
      className={`occ-empty-state${compact ? ' is-compact' : ''}${className ? ` ${className}` : ''}`}
      data-testid={testId}
      role={loading ? 'status' : undefined}
    >
      {(loading || Icon) && (
        <span className="occ-empty-state-icon" aria-hidden="true">
          {loading
            ? <Loader2 size={18} className="occ-empty-spin" />
            : (isValidElement(Icon) ? Icon : <Icon size={18} />)}
        </span>
      )}
      {title && <h3 className="occ-empty-state-title">{title}</h3>}
      {description && <p className="occ-empty-state-desc">{description}</p>}
      {renderedActions && <div className="occ-empty-state-actions">{renderedActions}</div>}
    </div>
  );
}

export function BoardWorkspace({
  board,
  rail,
  secondary = null,
  className = '',
  boardClassName = '',
  railClassName = '',
  boardLabel = 'Chessboard workspace',
  railLabel = 'Workspace controls',
  testId = undefined
}) {
  return (
    <div className={`occ-board-workspace${className ? ` ${className}` : ''}`} data-testid={testId}>
      <section className={`occ-board-workspace-main${boardClassName ? ` ${boardClassName}` : ''}`} aria-label={boardLabel}>
        {board}
      </section>
      <aside className={`occ-board-workspace-rail${railClassName ? ` ${railClassName}` : ''}`} aria-label={railLabel}>
        {rail}
      </aside>
      {secondary && (
        <div className="occ-board-workspace-secondary">
          {secondary}
        </div>
      )}
    </div>
  );
}

export function BoardFrame({
  className = '',
  testId = undefined,
  ariaLabel = undefined,
  children
}) {
  return (
    <div
      className={`occ-board-frame${className ? ` ${className}` : ''}`}
      data-testid={testId}
      aria-label={ariaLabel}
    >
      {children}
    </div>
  );
}

export function RailSection({
  eyebrow = null,
  title = null,
  titleId = undefined,
  titleAs = 'h2',
  meta = null,
  action = null,
  divided = false,
  compact = false,
  className = '',
  testId = undefined,
  ariaLabel = undefined,
  id = undefined,
  hidden = false,
  adaptiveRegion = undefined,
  children
}) {
  const hasHeader = Boolean(eyebrow || title || meta || action);
  const TitleTag = titleAs === 'h1' ? 'h1' : 'h2';
  return (
    <section
      id={id}
      hidden={hidden || undefined}
      data-adaptive-region={adaptiveRegion}
      className={`occ-rail-section${divided ? ' is-divided' : ''}${compact ? ' is-compact' : ''}${className ? ` ${className}` : ''}`}
      data-testid={testId}
      aria-labelledby={titleId}
      aria-label={!titleId ? ariaLabel : undefined}
    >
      {hasHeader && (
        <div className="occ-rail-section-head">
          <div className="occ-rail-section-head-main">
            {eyebrow && <span className="occ-rail-section-eyebrow">{eyebrow}</span>}
            {title && <TitleTag id={titleId} className="occ-rail-section-title">{title}</TitleTag>}
          </div>
          {(meta || action) && (
            <div className="occ-rail-section-head-right">
              {meta && <span className="occ-rail-section-meta">{meta}</span>}
              {action}
            </div>
          )}
        </div>
      )}
      <div className="occ-rail-section-body">{children}</div>
    </section>
  );
}

export function Separator({ className = '', orientation = 'horizontal' }) {
  return (
    <hr
      className={`occ-separator occ-section-divider${orientation === 'vertical' ? ' is-vertical' : ''}${className ? ` ${className}` : ''}`}
      aria-hidden="true"
    />
  );
}

export function SectionDivider({ className = '' }) {
  return <Separator className={className} />;
}
