import { useState } from 'react';
import { ThumbsDown, ThumbsUp, X } from 'lucide-react';
import {
  dismissFeedbackSurface,
  isFeedbackOnCooldown,
  sendFeedbackPulse
} from '../state/feedback-pulse.js';

/**
 * Compact, non-blocking inline feedback strip rendered only after meaningful
 * completion moments. Uses existing CSS variables exclusively — zero layout bloat.
 */
export function InlineFeedbackStrip({
  surface,
  prompt = 'Helpful?',
  context = {},
  testId = '',
  ignoreCooldown = false,
  iconOnly = false
}) {
  const [hidden, setHidden] = useState(() => !ignoreCooldown && isFeedbackOnCooldown(surface));
  const [vote, setVote] = useState(null); // null | 'up' | 'down'
  const [note, setNote] = useState('');
  const [sentNote, setSentNote] = useState(false);

  if (hidden) return null;

  const handleVote = (nextVote) => {
    setVote(nextVote);
    void sendFeedbackPulse({ surface, vote: nextVote, context });
  };

  const handleSendNote = (event) => {
    event.preventDefault();
    const trimmed = note.trim();
    if (!trimmed) {
      setSentNote(true);
      return;
    }
    setSentNote(true);
    void sendFeedbackPulse({ surface, vote: vote || 'up', note: trimmed, context });
  };

  const handleDismiss = () => {
    if (!ignoreCooldown) dismissFeedbackSurface(surface);
    setHidden(true);
  };

  if (iconOnly) {
    return (
      <span
        className="occ-inline-pulse is-compact"
        data-testid={testId || `feedback-pulse-${surface}`}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted, var(--muted))' }}
      >
        {vote ? (
          <span role="status">Thanks!</span>
        ) : (
          <>
            <button type="button" className="ghost compact" aria-label="Helpful reply" onClick={() => handleVote('up')} style={{ padding: '2px 5px', minHeight: 24 }}>
              <ThumbsUp size={12} aria-hidden="true" />
            </button>
            <button type="button" className="ghost compact" aria-label="Needs improvement" onClick={() => handleVote('down')} style={{ padding: '2px 5px', minHeight: 24 }}>
              <ThumbsDown size={12} aria-hidden="true" />
            </button>
          </>
        )}
      </span>
    );
  }

  return (
    <div
      className="occ-inline-pulse"
      data-testid={testId || `feedback-pulse-${surface}`}
      role="region"
      aria-label="Quick feedback"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 8,
        minHeight: 34,
        padding: '4px 10px',
        fontSize: 12,
        color: 'var(--text-muted, var(--muted))',
        border: '1px solid var(--border-subtle, var(--line))',
        borderRadius: 10,
        background: 'var(--surface-soft, transparent)'
      }}
    >
      {!vote ? (
        <>
          <span>{prompt}</span>
          <button type="button" className="ghost compact" aria-label="Thumbs up" onClick={() => handleVote('up')} style={{ minHeight: 26, padding: '2px 6px' }}>
            <ThumbsUp size={13} aria-hidden="true" />
          </button>
          <button type="button" className="ghost compact" aria-label="Thumbs down" onClick={() => handleVote('down')} style={{ minHeight: 26, padding: '2px 6px' }}>
            <ThumbsDown size={13} aria-hidden="true" />
          </button>
          <button type="button" className="ghost compact" aria-label="Dismiss feedback" onClick={handleDismiss} style={{ marginLeft: 'auto', minHeight: 26, padding: '2px 5px' }}>
            <X size={13} aria-hidden="true" />
          </button>
        </>
      ) : sentNote ? (
        <>
          <span role="status">Thanks for the feedback!</span>
          <button type="button" className="ghost compact" aria-label="Close feedback" onClick={handleDismiss} style={{ marginLeft: 'auto', minHeight: 26, padding: '2px 5px' }}>
            <X size={13} aria-hidden="true" />
          </button>
        </>
      ) : (
        <form onSubmit={handleSendNote} style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 200 }}>
          <span>Thanks — anything we should improve?</span>
          <input
            type="text"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Optional note"
            aria-label="Optional feedback note"
            maxLength={300}
            style={{ flex: 1, minWidth: 110, fontSize: 12, padding: '3px 8px', minHeight: 26 }}
          />
          <button type="submit" className="secondary compact" style={{ minHeight: 26, padding: '2px 8px' }}>Send</button>
          <button type="button" className="ghost compact" aria-label="Close feedback" onClick={handleDismiss} style={{ minHeight: 26, padding: '2px 5px' }}>
            <X size={13} aria-hidden="true" />
          </button>
        </form>
      )}
    </div>
  );
}
