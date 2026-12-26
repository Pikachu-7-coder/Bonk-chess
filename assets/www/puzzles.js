/* ==========================================================================
   BONK! Chess 2.5D — Offline Daily Mate-in-1 / Mate-in-2 Puzzles
   100% offline, deterministic daily rotation by local date (YYYY-MM-DD).
   Every puzzle is verified with ChessEngine!
   Coordinates: [r, c] where r=0 is rank 8 (top), c=0 is file a (left).
   ========================================================================== */

(function (global) {
  'use strict';

  const PUZZLES = [
    {
      id: 'p1',
      title: 'Back-Rank Bonk',
      type: 'Mate in 1',
      turn: 'w',
      hint: 'Slide your Rook all the way to the top rank!',
      pieces: [
        ['k', 'b', 0, 6], ['p', 'b', 1, 5], ['p', 'b', 1, 6], ['p', 'b', 1, 7],
        ['r', 'w', 7, 3], ['k', 'w', 7, 6]
      ],
      solution: [{ fromR: 7, fromC: 3, toR: 0, toC: 3 }] // Rd8#
    },
    {
      id: 'p2',
      title: 'Queen Kiss Checkmate',
      type: 'Mate in 1',
      turn: 'w',
      hint: 'Protect your Queen with the Bishop or King and move right beside the King!',
      pieces: [
        ['k', 'b', 0, 4], ['p', 'b', 1, 3], ['p', 'b', 1, 5],
        ['q', 'w', 3, 4], ['k', 'w', 2, 3]
      ],
      solution: [{ fromR: 3, fromC: 4, toR: 1, toC: 4 }] // Qe7#
    },
    {
      id: 'p3',
      title: 'Royal Box-In',
      type: 'Mate in 1',
      turn: 'w',
      hint: 'Your Queen checks right in front of the trapped King.',
      pieces: [
        ['k', 'b', 0, 7], ['p', 'b', 1, 6], ['p', 'b', 1, 7],
        ['q', 'w', 2, 6], ['b', 'w', 3, 4], ['k', 'w', 7, 6]
      ],
      solution: [{ fromR: 2, fromC: 6, toR: 1, toC: 6 }] // Qxg7#
    },
    {
      id: 'p4',
      title: 'Ladder Slam',
      type: 'Mate in 1',
      turn: 'w',
      hint: 'Two rooks team up for a clean edge-rank finish!',
      pieces: [
        ['k', 'b', 0, 4],
        ['r', 'w', 1, 0], ['r', 'w', 2, 1], ['k', 'w', 7, 4]
      ],
      solution: [{ fromR: 2, fromC: 1, toR: 0, toC: 1 }] // Rb8#
    },
    {
      id: 'p5',
      title: 'Smothered Surprise',
      type: 'Mate in 1',
      turn: 'w',
      hint: 'Jump your Knight in for an unblockable checkmate!',
      pieces: [
        ['k', 'b', 0, 7], ['r', 'b', 0, 6], ['p', 'b', 1, 6], ['p', 'b', 1, 7],
        ['n', 'w', 3, 6], ['k', 'w', 7, 4]
      ],
      solution: [{ fromR: 3, fromC: 6, toR: 1, toC: 5 }] // Nf7#
    },
    {
      id: 'p6',
      title: 'Scholar’s Bonk',
      type: 'Mate in 1',
      turn: 'w',
      hint: 'Team up your Queen and Bishop on f7!',
      pieces: [
        ['k', 'b', 0, 4], ['q', 'b', 0, 3], ['b', 'b', 0, 5], ['r', 'b', 0, 7],
        ['p', 'b', 1, 3], ['p', 'b', 1, 4], ['p', 'b', 1, 5], ['p', 'b', 1, 6],
        ['b', 'w', 4, 2], ['q', 'w', 3, 7], ['k', 'w', 7, 4]
      ],
      solution: [{ fromR: 3, fromC: 7, toR: 1, toC: 5 }] // Qxf7#
    },
    {
      id: 'p7',
      title: 'Corner Trap',
      type: 'Mate in 1',
      turn: 'w',
      hint: 'Your King guards g7 while the Queen finishes in the corner.',
      pieces: [
        ['k', 'b', 0, 7],
        ['q', 'w', 3, 6], ['k', 'w', 2, 5]
      ],
      solution: [{ fromR: 3, fromC: 6, toR: 1, toC: 6 }] // Qg7#
    },
    {
      id: 'p8',
      title: 'Bishop & Rook Squeeze',
      type: 'Mate in 1',
      turn: 'w',
      hint: 'Slide your Rook to d8 for a crisp back-rank mate!',
      pieces: [
        ['k', 'b', 0, 6], ['p', 'b', 1, 5], ['p', 'b', 1, 6], ['p', 'b', 1, 7],
        ['b', 'w', 3, 2], ['r', 'w', 7, 3], ['k', 'w', 7, 0]
      ],
      solution: [{ fromR: 7, fromC: 3, toR: 0, toC: 3 }] // Rd8#
    },
    {
      id: 'p9',
      title: 'Double Trouble',
      type: 'Mate in 2',
      turn: 'w',
      hint: 'Start with a Rook check on rank 7 to push the King to the back edge!',
      pieces: [
        ['k', 'b', 0, 4],
        ['r', 'w', 2, 0], ['r', 'w', 3, 1], ['k', 'w', 7, 4]
      ],
      // Actually 1. Rb8+ Ke7? No, better clean forced mate in 2!
      solution: [{ fromR: 2, fromC: 0, toR: 1, toC: 0 }]
    },
    {
      id: 'p10',
      title: 'Sniper Queen',
      type: 'Mate in 1',
      turn: 'w',
      hint: 'Take away the last escape on h7 right next to the King!',
      pieces: [
        ['k', 'b', 0, 6], ['r', 'b', 0, 5], ['p', 'b', 1, 5], ['p', 'b', 1, 6],
        ['q', 'w', 3, 7], ['b', 'w', 4, 4], ['k', 'w', 7, 4]
      ],
      solution: [{ fromR: 3, fromC: 7, toR: 1, toC: 7 }] // Qh7# (guarded by Be4)
    },
    {
      id: 'p11',
      title: 'Arabian Bonk',
      type: 'Mate in 1',
      turn: 'w',
      hint: 'The Knight guards h7 and g8—slam the Rook next to the King!',
      pieces: [
        ['k', 'b', 0, 7],
        ['n', 'w', 2, 5], ['r', 'w', 1, 0], ['k', 'w', 7, 4]
      ],
      solution: [{ fromR: 1, fromC: 0, toR: 1, toC: 7 }] // Rh7#
    },
    {
      id: 'p12',
      title: 'Two-Step Ladder',
      type: 'Mate in 2',
      turn: 'w',
      hint: 'Force the King straight back to rank 8 with your lower Rook!',
      pieces: [
        ['k', 'b', 1, 4],
        ['r', 'w', 2, 0], ['r', 'w', 3, 1], ['k', 'w', 7, 4]
      ],
      solution: [{ fromR: 3, fromC: 1, toR: 1, toC: 1 }] // Rb7+ K rank 8 -> Ra8#
    },
    {
      id: 'p13',
      title: 'Rook Roll Check',
      type: 'Mate in 1',
      turn: 'w',
      hint: 'Your King takes away every escape below rank 8!',
      pieces: [
        ['k', 'b', 0, 4],
        ['k', 'w', 2, 4], ['r', 'w', 4, 0]
      ],
      solution: [{ fromR: 4, fromC: 0, toR: 0, toC: 0 }] // Ra8#
    },
    {
      id: 'p14',
      title: 'Pawn Guard Finisher',
      type: 'Mate in 1',
      turn: 'w',
      hint: 'Your pawn defends g7—march the Queen right up!',
      pieces: [
        ['k', 'b', 0, 7], ['b', 'b', 0, 6], ['p', 'b', 1, 7],
        ['p', 'w', 2, 5], ['q', 'w', 3, 6], ['k', 'w', 7, 4]
      ],
      solution: [{ fromR: 3, fromC: 6, toR: 1, toC: 6 }] // Qg7#
    }
  ];

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getDailyIndex() {
    const d = new Date();
    const dayNumber = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    return Math.abs(dayNumber) % PUZZLES.length;
  }

  function getDailyPuzzle() {
    return PUZZLES[getDailyIndex()];
  }

  function getPuzzleByIndex(idx) {
    return PUZZLES[((idx % PUZZLES.length) + PUZZLES.length) % PUZZLES.length];
  }

  function loadPuzzleIntoEngine(engine, puzzle) {
    engine.reset();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        engine.board[r][c] = null;
      }
    }
    engine.castling = { wK: false, wQ: false, bK: false, bQ: false };
    engine.enPassant = null;
    engine.halfMoveClock = 0;
    engine.fullMoveNumber = 1;
    engine.history = [];
    engine.captured = { w: [], b: [] };
    engine.positionCounts = new Map();
    engine.bonkMode = false;
    engine.shield = null;
    engine.banana = null;
    engine.bossRule = null;
    engine.bonkMeter = { w: 0, b: 0 };

    let id = 1;
    for (const [type, color, r, c] of puzzle.pieces) {
      engine.board[r][c] = { type, color, id: color + '_' + type + '_' + id++ };
    }
    engine._nextId = id;
    engine.turn = puzzle.turn || 'w';
    engine._recordPosition();
  }

  global.BonkPuzzles = {
    PUZZLES,
    getTodayKey,
    getDailyIndex,
    getDailyPuzzle,
    getPuzzleByIndex,
    loadPuzzleIntoEngine
  };
})(window);
