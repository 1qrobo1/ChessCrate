import { lazy } from 'react';
import { pathToSection } from './flat-routes.js';

// Each dynamic import is cached at module scope so React.lazy and hover/focus
// prefetching share one request instead of loading the same route twice.
const modulePromises = new Map();

function loadModule(key, importer) {
  let promise = modulePromises.get(key);
  if (!promise) {
    promise = importer().catch((error) => {
      modulePromises.delete(key);
      throw error;
    });
    modulePromises.set(key, promise);
  }
  return promise;
}

function lazyNamed(key, importer, exportName) {
  return lazy(() => loadModule(key, importer).then((module) => ({ default: module[exportName] })));
}

const loadAnalysisBoard = () => loadModule('analysis-board', () => import('../pages/analysis-board.jsx'));
const loadCoach = () => loadModule('coach', () => import('../pages/coach.jsx'));
const loadCommandModules = () => loadModule('command-modules', () => import('../pages/command-modules.jsx'));
const loadCourses = () => loadModule('courses', () => import('../pages/courses.jsx'));
const loadInsights = () => loadModule('insights', () => import('../pages/insights.jsx'));
const loadLibrary = () => loadModule('library', () => import('../components/shared.jsx'));
const loadMore = () => loadModule('more', () => import('../pages/more.jsx'));
const loadOpenings = () => loadModule('openings', () => import('../pages/openings.jsx'));
const loadPlayerAccount = () => loadModule('player-account', () => import('../pages/player-account.jsx'));
const loadPuzzleAnalysis = () => loadModule('puzzle-analysis', () => import('../pages/puzzleAnalysis.jsx'));
const loadPuzzles = () => loadModule('puzzles', () => import('../pages/puzzles.jsx'));
const loadSparring = () => loadModule('sparring', () => import('../pages/sparring.jsx'));
const loadStyleStudio = () => loadModule('style-studio', () => import('../pages/style-studio.jsx'));

export const LazyTelemetryPage = lazyNamed('command-modules', () => import('../pages/command-modules.jsx'), 'GrandmasterTelemetryPage');
export const LazyProphylaxisPage = lazyNamed('command-modules', () => import('../pages/command-modules.jsx'), 'ProphylaxisEnginePage');
export const LazyAuditPage = lazyNamed('command-modules', () => import('../pages/command-modules.jsx'), 'TacticalAuditPage');
export const LazyPacingPage = lazyNamed('command-modules', () => import('../pages/command-modules.jsx'), 'PacingAnalyticsPage');
export const LazyVisualizationPage = lazyNamed('command-modules', () => import('../pages/command-modules.jsx'), 'VisualizationGridPage');
export const LazyEvalDrillPage = lazyNamed('command-modules', () => import('../pages/command-modules.jsx'), 'EvalDrillPage');
export const LazyManeuversPage = lazyNamed('command-modules', () => import('../pages/command-modules.jsx'), 'ManeuversFlowPage');
export const LazyEndgameHubPage = lazyNamed('command-modules', () => import('../pages/command-modules.jsx'), 'EndgameHubPage');

export const LazyOpeningsPage = lazyNamed('openings', () => import('../pages/openings.jsx'), 'OpeningsPage');
export const LazyPuzzleTrainingPage = lazyNamed('puzzles', () => import('../pages/puzzles.jsx'), 'PuzzleTrainingPage');
export const LazyPuzzleAnalysisPage = lazyNamed('puzzle-analysis', () => import('../pages/puzzleAnalysis.jsx'), 'PuzzleAnalysisPage');
export const LazyAnalysisBoardPage = lazyNamed('analysis-board', () => import('../pages/analysis-board.jsx'), 'AnalysisBoardPage');
export const LazyDailyPlanPage = lazyNamed('insights', () => import('../pages/insights.jsx'), 'DailyPlanPage');
export const LazyDnaPage = lazyNamed('insights', () => import('../pages/insights.jsx'), 'DnaPage');
export const LazyLeaderboardPage = lazyNamed('insights', () => import('../pages/insights.jsx'), 'LeaderboardPage');
export const LazyCoachPage = lazyNamed('coach', () => import('../pages/coach.jsx'), 'CoachPage');
export const LazySettingsPage = lazyNamed('coach', () => import('../pages/coach.jsx'), 'SettingsPage');
export const LazySparringPage = lazyNamed('sparring', () => import('../pages/sparring.jsx'), 'SparringPage');
export const LazyPlayerAccountPage = lazyNamed('player-account', () => import('../pages/player-account.jsx'), 'PlayerAccountPage');
export const LazyCoursesPage = lazyNamed('courses', () => import('../pages/courses.jsx'), 'CoursesPage');
export const LazyStyleStudioPage = lazyNamed('style-studio', () => import('../pages/style-studio.jsx'), 'StyleStudioPage');
export const LazyLibraryPage = lazyNamed('library', () => import('../components/shared.jsx'), 'LibraryPage');
export const LazyMorePage = lazyNamed('more', () => import('../pages/more.jsx'), 'MorePage');

// Routes that stay in the initial entry chunk (landing surfaces).
const EAGER_SECTIONS = new Set(['dashboard', 'review', 'immersive-review']);

// Hover/focus preloaders keyed by the canonical section id from pathToSection.
const ROUTE_PRELOADERS = Object.freeze({
  'gm-games': loadCommandModules,
  prophylaxis: loadCommandModules,
  audit: loadCommandModules,
  pacing: loadCommandModules,
  visualization: loadCommandModules,
  'opening-weakness': loadOpenings,
  'eval-drill': loadCommandModules,
  'intuition-storm': loadPuzzles,
  maneuvers: loadCommandModules,
  endgames: loadCommandModules,
  matrix: loadOpenings,
  openings: loadOpenings,
  woodpecker: loadPuzzles,
  'mate-drill': loadPuzzles,
  'quiet-moves': loadPuzzles,
  puzzles: loadPuzzles,
  shield: loadPuzzles,
  training: loadCommandModules,
  conversion: loadCommandModules,
  'puzzle-analysis': loadPuzzleAnalysis,
  analysis: loadAnalysisBoard,
  sandbox: loadAnalysisBoard,
  daily: loadInsights,
  dna: loadInsights,
  leaderboard: loadInsights,
  coach: loadCoach,
  settings: loadCoach,
  sparring: loadSparring,
  account: loadPlayerAccount,
  courses: loadCourses,
  styles: loadStyleStudio,
  library: loadLibrary,
  more: loadMore
});

export function prefetchRoute(target) {
  const text = String(target || '').trim();
  if (!text) return;
  const path = text.startsWith('/') ? text : `/${text.replace(/^\/+/, '')}`;
  const cleanPath = path.split(/[?#]/)[0];
  const section = pathToSection(cleanPath);
  if (!section || EAGER_SECTIONS.has(section)) return;
  const loader = ROUTE_PRELOADERS[section];
  if (!loader) return;
  loader().catch(() => { /* Prefetch is best-effort; the route loader retries. */ });
}
