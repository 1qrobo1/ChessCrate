import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC_DIR = path.resolve(HERE, '../src');
const PRIMITIVES_PATH = path.join(SRC_DIR, 'components/ui/Primitives.jsx');

const primitivesSource = fs.readFileSync(PRIMITIVES_PATH, 'utf8');

function functionBody(source, exportName) {
  const start = source.indexOf(`export function ${exportName}(`);
  assert.ok(start >= 0, `Primitives.jsx must export ${exportName}`);
  const next = source.indexOf('\nexport ', start + 1);
  return source.slice(start, next < 0 ? undefined : next);
}

test('components/ui Primitives.jsx exports the shadcn-named primitives and compatibility aliases', () => {
  const required = [
    'Button', 'Card', 'Badge', 'Tabs', 'Input', 'Separator', 'Sheet',
    'EmptyState', 'MetricTile', 'BoardFrame'
  ];
  for (const name of required) {
    assert.match(
      primitivesSource,
      new RegExp(`export (function|const) ${name}\\b`),
      `Primitives.jsx must export ${name}`
    );
  }
  // Legacy names stay re-exported so existing imports keep working.
  assert.match(primitivesSource, /export const BentoCard = Card;/);
  assert.match(primitivesSource, /export function SectionDivider\(/);
  assert.match(primitivesSource, /export function PageShell\(/);
  assert.match(primitivesSource, /export function BoardWorkspace\(/);
});

test('the four shared layout archetypes emit their expected data-layout archetype value', () => {
  const expected = [
    ['BoardPageLayout', 'board'],
    ['ReviewWorkspaceLayout', 'review'],
    ['HubPageLayout', 'hub'],
    ['FocusedColumnLayout', 'focused']
  ];
  const seen = new Set();
  for (const [name, archetype] of expected) {
    const body = functionBody(primitivesSource, name);
    assert.match(body, new RegExp(`data-layout="${archetype}"`), `${name} must emit data-layout="${archetype}"`);
    seen.add(archetype);
  }
  // No other data-layout values should be introduced by bespoke layouts.
  const allValues = [...primitivesSource.matchAll(/data-layout="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(allValues)].sort(), [...seen].sort());
});

test('BoardPageLayout enforces a compact header with no description paragraph and a bare board frame', () => {
  const boardLayout = functionBody(primitivesSource, 'BoardPageLayout');
  assert.match(boardLayout, /occ-layout-head/);
  assert.doesNotMatch(boardLayout, /occ-layout-sub|<p\b/, 'Board headers must not render description paragraphs');
  assert.match(functionBody(primitivesSource, 'HubPageLayout'), /occ-layout-hub/);
  assert.match(functionBody(primitivesSource, 'FocusedColumnLayout'), /occ-layout-focused/);
});

test('PageShell is retired from live pages and onboarding, settings, review toast, and blunder cards use the shadcn primitives', () => {
  const read = (rel) => fs.readFileSync(path.join(SRC_DIR, rel), 'utf8');
  const onboarding = read('components/AccountOnboarding.jsx');
  const settingsNav = read('pages/settings-navigation.jsx');
  const settingsData = read('components/settings-data.jsx');
  const pill = read('components/BackgroundReviewPill.jsx');
  const blunderHub = read('components/BlunderFixHub.jsx');

  assert.match(onboarding, /FocusedColumnLayout/);
  assert.doesNotMatch(onboarding, /\bPageShell\b/);
  assert.match(onboarding, /\bButton\b/);
  assert.match(onboarding, /\bBadge\b/);
  const coachPage = read('pages/coach.jsx');
  assert.doesNotMatch(settingsNav, /\bPageShell\b/);
  assert.doesNotMatch(settingsNav, /\bFocusedColumnLayout\b/, 'settings-navigation renders inside the coach page layout with no extra wrapper');
  assert.match(coachPage, /<FocusedColumnLayout className="settings-shell settings-page">[\s\S]{0,200}<SettingsNavigationPage/);
  assert.match(settingsData, /\bButton\b/);
  assert.match(settingsData, /\bBadge\b/);
  assert.match(pill, /\bButton\b/);
  assert.match(blunderHub, /\bBadge\b/);
  assert.doesNotMatch(blunderHub, /occ-badge is-/);

  const focusedLayout = functionBody(primitivesSource, 'FocusedColumnLayout');
  assert.match(focusedLayout, /subtitle = null/);
  assert.match(focusedLayout, /occ-layout-sub/);

  const card = functionBody(primitivesSource, 'Card');
  assert.match(card, /subtitle = null/);
  assert.match(card, /occ-bento-card-subtitle/);

  const commandCss = read('pages/command-modules.css');
  assert.doesNotMatch(commandCss, /^\.occ-badge\s*\{/m, 'command-modules.css must not redefine the global .occ-badge base');
  assert.match(commandCss, /\.occ-badge\.occ-blunder-badge\s*\{/);

  const shared = read('components/shared.jsx');
  assert.doesNotMatch(shared, /<div className="page">/, 'dead legacy page wrappers must stay removed');
  assert.equal(fs.existsSync(path.join(SRC_DIR, 'pages/report-card.jsx')), false, 'unreachable report-card legacy page must stay removed');
});

test('main.jsx keeps the expected route table shape: 39 Route entries including 2 redirects and a catch-all', () => {
  const mainSource = fs.readFileSync(path.join(SRC_DIR, 'main.jsx'), 'utf8');
  const paths = [...mainSource.matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(paths.length, 39, `Expected 39 <Route> entries, found ${paths.length}`);
  assert.ok(paths.includes('/'), 'Missing root redirect');
  assert.ok(paths.includes('/opening'), 'Missing /opening redirect');
  assert.ok(paths.includes('*'), 'Missing catch-all redirect');
  assert.ok(paths.includes('/settings/:tab'), 'Missing parameterized settings route');
});
