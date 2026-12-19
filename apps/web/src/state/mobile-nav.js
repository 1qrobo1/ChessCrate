import { buildMobileMoreMenuGroups, manifestEntry } from '../routes/route-manifest.js';

export const MOBILE_PRIMARY_TABS = Object.freeze([
  { id: 'dashboard', label: 'Today', icon: 'home' },
  { id: 'review', label: 'Review', icon: 'chart' },
  { id: 'analysis', label: 'Analysis', icon: 'cpu' },
  { id: 'puzzles', label: 'Puzzles', icon: 'target' }
]);

const PRIMARY_TAB_IDS = new Set(MOBILE_PRIMARY_TABS.map((tab) => tab.id));

export function resolveMobileActiveTab(section) {
  if (PRIMARY_TAB_IDS.has(section)) return section;
  return 'more';
}

// Structured groups come from the single route manifest (routes/route-manifest.js).
export function buildMobileMoreGroups() {
  return buildMobileMoreMenuGroups();
}

export function mobileMoreEntry(id) {
  return manifestEntry(id);
}
