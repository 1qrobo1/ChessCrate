import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, Loader2, MessageSquare, Send, X } from 'lucide-react';
import { submitFeedback } from '../api/client.js';
import './beta-feedback.css';

export const APP_BETA_VERSION = '0.9.0-beta.1';

export const FEEDBACK_CATEGORIES = Object.freeze([
  { id: 'bug', label: 'Bug' },
  { id: 'confusing-ux', label: 'Confusing UX' },
  { id: 'eval-move-label', label: 'Eval / Move Label' },
  { id: 'feature-idea', label: 'Feature Idea' }
]);

const MIN_MESSAGE_LEN = 5;
const MAX_MESSAGE_LEN = 2000;

function readPwaStandalone() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches
    || window.navigator?.standalone === true
  );
}

export function FeedbackModal({ open, onClose, currentPath = '/', currentPgn = '' }) {
  const [category, setCategory] = useState('bug');
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [includePgn, setIncludePgn] = useState(false);
  const [website, setWebsite] = useState(''); // hidden honeypot
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const textareaRef = useRef(null);
  const abortRef = useRef(null);

  const hasLoadedGame = Boolean(String(currentPgn || '').trim());

  const diagnostics = useMemo(() => ({
    route: String(currentPath || '/'),
    viewport: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown',
    pwaStandalone: readPwaStandalone(),
    appVersion: APP_BETA_VERSION
  }), [currentPath, open]);

  useEffect(() => {
    if (!open) return undefined;
    setError('');
    setSent(false);
    setIncludePgn(false);
    setWebsite('');
    const focusTimer = window.setTimeout(() => textareaRef.current?.focus(), 30);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [open, onClose]);

  if (!open) return null;

  const trimmedLen = message.trim().length;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (trimmedLen < MIN_MESSAGE_LEN) {
      setError(`Please share at least ${MIN_MESSAGE_LEN} characters so we can act on your note.`);
      return;
    }
    if (trimmedLen > MAX_MESSAGE_LEN) {
      setError(`Please keep feedback under ${MAX_MESSAGE_LEN} characters.`);
      return;
    }

    setSubmitting(true);
    setError('');
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await submitFeedback({
        category,
        message: message.trim(),
        contact: contact.trim() || undefined,
        pgn: hasLoadedGame && includePgn ? String(currentPgn).trim() : undefined,
        website,
        metadata: diagnostics
      }, { signal: controller.signal });
      setSent(true);
      setMessage('');
      setIncludePgn(false);
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setError(err?.message || 'Could not send feedback right now. Please try again.');
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setSubmitting(false);
    }
  };

  return (
    <div
      className="occ-feedback-backdrop"
      data-testid="feedback-modal-backdrop"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <section
        className="occ-feedback-dialog panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="occ-feedback-title"
        data-testid="feedback-modal"
      >
        <header className="occ-feedback-head">
          <div className="occ-feedback-head-title">
            <MessageSquare size={17} aria-hidden="true" />
            <div>
              <h2 id="occ-feedback-title">Send beta feedback</h2>
              <small>Bug reports, move label questions, or ideas</small>
            </div>
          </div>
          <button
            type="button"
            className="occ-feedback-close"
            data-testid="feedback-modal-close"
            onClick={() => onClose?.()}
            aria-label="Close feedback dialog"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </header>

        <div className="occ-feedback-scroll">
          {sent ? (
            <div className="occ-feedback-success" role="status" data-testid="feedback-success">
              <CheckCircle2 size={28} aria-hidden="true" />
              <h3>Thanks — sent!</h3>
              <p>Your feedback was received and will help sharpen OpenChessCoach during the beta.</p>
              <div className="button-row">
                <button
                  type="button"
                  className="secondary compact"
                  onClick={() => setSent(false)}
                >
                  Send another note
                </button>
                <button
                  type="button"
                  className="primary compact"
                  onClick={() => onClose?.()}
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form className="occ-feedback-form" onSubmit={handleSubmit} noValidate>
              {/* Hidden honeypot for spam bots */}
              <div className="occ-feedback-hp" aria-hidden="true">
                <label htmlFor="occ-feedback-website">Website</label>
                <input
                  id="occ-feedback-website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(event) => setWebsite(event.target.value)}
                />
              </div>

              <div className="occ-feedback-field">
                <span className="occ-feedback-label" id="occ-feedback-cat-label">Category</span>
                <div className="occ-feedback-categories" role="radiogroup" aria-labelledby="occ-feedback-cat-label">
                  {FEEDBACK_CATEGORIES.map((item) => {
                    const active = category === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-testid={`feedback-cat-${item.id}`}
                        className={`occ-feedback-cat-btn${active ? ' is-active' : ''}`}
                        onClick={() => setCategory(item.id)}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="occ-feedback-field">
                <div className="occ-feedback-label-row">
                  <label className="occ-feedback-label" htmlFor="occ-feedback-message">What happened or what would help?</label>
                  <span className="occ-feedback-counter">{trimmedLen}/{MAX_MESSAGE_LEN}</span>
                </div>
                <textarea
                  ref={textareaRef}
                  id="occ-feedback-message"
                  data-testid="feedback-message"
                  rows={4}
                  required
                  minLength={MIN_MESSAGE_LEN}
                  maxLength={MAX_MESSAGE_LEN}
                  value={message}
                  onChange={(event) => {
                    setMessage(event.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Describe the bug, confusing step, eval label, or idea…"
                />
              </div>

              <div className="occ-feedback-field">
                <label className="occ-feedback-label" htmlFor="occ-feedback-contact">
                  Contact / Username <span className="occ-feedback-optional">(optional)</span>
                </label>
                <input
                  id="occ-feedback-contact"
                  data-testid="feedback-contact"
                  type="text"
                  maxLength={120}
                  value={contact}
                  onChange={(event) => setContact(event.target.value)}
                  placeholder="Reddit u/handle, Discord tag, or email if you want a reply"
                />
              </div>

              {hasLoadedGame && (
                <label className="occ-feedback-checkbox" data-testid="feedback-include-pgn-label">
                  <input
                    type="checkbox"
                    data-testid="feedback-include-pgn"
                    checked={includePgn}
                    onChange={(event) => setIncludePgn(event.target.checked)}
                  />
                  <span>Include current game PGN <small>(unchecked by default)</small></span>
                </label>
              )}

              <details className="occ-feedback-diagnostics" data-testid="feedback-diagnostics">
                <summary>
                  <span>Technical info attached: route, viewport, PWA mode, beta version</span>
                  <ChevronDown size={13} aria-hidden="true" />
                </summary>
                <div className="occ-feedback-diagnostics-grid">
                  <span>Route: <code>{diagnostics.route}</code></span>
                  <span>Viewport: <code>{diagnostics.viewport}</code></span>
                  <span>PWA standalone: <code>{diagnostics.pwaStandalone ? 'yes' : 'no'}</code></span>
                  <span>Version: <code>{diagnostics.appVersion}</code></span>
                </div>
              </details>

              {error && (
                <p className="occ-feedback-error" role="alert" data-testid="feedback-error">
                  {error}
                </p>
              )}

              <div className="occ-feedback-actions">
                <button type="button" className="secondary compact" onClick={() => onClose?.()} disabled={submitting}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary compact"
                  data-testid="feedback-submit"
                  disabled={submitting}
                >
                  {submitting
                    ? <><Loader2 size={14} className="gr-spin" aria-hidden="true" /> Sending…</>
                    : <><Send size={14} aria-hidden="true" /> Send feedback</>}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
