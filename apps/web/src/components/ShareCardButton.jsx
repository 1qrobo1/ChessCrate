import { useEffect, useRef, useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { canNativeShareFiles, exportShareCard } from '../utils/share-cards.js';

/**
 * Compact, zero-bloat share card trigger using existing button classes only.
 * Runs Canvas rendering synchronously inside the click handler so Safari/WebKit
 * keeps the user-gesture token for `ClipboardItem` promise passing.
 */
export function ShareCardButton({
  renderCard,
  label = 'Share Card',
  testId = '',
  title = 'Copy or share PNG card',
  className = 'secondary compact',
  mode = 'auto',
  iconSize = 13
}) {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const flashStatus = (text) => {
    setStatus(text);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setStatus('');
    }, 2200);
  };

  const handleClick = () => {
    if (busy || typeof renderCard !== 'function') return;
    let rendered;
    try {
      rendered = renderCard();
    } catch (_error) {
      flashStatus('Unavailable');
      return;
    }
    if (!rendered) {
      flashStatus('Unavailable');
      return;
    }
    setBusy(true);
    const resolvedMode = mode === 'auto'
      ? (canNativeShareFiles() ? 'share' : 'copy')
      : mode;
    Promise.resolve(exportShareCard(rendered, { mode: resolvedMode }))
      .then((result) => {
        flashStatus(result?.status || (result?.ok ? 'Saved PNG' : 'Unavailable'));
      })
      .catch(() => {
        flashStatus('Unavailable');
      })
      .finally(() => {
        setBusy(false);
      });
  };

  const isSuccess = status === 'Copied' || status === 'Shared' || status === 'Saved PNG';
  return (
    <button
      type="button"
      className={className}
      data-testid={testId || undefined}
      title={title}
      disabled={busy}
      onClick={handleClick}
    >
      {isSuccess ? <Check size={iconSize} aria-hidden="true" /> : <Share2 size={iconSize} aria-hidden="true" />}
      <span>{status || label}</span>
    </button>
  );
}
