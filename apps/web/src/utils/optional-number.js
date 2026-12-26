// Parse a value that may legitimately be absent into a finite number or null.
//
// Why this exists: `Number(null)`, `Number(undefined)` and `Number('')` all
// return 0, and 0 is finite — so "no accuracy/ACPL was recorded" silently
// became a perfect 0.0% / 0 cp in averages, grades, charts and PGN exports.
// Use this helper whenever an absent numeric field must stay absent.
export function parseOptionalFiniteNumber(value) {
  if (value === null || value === undefined || typeof value === 'boolean') return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}
