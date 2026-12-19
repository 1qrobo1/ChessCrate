import { useEffect, useRef, useState } from 'react';
import { openingLinesFromStudyPgn } from '../../state/openings.js';

export function extractLichessStudyId(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (/^[A-Za-z0-9]{8}$/.test(raw)) return raw;
  const apiMatch = raw.match(/lichess\.org\/api\/study\/([A-Za-z0-9]{8})(?:\.pgn)?/i);
  if (apiMatch) return apiMatch[1];
  const studyMatch = raw.match(/lichess\.org\/study\/([A-Za-z0-9]{8})/i);
  if (studyMatch) return studyMatch[1];
  return '';
}

function moveLabel(index) {
  return `${Math.floor(index / 2) + 1}${index % 2 === 0 ? '.' : '…'}`;
}

/**
 * Import any public Lichess study PGN in the browser and render its human
 * {comments} with study and annotator attribution. Outbound request goes only
 * to lichess.org when the user submits a study link.
 */
export function StudyImporter() {
  const [input, setInput] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | error | ready
  const [error, setError] = useState('');
  const [chapters, setChapters] = useState([]);
  const [meta, setMeta] = useState(null);
  const requestRef = useRef(null);

  useEffect(() => () => { requestRef.current?.abort(); requestRef.current = null; }, []);

  const handleImport = async (event) => {
    event.preventDefault();
    const studyId = extractLichessStudyId(input);
    if (!studyId) {
      setStatus('error');
      setError('Paste a public Lichess study link, for example https://lichess.org/study/…');
      setChapters([]);
      setMeta(null);
      return;
    }
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setStatus('loading');
    setError('');
    setChapters([]);
    setMeta(null);
    try {
      const response = await fetch(
        `https://lichess.org/api/study/${encodeURIComponent(studyId)}.pgn?clocks=false&comments=true&variations=false`,
        { headers: { Accept: 'application/x-chess-pgn' }, credentials: 'omit', signal: controller.signal }
      );
      if (!response.ok) {
        throw new Error(
          response.status === 404
            ? 'That Lichess study was not found or is not public.'
            : `Lichess returned ${response.status}. Try again in a moment.`
        );
      }
      const pgn = await response.text();
      if (!pgn.trim()) throw new Error('That Lichess study has no public PGN chapters.');
      if (controller.signal.aborted) return;
      const eventName = pgn.match(/^\[Event\s+"([^"]+)"\]/m)?.[1] || '';
      const studyName = eventName && !/^Study\b/i.test(eventName)
        ? eventName
        : (eventName || `Lichess study ${studyId}`);
      const namedStudy = { id: studyId, name: studyName, owner: '' };
      const lines = openingLinesFromStudyPgn(pgn, namedStudy);
      if (!lines.length) throw new Error('No standard chess chapters with moves were found in this study.');
      setChapters(lines);
      setMeta({
        id: studyId,
        name: namedStudy.name,
        annotator: pgn.match(/^\[Annotator\s+"([^"]+)"\]/m)?.[1] || ''
      });
      setStatus('ready');
    } catch (importError) {
      if (importError?.name === 'AbortError' || controller.signal.aborted) return;
      setStatus('error');
      setError(importError?.message || 'Could not load this Lichess study.');
    } finally {
      if (requestRef.current === controller) requestRef.current = null;
    }
  };

  return (
    <div className="og-study" data-testid="study-importer">
      <div>
        <span className="og-eyebrow">Lichess study importer</span>
        <p className="og-muted">
          Paste a public Lichess study link to read its human move notes and chapter attribution here.
        </p>
      </div>
      <form className="og-study-form" onSubmit={handleImport}>
        <label className="sr-only" htmlFor="og-study-input">Public Lichess study link</label>
        <input
          id="og-study-input"
          data-testid="study-import-input"
          type="text"
          inputMode="url"
          autoComplete="off"
          placeholder="https://lichess.org/study/…"
          value={input}
          onChange={(event) => setInput(event.target.value)}
        />
        <button
          type="submit"
          className="secondary compact"
          data-testid="study-import-button"
          disabled={status === 'loading' || !input.trim()}
        >
          {status === 'loading' ? 'Loading study…' : 'Import study'}
        </button>
      </form>
      {status === 'loading' && (
        <p className="og-study-status" data-testid="study-import-status" role="status">Loading public study PGN…</p>
      )}
      {status === 'error' && (
        <p className="og-study-error" data-testid="study-import-error" role="alert">{error}</p>
      )}
      {status === 'ready' && meta && chapters.length > 0 && (
        <div className="og-study-result" data-testid="study-import-result">
          <p className="og-study-status" data-testid="study-attribution">
            Study: <strong>{meta.name}</strong>
            {meta.annotator ? ` · Notes by ${meta.annotator}` : ' · Notes preserved from the study PGN'}
            {` · ${chapters.length} chapter${chapters.length === 1 ? '' : 's'} · `}
            <a
              className="og-inline-link"
              href={`https://lichess.org/study/${meta.id}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open original study ↗
            </a>
          </p>
          {chapters.map((chapter) => (
            <article key={chapter.id} className="og-study-chapter" data-testid="study-chapter">
              <h4>{chapter.name}</h4>
              <p>
                {chapter.lichessStudyName}
                {chapter.lichessAnnotator ? ` · notes by ${chapter.lichessAnnotator}` : ''}
                {` · ${chapter.moves.length} plies`}
              </p>
              <ol className="og-study-moves">
                {chapter.moves.map((move, index) => (
                  <li key={`${chapter.id}-${index}`} className={move.explanation ? 'has-note' : undefined}>
                    <span className="og-study-move-san">{moveLabel(index)} {move.move}</span>
                    {move.explanation ? <span className="og-study-note">{move.explanation}</span> : null}
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default StudyImporter;
