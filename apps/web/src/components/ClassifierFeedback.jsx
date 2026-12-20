import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Copy, Loader2, X } from 'lucide-react';
import { submitClassifierFeedback } from '../api/client.js';
import {
  CLASSIFIER_FEEDBACK_SESSION_CAP,
  buildClassifierCopyText,
  buildClassifierFailurePayload,
  bumpClassifierReportCount,
  defaultExpectedGrade,
  gradeOptionsFor,
  missedBrilliantBlockReason,
  readClassifierReportCount,
  whyNotBrilliantLine
} from '../utils/classifier-feedback.js';

// Guarded "Wrong grade?" control for the active move-feedback panel.
// The popover is absolutely/fixed positioned so opening it never reflows the
// board or the panel (zero layout shift).
export function ClassifierFeedback({
  record,
  index = -1,
  pgn = '',
  explanation = '',
  variant = 'coach',
  testIdPrefix = 'wrong-grade'
}) {
  const isHud = variant === 'hud';
  const storageKeyRef = useRef('');
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [note, setNote] = useState('');
  const [whyLine, setWhyLine] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [copyText, setCopyText] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const [count, setCount] = useState(() => readClassifierReportCount());
  const rootRef = useRef(null);
  const popoverRef = useRef(null);

  const options = useMemo(() => gradeOptionsFor(record), [record]);
  const reachedCap = count >= CLASSIFIER_FEEDBACK_SESSION_CAP;
  const moveKey = record ? `${record.ply ?? index}-${record.san || ''}-${record.uci || ''}-${index}` : '';

  // Reset the whole popover when the user steps to another move.
  useEffect(() => {
    if (storageKeyRef.current === moveKey) return;
    storageKeyRef.current = moveKey;
    setOpen(false);
    setSelected(null);
    setNote('');
    setWhyLine('');
    setSubmitting(false);
    setSent(false);
    setError('');
    setCopyText('');
    setCopied(false);
    setCopyError('');
  }, [moveKey]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open]);

  // Move focus into the dialog when it opens, and close it when the user
  // clicks/taps outside so the move list underneath stays usable.
  useEffect(() => {
    if (!open) return undefined;
    const ensureFocusInside = () => {
      const dialog = popoverRef.current;
      if (!dialog) return;
      if (dialog.contains(document.activeElement)) return;
      const firstControl = dialog.querySelector('button[role="radio"]:not([disabled]), button:not([disabled]), textarea:not([disabled])');
      if (firstControl && typeof firstControl.focus === 'function') {
        firstControl.focus({ preventScroll: true });
      }
      if (!dialog.contains(document.activeElement)) {
        dialog.focus?.({ preventScroll: true });
      }
    };
    ensureFocusInside();
    const rafId = window.requestAnimationFrame(ensureFocusInside);
    return () => window.cancelAnimationFrame(rafId);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target) && !submitting) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [open, submitting]);

  if (!record) return null;

  const openPopover = () => {
    setCount(readClassifierReportCount());
    setSelected((current) => current || defaultExpectedGrade(record));
    setOpen(true);
  };

  const closePopover = () => {
    if (submitting) return;
    setOpen(false);
  };

  const handleSelect = (id) => {
    if (sent || submitting || reachedCap) return;
    if (id === 'missed-brilliant') {
      const blocking = missedBrilliantBlockReason(record);
      if (blocking) {
        setWhyLine(blocking);
        setSelected(null);
        return;
      }
    }
    setSelected(id);
    setError('');
  };

  const handleWhy = () => {
    setWhyLine(whyNotBrilliantLine(record));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting || sent || reachedCap) return;
    const expectedGrade = selected || defaultExpectedGrade(record);
    const payload = buildClassifierFailurePayload({
      record,
      index,
      expectedGrade,
      note,
      pgn,
      explanation
    });
    if (!payload) {
      setWhyLine(whyNotBrilliantLine(record));
      return;
    }
    setSubmitting(true);
    setError('');
    setCopyText('');
    setCopied(false);
    setCopyError('');
    try {
      await submitClassifierFeedback(payload);
      setSent(true);
      setCount(bumpClassifierReportCount());
    } catch (_err) {
      setError('Could not send this report right now. Check your connection and copy the move details below.');
      setCopyText(buildClassifierCopyText(payload));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!copyText) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(copyText);
      setCopied(true);
      setCopyError('');
      return;
    } catch (_error) {
      try {
        const area = document.createElement('textarea');
        area.value = copyText;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const ok = typeof document.execCommand === 'function' && document.execCommand('copy');
        document.body.removeChild(area);
        if (ok) {
          setCopied(true);
          setCopyError('');
          return;
        }
      } catch (_execError) { /* fall through */ }
      setCopied(false);
      setCopyError('Select the details and copy them manually.');
    }
  };

  const capNote = reachedCap ? (
    <p className="wrong-grade-cap" role="status" data-testid={`${testIdPrefix}-cap-note`}>
      You&apos;ve sent {CLASSIFIER_FEEDBACK_SESSION_CAP} classifier reports this session — thanks! More reports open in a new session.
    </p>
  ) : null;

  return (
    <div ref={rootRef} className={`wrong-grade${isHud ? ' is-hud' : ''}`} data-testid={`${testIdPrefix}-root`}>
      <button
        type="button"
        className="wrong-grade-trigger secondary compact"
        data-testid={`${testIdPrefix}-trigger`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? closePopover() : openPopover())}
      >
        Wrong grade?
      </button>
      {open && (
        <section
          ref={popoverRef}
          className={`wrong-grade-popover${isHud ? ' is-fixed' : ''}`}
          role="dialog"
          tabIndex={-1}
          aria-label="Wrong grade? Send classifier feedback"
          data-testid={`${testIdPrefix}-popover`}
        >
          <div className="wrong-grade-head">
            <strong>Wrong grade?</strong>
            <button
              type="button"
              className="wrong-grade-close"
              data-testid={`${testIdPrefix}-close`}
              aria-label="Close wrong grade feedback"
              onClick={closePopover}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
          {sent ? (
            <div className="wrong-grade-success" role="status" data-testid={`${testIdPrefix}-success`}>
              <CheckCircle2 size={20} aria-hidden="true" />
              <p>Sent for review — confirmed edge cases go straight into the classifier test suite</p>
              {capNote}
              <button type="button" className="primary compact" onClick={closePopover}>Done</button>
            </div>
          ) : (
            <form className="wrong-grade-form" onSubmit={handleSubmit} noValidate>
              <p className="wrong-grade-sub">Move details, grade and engine line are attached automatically.</p>
              <div className="wrong-grade-options" role="radiogroup" aria-label="What is wrong with this grade?">
                {options.map((option) => {
                  const active = selected === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-testid={`${testIdPrefix}-opt-${option.id}`}
                      className={`wrong-grade-option${active ? ' is-active' : ''}`}
                      disabled={reachedCap}
                      onClick={() => handleSelect(option.id)}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              {String(record?.classification?.type || '').toLowerCase() !== 'brilliant' && (
                <button
                  type="button"
                  className="wrong-grade-why"
                  data-testid={`${testIdPrefix}-why-brilliant`}
                  onClick={handleWhy}
                >
                  Why wasn&apos;t this Brilliant?
                </button>
              )}
              {whyLine && (
                <p className="wrong-grade-inline" role="status" data-testid={`${testIdPrefix}-inline-explanation`}>
                  {whyLine}
                </p>
              )}
              {capNote}
              <label className="wrong-grade-note-label" htmlFor={`${testIdPrefix}-note`}>
                Add a note <span>(optional)</span>
              </label>
              <textarea
                id={`${testIdPrefix}-note`}
                className="wrong-grade-note"
                data-testid={`${testIdPrefix}-note`}
                rows={2}
                maxLength={1000}
                value={note}
                disabled={reachedCap}
                placeholder="What should it be instead? Optional"
                onChange={(event) => setNote(event.target.value)}
              />
              {error && (
                <p className="wrong-grade-error" role="alert" data-testid={`${testIdPrefix}-error`}>{error}</p>
              )}
              {copyText && (
                <div className="wrong-grade-fallback" data-testid={`${testIdPrefix}-fallback`}>
                  <button
                    type="button"
                    className="secondary compact"
                    data-testid={`${testIdPrefix}-copy`}
                    onClick={handleCopy}
                  >
                    <Copy size={13} aria-hidden="true" /> {copied ? 'Copied' : 'Copy Move Details'}
                  </button>
                  {copyError && <span role="status" className="wrong-grade-copy-hint">{copyError}</span>}
                </div>
              )}
              <div className="wrong-grade-actions">
                <button type="button" className="secondary compact" onClick={closePopover} disabled={submitting}>Cancel</button>
                <button
                  type="submit"
                  className="primary compact"
                  data-testid={`${testIdPrefix}-submit`}
                  disabled={submitting || reachedCap || !selected}
                >
                  {submitting
                    ? <><Loader2 size={13} className="gr-spin" aria-hidden="true" /> Sending…</>
                    : 'Send for review'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
