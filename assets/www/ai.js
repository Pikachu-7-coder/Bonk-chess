/* ==========================================================================
   Cartoon Comedy Chess 2.5D — Endless Level Generator & Scaling Chess AI
   - Endless Level 1..∞ with escalating cartoon opponents, bosses, & biomes
   - Smoothly scaling Alpha-Beta AI with piece-square tables, move ordering,
     quiescence capture search, and safe non-blocking time budget
   ========================================================================== */

(function (global) {
  'use strict';

  const PIECE_VALUES = {
    p: 100,
    n: 320,
    b: 335,
    r: 500,
    q: 910,
    k: 20000
  };

  // Piece-square tables from WHITE's perspective (row 0 = rank 8, row 7 = rank 1)
  const PST = {
    p: [
      [0,  0,  0,  0,  0,  0,  0,  0],
      [50, 50, 50, 50, 50, 50, 50, 50],
      [12, 12, 22, 34, 34, 22, 12, 12],
      [6,  6, 12, 28, 28, 12,  6,  6],
      [2,  2,  6, 22, 22,  6,  2,  2],
      [4, -4,-10,  0,  0,-10, -4,  4],
      [6, 10, 10,-20,-20, 10, 10,  6],
      [0,  0,  0,  0,  0,  0,  0,  0]
    ],
    n: [
      [-50,-40,-30,-30,-30,-30,-40,-50],
      [-40,-20,  0,  5,  5,  0,-20,-40],
      [-30,  5, 14, 18, 18, 14,  5,-30],
      [-30,  5, 18, 24, 24, 18,  5,-30],
      [-30,  5, 18, 24, 24, 18,  5,-30],
      [-30,  5, 14, 18, 18, 14,  5,-30],
      [-40,-20,  0,  5,  5,  0,-20,-40],
      [-50,-40,-30,-30,-30,-30,-40,-50]
    ],
    b: [
      [-20,-10,-10,-10,-10,-10,-10,-20],
      [-10,  2,  0,  0,  0,  0,  2,-10],
      [-10,  4,  8, 12, 12,  8,  4,-10],
      [-10,  2, 12, 14, 14, 12,  2,-10],
      [-10,  6, 10, 14, 14, 10,  6,-10],
      [-10, 10, 10, 10, 10, 10, 10,-10],
      [-10,  6,  0,  0,  0,  0,  6,-10],
      [-20,-10,-10,-10,-10,-10,-10,-20]
    ],
    r: [
      [0,  0,  2,  4,  4,  2,  0,  0],
      [6, 12, 12, 12, 12, 12, 12,  6],
      [-4,  0,  0,  0,  0,  0,  0, -4],
      [-4,  0,  0,  0,  0,  0,  0, -4],
      [-4,  0,  0,  0,  0,  0,  0, -4],
      [-4,  0,  0,  0,  0,  0,  0, -4],
      [-4,  0,  0,  0,  0,  0,  0, -4],
      [0,  0,  2,  8,  8,  2,  0,  0]
    ],
    q: [
      [-20,-10,-10, -5, -5,-10,-10,-20],
      [-10,  0,  0,  0,  0,  0,  0,-10],
      [-10,  0,  6,  6,  6,  6,  0,-10],
      [-5,   0,  6,  8,  8,  6,  0, -5],
      [0,    0,  6,  8,  8,  6,  0, -5],
      [-10,  5,  6,  6,  6,  6,  0,-10],
      [-10,  0,  5,  0,  0,  0,  0,-10],
      [-20,-10,-10, -5, -5,-10,-10,-20]
    ],
    kMid: [
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-20,-30,-30,-40,-40,-30,-30,-20],
      [-10,-20,-20,-20,-20,-20,-20,-10],
      [20,  20,  0,  0,  0,  0, 20, 20],
      [20,  32, 10,  0,  0, 10, 32, 20]
    ],
    kEnd: [
      [-50,-40,-30,-20,-20,-30,-40,-50],
      [-30,-20,-10,  0,  0,-10,-20,-30],
      [-30,-10, 20, 30, 30, 20,-10,-30],
      [-30,-10, 30, 40, 40, 30,-10,-30],
      [-30,-10, 30, 40, 40, 30,-10,-30],
      [-30,-10, 20, 30, 30, 20,-10,-30],
      [-30,-30,  0,  0,  0,  0,-30,-30],
      [-50,-30,-30,-30,-30,-30,-30,-50]
    ]
  };

  // 7 Vibrant 2.5D Cartoon Biomes that cycle endlessly as levels advance
  const BIOMES = [
    { id: 'meadow',  name: 'Sunny Meadow',    track: 0, emoji: '🌼' },
    { id: 'candy',   name: 'Candy Carnival',  track: 2, emoji: '🍭' },
    { id: 'desert',  name: 'Golden Oasis',    track: 1, emoji: '🏜️' },
    { id: 'arctic',  name: 'Chilly Peaks',    track: 2, emoji: '❄️' },
    { id: 'castle',  name: 'Cheeky Castle',   track: 1, emoji: '🏰' },
    { id: 'volcano', name: 'Lava Fiesta',     track: 3, emoji: '🌋' },
    { id: 'cosmic',  name: 'Cosmic Circus',   track: 3, emoji: '🚀' }
  ];

  const OPPONENT_TITLES = [
    'Sir', 'Lady', 'Baron', 'Captain', 'Professor', 'Count',
    'Duchess', 'Chef', 'Wizard', 'General', 'Dr.', 'Duke',
    'Turbo', 'Mega', 'Ultra', 'Grandmaster'
  ];

  const OPPONENT_NAMES = [
    'Doofus', 'Giggles', 'Waffle', 'Bonkers', 'Pickle', 'Bloop',
    'Sprocket', 'Noodle', 'Snicker', 'Biscuit', 'Honk', 'Zap',
    'Boing', 'Muffin', 'Zigzag', 'Taco', 'Quack', 'Pudding',
    'Kazoo', 'Bumble', 'Squish', 'Pretzel', 'Cackle', 'Dizzy',
    'Kaboom', 'Jellybean', 'Fiddlesticks'
  ];

  const OPPONENT_AVATARS = [
    '🤡', '🐸', '🦊', '🐵', '🐼', '🦁', '🐙', '🦄',
    '🐲', '🤖', '👻', '🧙', '🦖', '🐧', '🐻', '👑'
  ];

  const BOSS_QUIPS = [
    'Mwahaha! My rubber chicken demands victory!',
    'Prepare for maximum BONK-age!',
    'I studied chess on the back of a cereal box!',
    'No mercy! Only pies and checkmates!',
    'Witness my ultra-secret sideways sneeze gambit!'
  ];

  const NORMAL_QUIPS = [
    'Ooh, shiny horsey! Let’s play!',
    'I promise I won’t eat your pawns!',
    'Wait… which one is the bumpy tower?',
    'Let’s have a delightfully goofy duel!',
    'Watch out, my bishop had three coffees!',
    'I totally meant to do that… maybe!',
    'Ready to get bonked with friendship?'
  ];

  function seededRand(seed) {
    let x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  function getLevelConfig(level) {
    const lvl = Math.max(1, Math.floor(level));
    const isBoss = lvl % 5 === 0;
    const biome = BIOMES[Math.floor((lvl - 1) / 1) % BIOMES.length];

    // Pick deterministic funny opponent per level
    const tIdx = Math.min(OPPONENT_TITLES.length - 1, Math.floor(seededRand(lvl * 3) * 10) + Math.floor(lvl / 4));
    const nIdx = Math.floor(seededRand(lvl * 7 + 1) * OPPONENT_NAMES.length);
    const aIdx = Math.floor(seededRand(lvl * 13 + 5) * OPPONENT_AVATARS.length);

    let title = OPPONENT_TITLES[tIdx % OPPONENT_TITLES.length];
    if (isBoss) title = lvl >= 20 ? 'Supreme Boss' : 'Boss';
    const name = `${title} ${OPPONENT_NAMES[nIdx]}${lvl > 27 ? ' ' + (Math.floor((lvl - 1) / 27) + 1) : ''}`;
    const avatar = isBoss ? (lvl % 10 === 0 ? '👑' : '🐲') : OPPONENT_AVATARS[aIdx];

    // Smooth endless difficulty curve (Levels 1 -> ∞) — tuned for SNAPPY turns!
    let depth = 1;
    let randomness = 0; // centipawns of jitter added to move eval
    let blunderChance = 0; // chance to pick a silly random legal move
    let useQuiescence = false;
    let timeBudgetMs = 95;
    let tier = 'Silly Rookie';
    let rating = 400 + (lvl - 1) * 85;

    if (lvl === 1) {
      depth = 1; randomness = 220; blunderChance = 0.42; timeBudgetMs = 60; tier = 'Silly Rookie';
    } else if (lvl === 2) {
      depth = 1; randomness = 150; blunderChance = 0.26; timeBudgetMs = 70; tier = 'Goofy Learner';
    } else if (lvl === 3) {
      depth = 1; randomness = 100; blunderChance = 0.14; timeBudgetMs = 80; tier = 'Cheeky Novice';
    } else if (lvl <= 5) {
      depth = 2; randomness = 80 - (lvl - 4) * 18; blunderChance = isBoss ? 0.04 : 0.1; timeBudgetMs = 110; tier = isBoss ? 'Castle Boss' : 'Playful Squire';
    } else if (lvl <= 9) {
      depth = 2; randomness = 48 - (lvl - 6) * 8; blunderChance = 0.03; useQuiescence = lvl >= 8; timeBudgetMs = 140; tier = 'Witty Knight';
    } else if (lvl <= 15) {
      depth = 3; randomness = Math.max(8, 30 - (lvl - 10) * 4); blunderChance = 0; useQuiescence = true; timeBudgetMs = 185; tier = isBoss ? 'Grand Boss' : 'Crafty Bishop';
    } else if (lvl <= 25) {
      depth = 3; randomness = Math.max(3, 12 - Math.floor((lvl - 16) / 2)); blunderChance = 0; useQuiescence = true; timeBudgetMs = 220; tier = isBoss ? 'Mega Boss' : 'Sharp Tactician';
    } else {
      depth = isBoss ? 4 : 3;
      randomness = Math.max(0, 6 - Math.floor((lvl - 26) / 10));
      blunderChance = 0;
      useQuiescence = true;
      timeBudgetMs = isBoss ? 260 : 220;
      tier = isBoss ? 'Endless Overlord' : 'Cartoon Master';
    }

    const quips = isBoss ? BOSS_QUIPS : NORMAL_QUIPS;
    const quip = quips[lvl % quips.length];

    return {
      level: lvl,
      isBoss,
      name,
      avatar,
      biome,
      track: biome.track,
      tier,
      rating: Math.min(2850, rating + (isBoss ? 120 : 0)),
      depth,
      randomness,
      blunderChance,
      useQuiescence,
      timeBudgetMs,
      quip,
      rewardBase: 100 + lvl * 25 + (isBoss ? 150 : 0)
    };
  }

  function isEndgame(engine) {
    let queens = 0;
    let minors = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = engine.board[r][c];
        if (!p) continue;
        if (p.type === 'q') queens++;
        else if (p.type === 'n' || p.type === 'b' || p.type === 'r') minors++;
      }
    }
    return queens === 0 || (queens <= 2 && minors <= 2);
  }

  function evaluateBoard(engine, perspectiveColor) {
    const endgame = isEndgame(engine);
    let score = 0;
    let wBishops = 0;
    let bBishops = 0;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = engine.board[r][c];
        if (!p) continue;
        const val = PIECE_VALUES[p.type];
        const table = p.type === 'k' ? (endgame ? PST.kEnd : PST.kMid) : PST[p.type];
        const pstRow = p.color === 'w' ? r : 7 - r;
        const total = val + table[pstRow][c];
        if (p.color === 'w') {
          score += total;
          if (p.type === 'b') wBishops++;
        } else {
          score -= total;
          if (p.type === 'b') bBishops++;
        }
      }
    }

    if (wBishops >= 2) score += 28;
    if (bBishops >= 2) score -= 28;

    return perspectiveColor === 'w' ? score : -score;
  }

  function scoreMoveForOrder(move) {
    let s = 0;
    if (move.capture) {
      s += 10 * PIECE_VALUES[move.capture.type] - PIECE_VALUES[move.piece.type] + 1000;
    }
    if (move.promotion) s += PIECE_VALUES[move.promotion] + 900;
    if (move.isCastle) s += 160;
    // Slight center bonus
    const centerDist = Math.abs(move.toR - 3.5) + Math.abs(move.toC - 3.5);
    s += (7 - centerDist) * 4;
    return s;
  }

  function orderMoves(moves) {
    return moves.sort((a, b) => scoreMoveForOrder(b) - scoreMoveForOrder(a));
  }

  function quiescence(engine, alpha, beta, color, deadline, qDepth) {
    if (qDepth <= 0 || performance.now() > deadline) {
      return evaluateBoard(engine, color);
    }

    const standPat = evaluateBoard(engine, color);
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;

    const all = engine.getAllLegalMoves(color);
    const tactical = all.filter(m => m.capture || m.promotion);
    orderMoves(tactical);

    const opp = color === 'w' ? 'b' : 'w';
    for (let i = 0; i < tactical.length; i++) {
      if ((i & 3) === 0 && performance.now() > deadline) break;
      const tok = engine.makeMoveSearch(tactical[i]);
      const val = -quiescence(engine, -beta, -alpha, opp, deadline, qDepth - 1);
      engine.undoSearch(tok);

      if (val >= beta) return beta;
      if (val > alpha) alpha = val;
    }
    return alpha;
  }

  function negamax(engine, depth, alpha, beta, color, deadline, useQ) {
    if (performance.now() > deadline) {
      return evaluateBoard(engine, color);
    }

    const moves = engine.getAllLegalMoves(color);
    if (moves.length === 0) {
      if (engine.isInCheck(color)) {
        return -90000 - depth * 100; // prefer faster mates
      }
      return 0; // stalemate
    }

    if (depth === 0) {
      return useQ ? quiescence(engine, alpha, beta, color, deadline, 1) : evaluateBoard(engine, color);
    }

    orderMoves(moves);
    const opp = color === 'w' ? 'b' : 'w';
    let best = -Infinity;

    for (let i = 0; i < moves.length; i++) {
      const tok = engine.makeMoveSearch(moves[i]);
      const val = -negamax(engine, depth - 1, -beta, -alpha, opp, deadline, useQ);
      engine.undoSearch(tok);

      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (alpha >= beta) break;
    }
    return best;
  }

  function chooseBestMove(engine, levelConfig) {
    const color = engine.turn;
    const moves = engine.getAllLegalMoves(color);
    if (moves.length === 0) return null;
    if (moves.length === 1) return moves[0];

    // Fun silly blunder on early levels
    if (levelConfig.blunderChance > 0 && Math.random() < levelConfig.blunderChance) {
      // Slightly prefer captures even when being silly so gameplay stays lively
      const caps = moves.filter(m => m.capture);
      if (caps.length > 0 && Math.random() < 0.55) {
        return caps[Math.floor(Math.random() * caps.length)];
      }
      return moves[Math.floor(Math.random() * moves.length)];
    }

    const deadline = performance.now() + (levelConfig.timeBudgetMs || 380);
    const maxDepth = Math.max(1, Math.min(4, levelConfig.depth || 2));
    const useQ = !!levelConfig.useQuiescence;
    const jitter = levelConfig.randomness || 0;
    const opp = color === 'w' ? 'b' : 'w';

    orderMoves(moves);

    let bestMove = moves[0];
    let scored = [];

    for (let d = 1; d <= maxDepth; d++) {
      if (d > 1 && performance.now() > deadline - 40) break;
      const currentScores = [];
      let aborted = false;

      for (let i = 0; i < moves.length; i++) {
        if (d > 1 && performance.now() > deadline) {
          aborted = true;
          break;
        }
        const m = moves[i];
        const snap = engine.makeMove(m, false);
        let val;
        // Avoid instant threefold repetition unless losing badly
        const rep = (engine.positionCounts.get(snap.posKey) || 0) >= 3;
        if (rep) {
          val = -15;
        } else {
          val = -negamax(engine, d - 1, -100000, 100000, opp, deadline, useQ);
        }
        engine.undoFast(snap);
        currentScores.push({ move: m, score: val });
      }

      if (!aborted && currentScores.length === moves.length) {
        scored = currentScores;
        scored.sort((a, b) => b.score - a.score);
        bestMove = scored[0].move;
        // Update move order for next deeper iteration
        for (let i = 0; i < scored.length; i++) moves[i] = scored[i].move;
        if (scored[0].score > 80000) break; // Forced mate found!
      }
    }

    if (scored.length > 0 && jitter > 0) {
      // Pick among moves close to best with comical noise
      const bestScore = scored[0].score;
      const candidates = scored.map(entry => ({
        move: entry.move,
        noisy: entry.score + (Math.random() - 0.5) * jitter * 2
      }));
      candidates.sort((a, b) => b.noisy - a.noisy);
      // Avoid hanging a forced mate if best is huge
      if (bestScore > 80000) return bestMove;
      return candidates[0].move;
    }

    return bestMove;
  }

  function getHintMove(engine) {
    return chooseBestMove(engine, {
      depth: 2,
      randomness: 0,
      blunderChance: 0,
      useQuiescence: true,
      timeBudgetMs: 140
    });
  }

  // Smart, fair AI power chooser for Bonk Battle mode (when bonkMeter >= 100)
  function chooseBonkPower(engine) {
    if (!engine.bonkMode || engine.bonkMeter[engine.turn] < 100) return null;
    const color = engine.turn;
    const opp = color === 'w' ? 'b' : 'w';

    // 1. If a high-value piece (Q/R/B/N) is currently attacked, Shield it!
    const shieldTargets = engine.getValidShieldTargets(color);
    const endangered = shieldTargets
      .filter(t => engine.isSquareAttacked(t.r, t.c, opp))
      .sort((a, b) => PIECE_VALUES[b.piece.type] - PIECE_VALUES[a.piece.type]);
    if (endangered.length > 0 && PIECE_VALUES[endangered[0].piece.type] >= 300) {
      return { type: 'shield', r: endangered[0].r, c: endangered[0].c };
    }

    // 2. If a pawn can execute a Hop move safely, sometimes do it for fun!
    const hops = engine.getValidHopMoves(color);
    if (hops.length > 0 && Math.random() < 0.45) {
      return { type: 'hop', move: hops[0] };
    }

    // 3. Otherwise drop a Banana Peel on a useful central empty square!
    const bananaSquares = engine.getValidBananaTargets(color)
      .filter(sq => sq.r >= 2 && sq.r <= 5 && sq.c >= 2 && sq.c <= 5);
    if (bananaSquares.length > 0) {
      const pickSq = bananaSquares[Math.floor(Math.random() * bananaSquares.length)];
      return { type: 'banana', r: pickSq.r, c: pickSq.c };
    }

    // 4. Fallback shield strongest piece
    if (shieldTargets.length > 0) {
      shieldTargets.sort((a, b) => PIECE_VALUES[b.piece.type] - PIECE_VALUES[a.piece.type]);
      return { type: 'shield', r: shieldTargets[0].r, c: shieldTargets[0].c };
    }
    return null;
  }

  global.ChessAI = {
    BIOMES,
    PIECE_VALUES,
    getLevelConfig,
    chooseBestMove,
    chooseBonkPower,
    getHintMove,
    evaluateBoard
  };
})(window);
