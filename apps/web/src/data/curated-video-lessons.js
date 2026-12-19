// Curated, live-verified chess video lessons for the approved video placements.
//
// Placement decisions come from the blind placement audit:
//   - Opening dossiers (all 12 featured openings, inside "Human Lessons")
//   - Classic Endgames tab (one lesson per classic study, matched to the board)
//   - Study drills: Eval Drill, Prophylaxis, Maneuvers, Visualization
// Nothing else in the app renders a video block.
//
// Every lesson below was verified against YouTube's public oEmbed endpoint:
//   https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=<id>&format=json
// Each returned HTTP 200 with the stored real title and author_name, and the
// video is embeddable. Never add an ID here without running the same check.
// Only the 11-character video id is stored; titles and educators are real.

export const VIDEO_LESSON_PLACEMENTS = Object.freeze([
  'opening:sicilian',
  'opening:french',
  'opening:caro-kann',
  'opening:italian',
  'opening:ruy-lopez',
  'opening:queens-gambit',
  'opening:london',
  'opening:kings-indian',
  'opening:scandinavian',
  'opening:alekhine',
  'opening:slav',
  'opening:pirc-modern',
  'endgame:study-lucena',
  'endgame:study-philidor',
  'endgame:study-capablanca-rook',
  'endgame:study-pawn-breakthrough',
  'endgame:study-outside-passer',
  'endgame:study-good-knight-bad-bishop',
  'endgame:study-queen-passer',
  'endgame:study-conversion-extra-exchange',
  'drill:eval',
  'drill:prophylaxis',
  'drill:maneuvers',
  'drill:visualization'
]);

function lesson(id, title, educator, topic) {
  return {
    id,
    title: String(title).replace(/\s+/g, ' ').trim(),
    educator: String(educator).trim(),
    topic: String(topic).trim()
  };
}

const CATALOG = {
  'opening:sicilian': [
    lesson('impkeLfyyVM', 'Sicilian Defense (introduction, ideas & variations) ⎸Chess Openings', 'Hanging Pawns', 'Sicilian Defense'),
    lesson('VGP0qWscORM', 'The Alapin (c3) ⎸Sicilian Defense Theory', 'Hanging Pawns', 'Alapin Variation')
  ],
  'opening:french': [
    lesson('pig559oP5OM', 'Introduction to the French Defense ⎸Chess Openings', 'Hanging Pawns', 'French Defense'),
    lesson('plgs6rbCMjE', 'Advance Variation of the French Defense (C02) ⎸Chess Openings', 'Hanging Pawns', 'Advance Variation')
  ],
  'opening:caro-kann': [
    lesson('Jiz7KLKjLas', 'Caro-Kann Defense (introduction, main variations & ideas) ⎸Chess Openings', 'Hanging Pawns', 'Caro-Kann Defense'),
    lesson('m9uHKJ1WgbM', 'Caro-Kann Defense - Advance Variation in Depth ⎸Chess Openings', 'Hanging Pawns', 'Advance Variation')
  ],
  'opening:italian': [
    lesson('dP4qtaUAhWM', 'Italian Game | Opening Basics and Common Variations', 'Hanging Pawns', 'Italian Game'),
    lesson('4x5Y62g4UhI', 'Giuoco Piano | Italian Game Theory', 'Hanging Pawns', 'Giuoco Piano')
  ],
  'opening:ruy-lopez': [
    lesson('GFWI3gkizZg', 'Ruy Lopez - Ideas, Principles and Common Variations ⎸Chess Openings', 'Hanging Pawns', 'Ruy Lopez'),
    lesson('W72Vw-DxvA0', 'Ruy Lopez - Exchange Variation ⎸Chess Openings', 'Hanging Pawns', 'Exchange Variation')
  ],
  'opening:queens-gambit': [
    lesson('CMy65JeSShw', 'Introduction to the Queen’s Gambit Declined', 'Hanging Pawns', 'Queen’s Gambit Declined'),
    lesson('DlXXfcXcF5o', 'Introduction to the Queen\'s Gambit Accepted', 'Hanging Pawns', 'Queen’s Gambit Accepted')
  ],
  'opening:london': [
    lesson('S_OYdWbJMKM', 'Introduction to the London System', 'Hanging Pawns', 'London System'),
    lesson('8riYW7EC1lQ', 'London System against the King’s Indian setup', 'Hanging Pawns', 'vs King’s Indian Setup')
  ],
  'opening:kings-indian': [
    lesson('mND6TK5dSKQ', 'Introduction to the King’s Indian Defense', 'Hanging Pawns', 'King’s Indian Defense'),
    lesson('tVuW0PvUh9c', 'Sämisch Variation of the King\'s Indian Defense', 'Hanging Pawns', 'Sämisch Variation')
  ],
  'opening:scandinavian': [
    lesson('Wpd8jcVKcJw', 'Scandinavian Defense | Ideas, Principles and Common Variations', 'Hanging Pawns', 'Scandinavian Defense'),
    lesson('EG6UQZnlvAg', 'Scandinavian Defense Main Line', 'Hanging Pawns', 'Main Line')
  ],
  'opening:alekhine': [
    lesson('aGqrrBLcaMM', 'Alekhine Defense | Ideas, Principles and Common Variations', 'Hanging Pawns', 'Alekhine Defense'),
    lesson('n6_aF4sMXFI', 'Modern Variation of the Alekhine Defense', 'Hanging Pawns', 'Modern Variation')
  ],
  'opening:slav': [
    lesson('9RXEvHZmbZU', 'Introduction to the Slav Defense', 'Hanging Pawns', 'Slav Defense'),
    lesson('arOboSUK-m0', 'Slav Defense Theory: Main Line', 'Hanging Pawns', 'Main Line')
  ],
  'opening:pirc-modern': [
    lesson('UecuOK_miKA', 'Pirc Defense | Ideas, Principles and Common Variations', 'Hanging Pawns', 'Pirc Defense'),
    lesson('slNeLTit2J8', 'Modern Defense | Ideas, Principles and Common Variations', 'Hanging Pawns', 'Modern Defense')
  ],
  'endgame:study-lucena': [
    lesson('mQxterlZPnE', 'Chess Endgame Fundamentals: Lucena Position', 'John Bartholomew', 'Lucena Position')
  ],
  'endgame:study-philidor': [
    lesson('qftbzl1dZws', 'Philidor Position - Rook and Pawn Endgames', 'Hanging Pawns', 'Philidor Position')
  ],
  'endgame:study-capablanca-rook': [
    lesson('eC-qTmIStJE', 'Capablanca teaches Tartakower about king & rook synergy', 'ChessNetwork', 'Active King')
  ],
  'endgame:study-pawn-breakthrough': [
    lesson('gkuNIFC7XQQ', 'The Pawn Breakthrough | King & Pawn Endgames | IM Andrey Ostrovskiy', 'Chessfactor', 'Pawn Breakthrough')
  ],
  'endgame:study-outside-passer': [
    lesson('sl6DenC3zQc', 'Power of the Passed Pawn | Chess Middlegames', 'Hanging Pawns', 'Passed Pawn')
  ],
  'endgame:study-good-knight-bad-bishop': [
    lesson('NzoJmOINMKU', 'How to play with the good Knight against the bad Bishop in the Endgame | Bishop vs Knight Endgame', 'Chessfactor', 'Good Knight vs Bad Bishop')
  ],
  'endgame:study-queen-passer': [
    lesson('Ji8NjJknEjY', 'Queen vs Pawn Endgames', 'Hanging Pawns', 'Queen vs Pawn')
  ],
  'endgame:study-conversion-extra-exchange': [
    lesson('3kKXwMxHocw', 'How to convert a positional advantage · Road to GM, Game 192', 'Hanging Pawns', 'Converting an Advantage')
  ],
  'drill:eval': [
    lesson('NXsXKIMqSVE', 'How to Evaluate a Position | Chess Middlegames', 'Hanging Pawns', 'Position Evaluation'),
    lesson('HI8oS-NQp0A', 'How to evaluate Chess Positions | Principles & Key Factors | Improver Level | IM Alex Astaneh', 'Chessfactor', 'Evaluation Factors')
  ],
  'drill:prophylaxis': [
    lesson('QgMVXBDJbZg', 'Prophylaxis | Chess Middlegames', 'Hanging Pawns', 'Prophylaxis'),
    lesson('5rEqhhYYOrQ', 'How to Choose Candidate Moves | Chess Middlegames', 'Hanging Pawns', 'Candidate Moves')
  ],
  'drill:maneuvers': [
    lesson('e8vRsqXR4H4', 'Finding the best Squares for your Pieces with Maneuvering | Chess Middlegame | GM Sam Shankland', 'Chessfactor', 'Piece Maneuvering'),
    lesson('9PrGtLmfsnQ', 'Creating Strategic Plans | Chess Middlegames', 'Hanging Pawns', 'Strategic Plans')
  ],
  'drill:visualization': [
    lesson('WChrD2tXiWQ', 'How to Improve your Chess Visualization? | Chess Vision and Calculation Training | Alex Astaneh', 'Chessfactor', 'Visualization')
  ]
};

export const CURATED_VIDEO_LESSONS = Object.freeze(
  Object.fromEntries(
    Object.entries(CATALOG).map(([placement, lessons]) => [
      placement,
      Object.freeze(lessons.map((entry) => Object.freeze({ ...entry, placement })))
    ])
  )
);

const EMPTY_LESSONS = Object.freeze([]);

/** Return the curated lessons for one approved placement (stable array). */
export function lessonsForPlacement(placement) {
  return CURATED_VIDEO_LESSONS[placement] || EMPTY_LESSONS;
}

/** Public watch link used for the "Open on YouTube" / "Watch on YouTube" links. */
export function youtubeWatchUrl(videoId) {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
}

/** Privacy-enhanced embed URL mounted only after the player clicks Play Lesson. */
export function youtubeEmbedUrl(videoId) {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`;
}
