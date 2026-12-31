// Pure helpers for AI-gated "Explain more with AI" prompts and availability checks.
// Enforces a strict, unambiguous divide between AI-enabled and AI-disabled modes.

/**
 * Returns true ONLY when AI is explicitly enabled and Coach Chat is turned on.
 */
export function isAiExplainAvailable(aiSettings) {
  return Boolean(aiSettings && aiSettings.enabled === true && aiSettings.features?.coachChat === true);
}

/**
 * Builds a grounded prompt for Game Insights AI deep-dive explanations.
 */
export function buildInsightsAiPrompt(review, insights, focusColor = 'w') {
  const headers = review?.headers || {};
  const sideLabel = focusColor === 'b' ? 'Black' : 'White';
  const playerName = focusColor === 'b' ? (headers.Black || 'Black') : (headers.White || 'White');
  const opponentName = focusColor === 'b' ? (headers.White || 'White') : (headers.Black || 'Black');
  const acc = focusColor === 'b'
    ? insights?.accuracyChart?.blackAccuracy
    : insights?.accuracyChart?.whiteAccuracy;
  const allPrinciples = [
    ...(insights?.principles?.opening || []),
    ...(insights?.principles?.middlegame || [])
  ];
  const weakestPrinciple = [...allPrinciples].sort((a, b) => (a.score ?? 0) - (b.score ?? 0))[0];
  const strongestPrinciple = [...allPrinciples].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];

  const parts = [
    `Give me a concise coaching deep-dive on my game as ${sideLabel} (${playerName} vs ${opponentName}).`,
    Number.isFinite(acc) ? `My overall accuracy was ${acc.toFixed(1)}% with an average win chance of ${insights?.winChance ?? 50}%.` : '',
    insights?.coachVerdict ? `Deterministic summary: "${insights.coachVerdict}"` : '',
    weakestPrinciple ? `My lowest-scoring principle was "${weakestPrinciple.label}" (score ${weakestPrinciple.score}).` : '',
    strongestPrinciple ? `My strongest principle was "${strongestPrinciple.label}" (score ${strongestPrinciple.score}).` : '',
    'Explain what concrete habits to fix next and verify any candidate moves with Stockfish.'
  ].filter(Boolean);

  return parts.join(' ');
}

/**
 * Builds a grounded prompt for a single Key Moment AI explanation.
 */
export function buildKeyMomentAiPrompt(record, review, deterministicComment = '', extra = {}) {
  if (!record) return 'Explain the most critical turning point in this game.';
  const moveText = `${record.moveNumber || ''}${record.color === 'w' ? '.' : '...'} ${record.san || ''}`.trim();
  const type = record.classification?.type || 'key move';
  const best = record.bestMove?.san || record.classification?.bestMove || record.engineBefore?.bestMoveSan || '';
  const winDrop = Number(record.classification?.winDrop);
  const fenBefore = record.prevFen || record.fen || '';
  const fenAfter = record.fen && record.fen !== record.prevFen ? record.fen : '';

  const pvRaw = record.engineBefore?.pvSan || record.engineBefore?.pv || record.bestLine || extra?.pv || null;
  const pvText = Array.isArray(pvRaw)
    ? pvRaw.slice(0, 8).join(' ').trim()
    : String(pvRaw || '').trim();

  const finiteVal = (v) => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
  const beforeCp = finiteVal(record.classification?.beforeCp ?? record.engineBefore?.rawCp);
  const afterCp = finiteVal(record.classification?.afterCp ?? record.engineAfter?.rawCp);
  const mateBefore = finiteVal(record.engineBefore?.mate);
  const mateAfter = finiteVal(record.engineAfter?.mate);
  const fmtEval = (cp, mate) => (mate !== null ? `M${mate}` : cp !== null ? `${cp >= 0 ? '+' : ''}${(cp / 100).toFixed(2)}` : '?');

  const threatRaw = record.tacticalThreat || record.threat || extra?.tacticalThreat || null;
  const threatText = typeof threatRaw === 'string'
    ? threatRaw.trim()
    : String(threatRaw?.message || threatRaw?.summary || '').trim();

  const motifsRaw = extra?.motifs || record.motifs || record.themes || [];
  const motifsText = Array.isArray(motifsRaw) ? motifsRaw.filter(Boolean).slice(0, 8).join(', ') : '';

  const syzygy = record.classification?.syzygy || record.syzygy || extra?.syzygy || null;
  const syzygyText = syzygy && (syzygy.wdlBefore || syzygy.wdlAfter || syzygy.reason)
    ? (syzygy.wdlBefore && syzygy.wdlAfter ? `${syzygy.wdlBefore} -> ${syzygy.wdlAfter}` : String(syzygy.reason || ''))
    : '';

  const clockRaw = record.clock ?? record.clk ?? extra?.clock;
  const clockText = clockRaw !== null && clockRaw !== undefined && String(clockRaw).trim() !== ''
    ? String(clockRaw).trim()
    : '';

  const parts = [
    `Explain the key moment on move ${moveText} (classified as ${type}).`,
    Number.isFinite(winDrop) && winDrop > 0 ? `It shifted win chance by ${winDrop.toFixed(1)} percentage points.` : '',
    (beforeCp !== null || afterCp !== null || mateBefore !== null || mateAfter !== null)
      ? `Eval changed from ${fmtEval(beforeCp, mateBefore)} to ${fmtEval(afterCp, mateAfter)}.`
      : '',
    best ? `Engine preferred ${best}.` : '',
    pvText ? `Best PV: ${pvText}.` : '',
    threatText ? `Tactical threat: ${threatText}.` : '',
    motifsText ? `Motifs: ${motifsText}.` : '',
    syzygyText ? `Syzygy tablebase: ${syzygyText}.` : '',
    clockText ? `Clock: ${clockText}.` : '',
    deterministicComment ? `Deterministic note: "${deterministicComment}"` : '',
    fenBefore ? `Position before the move (FEN): ${fenBefore}.` : '',
    fenAfter ? `Position after the move (FEN): ${fenAfter}.` : '',
    'Explain the concrete tactical and positional reasons why the played move failed or succeeded, and verify the best line with Stockfish.'
  ].filter(Boolean);

  return parts.join(' ');
}
