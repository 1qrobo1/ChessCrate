import { Bot, Compass, Database, KeyRound, Palette, SlidersHorizontal } from 'lucide-react';
import { useHorizontalTabFades } from './useHorizontalTabFades.js';

export const SETTINGS_SECTIONS = [
  { id: 'navigation', label: 'Navigation', icon: Compass, description: 'Top bar, folders and search shortcut.' },
  { id: 'review', label: 'Review & Engine', icon: SlidersHorizontal, description: 'Default engine depth for new reviews.' },
  { id: 'accounts', label: 'Accounts', icon: KeyRound, description: 'Public rating accounts and Lichess study import.' },
  { id: 'data', label: 'Data & Storage', icon: Database, description: 'Local storage status, storage protection, JSON backup and reset.' },
  { id: 'coach', label: 'Coach', icon: Bot, description: 'ChessCrate Coach features and provider.' },
  { id: 'appearance', label: 'Appearance', icon: Palette, description: 'Visual styles, Liquid Glass, navigation shell, and chess feedback.' }
];

export function SettingsSubnav({ active = 'review', onSelect }) {
  // Center the active tab before paint and keep mobile edge fades in sync.
  const [navRef] = useHorizontalTabFades(active);

  return <nav ref={navRef} className="settings-subnav" aria-label="Settings sections" data-testid="settings-subnav">
    {SETTINGS_SECTIONS.map(({ id, label, icon: Icon }) => <button
      key={id}
      type="button"
      className={`settings-subnav-item${active === id ? ' is-active' : ''}`}
      aria-current={active === id ? 'page' : undefined}
      data-testid={`settings-tab-${id}`}
      onClick={() => onSelect?.(id)}
    >
      <Icon size={16} aria-hidden="true" />
      <span>{label}</span>
    </button>)}
  </nav>;
}
