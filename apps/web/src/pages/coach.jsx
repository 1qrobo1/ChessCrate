import { useEffect, useMemo, useRef, useState } from 'react';
import { InlineFeedbackStrip } from '../components/InlineFeedbackStrip.jsx';
import { analyzePosition, listOllamaModels } from '../api/client.js';
import {
  executeAppTool,
  getGeminiToolSchemas,
  getOpenAIToolSchemas,
  parseStructuredToolCalls
} from '../ai/app-tools.js';
import { buildGeminiEndpoint, buildGeminiHeaders } from '../ai/gemini-request.js';
import { useGameImport } from '../state/game-import.js';
import { mergeGames, persistGames, readStoredGames } from '../state/game-library.js';
import {
  readAnalysisDepth,
  readCoachConfig,
  readTrainingProgress,
  saveAnalysisDepth,
  saveCoachConfig
} from '../state/library.js';
import {
  clientEnginePool,
  readEngineMode,
  saveEngineMode
} from '../engine/stockfish-worker-pool.js';
import {
  ENGINE_PERF_MODE_EVENT,
  detectBrowserComputeCapabilities,
  readEngineMaxWorkers,
  readEnginePerfMode,
  readWakeLockBoostEnabled,
  saveEngineMaxWorkers,
  saveEnginePerfMode,
  saveWakeLockBoostEnabled
} from '../engine/browser-compute-boost.js';
import { takeCoachHandoff } from '../state/coach-handoff.js';
import {
  INTERACTION_PREFERENCES_EVENT, INTERACTION_PREFERENCES_KEY,
  readInteractionPreferences, saveInteractionPreferences
} from '../state/appearance.js';
import {
  LANDSCAPE_DESKTOP_EVENT, LANDSCAPE_DESKTOP_KEY,
  readLandscapeDesktopMode, saveLandscapeDesktopMode
} from '../state/immersive-layout.js';
import { requestLichessApi } from '../state/openings.js';
import { ArrowLeft, Bot, RefreshCw } from 'lucide-react';
import { SettingsSubnav } from '../components/settings-subnav.jsx';
import { RatingAccountsSettings } from '../components/rating-accounts.jsx';
import { SettingsDataPanel } from '../components/settings-data.jsx';
import { SettingsGroup, SettingsRow, SettingsStepper, SettingsToggle } from '../components/settings-controls.jsx';
import { SettingsNavigationPage } from './settings-navigation.jsx';
import { StyleStudioPage } from './style-studio.jsx';
import { PieceSetSettings } from '../components/piece-set-settings.jsx';
import { SyncComputeSettings } from '../components/sync-compute-settings.jsx';
import { Badge, EmptyState, FocusedColumnLayout, RailSection } from '../components/ui/Primitives.jsx';
import { friendlyErrorMessage } from '../utils/friendly-errors.js';
import { answerLocalChessConcept } from '../utils/coach-feedback.js';
import { ANALYSIS_DEPTH_MAX, ANALYSIS_DEPTH_MIN, LIGHT_ANALYSIS_DEPTH, STORAGE_KEYS } from '../config/app-constants.js';

const DEPTH_PRESETS = Object.freeze([
  { label: 'Fast', value: 10 },
  { label: 'Balanced', value: 14 },
  { label: 'Deep', value: 18 }
]);

function clampAnalysisDepth(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(ANALYSIS_DEPTH_MIN, Math.min(ANALYSIS_DEPTH_MAX, Math.round(parsed)));
}

const SETTINGS_SECTION_ALIASES = Object.freeze({
  account: 'accounts',
  storage: 'data',
  backup: 'data',
  engine: 'review',
  board: 'appearance'
});

const VALID_SETTINGS_SECTIONS = Object.freeze(['review', 'accounts', 'data', 'appearance', 'coach', 'navigation']);

function normalizeSettingsSection(id) {
  const mapped = SETTINGS_SECTION_ALIASES[id] || id;
  return VALID_SETTINGS_SECTIONS.includes(mapped) ? mapped : 'review';
}

export function SettingsPage({
  aiSettings,
  setAISettings,
  activeSection,
  onSelectSection,
  accountSync,
  navigation,
  connectedProfile = null,
  onRelaunchOnboarding = null,
  onReplayGuide = null,
  library = [],
  games = [],
  gameImport = null,
  openingProgress = null
}) {
  const [internalSection, setInternalSection] = useState('review');
  const currentSection = normalizeSettingsSection(activeSection || internalSection);
  const selectSection = (id) => {
    const resolved = normalizeSettingsSection(id);
    setInternalSection(resolved);
    onSelectSection?.(resolved);
    const nextPath = `/settings/${resolved}`;
    if (window.location.pathname !== nextPath) window.history.replaceState({}, '', nextPath);
    window.scrollTo({ top: 0, behavior: 'auto' });
    const ws = document.querySelector('.workspace-screen');
    if (ws) ws.scrollTop = 0;
  };
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const ws = document.querySelector('.workspace-screen');
    if (ws) ws.scrollTop = 0;
  }, [activeSection]);

  const [depth, setDepth] = useState(() => clampAnalysisDepth(readAnalysisDepth()) ?? 14);
  const [engineMode, setEngineMode] = useState(() => {
    if (readEngineMode() !== 'client') saveEngineMode('client');
    return 'client';
  });
  const [enginePerfMode, setEnginePerfMode] = useState(() => readEnginePerfMode());
  const [engineMaxWorkers, setEngineMaxWorkers] = useState(() => readEngineMaxWorkers());
  const [wakeLockBoost, setWakeLockBoost] = useState(() => readWakeLockBoostEnabled());
  const computeCaps = useMemo(() => detectBrowserComputeCapabilities(), []);
  const activeReviewWorkers = useMemo(
    () => clientEnginePool.reviewConcurrency(),
    // Recompute whenever performance mode or worker override changes.
    [enginePerfMode, engineMaxWorkers]
  );
  const activeInteractiveThreads = useMemo(
    () => clientEnginePool.interactiveThreads(),
    [enginePerfMode, engineMaxWorkers]
  );

  useEffect(() => {
    const syncPerf = () => {
      setEnginePerfMode(readEnginePerfMode());
      setEngineMaxWorkers(readEngineMaxWorkers());
      setWakeLockBoost(readWakeLockBoostEnabled());
    };
    window.addEventListener(ENGINE_PERF_MODE_EVENT, syncPerf);
    if (engineMode !== 'client') {
      saveEngineMode('client');
      setEngineMode('client');
    }
    return () => window.removeEventListener(ENGINE_PERF_MODE_EVENT, syncPerf);
  }, [engineMode]);

  const [lichessToken, setLichessToken] = useState(() => localStorage.getItem(STORAGE_KEYS.lichessToken) || '');
  const [lichessUsername, setLichessUsername] = useState(() => localStorage.getItem(STORAGE_KEYS.lichessUsername) || '');
  const [lichessStatus, setLichessStatus] = useState('');
  const [lichessStatusError, setLichessStatusError] = useState(false);
  const [checkingLichess, setCheckingLichess] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState('');
  const [syncFeedbackError, setSyncFeedbackError] = useState(false);
  const localGameImport = useGameImport({
    accounts: gameImport ? [] : (accountSync?.accounts || []),
    games: gameImport ? [] : (games || []),
    onAddGames: gameImport ? undefined : (incoming) => {
      try {
        const merged = mergeGames(readStoredGames(), incoming || []);
        persistGames(merged);
        window.dispatchEvent(new CustomEvent('occ:games-imported', { detail: { games: incoming || [] } }));
      } catch (_error) { /* The sync message still reports what was fetched. */ }
    }
  });
  const syncApi = gameImport || localGameImport;
  const syncAccounts = accountSync?.accounts || [];
  const runGameSync = async ({ full = false } = {}) => {
    if (!syncApi || syncApi.syncing) return;
    setSyncFeedbackError(false);
    setSyncFeedback(syncApi.online ? 'Checking connected accounts…' : 'You are offline. Reconnect, then retry.');
    if (!syncApi.online) { setSyncFeedbackError(true); return; }
    if (!syncAccounts.length) { setSyncFeedback('Connect an account first.'); setSyncFeedbackError(true); return; }
    try {
      const result = full && typeof syncApi.fullResync === 'function'
        ? await syncApi.fullResync()
        : await syncApi.syncAll({ force: true });
      const added = Number(result?.added) || 0;
      const message = result?.message || (added > 0 ? `Added ${added} new game${added === 1 ? '' : 's'}` : 'Already up to date');
      setSyncFeedback(message);
    } catch (error) {
      if (error?.name === 'AbortError') return;
      setSyncFeedback(friendlyErrorMessage(error, 'Could not sync games right now. Check your connection and try again.'));
      setSyncFeedbackError(true);
    }
  };
  const [coach, setCoach] = useState(readCoachConfig);
  const [saved, setSaved] = useState(false);
  const [ollamaModels, setOllamaModels] = useState([]);
  const [ollamaStatus, setOllamaStatus] = useState('');
  const [refreshModels, setRefreshModels] = useState(0);
  const [interactionPreferences, setInteractionPreferences] = useState(readInteractionPreferences);
  const [landscapeDesktopMode, setLandscapeDesktopMode] = useState(readLandscapeDesktopMode);

  useEffect(() => {
    const sync = (event) => setInteractionPreferences(event?.detail || readInteractionPreferences());
    const syncLandscape = (event) => setLandscapeDesktopMode(typeof event?.detail === 'boolean' ? event.detail : readLandscapeDesktopMode());
    const onStorage = (event) => {
      if (event.key === INTERACTION_PREFERENCES_KEY) sync();
      if (event.key === LANDSCAPE_DESKTOP_KEY) syncLandscape();
    };
    window.addEventListener(INTERACTION_PREFERENCES_EVENT, sync);
    window.addEventListener(LANDSCAPE_DESKTOP_EVENT, syncLandscape);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(INTERACTION_PREFERENCES_EVENT, sync);
      window.removeEventListener(LANDSCAPE_DESKTOP_EVENT, syncLandscape);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const updateInteractionPreference = (key, value) => setInteractionPreferences(saveInteractionPreferences({ [key]: value }));
  const updateLandscapeDesktopMode = (checked) => setLandscapeDesktopMode(saveLandscapeDesktopMode(checked));

  useEffect(() => {
    if (!aiSettings.enabled || !Object.values(aiSettings.features).some(Boolean)) { setOllamaStatus('Off'); return undefined; }
    if (coach.provider !== 'ollama') { setOllamaStatus(''); return undefined; }
    const controller = new AbortController();
    setOllamaStatus('Detecting models…');
    const timer = setTimeout(async () => {
      try {
        const data = await listOllamaModels(coach.baseUrl, { signal: controller.signal });
        setOllamaModels(data.models || []);
        setOllamaStatus(data.models?.length ? `${data.models.length} detected` : 'No models found');
      } catch (error) {
        if (error.name !== 'AbortError') {
          setOllamaModels([]);
          setOllamaStatus(friendlyErrorMessage(error, 'Could not reach the local Ollama server. Check that it is running and try again.'));
        }
      }
    }, 350);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [coach.provider, coach.baseUrl, refreshModels, aiSettings.enabled, aiSettings.features]);

  const handleDepthChange = (next) => {
    setSaved(false);
    const clamped = clampAnalysisDepth(next);
    if (clamped === null) return;
    setDepth(clamped);
    saveAnalysisDepth(clamped);
  };

  const save = () => {
    saveAnalysisDepth(depth);
    saveCoachConfig(coach);
    setSaved(true);
  };

  const removeCloudKey = () => {
    saveCoachConfig({ ...readCoachConfig(), apiKey: '' });
    setCoach((current) => ({ ...current, apiKey: '' }));
    setSaved(true);
  };

  const supportsHaptics = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && (navigator.maxTouchPoints > 0 || window.matchMedia?.('(pointer: coarse)').matches);

  const updateProvider = (provider) => {
    setSaved(false);
    setCoach((current) => ({
      ...current,
      provider,
      model: provider === 'ollama' ? 'llama3.2' : provider === 'cloud' ? 'gpt-4o-mini' : current.model,
      baseUrl: provider === 'ollama' ? 'http://127.0.0.1:11434' : provider === 'cloud' ? 'https://api.openai.com/v1' : current.baseUrl
    }));
  };

  const lichessControllerRef = useRef(null);
  useEffect(() => () => {
    lichessControllerRef.current?.abort();
    lichessControllerRef.current = null;
  }, []);

  const connectLichessToken = async () => {
    const token = lichessToken.trim();
    if (!token) { setLichessStatusError(true); setLichessStatus('Paste a Lichess token to connect.'); return; }
    lichessControllerRef.current?.abort();
    const controller = new AbortController();
    lichessControllerRef.current = controller;
    setCheckingLichess(true); setLichessStatusError(false); setLichessStatus('Verifying token…');
    try {
      const response = await requestLichessApi('/api/account', token, 'application/json', controller.signal);
      const account = await response.json();
      if (controller.signal.aborted) return;
      if (!account.username) throw new Error('Could not read Lichess username.');
      localStorage.setItem(STORAGE_KEYS.lichessToken, token);
      localStorage.setItem(STORAGE_KEYS.lichessUsername, account.username);
      setLichessUsername(account.username); setLichessStatusError(false); setLichessStatus(`Connected as ${account.username}.`);
    } catch (error) {
      if (controller.signal.aborted || error?.name === 'AbortError') return;
      setLichessStatusError(true);
      setLichessStatus(friendlyErrorMessage(error, 'Could not verify that Lichess token. Check your connection and try again.'));
    } finally {
      if (lichessControllerRef.current === controller) {
        lichessControllerRef.current = null;
        setCheckingLichess(false);
      }
    }
  };

  const removeLichessToken = () => {
    localStorage.removeItem(STORAGE_KEYS.lichessToken);
    localStorage.removeItem(STORAGE_KEYS.lichessUsername);
    setLichessToken(''); setLichessUsername(''); setLichessStatusError(false); setLichessStatus('Token removed.');
  };

  const clearLichessAccountState = () => {
    try {
      localStorage.removeItem(STORAGE_KEYS.lichessToken);
      localStorage.removeItem(STORAGE_KEYS.lichessUsername);
    } catch (_error) { /* Cleared in state below. */ }
    setLichessToken(''); setLichessUsername(''); setLichessStatusError(false); setLichessStatus('');
  };

  const updateAIEnabled = (enabled) => setAISettings((current) => ({
    ...current,
    setupComplete: true,
    enabled,
    features: enabled ? { ...current.features, coachChat: true } : current.features
  }));
  const updateAIFeature = (feature, enabled) => setAISettings((current) => ({
    ...current,
    setupComplete: true,
    features: { ...current.features, [feature]: enabled }
  }));

  if (currentSection === 'navigation') {
    return (
      <FocusedColumnLayout className="settings-shell settings-page">
        <SettingsSubnav active="navigation" onSelect={selectSection} />
        <SettingsNavigationPage {...navigation} />
      </FocusedColumnLayout>
    );
  }

  const stylesPinned = Boolean(navigation?.layout?.pinned?.includes('styles'));
  const sectionMeta = {
    review: { title: 'Review & Engine' },
    accounts: { title: 'Connected Accounts' },
    data: { title: 'Data & Local Storage' },
    appearance: { title: 'Appearance' },
    coach: { title: 'ChessCrate Coach' }
  }[currentSection] || { title: 'Settings' };

  return (
    <FocusedColumnLayout className="settings-shell settings-page">
      <SettingsSubnav active={currentSection} onSelect={selectSection} />
      <div className="settings-main">
        <header className="settings-head">
          <h1>{sectionMeta.title}</h1>
        </header>

        <div className="settings-stack">
          <div className={`settings-section${currentSection === 'review' ? ' is-active' : ''}`} id="settings-review">
            <SettingsGroup title="Engine">
              <SettingsRow
                title="Analysis depth"
                hint={`Plies searched per move in game reviews (${ANALYSIS_DEPTH_MIN}–${ANALYSIS_DEPTH_MAX})`}
                control={
                  <SettingsStepper
                    value={depth}
                    min={ANALYSIS_DEPTH_MIN}
                    max={ANALYSIS_DEPTH_MAX}
                    presets={DEPTH_PRESETS}
                    ariaLabel="Default engine depth"
                    onChange={handleDepthChange}
                  />
                }
              />
              <SettingsRow
                title="Light defaults"
                hint={`Sets review depth to Fast (${LIGHT_ANALYSIS_DEPTH}) for quicker reviews with lower CPU and battery use.`}
                control={
                  <button
                    type="button"
                    className="secondary compact"
                    data-testid="use-light-defaults"
                    onClick={() => handleDepthChange(LIGHT_ANALYSIS_DEPTH)}
                  >
                    Use light defaults
                  </button>
                }
              />
              <SettingsRow
                title="Engine runtime"
                htmlFor="settings-engine-runtime"
                hint="Runs in this browser"
                control={
                  <select
                    id="settings-engine-runtime"
                    className="occ-set-select"
                    data-testid="engine-runtime-select"
                    aria-label="Engine runtime"
                    value={engineMode}
                    onChange={(event) => {
                      const next = saveEngineMode(event.target.value);
                      setEngineMode(next);
                    }}
                  >
                    <option value="client">Browser (Recommended)</option>
                  </select>
                }
              />
              <>
                  <SettingsRow
                    title="CPU performance mode"
                    hint={`${computeCaps.cores} CPU threads · ${activeReviewWorkers} parallel analysis${computeCaps.threadedWasm ? ` · Multi-threaded engine (${activeInteractiveThreads}T)` : ''}`}
                    control={
                      <div className="occ-seg" role="group" data-segmented="true" aria-label="CPU performance mode" data-testid="engine-perf-mode-toggle">
                        <button
                          type="button"
                          data-testid="engine-perf-balanced"
                          className={enginePerfMode === 'balanced' ? 'is-active' : ''}
                          aria-pressed={enginePerfMode === 'balanced'}
                          onClick={() => {
                            const next = saveEnginePerfMode('balanced');
                            setEnginePerfMode(next);
                            clientEnginePool.reclaimIdle();
                          }}
                        >
                          Balanced
                        </button>
                        <button
                          type="button"
                          data-testid="engine-perf-turbo"
                          className={enginePerfMode === 'turbo' ? 'is-active' : ''}
                          aria-pressed={enginePerfMode === 'turbo'}
                          onClick={() => {
                            const next = saveEnginePerfMode('turbo');
                            setEnginePerfMode(next);
                            clientEnginePool.reclaimIdle();
                          }}
                        >
                          Turbo Boost
                        </button>
                      </div>
                    }
                  />
                  <SettingsRow
                    title="Parallel review engines"
                    htmlFor="settings-engine-workers"
                    hint="Engines running in parallel during batch review"
                    control={
                      <select
                        id="settings-engine-workers"
                        className="occ-set-select"
                        data-testid="engine-workers-select"
                        aria-label="Parallel review engines"
                        value={String(engineMaxWorkers)}
                        onChange={(event) => {
                          const next = saveEngineMaxWorkers(Number(event.target.value));
                          setEngineMaxWorkers(next);
                          clientEnginePool.reclaimIdle();
                        }}
                      >
                        <option value="0">Auto ({activeReviewWorkers} engines)</option>
                        {[1, 2, 4, 6, 8, 12, 16]
                          .filter((n) => n <= Math.max(4, computeCaps.cores))
                          .map((n) => (
                            <option key={n} value={String(n)}>
                              {n} engine{n === 1 ? '' : 's'}{n === computeCaps.cores ? ' (All cores)' : ''}
                            </option>
                          ))}
                      </select>
                    }
                  />
                  <SettingsToggle
                    title="Keep CPU awake during reviews"
                    hint={
                      computeCaps.wakeLockSupported || computeCaps.webLocksSupported
                        ? 'Keeps the engine at full speed during reviews'
                        : 'Requests higher CPU priority when supported'
                    }
                    checked={wakeLockBoost}
                    testId="engine-wake-lock-toggle"
                    onChange={(checked) => setWakeLockBoost(saveWakeLockBoostEnabled(checked))}
                  />
              </>
            </SettingsGroup>
            {typeof onReplayGuide === 'function' && (
              <SettingsGroup title="Interactive Guide">
                <SettingsRow
                  title="On-screen walkthrough"
                  hint="Replay the tour of key controls."
                  control={
                    <button
                      type="button"
                      className="secondary compact"
                      data-testid="settings-replay-guide"
                      data-guide-target="settings-replay-guide"
                      onClick={() => onReplayGuide()}
                    >
                      Replay Guide
                    </button>
                  }
                />
              </SettingsGroup>
            )}
          </div>

          <div className={`settings-section${currentSection === 'accounts' ? ' is-active' : ''}`} id="settings-accounts">
            {typeof onRelaunchOnboarding === 'function' && (
              <SettingsGroup title="Quick Setup">
                <SettingsRow
                  title={connectedProfile?.username ? `Connected as ${connectedProfile.username}` : 'Quick setup'}
                  hint={
                    connectedProfile?.username
                      ? `Provider: ${connectedProfile.provider === 'lichess' ? 'Lichess' : (connectedProfile.provider === 'demo' ? 'Demo Profile' : 'Chess.com')} · Saved locally on this device`
                      : 'Connect an account or load the demo profile.'
                  }
                  control={
                    <button
                      type="button"
                      className="secondary compact"
                      data-testid="settings-relaunch-onboarding"
                      onClick={() => onRelaunchOnboarding()}
                    >
                      Quick Setup
                    </button>
                  }
                />
              </SettingsGroup>
            )}
            <RatingAccountsSettings accountSync={accountSync} />
            <SettingsGroup title="Game sync" testId="settings-game-sync">
              <SettingsRow
                title="New games from connected accounts"
                hint={syncAccounts.length
                  ? 'Fetches only games added since the last sync. Full resync checks the complete archive again without removing saved reviews.'
                  : 'Connect a Chess.com or Lichess account first.'}
                control={
                  <div className="button-row">
                    <button
                      type="button"
                      className="secondary compact"
                      data-testid="settings-sync-now"
                      disabled={!syncApi.online || syncApi.syncing || !syncAccounts.length}
                      onClick={() => { void runGameSync({ full: false }); }}
                      title="Fetch new games from connected accounts"
                    >
                      {syncApi.syncing && <RefreshCw size={13} className="gr-spin" aria-hidden="true" />}
                      {syncApi.syncing ? 'Syncing…' : 'Sync new games'}
                    </button>
                    <button
                      type="button"
                      className="secondary compact"
                      data-testid="settings-full-resync"
                      disabled={!syncApi.online || syncApi.syncing || !syncAccounts.length}
                      onClick={() => { void runGameSync({ full: true }); }}
                      title="Check the complete archive for connected accounts"
                    >
                      Full resync
                    </button>
                  </div>
                }
              />
              {(syncFeedback || syncApi.syncing) && (
                <p
                  className={`occ-set-status-banner${syncFeedbackError ? ' is-error' : ''}`}
                  role={syncFeedbackError ? 'alert' : 'status'}
                  data-testid="settings-sync-feedback"
                >
                  {syncApi.syncing && !syncFeedback ? 'Syncing connected accounts…' : syncFeedback}
                </p>
              )}
            </SettingsGroup>
            {currentSection === 'accounts' && <SyncComputeSettings depth={depth} onDepthChange={handleDepthChange} />}
            <SettingsGroup
              title="Lichess study token"
              action={<a href="https://lichess.org/account/oauth/token" target="_blank" rel="noopener noreferrer" className="occ-set-footnote">Create token ↗</a>}
            >
              <SettingsRow
                title="Personal access token"
                htmlFor="settings-lichess-token"
                hint={lichessUsername ? `Connected as ${lichessUsername}` : 'Optional · study:read scope only'}
                stacked
                control={
                  <div className="button-row occ-token-row">
                    <input
                      id="settings-lichess-token"
                      className="occ-set-input occ-token-input"
                      type="password"
                      autoComplete="off"
                      aria-label="Lichess token"
                      value={lichessToken}
                      onChange={(event) => { setLichessStatus(''); setLichessStatusError(false); setLichessToken(event.target.value); }}
                      placeholder="Paste Lichess token"
                    />
                    <button className="secondary compact" type="button" onClick={connectLichessToken} disabled={checkingLichess}>
                      {checkingLichess ? 'Checking…' : 'Connect'}
                    </button>
                    {lichessUsername && (
                      <button className="ghost compact" type="button" onClick={removeLichessToken}>Disconnect</button>
                    )}
                  </div>
                }
              />
            </SettingsGroup>
            {lichessStatus && (
              <p className={`occ-set-status-banner${lichessStatusError ? ' is-error' : ''}`} role={lichessStatusError ? 'alert' : 'status'}>
                {lichessStatus}
              </p>
            )}
          </div>

          <div className={`settings-section${currentSection === 'data' ? ' is-active' : ''}`} id="settings-data">
            {currentSection === 'data' && (
              <SettingsDataPanel
                library={library}
                games={games}
                openingProgress={openingProgress}
                accountSync={accountSync}
                navigation={navigation}
                onClearLichess={clearLichessAccountState}
              />
            )}
          </div>

          <div className={`settings-section${currentSection === 'appearance' ? ' is-active' : ''}`} id="settings-appearance">
            <StyleStudioPage
              embedded
              onNavigate={navigation?.onNavigate}
              isStylesPinned={stylesPinned}
              onToggleStylesPin={() => navigation?.onTogglePin?.('styles')}
            />
            {currentSection === 'appearance' && <PieceSetSettings />}
            <SettingsGroup title="Display & interaction">
              <SettingsToggle
                title="Desktop mode in landscape"
                hint="Switch to the desktop side-by-side layout when rotating a phone to landscape"
                checked={landscapeDesktopMode}
                testId="landscape-desktop-toggle"
                onChange={updateLandscapeDesktopMode}
              />
              <SettingsToggle
                title="Move & puzzle sounds"
                hint="Audio cues for moves, captures, and checks"
                checked={interactionPreferences.sounds}
                onChange={(checked) => updateInteractionPreference('sounds', checked)}
              />
              {supportsHaptics && (
                <SettingsToggle
                  title="Haptic feedback"
                  hint="Subtle vibration on touch devices"
                  checked={interactionPreferences.haptics}
                  onChange={(checked) => updateInteractionPreference('haptics', checked)}
                />
              )}
              <SettingsToggle
                title="External Lichess links"
                hint="Show shortcuts to lichess.org learning tools"
                checked={interactionPreferences.externalLinks}
                testId="external-links-toggle"
                onChange={(checked) => updateInteractionPreference('externalLinks', checked)}
              />
              <SettingsToggle
                title="GitHub button"
                hint="Show a small GitHub link in the navigation"
                checked={interactionPreferences.githubButton !== false}
                testId="github-button-toggle"
                onChange={(checked) => updateInteractionPreference('githubButton', checked)}
              />
              <SettingsToggle
                title="Discord button"
                hint="Show a small Discord link in the navigation"
                checked={interactionPreferences.discordButton !== false}
                testId="discord-button-toggle"
                onChange={(checked) => updateInteractionPreference('discordButton', checked)}
              />
            </SettingsGroup>
          </div>

          <div className={`settings-section${currentSection === 'coach' ? ' is-active' : ''}`} id="settings-coach">
            <SettingsGroup title="Features">
              <SettingsToggle
                title="Enable ChessCrate Coach"
                hint="Stockfish and sparring bots always stay local"
                checked={aiSettings.enabled}
                onChange={updateAIEnabled}
              />
              {aiSettings.enabled && (
                <>
                  <SettingsToggle
                    title="Coach chat"
                    hint="Discuss reviewed games and training priorities"
                    checked={aiSettings.features.coachChat}
                    onChange={(checked) => updateAIFeature('coachChat', checked)}
                  />
                  <SettingsToggle
                    title="Puzzle hints"
                    hint="Clues without revealing the solution"
                    checked={aiSettings.features.puzzleHints}
                    onChange={(checked) => updateAIFeature('puzzleHints', checked)}
                  />
                  <SettingsToggle
                    title="Puzzle explanations"
                    hint="Short recap after solving a tactic"
                    checked={aiSettings.features.puzzleExplanations}
                    onChange={(checked) => updateAIFeature('puzzleExplanations', checked)}
                  />
                </>
              )}
            </SettingsGroup>

            {aiSettings.enabled && (
              <>
                <SettingsGroup title="Provider">
                  <SettingsRow
                    title="Coach backend"
                    htmlFor="settings-coach-provider"
                    hint={coach.provider === 'local' ? 'Works offline with no API key' : coach.provider === 'ollama' ? 'Runs against your local Ollama endpoint' : 'Forwarded per request; key saved locally'}
                    control={
                      <select
                        id="settings-coach-provider"
                        className="occ-set-select"
                        aria-label="Provider"
                        value={coach.provider}
                        onChange={(event) => updateProvider(event.target.value)}
                      >
                        <option value="local">Built-in local coach</option>
                        <option value="ollama">Ollama (local model)</option>
                        <option value="cloud">Cloud API (OpenAI-compatible)</option>
                      </select>
                    }
                  />
                  {coach.provider !== 'local' && (
                    <SettingsRow
                      title={coach.provider === 'ollama' ? 'Ollama URL' : 'API base URL'}
                      htmlFor="settings-coach-base-url"
                      control={
                        <input
                          id="settings-coach-base-url"
                          className="occ-set-input"
                          aria-label={coach.provider === 'ollama' ? 'Ollama URL' : 'API base URL'}
                          value={coach.baseUrl}
                          onChange={(event) => { setSaved(false); setCoach((current) => ({ ...current, baseUrl: event.target.value })); }}
                          placeholder={coach.provider === 'ollama' ? 'http://127.0.0.1:11434' : 'https://api.openai.com/v1'}
                        />
                      }
                    />
                  )}
                  {coach.provider === 'ollama' && (
                    <SettingsRow
                      title="Model"
                      htmlFor="settings-ollama-model"
                      hint={ollamaStatus || 'Select a pulled Ollama model'}
                      control={
                        <div className="button-row">
                          <select
                            id="settings-ollama-model"
                            className="occ-set-select"
                            aria-label="Detected Ollama model"
                            value={coach.model}
                            onChange={(event) => { setSaved(false); setCoach((current) => ({ ...current, model: event.target.value })); }}
                          >
                            <option value="" disabled>Select a model</option>
                            {coach.model && !ollamaModels.some((model) => model.name === coach.model) && <option value={coach.model}>{coach.model}</option>}
                            {ollamaModels.map((model) => <option key={model.name} value={model.name}>{model.name}</option>)}
                          </select>
                          <button className="secondary compact" type="button" onClick={() => setRefreshModels((value) => value + 1)}>Refresh</button>
                        </div>
                      }
                    />
                  )}
                  {coach.provider === 'cloud' && (
                    <>
                      <SettingsRow
                        title="Model name"
                        htmlFor="settings-cloud-model"
                        control={
                          <input
                            id="settings-cloud-model"
                            className="occ-set-input"
                            aria-label="Model name"
                            value={coach.model}
                            onChange={(event) => { setSaved(false); setCoach((current) => ({ ...current, model: event.target.value })); }}
                            placeholder="gpt-4o-mini"
                          />
                        }
                      />
                      <SettingsRow
                        title="Cloud API key"
                        htmlFor="settings-cloud-api-key"
                        hint={coach.apiKey ? 'Stored locally until removed' : 'Optional OpenAI-compatible key'}
                        control={
                          <div className="button-row">
                            <input
                              id="settings-cloud-api-key"
                              className="occ-set-input"
                              type="password"
                              autoComplete="off"
                              aria-label="Cloud API key"
                              value={coach.apiKey}
                              onChange={(event) => { setSaved(false); setCoach((current) => ({ ...current, apiKey: event.target.value })); }}
                              placeholder="Paste API key"
                            />
                            {coach.apiKey && (
                              <button className="ghost compact" type="button" onClick={removeCloudKey}>Remove</button>
                            )}
                          </div>
                        }
                      />
                    </>
                  )}
                </SettingsGroup>
                <div className="button-row">
                  <button className="primary compact" type="button" onClick={save}>Save settings</button>
                  {saved && <span className="occ-set-footnote" role="status">Saved in this browser</span>}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </FocusedColumnLayout>
  );
}

const COACH_SYSTEM_PROMPT = [
  'You are ChessCrate Coach, a concise, practical chess coach inside a browser-only chess workspace. Never guess evaluations, best moves, piece locations, or stats — always call the appropriate tool first:',
  '- Game history & reviews: `get_player_overview`, `get_recent_games` (supports opponent/opening/eco/color/timeControl/date filters), `get_game_review` (supports ply, moveNumber, classificationFilter, includeMovesLimit with PV/alternatives/evals/threats/motifs/Syzygy/clock).',
  '- Positions & verification: `get_active_board_context`, `inspect_position_tactics` (material, hanging & lesser-attacker threats, draw/castling flags, optional Syzygy TB probe, optional candidateMove check), `run_stockfish_eval`.',
  '- Strengths, plans & queues: `get_chess_dna_profile`, `get_weakness_profile`, `get_daily_plan_summary`, `get_blunder_and_srs_queues`, `get_endgame_progress`.',
  '- Databases: `search_opening_database` (ECO catalog + curated notes), `query_training_puzzles` (offline Lichess CC0 bank).',
  '- Safe actions: `navigate_workspace`, `open_position_in_analysis`, `launch_targeted_practice`, `highlight_board_plan`.',
  'Never claim to delete games, wipe saved data, or change API keys. Keep answers short, specific, and strictly grounded in tool output.'
].join('\n');

const COACH_TOOL_COPY = Object.freeze({
  get_player_overview: { pending: 'Checking your recent games…', done: 'Player overview checked', failed: 'Player overview unavailable' },
  get_recent_games: { pending: 'Checking your recent games…', done: 'Recent games checked', failed: 'Recent games unavailable' },
  get_game_review: { pending: 'Reviewing your saved game…', done: 'Saved game checked', failed: 'Saved game unavailable' },
  get_weakness_profile: { pending: 'Finding recurring patterns…', done: 'Recurring patterns checked', failed: 'Patterns unavailable' },
  get_active_board_context: { pending: 'Reading the active position…', done: 'Active position checked', failed: 'Position unavailable' },
  run_stockfish_eval: { pending: 'Verifying line with Stockfish 19…', done: 'Line verified with Stockfish 19', failed: 'Line check unavailable' },
  inspect_position_tactics: { pending: 'Checking board tactics & safety…', done: 'Position tactics checked', failed: 'Position check unavailable' },
  get_chess_dna_profile: { pending: 'Reading your Chess DNA…', done: 'Chess DNA checked', failed: 'Chess DNA unavailable' },
  get_daily_plan_summary: { pending: 'Checking today’s plan…', done: 'Daily plan checked', failed: 'Daily plan unavailable' },
  get_endgame_progress: { pending: 'Checking endgame progress…', done: 'Endgame progress checked', failed: 'Endgame progress unavailable' },
  get_blunder_and_srs_queues: { pending: 'Checking due training queues…', done: 'Training queues checked', failed: 'Queues unavailable' },
  search_opening_database: { pending: 'Searching ECO openings…', done: 'Opening database checked', failed: 'Opening search unavailable' },
  query_training_puzzles: { pending: 'Finding training puzzles…', done: 'Puzzles queried', failed: 'Puzzle query unavailable' },
  navigate_workspace: { pending: 'Opening workspace…', done: 'Workspace opened', failed: 'Workspace unavailable' },
  open_position_in_analysis: { pending: 'Opening position in Analysis…', done: 'Position opened in Analysis', failed: 'Analysis unavailable' },
  launch_targeted_practice: { pending: 'Setting up targeted practice…', done: 'Targeted practice ready', failed: 'Practice unavailable' },
  highlight_board_plan: { pending: 'Highlighting the plan…', done: 'Board plan highlighted', failed: 'Board highlight unavailable' }
});

function coachToolCopy(name) {
  return COACH_TOOL_COPY[name] || { pending: 'Checking chess details…', done: 'Chess details checked', failed: 'Chess details unavailable' };
}

function friendlyCoachToolSummary(name, raw) {
  if (!raw?.ok) return raw?.error || 'That check could not be completed.';
  const data = raw.data || {};
  if (name === 'get_player_overview') {
    const nameLabel = data.player?.username || 'Player';
    return `${nameLabel}: ${Number(data.totals?.savedReviews) || 0} saved review(s), ${Number(data.totals?.unreviewedGames) || 0} game(s) to review.`;
  }
  if (name === 'get_recent_games') return `${Number(data.count) || 0} game(s) checked.`;
  if (name === 'get_game_review') return data.found ? `${data.title || 'Saved game'} · ${Number(data.plies) || 0} plies.` : 'No saved game matched.';
  if (name === 'get_weakness_profile') return `${data.top?.label || 'Recurring patterns'} checked.`;
  if (name === 'get_active_board_context') return data.available ? 'Active position read.' : 'No board position is open.';
  if (name === 'run_stockfish_eval') return `Stockfish 19 depth ${Number(data.depth) || 0}.`;
  if (name === 'inspect_position_tactics') return `${data.sideToMove || 'Side'} · ${Number(data.legalMoveCount) || 0} legal · ${(data.hangingPieces || []).length} hanging.`;
  if (name === 'get_chess_dna_profile') return `${Number(data.scoredGames) || 0} scored game(s) checked.`;
  if (name === 'get_daily_plan_summary') return `${(data.plan || []).filter((item) => item.available).length} task(s) ready today.`;
  if (name === 'get_endgame_progress') return `${Number(data.totals?.solved) || 0}/${Number(data.totals?.drills) || 0} endgame drills solved.`;
  if (name === 'get_blunder_and_srs_queues') return `${Number(data.blunderFix?.due) || 0} blunder(s) · ${Number(data.listudySrs?.dueCards) || 0} SRS card(s) due.`;
  if (name === 'search_opening_database') return `${(data.matches || []).length} ECO line(s) found.`;
  if (name === 'query_training_puzzles') return `${(data.puzzles || []).length} puzzle(s) returned.`;
  if (name === 'navigate_workspace') return 'Workspace opened.';
  if (name === 'open_position_in_analysis') return 'Position opened in Analysis.';
  if (name === 'launch_targeted_practice') return 'Practice activity ready.';
  if (name === 'highlight_board_plan') return 'Board plan highlighted.';
  return 'Check complete.';
}

function coachNavigate(path) {
  if (typeof window === 'undefined' || !path) return;
  try {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new Event('popstate'));
  } catch (_error) { /* Navigation remains optional for tool calls. */ }
}

function buildPracticeQuery(payload) {
  const params = new URLSearchParams();
  for (const key of ['theme', 'opening', 'eco', 'fen', 'count']) {
    if (payload?.[key] !== undefined && payload?.[key] !== null && payload?.[key] !== '') {
      params.set(key, String(payload[key]));
    }
  }
  return params.toString();
}

async function runCoachTool(name, args, toolContext, onStatus, signal) {
  const copy = coachToolCopy(name);
  onStatus?.(copy.pending);
  let raw;
  try {
    raw = await executeAppTool(name, args || {}, { ...(toolContext || {}), signal });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    raw = { ok: false, tool: name, error: 'That check did not complete.' };
  }
  onStatus?.('');
  const ok = Boolean(raw?.ok);
  return {
    name,
    ok,
    label: ok ? copy.done : copy.failed,
    summary: friendlyCoachToolSummary(name, raw),
    result: raw
  };
}

function parseToolArguments(raw) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (_error) { return {}; }
  }
  return {};
}

async function runStructuredCoachCalls(calls, toolContext, onStatus, signal, collected) {
  const results = [];
  for (const call of calls) {
    const outcome = await runCoachTool(call.name, parseToolArguments(call.arguments), toolContext, onStatus, signal);
    collected.push(outcome);
    results.push(outcome.result ?? { ok: outcome.ok });
  }
  return results;
}

function selectLocalCoachTools(question, activeReview) {
  const lower = String(question || '').toLowerCase();
  const calls = [];
  const add = (name, args = {}) => {
    if (!calls.some((entry) => entry.name === name)) calls.push({ name, args });
  };
  if (/biggest|mistake|blunder|accuracy|review|move/.test(lower)) add('get_game_review', {});
  if (/dna|strength|weakness|pillar|clock/.test(lower)) add('get_chess_dna_profile', {});
  if (/today|daily|study|plan|queue|srs|due/.test(lower)) {
    add('get_daily_plan_summary', {});
    add('get_blunder_and_srs_queues', {});
  }
  if (/endgame/.test(lower)) add('get_endgame_progress', {});
  if (/opening|repertoire|line|eco/.test(lower)) add('get_weakness_profile', {});
  if (/train|next|priority|improve|practice|weak/.test(lower)) add('get_weakness_profile', {});
  if (/my|recent|game|overview|profile|rating|account|history|progress/.test(lower)) add('get_player_overview', {});
  if (/recent|game|overview|rating|account|history/.test(lower)) add('get_recent_games', { limit: 5 });
  if (/position|fen|board|threat|plan|move/.test(lower) || activeReview) add('get_active_board_context', {});
  const fenMatch = String(question || '').match(/(?:[rnbqkpRNBQKP1-8]+\/){7}[rnbqkpRNBQKP1-8]+\s+[wb]\s+\S+\s+\S+(?:\s+\d+\s+\d+)?/);
  if (fenMatch) {
    add('inspect_position_tactics', { fen: fenMatch[0] });
    add('run_stockfish_eval', { fen: fenMatch[0], depth: 10, multiPv: 1 });
  }
  return calls.slice(0, 4);
}

async function callOpenAiCoachWithTools({ config, prompt, history, toolContext, onStatus, signal }) {
  const baseUrl = String(config?.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = String(config?.model || 'gpt-4o-mini');
  const apiKey = String(config?.apiKey || '').trim();
  if (!apiKey) throw new Error('Add an API key in Settings to use the cloud coach.');
  const messages = [
    { role: 'system', content: COACH_SYSTEM_PROMPT },
    ...(Array.isArray(history) ? history : []),
    { role: 'user', content: prompt }
  ];
  const collected = [];
  let lastText = '';
  for (let step = 0; step < 4; step += 1) {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, messages, tools: getOpenAIToolSchemas(), tool_choice: 'auto', temperature: 0.2 }),
      signal
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error('The cloud coach could not answer right now.');
    const message = data?.choices?.[0]?.message;
    if (!message) throw new Error('The cloud coach returned an empty response.');
    const nativeCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];
    if (nativeCalls.length) {
      messages.push({ role: 'assistant', content: message.content || '', tool_calls: nativeCalls });
      for (const call of nativeCalls) {
        const name = call?.function?.name || call?.name;
        if (!name) continue;
        const args = parseToolArguments(call?.function?.arguments ?? call?.arguments);
        const outcome = await runCoachTool(name, args, toolContext, onStatus, signal);
        collected.push(outcome);
        messages.push({ role: 'tool', tool_call_id: call.id || `call_${step}_${collected.length}`, content: JSON.stringify(outcome.result ?? { ok: outcome.ok }) });
      }
      continue;
    }
    const text = typeof message.content === 'string' ? message.content.trim() : '';
    lastText = text;
    const structured = parseStructuredToolCalls(text);
    if (structured.length) {
      const results = await runStructuredCoachCalls(structured, toolContext, onStatus, signal, collected);
      messages.push({ role: 'assistant', content: text });
      messages.push({ role: 'user', content: `Tool results: ${JSON.stringify(results)}` });
      continue;
    }
    return { reply: text || 'The coach returned an empty response.', toolCalls: collected, provider: 'cloud' };
  }
  return { reply: lastText && !parseStructuredToolCalls(lastText).length ? lastText : 'The coach could not finish that check.', toolCalls: collected, provider: 'cloud' };
}

async function callOllamaCoachWithTools({ config, prompt, history, toolContext, onStatus, signal }) {
  const baseUrl = String(config?.baseUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  const model = String(config?.model || 'llama3.2');
  const messages = [
    { role: 'system', content: COACH_SYSTEM_PROMPT },
    ...(Array.isArray(history) ? history : []),
    { role: 'user', content: prompt }
  ];
  const collected = [];
  let lastText = '';
  for (let step = 0; step < 4; step += 1) {
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, stream: false, messages, tools: getOpenAIToolSchemas() }),
      signal
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error('Local Ollama could not answer.');
    const message = data?.message || {};
    const nativeCalls = Array.isArray(message.tool_calls) ? message.tool_calls : [];
    if (nativeCalls.length) {
      messages.push({ role: 'assistant', content: message.content || '', tool_calls: nativeCalls });
      for (const call of nativeCalls) {
        const name = call?.function?.name || call?.name;
        if (!name) continue;
        const args = parseToolArguments(call?.function?.arguments ?? call?.arguments);
        const outcome = await runCoachTool(name, args, toolContext, onStatus, signal);
        collected.push(outcome);
        messages.push({ role: 'tool', content: JSON.stringify(outcome.result ?? { ok: outcome.ok }), tool_name: name });
      }
      continue;
    }
    const text = String(message.content || '').trim();
    lastText = text;
    const structured = parseStructuredToolCalls(text);
    if (structured.length) {
      const results = await runStructuredCoachCalls(structured, toolContext, onStatus, signal, collected);
      messages.push({ role: 'assistant', content: text });
      messages.push({ role: 'user', content: `Tool results: ${JSON.stringify(results)}` });
      continue;
    }
    return { reply: text || 'The coach returned an empty response.', toolCalls: collected, provider: 'ollama' };
  }
  return { reply: lastText && !parseStructuredToolCalls(lastText).length ? lastText : 'The coach could not finish that check.', toolCalls: collected, provider: 'ollama' };
}

async function callGeminiCoachWithTools({ config, prompt, history, toolContext, onStatus, signal }) {
  const apiKey = String(config?.apiKey || '').trim();
  if (!apiKey) throw new Error('Add an API key in Settings to use the cloud coach.');
  const url = buildGeminiEndpoint(config);
  const contents = [
    ...(Array.isArray(history) ? history : []).map((item) => ({ role: item.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(item.content || '') }] })),
    { role: 'user', parts: [{ text: prompt }] }
  ];
  const collected = [];
  let lastText = '';
  for (let step = 0; step < 4; step += 1) {
    const response = await fetch(url, {
      method: 'POST',
      headers: buildGeminiHeaders(apiKey),
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: COACH_SYSTEM_PROMPT }] }, ...contents], tools: getGeminiToolSchemas(), generationConfig: { temperature: 0.2 } }),
      signal
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error('The cloud coach could not answer right now.');
    const candidate = data?.candidates?.[0];
    const parts = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : [];
    const calls = parts.filter((part) => part?.functionCall).map((part) => ({ name: part.functionCall.name, arguments: part.functionCall.args ?? {} }));
    const text = parts.filter((part) => typeof part?.text === 'string').map((part) => part.text).join('\n').trim();
    lastText = text;
    if (calls.length) {
      contents.push({ role: 'model', parts: candidate.content.parts });
      const responses = [];
      for (const call of calls) {
        if (!call.name) continue;
        const outcome = await runCoachTool(call.name, parseToolArguments(call.arguments), toolContext, onStatus, signal);
        collected.push(outcome);
        responses.push({ functionResponse: { name: call.name, response: { result: outcome.result ?? { ok: outcome.ok } } } });
      }
      contents.push({ role: 'user', parts: responses });
      continue;
    }
    const structured = parseStructuredToolCalls(text);
    if (structured.length) {
      const results = await runStructuredCoachCalls(structured, toolContext, onStatus, signal, collected);
      contents.push({ role: 'model', parts: [{ text }] });
      contents.push({ role: 'user', parts: [{ text: `Tool results: ${JSON.stringify(results)}` }] });
      continue;
    }
    return { reply: text || 'The coach returned an empty response.', toolCalls: collected, provider: 'cloud' };
  }
  return { reply: lastText && !parseStructuredToolCalls(lastText).length ? lastText : 'The coach could not finish that check.', toolCalls: collected, provider: 'cloud' };
}

function localCoachReply(collected = []) {
  if (!collected.length) return '';
  const lines = [];
  for (const tool of collected) {
    if (!tool?.ok) continue;
    const data = tool.result?.data || {};
    if (tool.name === 'get_game_review' && data.found) {
      const accuracy = Number(data.accuracy?.player);
      const counts = data.classificationCounts || {};
      const errors = ['blunder', 'mistake', 'miss']
        .map((type) => [type, Number(counts[type]) || 0])
        .filter(([, value]) => value > 0)
        .map(([type, value]) => `${value} ${type}${value === 1 ? '' : 's'}`);
      lines.push(`${data.title || 'Saved game'}${data.opening ? ` (${data.opening})` : ''}: ${Number(data.plies) || 0} moves${Number.isFinite(accuracy) && accuracy > 0 ? `, ${accuracy}% accuracy` : ''}${errors.length ? `, ${errors.join(' and ')}` : ''}.`);
      if (Array.isArray(data.keyMistakes) && data.keyMistakes.length) {
        const key = data.keyMistakes[0];
        if (key?.san) {
          const moveText = `${key.moveNumber || ''}${key.color === 'b' ? '...' : '.'} ${key.san}`.trim();
          lines.push(`Look at ${moveText}${key.type ? ` (${key.type})` : ''}${key.bestMove ? `; ${key.bestMove} was stronger` : ''}.`);
        }
      }
    } else if (tool.name === 'get_weakness_profile' && data.top?.label) {
      lines.push(`Top recurring theme: ${data.top.label}${Number(data.top.count) ? ` (${data.top.count} case${data.top.count === 1 ? '' : 's'})` : ''}.`);
    } else if (tool.name === 'get_recent_games') {
      const count = Number(data.count) || 0;
      lines.push(`Checked ${count} recent game${count === 1 ? '' : 's'}.`);
    } else if (tool.name === 'get_active_board_context') {
      lines.push(data.available ? 'Read the active board position.' : 'No board position is open right now.');
    } else if (tool.name === 'get_player_overview') {
      const reviews = Number(data.totals?.savedReviews) || 0;
      const waiting = Number(data.totals?.unreviewedGames) || 0;
      lines.push(`${data.player?.username || 'Player'}: ${reviews} saved review${reviews === 1 ? '' : 's'}${waiting ? `, ${waiting} game${waiting === 1 ? '' : 's'} waiting for review` : ''}.`);
    } else if (tool.name === 'run_stockfish_eval') {
      lines.push(`Stockfish 19 checked the position${data.score ? ` at ${data.score}` : ''}${data.bestMove ? `; best move ${data.bestMove}` : ''}.`);
    }
  }
  if (lines.length) return lines.join(' ');
  const summaries = collected.filter((tool) => tool?.ok).map((tool) => tool.summary).filter(Boolean);
  return summaries.join(' ');
}

async function callLocalCoachWithTools({ prompt, activeReview, toolContext, onStatus, signal }) {
  const conceptReply = answerLocalChessConcept(prompt);
  if (conceptReply) return { reply: conceptReply, toolCalls: [], provider: 'local' };
  const planned = selectLocalCoachTools(prompt, activeReview);
  if (!planned.length) {
    return {
      reply: 'I can explain chess ideas like forks, pins, skewers, castling, and endgame basics, or answer questions about your saved games and training. Try asking “What is a fork?” or “What was my biggest mistake?”',
      toolCalls: [],
      provider: 'local'
    };
  }
  const collected = [];
  await runStructuredCoachCalls(planned, toolContext, onStatus, signal, collected);
  const reply = localCoachReply(collected);
  return { reply: reply || 'Here is what I found in your saved chess data.', toolCalls: collected, provider: 'local' };
}

export function CoachPage({ review, selectedPly = null, library, games = [], aiSettings, onAIFeatureRequest, onEnableLocalCoach, onOpenSettings, onBackToReview }) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [busyStatus, setBusyStatus] = useState('');
  const [selectedGameId, setSelectedGameId] = useState('');
  const [fromReview, setFromReview] = useState(false);
  const requestGeneration = useRef(0);
  const askControllerRef = useRef(null);
  useEffect(() => () => {
    askControllerRef.current?.abort();
    askControllerRef.current = null;
  }, []);
  useEffect(() => {
    askControllerRef.current?.abort();
    askControllerRef.current = null;
    requestGeneration.current += 1;
    setMessages([]);
    setQuestion('');
    setBusy(false);
    setBusyStatus('');
  }, [selectedGameId]);
  // Explain handoff: the review coach bar queues a question and routes here.
  // Consume it by prefilling the input ONLY — nothing is sent and no request
  // is made until the user presses Ask or Enter. Runs after the reset effect
  // above, so the prefill survives the mount-time clear.
  useEffect(() => {
    const handoff = takeCoachHandoff();
    if (handoff?.question) setQuestion(handoff.question);
    if (handoff?.returnToReview) setFromReview(true);
  }, []);
  const config = readCoachConfig();
  const selectedGame = library?.find((item) => String(item.id) === selectedGameId);
  const activeReview = selectedGame?.review || review || library?.[0]?.review;
  const activeTitle = selectedGame?.title || (review ? `${review.headers?.White || 'White'} vs ${review.headers?.Black || 'Black'}` : library?.[0]?.title);
  const buildToolContext = () => {
    let storedGames = [];
    try {
      const stored = readStoredGames();
      storedGames = Array.isArray(stored) ? stored : [];
    } catch (_error) { storedGames = []; }
    const resolvedGames = Array.isArray(games) && games.length ? games : storedGames;
    const resolvedLibrary = Array.isArray(library) ? library : [];
    let accounts = [];
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEYS.ratingSettings) || '{}');
      accounts = Array.isArray(raw?.accounts) ? raw.accounts : [];
    } catch (_error) { accounts = []; }
    const progress = readTrainingProgress();
    const records = Array.isArray(activeReview?.records) ? activeReview.records : [];
    const safePly = !selectedGameId && Number.isInteger(selectedPly) && selectedPly >= 0 && selectedPly < records.length
      ? selectedPly
      : (records.length ? records.length - 1 : -1);
    const activeRecord = safePly >= 0 ? records[safePly] : null;
    const username = resolvedLibrary.find((item) => item?.username)?.username || accounts[0]?.username || '';
    return {
      library: resolvedLibrary,
      games: resolvedGames,
      progress,
      accounts,
      profile: { username },
      activeBoard: activeReview ? {
        fen: activeRecord?.fen || activeRecord?.prevFen || '',
        pgn: activeReview.pgn || '',
        playedMove: activeRecord ? { san: activeRecord.san, uci: activeRecord.uci, moveNumber: activeRecord.moveNumber, color: activeRecord.color } : '',
        title: activeTitle || '',
        opening: activeReview.opening?.name || activeReview.headers?.Opening || '',
        engineLine: activeRecord?.classification?.bestMove || activeRecord?.engineBefore?.bestMove || '',
        selectedPly: safePly >= 0 ? safePly : null,
        record: activeRecord
      } : null,
      navigate: (path) => coachNavigate(path),
      openInAnalysis: (handoff) => {
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('occ:open-analysis', { detail: handoff }));
      },
      launchPractice: (practice) => {
        const query = buildPracticeQuery(practice);
        coachNavigate(`${practice.path}${query ? `?${query}` : ''}`);
      },
      highlightBoardPlan: (payload) => {
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('occ:board-plan-highlight', { detail: payload }));
      },
      makeId: () => `coach-analysis-${Date.now().toString(36)}`,
      runStockfishEval: async ({ fen, depth, multiPv }, { signal } = {}) => analyzePosition(fen, { depth, multiPv, signal })
    };
  };
  const ask = async (overridePrompt) => {
    const prompt = (typeof overridePrompt === 'string' ? overridePrompt : question).trim();
    if (!aiSettings.enabled || !aiSettings.features.coachChat || !prompt || busy) return;
    askControllerRef.current?.abort();
    const controller = new AbortController();
    askControllerRef.current = controller;
    setQuestion(''); setBusy(true); setBusyStatus('');
    const generation = requestGeneration.current;
    const latestConfig = readCoachConfig();
    const history = messages.slice(-20).map((item) => ({ role: item.role === 'coach' ? 'assistant' : 'user', content: item.text }));
    const onStatus = (text) => {
      if (!controller.signal.aborted && generation === requestGeneration.current) setBusyStatus(text || '');
    };
    setMessages((items) => [...items.slice(-49), { role: 'user', text: prompt }]);
    try {
      const toolContext = buildToolContext();
      const provider = String(latestConfig.provider || 'local').toLowerCase();
      let usedProvider = provider;
      let data;
      try {
        if (provider === 'cloud') {
          const endpoint = String(latestConfig.baseUrl || '');
          const model = String(latestConfig.model || '');
          if (/generativelanguage\.googleapis\.com|gemini/i.test(endpoint) || /^gemini/i.test(model)) {
            data = await callGeminiCoachWithTools({ config: latestConfig, prompt, history, toolContext, onStatus, signal: controller.signal });
          } else {
            data = await callOpenAiCoachWithTools({ config: latestConfig, prompt, history, toolContext, onStatus, signal: controller.signal });
          }
        } else if (provider === 'ollama') {
          data = await callOllamaCoachWithTools({ config: latestConfig, prompt, history, toolContext, onStatus, signal: controller.signal });
        } else {
          data = await callLocalCoachWithTools({ prompt, activeReview, toolContext, onStatus, signal: controller.signal });
        }
      } catch (providerError) {
        if (providerError?.name === 'AbortError' || controller.signal.aborted) throw providerError;
        // Keep the coach useful when a local model or cloud key is unavailable:
        // fall back to the built-in tool-driven coach instead of dead-ending.
        usedProvider = 'local';
        data = await callLocalCoachWithTools({ prompt, activeReview, toolContext, onStatus, signal: controller.signal });
      }
      if (!controller.signal.aborted && generation === requestGeneration.current) {
        const toolCalls = Array.isArray(data.toolCalls) ? data.toolCalls : [];
        setMessages((items) => [...items.slice(-49), {
          role: 'coach',
          text: data.reply || 'The coach returned an empty response.',
          toolCalls,
          provider: data.provider || usedProvider
        }]);
      }
    } catch (error) {
      if (!controller.signal.aborted && error?.name !== 'AbortError' && generation === requestGeneration.current) {
        setMessages((items) => [...items.slice(-49), { role: 'coach', text: friendlyErrorMessage(error, 'The coach could not answer right now. Please try again.'), toolCalls: [] }]);
      }
    } finally {
      if (askControllerRef.current === controller) askControllerRef.current = null;
      if (generation === requestGeneration.current) { setBusy(false); setBusyStatus(''); }
    }
  };
  const providerLabel = config.provider === 'ollama' ? `Ollama · ${config.model}` : config.provider === 'cloud' ? `Cloud · ${config.model}` : 'Built-in local coach';
  const coachEnabled = aiSettings.enabled && aiSettings.features.coachChat;
  const starterPrompts = [
    'What is a fork?',
    'What was my biggest mistake?',
    'How did my opening go?',
    'What should I train next?'
  ];
  return (
    <FocusedColumnLayout
      className="coach-page"
      testId="coach-page"
      eyebrow={providerLabel}
      title="ChessCrate Coach"
      actions={
        onBackToReview && (fromReview || review) ? (
          <button type="button" className="secondary compact" data-testid="coach-back-to-review" onClick={onBackToReview}>
            <ArrowLeft size={14} aria-hidden="true" /> Back to review
          </button>
        ) : null
      }
    >
      <RailSection
        className="occ-coach-card"
        eyebrow={activeTitle ? `Evidence · ${activeTitle}` : 'Analysis'}
        title={coachEnabled ? 'Coach session' : 'Optional AI feature'}
        action={
          coachEnabled && library?.length > 1 ? (
            <label className="coach-game-select">
              <span className="sr-only">Game evidence</span>
              <select aria-label="Game evidence" value={selectedGameId} onChange={(event) => setSelectedGameId(event.target.value)}>
                <option value="">Latest saved game</option>
                {library.map((item) => <option value={String(item.id)} key={item.id}>{item.title}</option>)}
              </select>
            </label>
          ) : null
        }
      >
        {!coachEnabled ? (
          <EmptyState
            icon={Bot}
            title="ChessCrate Coach chat is turned off"
            description="Turn it on to ask questions about your games."
            action={onEnableLocalCoach ? (
              <button type="button" className="primary compact" data-testid="enable-local-coach" onClick={onEnableLocalCoach}>
                Enable built-in local coach
              </button>
            ) : (
              <button type="button" className="primary compact" onClick={onOpenSettings}>
                Open AI settings
              </button>
            )}
          />
        ) : (
          <>
            <div className="chat-log">
              {messages.length === 0 ? (
                <div className="coach-starters">
                  <p className="coach-starters-title">Try a starter question</p>
                  <div className="button-row">
                    {starterPrompts.map((prompt) => (
                      <button key={prompt} type="button" className="secondary compact" onClick={() => { void ask(prompt); }} disabled={busy}>
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : messages.map((message, index) => (
                <div className={`chat-message ${message.role}`} key={index}>
                  <strong>{message.role === 'user' ? 'You' : 'Coach'}</strong>
                  <span>{message.text}</span>
                  {message.role === 'coach' && Array.isArray(message.toolCalls) && message.toolCalls.length > 0 && (
                    <details className="coach-tools-disclosure" data-testid="coach-tool-badges">
                      <summary>
                        Verified with {message.toolCalls.map((t) => t.label || t.name).filter((v, i, a) => a.indexOf(v) === i).join(' · ')}
                      </summary>
                      <ul className="coach-tools-list">
                        {message.toolCalls.map((tool, toolIdx) => (
                          <li key={`${tool.name}-${toolIdx}`} className={tool.ok ? 'is-ok' : 'is-warn'}>
                            <strong>{tool.label || tool.name}</strong>
                            {tool.args ? <span className="coach-tool-args"> ({tool.args})</span> : null}
                            <span> — {tool.summary}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  {message.role === 'coach' && (
                    <InlineFeedbackStrip
                      surface="coach"
                      iconOnly
                      ignoreCooldown
                      testId={`feedback-pulse-coach-${index}`}
                      context={{
                        provider: message.provider || config.provider || 'local',
                        toolsUsed: Array.isArray(message.toolCalls) ? message.toolCalls.map((t) => t.name).slice(0, 8) : []
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
            {busy && busyStatus && (
              <p className="coach-tool-status" data-testid="coach-tool-status" role="status" aria-live="polite">
                {busyStatus}
              </p>
            )}
            <div className="chat-input">
              <input
                data-testid="coach-question"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter') void ask(); }}
                placeholder="Ask about your games, test an alternative move, or paste a FEN…"
              />
              <button type="button" className="primary compact" data-testid="coach-ask" onClick={() => { void ask(); }} disabled={busy || !question.trim()}>
                {busy ? 'Checking tools…' : 'Ask'}
              </button>
            </div>
          </>
        )}
      </RailSection>
    </FocusedColumnLayout>
  );
}
