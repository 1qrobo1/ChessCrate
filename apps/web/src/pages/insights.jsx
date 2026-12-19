import { useMemo } from 'react';
import { trainingCandidates } from '../state/training.js';
import { activityStreak, buildDailyPlan, dailyTaskEvidence } from '../state/insights.js';
import { readOpeningProgress } from '../state/openings.js';
import { readOpeningDrillProgress } from '../state/openingDrills.js';
import { TrainingAccountScope } from '../components/training-account-scope.jsx';
import { DnaPage as EloDnaPage } from './dna.jsx';
import {
  BentoCard,
  HubPageLayout,
  MetricTile,
  RailSection
} from '../components/ui/Primitives.jsx';
import {
  BookOpen, CalendarCheck2, Check, Search, ShieldAlert, Sparkles, Zap
} from 'lucide-react';

const TASK_ICONS = {
  review: Search,
  shield: ShieldAlert,
  opening: BookOpen,
  tactics: Zap
};

export function DailyPlanPage({ library, progress, accountSync, onNavigate, onOpenGame }) {
  const { tasks: plan } = useMemo(() => buildDailyPlan(library), [library]);
  const evidence = useMemo(() => dailyTaskEvidence({
    library,
    progress,
    openingProgress: readOpeningProgress(),
    openingDrillProgress: readOpeningDrillProgress()
  }), [library, progress]);
  const completed = evidence.completedIds;
  const completedCount = completed.length;

  return (
    <HubPageLayout
      className="daily-v2"
      testId="daily-plan-page"
      eyebrow={`Daily plan · ${new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}`}
      title="Daily Plan"
      actions={
        <MetricTile
          inset
          label="Today's set"
          value={<span data-testid="daily-count">{completedCount}/{plan.length}</span>}
          tone={completedCount > 0 && completedCount >= plan.length ? 'accent' : 'default'}
        />
      }
    >
      <RailSection
        divided
        className="daily-set-panel"
        title={<span className="daily-set-title"><CalendarCheck2 size={16} aria-hidden="true" /> Today&apos;s set</span>}
        meta={`${completedCount} of ${plan.length} done`}
      >
        <div className="daily-progress" role="progressbar" aria-valuenow={completedCount} aria-valuemin={0} aria-valuemax={plan.length}>
          <i style={{ width: `${(completedCount / Math.max(1, plan.length)) * 100}%` }} />
        </div>

        <TrainingAccountScope accountSync={accountSync} library={library} compact />

        <div className="daily-set-list">
          {plan.map((task) => {
            const isDone = completed.includes(task.id);
            const Icon = TASK_ICONS[task.id] || Sparkles;
            const handleOpen = () => {
              if (task.id === 'review' && task.gameItem?.review && onOpenGame) {
                onOpenGame(task.gameItem);
              } else {
                onNavigate(task.section);
              }
            };
            return (
              <BentoCard
                compact
                className={`daily-set-card${isDone ? ' is-complete' : ''}`}
                key={task.id}
                testId={`daily-task-${task.id}`}
                eyebrow={task.category}
                title={
                  <span className="daily-set-card-head">
                    <span className={`daily-set-icon is-${task.id}`} aria-hidden="true">
                      <Icon size={16} />
                    </span>
                    <span>{task.title}</span>
                  </span>
                }
                meta={`${task.minutes} min`}
                footer={
                  <div className="daily-set-card-foot">
                    <span className={`daily-set-check${isDone ? ' is-done' : ''}`}>
                      <span className="daily-set-box" aria-hidden="true">
                        {isDone && <Check size={12} />}
                      </span>
                      {isDone ? '1/1' : '0/1'}
                      <small>{isDone ? evidence.details[task.id] : task.source || 'Ready'}</small>
                    </span>
                    <button type="button" className={isDone ? 'secondary compact' : 'primary compact'} onClick={handleOpen}>
                      {isDone ? 'Practice again' : task.action || 'Start'}
                    </button>
                  </div>
                }
              >
                <p className="daily-set-desc">{task.description}</p>
              </BentoCard>
            );
          })}
        </div>
      </RailSection>

      <div className="occ-metric-grid daily-stats">
        <MetricTile label="Training Elo" value={progress.rating} />
        <MetricTile label="Puzzles solved" value={Object.keys(progress.solved || {}).length} />
        <MetricTile label="Recent solves" value={progress.solveTimes?.length || 0} />
      </div>
    </HubPageLayout>
  );
}

export function LeaderboardPage({ library, progress, accountSync }) {
  const streak = activityStreak({ library, progress, openingProgress: readOpeningProgress(), openingDrillProgress: readOpeningDrillProgress() });
  const positions = trainingCandidates(library).length;
  return (
    <HubPageLayout
      className="leaderboard-page"
      testId="leaderboard-page"
      eyebrow="Local progress"
      title="Leaderboard"
    >
      <TrainingAccountScope accountSync={accountSync} library={library} />
      <div className="occ-metric-grid" data-testid="leaderboard-metrics">
        <MetricTile label="Reviews completed" value={library.length} />
        <MetricTile label="Critical positions" value={positions} />
        <MetricTile label="Current streak" value={`${streak} day${streak === 1 ? '' : 's'}`} tone={streak > 0 ? 'accent' : 'default'} />
        <MetricTile label="Training Elo" value={progress.rating} />
        <MetricTile label="Puzzles solved" value={Object.keys(progress.solved || {}).length} />
      </div>
    </HubPageLayout>
  );
}

export function DnaPage(props) {
  return <EloDnaPage {...props} />;
}
