// Endgame Trainer & Conversion pools sourced from the Lichess CC0 puzzle
// database. Positions, solutions and puzzle/game ids are listed in
// human-cc0-pools.js. No synthetic FENs or unverified notes live here.

export const ENDGAME_CATEGORIES = Object.freeze([
  { id: 'all', label: 'All Endgames' },
  { id: 'pawn', label: 'Pawn & Opposition' },
  { id: 'rook', label: 'Rook Endgames' },
  { id: 'minor', label: 'Bishop & Knight' },
  { id: 'queen', label: 'Queen & Promotion' }
]);

export { ENDGAME_TRAINER_BANK, STARTER_CONVERSION_SET } from './human-cc0-pools.js';
