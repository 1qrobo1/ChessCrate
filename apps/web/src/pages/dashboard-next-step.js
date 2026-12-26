import { trainingCandidates } from '../state/training.js';
import { DEFAULT_FALLBACK_ELO } from '../config/app-constants.js';

function gameTokens(game) {
  return [
    game?.sourceKey,
    game?.key,
    game?.url,
    game?.externalId,
    game?.provider && game?.externalId ? `${game.provider}:${game.externalId}` : ''
  ].map((value) => String(value || '').trim()).filter(Boolean);
}

function reviewTokens(item) {
  const review = item?.review || {};
  const headers = review.headers || {};
  return [
    item?.sourceKey,
    item?.externalId,
    item?.url,
    item?.importSource && item?.externalId ? `${item.importSource}:${item.externalId}` : '',
    headers.White && headers.Black && headers.Date ? `${headers.White}|${headers.Black}|${headers.Date}` : ''
  ].map((value) => String(value || '').trim()).filter(Boolean);
}

function titleForGame(game) {
  const white = String(game?.white || '').trim();
  const black = String(game?.black || '').trim();
  if (white && black) return `${white} vs ${black}`;
  return game?.title || game?.opponent || 'recent game';
}

/**
 * Pick one concrete next action from local data only:
 * 1. newest unreviewed game -> Game Review
 * 2. due mistake drills -> Blunder Fix (/training)
 * 3. most frequent opening error -> Opening Weakness
 * 4. sensible fallback -> Puzzles
 */
export function buildNextBestStep({ library = [], games = [], progress = {} } = {}) {
  const saved = Array.isArray(library) ? library : [];
  const reviewed = new Set();
  for (const item of saved) {
    for (const token of reviewTokens(item)) reviewed.add(token);
  }
  const allGames = Array.isArray(games) ? games : [];
  const unreviewed = allGames.find((game) => {
    if (!game?.pgn) return false;
    const tokens = gameTokens(game);
    return tokens.length > 0 && !tokens.some((token) => reviewed.has(token));
  });
  if (unreviewed) {
    const label = String(unreviewed.opponent || '').trim();
    const title = label ? `Review your game against ${label}` : `Review ${titleForGame(unreviewed)}`;
    return {
      id: 'review',
      eyebrow: 'Next best step',
      title,
      description: 'You have a recent game with no saved review yet. Run the local Stockfish review to see its key moments.',
      actionLabel: 'Open Game Review',
      route: 'review',
      meta: unreviewed.moveCount ? `${unreviewed.moveCount} moves` : 'Recent game'
    };
  }

  let dueCount = 0;
  try {
    dueCount = trainingCandidates(saved).length;
  } catch (_error) {
    dueCount = 0;
  }
  if (dueCount > 0) {
    return {
      id: 'drills',
      eyebrow: 'Next best step',
      title: `Retry ${dueCount} critical position${dueCount === 1 ? '' : 's'}`,
      description: 'Mistake drills from your saved reviews are ready. Find the stronger move in each position.',
      actionLabel: 'Open Blunder Fix',
      route: 'training',
      meta: `${dueCount} due`
    };
  }

  const leakMap = new Map();
  for (const item of saved) {
    const review = item?.review || {};
    const headers = review.headers || {};
    const opening = String(review.opening?.name || headers.Opening || '').trim();
    if (!opening) continue;
    const eco = String(review.opening?.eco || headers.ECO || '').trim().toUpperCase();
    const key = `${eco}|${opening}`;
    const entry = leakMap.get(key) || { key, opening, eco, errors: 0, games: 0 };
    entry.games += 1;
    for (const record of Array.isArray(review.records) ? review.records : []) {
      if (['blunder', 'mistake', 'miss', 'inaccuracy'].includes(record?.classification?.type)) {
        entry.errors += 1;
      }
    }
    leakMap.set(key, entry);
  }
  const topLeak = [...leakMap.values()]
    .filter((entry) => entry.errors > 0)
    .sort((left, right) => right.errors - left.errors || right.games - left.games || left.opening.localeCompare(right.opening))[0];
  if (topLeak) {
    return {
      id: 'opening',
      eyebrow: 'Next best step',
      title: `Check your ${topLeak.opening} lines`,
      description: `${topLeak.errors} costly move${topLeak.errors === 1 ? '' : 's'} appeared in this opening across ${topLeak.games} saved review${topLeak.games === 1 ? '' : 's'}.`,
      actionLabel: 'Open Weakness Finder',
      route: 'opening-weakness',
      meta: topLeak.eco || `${topLeak.games} game${topLeak.games === 1 ? '' : 's'}`
    };
  }

  return {
    id: 'puzzles',
    eyebrow: 'Next best step',
    title: 'Solve a one-move tactic',
    description: 'Start a short puzzle set to warm up your calculation and keep your streak moving.',
    actionLabel: 'Open Puzzles',
    route: 'puzzles',
    meta: `${progress?.rating || DEFAULT_FALLBACK_ELO} Elo`
  };
}
