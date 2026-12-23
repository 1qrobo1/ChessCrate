// Case-insensitive search helpers for the Game Library and review picker.
// Every visible game field (players, opening, result, source, date) is indexed.

function text(value) {
  return String(value ?? '').trim();
}

export function librarySearchText(item, kind = 'review') {
  if (!item || typeof item !== 'object') return '';
  const headers = item.review?.headers || item.headers || {};
  if (kind === 'puzzle') {
    const solution = Array.isArray(item.solutionSan) ? item.solutionSan.join(' ') : '';
    return [item.title, item.source, item.provider, item.solutionSan, solution]
      .map(text)
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
  }
  const parts = kind === 'review'
    ? [
        item.title,
        item.username,
        item.white,
        item.black,
        item.opening,
        item.result,
        item.importSource,
        item.provider,
        item.providerName,
        item.accountLabel,
        item.sourceKey,
        item.url,
        headers.White,
        headers.Black,
        headers.Opening,
        headers.Event,
        headers.Site,
        headers.Result,
        headers.ECO,
        headers.Date,
        headers.UTCDate,
        headers.TimeControl,
        headers.Termination
      ]
    : [
        item.white,
        item.black,
        item.opening,
        item.result,
        item.username,
        item.provider,
        item.providerName,
        item.accountLabel,
        item.url,
        item.sourceKey,
        item.timeControlLabel,
        item.dateLabel
      ];
  // Every game has a White and a Black side, so a query for either side label
  // should find stored games even when the player names are custom.
  const rawResult = text(headers.Result || item.result || '').toLowerCase();
  const resultWords = [];
  if (rawResult === '1/2-1/2' || rawResult === '½-½' || item.outcome === 'draw') resultWords.push('draw 1/2-1/2');
  else if (rawResult === '1-0') resultWords.push('1-0 white wins');
  else if (rawResult === '0-1') resultWords.push('0-1 black wins');
  if (item.outcome) resultWords.push(item.outcome);
  parts.push('White', 'Black', 'vs', ...resultWords);
  return parts.map(text).filter(Boolean).join(' ').toLowerCase();
}

// Match a query against a haystack that was already lowercased once (see
// librarySearchText) so render paths never rebuild search text per keystroke.
export function matchLibraryHaystack(haystack, query) {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return true;
  const text = String(haystack || '');
  if (!text) return false;
  if (text.includes(needle)) return true;
  const tokens = needle.split(/\s+/).filter(Boolean);
  return tokens.length > 0 && tokens.every((token) => text.includes(token));
}

export function matchesLibrarySearch(item, query, kind = 'review') {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return true;
  return matchLibraryHaystack(librarySearchText(item, kind), needle);
}
