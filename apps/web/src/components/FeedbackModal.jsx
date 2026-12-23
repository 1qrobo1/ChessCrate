import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { CheckIcon, CopyIcon, MessageSquareIcon, SendIcon, XIcon } from './icons/animated/index.js';
import { submitFeedback } from '../api/client.js';
import './beta-feedback.css';

export const APP_BETA_VERSION = '0.9.0-beta.1';

// Worker keys stay stable (bug / confusing-ux / feature-idea) so validation and
// rate-limiting on the existing feedback endpoint do not change.
export const FEEDBACK_CATEGORIES = Object.freeze([
  { id: 'bug', label: 'Something broke' },
  { id: 'confusing-ux', label: 'Feels clunky' },
  { id: 'feature-idea', label: 'Feature idea' }
]);

export const RECENTLY_SHAPED = Object.freeze([
  'Plain pawn-drop wording',
  '1-second blindfold peek',
  '8x8 blunder heatmap'
]);

const MIN_MESSAGE_LEN = 5;
const MAX_MESSAGE_LEN = 2000;

export const FEEDBACK_LEAD = "Built solo for players — no ego here. If something feels clunky, broken, or missing, drop a quick note and I'll look at changing it.";

function readPwaStandalone() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches
    || window.navigator?.standalone === true
  );
}

function categoryLabelFor(id) {
  return FEEDBACK_CATEGORIES.find((item) => item.id === id)?.label || 'Note';
}

function buildCopyNote({ category, message, contact, diagnostics }) {
  const lines = [
    `ChessCrate feedback — ${categoryLabelFor(category)}`,
    '',
    message
  ];
  if (contact) lines.push('', `Contact: ${contact}`);
  lines.push('', `Route: ${diagnostics.route} · Viewport: ${diagnostics.viewport} · Version: ${diagnostics.appVersion}`);
  return lines.join('\n');
}

export function FeedbackModal({ open, onClose, currentPath = '/' }) {
  const [category, setCategory] = useState('bug');
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [website, setWebsite] = useState(''); // hidden honeypot
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [messageInvalid, setMessageInvalid] = useState(false);
  const [copyNote, setCopyNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const textareaRef = useRef(null);
  const copyRef = useRef(null);
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const abortRef = useRef(null);

  const diagnostics = useMemo(() => ({
    route: String(currentPath || '/'),
    viewport: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown',
    pwaStandalone: readPwaStandalone(),
    appVersion: APP_BETA_VERSION
  }), [currentPath, open]);

  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setError('');
    setMessageInvalid(false);
    setSent(false);
    setWebsite('');
    setCopyNote('');
    setCopied(false);
    setCopyError('');
    const focusTimer = window.setTimeout(() => textareaRef.current?.focus(), 30);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = [...dialog.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
        .filter((element) => element.getAttribute('aria-hidden') !== 'true' && element.getClientRects().length > 0);
      if (!focusable.length) { event.preventDefault(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown, true);
      abortRef.current?.abort();
      abortRef.current = null;
      const previous = previousFocusRef.current;
      if (previous && previous.isConnected) previous.focus?.();
    };
  }, [open]);

  if (!open) return null;

  const trimmedMessage = message.trim();
  const trimmedLen = trimmedMessage.length;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (trimmedLen < MIN_MESSAGE_LEN) {
      setMessageInvalid(true);
      setError('Add a few words first — one sentence is plenty.');
      textareaRef.current?.focus();
      return;
    }
    if (trimmedLen > MAX_MESSAGE_LEN) {
      setError(`Please keep feedback under ${MAX_MESSAGE_LEN} characters.`);
      return;
    }

    setSubmitting(true);
    setMessageInvalid(false);
    setError('');
    setCopyNote('');
    setCopied(false);
    setCopyError('');
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await submitFeedback({
        category,
        message: trimmedMessage,
        contact: contact.trim() || undefined,
        website,
        metadata: diagnostics
      }, { signal: controller.signal });
      setSent(true);
      setMessage('');
      setContact('');
      setCopyNote('');
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setError(err?.message || 'Could not send feedback right now. Check your connection and try again.');
        setCopyNote(buildCopyNote({
          category,
          message: trimmedMessage,
          contact: contact.trim(),
          diagnostics
        }));
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setSubmitting(false);
    }
  };

  const handleCopyNote = async () => {
    if (!copyNote) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(copyNote);
      setCopied(true);
      setCopyError('');
      return;
    } catch (_err) {
      const field = copyRef.current;
      if (field) {
        field.focus();
        field.select();
      }
      try {
        if (typeof document.execCommand === 'function' && document.execCommand('copy')) {
          setCopied(true);
          setCopyError('');
          return;
        }
      } catch (_execErr) { /* fall through to manual hint */ }
      setCopied(false);
      setCopyError('Select the text above and copy it manually.');
    }
  };

  const catLabel = categoryLabelFor(category);

  return (
    <div
      className="occ-feedback-backdrop"
      data-testid="feedback-modal-backdrop"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <section
        ref={dialogRef}
        className="occ-feedback-dialog panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="occ-feedback-title"
        data-testid="feedback-modal"
      >
        <header className="occ-feedback-head">
          <div className="occ-feedback-head-title">
            <MessageSquareIcon size={17} aria-hidden="true" />
            <div>
              <h2 id="occ-feedback-title">Suggest a change</h2>
              <small>Every note gets read — no ticket queue.</small>
            </div>
          </div>
          <button
            type="button"
            className="occ-feedback-close"
            data-testid="feedback-modal-close"
            onClick={() => onClose?.()}
            aria-label="Close feedback dialog"
          >
            <XIcon size={17} aria-hidden="true" />
          </button>
        </header>

        <div className="occ-feedback-scroll">
          {sent ? (
            <div className="occ-feedback-success" role="status" data-testid="feedback-success">
              <CheckCircle2 size={28} aria-hidden="true" />
              <h3 data-testid="feedback-success-title">Got it — thanks for helping shape ChessCrate</h3>
              <p>I read every note and use it to decide what to fix next.</p>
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

              <p className="occ-feedback-lead" data-testid="feedback-lead">{FEEDBACK_LEAD}</p>

              <div className="occ-feedback-field">
                <span className="occ-feedback-label" id="occ-feedback-cat-label">Quick pick</span>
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
                  <label className="occ-feedback-label" htmlFor="occ-feedback-message">Your note</label>
                  <span className="occ-feedback-counter">{trimmedLen}/{MAX_MESSAGE_LEN}</span>
                </div>
                <textarea
                  ref={textareaRef}
                  id="occ-feedback-message"
                  data-testid="feedback-message"
                  rows={3}
                  required
                  minLength={MIN_MESSAGE_LEN}
                  maxLength={MAX_MESSAGE_LEN}
                  value={message}
                  aria-invalid={messageInvalid ? 'true' : undefined}
                  aria-describedby={messageInvalid ? 'occ-feedback-error' : undefined}
                  onChange={(event) => {
                    setMessage(event.target.value);
                    if (error) setError('');
                    if (messageInvalid) setMessageInvalid(false);
                    if (copyNote) { setCopyNote(''); setCopied(false); setCopyError(''); }
                  }}
                  placeholder="What would make this better? One sentence is plenty."
                />
              </div>

              <div className="occ-feedback-field">
                <label className="occ-feedback-label" htmlFor="occ-feedback-contact">
                  Contact <span className="occ-feedback-optional">(optional)</span>
                </label>
                <input
                  id="occ-feedback-contact"
                  data-testid="feedback-contact"
                  type="text"
                  maxLength={120}
                  value={contact}
                  onChange={(event) => setContact(event.target.value)}
                  placeholder="Want a ping when it's fixed? Optional"
                />
              </div>

              <p className="occ-feedback-auto-note" data-testid="feedback-auto-attached">
                Attached automatically: <code>{diagnostics.route}</code> · <code>{diagnostics.viewport}</code>
              </p>

              <div className="occ-feedback-shaped" data-testid="feedback-recently-shaped">
                <span className="occ-feedback-shaped-title">Recently shaped by feedback</span>
                <ul className="occ-feedback-shaped-list">
                  {RECENTLY_SHAPED.map((item) => (
                    <li key={item}>
                      <CheckCircle2 size={12} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {error && (
                <p className="occ-feedback-error" id="occ-feedback-error" role="alert" data-testid="feedback-error">
                  {error}
                </p>
              )}

              {copyNote && (
                <div className="occ-feedback-fallback" role="region" aria-label="Copy note fallback" data-testid="feedback-fallback">
                  <div className="occ-feedback-fallback-head">
                    <strong>Couldn&apos;t send that — your note is safe to copy.</strong>
                    <span>Paste it to me when you&apos;re back online.</span>
                  </div>
                  <textarea
                    ref={copyRef}
                    className="occ-feedback-fallback-text"
                    data-testid="feedback-copy-note"
                    readOnly
                    rows={4}
                    value={copyNote}
                    aria-label="Copyable feedback note"
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <div className="occ-feedback-fallback-actions">
                    <button type="button" className="secondary compact" data-testid="feedback-copy-btn" onClick={handleCopyNote}>
                      {copied
                        ? <><CheckIcon size={14} aria-hidden="true" /> Copied</>
                        : <><CopyIcon size={14} aria-hidden="true" /> Copy note</>}
                    </button>
                    {copyError && <span className="occ-feedback-copy-hint" data-testid="feedback-copy-hint">{copyError}</span>}
                  </div>
                </div>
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
                    : <><SendIcon size={14} aria-hidden="true" /> Send note</>}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
