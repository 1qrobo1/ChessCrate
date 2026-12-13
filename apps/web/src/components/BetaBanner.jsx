import { useEffect, useState } from 'react';
import { MessageSquare, X } from 'lucide-react';
import './beta-feedback.css';

export const BETA_NOTICE_STORAGE_KEY = 'occ_beta_notice_v1_dismissed';

function readDismissed() {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(BETA_NOTICE_STORAGE_KEY) === '1';
  } catch (_err) {
    return false;
  }
}

export function BetaBanner({ onOpenFeedback }) {
  const [dismissed, setDismissed] = useState(readDismissed);

  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === BETA_NOTICE_STORAGE_KEY) {
        setDismissed(event.newValue === '1');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  if (dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(BETA_NOTICE_STORAGE_KEY, '1');
    } catch (_err) { /* keep dismissed in memory */ }
  };

  return (
    <div className="occ-beta-banner" role="region" aria-label="Public beta notice" data-testid="beta-banner">
      <div className="occ-beta-banner-inner">
        <span className="occ-beta-pill" aria-hidden="true">BETA</span>
        <p className="occ-beta-banner-text">
          <span className="occ-beta-copy-full">
            Early beta · Core Stockfish analysis runs free in your browser with no account required.
          </span>
          <span className="occ-beta-copy-compact">
            Early beta · Free local analysis, no account needed.
          </span>
        </p>
        <div className="occ-beta-banner-actions">
          {typeof onOpenFeedback === 'function' && (
            <button
              type="button"
              className="occ-beta-banner-link"
              data-testid="beta-banner-feedback"
              onClick={onOpenFeedback}
            >
              <MessageSquare size={13} aria-hidden="true" />
              <span>Feedback</span>
            </button>
          )}
          <button
            type="button"
            className="occ-beta-banner-close"
            data-testid="beta-banner-dismiss"
            onClick={handleDismiss}
            aria-label="Dismiss beta notice"
            title="Dismiss notice"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
