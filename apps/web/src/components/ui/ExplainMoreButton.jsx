import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Badge, Button, Sheet } from './Primitives.jsx';
import { readAISettings, readCoachConfig } from '../../state/library.js';
import { queueCoachQuestion } from '../../state/coach-handoff.js';
import {
  buildAnalysisHandoff,
  buildExplainContextRows,
  buildExplainFollowUpPrompt,
  isExplainMoreAvailable,
  normalizeExplainContext
} from '../../ai/explain-more-utils.js';

/**
 * AI-gated "Explain more" control.
 *
 * Strict divide: when AI is disabled or the chosen provider is missing required
 * settings, this component returns null and renders no button, disabled state,
 * or upsell. When AI is ready, it opens the shared Sheet with the live chess
 * context and two plain follow-up actions.
 *
 * Props:
 * - aiSettings: AI settings object (defaults to saved settings when omitted).
 * - coachConfig: optional provider config override (defaults to saved config).
 * - context: { fen, playedMove, bestMove, stockfishPv/engineLine, threat,
 *   opening/openingStats, headers, title, pgn, ply, orientation, record, review }
 * - onAskCoach(prompt, normalizedContext): optional; defaults to queued Coach handoff.
 * - onOpenInAnalysis(handoff): optional; defaults to an app event plus navigation.
 * - onNavigate(target): optional; used when no action callback is supplied.
 */
export function ExplainMoreButton({
  aiSettings,
  coachConfig = null,
  context = {},
  label = 'Explain more',
  sheetTitle = 'Explain this position',
  testId = 'explain-more-button',
  compact = false,
  className = '',
  onAskCoach = null,
  onOpenInAnalysis = null,
  onNavigate = null,
  returnToReview = false
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const wasOpenRef = useRef(false);

  const resolvedSettings = aiSettings === undefined ? readAISettings() : aiSettings;
  const resolvedConfig = coachConfig || readCoachConfig();
  const available = isExplainMoreAvailable(resolvedSettings, resolvedConfig);

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        triggerRef.current?.focus?.();
      }
      return undefined;
    }
    wasOpenRef.current = true;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    const focusTimer = window.setTimeout(() => {
      document.querySelector('.occ-sheet-root .occ-sheet-close')?.focus?.();
    }, 0);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  if (!available) return null;

  const normalized = normalizeExplainContext(context);
  const rows = buildExplainContextRows(normalized);
  const canOpenAnalysis = Boolean(normalized.fen || normalized.pgn);

  const closeSheet = () => setOpen(false);

  const askCoach = () => {
    const prompt = buildExplainFollowUpPrompt(normalized);
    setOpen(false);
    if (typeof onAskCoach === 'function') {
      onAskCoach(prompt, normalized);
      return;
    }
    queueCoachQuestion(prompt, { returnToReview: Boolean(returnToReview) });
    if (typeof onNavigate === 'function') {
      onNavigate('coach');
      return;
    }
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/coach');
      window.dispatchEvent(new Event('popstate'));
    }
  };

  const openAnalysis = () => {
    if (!canOpenAnalysis) return;
    const handoff = buildAnalysisHandoff(normalized);
    setOpen(false);
    if (typeof onOpenInAnalysis === 'function') {
      onOpenInAnalysis(handoff);
      return;
    }
    // The app shell listens for this event, routes to /analysis with the full
    // query, and cancels the event. Only fall back to a local navigation when
    // no shell listener handled it, and keep the query in that fallback too.
    let handledByApp = false;
    if (typeof window !== 'undefined') {
      handledByApp = window.dispatchEvent(new CustomEvent('occ:open-analysis', { detail: handoff, cancelable: true })) === false;
    }
    if (handledByApp) return;
    const params = new URLSearchParams();
    if (handoff.pgn) params.set('pgn', handoff.pgn);
    if (handoff.fen) params.set('fen', handoff.fen);
    if (handoff.ply !== undefined && handoff.ply !== null) params.set('ply', String(handoff.ply));
    if (handoff.opening) params.set('opening', handoff.opening);
    if (handoff.orientation === 'w' || handoff.orientation === 'b') params.set('orientation', handoff.orientation);
    const search = params.toString();
    const target = `/analysis${search ? `?${search}` : ''}`;
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', target);
      window.dispatchEvent(new Event('popstate'));
      return;
    }
    if (typeof onNavigate === 'function') onNavigate(target);
  };

  return (
    <span className={`explain-more-wrap${compact ? ' is-compact' : ''}${className ? ` ${className}` : ''}`}>
      <button
        ref={triggerRef}
        type="button"
        className={`occ-btn occ-btn-secondary${compact ? ' is-compact' : ''} explain-more-trigger`}
        data-testid={testId}
        aria-haspopup="dialog"
        aria-expanded={open ? 'true' : 'false'}
        onClick={() => setOpen(true)}
      >
        <Sparkles size={13} aria-hidden="true" />
        <span>{label}</span>
      </button>
      <Sheet
        open={open}
        onClose={closeSheet}
        title={sheetTitle}
        side="right"
        className="explain-more-sheet"
      >
        <div className="explain-more-content" data-testid="explain-more-sheet" style={{ display: 'grid', gap: '12px' }}>
          <div className="explain-more-head" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
            <Badge tone="outline">Position review</Badge>
            {normalized.title && (
              <p className="explain-more-game" style={{ margin: 0, color: 'var(--muted-foreground)', fontSize: 'var(--text-sm)' }}>
                {normalized.title}
              </p>
            )}
          </div>
          <dl
            className="explain-more-context"
            data-testid="explain-more-context"
            style={{ display: 'grid', gap: 0, margin: 0 }}
          >
            {rows.map((row) => (
              <div
                className="explain-more-row"
                data-testid={`explain-more-context-${row.key}`}
                key={row.key}
                style={{ display: 'grid', gap: '3px', padding: '9px 0', borderBottom: '1px solid var(--border)' }}
              >
                <dt
                  className="explain-more-label"
                  style={{ color: 'var(--muted-foreground)', fontSize: 'var(--text-xs)', fontWeight: 600, letterSpacing: '0.02em' }}
                >
                  {row.label}
                </dt>
                <dd
                  className="explain-more-value"
                  style={{ margin: 0, color: 'var(--foreground)', fontSize: 'var(--text-base)', overflowWrap: 'anywhere' }}
                >
                  {row.key === 'position'
                    ? <code style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-xs)' }}>{row.value}</code>
                    : row.value}
                  {row.helper && (
                    <small style={{ display: 'block', marginTop: '2px', color: 'var(--muted-foreground)', fontSize: 'var(--text-xs)' }}>
                      {row.helper}
                    </small>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <div className="explain-more-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', paddingTop: '2px' }}>
            <Button
              variant="primary"
              size="compact"
              data-testid="explain-more-ask-coach"
              onClick={askCoach}
            >
              Ask a follow-up in Coach
              <ArrowRight size={13} aria-hidden="true" />
            </Button>
            <Button
              variant="secondary"
              size="compact"
              data-testid="explain-more-open-analysis"
              onClick={openAnalysis}
              disabled={!canOpenAnalysis}
              title={!canOpenAnalysis ? 'A board position is needed first.' : undefined}
            >
              Open in Analysis
            </Button>
          </div>
        </div>
      </Sheet>
    </span>
  );
}

export default ExplainMoreButton;
