import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { importPublicGames } from '../api/client.js';
import {
  accountDisplayName, externalIdFrom, gameFromPgn, gameIdentityKeys, persistGameSyncState, readGameSyncState
} from './game-library.js';
import { FULL_ACCOUNT_SYNC_LIMIT, resolveImportRequestConfig } from './sync-auto-review.js';
import { friendlyErrorMessage } from '../utils/friendly-errors.js';
import {
  nextSyncCursor, readAllSyncCursors, syncCursorKey, writeSyncCursor
} from './sync-cursor.js';
import { AUTO_REFRESH_MS as AUTO_REFRESH_MS_CONFIG } from '../config/app-constants.js';

const AUTO_REFRESH_MS = AUTO_REFRESH_MS_CONFIG;

function yieldToBrowser() {
  return new Promise((resolve) => { window.setTimeout(resolve, 0); });
}

function isOfflineError(error) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  return error?.name === 'TypeError' && /fetch|network|load failed/i.test(String(error?.message || ''));
}

function isRateLimited(error) {
  return Number(error?.status) === 429 || /rate.?limit|too many requests|429/i.test(String(error?.message || ''));
}

function readableSyncError(error) {
  const raw = String(error?.message || '').trim().replace(/^Chess\.com import failed:\s*/i, '').replace(/^Lichess import failed:\s*/i, '');
  if (!raw) return 'The provider did not answer. Check your connection and try again.';
  return friendlyErrorMessage(raw, 'Could not sync that account right now. Check your connection and try again.');
}

function syncTokensForGame(game) {
  if (!game || typeof game !== 'object') return [];
  return [
    game.key,
    game.sourceKey,
    game.url,
    game.externalId,
    game.provider && game.externalId ? `${game.provider}:${game.externalId}` : ''
  ].map((token) => String(token || '').trim()).filter(Boolean);
}

function initialStatuses() {
  const stored = readGameSyncState();
  const accounts = stored?.accounts && typeof stored.accounts === 'object' ? stored.accounts : {};
  const clean = {};
  for (const [id, status] of Object.entries(accounts)) {
    if (!status || typeof status !== 'object') continue;
    clean[id] = status.state === 'importing'
      ? { ...status, state: 'connected', error: '' }
      : status;
  }
  return clean;
}

/**
 * Import games for every connected account. A per-account cursor (IndexedDB)
 * keeps syncs incremental: Chess.com requests only the last synced month and
 * newer, Lichess passes `since=lastSyncedAt+1`, and games already stored are
 * filtered out before they reach the local library. Nothing here touches saved
 * reviews, evaluations, or blunder progress.
 */
export function useGameImport({ accounts = [], onAddGames, games = [] }) {
  const stored = useMemo(initialStatuses, []);
  const [statuses, setStatuses] = useState(stored);
  const [lastSyncAt, setLastSyncAt] = useState(() => Number(readGameSyncState().lastSyncAt) || 0);
  const [syncing, setSyncing] = useState(false);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const controllerRef = useRef(null);
  const runPromiseRef = useRef(null);
  const runRef = useRef(0);
  const mountedRef = useRef(true);
  const accountsRef = useRef(accounts);
  const gamesRef = useRef(games);
  const statusesRef = useRef(statuses);
  const onAddGamesRef = useRef(onAddGames);
  const cursorsRef = useRef({});
  const hydrationRef = useRef(null);
  accountsRef.current = accounts;
  gamesRef.current = games;
  statusesRef.current = statuses;
  onAddGamesRef.current = onAddGames;

  const hydrateCursors = useCallback(() => {
    if (!hydrationRef.current) {
      hydrationRef.current = readAllSyncCursors().catch(() => ({}));
    }
    // Merge the hydrated map with cursors written earlier in this page session
    // so a second sync (e.g. Sync after a delta import) advances from the latest
    // cursor instead of reusing the snapshot from first mount.
    return hydrationRef.current.then((map) => ({ ...map, ...cursorsRef.current }));
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void hydrateCursors();
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    // Local-data wipe clears storage and resets the sync cursor cache; drop
    // this hook's in-memory cursors/statuses so the next sync starts fresh.
    const onDataWiped = () => {
      cursorsRef.current = {};
      hydrationRef.current = null;
      setStatuses({});
      setLastSyncAt(0);
      setSyncing(false);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('occ:local-data-wiped', onDataWiped);
    return () => {
      mountedRef.current = false;
      controllerRef.current?.abort?.();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('occ:local-data-wiped', onDataWiped);
    };
  }, [hydrateCursors]);

  useEffect(() => {
    const activeIds = new Set(accounts.map((account) => account.id));
    setStatuses((current) => {
      const keys = Object.keys(current);
      if (keys.every((id) => activeIds.has(id))) return current;
      const pruned = {};
      for (const id of keys) {
        if (activeIds.has(id)) pruned[id] = current[id];
      }
      return pruned;
    });
  }, [accounts]);

  useEffect(() => {
    persistGameSyncState({ lastSyncAt, accounts: statuses });
  }, [lastSyncAt, statuses]);

  const setStatus = useCallback((id, next) => {
    setStatuses((current) => ({ ...current, [id]: { ...current[id], ...next } }));
  }, []);

  const existingKeys = useCallback((cursor = null) => {
    const keys = new Set();
    for (const game of gamesRef.current) {
      for (const key of gameIdentityKeys(game)) keys.add(key);
      for (const token of syncTokensForGame(game)) keys.add(token);
    }
    for (const token of cursor?.gameIds || []) keys.add(token);
    return keys;
  }, []);

  const fetchAccount = useCallback(async (account, controller, runId, { full = false } = {}) => {
    const provider = account.provider;
    const prevStatus = statusesRef.current[account.id];
    const emptyResult = { added: 0, syncedGames: [], newestGame: null, upToDate: false, ok: false };
    if (!navigator.onLine) {
      setStatus(account.id, { state: 'offline', error: 'You are offline. Reconnect, then retry.', lastSynced: prevStatus?.lastSynced || 0 });
      return emptyResult;
    }
    const requestConfig = resolveImportRequestConfig();
    const cursors = await hydrateCursors();
    if (!mountedRef.current || runRef.current !== runId || controller.signal.aborted) return emptyResult;
    const cursor = cursors[syncCursorKey(provider, account.username)] || null;
    const storedCount = Number(cursor?.totalSyncedCount) || 0;
    const previousLimit = Number(cursor?.lastLimit) || 0;
    // An explicit Full resync always scans the complete archive history and
    // refreshes up to the full account cap, even when the saved preference is
    // the recent-game window. Incremental sync stays bounded by that window.
    const effectiveFullAccount = Boolean(full) || requestConfig.fullAccount;
    const effectiveLimit = full
      ? Math.max(requestConfig.limit, FULL_ACCOUNT_SYNC_LIMIT)
      : requestConfig.limit;
    const limitIncreased = effectiveLimit > (previousLimit || storedCount);
    // A broader backfill runs when the user explicitly asks for a Full resync
    // or raises the sync limit beyond a capped window we stored.
    const broaderBackfill = Boolean(full) || Boolean(cursor && cursor.capped && limitIncreased);
    const incremental = Boolean(cursor && cursor.lastSyncedAt > 0 && !broaderBackfill);
    const since = incremental ? cursor.lastSyncedAt : 0;
    const lastArchiveUrl = incremental && provider === 'chesscom' ? cursor.lastArchiveUrl : '';
    setStatus(account.id, {
      state: 'importing', done: 0, total: effectiveLimit,
      fullAccount: effectiveFullAccount,
      incremental,
      found: 0, imported: 0, error: '', lastSynced: prevStatus?.lastSynced || 0
    });
    // Dedupe against stored games and their reviews on a full resync so a
    // game missing from the local list can be restored without touching saved
    // reviews. Incremental runs also dedupe against the persisted cursor index.
    const known = existingKeys(broaderBackfill ? null : cursor);
    const knownIds = new Set(broaderBackfill ? [] : cursor?.gameIds || []);
    for (const game of gamesRef.current) {
      for (const token of syncTokensForGame(game)) knownIds.add(token);
    }
    const importOptions = {
      signal: controller.signal,
      fullAccount: effectiveFullAccount,
      since,
      lastArchiveUrl,
      knownGameIds: knownIds
    };
    try {
      let payload;
      try {
        payload = await importPublicGames(provider, account.username, effectiveLimit, importOptions);
      } catch (firstError) {
        const retryable = !controller.signal.aborted && (firstError?.status === 502 || firstError?.status === 503 || firstError?.status === 504);
        if (!retryable) throw firstError;
        await new Promise((resolve, reject) => {
          if (controller.signal.aborted) { reject(new DOMException('Aborted', 'AbortError')); return; }
          let timer = null;
          const onAbort = () => {
            if (timer !== null) clearTimeout(timer);
            reject(new DOMException('Aborted', 'AbortError'));
          };
          timer = window.setTimeout(() => {
            timer = null;
            controller.signal.removeEventListener('abort', onAbort);
            resolve();
          }, 800);
          controller.signal.addEventListener('abort', onAbort, { once: true });
        });
        payload = await importPublicGames(provider, account.username, effectiveLimit, importOptions);
      }
      if (!mountedRef.current || runRef.current !== runId || controller.signal.aborted) return emptyResult;
      const rawGames = Array.isArray(payload?.games) ? payload.games : [];
      setStatus(account.id, {
        state: 'importing', done: 0, total: rawGames.length,
        found: rawGames.length, imported: 0, error: ''
      });
      const batchStart = Date.now();
      const parsed = [];
      const added = [];
      const parseErrors = [];
      for (let index = 0; index < rawGames.length; index += 1) {
        if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');
        const raw = rawGames[index] || {};
        try {
          const game = gameFromPgn(raw.pgn, {
            provider,
            externalId: raw.id || externalIdFrom(raw.url) || raw.url,
            url: raw.url,
            endTime: raw.endTime,
            white: raw.white,
            black: raw.black,
            result: raw.result,
            username: account.username,
            account,
            accountLabel: accountDisplayName(account),
            accountTag: account.tag,
            // Preserve API newest-first order when two games share a timestamp.
            importedAt: batchStart - index
          });
          parsed.push(game);
          const identities = [...gameIdentityKeys(game), ...syncTokensForGame(game)];
          const duplicate = identities.some((key) => known.has(key));
          if (!duplicate) {
            added.push(game);
            for (const key of identities) known.add(key);
          }
        } catch (error) {
          parseErrors.push({ index, message: friendlyErrorMessage(error, 'Could not read this game. Check that it is valid chess notation.') });
        }
        if (index % 4 === 3) {
          setStatus(account.id, { state: 'importing', done: index + 1, total: rawGames.length, imported: added.length });
          await yieldToBrowser();
          if (!mountedRef.current || runRef.current !== runId || controller.signal.aborted) return emptyResult;
        }
      }
      if (!mountedRef.current || runRef.current !== runId || controller.signal.aborted) return emptyResult;
      // A provider response flagged `partial` means some archives were not
      // fetched (rate limit, failed archive, time budget): treat it like a
      // parse failure so the cursor is not advanced past the missing window.
      const providerPartial = payload?.partial === true;
      const partial = parseErrors.length > 0 || providerPartial;
      // Only merge genuinely new games; already-stored games keep their
      // reviews, evaluations, and blunder records untouched.
      if (added.length) {
        gamesRef.current = [...added, ...gamesRef.current];
        onAddGamesRef.current?.(added);
      }
      const now = Date.now();
      const maxEndTime = rawGames.reduce((max, raw) => Math.max(max, Number(raw?.endTime) || 0), 0);
      // Never advance the cursor past games that failed to parse: keep the
      // previous cursor so the next sync retries the same window.
      const nextCursor = partial ? null : nextSyncCursor(cursor, {
        platform: provider,
        username: account.username,
        addedGames: added,
        lastArchiveUrl: payload?.lastArchiveUrl || lastArchiveUrl || '',
        lastEndTime: maxEndTime,
        fetchedCount: rawGames.length,
        requestedLimit: effectiveLimit,
        now
      });
      if (nextCursor) {
        cursorsRef.current = { ...cursorsRef.current, [nextCursor.key]: nextCursor };
        await writeSyncCursor(nextCursor);
      }
      if (!partial) setLastSyncAt(now);
      const partialMessage = parseErrors.length > 0
        ? `${parseErrors.length} game${parseErrors.length === 1 ? '' : 's'} could not be read.`
        : providerPartial
          ? 'Some games could not be fetched. Sync again to finish catching up.'
          : '';
      setStatus(account.id, {
        state: partial ? 'partial' : 'connected',
        done: rawGames.length,
        total: rawGames.length,
        found: rawGames.length,
        imported: added.length,
        added: added.length,
        incremental,
        lastSynced: partial ? (prevStatus?.lastSynced || 0) : now,
        lastResult: added.length ? `Added ${added.length} new game${added.length === 1 ? '' : 's'}` : 'Already up to date',
        error: partialMessage
      });
      return {
        added: added.length,
        syncedGames: parsed,
        newestGame: added[0] || parsed[0] || null,
        upToDate: added.length === 0,
        ok: true
      };
    } catch (error) {
      if (!mountedRef.current || runRef.current !== runId) return emptyResult;
      if (error?.name === 'AbortError' || controller.signal.aborted) {
        setStatus(account.id, { state: 'cancelled', error: 'Import cancelled.', done: statusesRef.current[account.id]?.done || 0 });
        return emptyResult;
      }
      if (isOfflineError(error)) {
        setStatus(account.id, { state: 'offline', error: 'Could not reach the provider. Check your connection and retry.' });
        return emptyResult;
      }
      if (isRateLimited(error)) {
        setStatus(account.id, { state: 'rate-limited', error: 'The provider is rate-limiting requests. Wait a minute, then retry.' });
        return emptyResult;
      }
      setStatus(account.id, { state: 'error', error: readableSyncError(error) });
      return emptyResult;
    }
  }, [existingKeys, hydrateCursors, setStatus]);

  const executeRun = useCallback(async (targetAccounts, { force, full, controller, runId, empty }) => {
    let totalAdded = 0;
    let completed = 0;
    let failed = 0;
    let newestGame = null;
    const syncedGames = [];
    try {
      await hydrateCursors();
      const list = (Array.isArray(targetAccounts) ? targetAccounts : accountsRef.current).filter(Boolean);
      if (!list.length) return empty;
      for (const account of list) {
        if (controller.signal.aborted) break;
        const status = statusesRef.current[account.id];
        if (!force && status?.lastSynced && Date.now() - status.lastSynced < AUTO_REFRESH_MS && status.state === 'connected') {
          setStatus(account.id, { state: 'connected' });
          completed += 1;
          continue;
        }
        const res = await fetchAccount(account, controller, runId, { full });
        if (res?.ok === false) failed += 1;
        else completed += 1;
        if (res?.added) totalAdded += res.added;
        if (Array.isArray(res?.syncedGames) && res.syncedGames.length) syncedGames.push(...res.syncedGames);
        if (res?.newestGame && (!newestGame || Number(res.newestGame.playedAt || 0) > Number(newestGame.playedAt || 0))) {
          newestGame = res.newestGame;
        }
      }
      syncedGames.sort((left, right) =>
        (Number(right.playedAt || 0) - Number(left.playedAt || 0))
        || (Number(right.importedAt || 0) - Number(left.importedAt || 0))
      );
      if (mountedRef.current && runRef.current === runId) {
        setLastSyncAt((current) => current || Date.now());
      }
      const message = totalAdded > 0
        ? `Added ${totalAdded} new game${totalAdded === 1 ? '' : 's'}`
        : completed > 0
          ? 'Already up to date'
          : failed > 0 ? 'Sync failed. Check the account and retry.' : 'Already up to date';
      return { added: totalAdded, syncedGames, newestGame, message, upToDate: totalAdded === 0 };
    } finally {
      if (runRef.current === runId) {
        controllerRef.current = null;
        if (mountedRef.current) setSyncing(false);
      }
    }
  }, [fetchAccount, hydrateCursors, setStatus]);

  const run = useCallback((targetAccounts, { force = false, full = false } = {}) => {
    const empty = { added: 0, syncedGames: [], newestGame: null, message: '', upToDate: false };
    // If a sync is already in flight (boot effect vs. /review mount effect),
    // share its result instead of returning an empty message so both callers
    // can show the same Added N new games / Already up to date feedback.
    if (controllerRef.current) {
      if (full) {
        // A Full resync requested while another sync is running must not be
        // dropped: stop the current run, let it unwind, then rescan fully.
        const previous = runPromiseRef.current;
        controllerRef.current.abort?.();
        return Promise.resolve(previous).catch(() => {}).then(() => run(targetAccounts, { force: true, full: true }));
      }
      return runPromiseRef.current || Promise.resolve(empty);
    }
    // Claim the run synchronously so two mount effects (boot + /review) cannot
    // both pass the guard while sync cursors hydrate and double-fetch accounts.
    const controller = new AbortController();
    controllerRef.current = controller;
    const runId = runRef.current + 1;
    runRef.current = runId;
    setSyncing(true);
    const promise = executeRun(targetAccounts, { force, full, controller, runId, empty });
    runPromiseRef.current = promise;
    const clearPromise = () => { if (runPromiseRef.current === promise) runPromiseRef.current = null; };
    promise.then(clearPromise, clearPromise);
    return promise;
  }, [executeRun]);

  const syncAll = useCallback((options) => run(accountsRef.current, options), [run]);
  const fullResync = useCallback(() => run(accountsRef.current, { force: true, full: true }), [run]);
  const retry = useCallback((account) => run([account], { force: true }), [run]);

  const cancel = useCallback(() => {
    controllerRef.current?.abort?.();
    controllerRef.current = null;
    setSyncing(false);
    setStatuses((current) => {
      const next = { ...current };
      for (const [id, status] of Object.entries(next)) {
        if (status?.state === 'importing') next[id] = { ...status, state: 'cancelled', error: 'Import cancelled.' };
      }
      return next;
    });
  }, []);

  const overallState = (() => {
    if (syncing) return 'syncing';
    if (!online) return 'offline';
    const activeIds = new Set(accounts.map((account) => account.id));
    const values = Object.entries(statuses)
      .filter(([id]) => activeIds.size === 0 || activeIds.has(id))
      .map(([, status]) => status);
    if (values.some((status) => status?.state === 'rate-limited')) return 'rate-limited';
    if (values.some((status) => ['partial', 'error', 'cancelled', 'offline'].includes(status?.state))) return 'partial';
    if (values.some((status) => status?.state === 'connected')) return 'connected';
    return lastSyncAt ? 'connected' : 'idle';
  })();

  return {
    statuses,
    syncing,
    online,
    lastSyncAt,
    overallState,
    syncAll,
    fullResync,
    retry,
    cancel,
    importing: Object.values(statuses).some((status) => status?.state === 'importing')
  };
}
