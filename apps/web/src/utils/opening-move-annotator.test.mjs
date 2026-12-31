import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { CURATED_MOVE_NOTES, annotateOpeningMoves } from './opening-move-annotator.js';

test('Caro-Kann Classical curated note matches sanPath without move-number prefix', () => {
  const key = 'e4 c6 d4 d5 Nc3 dxe4 Nxe4';
  assert.ok(CURATED_MOVE_NOTES.has(key), `expected curated key "${key}"`);
  assert.equal(CURATED_MOVE_NOTES.has('e4 c6 d4 d5 Nc3 dxe4 4. Nxe4'), false);

  const chess = new Chess();
  const moves = ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4'].map((san) => {
    const fenBefore = chess.fen();
    const mv = chess.move(san);
    return {
      san: mv.san,
      uci: `${mv.from}${mv.to}`,
      color: mv.color,
      piece: mv.piece,
      from: mv.from,
      to: mv.to,
      captured: mv.captured || '',
      fenBefore,
      fenAfter: chess.fen()
    };
  });
  const annotated = annotateOpeningMoves(moves, { variationName: 'Classical Caro-Kann', ecoCode: 'B18' });
  const last = annotated[annotated.length - 1];
  assert.equal(last.curated, true);
  assert.equal(last.headline, 'Classical Caro-Kann');
});

test('CURATED_MOVE_NOTES contains zero keys with move numbers or unmatchable SAN tokens', () => {
  const offenders = [];
  for (const key of CURATED_MOVE_NOTES.keys()) {
    if (/\d+\./.test(key)) {
      offenders.push(`move-number prefix in "${key}"`);
      continue;
    }
    const chess = new Chess();
    for (const token of key.split(' ')) {
      try {
        const played = chess.move(token);
        if (!played) {
          offenders.push(`illegal token "${token}" in "${key}"`);
          break;
        }
      } catch (_error) {
        offenders.push(`invalid token "${token}" in "${key}"`);
        break;
      }
    }
  }
  assert.deepEqual(offenders, []);
});
