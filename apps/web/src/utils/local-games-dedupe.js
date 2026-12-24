import { normalizeGameKey } from '../state/library.js';

/**
 * Merges saved game rows with reviewed library entries under one canonical
 * identity per game so the same game is never counted twice. Library entries
 * are mapped to the lightweight game shape each analysis view expects; the raw
 * entry supplies the identity so clock/opening data and headers stay aligned.
 */
export function dedupeLocalGames({ games = [], library = [], mapLibraryItem = null, include = null } = {}) {
  const seen = new Set();
  const list = [];
  const keep = typeof include === 'function' ? include : () => true;
  const add = (game, identitySource) => {
    if (!keep(game)) return;
    const key = normalizeGameKey(identitySource);
    if (key) {
      if (seen.has(key)) return;
      seen.add(key);
    }
    list.push(game);
  };
  for (const game of Array.isArray(games) ? games : []) add(game, game);
  for (const item of Array.isArray(library) ? library : []) {
    const mapped = mapLibraryItem ? mapLibraryItem(item) : item;
    if (mapped) add(mapped, item);
  }
  return list;
}
