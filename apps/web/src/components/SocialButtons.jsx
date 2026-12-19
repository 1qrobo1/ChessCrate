import { useEffect, useState } from 'react';
import { Github } from 'lucide-react';
import {
  INTERACTION_PREFERENCES_EVENT,
  INTERACTION_PREFERENCES_KEY,
  readInteractionPreferences
} from '../state/appearance.js';
import './social-buttons.css';

const GITHUB_REPO_URL = 'https://github.com/1qrobo1/OpenChessCoach';
const DISCORD_INVITE_URL = 'https://discord.gg/MArsSK8Hrc';

function DiscordIcon({ size = 16 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z" />
    </svg>
  );
}

const NETWORKS = {
  github: {
    prefKey: 'githubButton',
    href: GITHUB_REPO_URL,
    label: 'GitHub',
    aria: 'ChessCrate on GitHub',
    testId: 'github-link',
    Icon: Github
  },
  discord: {
    prefKey: 'discordButton',
    href: DISCORD_INVITE_URL,
    label: 'Discord',
    aria: 'ChessCrate on Discord',
    testId: 'discord-link',
    Icon: DiscordIcon
  }
};

function readVisible(prefKey) {
  return readInteractionPreferences()[prefKey] !== false;
}

// Each social link is on by default and can be turned off in
// Settings › Appearance. Every shell reads the same saved preference.
function useSocialButtonVisible(prefKey) {
  const [visible, setVisible] = useState(() => readVisible(prefKey));
  useEffect(() => {
    const sync = () => setVisible(readVisible(prefKey));
    const onStorage = (event) => { if (event.key === INTERACTION_PREFERENCES_KEY) sync(); };
    window.addEventListener(INTERACTION_PREFERENCES_EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(INTERACTION_PREFERENCES_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, [prefKey]);
  return visible;
}

function SocialButton({ network, variant = 'pill', onClick }) {
  const { prefKey, href, label, aria, testId, Icon } = NETWORKS[network];
  const visible = useSocialButtonVisible(prefKey);
  if (!visible) return null;
  const shared = {
    href,
    target: '_blank',
    rel: 'noopener noreferrer',
    'data-testid': testId,
    'aria-label': aria,
    title: aria,
    onClick
  };
  const className = `occ-social-btn occ-${network}-btn`;
  if (variant === 'sidebar') {
    return (
      <a {...shared} className={`occ-sidebar-link ${className}`}>
        <Icon size={17} />
        <span className="occ-sidebar-label">{label}</span>
      </a>
    );
  }
  if (variant === 'dock') {
    return (
      <a {...shared} className={`occ-dock-item ${className}`}>
        <Icon size={16} />
      </a>
    );
  }
  if (variant === 'mobile') {
    return (
      <a {...shared} className={`occ-mobile-sheet-item occ-mobile-more-social ${className}`}>
        <Icon size={16} />
        <span>{label}</span>
      </a>
    );
  }
  return (
    <a {...shared} className={`occ-pill is-icon-only ${className}`}>
      <Icon size={16} />
    </a>
  );
}

export function SocialButtons({ variant = 'pill', onClick }) {
  return (
    <>
      <SocialButton network="github" variant={variant} onClick={onClick} />
      <SocialButton network="discord" variant={variant} onClick={onClick} />
    </>
  );
}
