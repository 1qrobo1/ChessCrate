import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import {
  FEATURED_OPENINGS,
  OPENING_COLOR_OPTIONS,
  OPENING_STYLE_OPTIONS,
  STRATEGY_OVERLAY_TYPES,
  filterFeaturedOpenings,
  getFeaturedOpening,
  openingMatchesEco,
  openingPgnToMoves,
  relatedOpenings
} from './openings-guide.js';

const SQUARE_RE = /^[a-h][1-8]$/;
const EXPECTED_SLUGS = [
  'sicilian', 'french', 'caro-kann', 'italian', 'ruy-lopez', 'queens-gambit',
  'london', 'kings-indian', 'scandinavian', 'alekhine', 'slav', 'pirc-modern'
];

function playUci(chess, uci) {
  return chess.move({
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    ...(uci[4] ? { promotion: uci[4] } : {})
  });
}

test('featured opening directory contains the 12 major openings with filter metadata', () => {
  assert.equal(FEATURED_OPENINGS.length, 12);
  assert.deepEqual(FEATURED_OPENINGS.map((opening) => opening.slug), EXPECTED_SLUGS);
  assert.deepEqual(OPENING_STYLE_OPTIONS, ['Solid', 'Sharp', 'Strategic', 'Hypermodern', 'Gambit']);
  assert.deepEqual(OPENING_COLOR_OPTIONS.map((option) => option.id), ['all', 'white', 'black']);
  assert.deepEqual(STRATEGY_OVERLAY_TYPES.map((overlay) => overlay.id), ['white', 'black', 'key']);
  for (const opening of FEATURED_OPENINGS) {
    assert.ok(opening.name && opening.startingMoves && opening.ecoRange, `${opening.slug} metadata`);
    assert.ok(['white', 'black'].includes(opening.color), `${opening.slug} color`);
    assert.ok(opening.styles.length > 0, `${opening.slug} styles`);
    assert.ok(opening.styles.every((style) => OPENING_STYLE_OPTIONS.includes(style)), `${opening.slug} valid styles`);
    assert.ok(opening.goodFor.length > 0, `${opening.slug} goodFor`);
    assert.ok(opening.notablePlayers.length > 0, `${opening.slug} notablePlayers`);
    assert.ok(opening.variationCount > 0, `${opening.slug} variationCount`);
    assert.ok(opening.variations.length >= 4, `${opening.slug} variations`);
    assert.ok(opening.traps.length >= 2, `${opening.slug} traps`);
    assert.ok(opening.modelGames.length >= 2, `${opening.slug} model games`);
    assert.equal(getFeaturedOpening(opening.slug), opening);
  }
  assert.equal(getFeaturedOpening('missing-opening'), null);
});

test('every featured variation replays legally from the standard start position', () => {
  for (const opening of FEATURED_OPENINGS) {
    for (const variation of opening.variations) {
      assert.ok(variation.name && variation.eco && variation.lineSan, `${opening.slug}/${variation.id} metadata`);
      assert.ok(variation.movesUci.length >= 3, `${opening.slug}/${variation.id} too short`);
      const chess = new Chess();
      for (const uci of variation.movesUci) {
        const played = playUci(chess, uci);
        assert.ok(played, `Illegal variation move ${uci} in ${opening.slug}/${variation.id}`);
      }
      assert.equal(chess.fen(), variation.finalFen, `${opening.slug}/${variation.id} final FEN`);
      assert.equal(variation.positions.length, variation.movesUci.length + 1);
      assert.equal(variation.positions[0], new Chess().fen());
      assert.equal(variation.positions[variation.positions.length - 1], variation.finalFen);
    }
  }
});

test('every trap line is legal and ends in checkmate or a concrete material win', () => {
  for (const opening of FEATURED_OPENINGS) {
    for (const trap of opening.traps) {
      assert.ok(trap.title && trap.lesson, `${opening.slug}/${trap.id} text`);
      assert.ok(trap.lesson.length <= 240, `${opening.slug}/${trap.id} lesson should stay concise`);
      assert.ok(['w', 'b'].includes(trap.winningSide), `${opening.slug}/${trap.id} winningSide`);
      const chess = new Chess();
      for (const uci of trap.movesUci) {
        const played = playUci(chess, uci);
        assert.ok(played, `Illegal trap move ${uci} in ${opening.slug}/${trap.id}`);
      }
      assert.equal(chess.fen(), trap.finalFen, `${opening.slug}/${trap.id} final FEN`);
      assert.equal(chess.isCheckmate(), trap.isCheckmate, `${opening.slug}/${trap.id} checkmate flag`);
      assert.ok(
        trap.isCheckmate || trap.materialGain >= 2,
        `${opening.slug}/${trap.id} must end in mate or win at least 2 points of material (gain=${trap.materialGain})`
      );
    }
  }
});

test('every model game PGN parses legally and carries real metadata', () => {
  for (const opening of FEATURED_OPENINGS) {
    for (const game of opening.modelGames) {
      assert.ok(game.id && game.white && game.black && game.event && game.year && game.result, `${opening.slug}/${game.id} metadata`);
      assert.ok(game.pgn.includes('[White ') && game.pgn.includes('[Black '), `${opening.slug}/${game.id} PGN headers`);
      const parsed = openingPgnToMoves(game.pgn);
      assert.ok(parsed, `${opening.slug}/${game.id} PGN must parse`);
      assert.ok(parsed.moves.length >= 20, `${opening.slug}/${game.id} too short (${parsed.moves.length} plies)`);
      const chess = new Chess();
      chess.loadPgn(game.pgn);
      assert.equal(chess.history().length, parsed.moves.length, `${opening.slug}/${game.id} replay length`);
    }
  }
});

test('strategy overlays use real board coordinates and legal pawn-break geometry', () => {
  for (const opening of FEATURED_OPENINGS) {
    const strategy = opening.strategy;
    assert.ok(strategy?.strategyFen, `${opening.slug} strategyFen`);
    const chess = new Chess(strategy.strategyFen);
    const checkBreaks = (breaks, color) => {
      assert.ok(Array.isArray(breaks) && breaks.length > 0, `${opening.slug} ${color} breaks`);
      for (const item of breaks) {
        assert.match(item.from, SQUARE_RE, `${opening.slug} ${color} from square`);
        assert.match(item.to, SQUARE_RE, `${opening.slug} ${color} to square`);
        const piece = chess.get(item.from);
        assert.ok(piece && piece.type === 'p' && piece.color === color, `${opening.slug} ${color} break origin ${item.from} must hold a ${color} pawn`);
        const fromFile = item.from.charCodeAt(0) - 97;
        const toFile = item.to.charCodeAt(0) - 97;
        const fromRank = Number(item.from[1]);
        const toRank = Number(item.to[1]);
        const direction = color === 'w' ? 1 : -1;
        const rankDelta = (toRank - fromRank) * direction;
        assert.ok(rankDelta === 1 || rankDelta === 2, `${opening.slug} ${color} break ${item.from}-${item.to} rank step`);
        assert.equal(Math.abs(toFile - fromFile) <= 1, true, `${opening.slug} ${color} break ${item.from}-${item.to} file step`);
        if (rankDelta === 2) {
          assert.equal(toFile, fromFile, `${opening.slug} ${color} double push ${item.from}-${item.to} stays on file`);
          assert.equal(fromRank, color === 'w' ? 2 : 7, `${opening.slug} ${color} double push ${item.from}-${item.to} starts on home rank`);
          const middle = chess.get(`${item.from[0]}${fromRank + direction}`);
          assert.equal(middle, undefined, `${opening.slug} ${color} double push ${item.from}-${item.to} path must be clear`);
        }
        const destination = chess.get(item.to);
        assert.ok(!destination || (Math.abs(toFile - fromFile) === 1 && destination.color !== color), `${opening.slug} ${color} break ${item.from}-${item.to} destination must be empty or an enemy capture`);
      }
    };
    checkBreaks(strategy.whitePawnBreaks, 'w');
    checkBreaks(strategy.blackPawnBreaks, 'b');
    assert.ok(Array.isArray(strategy.keySquares) && strategy.keySquares.length > 0, `${opening.slug} keySquares`);
    for (const square of strategy.keySquares) assert.match(square, SQUARE_RE, `${opening.slug} key square ${square}`);
    for (const arrow of strategy.keyArrows) {
      assert.match(arrow.from, SQUARE_RE, `${opening.slug} key arrow from`);
      assert.match(arrow.to, SQUARE_RE, `${opening.slug} key arrow to`);
      assert.notEqual(arrow.from, arrow.to, `${opening.slug} key arrow must span two squares`);
    }
  }
});

test('directory filters, related openings, and ECO matching work deterministically', () => {
  const blackSharp = filterFeaturedOpenings({ color: 'black', style: 'Sharp' });
  assert.ok(blackSharp.length > 0);
  assert.ok(blackSharp.every((opening) => opening.color === 'black' && opening.styles.includes('Sharp')));
  assert.ok(filterFeaturedOpenings({ color: 'white' }).every((opening) => opening.color === 'white'));
  assert.ok(filterFeaturedOpenings({ style: 'Hypermodern' }).every((opening) => opening.styles.includes('Hypermodern')));
  assert.deepEqual(filterFeaturedOpenings({ query: 'caro-kann' }).map((opening) => opening.slug), ['caro-kann']);
  assert.ok(filterFeaturedOpenings({ query: 'B90' }).some((opening) => opening.slug === 'sicilian'));
  assert.ok(filterFeaturedOpenings({ query: 'zzzz-no-match' }).length === 0);

  for (const opening of FEATURED_OPENINGS) {
    const related = relatedOpenings(opening.slug);
    assert.ok(related.length >= 3 && related.length <= 4, `${opening.slug} related count`);
    assert.ok(related.every((item) => item.slug !== opening.slug), `${opening.slug} related excludes self`);
    assert.ok(related.every((item) => item.variationPreview), `${opening.slug} related preview`);
  }

  const alekhine = getFeaturedOpening('alekhine');
  assert.equal(openingMatchesEco(alekhine, 'B04'), true);
  assert.equal(openingMatchesEco(alekhine, 'B20'), false);
  assert.equal(openingMatchesEco(alekhine, '', 'Alekhine Defense: Modern'), true);
  assert.equal(openingMatchesEco(alekhine, '', 'Caro-Kann Defense'), false);
});
