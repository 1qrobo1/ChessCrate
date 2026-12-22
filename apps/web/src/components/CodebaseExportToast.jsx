import { useEffect, useState } from 'react';
import { Archive, Check, Download, Loader2, X } from 'lucide-react';
import {
  downloadCodebaseZip,
  fetchCodebaseExportInfo,
  formatByteSize
} from '../utils/codebase-export.js';

const DISMISS_STORAGE_KEY = 'occ.codebaseExportToastDismissed';

function readDismissed() {
  try {
    return window.sessionStorage.getItem(DISMISS_STORAGE_KEY) === '1';
  } catch (_error) {
    return false;
  }
}

// The codebase ZIP export only exists on the local Express API. Production
// builds (the static Cloudflare Worker, any static host, and previews) never
// mount the toast or probe the endpoint, so no button can ever hit a 404.
// Development mode probes the local API first and only then shows the toast.
function isHostedStaticDeploy() {
  try {
    return /\.workers\.dev$/i.test(window.location.hostname || '');
  } catch (_error) {
    return false;
  }
}

export function CodebaseExportToast() {
  const isStaticBuild = Boolean(import.meta.env?.PROD);
  const [dismissed, setDismissed] = useState(() => isStaticBuild || readDismissed());
  const [available, setAvailable] = useState(false);
  const [info, setInfo] = useState(null);
  const [status, setStatus] = useState('idle'); // 'idle' | 'packing' | 'done' | 'error'
  const [result, setResult] = useState(null);
  const [errorText, setErrorText] = useState('');

  useEffect(() => {
    if (dismissed || isStaticBuild) return undefined;
    if (isHostedStaticDeploy()) {
      setAvailable(false);
      return undefined;
    }
    const controller = new AbortController();
    let active = true;
    fetchCodebaseExportInfo(controller.signal)
      .then((data) => {
        if (!active) return;
        setInfo(data);
        setAvailable(true);
      })
      .catch(() => {
        if (active) setAvailable(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [dismissed, isStaticBuild]);

  if (dismissed || !available) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch (_error) { /* Ignore storage restrictions. */ }
  };

  const handleExport = async () => {
    if (status === 'packing') return;
    setStatus('packing');
    setErrorText('');
    try {
      const exported = await downloadCodebaseZip();
      setResult(exported);
      setStatus('done');
    } catch (error) {
      setErrorText(error?.message || 'Export failed.');
      setStatus('error');
    }
  };

  let subtitle = 'Full workspace · ZIP';
  if (status === 'packing') {
    subtitle = info?.fileCount
      ? `Packing ${info.fileCount.toLocaleString()} files…`
      : 'Packing workspace archive…';
  } else if (status === 'done' && result) {
    const countLabel = result.fileCount ? `${result.fileCount.toLocaleString()} files · ` : '';
    subtitle = `Saved ${countLabel}${formatByteSize(result.zipBytes)}`;
  } else if (status === 'error') {
    subtitle = errorText || 'Could not export ZIP';
  } else if (info?.fileCount) {
    subtitle = `${info.fileCount.toLocaleString()} files · ${formatByteSize(info.totalBytes)}`;
  }

  return (
    <aside
      className={`occ-export-toast${status === 'done' ? ' is-done' : ''}${status === 'error' ? ' is-error' : ''}`}
      aria-label="Export codebase archive"
      data-testid="codebase-export-toast"
      data-export-state={status}
    >
      <div className="occ-export-toast-icon" aria-hidden="true">
        {status === 'packing'
          ? <Loader2 size={16} className="occ-export-spin" />
          : status === 'done'
            ? <Check size={16} />
            : <Archive size={16} />}
      </div>

      <div className="occ-export-toast-copy" role="status" aria-live="polite">
        <span className="occ-export-toast-title">
          {status === 'done' ? 'Codebase exported' : 'Export codebase'}
        </span>
        <span className="occ-export-toast-meta">{subtitle}</span>
      </div>

      <button
        type="button"
        className="occ-export-toast-cta"
        onClick={handleExport}
        disabled={status === 'packing'}
        data-testid="codebase-export-zip-btn"
      >
        <Download size={14} aria-hidden="true" />
        <span>
          {status === 'packing'
            ? 'Packing…'
            : status === 'error'
              ? 'Retry'
              : status === 'done'
                ? 'Export again'
                : 'Export ZIP'}
        </span>
      </button>

      <button
        type="button"
        className="occ-export-toast-dismiss"
        onClick={dismiss}
        aria-label="Dismiss codebase export toast"
        data-testid="codebase-export-toast-dismiss"
      >
        <X size={15} aria-hidden="true" />
      </button>
    </aside>
  );
}
