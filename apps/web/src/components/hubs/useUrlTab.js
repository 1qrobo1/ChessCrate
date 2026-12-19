import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

// Small URL-synced tab helpers for the consolidated hubs. They read the
// router location so both tab clicks and app navigation update the active tab.

export function readUrlSearch() {
  if (typeof window === 'undefined') return '';
  return window.location.search || '';
}

export function useUrlSearch() {
  const location = useLocation();
  return location?.search || '';
}

export function readUrlTab(allowed = [], fallback = '', param = 'tab', search = null) {
  const list = Array.isArray(allowed) ? allowed : [];
  try {
    const raw = search === null ? readUrlSearch() : String(search || '');
    const value = new URLSearchParams(raw).get(param);
    return value && list.includes(value) ? value : fallback;
  } catch (_error) {
    return fallback;
  }
}

export function writeUrlTab(next, allowed = [], fallback = '', param = 'tab') {
  if (typeof window === 'undefined') return;
  const list = Array.isArray(allowed) ? allowed : [];
  const value = list.includes(next) ? next : fallback;
  try {
    const url = new URL(window.location.href);
    if (!value || value === fallback) url.searchParams.delete(param);
    else url.searchParams.set(param, value);
    const nextUrl = `${url.pathname}${url.search}${url.hash}`;
    window.history.pushState({}, '', nextUrl);
    window.dispatchEvent(new Event('popstate'));
  } catch (_error) {
    /* Keep the in-memory tab state if history is unavailable. */
  }
}

export function useUrlTab(allowed = [], fallback = '', param = 'tab') {
  const list = Array.isArray(allowed) ? allowed : [];
  const allowedKey = list.join('|');
  const location = useLocation();
  const [tab, setTabState] = useState(() => readUrlTab(list, fallback, param, location?.search || ''));
  useEffect(() => {
    setTabState(readUrlTab(list, fallback, param, location?.search || ''));
  }, [location?.search, location?.key, allowedKey, fallback, param]);
  const setTab = (next) => {
    const value = list.includes(next) ? next : fallback;
    setTabState(value);
    writeUrlTab(value, list, fallback, param);
  };
  return [tab, setTab];
}
