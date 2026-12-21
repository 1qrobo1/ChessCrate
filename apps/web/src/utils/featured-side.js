// Normalizes the featured player side used by curated demo classics.
// Accepts both board colors ('w'/'b') and the explicit demo values
// ('white'/'black') so every page resolves the same active player.

export function toBoardColor(value) {
  const raw = String(value ?? '').trim().toLowerCase();
  if (raw === 'b' || raw === 'black') return 'b';
  if (raw === 'w' || raw === 'white') return 'w';
  return null;
}

export function featuredColorOf(item) {
  if (!item || typeof item !== 'object') return null;
  const direct = toBoardColor(item.userColor)
    || toBoardColor(item.playerColor)
    || toBoardColor(item.featuredSide);
  if (direct) return direct;
  const meta = item.gameMeta;
  if (meta && typeof meta === 'object') {
    return toBoardColor(meta.userColor) || toBoardColor(meta.featuredSide);
  }
  return null;
}
