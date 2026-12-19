import { useState } from 'react';
import { ExternalLink, GraduationCap, Play, WifiOff } from 'lucide-react';
import {
  lessonsForPlacement,
  youtubeEmbedUrl,
  youtubeWatchUrl
} from '../data/curated-video-lessons.js';
import './embedded-video-lesson.css';

const EMBED_ALLOW = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';

/**
 * True when this browser can mount a credentialless iframe under COEP.
 * Safari and Firefox under cross-origin isolation without `credentialless`
 * get a clean "Watch on YouTube" button instead of a broken frame.
 */
export function canEmbedVideoLesson() {
  if (typeof window === 'undefined' || typeof HTMLIFrameElement === 'undefined') return true;
  return !window.crossOriginIsolated || 'credentialless' in HTMLIFrameElement.prototype;
}

/**
 * Curated click-to-play video lesson.
 * Idle: a 16:9 CSS-only poster (no external images, no iframe, no network).
 * Click while online: mounts the youtube-nocookie embed inside the 16:9 frame.
 * Click while offline: shows an inline message and a Try again button.
 */
export function EmbeddedVideoLesson({ lesson, className = '' }) {
  const [mode, setMode] = useState('idle');

  if (!lesson?.id) return null;

  const watchUrl = youtubeWatchUrl(lesson.id);
  const embedUrl = youtubeEmbedUrl(lesson.id);

  const handlePlay = () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setMode('offline');
      return;
    }
    if (!canEmbedVideoLesson()) {
      setMode('fallback');
      return;
    }
    setMode('playing');
  };

  const showFooterLink = mode === 'idle' || mode === 'playing';

  return (
    <article
      className={`occ-video-lesson${className ? ` ${className}` : ''}`}
      data-testid="video-lesson"
      data-lesson-id={lesson.id}
      data-placement={lesson.placement || undefined}
    >
      <div className="occ-video-frame" data-state={mode}>
        {mode === 'playing' && (
          <iframe
            className="occ-video-iframe"
            data-testid="video-lesson-iframe"
            src={embedUrl}
            title={lesson.title}
            allow={EMBED_ALLOW}
            allowFullScreen
            credentialless=""
          />
        )}
        {mode === 'offline' && (
          <div className="occ-video-notice" role="status" data-testid="video-lesson-offline">
            <WifiOff size={22} aria-hidden="true" />
            <p>Offline — connect to watch this lesson</p>
            <button type="button" className="secondary compact" onClick={handlePlay}>
              Try again
            </button>
          </div>
        )}
        {mode === 'fallback' && (
          <div className="occ-video-notice" role="status" data-testid="video-lesson-fallback">
            <ExternalLink size={22} aria-hidden="true" />
            <p>This browser blocks embedded lessons in this mode.</p>
            <a
              className="primary compact"
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="video-lesson-watch-youtube"
            >
              Watch on YouTube
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          </div>
        )}
        {mode === 'idle' && (
          <button
            type="button"
            className="occ-video-poster"
            data-testid="video-lesson-play"
            onClick={handlePlay}
            aria-label={`Play Lesson: ${lesson.title}`}
          >
            <span className="occ-video-badge">{lesson.topic}</span>
            <span className="occ-video-poster-copy">
              <span className="occ-video-title">{lesson.title}</span>
              <span className="occ-video-educator">
                <GraduationCap size={14} aria-hidden="true" />
                <span>{lesson.educator}</span>
              </span>
            </span>
            <span className="occ-video-cta">
              <Play size={15} fill="currentColor" aria-hidden="true" />
              Play Lesson
            </span>
          </button>
        )}
      </div>
      {showFooterLink && (
        <div className="occ-video-foot">
          <a
            className="occ-video-open-link"
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="video-lesson-open-youtube"
          >
            Open on YouTube
            <ExternalLink size={12} aria-hidden="true" />
          </a>
        </div>
      )}
    </article>
  );
}

/**
 * Flat band that hosts the curated lessons for one approved placement.
 * Renders nothing when the placement has no curated lesson.
 */
export function VideoLessonBand({
  placement,
  title = 'Watch a lesson',
  eyebrow = 'Video lessons',
  note = null,
  className = ''
}) {
  const lessons = lessonsForPlacement(placement);
  if (!lessons.length) return null;
  return (
    <section
      className={`occ-video-band${className ? ` ${className}` : ''}`}
      data-testid="video-lesson-band"
      data-placement={placement}
      aria-label={title}
    >
      <header className="occ-video-band-head">
        <div className="occ-video-band-head-main">
          <span className="occ-video-band-eyebrow">{eyebrow}</span>
          <h2 className="occ-video-band-title">{title}</h2>
        </div>
        {note ? <span className="occ-video-band-note">{note}</span> : null}
      </header>
      <div className="occ-video-grid" data-count={lessons.length}>
        {lessons.map((lesson) => (
          <EmbeddedVideoLesson key={lesson.id} lesson={lesson} />
        ))}
      </div>
    </section>
  );
}

export default EmbeddedVideoLesson;
