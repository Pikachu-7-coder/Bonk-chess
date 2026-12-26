/* ==========================================================================
   Cartoon Comedy Chess 2.5D — Complete Chess Rules Engine
   Pure JS, zero dependencies. Supports:
   - Full legal move generation (all 6 pieces)
   - Castling (kingside & queenside, all safety checks)
   - En passant capture
   - Pawn promotion (q, r, b, n)
   - Check, checkmate, stalemate detection
   - Insufficient material, 50-move rule, threefold repetition
   - Full undo snapshot history
   ========================================================================== */

(function (global) {
  'use strict';

  const WHITE = 'w';
  const BLACK = 'b';
  const PIECE_TYPES = ['p', 'n', 'b', 'r', 'q', 'k'];
  const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  const PIECE_NAMES = {
    p: 'Pawn',
    n: 'Knight',
    b: 'Bishop',
    r: 'Rook',
    q: 'Queen',
    k: 'King'
  };

  function opponent(color) {
    return color === WHITE ? BLACK : WHITE;
  }

  function inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  function sqName(r, c) {
    return FILES[c] + (8 - r);
  }

  function cloneBoard(board) {
    return board.map(row => row.map(cell => (cell ? { type: cell.type, color: cell.color, id: cell.id } : null)));
  }

  class ChessEngine {
    constructor() {
      this.reset();
    }

    reset() {
      this._nextId = 1;
      this.board = Array.from({ length: 8 }, () => Array(8).fill(null));
      const backRank = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];

      for (let c = 0; c < 8; c++) {
        this.board[0][c] = { type: backRank[c], color: BLACK, id: 'b_' + backRank[c] + '_' + this._nextId++ };
        this.board[1][c] = { type: 'p', color: BLACK, id: 'b_p_' + this._nextId++ };
        this.board[6][c] = { type: 'p', color: WHITE, id: 'w_p_' + this._nextId++ };
        this.board[7][c] = { type: backRank[c], color: WHITE, id: 'w_' + backRank[c] + '_' + this._nextId++ };
      }

      this.turn = WHITE;
      this.castling = { wK: true, wQ: true, bK: true, bQ: true };
      this.enPassant = null; // { r, c } target square a pawn can capture into
      this.halfMoveClock = 0;
      this.fullMoveNumber = 1;
      this.history = [];
      this.captured = { w: [], b: [] }; // captured[color] = pieces captured BY color
      this.positionCounts = new Map();

      // Bonk Battle state (disabled in pure Classic Chess!)
      this.bonkMode = false;
      this.bonkMeter = { w: 0, b: 0 }; // 0..100
      this.shield = null; // { pieceId, color, expiresAfterTurn }
      this.banana = null; // { r, c, owner, expiresAfterTurn }
      this.bossRule = null; // null | 'armor_plate' | 'slippery_start' | 'turbo_meter' | 'bouncy_shield'
      this.bossState = { triggered: false };

      this._recordPosition();
    }

    clone() {
      const e = Object.create(ChessEngine.prototype);
      e._nextId = this._nextId;
      e.board = cloneBoard(this.board);
      e.turn = this.turn;
      e.castling = { ...this.castling };
      e.enPassant = this.enPassant ? { ...this.enPassant } : null;
      e.halfMoveClock = this.halfMoveClock;
      e.fullMoveNumber = this.fullMoveNumber;
      e.history = this.history.slice();
      e.captured = {
        w: this.captured.w.map(p => ({ ...p })),
        b: this.captured.b.map(p => ({ ...p }))
      };
      e.positionCounts = new Map(this.positionCounts);
      e.bonkMode = this.bonkMode;
      e.bonkMeter = { ...this.bonkMeter };
      e.shield = this.shield ? { ...this.shield } : null;
      e.banana = this.banana ? { ...this.banana } : null;
      e.bossRule = this.bossRule;
      e.bossState = { ...this.bossState };
      return e;
    }

    positionKey() {
      let s = '';
      for (let r = 0; r < 8; r++) {
        let empty = 0;
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (!p) {
            empty++;
          } else {
            if (empty) { s += empty; empty = 0; }
            s += p.color === WHITE ? p.type.toUpperCase() : p.type;
          }
        }
        if (empty) s += empty;
        if (r < 7) s += '/';
      }
      s += ' ' + this.turn + ' ';
      let cast = '';
      if (this.castling.wK) cast += 'K';
      if (this.castling.wQ) cast += 'Q';
      if (this.castling.bK) cast += 'k';
      if (this.castling.bQ) cast += 'q';
      s += (cast || '-') + ' ';
      s += this.enPassant ? sqName(this.enPassant.r, this.enPassant.c) : '-';
      if (this.shield) s += ' S:' + this.shield.pieceId;
      if (this.banana) s += ' B:' + this.banana.r + ',' + this.banana.c;
      return s;
    }

    _recordPosition() {
      const key = this.positionKey();
      this.positionCounts.set(key, (this.positionCounts.get(key) || 0) + 1);
      return key;
    }

    getPiece(r, c) {
      if (!inBounds(r, c)) return null;
      return this.board[r][c];
    }

    findKing(color) {
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (p && p.color === color && p.type === 'k') return { r, c };
        }
      }
      return null;
    }

    isPieceShielded(piece) {
      return !!(piece && this.shield && this.shield.pieceId === piece.id && this.shield.color === piece.color);
    }

    isBananaAt(r, c) {
      return !!(this.banana && this.banana.r === r && this.banana.c === c);
    }

    // Squares blocked by Banana Peel for `movingColor`
    _isBlockedByBanana(r, c, movingColor) {
      return !!(this.banana && this.banana.r === r && this.banana.c === c && this.banana.owner !== movingColor);
    }

    isSquareAttacked(r, c, byColor) {
      // Pawns
      const pawnDir = byColor === WHITE ? 1 : -1; // attacking FROM row r + pawnDir
      const pr = r + pawnDir;
      if (inBounds(pr, c - 1)) {
        const p = this.board[pr][c - 1];
        if (p && p.color === byColor && p.type === 'p') return true;
      }
      if (inBounds(pr, c + 1)) {
        const p = this.board[pr][c + 1];
        if (p && p.color === byColor && p.type === 'p') return true;
      }

      // Knights
      const knightD = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
      for (let i = 0; i < 8; i++) {
        const nr = r + knightD[i][0];
        const nc = c + knightD[i][1];
        if (inBounds(nr, nc)) {
          const p = this.board[nr][nc];
          if (p && p.color === byColor && p.type === 'n') return true;
        }
      }

      // King
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const kr = r + dr;
          const kc = c + dc;
          if (inBounds(kr, kc)) {
            const p = this.board[kr][kc];
            if (p && p.color === byColor && p.type === 'k') return true;
          }
        }
      }

      // Orthogonal sliders (Rook / Queen) — Banana Peel blocks sliders owned by opponent!
      const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (let i = 0; i < 4; i++) {
        let nr = r + ortho[i][0];
        let nc = c + ortho[i][1];
        while (inBounds(nr, nc)) {
          if (this._isBlockedByBanana(nr, nc, byColor)) break;
          const p = this.board[nr][nc];
          if (p) {
            if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
            break;
          }
          nr += ortho[i][0];
          nc += ortho[i][1];
        }
      }

      // Diagonal sliders (Bishop / Queen) — Banana Peel blocks sliders owned by opponent!
      const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
      for (let i = 0; i < 4; i++) {
        let nr = r + diag[i][0];
        let nc = c + diag[i][1];
        while (inBounds(nr, nc)) {
          if (this._isBlockedByBanana(nr, nc, byColor)) break;
          const p = this.board[nr][nc];
          if (p) {
            if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
            break;
          }
          nr += diag[i][0];
          nc += diag[i][1];
        }
      }

      return false;
    }

    isInCheck(color = this.turn) {
      const k = this.findKing(color);
      if (!k) return false;
      return this.isSquareAttacked(k.r, k.c, opponent(color));
    }

    _generatePseudoMovesFor(r, c) {
      const piece = this.board[r][c];
      if (!piece) return [];
      const moves = [];
      const color = piece.color;
      const opp = opponent(color);

      if (piece.type === 'p') {
        const dir = color === WHITE ? -1 : 1;
        const startRow = color === WHITE ? 6 : 1;
        const promoRow = color === WHITE ? 0 : 7;

        // Forward 1
        const r1 = r + dir;
        if (inBounds(r1, c) && !this.board[r1][c]) {
          if (r1 === promoRow) {
            for (const promo of ['q', 'r', 'b', 'n']) {
              moves.push({ fromR: r, fromC: c, toR: r1, toC: c, piece, promotion: promo });
            }
          } else {
            moves.push({ fromR: r, fromC: c, toR: r1, toC: c, piece });
          }

          // Forward 2
          const r2 = r + dir * 2;
          if (r === startRow && inBounds(r2, c) && !this.board[r2][c]) {
            moves.push({ fromR: r, fromC: c, toR: r2, toC: c, piece, isDoublePush: true });
          }
        }

        // Captures (diagonal & en passant)
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (!inBounds(r1, nc)) continue;
          const target = this.board[r1][nc];
          if (target && target.color === opp) {
            if (r1 === promoRow) {
              for (const promo of ['q', 'r', 'b', 'n']) {
                moves.push({ fromR: r, fromC: c, toR: r1, toC: nc, piece, capture: target, promotion: promo });
              }
            } else {
              moves.push({ fromR: r, fromC: c, toR: r1, toC: nc, piece, capture: target });
            }
          } else if (this.enPassant && this.enPassant.r === r1 && this.enPassant.c === nc) {
            const epTarget = this.board[r][nc];
            if (epTarget && epTarget.color === opp && epTarget.type === 'p') {
              moves.push({
                fromR: r,
                fromC: c,
                toR: r1,
                toC: nc,
                piece,
                capture: epTarget,
                isEnPassant: true,
                epCapturedR: r,
                epCapturedC: nc
              });
            }
          }
        }
      } else if (piece.type === 'n') {
        const jumps = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
        for (const [dr, dc] of jumps) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const target = this.board[nr][nc];
          if (!target) {
            moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, piece });
          } else if (target.color === opp) {
            moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, piece, capture: target });
          }
        }
      } else if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
        const dirs = [];
        if (piece.type === 'b' || piece.type === 'q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
        if (piece.type === 'r' || piece.type === 'q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (inBounds(nr, nc)) {
            const target = this.board[nr][nc];
            if (!target) {
              moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, piece });
            } else {
              if (target.color === opp) {
                moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, piece, capture: target });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      } else if (piece.type === 'k') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const target = this.board[nr][nc];
            if (!target) {
              moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, piece });
            } else if (target.color === opp) {
              moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, piece, capture: target });
            }
          }
        }

        // Castling
        const homeRow = color === WHITE ? 7 : 0;
        if (r === homeRow && c === 4 && !this.isSquareAttacked(homeRow, 4, opp)) {
          const canK = color === WHITE ? this.castling.wK : this.castling.bK;
          const canQ = color === WHITE ? this.castling.wQ : this.castling.bQ;

          if (
            canK &&
            !this.board[homeRow][5] &&
            !this.board[homeRow][6] &&
            this.board[homeRow][7] &&
            this.board[homeRow][7].type === 'r' &&
            this.board[homeRow][7].color === color &&
            !this.isSquareAttacked(homeRow, 5, opp) &&
            !this.isSquareAttacked(homeRow, 6, opp)
          ) {
            moves.push({
              fromR: homeRow,
              fromC: 4,
              toR: homeRow,
              toC: 6,
              piece,
              isCastle: 'K',
              rookFromR: homeRow,
              rookFromC: 7,
              rookToR: homeRow,
              rookToC: 5
            });
          }

          if (
            canQ &&
            !this.board[homeRow][3] &&
            !this.board[homeRow][2] &&
            !this.board[homeRow][1] &&
            this.board[homeRow][0] &&
            this.board[homeRow][0].type === 'r' &&
            this.board[homeRow][0].color === color &&
            !this.isSquareAttacked(homeRow, 3, opp) &&
            !this.isSquareAttacked(homeRow, 2, opp)
          ) {
            moves.push({
              fromR: homeRow,
              fromC: 4,
              toR: homeRow,
              toC: 2,
              piece,
              isCastle: 'Q',
              rookFromR: homeRow,
              rookFromC: 0,
              rookToR: homeRow,
              rookToC: 3
            });
          }
        }
      }

      return moves;
    }

    _applyRaw(move) {
      const moving = this.board[move.fromR][move.fromC];
      const saved = {
        moving,
        target: this.board[move.toR][move.toC],
        epPiece: move.isEnPassant ? this.board[move.epCapturedR][move.epCapturedC] : null,
        rook: move.isCastle ? this.board[move.rookFromR][move.rookFromC] : null
      };

      this.board[move.fromR][move.fromC] = null;
      if (move.isEnPassant) {
        this.board[move.epCapturedR][move.epCapturedC] = null;
      }
      if (move.isCastle) {
        this.board[move.rookFromR][move.rookFromC] = null;
        this.board[move.rookToR][move.rookToC] = saved.rook;
      }
      if (move.promotion) {
        this.board[move.toR][move.toC] = { type: move.promotion, color: moving.color, id: moving.id };
      } else {
        this.board[move.toR][move.toC] = moving;
      }

      return saved;
    }

    _undoRaw(move, saved) {
      this.board[move.fromR][move.fromC] = saved.moving;
      this.board[move.toR][move.toC] = saved.target;
      if (move.isEnPassant) {
        this.board[move.epCapturedR][move.epCapturedC] = saved.epPiece;
      }
      if (move.isCastle) {
        this.board[move.rookFromR][move.rookFromC] = saved.rook;
        this.board[move.rookToR][move.rookToC] = null;
      }
    }

    getLegalMovesFor(r, c) {
      const piece = this.board[r][c];
      if (!piece || piece.color !== this.turn) return [];
      const pseudo = this._generatePseudoMovesFor(r, c);
      const legal = [];
      for (const m of pseudo) {
        // Respect Bonk Battle Shield & Banana Peel rules!
        if (m.capture && this.isPieceShielded(m.capture)) continue;
        if (this._isBlockedByBanana(m.toR, m.toC, piece.color)) continue;
        if (m.isCastle) {
          if (this._isBlockedByBanana(m.rookToR, m.rookToC, piece.color)) continue;
          if (m.isCastle === 'Q' && this._isBlockedByBanana(m.fromR, 1, piece.color)) continue;
        }
        // Sliders cannot pass through an enemy Banana Peel!
        if (piece.type === 'r' || piece.type === 'b' || piece.type === 'q') {
          const dr = Math.sign(m.toR - m.fromR);
          const dc = Math.sign(m.toC - m.fromC);
          let rr = m.fromR + dr;
          let cc = m.fromC + dc;
          let blocked = false;
          while (rr !== m.toR || cc !== m.toC) {
            if (this._isBlockedByBanana(rr, cc, piece.color)) { blocked = true; break; }
            rr += dr; cc += dc;
          }
          if (blocked) continue;
        }

        const saved = this._applyRaw(m);
        const inCheck = this.isInCheck(piece.color);
        this._undoRaw(m, saved);
        if (!inCheck) legal.push(m);
      }
      return legal;
    }

    // ---- Bonk Battle Power Validation & Execution ----
    _pushHistoryForPower(label) {
      const snap = {
        board: cloneBoard(this.board),
        turn: this.turn,
        castling: { ...this.castling },
        enPassant: this.enPassant ? { ...this.enPassant } : null,
        halfMoveClock: this.halfMoveClock,
        fullMoveNumber: this.fullMoveNumber,
        captured: {
          w: this.captured.w.map(p => ({ ...p })),
          b: this.captured.b.map(p => ({ ...p }))
        },
        bonkMeter: { ...this.bonkMeter },
        shield: this.shield ? { ...this.shield } : null,
        banana: this.banana ? { ...this.banana } : null,
        bossState: { ...this.bossState },
        move: { fromR: -1, fromC: -1, toR: -1, toC: -1, piece: { type: 'p', color: this.turn, id: 'pwr' }, powerType: label },
        posKey: this._recordPosition()
      };
      this.history.push(snap);
    }

    getValidShieldTargets(color = this.turn) {
      if (!this.bonkMode || this.bonkMeter[color] < 100) return [];
      const out = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          // Never shield the King so check/checkmate legality stays pure!
          if (p && p.color === color && p.type !== 'k') out.push({ r, c, piece: p });
        }
      }
      return out;
    }

    applyShieldPower(r, c) {
      const color = this.turn;
      if (!this.bonkMode || this.bonkMeter[color] < 100) return false;
      const p = this.board[r][c];
      if (!p || p.color !== color || p.type === 'k') return false;
      this._pushHistoryForPower('shield');
      this.bonkMeter[color] = 0;
      this.shield = { pieceId: p.id, color, expiresAfterTurn: opponent(color) };
      return true;
    }

    getValidBananaTargets(color = this.turn) {
      if (!this.bonkMode || this.bonkMeter[color] < 100) return [];
      const out = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (!this.board[r][c]) out.push({ r, c });
        }
      }
      return out;
    }

    applyBananaPower(r, c) {
      const color = this.turn;
      if (!this.bonkMode || this.bonkMeter[color] < 100) return false;
      if (!inBounds(r, c) || this.board[r][c]) return false;
      this._pushHistoryForPower('banana');
      this.bonkMeter[color] = 0;
      this.banana = { r, c, owner: color, expiresAfterTurn: opponent(color) };
      return true;
    }

    // Returns all legal Hop pawn moves (jump directly over 1 blocking piece onto empty square 2 ahead)
    getValidHopMoves(color = this.turn) {
      if (!this.bonkMode || this.bonkMeter[color] < 100) return [];
      const dir = color === WHITE ? -1 : 1;
      const promoRow = color === WHITE ? 0 : 7;
      const moves = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (!p || p.color !== color || p.type !== 'p') continue;
          const rMid = r + dir;
          const rLand = r + dir * 2;
          if (!inBounds(rMid, c) || !inBounds(rLand, c)) continue;
          if (!this.board[rMid][c]) continue; // must have a piece directly ahead to hop over!
          if (this.board[rLand][c]) continue; // landing must be empty
          if (this._isBlockedByBanana(rLand, c, color)) continue;
          const mv = {
            fromR: r, fromC: c, toR: rLand, toC: c,
            piece: p, isHopPower: true,
            promotion: rLand === promoRow ? 'q' : undefined
          };
          const saved = this._applyRaw(mv);
          const inCheck = this.isInCheck(color);
          this._undoRaw(mv, saved);
          if (!inCheck) moves.push(mv);
        }
      }
      return moves;
    }

    getAllLegalMoves(color = this.turn) {
      const prevTurn = this.turn;
      this.turn = color;
      const all = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (p && p.color === color) {
            const list = this.getLegalMovesFor(r, c);
            for (const m of list) all.push(m);
          }
        }
      }
      this.turn = prevTurn;
      return all;
    }

    makeMove(move, recordMeta = true) {
      const snapshot = {
        board: recordMeta ? cloneBoard(this.board) : null,
        turn: this.turn,
        castling: { ...this.castling },
        enPassant: this.enPassant ? { ...this.enPassant } : null,
        halfMoveClock: this.halfMoveClock,
        fullMoveNumber: this.fullMoveNumber,
        captured: recordMeta
          ? {
              w: this.captured.w.map(p => ({ ...p })),
              b: this.captured.b.map(p => ({ ...p }))
            }
          : null,
        bonkMeter: recordMeta ? { ...this.bonkMeter } : null,
        shield: recordMeta ? (this.shield ? { ...this.shield } : null) : null,
        banana: recordMeta ? (this.banana ? { ...this.banana } : null) : null,
        bossState: recordMeta ? { ...this.bossState } : null,
        move: recordMeta ? { ...move } : move
      };

      const moving = this.board[move.fromR][move.fromC];
      const saved = this._applyRaw(move);
      snapshot.rawSaved = saved;

      if (move.capture && recordMeta) {
        this.captured[moving.color].push({ type: move.capture.type, color: move.capture.color, id: move.capture.id });
      }

      // Spend Bonk Meter when executing a Hop Power move
      if (recordMeta && move.isHopPower && this.bonkMode) {
        this.bonkMeter[moving.color] = 0;
      }

      // Expire active Shield / Banana Peel once the affected opponent finishes their turn!
      const finishedTurn = this.turn;
      if (recordMeta && this.shield && this.shield.expiresAfterTurn === finishedTurn) {
        this.shield = null;
      }
      if (recordMeta && this.banana && this.banana.expiresAfterTurn === finishedTurn) {
        this.banana = null;
      }

      // Update castling rights
      if (moving.type === 'k') {
        if (moving.color === WHITE) { this.castling.wK = false; this.castling.wQ = false; }
        else { this.castling.bK = false; this.castling.bQ = false; }
      }
      if (move.fromR === 7 && move.fromC === 0) this.castling.wQ = false;
      if (move.fromR === 7 && move.fromC === 7) this.castling.wK = false;
      if (move.fromR === 0 && move.fromC === 0) this.castling.bQ = false;
      if (move.fromR === 0 && move.fromC === 7) this.castling.bK = false;
      if (move.toR === 7 && move.toC === 0) this.castling.wQ = false;
      if (move.toR === 7 && move.toC === 7) this.castling.wK = false;
      if (move.toR === 0 && move.toC === 0) this.castling.bQ = false;
      if (move.toR === 0 && move.toC === 7) this.castling.bK = false;

      // Update en passant square
      if (move.isDoublePush) {
        this.enPassant = { r: (move.fromR + move.toR) / 2, c: move.fromC };
      } else {
        this.enPassant = null;
      }

      // Clocks
      if (moving.type === 'p' || move.capture) this.halfMoveClock = 0;
      else this.halfMoveClock++;

      if (this.turn === BLACK) this.fullMoveNumber++;
      this.turn = opponent(this.turn);

      snapshot.posKey = this._recordPosition();
      this.history.push(snapshot);

      // Annotate move result when recording full metadata
      if (recordMeta) {
        const oppInCheck = this.isInCheck(this.turn);
        const oppMoves = this.getAllLegalMoves(this.turn);
        const isMate = oppInCheck && oppMoves.length === 0;

        // Charge Bonk Meter on capture or check!
        if (this.bonkMode) {
          const isTurboBoss = moving.color === BLACK && this.bossRule === 'turbo_meter';
          const mult = isTurboBoss ? 1.5 : 1;
          let gain = 0;
          if (move.capture && !move.isHopPower) {
            const big = move.capture.type === 'q' || move.capture.type === 'r';
            gain += Math.round((big ? 50 : 35) * mult);
          }
          if (oppInCheck) {
            gain += Math.round(35 * mult);
          }
          if (gain > 0) {
            this.bonkMeter[moving.color] = Math.min(100, (this.bonkMeter[moving.color] || 0) + gain);
          }
          // Boss rule: Bouncy Shield grants a free Shield on Boss's first capture!
          if (moving.color === BLACK && this.bossRule === 'bouncy_shield' && !this.bossState.triggered && move.capture) {
            this.bossState.triggered = true;
            const landed = this.board[move.toR][move.toC];
            if (landed && landed.type !== 'k') {
              this.shield = { pieceId: landed.id, color: BLACK, expiresAfterTurn: WHITE };
            }
          }
        }

        const notation = move.isHopPower ? '🦘' + this._formatNotation(move, moving, oppInCheck, isMate) : this._formatNotation(move, moving, oppInCheck, isMate);
        return {
          move,
          movedPiece: moving,
          captured: move.capture || null,
          isCheck: oppInCheck,
          isCheckmate: isMate,
          isStalemate: !oppInCheck && oppMoves.length === 0,
          notation
        };
      }
      return snapshot;
    }

    undoFast(snapshot) {
      this.history.pop();
      const cnt = this.positionCounts.get(snapshot.posKey) || 1;
      if (cnt <= 1) this.positionCounts.delete(snapshot.posKey);
      else this.positionCounts.set(snapshot.posKey, cnt - 1);

      this._undoRaw(snapshot.move, snapshot.rawSaved);
      this.turn = snapshot.turn;
      this.castling = snapshot.castling;
      this.enPassant = snapshot.enPassant;
      this.halfMoveClock = snapshot.halfMoveClock;
      this.fullMoveNumber = snapshot.fullMoveNumber;
    }

    // Ultra-fast zero-allocation search step (skips string keys & Map churn)
    makeMoveSearch(move) {
      const saved = this._applyRaw(move);
      const prevEP = this.enPassant;
      const prevCastling = (this.castling.wK ? 1 : 0) | (this.castling.wQ ? 2 : 0) | (this.castling.bK ? 4 : 0) | (this.castling.bQ ? 8 : 0);
      const prevTurn = this.turn;
      const moving = saved.moving;

      if (moving.type === 'k') {
        if (moving.color === WHITE) { this.castling.wK = false; this.castling.wQ = false; }
        else { this.castling.bK = false; this.castling.bQ = false; }
      }
      if (move.fromR === 7 && move.fromC === 0) this.castling.wQ = false;
      if (move.fromR === 7 && move.fromC === 7) this.castling.wK = false;
      if (move.fromR === 0 && move.fromC === 0) this.castling.bQ = false;
      if (move.fromR === 0 && move.fromC === 7) this.castling.bK = false;
      if (move.toR === 7 && move.toC === 0) this.castling.wQ = false;
      if (move.toR === 7 && move.toC === 7) this.castling.wK = false;
      if (move.toR === 0 && move.toC === 0) this.castling.bQ = false;
      if (move.toR === 0 && move.toC === 7) this.castling.bK = false;

      this.enPassant = move.isDoublePush ? { r: (move.fromR + move.toR) >> 1, c: move.fromC } : null;
      this.turn = prevTurn === WHITE ? BLACK : WHITE;

      return { move, saved, prevEP, prevCastling, prevTurn };
    }

    undoSearch(token) {
      this._undoRaw(token.move, token.saved);
      this.enPassant = token.prevEP;
      const c = token.prevCastling;
      this.castling.wK = !!(c & 1);
      this.castling.wQ = !!(c & 2);
      this.castling.bK = !!(c & 4);
      this.castling.bQ = !!(c & 8);
      this.turn = token.prevTurn;
    }

    undo() {
      if (this.history.length === 0) return null;
      const snap = this.history.pop();
      const cnt = this.positionCounts.get(snap.posKey) || 1;
      if (cnt <= 1) this.positionCounts.delete(snap.posKey);
      else this.positionCounts.set(snap.posKey, cnt - 1);

      if (snap.board) {
        this.board = snap.board;
      } else {
        this._undoRaw(snap.move, snap.rawSaved);
      }
      this.turn = snap.turn;
      this.castling = snap.castling;
      this.enPassant = snap.enPassant;
      this.halfMoveClock = snap.halfMoveClock;
      this.fullMoveNumber = snap.fullMoveNumber;
      if (snap.captured) this.captured = snap.captured;
      if (snap.bonkMeter) this.bonkMeter = snap.bonkMeter;
      if (snap.shield !== undefined && snap.board) this.shield = snap.shield;
      if (snap.banana !== undefined && snap.board) this.banana = snap.banana;
      if (snap.bossState) this.bossState = snap.bossState;
      return snap.move;
    }

    _formatNotation(move, moving, isCheck, isMate) {
      if (move.isCastle === 'K') return 'O-O' + (isMate ? '#' : isCheck ? '+' : '');
      if (move.isCastle === 'Q') return 'O-O-O' + (isMate ? '#' : isCheck ? '+' : '');
      const letter = moving.type === 'p' ? '' : moving.type.toUpperCase();
      const cap = move.capture ? (moving.type === 'p' ? FILES[move.fromC] + 'x' : 'x') : '';
      const dest = sqName(move.toR, move.toC);
      const promo = move.promotion ? '=' + move.promotion.toUpperCase() : '';
      const suffix = isMate ? '#' : isCheck ? '+' : '';
      return letter + cap + dest + promo + suffix;
    }

    isInsufficientMaterial() {
      const pieces = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (p && p.type !== 'k') pieces.push({ type: p.type, color: p.color, sqColor: (r + c) % 2 });
        }
      }
      if (pieces.length === 0) return true;
      if (pieces.length === 1 && (pieces[0].type === 'n' || pieces[0].type === 'b')) return true;
      if (
        pieces.length === 2 &&
        pieces[0].type === 'b' &&
        pieces[1].type === 'b' &&
        pieces[0].color !== pieces[1].color &&
        pieces[0].sqColor === pieces[1].sqColor
      ) {
        return true;
      }
      return false;
    }

    getGameStatus() {
      const legal = this.getAllLegalMoves(this.turn);
      const inCheck = this.isInCheck(this.turn);

      if (legal.length === 0) {
        if (inCheck) {
          return { state: 'checkmate', winner: opponent(this.turn), reason: 'Checkmate!' };
        }
        return { state: 'stalemate', winner: null, reason: 'Stalemate!' };
      }

      if (this.halfMoveClock >= 100) {
        return { state: 'draw', winner: null, reason: '50-Move Rule Draw!' };
      }

      const key = this.positionKey();
      if ((this.positionCounts.get(key) || 0) >= 3) {
        return { state: 'draw', winner: null, reason: 'Threefold Repetition!' };
      }

      if (this.isInsufficientMaterial()) {
        return { state: 'draw', winner: null, reason: 'Insufficient Material!' };
      }

      return { state: inCheck ? 'check' : 'playing', winner: null, reason: inCheck ? 'Check!' : '' };
    }

    getLastMove() {
      if (this.history.length === 0) return null;
      return this.history[this.history.length - 1].move;
    }

    getMaterialScore(color) {
      const vals = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
      let sum = 0;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (p && p.color === color) sum += vals[p.type];
        }
      }
      return sum;
    }

    serialize() {
      const cleanBoard = (b) => b.map(row => row.map(p => (p ? { type: p.type, color: p.color, id: p.id } : null)));
      const cleanHistory = this.history
        .filter(s => s && s.board && s.captured)
        .map(s => ({
          board: cleanBoard(s.board),
          turn: s.turn,
          castling: { ...s.castling },
          enPassant: s.enPassant ? { ...s.enPassant } : null,
          halfMoveClock: s.halfMoveClock,
          fullMoveNumber: s.fullMoveNumber,
          captured: {
            w: s.captured.w.map(p => ({ type: p.type, color: p.color, id: p.id })),
            b: s.captured.b.map(p => ({ type: p.type, color: p.color, id: p.id }))
          },
          bonkMeter: s.bonkMeter ? { ...s.bonkMeter } : null,
          shield: s.shield ? { ...s.shield } : null,
          banana: s.banana ? { ...s.banana } : null,
          bossState: s.bossState ? { ...s.bossState } : null,
          move: {
            fromR: s.move.fromR,
            fromC: s.move.fromC,
            toR: s.move.toR,
            toC: s.move.toC,
            piece: { type: s.move.piece.type, color: s.move.piece.color, id: s.move.piece.id },
            promotion: s.move.promotion || undefined,
            isCastle: s.move.isCastle || undefined,
            isEnPassant: s.move.isEnPassant || undefined,
            isDoublePush: s.move.isDoublePush || undefined,
            isHopPower: s.move.isHopPower || undefined,
            powerType: s.move.powerType || undefined,
            capture: s.move.capture ? { type: s.move.capture.type, color: s.move.capture.color, id: s.move.capture.id } : undefined
          },
          posKey: s.posKey
        }));

      return {
        nextId: this._nextId,
        board: cleanBoard(this.board),
        turn: this.turn,
        castling: { ...this.castling },
        enPassant: this.enPassant ? { ...this.enPassant } : null,
        halfMoveClock: this.halfMoveClock,
        fullMoveNumber: this.fullMoveNumber,
        bonkMode: !!this.bonkMode,
        bonkMeter: { ...this.bonkMeter },
        shield: this.shield ? { ...this.shield } : null,
        banana: this.banana ? { ...this.banana } : null,
        bossRule: this.bossRule || null,
        bossState: { ...this.bossState },
        captured: {
          w: this.captured.w.map(p => ({ type: p.type, color: p.color, id: p.id })),
          b: this.captured.b.map(p => ({ type: p.type, color: p.color, id: p.id }))
        },
        positionCounts: Array.from(this.positionCounts.entries()),
        history: cleanHistory
      };
    }

    loadSerialized(data) {
      if (!data || !Array.isArray(data.board) || data.board.length !== 8) return false;
      const cloneP = (p) => (p ? { type: p.type, color: p.color, id: p.id } : null);
      const board = data.board.map(row => row.map(cloneP));
      // Sanity check: both kings present
      let hasW = false, hasB = false;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = board[r][c];
          if (p && p.type === 'k') {
            if (p.color === WHITE) hasW = true;
            else if (p.color === BLACK) hasB = true;
          }
        }
      }
      if (!hasW || !hasB) return false;

      this._nextId = typeof data.nextId === 'number' ? data.nextId : 100;
      this.board = board;
      this.turn = data.turn === BLACK ? BLACK : WHITE;
      this.castling = {
        wK: !!(data.castling && data.castling.wK),
        wQ: !!(data.castling && data.castling.wQ),
        bK: !!(data.castling && data.castling.bK),
        bQ: !!(data.castling && data.castling.bQ)
      };
      this.enPassant = data.enPassant && typeof data.enPassant.r === 'number' ? { r: data.enPassant.r, c: data.enPassant.c } : null;
      this.halfMoveClock = typeof data.halfMoveClock === 'number' ? data.halfMoveClock : 0;
      this.fullMoveNumber = typeof data.fullMoveNumber === 'number' ? data.fullMoveNumber : 1;
      this.bonkMode = !!data.bonkMode;
      this.bonkMeter = data.bonkMeter ? { w: data.bonkMeter.w || 0, b: data.bonkMeter.b || 0 } : { w: 0, b: 0 };
      this.shield = data.shield ? { ...data.shield } : null;
      this.banana = data.banana ? { ...data.banana } : null;
      this.bossRule = data.bossRule || null;
      this.bossState = data.bossState ? { ...data.bossState } : { triggered: false };
      this.captured = {
        w: Array.isArray(data.captured?.w) ? data.captured.w.map(cloneP) : [],
        b: Array.isArray(data.captured?.b) ? data.captured.b.map(cloneP) : []
      };
      this.positionCounts = new Map(Array.isArray(data.positionCounts) ? data.positionCounts : []);
      if (this.positionCounts.size === 0) this._recordPosition();
      this.history = Array.isArray(data.history)
        ? data.history.map(s => ({
            board: s.board.map(row => row.map(cloneP)),
            turn: s.turn,
            castling: { ...s.castling },
            enPassant: s.enPassant ? { ...s.enPassant } : null,
            halfMoveClock: s.halfMoveClock,
            fullMoveNumber: s.fullMoveNumber,
            captured: {
              w: Array.isArray(s.captured?.w) ? s.captured.w.map(cloneP) : [],
              b: Array.isArray(s.captured?.b) ? s.captured.b.map(cloneP) : []
            },
            bonkMeter: s.bonkMeter ? { ...s.bonkMeter } : null,
            shield: s.shield ? { ...s.shield } : null,
            banana: s.banana ? { ...s.banana } : null,
            bossState: s.bossState ? { ...s.bossState } : null,
            move: { ...s.move },
            posKey: s.posKey
          }))
        : [];
      return true;
    }
  }

  global.ChessEngine = ChessEngine;
  global.CHESS_CONST = { WHITE, BLACK, PIECE_TYPES, PIECE_NAMES, FILES, opponent, sqName };
})(window);
