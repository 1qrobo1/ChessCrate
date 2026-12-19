const BOARD_SECTIONS = new Set([
  'telemetry', 'prophylaxis', 'audit', 'visualization', 'eval-drill', 'intuition-storm',
  'maneuvers', 'endgames', 'sandbox', 'matrix', 'analysis', 'sparring', 'puzzle-analysis',
  'woodpecker', 'mate-drill', 'quiet-moves', 'puzzles', 'shield', 'training', 'conversion'
]);

const FOCUSED_SECTIONS = new Set(['account', 'settings', 'coach']);

function layoutVariant(section) {
  if (BOARD_SECTIONS.has(section)) return 'board';
  if (FOCUSED_SECTIONS.has(section)) return 'focused';
  return 'hub';
}

/**
 * Height-matched route fallback used while a lazy page chunk loads. It uses the
 * shared layout archetypes and design tokens with no visible copy, so the
 * switch from fallback to page does not shift the page shell.
 */
export function PageSkeleton({ section = 'dashboard' }) {
  const variant = layoutVariant(section);
  const block = (minHeight) => ({
    minHeight,
    background: 'var(--muted)',
    borderRadius: 'var(--radius)'
  });
  return (
    <div
      className={`page occ-layout occ-layout-${variant} occ-route-skeleton`}
      data-testid="route-loading-fallback"
      data-variant={variant}
      aria-hidden="true"
    >
      <div className="occ-layout-head">
        <div className="occ-layout-head-titles">
          <span style={{ display: 'block', width: 'min(240px, 52%)', height: 24, background: 'var(--muted)', borderRadius: 'var(--radius)' }} />
        </div>
      </div>
      <div className="occ-layout-body" style={{ display: 'grid', gap: 16, minHeight: 'calc(100dvh - 180px)', alignContent: 'start' }}>
        <div style={block(variant === 'board' ? 460 : variant === 'focused' ? 280 : 200)} />
        <div style={block(variant === 'board' ? 140 : 160)} />
      </div>
    </div>
  );
}

export default PageSkeleton;
