// Brand logo lockup delegating the emblem strictly to the canonical Mint Rook
// geometry in ChessCrateLogo.jsx.
import { ChessCrateLogo } from './ChessCrateLogo.jsx';

export function BrandMark({ size = 24, variant, className = '' }) {
  return (
    <ChessCrateLogo
      variant={variant}
      size={size}
      className={className}
      decorative
    />
  );
}

export function BrandLogo({ compact = false, size = 24, variant, className = '', showBeta = true }) {
  return (
    <span className={`occ-brand-lockup${compact ? ' is-compact' : ''}${className ? ` ${className}` : ''}`}>
      <BrandMark size={size} variant={variant} />
      {!compact && (
        <span className="occ-brand-word">
          Chess<span className="occ-brand-word-accent">Crate</span>
          {showBeta && <span className="occ-beta-badge" data-testid="beta-badge">BETA</span>}
        </span>
      )}
    </span>
  );
}
