import { useEffect, useMemo, useRef, useState } from 'react';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function plyLabel(record, index) {
  if (!record) return 'Starting position';
  return `${record.moveNumber}${record.color === 'w' ? '.' : '…'} ${record.san}`;
}

// Horizontal, scrubbable PGN timeline for the mobile analysis deck.
// Drag anywhere on the track to scrub through the game; tap a move chip to jump.
export function MobilePgnTimeline({ records, selectedIndex, onSelect, keyMoments = [] }) {
  const trackRef = useRef(null);
  const stripRef = useRef(null);
  const scrubbingRef = useRef(false);
  const [scrubbing, setScrubbing] = useState(false);

  const plies = Array.isArray(records) ? records : [];
  const lastIndex = plies.length - 1;
  const step = clamp(selectedIndex, -1, lastIndex) + 1;
  const steps = Math.max(1, plies.length);
  const percent = (step / steps) * 100;
  const activeRecord = selectedIndex >= 0 ? plies[selectedIndex] : null;
  const label = plyLabel(activeRecord, selectedIndex);

  const momentSteps = useMemo(() => {
    const set = new Set();
    for (const moment of keyMoments || []) {
      const index = Number(moment?.index);
      if (Number.isInteger(index) && index >= 0 && index < plies.length) set.add(index + 1);
    }
    return [...set];
  }, [keyMoments, plies.length]);

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const active = strip.querySelector('[data-active="true"]');
    if (!active) return;
    const target = active.offsetLeft - (strip.clientWidth - active.clientWidth) / 2;
    strip.scrollTo({ left: Math.max(0, target), behavior: 'auto' });
  }, [selectedIndex, plies.length]);

  const selectFromClientX = (clientX) => {
    const track = trackRef.current;
    if (!track || plies.length === 0) return;
    const rect = track.getBoundingClientRect();
    if (!(rect.width > 0)) return;
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
    const nextIndex = clamp(Math.round(ratio * plies.length) - 1, -1, lastIndex);
    if (nextIndex !== selectedIndex) onSelect(nextIndex);
  };

  const beginScrub = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.focus?.({ preventScroll: true });
    event.currentTarget.setPointerCapture?.(event.pointerId);
    scrubbingRef.current = true;
    setScrubbing(true);
    selectFromClientX(event.clientX);
  };

  const moveScrub = (event) => {
    if (!scrubbingRef.current) return;
    selectFromClientX(event.clientX);
  };

  const endScrub = (event) => {
    if (!scrubbingRef.current) return;
    scrubbingRef.current = false;
    setScrubbing(false);
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  const onKeyDown = (event) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'];
    if (!keys.includes(event.key) || plies.length === 0) return;
    event.preventDefault();
    event.stopPropagation();
    let next = selectedIndex;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = selectedIndex - 1;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = selectedIndex + 1;
    else if (event.key === 'Home') next = -1;
    else if (event.key === 'End') next = lastIndex;
    else if (event.key === 'PageUp') next = selectedIndex - 5;
    else if (event.key === 'PageDown') next = selectedIndex + 5;
    onSelect(clamp(next, -1, lastIndex));
  };

  if (plies.length === 0) return null;

  return (
    <div className={`analysis-pgn-timeline${scrubbing ? ' is-scrubbing' : ''}`} data-testid="mobile-pgn-timeline">
      <div className="analysis-pgn-timeline-head">
        <span className="analysis-pgn-timeline-move" data-testid="mobile-pgn-timeline-label">{label}</span>
        <span className="analysis-pgn-timeline-count">{Math.max(0, step)}/{plies.length}</span>
      </div>
      <div
        ref={trackRef}
        className="analysis-pgn-timeline-track"
        data-testid="mobile-pgn-timeline-track"
        role="slider"
        tabIndex={0}
        aria-label="PGN move timeline"
        aria-valuemin={-1}
        aria-valuemax={lastIndex}
        aria-valuenow={clamp(selectedIndex, -1, lastIndex)}
        aria-valuetext={label}
        onPointerDown={beginScrub}
        onPointerMove={moveScrub}
        onPointerUp={endScrub}
        onPointerCancel={endScrub}
        onKeyDown={onKeyDown}
      >
        <span className="analysis-pgn-timeline-fill" style={{ width: `${percent}%` }} aria-hidden="true" />
        {momentSteps.map((momentStep) => (
          <span
            key={momentStep}
            className="analysis-pgn-timeline-tick"
            style={{ left: `${(momentStep / steps) * 100}%` }}
            aria-hidden="true"
          />
        ))}
        <span className="analysis-pgn-timeline-thumb" style={{ left: `${percent}%` }} aria-hidden="true" />
      </div>
      <div className="analysis-pgn-timeline-strip" ref={stripRef} role="list" aria-label="PGN moves">
        {plies.map((record, index) => (
          <button
            key={`${index}-${record.san}`}
            type="button"
            role="listitem"
            className="analysis-pgn-timeline-ply"
            data-active={index === selectedIndex ? 'true' : 'false'}
            aria-current={index === selectedIndex ? 'true' : undefined}
            aria-label={`Go to move ${record.moveNumber}${record.color === 'w' ? '.' : '...'} ${record.san}`}
            onClick={() => onSelect(index)}
          >
            {record.moveNumber}{record.color === 'w' ? '.' : '…'} {record.san}
          </button>
        ))}
      </div>
    </div>
  );
}

export default MobilePgnTimeline;
