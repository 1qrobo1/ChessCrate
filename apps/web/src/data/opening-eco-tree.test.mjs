import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPORTED_ECO_SLUGS,
  findEcoSlugForCourse,
  getOpeningEcoCatalog,
  hydrateEcoVariation,
} from './opening-eco-tree.js';
import { CURATED_OPENING_COURSES } from './training-presets.js';

test('all 12 opening families expose their full documented CC0 ECO variation catalog', () => {
  assert.equal(SUPPORTED_ECO_SLUGS.length, 12);
  let totalLines = 0;
  for (const slug of SUPPORTED_ECO_SLUGS) {
    const catalog = getOpeningEcoCatalog(slug);
    assert.ok(catalog.total >= 20, `${slug} expected >=20 ECO lines, got ${catalog.total}`);
    assert.ok(catalog.groups.length >= 2, `${slug} expected >=2 sub-families`);
    totalLines += catalog.total;
  }
  const sicilian = getOpeningEcoCatalog('sicilian');
  assert.ok(sicilian.total >= 380, `Sicilian expected >=380 documented variations, got ${sicilian.total}`);
  assert.ok(sicilian.groups.some((g) => /Najdorf/i.test(g.name)), 'Sicilian must include Najdorf family');
  assert.ok(sicilian.groups.some((g) => /Dragon/i.test(g.name)), 'Sicilian must include Dragon family');
  assert.ok(sicilian.groups.some((g) => /Scheveningen/i.test(g.name)), 'Sicilian must include Scheveningen family');
  assert.ok(sicilian.groups.some((g) => /Alapin/i.test(g.name)), 'Sicilian must include Alapin family');
  assert.ok(sicilian.groups.some((g) => /Richter-Rauzer/i.test(g.name)), 'Sicilian must include Richter-Rauzer family');
  assert.ok(sicilian.groups.some((g) => /Closed/i.test(g.name)), 'Sicilian must include Closed family');
  assert.ok(totalLines >= 1800, `Expected >=1800 total documented opening variations across 12 families, got ${totalLines}`);
});

test('every variation in Sicilian, French, Ruy Lopez, and Italian hydrates legally with annotated ideas on every move', () => {
  const sampleSlugs = ['sicilian', 'french', 'ruy-lopez', 'italian', 'queens-gambit'];
  for (const slug of sampleSlugs) {
    const catalog = getOpeningEcoCatalog(slug);
    for (const line of catalog.lines) {
      const hydrated = hydrateEcoVariation(line);
      assert.ok(hydrated && hydrated.moves.length >= 1, `${slug}/${line.id} failed to hydrate`);
      for (const mv of hydrated.moves) {
        assert.ok(mv.headline && mv.headline.trim().length >= 4, `Missing headline in ${slug}/${line.id} (${mv.san})`);
        assert.ok(mv.explanation && mv.explanation.trim().length >= 18, `Thin explanation in ${slug}/${line.id} (${mv.san}): ${mv.explanation}`);
      }
    }
  }
});

test('guided courses map accurately to their full ECO variation family', () => {
  const najdorf = CURATED_OPENING_COURSES.find((c) => c.id === 'course-sicilian-najdorf');
  assert.equal(findEcoSlugForCourse(najdorf), 'sicilian');
  const french = CURATED_OPENING_COURSES.find((c) => c.id === 'course-french-defense');
  assert.equal(findEcoSlugForCourse(french), 'french');
  const ruy = CURATED_OPENING_COURSES.find((c) => /ruy lopez/i.test(c.name));
  assert.equal(findEcoSlugForCourse(ruy), 'ruy-lopez');
});
