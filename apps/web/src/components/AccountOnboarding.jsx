import { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import {
  AlertTriangle, ArrowRight, CheckCircle2, Compass, Loader2, ShieldAlert, Sparkles, UserCheck
} from 'lucide-react';
import { analyzePosition, importPublicGames } from '../api/client.js';
import { Board } from './Board.jsx';
import { classifyBlunderFixMove, isBlunderFixAccepted, trainingCandidates } from '../state/training.js';
import { summarizeOnboardingWeaknesses } from '../state/account-onboarding.js';
import { createOnboardingDemoGames } from '../data/demo-game.js';
import { parsePgnText } from '../state/game-library.js';
import { playPuzzleResultFeedback } from '../utils/audio.js';
import './account-onboarding.css';

const ONBOARDING_IMPORT_LIMIT = 25;

export function AccountOnboarding({
  library = [],
  onAddGames,
  onRunBatch,
  onCancelBatch,
  onComplete,
  onSkip,
  initialProvider = 'chesscom',
  initialUsername = ''
}) {
  const [provider, setProvider] = useState(initialProvider === 'lichess' ? 'lichess' : 'chesscom');
  const [username, setUsername] = useState(initialUsername);
  const [phase, setPhase] = useState('setup'); // 'setup' | 'importing' | 'reviewing' | 'complete'
  const [error, setError] = useState('');
  const [progress, setProgress] = useState({ done: 0, total: ONBOARDING_IMPORT_LIMIT, current: '', failed: 0 });
  const [activeUsername, setActiveUsername] = useState('');
  const [puzzleIndex, setPuzzleIndex] = useState(0);
  const [solvedKeys, setSolvedKeys] = useState({});
  const [attemptMsg, setAttemptMsg] = useState('');
  const [checkingMove, setCheckingMove] = useState(false);
  const [boardRev, setBoardRev] = useState(0);

  const weaknessSummary = useMemo(() => summarizeOnboardingWeaknesses(library), [library]);
  const personalPuzzles = useMemo(
    () => trainingCandidates(library, 'critical', { playerOnly: Boolean(activeUsername) }),
    [library, activeUsername]
  );
  const currentPuzzle = personalPuzzles.length ? personalPuzzles[puzzleIndex % personalPuzzles.length] : null;
  const puzzleSolved = currentPuzzle ? Boolean(solvedKeys[currentPuzzle.puzzleKey]) : false;

  const runOnboardingPipeline = async (importedGames, meta) => {
    const batch = importedGames.slice(0, ONBOARDING_IMPORT_LIMIT);
    onAddGames?.(batch);
    setPhase('reviewing');
    setProgress({ done: 0, total: batch.length, current: '', failed: 0 });

    if (typeof onRunBatch === 'function') {
      await onRunBatch(batch, {
        source: 'onboarding',
        fastMode: true,
        onProgress: (snapshot) => {
          setProgress({
            done: Number(snapshot?.done || 0),
            total: Number(snapshot?.total || batch.length),
            current: snapshot?.current || '',
            failed: Number(snapshot?.failed || 0)
          });
        }
      });
    }

    setPhase('complete');
    setProgress((cur) => ({ ...cur, done: cur.total }));
    setActiveUsername(meta.username || '');
  };

  const handleImportSubmit = async (event) => {
    event.preventDefault();
    const trimmed = username.trim();
    if (!trimmed) {
      setError(`Enter your ${provider === 'chesscom' ? 'Chess.com' : 'Lichess'} username to import 25 recent games.`);
      return;
    }
    setError('');
    setPhase('importing');
    setActiveUsername(trimmed);
    try {
      const response = await importPublicGames(provider, trimmed, ONBOARDING_IMPORT_LIMIT);
      const rawGames = Array.isArray(response?.games) ? response.games : [];
      const normalized = [];
      for (const item of rawGames) {
        if (!item?.pgn) continue;
        const parsed = parsePgnText(item.pgn);
        if (parsed.games[0]) {
          normalized.push({
            ...parsed.games[0],
            provider,
            providerName: provider === 'chesscom' ? 'Chess.com' : 'Lichess',
            username: trimmed,
            accountLabel: trimmed,
            url: item.url || parsed.games[0].url,
            externalId: item.id || item.url || parsed.games[0].externalId
          });
        }
      }
      if (!normalized.length) {
        setError(`No standard games found for "${trimmed}" on ${provider === 'chesscom' ? 'Chess.com' : 'Lichess'}.`);
        setPhase('setup');
        return;
      }
      await runOnboardingPipeline(normalized, { provider, username: trimmed });
    } catch (err) {
      setError(err?.message || 'Could not import games right now. Check the username or try the demo games below.');
      setPhase('setup');
    }
  };

  const handleTryDemoBatch = async () => {
    setError('');
    setActiveUsername('ClubPlayer');
    const demoGames = createOnboardingDemoGames();
    if (!demoGames.length) {
      setError('Could not load bundled demo games.');
      return;
    }
    await runOnboardingPipeline(demoGames, { provider: 'demo', username: 'ClubPlayer' });
  };

  const handlePuzzleMove = async (move, nextFen) => {
    if (!currentPuzzle || puzzleSolved || checkingMove) return;
    const uci = `${move.from}${move.to}${move.promotion || ''}`.toLowerCase();
    let isMate = false;
    try { isMate = new Chess(nextFen).isCheckmate(); } catch (_err) { /* ignore */ }
    const answerUci = String(currentPuzzle.answerUci || '').toLowerCase();
    if (uci === answerUci || isMate) {
      playPuzzleResultFeedback(true);
      setSolvedKeys((prev) => ({ ...prev, [currentPuzzle.puzzleKey]: true }));
      setAttemptMsg(`Nice find! ${move.san} fixes your ${currentPuzzle.san} blunder.`);
      return;
    }

    setCheckingMove(true);
    setAttemptMsg(`Checking ${move.san}…`);
    try {
      const [before, after] = await Promise.all([
        analyzePosition(currentPuzzle.prevFen, { depth: 10 }),
        analyzePosition(nextFen, { depth: 10 })
      ]);
      const classified = classifyBlunderFixMove({
        ply: currentPuzzle.ply || 1,
        moveNumber: currentPuzzle.moveNumber || 1,
        color: currentPuzzle.color === 'b' ? 'b' : 'w',
        san: move.san,
        uci,
        captured: move.captured,
        prevFen: currentPuzzle.prevFen,
        fen: nextFen
      }, before, after);
      if (isBlunderFixAccepted(classified)) {
        playPuzzleResultFeedback(true);
        setSolvedKeys((prev) => ({ ...prev, [currentPuzzle.puzzleKey]: true }));
        setAttemptMsg(`Accepted (${classified.type})! ${move.san} avoids the ${currentPuzzle.san} blunder.`);
      } else {
        playPuzzleResultFeedback(false);
        setAttemptMsg(`${move.san} is ${classified?.type || 'inaccurate'} — look for a solid or better move.`);
        setBoardRev((rev) => rev + 1);
      }
    } catch (_err) {
      playPuzzleResultFeedback(false);
      setAttemptMsg(`Try another move for ${currentPuzzle.color === 'w' ? 'White' : 'Black'}.`);
      setBoardRev((rev) => rev + 1);
    } finally {
      setCheckingMove(false);
    }
  };

  const pct = progress.total > 0 ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : 0;

  return (
    <section className="page occ-onboarding-page" data-testid="account-onboarding">
      <div className="panel occ-onboarding-card">
        <header className="occ-onboarding-head">
          <span className="eyebrow"><UserCheck size={13} aria-hidden="true" /> Personalized Training Setup</span>
          <h1>
            {phase === 'complete'
              ? 'Your Weakness Report is ready.'
              : phase === 'reviewing'
                ? 'Reviewing your games in the browser…'
                : 'Connect your chess account to unlock personal drills.'}
          </h1>
          <p className="occ-onboarding-sub">
            {phase === 'complete'
              ? `Analyzed ${weaknessSummary.games} game${weaknessSummary.games === 1 ? '' : 's'} locally with Stockfish. Your training queues are now tailored to your real mistakes.`
              : phase === 'reviewing'
                ? 'Fast 1-PV review runs 100% locally in your browser. Solve a blunder from your games below while the rest finish.'
                : 'Import up to 25 recent games from Chess.com or Lichess to build your Blunder Shield, Opening Weakness Finder, and Chess DNA. Everything stays private on your device.'}
          </p>
        </header>

        {phase === 'setup' && (
          <form className="occ-onboarding-form" onSubmit={handleImportSubmit} data-testid="onboarding-form">
            <div className="occ-onboarding-providers" role="group" aria-label="Chess platform">
              <button
                type="button"
                className={provider === 'chesscom' ? 'primary compact' : 'secondary compact'}
                data-testid="onboarding-provider-chesscom"
                onClick={() => setProvider('chesscom')}
              >
                Chess.com
              </button>
              <button
                type="button"
                className={provider === 'lichess' ? 'primary compact' : 'secondary compact'}
                data-testid="onboarding-provider-lichess"
                onClick={() => setProvider('lichess')}
              >
                Lichess
              </button>
            </div>

            <div className="occ-onboarding-input-row">
              <label htmlFor="onboarding-username" className="sr-only">Chess username</label>
              <input
                id="onboarding-username"
                data-testid="onboarding-username"
                type="text"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder={provider === 'chesscom' ? 'Chess.com username (e.g. Hikaru)' : 'Lichess username (e.g. DrNykterstein)'}
                autoComplete="username"
              />
              <button type="submit" className="primary" data-testid="onboarding-start-btn">
                Import &amp; Review 25 Games <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>

            {error && <p className="error" role="alert">{error}</p>}

            <div className="occ-onboarding-alt-actions">
              <button
                type="button"
                className="secondary compact"
                data-testid="onboarding-demo-btn"
                onClick={handleTryDemoBatch}
              >
                <Sparkles size={14} aria-hidden="true" /> Try 3 Demo Games (offline)
              </button>
              <button
                type="button"
                className="ghost compact"
                data-testid="onboarding-skip-btn"
                onClick={() => onSkip?.()}
              >
                Skip for now
              </button>
            </div>
          </form>
        )}

        {phase === 'importing' && (
          <div className="occ-onboarding-status" role="status" data-testid="onboarding-importing">
            <Loader2 size={20} className="gr-spin" aria-hidden="true" />
            <span>Importing up to {ONBOARDING_IMPORT_LIMIT} recent {provider === 'chesscom' ? 'Chess.com' : 'Lichess'} games for <strong>{username.trim()}</strong>…</span>
          </div>
        )}

        {(phase === 'reviewing' || phase === 'complete') && (
          <div className="occ-onboarding-progress-wrap" data-testid="onboarding-progress-section">
            <div className="occ-onboarding-progress-head">
              <span>
                {phase === 'complete'
                  ? `Review complete (${progress.done}/${progress.total})`
                  : `Reviewed ${progress.done} / ${progress.total} games${progress.current ? ` · ${progress.current}` : ''}`}
              </span>
              <strong>{pct}%</strong>
            </div>
            <div className="occ-onboarding-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <span className="occ-onboarding-fill" style={{ width: `${pct}%` }} />
            </div>

            <div className="occ-onboarding-weakness-grid" data-testid="onboarding-weakness-report">
              <div className="occ-onboarding-metric is-blunder">
                <span>Blunders</span>
                <strong>{weaknessSummary.blunders}</strong>
              </div>
              <div className="occ-onboarding-metric is-mistake">
                <span>Mistakes</span>
                <strong>{weaknessSummary.mistakes}</strong>
              </div>
              <div className="occ-onboarding-metric is-miss">
                <span>Misses</span>
                <strong>{weaknessSummary.misses}</strong>
              </div>
              <div className="occ-onboarding-metric is-inaccuracy">
                <span>Inaccuracies</span>
                <strong>{weaknessSummary.inaccuracies}</strong>
              </div>
            </div>

            {phase === 'complete' && (
              <div className="occ-onboarding-report-box" data-testid="onboarding-report-summary">
                <div className="occ-onboarding-report-copy">
                  <span className="eyebrow"><Compass size={13} aria-hidden="true" /> Top Training Priority</span>
                  <h2>{weaknessSummary.topFocus}</h2>
                  <p>
                    Critical errors by phase: <strong>{weaknessSummary.openingErrors}</strong> opening ·{' '}
                    <strong>{weaknessSummary.middlegameErrors}</strong> middlegame ·{' '}
                    <strong>{weaknessSummary.endgameErrors}</strong> endgame.
                  </p>
                </div>
                <div className="occ-onboarding-report-actions">
                  <button
                    type="button"
                    className="primary"
                    data-testid="onboarding-continue-btn"
                    onClick={() => onComplete?.({
                      provider,
                      username: activeUsername || username.trim(),
                      importedCount: progress.total,
                      reviewedCount: progress.done
                    })}
                  >
                    Continue to Training <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {phase === 'reviewing' && (
              <div className="occ-onboarding-live-controls">
                <button
                  type="button"
                  className="ghost compact"
                  onClick={() => {
                    onCancelBatch?.();
                    setPhase('complete');
                  }}
                >
                  Stop early &amp; view report
                </button>
              </div>
            )}
          </div>
        )}

        {(phase === 'reviewing' || phase === 'complete') && currentPuzzle && (
          <section className="occ-onboarding-puzzle" data-testid="onboarding-personal-puzzle">
            <div className="occ-onboarding-puzzle-board">
              <Board
                key={`${currentPuzzle.puzzleKey}-${boardRev}`}
                fen={currentPuzzle.prevFen}
                orientation={currentPuzzle.color === 'b' ? 'b' : 'w'}
                interactive={!puzzleSolved && !checkingMove}
                onMove={handlePuzzleMove}
                bestMove={puzzleSolved ? currentPuzzle.answerUci : undefined}
                showAppearance={false}
              />
            </div>
            <div className="occ-onboarding-puzzle-info">
              <span className="eyebrow">
                <ShieldAlert size={13} aria-hidden="true" /> Personal Blunder Puzzle · Move {currentPuzzle.moveNumber}
              </span>
              <h3>Fix your {currentPuzzle.san} mistake</h3>
              <p>
                From <strong>{currentPuzzle.source}</strong>. Play any good or better move for {currentPuzzle.color === 'w' ? 'White' : 'Black'}.
              </p>
              {attemptMsg && (
                <div className={`occ-onboarding-callout${puzzleSolved ? ' is-ok' : ' is-warn'}`} role="status">
                  {puzzleSolved ? <CheckCircle2 size={15} aria-hidden="true" /> : <AlertTriangle size={15} aria-hidden="true" />}
                  <span>{attemptMsg}</span>
                </div>
              )}
              {personalPuzzles.length > 1 && (
                <button
                  type="button"
                  className="secondary compact"
                  onClick={() => {
                    setPuzzleIndex((idx) => (idx + 1) % personalPuzzles.length);
                    setAttemptMsg('');
                    setBoardRev((rev) => rev + 1);
                  }}
                >
                  Next personal blunder ({(puzzleIndex % personalPuzzles.length) + 1}/{personalPuzzles.length})
                </button>
              )}
            </div>
          </section>
        )}
      </div>
    </section>
  );
}
