// Lightweight course-to-ECO-family mapping with no catalog imports.
// Kept separate from opening-eco-tree.js so the trainer route can resolve a
// course's family without loading the ECO tree, openings guide, or model games.

/**
 * Match any curated opening course (from CURATED_OPENING_COURSES) to its
 * full parent ECO family slug so Guided Courses expose the whole variation tree.
 */
export function findEcoSlugForCourse(course) {
  if (!course) return '';
  const hay = `${course.id || ''} ${course.name || ''} ${course.variation || ''}`.toLowerCase();
  if (hay.includes('sicilian')) return 'sicilian';
  if (hay.includes('french')) return 'french';
  if (hay.includes('caro-kann') || hay.includes('caro kann')) return 'caro-kann';
  if (hay.includes('ruy lopez') || hay.includes('spanish')) return 'ruy-lopez';
  if (hay.includes('italian') || hay.includes('giuoco') || hay.includes('evans') || hay.includes('two knights')) return 'italian';
  if (hay.includes("queen's gambit") || hay.includes('queens gambit') || hay.includes('qgd') || hay.includes('qga')) return 'queens-gambit';
  if (hay.includes('slav')) return 'slav';
  if (hay.includes("king's indian") || hay.includes('kings indian')) return 'kings-indian';
  if (hay.includes('london')) return 'london';
  if (hay.includes('scandinavian')) return 'scandinavian';
  if (hay.includes('alekhine')) return 'alekhine';
  if (hay.includes('pirc') || hay.includes('modern')) return 'pirc-modern';
  return '';
}
