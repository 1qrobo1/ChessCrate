// Bundled local SVG platform marks (never hotlinked favicons). Chess.com uses
// its green pawn emblem; Lichess uses a minimalist knight that inherits
// currentColor so it stays crisp on dark, light, and Style Studio surfaces.
const PLATFORM_META = Object.freeze({
  chesscom: { label: 'Chess.com' },
  lichess: { label: 'Lichess' }
});

function normalizePlatform(value) {
  const provider = String(value || '').trim().toLowerCase().replace(/\./g, '');
  if (provider === 'chesscom' || provider === 'chess.com') return 'chesscom';
  if (provider === 'lichess' || provider === 'lichess.org') return 'lichess';
  return '';
}

export function PlatformIcon({
  platform = '',
  provider = '',
  size = 16,
  className = '',
  title = '',
  label = '',
  decorative = false
} = {}) {
  const id = normalizePlatform(platform || provider);
  if (!id) return null;
  const meta = PLATFORM_META[id];
  const pixels = Math.max(14, Math.min(20, Number(size) || 16));
  const accessibleLabel = label || title || meta.label;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={pixels}
      height={pixels}
      viewBox="0 0 24 24"
      className={`platform-icon platform-icon-${id}${className ? ` ${className}` : ''}`}
      data-platform={id}
      data-testid={`platform-icon-${id}`}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : accessibleLabel}
      title={decorative ? undefined : title || accessibleLabel}
      aria-hidden={decorative ? 'true' : undefined}
      focusable="false"
    >
      {!decorative && <title>{accessibleLabel}</title>}
      {id === 'chesscom' ? (
        <>
          {/* Chess.com green (#81B64C) comes from --brand-chesscom in tokens.css. */}
          <circle cx="12" cy="12" r="10.3" style={{ fill: 'var(--brand-chesscom)' }} stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.2" />
          <circle cx="12" cy="7.4" r="2.7" fill="#FFFFFF" />
          <path fill="#FFFFFF" d="M12 9.9c-1.1 1.9-2.7 3.7-4 5.4-.9 1.2-.2 2.9 1.4 3.1h5.2c1.6-.2 2.3-1.9 1.4-3.1-1.3-1.7-2.9-3.5-4-5.4z" />
          <rect x="7.1" y="17.7" width="9.8" height="2.3" rx="1.15" fill="#FFFFFF" />
        </>
      ) : (
        <path fill="currentColor" d="M5.8 20.8h12.4v-2H5.8v2zm1.2-2.9h10.4v-2c0-2-1-3.8-2.8-4.9-.9-.6-1.6-1.5-1.9-2.6l-.4-1.4 2.1-1.4c.4-.3.6-.8.4-1.3-.2-.5-.7-.8-1.2-.7l-2.4.5-1.6-1.9c-.4-.4-1-.5-1.4-.2-.4.4-.5 1-.2 1.4l1.1 1.4-2.9 3.1c-.3.3-.4.8-.2 1.2l1.1 1.4-1.7 2.5c-.3.5-.2 1.1.2 1.5l1.7 1.2v2.2z" />
      )}
    </svg>
  );
}

export default PlatformIcon;
