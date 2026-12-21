import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  FlipVertical2,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Target,
  UserCheck
} from 'lucide-react';
import { Board } from './Board.jsx';
import { formatPawns, pawnUnit } from '../utils/player-copy.js';
import { PlatformIcon } from './ui/PlatformIcon.jsx';
import {
  Badge,
  BentoCard,
  BoardFrame,
  BoardWorkspace,
  Button,
  FilterBar,
  FocusedColumnLayout,
  MetricTile,
  RailSection
} from './ui/Primitives.jsx';
import {
  TRAINING_FOCUS_OPTIONS,
  WARMUP_INTERMISSION_PUZZLES,
  buildPersonalDiagnosis
} from '../state/account-onboarding.js';
import {
  DEFAULT_ACCOUNT_FETCH_LIMIT,
  DEFAULT_AUTO_REVIEW_LIMIT,
  backgroundReviewQueue
} from '../state/background-review-queue.js';
import { DEMO_PROFILE_USERNAME, createOnboardingDemoGames } from '../data/demo-game.js';
import { playPuzzleResultFeedback } from '../utils/audio.js';
import './account-onboarding.css';

function formatOpponentName(puzzle, username) {
  const meta = puzzle?.gameMeta || {};
  const handle = String(username || '').trim().toLowerCase();
  const white = String(meta.white || 'White').trim();
  const black = String(meta.black || 'Black').trim();
  if (puzzle?.playerColor === 'w') return black || 'Opponent';
  if (puzzle?.playerColor === 'b') return white || 'Opponent';
  if (handle && white.toLowerCase() === handle) return black || 'Opponent';
  if (handle && black.toLowerCase() === handle) return white || 'Opponent';
  return black || white || 'Opponent';
}

function formatBlunderPrompt(puzzle, username) {
  if (!puzzle) return '';
  if (puzzle.isWarmup) return puzzle.prompt;
  const opponent = formatOpponentName(puzzle, username);
  const moveNum = puzzle.moveNumber || Math.ceil((puzzle.ply || 1) / 2);
  const movePrefix = puzzle.playerColor === 'b' ? `${moveNum}...` : `${moveNum}. `;
  const played = puzzle.playedBlunderSan || puzzle.playedBlunderUci || 'a mistake';
  return `From your game vs ${opponent}, move ${moveNum} — you played ${movePrefix}${played}. Find the better move.`;
}

export function AccountOnboarding({
  library = [],
  onAddGames,
  onProfileConnected,
  onComplete,
  onSkip,
  onNavigate,
  initialProvider = 'chesscom',
  initialUsername = '',
  initialFocus = 'blunders'
}) {
  const [provider, setProvider] = useState(initialProvider === 'lichess' ? 'lichess' : 'chesscom');
  const [username, setUsername] = useState(initialUsername || '');
  const [focus, setFocus] = useState(initialFocus || 'blunders');
  const [step, setStep] = useState('connect'); // 'connect' | 'intermission' | 'diagnosis'
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState('');
  const [activeProfile, setActiveProfile] = useState({
    provider: initialProvider === 'lichess' ? 'lichess' : 'chesscom',
    username: initialUsername || '',
    focus: initialFocus || 'blunders',
    isDemo: false
  });

  // Live queue status + reviewed blunders from background-review-queue.js
  const [queueStatus, setQueueStatus] = useState(() => backgroundReviewQueue.status());
  const [liveBlunders, setLiveBlunders] = useState(() => backgroundReviewQueue.getBlunders());
  const [warmupIndex, setWarmupIndex] = useState(0);
  const [liveIndex, setLiveIndex] = useState(0);
  const [usingLiveStream, setUsingLiveStream] = useState(false);

  // Interactive board state for Step 2 intermissions
  const [flipped, setFlipped] = useState(false);
  const [showBestMove, setShowBestMove] = useState(false);
  const [attemptStatus, setAttemptStatus] = useState('idle'); // 'idle' | 'correct' | 'wrong'
  const [attemptMsg, setAttemptMsg] = useState('');
  const [boardResetKey, setBoardResetKey] = useState(0);
  const [solvedIds, setSolvedIds] = useState(() => new Set());

  const batchStartedRef = useRef(false);
  const initialCompletedRef = useRef(0);

  useEffect(() => {
    const unsubStatus = backgroundReviewQueue.subscribeStatus((snap) => {
      setQueueStatus(snap);
    });
    const unsubBlunders = backgroundReviewQueue.subscribeBlunders((puzzle) => {
      setLiveBlunders((prev) => {
        if (prev.some((item) => item.id === puzzle.id)) return prev;
        return [...prev, puzzle];
      });
    });
    return () => {
      unsubStatus();
      unsubBlunders();
    };
  }, []);

  // Seamlessly hot-swap from Warm-up puzzles to the user's real reviewed
  // blunders as soon as Game 1 emits its first blunder.
  useEffect(() => {
    if (step !== 'intermission') return;
    if (!usingLiveStream && liveBlunders.length > 0) {
      setUsingLiveStream(true);
      setLiveIndex(0);
      setShowBestMove(false);
      setAttemptStatus('idle');
      setAttemptMsg('');
      setFlipped(false);
      setBoardResetKey((k) => k + 1);
    }
  }, [step, usingLiveStream, liveBlunders.length]);

  const activePuzzle = useMemo(() => {
    if (usingLiveStream && liveBlunders.length > 0) {
      return liveBlunders[liveIndex % liveBlunders.length];
    }
    return WARMUP_INTERMISSION_PUZZLES[warmupIndex % WARMUP_INTERMISSION_PUZZLES.length];
  }, [usingLiveStream, liveBlunders, liveIndex, warmupIndex]);

  const batchCompleted = Math.max(0, (queueStatus.completed || 0) - initialCompletedRef.current);
  const batchTotal = Math.max(queueStatus.total || 0, batchCompleted + (queueStatus.pending || 0));
  const batchDone = batchStartedRef.current && batchTotal > 0 && queueStatus.pending === 0 && queueStatus.state !== 'running';

  // Auto-advance to Step 3 Diagnosis Reveal when the initial batch finishes
  // and the user isn't actively mid-solve on a fresh blunder (or once they finish it).
  useEffect(() => {
    if (step === 'intermission' && batchDone && library.length > 0) {
      // Keep user in control if they want to finish their current puzzle,
      // or reveal immediately once batch completes and they haven't started solving another.
      if (attemptStatus !== 'wrong') {
        const timer = setTimeout(() => {
          setStep('diagnosis');
        }, 700);
        return () => clearTimeout(timer);
      }
    }
    return undefined;
  }, [step, batchDone, library.length, attemptStatus]);

  // Progressive Disclosure keyboard shortcut: Space toggles Show Best Move.
  // Allow Space even when a button has focus (for example after clicking
  // Show Best Move) so the toggle works reliably; ignore only text fields.
  useEffect(() => {
    if (step !== 'intermission') return undefined;
    const onKeyDown = (event) => {
      if (event.code !== 'Space' || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      const tag = String(target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;
      event.preventDefault();
      setShowBestMove((prev) => !prev);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step]);

  const diagnosis = useMemo(
    () => buildPersonalDiagnosis(library, { username: activeProfile.username, focus: activeProfile.focus }),
    [library, activeProfile.username, activeProfile.focus]
  );

  const launchIntermission = useCallback((profileMeta) => {
    setActiveProfile(profileMeta);
    onProfileConnected?.(profileMeta);
    initialCompletedRef.current = backgroundReviewQueue.status().completed || 0;
    batchStartedRef.current = true;
    setUsingLiveStream(false);
    setWarmupIndex(0);
    setLiveIndex(0);
    setShowBestMove(false);
    setAttemptStatus('idle');
    setAttemptMsg('');
    setFlipped(false);
    setBoardResetKey((k) => k + 1);
    setStep('intermission');
  }, [onProfileConnected]);

  const handleConnectSubmit = async (event) => {
    event?.preventDefault?.();
    const trimmed = username.trim();
    if (!trimmed) {
      setError(`Enter your ${provider === 'chesscom' ? 'Chess.com' : 'Lichess'} username, or launch the 1-Click Demo Profile below.`);
      return;
    }
    setError('');
    setConnecting(true);
    const profileMeta = {
      provider,
      username: trimmed,
      focus,
      isDemo: false
    };
    try {
      const result = await backgroundReviewQueue.importAndEnqueue({
        provider,
        username: trimmed,
        limit: DEFAULT_ACCOUNT_FETCH_LIMIT,
        autoReviewLimit: DEFAULT_AUTO_REVIEW_LIMIT,
        autoStart: true
      });
      if (!result?.games?.length) {
        setError(`No recent standard games found for "${trimmed}" on ${provider === 'chesscom' ? 'Chess.com' : 'Lichess'}. Try another username or the 1-Click Demo Profile.`);
        setConnecting(false);
        return;
      }
      onAddGames?.(result.games);
      setConnecting(false);
      launchIntermission({ ...profileMeta, importedCount: result.games.length });
    } catch (err) {
      setConnecting(false);
      const raw = String(err?.message || '');
      const technical = !raw || /json|unexpected end|failed to fetch|networkerror|load failed|abort/i.test(raw);
      setError(technical
        ? 'Could not fetch recent games right now. Check your connection and username, or try the 1-Click Demo Profile.'
        : raw);
    }
  };

  const handleDemoProfile = async () => {
    setError('');
    setConnecting(true);
    try {
      const demoGames = createOnboardingDemoGames();
      const profileMeta = {
        provider: 'demo',
        username: DEMO_PROFILE_USERNAME,
        focus,
        isDemo: true,
        importedCount: demoGames.length
      };
      // Reset any prior demo/stale queue so the 1-Click Demo Profile always streams fresh blunders.
      await backgroundReviewQueue.clear();
      setLiveBlunders([]);
      await backgroundReviewQueue.enqueueGames(demoGames, {
        provider: 'demo',
        username: DEMO_PROFILE_USERNAME,
        autoStart: true
      });
      setConnecting(false);
      launchIntermission(profileMeta);
    } catch (_err) {
      setConnecting(false);
      setError('Could not start the demo profile right now. Please try again.');
    }
  };

  const handlePuzzleMove = (from, to, promotion) => {
    if (!activePuzzle?.fen) return false;
    try {
      const chess = new Chess(activePuzzle.fen);
      const move = chess.move({ from, to, promotion: promotion || 'q' });
      if (!move) return false;
      const uci = `${move.from}${move.to}${move.promotion || ''}`.toLowerCase();
      const expected = String(activePuzzle.bestMoveUci || '').toLowerCase();
      const isMate = chess.isCheckmate();
      const accepted = Boolean(isMate || (expected && uci === expected));

      if (accepted) {
        setAttemptStatus('correct');
        setAttemptMsg(`Spot on — ${move.san} is the engine’s top refutation.`);
        setShowBestMove(true);
        setSolvedIds((prev) => new Set(prev).add(activePuzzle.id));
        playPuzzleResultFeedback(true);
      } else {
        setAttemptStatus('wrong');
        setAttemptMsg(`${move.san} misses the cleanest reply. Try again or press Space to show the best move.`);
        playPuzzleResultFeedback(false);
      }
      return true;
    } catch (_err) {
      return false;
    }
  };

  const handleNextPuzzle = () => {
    if (usingLiveStream && liveBlunders.length > 0) {
      setLiveIndex((i) => (i + 1) % liveBlunders.length);
    } else if (liveBlunders.length > 0) {
      setUsingLiveStream(true);
      setLiveIndex(0);
    } else {
      setWarmupIndex((i) => (i + 1) % WARMUP_INTERMISSION_PUZZLES.length);
    }
    setShowBestMove(false);
    setAttemptStatus('idle');
    setAttemptMsg('');
    setFlipped(false);
    setBoardResetKey((k) => k + 1);
  };

  const handleResetPuzzle = () => {
    setShowBestMove(false);
    setAttemptStatus('idle');
    setAttemptMsg('');
    setBoardResetKey((k) => k + 1);
  };

  const finishAndOpen = (targetRoute = '/dashboard') => {
    onComplete?.({
      provider: activeProfile.provider,
      username: activeProfile.username,
      focus: activeProfile.focus,
      isDemo: activeProfile.isDemo,
      importedCount: activeProfile.importedCount || batchTotal,
      reviewedCount: library.length
    });
    if (targetRoute && onNavigate) {
      onNavigate(targetRoute);
    }
  };

  const progressPct = batchTotal > 0
    ? Math.min(100, Math.round(((queueStatus.completed || 0) / batchTotal) * 100))
    : 10;
  const activeGameNum = Math.min(batchTotal || DEFAULT_AUTO_REVIEW_LIMIT, (queueStatus.completed || 0) + (queueStatus.pending > 0 ? 1 : 0));

  const orientation = useMemo(() => {
    const base = activePuzzle?.playerColor === 'b' ? 'b' : 'w';
    if (!flipped) return base;
    return base === 'w' ? 'b' : 'w';
  }, [activePuzzle?.playerColor, flipped]);

  return (
    <FocusedColumnLayout
      className="occ-onboarding-shell"
      testId="account-onboarding"
      eyebrow={
        step === 'connect'
          ? 'Step 1 of 3 · Instant Connect'
          : step === 'intermission'
            ? 'Step 2 of 3 · Game Review & Mistake Drills'
            : 'Step 3 of 3 · Personal Diagnosis'
      }
      title={
        step === 'connect'
          ? 'Connect your games. Train your real blunders.'
          : step === 'intermission'
            ? 'Sharpen your eye while Stockfish 19 reviews your games'
            : `Your diagnosis is ready${activeProfile.username ? `, ${activeProfile.username}` : ''}`
      }
      subtitle={
        step === 'connect'
          ? 'Analyzed locally with Stockfish 19 and saved privately on this device.'
          : step === 'intermission'
            ? 'Your recent games are analyzing locally. Solve warm-ups while you wait.'
            : 'Built from your locally reviewed games.'
      }
      actions={
        <div className="occ-onboarding-head-actions">
          {step === 'intermission' && (
            <Button
              type="button"
              variant="primary" className="occ-onboarding-touch-btn"
              data-testid="onboarding-explore-early"
              onClick={() => setStep('diagnosis')}
            >
              <span>Explore my report</span>
              <ArrowRight size={15} />
            </Button>
          )}
          {step !== 'diagnosis' && (
            <Button
              type="button"
              variant="ghost" className="occ-onboarding-touch-btn"
              data-testid="onboarding-skip"
              onClick={() => onSkip?.()}
            >
              Skip to app
            </Button>
          )}
        </div>
      }
    >
      {step === 'connect' && (
        <div className="occ-onboarding-connect-grid">
          <BentoCard
            title="Connect Chess.com or Lichess"
            subtitle="Imports up to 100 recent games and auto-reviews the latest 6 locally."
            className="occ-onboarding-connect-card"
          >
            <form className="occ-onboarding-form" onSubmit={handleConnectSubmit}>
              <div className="occ-onboarding-field-group">
                <span className="occ-onboarding-label">Platform</span>
                <FilterBar
                  segments={[
                    { id: 'chesscom', label: 'Chess.com', icon: <PlatformIcon platform="chesscom" size={16} decorative /> },
                    { id: 'lichess', label: 'Lichess', icon: <PlatformIcon platform="lichess" size={16} decorative /> }
                  ]}
                  activeSegment={provider}
                  onSegmentChange={setProvider}
                  segmentLabel="Select chess platform"
                  testId="onboarding-provider-bar"
                />
              </div>

              <div className="occ-onboarding-field-group">
                <label htmlFor="onboarding-username" className="occ-onboarding-label">
                  Public username
                </label>
                <div className="occ-onboarding-input-row">
                  <input
                    id="onboarding-username"
                    data-testid="onboarding-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={provider === 'chesscom' ? 'e.g. Hikaru or your Chess.com handle' : 'e.g. DrNykterstein or your Lichess handle'}
                    autoComplete="username"
                    disabled={connecting}
                  />
                  <Button
                    type="submit"
                    variant="primary" className="occ-onboarding-touch-btn"
                    data-testid="onboarding-start"
                    disabled={connecting}
                  >
                    {connecting ? <Loader2 size={16} className="spin" /> : <ArrowRight size={16} />}
                    <span>{connecting ? 'Connecting…' : 'Start'}</span>
                  </Button>
                </div>
              </div>

              <div className="occ-onboarding-field-group">
                <span className="occ-onboarding-label">Training focus (optional)</span>
                <FilterBar
                  segments={TRAINING_FOCUS_OPTIONS.map((opt) => ({ id: opt.id, label: opt.label }))}
                  activeSegment={focus}
                  onSegmentChange={setFocus}
                  segmentLabel="Select training focus"
                  testId="onboarding-focus-bar"
                />
              </div>

              {error && (
                <div className="occ-onboarding-error" role="alert" data-testid="onboarding-error">
                  <AlertTriangle size={15} />
                  <span>{error}</span>
                </div>
              )}

              <div className="occ-onboarding-alt-actions">
                <Button
                  type="button"
                  variant="secondary" className="occ-onboarding-touch-btn"
                  data-testid="onboarding-demo"
                  disabled={connecting}
                  onClick={handleDemoProfile}
                >
                  <Sparkles size={15} />
                  <span>1-Click Demo Profile (5 real games)</span>
                </Button>
              </div>
            </form>
          </BentoCard>

          <BentoCard
            title="What you get"
            subtitle="Your games and practice progress stay saved locally on this device."
            className="occ-onboarding-benefits-card"
          >
            <ul className="occ-onboarding-benefit-list">
              <li>
                <Target size={16} />
                <div>
                  <strong>Mistake Drills</strong>
                  <p>Solve your own missed tactics with opponent threat arrows while games finish analyzing.</p>
                </div>
              </li>
              <li>
                <ShieldAlert size={16} />
                <div>
                  <strong>Opening Leaks &amp; Chess DNA</strong>
                  <p>Dashboard, openings, blunders, and Woodpecker fill in automatically.</p>
                </div>
              </li>
              <li>
                <UserCheck size={16} />
                <div>
                  <strong>Your games stay on this device</strong>
                  <p>Analyzed locally with Stockfish 19 right in your browser. Resumes cleanly after reload.</p>
                </div>
              </li>
            </ul>
          </BentoCard>
        </div>
      )}

      {step === 'intermission' && (
        <div className="occ-onboarding-intermission">
          {/* Compact non-carded progress strip driven live by background-review-queue.js */}
          <div className="occ-onboarding-progress-strip" data-testid="onboarding-progress-strip" role="status" aria-live="polite">
            <div className="occ-onboarding-progress-strip-row">
              <div className="occ-onboarding-progress-copy">
                {queueStatus.pending > 0 || queueStatus.state === 'running' ? (
                  <Loader2 size={15} className="spin" />
                ) : (
                  <CheckCircle2 size={15} className="is-done" />
                )}
                <span data-testid="onboarding-progress-text">
                  {queueStatus.pending > 0 || queueStatus.state === 'running'
                    ? `Reviewing game ${activeGameNum} of ${batchTotal || DEFAULT_AUTO_REVIEW_LIMIT}…`
                    : `Reviewed ${queueStatus.completed} of ${batchTotal || queueStatus.completed} games`}
                  {' • '}
                  <strong>{liveBlunders.length}</strong> {liveBlunders.length === 1 ? 'blunder' : 'blunders'} found
                  {' • '}
                  Openings &amp; DNA building
                </span>
              </div>
              <span className="occ-onboarding-progress-pct">{progressPct}%</span>
            </div>
            <div className="occ-onboarding-track" aria-hidden="true">
              <span className="occ-onboarding-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>

          <BoardWorkspace
            testId="onboarding-intermission-workspace"
            boardLabel="Mistake drill chessboard"
            railLabel="Mistake drill coach controls"
            board={
              <BoardFrame testId="onboarding-board-frame" ariaLabel="Interactive mistake drill board">
                <Board
                  fen={activePuzzle.fen}
                  orientation={orientation}
                  interactive
                  resetKey={`${activePuzzle.id}:${boardResetKey}`}
                  threatArrow={activePuzzle.threatArrow?.uci || null}
                  bestMove={showBestMove ? activePuzzle.bestMoveUci : null}
                  onMove={handlePuzzleMove}
                />
              </BoardFrame>
            }
            rail={
              <>
                <RailSection
                  title={activePuzzle.isWarmup ? 'Warm-up Tactical Puzzle' : 'From your recent game'}
                  action={
                    <Badge
                      tone={activePuzzle.isWarmup ? 'outline' : 'primary'}
                      className={`occ-onboarding-source-pill${activePuzzle.isWarmup ? ' is-warmup' : ' is-live'}`}
                      data-testid="onboarding-puzzle-badge"
                    >
                      {activePuzzle.isWarmup ? 'Warm-up' : `Mistake #${(liveIndex % Math.max(1, liveBlunders.length)) + 1} of ${liveBlunders.length}`}
                    </Badge>
                  }
                >
                  <p className="occ-onboarding-puzzle-prompt" data-testid="onboarding-puzzle-prompt">
                    {formatBlunderPrompt(activePuzzle, activeProfile.username)}
                  </p>

                  {activePuzzle.threatArrow && (
                    <div className="occ-onboarding-threat-callout" data-testid="onboarding-threat-callout">
                      <span className="occ-onboarding-coral-dot" aria-hidden="true" />
                      <span>
                        {activePuzzle.threatArrow.label || `Opponent threat: ${activePuzzle.threatArrow.san || activePuzzle.threatArrow.uci}`}
                      </span>
                    </div>
                  )}

                  {attemptMsg && (
                    <div
                      className={`occ-onboarding-attempt-feedback is-${attemptStatus}`}
                      role="status"
                      data-testid="onboarding-attempt-feedback"
                    >
                      {attemptStatus === 'correct' ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
                      <span>{attemptMsg}</span>
                    </div>
                  )}

                  {showBestMove && (
                    <div className="occ-onboarding-best-reveal" data-testid="onboarding-best-reveal">
                      <strong>Best move: {activePuzzle.bestMoveSan || activePuzzle.bestMoveUci}</strong>
                      <span>
                        {activePuzzle.isWarmup
                          ? 'Shown with the green arrow on the board.'
                          : `Replaces ${activePuzzle.playedBlunderSan || activePuzzle.playedBlunderUci}${activePuzzle.centipawnLoss ? ` (saves ~${formatPawns(activePuzzle.centipawnLoss)} ${pawnUnit(activePuzzle.centipawnLoss)})` : ''}.`}
                      </span>
                    </div>
                  )}
                </RailSection>

                <RailSection title="Controls">
                  <div className="occ-onboarding-board-actions">
                    <Button
                      type="button"
                      variant="primary" className="occ-onboarding-touch-btn"
                      data-testid="onboarding-show-best-move"
                      aria-pressed={showBestMove}
                      onClick={() => setShowBestMove((prev) => !prev)}
                    >
                      {showBestMove ? <EyeOff size={15} /> : <Eye size={15} />}
                      <span>{showBestMove ? 'Hide Best Move (Space)' : 'Show Best Move (Space)'}</span>
                    </Button>

                    <div className="occ-onboarding-secondary-row">
                      <Button
                        type="button"
                        variant="secondary" className="occ-onboarding-touch-btn"
                        data-testid="onboarding-flip-board"
                        aria-pressed={flipped}
                        onClick={() => setFlipped((prev) => !prev)}
                      >
                        <FlipVertical2 size={15} />
                        <span>Flip</span>
                      </Button>

                      <Button
                        type="button"
                        variant="secondary" className="occ-onboarding-touch-btn"
                        data-testid="onboarding-reset-puzzle"
                        onClick={handleResetPuzzle}
                      >
                        <RotateCcw size={15} />
                        <span>Reset</span>
                      </Button>

                      <Button
                        type="button"
                        variant="secondary" className="occ-onboarding-touch-btn"
                        data-testid="onboarding-next-puzzle"
                        onClick={handleNextPuzzle}
                      >
                        <span>Next</span>
                        <ArrowRight size={15} />
                      </Button>
                    </div>
                  </div>
                </RailSection>

                <RailSection title="Session Progress">
                  <div className="occ-onboarding-mini-stats">
                    <div>
                      <span>Solved</span>
                      <strong>{solvedIds.size}</strong>
                    </div>
                    <div>
                      <span>Blunders Found</span>
                      <strong>{liveBlunders.length}</strong>
                    </div>
                    <div>
                      <span>Reviewed</span>
                      <strong>{queueStatus.completed}/{batchTotal || DEFAULT_AUTO_REVIEW_LIMIT}</strong>
                    </div>
                  </div>
                </RailSection>
              </>
            }
          />
        </div>
      )}

      {step === 'diagnosis' && (
        <div className="occ-onboarding-diagnosis" data-testid="onboarding-diagnosis">
          <div className="occ-onboarding-metrics-row">
            <MetricTile
              label="Games Reviewed"
              value={library.length}
              sub={queueStatus.pending > 0 ? `${queueStatus.pending} more still analyzing` : 'All queued games complete'}
              tone="accent"
            />
            <MetricTile
              label="Avg Accuracy"
              value={diagnosis.avgAccuracy !== null ? `${diagnosis.avgAccuracy}%` : '—'}
              sub={diagnosis.avgRating ? `Est. ~${diagnosis.avgRating} Elo` : 'Stockfish 19'}
            />
            <MetricTile
              label="Blunders Found"
              value={diagnosis.weaknesses.blunders}
              sub={`${diagnosis.blundersPerGame} per game`}
              tone={diagnosis.weaknesses.blunders > 0 ? 'bad' : 'good'}
            />
            <MetricTile
              label="Critical Moments"
              value={diagnosis.weaknesses.totalCritical}
              sub={diagnosis.dominantPhase}
              tone="warn"
            />
          </div>

          <div className="occ-onboarding-findings-grid">
            {diagnosis.findings.map((finding) => (
              <BentoCard
                key={finding.id}
                title={finding.title}
                subtitle={finding.eyebrow}
                className="occ-onboarding-finding-card"
              >
                <p className="occ-onboarding-finding-detail">{finding.detail}</p>
                <Button
                  type="button"
                  variant="secondary" className="occ-onboarding-touch-btn"
                  data-testid={`onboarding-launch-${finding.id}`}
                  onClick={() => finishAndOpen(finding.route)}
                >
                  <span>{finding.actionLabel}</span>
                  <ArrowRight size={15} />
                </Button>
              </BentoCard>
            ))}
          </div>

          <BentoCard
            title="Next step"
            subtitle="Your connected profile and reviewed games are saved locally on this device."
          >
            <div className="occ-onboarding-launch-row">
              <Button
                type="button"
                variant="primary" className="occ-onboarding-touch-btn"
                data-testid="onboarding-finish-dashboard"
                onClick={() => finishAndOpen('/dashboard')}
              >
                <Compass size={15} />
                <span>Open Dashboard</span>
              </Button>
            </div>
          </BentoCard>
        </div>
      )}
    </FocusedColumnLayout>
  );
}
