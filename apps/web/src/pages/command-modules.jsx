import { GuessTheGmMove } from '../components/GuessTheGmMove.jsx';
import { ThinkingProcessDrill } from '../components/ThinkingProcessDrill.jsx';
import { EvalDrill } from '../components/EvalDrill.jsx';
import { BlindfoldDrill } from '../components/BlindfoldDrill.jsx';
import { IntuitionStorm } from '../components/IntuitionStorm.jsx';
import { ManeuversFlow } from '../components/ManeuversFlow.jsx';
import { OpeningModelsExplorer } from '../components/OpeningModelsExplorer.jsx';
import { BlunderFixHub } from '../components/BlunderFixHub.jsx';
import { TimeManagementReport } from '../components/TimeManagementReport.jsx';
import { OpeningWeaknessFinder } from '../components/OpeningWeaknessFinder.jsx';
import { EndgameHub } from '../components/EndgameHub.jsx';
import './command-modules.css';
import './command-modules-fixes.css';

export function GrandmasterTelemetryPage({ onNavigate }) {
  return <GuessTheGmMove onNavigate={onNavigate} />;
}

export function ProphylaxisEnginePage({ library = [], connectedProfile = null, onNavigate }) {
  return <ThinkingProcessDrill library={library} connectedProfile={connectedProfile} onNavigate={onNavigate} />;
}

export function TacticalAuditPage({ library = [], games = [], connectedProfile = null, onNavigate, onLoadDemoGames = null }) {
  return <BlunderFixHub library={library} games={games} connectedProfile={connectedProfile} onNavigate={onNavigate} onLoadDemoGames={onLoadDemoGames} />;
}

export function PacingAnalyticsPage({ library = [], games = [], connectedProfile = null, onNavigate = null, onAddGames = null, onLoadDemoGames = null }) {
  return <TimeManagementReport library={library} games={games} connectedProfile={connectedProfile} onNavigate={onNavigate} onAddGames={onAddGames} onLoadDemoGames={onLoadDemoGames} />;
}

export function VisualizationGridPage() {
  return <BlindfoldDrill />;
}

export function PositionMatrixPage({ games = [], library = [], connectedProfile = null, onNavigate }) {
  return <OpeningModelsExplorer games={games} library={library} connectedProfile={connectedProfile} onNavigate={onNavigate} />;
}

export function EvalDrillPage({ onNavigate }) {
  return <EvalDrill onNavigate={onNavigate} />;
}

export function IntuitionStormPage() {
  return <IntuitionStorm />;
}

export function ManeuversFlowPage() {
  return <ManeuversFlow />;
}

import { HubPageLayout } from '../components/ui/Primitives.jsx';

export function OpeningWeaknessPage({ library = [], games = [], connectedProfile = null, onNavigate }) {
  return (
    <HubPageLayout
      className="occ-drill-page"
      testId="module-page-opening-weakness"
      eyebrow="Openings · Weakness Finder"
      title="Opening Weakness"
    >
      <OpeningWeaknessFinder embedded library={library} games={games} connectedProfile={connectedProfile} onNavigate={onNavigate} />
    </HubPageLayout>
  );
}

export function EndgameHubPage(props) {
  return <EndgameHub {...props} />;
}
