import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, Database, Download, HardDrive, RefreshCw, Shield, ShieldCheck, Trash2, Upload
} from 'lucide-react';
import {
  LOCAL_BACKUP_MAX_BYTES,
  LOCAL_BACKUP_RESTORED_EVENT,
  LOCAL_DATA_WIPED_EVENT,
  buildFullLocalBackupPayload,
  collectLocalStorageTelemetry,
  formatStorageBytes,
  importFullLocalBackupText,
  requestPersistentStorage,
  wipeAllLocalBrowserData
} from '../state/local-backup.js';
import { APP_BETA_VERSION } from './FeedbackModal.jsx';
import { Badge, BentoCard, Button, MetricTile, RailSection } from './ui/Primitives.jsx';

export function SettingsDataPanel({
  library = [],
  games = [],
  openingProgress = null,
  accountSync,
  navigation,
  onClearLichess
}) {
  const fileRef = useRef(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [protectBusy, setProtectBusy] = useState(false);
  const [protectStatus, setProtectStatus] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [telemetry, setTelemetry] = useState({
    supported: false,
    persisted: false,
    usage: 0,
    quota: 0,
    percent: 0,
    savedGames: 0,
    reviewedGames: 0,
    blunderPuzzles: 0,
    queuedReviews: 0,
    woodpeckerProgress: 0,
    openingMastery: 0
  });

  const setStatus = (text, error = false) => setNotice({ text, error });

  const refreshTelemetry = useCallback(async () => {
    const next = await collectLocalStorageTelemetry({ library, games, openingProgress });
    setTelemetry(next);
  }, [library, games, openingProgress]);

  useEffect(() => {
    refreshTelemetry();
  }, [refreshTelemetry]);

  useEffect(() => {
    const onRefresh = () => { refreshTelemetry(); };
    window.addEventListener(LOCAL_BACKUP_RESTORED_EVENT, onRefresh);
    window.addEventListener(LOCAL_DATA_WIPED_EVENT, onRefresh);
    return () => {
      window.removeEventListener(LOCAL_BACKUP_RESTORED_EVENT, onRefresh);
      window.removeEventListener(LOCAL_DATA_WIPED_EVENT, onRefresh);
    };
  }, [refreshTelemetry]);

  const handleProtectStorage = async () => {
    if (protectBusy) return;
    setProtectBusy(true);
    setProtectStatus('');
    try {
      const result = await requestPersistentStorage({ auto: false });
      await refreshTelemetry();
      let message = '';
      if (result.persisted) {
        message = 'Persistent storage enabled. This browser will protect your local games and reviews from cleanup.';
      } else if (!result.supported) {
        message = 'This browser does not support persistent storage. Export a JSON backup regularly to keep a copy safe.';
      } else {
        message = 'Browser kept standard storage mode (common in private windows or before installing the app). Use Export Backup anytime.';
      }
      setProtectStatus(message);
      setStatus(message);
    } catch (_err) {
      const message = 'Could not request persistent storage right now. Export a JSON backup regularly to keep a copy safe.';
      setProtectStatus(message);
      setStatus(message, true);
    } finally {
      setProtectBusy(false);
    }
  };

  const handleExportFullBackup = async () => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const payload = await buildFullLocalBackupPayload({ library, appVersion: APP_BETA_VERSION });
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `chesscrate-backup-${stamp}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      const reviewCount = payload.indexedDB?.reviews?.length || 0;
      const blunderCount = payload.indexedDB?.queueBlunders?.length || 0;
      setStatus(`Full local backup exported (${reviewCount} reviewed game${reviewCount === 1 ? '' : 's'}, ${blunderCount} blunder puzzle${blunderCount === 1 ? '' : 's'}).`);
    } catch (_err) {
      setStatus('Could not create the local backup file.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleImportBackupFile = async (file) => {
    if (!file) return;
    setNotice(null);
    if (file.size > LOCAL_BACKUP_MAX_BYTES) {
      setStatus('That backup file exceeds the 50 MB limit.', true);
      return;
    }
    setBusy(true);
    try {
      const text = await file.text();
      const result = await importFullLocalBackupText(text, { merge: false });
      if (!result.ok) {
        setStatus(result.error || 'Could not import that backup file.', true);
        return;
      }
      if (accountSync?.refresh) {
        Promise.resolve(accountSync.refresh()).catch(() => {});
      }
      await refreshTelemetry();
      setStatus(`Backup restored: ${result.reviewedCount} reviewed game${result.reviewedCount === 1 ? '' : 's'} and ${result.blunderCount} blunder puzzle${result.blunderCount === 1 ? '' : 's'} loaded.`);
    } catch (_err) {
      setStatus('Could not read or restore that backup file.', true);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReset = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await wipeAllLocalBrowserData();
      accountSync?.clearAllAccountData?.();
      onClearLichess?.();
      setConfirmReset(false);
      await refreshTelemetry();
      setStatus('All local browser games, reviews, blunders, and preferences have been wiped.');
    } catch (_err) {
      setStatus('Could not complete local reset.', true);
    } finally {
      setBusy(false);
    }
  };

  const usageSummary = telemetry.quota > 0
    ? `${formatStorageBytes(telemetry.usage)} / ${formatStorageBytes(telemetry.quota)}`
    : formatStorageBytes(telemetry.usage);

  return (
    <div className="occ-data-hub" data-testid="settings-data-panel">
      <RailSection
        divided
        eyebrow="Browser-only storage"
        title="Storage & data"
        meta={
          <Button
            variant="ghost"
            size="compact"
            data-testid="storage-telemetry-refresh"
            onClick={refreshTelemetry}
          >
            <RefreshCw size={14} aria-hidden="true" />
            Refresh
          </Button>
        }
      >
        <div className="occ-metric-grid" data-testid="storage-telemetry-metrics">
          <MetricTile
            label="Storage used"
            value={formatStorageBytes(telemetry.usage)}
            meta={telemetry.quota > 0 ? `${telemetry.percent}% of ${formatStorageBytes(telemetry.quota)}` : 'Browser storage limit'}
          />
          <MetricTile
            label="Protection"
            value={telemetry.persisted ? 'Protected' : 'Standard'}
            tone={telemetry.persisted ? 'good' : 'default'}
            meta={telemetry.persisted ? 'Persistent storage' : 'Standard storage'}
          />
          <MetricTile label="Saved games" value={telemetry.savedGames} />
          <MetricTile label="Reviewed games" value={telemetry.reviewedGames} />
          <MetricTile label="Blunder puzzles" value={telemetry.blunderPuzzles} />
          <MetricTile label="Woodpecker cycles" value={telemetry.woodpeckerProgress} />
          <MetricTile label="Opening mastery" value={telemetry.openingMastery} />
        </div>
      </RailSection>

      <RailSection
        divided
        eyebrow="Storage protection"
        title="Protect local storage"
        meta={
          <Badge
            tone={telemetry.persisted ? 'primary' : 'outline'}
            className={`occ-data-status-pill${telemetry.persisted ? ' is-protected' : ''}`}
            data-testid="storage-persist-status"
          >
            {telemetry.persisted
              ? <><CheckCircle2 size={14} aria-hidden="true" /> Persistent storage active</>
              : <><Shield size={14} aria-hidden="true" /> Standard browser storage</>}
          </Badge>
        }
      >
        <p className="occ-data-copy">
          ChessCrate runs in this browser with Stockfish 19. Requesting persistent storage asks your browser not to clear your games or drill progress when disk space runs low. Currently using <strong>{usageSummary}</strong>.
        </p>
        <div className="button-row">
          <Button
            variant="secondary"
            size="compact"
            data-testid="protect-local-storage-btn"
            disabled={protectBusy}
            onClick={handleProtectStorage}
          >
            <HardDrive size={14} aria-hidden="true" />
            {protectBusy ? 'Requesting…' : telemetry.persisted ? 'Verify Protection' : 'Protect Local Storage'}
          </Button>
        </div>
        {protectStatus && (
          <p
            className="occ-set-notice"
            role="status"
            aria-live="polite"
            data-testid="storage-protect-feedback"
            style={{ marginTop: 10 }}
          >
            {protectStatus}
          </p>
        )}
      </RailSection>

      <BentoCard
        eyebrow="Portable JSON backup"
        title="Export & restore everything"
        testId="local-backup-card"
      >
        <p className="occ-data-copy">
          Save a single versioned <code>.json</code> file containing your connected public usernames, reviewed games, blunder repeat pool, Woodpecker progress, opening mastery, background review queue, and Style Studio preferences. Restore it anytime on this or another device.
        </p>
        <div className="button-row">
          <Button
            variant="primary"
            size="compact"
            data-testid="local-backup-export"
            disabled={busy}
            onClick={handleExportFullBackup}
          >
            <Download size={14} aria-hidden="true" />
            Export Backup (.json)
          </Button>
          <Button
            variant="secondary"
            size="compact"
            data-testid="local-backup-import"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={14} aria-hidden="true" />
            Import Backup (.json)
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="occ-file-input"
            data-testid="local-backup-import-file"
            aria-label="Choose a ChessCrate local backup JSON file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              handleImportBackupFile(file);
              event.target.value = '';
            }}
          />
        </div>
      </BentoCard>

      <RailSection
        divided
        eyebrow="Danger zone"
        title="Guarded local reset"
      >
        <p className="occ-data-copy">
          Wipe all locally stored games, reviews, blunder puzzles, connected usernames, and preferences from this browser. Export a JSON backup first if you want to restore later.
        </p>
        {!confirmReset ? (
          <div className="button-row">
            <Button
              variant="secondary"
              size="compact"
              className="settings-data-clear"
              data-testid="local-reset-trigger"
              disabled={busy}
              onClick={() => setConfirmReset(true)}
            >
              <Trash2 size={14} aria-hidden="true" />
              Reset Local Data
            </Button>
          </div>
        ) : (
          <div
            className="occ-set-confirm"
            role="group"
            aria-label="Confirm wiping all local browser data"
            data-testid="local-reset-confirm-box"
          >
            <p>
              <AlertTriangle size={15} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 6 }} />
              Permanently wipe all saved games, engine reviews, blunder puzzles, Woodpecker progress, and settings from this browser?
            </p>
            <div className="button-row">
              <Button
                variant="ghost"
                size="compact"
                data-testid="local-reset-cancel"
                disabled={busy}
                onClick={() => setConfirmReset(false)}
              >
                Cancel
              </Button>
              <Button
                variant="secondary"
                size="compact"
                className="settings-data-clear"
                data-testid="local-reset-confirm"
                disabled={busy}
                onClick={handleConfirmReset}
              >
                <Trash2 size={14} aria-hidden="true" />
                Yes, wipe local data
              </Button>
            </div>
          </div>
        )}
      </RailSection>

      {notice && (
        <p
          className={notice.error ? 'occ-set-notice is-error' : 'occ-set-notice'}
          role={notice.error ? 'alert' : 'status'}
          aria-live="polite"
          data-testid="settings-data-notice"
        >
          {notice.text}
        </p>
      )}
      <p className="occ-set-trust">
        <Database size={13} aria-hidden="true" />
        <ShieldCheck size={13} aria-hidden="true" />
        Saved on this device · Analyzed with Stockfish 19
      </p>
    </div>
  );
}
