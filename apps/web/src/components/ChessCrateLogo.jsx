// Single source of truth for the canonical ChessCrate Mint Rook logo.
// Uses exact integer coordinates with crispEdges and a fixed obsidian crate
// frame so the #76E2A3 rook stays sharp and high-contrast in both dark and
// light themes.

export function ChessCrateLogo({
  variant,
  size = 24,
  className = '',
  title = 'ChessCrate',
  decorative = false
}) {
  const resolvedVariant = variant || (size <= 20 ? 'compact' : 'full');
  const a11yProps = decorative
    ? { 'aria-hidden': 'true' }
    : { role: 'img', 'aria-label': title };
  const svgClassName = `occ-brand-svg${className ? ` ${className}` : ''}`;

  if (resolvedVariant === 'compact') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        className={svgClassName}
        {...a11yProps}
      >
        <rect x="0" y="0" width="16" height="16" fill="#242933" />
        <rect x="1" y="1" width="14" height="14" fill="#0E1114" />
        <g fill="#76E2A3">
          <rect x="3" y="2" width="2" height="2" />
          <rect x="7" y="2" width="2" height="2" />
          <rect x="11" y="2" width="2" height="2" />
          <rect x="3" y="4" width="10" height="2" />
          <rect x="5" y="6" width="6" height="6" />
          <rect x="3" y="12" width="10" height="2" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 40 40"
      shapeRendering="crispEdges"
      className={svgClassName}
      {...a11yProps}
    >
      {/* Outer crate border & obsidian frame */}
      <rect x="0" y="0" width="40" height="40" fill="#242933" />
      <rect x="2" y="2" width="36" height="36" fill="#0E1114" />
      {/* Subtle 2x2 inner checkerboard */}
      <rect x="5" y="5" width="15" height="15" fill="#181C22" />
      <rect x="20" y="5" width="15" height="15" fill="#111419" />
      <rect x="5" y="20" width="15" height="15" fill="#111419" />
      <rect x="20" y="20" width="15" height="15" fill="#181C22" />
      {/* Chunky Mint Rook */}
      <g fill="#76E2A3">
        <rect x="10" y="9" width="4" height="4" />
        <rect x="18" y="9" width="4" height="4" />
        <rect x="26" y="9" width="4" height="4" />
        <rect x="10" y="13" width="20" height="4" />
        <rect x="14" y="17" width="12" height="10" />
        <rect x="10" y="27" width="20" height="4" />
      </g>
    </svg>
  );
}
