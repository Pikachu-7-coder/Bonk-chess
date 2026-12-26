/* ==========================================================================
   Cartoon Comedy Chess 2.5D — Main Game Controller
   - Full PvC Endless Level Ladder (Level 1 -> ∞) + Local 2-Player PvP
   - Click-to-move AND Drag-and-drop (mouse + touch)
   - Parabolic 3D hop animations, castling dual slide, capture spin-out eject
   - Unique comedy move SFX + signature capture VFX + looping BGM
   - Persistent save in localStorage
   ========================================================================== */

(function () {
  'use strict';

  const SAVE_KEY = 'bonk_chess_25d_save_v1';
  const MATCH_SAVE_KEY = 'bonk_chess_25d_match_v1';
  const { WHITE, BLACK, PIECE_NAMES, FILES, opponent } = window.CHESS_CONST;

  const CAPTURE_STYLE_BY_PIECE = {
    p: 'kaboom',
    r: 'slam',
    n: 'yeet',
    b: 'zap',
    q: 'nova',
    k: 'squish'
  };

  const ATTACK_QUIPS = {
    p: ['Bonk delivery!', 'Beep beep! Outta my way!', 'Small pawn, BIG bonk!'],
    r: ['CHOO CHOO! Heavy tower!', 'Kronk! Flattened!', 'Wall smash incoming!'],
    n: ['YEET! Neigh-K.O.!', 'Boing! Surprise horse!', 'Catch these hooves!'],
    b: ['Abracadabonk!', 'ZAP! Science? No, magic!', 'Did you see that diagonal?!'],
    q: ['SLAY! Royal sparkle!', 'Excuse me, coming through!', 'Too fabulous to stop!'],
    k: ['Royal belly-flop!', 'Crown says BYE!', 'Oops, I sat on you!']
  };

  const PANIC_QUIPS = [
    'WHOA! My crown fell off!',
    'EEK! Somebody help!',
    'Whoa there, watch the mustache!',
    'Is that legal?! *sweats*'
  ];

  const IDLE_QUIPS = [
    'Ooh, shiny move!',
    'I totally meant that!',
    'Hmm… *munches popcorn*',
    'Nice try, buddy!',
    'My pawn has big dreams!'
  ];

  const SFX_LABELS = {
    p: '🦆 Squeak-Bloop!',
    n: '🐴 Clip-Clop BOING!',
    b: '✨ Zwoop Chime!',
    r: '🏰 STOMP-RUMBLE!',
    q: '👑 Royal Harp!',
    k: '🎺 Tuba Oom-Pah!'
  };

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function formatClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      const def = defaultSave();
      return {
        ...def,
        ...parsed,
        starsByLevel: parsed.starsByLevel || {},
        owned: {
          costumes: Array.isArray(parsed.owned?.costumes) ? parsed.owned.costumes : def.owned.costumes,
          vfx: Array.isArray(parsed.owned?.vfx) ? parsed.owned.vfx : def.owned.vfx,
          themes: Array.isArray(parsed.owned?.themes) ? parsed.owned.themes : def.owned.themes
        },
        equipped: {
          ...def.equipped,
          ...(parsed.equipped || {})
        }
      };
    } catch {
      return defaultSave();
    }
  }

  function defaultSave() {
    return {
      bestUnlocked: 1,
      currentLevel: 1,
      coins: 0,
      totalCaptures: 0,
      winStreak: 0,
      pvpWhiteWins: 0,
      pvpBlackWins: 0,
      starsByLevel: {},
      bgmEnabled: true,
      sfxEnabled: true,
      volume: 0.7,
      preferredMode: 'bonk', // 'bonk' | 'classic'
      tutorialSeen: false,
      dailyPuzzleSolvedDate: '',
      puzzleStreak: 0,
      owned: {
        costumes: ['classic'],
        vfx: ['default'],
        themes: ['auto', 'meadow']
      },
      equipped: {
        costume: 'classic',
        vfx: 'default',
        theme: 'auto'
      }
    };
  }

  function saveProgress(data) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage errors
    }
  }

  function loadSavedMatch() {
    try {
      const raw = localStorage.getItem(MATCH_SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.engine || !parsed.mode) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function saveCurrentMatch() {
    if (!state.inGame || state.gameOver || state.mode === 'puzzle') return;
    try {
      const payload = {
        version: 2,
        mode: state.mode,
        bonkMode: !!state.engine.bonkMode,
        level: state.levelConfig ? state.levelConfig.level : state.save.currentLevel,
        biomeId: el.body.getAttribute('data-biome') || 'meadow',
        pvpNames: { ...state.pvpNames },
        flipped: state.flipped,
        autoFlipPvP: state.autoFlipPvP,
        timerEnabled: state.timerEnabled,
        timerInitialSec: state.timerInitialSec || 0,
        clocks: { ...state.clocks },
        usedUndoThisMatch: state.usedUndoThisMatch,
        matchCaptures: state.matchCaptures,
        lastTickerText: el.moveTicker ? el.moveTicker.textContent : '',
        engine: state.engine.serialize(),
        savedAt: Date.now()
      };
      localStorage.setItem(MATCH_SAVE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }

  function clearSavedMatch() {
    try {
      localStorage.removeItem(MATCH_SAVE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  function updateContinueButton() {
    if (!el.btnContinue) return;
    const saved = loadSavedMatch();
    if (!saved) {
      el.btnContinue.classList.add('hidden');
      return;
    }
    const moveNum = saved.engine?.fullMoveNumber || 1;
    const tag = saved.bonkMode ? '⚡ ' : '';
    if (saved.mode === 'pvc') {
      const turnLbl = saved.engine?.turn === WHITE ? 'Your Turn' : 'AI Turn';
      el.continueMatchHint.textContent = `${tag}Level ${saved.level || 1} • Move ${moveNum} • ${turnLbl}`;
    } else {
      const who = saved.engine?.turn === WHITE ? (saved.pvpNames?.w || 'Player 1') : (saved.pvpNames?.b || 'Player 2');
      el.continueMatchHint.textContent = `${tag}PvP • Move ${moveNum} • ${who}'s Turn`;
    }
    el.btnContinue.classList.remove('hidden');
  }

  // ---- Main Game State ----
  const state = {
    save: loadSave(),
    engine: new window.ChessEngine(),
    audio: new window.ComedyAudio(),
    vfx: new window.VFXEngine(document.getElementById('vfx-canvas')),

    inGame: false,
    mode: 'pvc', // 'pvc' | 'pvp'
    levelConfig: null,
    flipped: false,
    autoFlipPvP: false,
    timerEnabled: false,
    timerInitialSec: 0,
    clocks: { w: 180, b: 180 },
    clockInterval: null,

    // Match lifecycle token: incremented on Home/Restart/Level-change/Undo
    // so every pending animation frame, await, or AI timeout self-cancels!
    matchId: 0,
    aiTimerId: null,
    resultTimerId: null,
    dragCleanup: null,

    pvpNames: { w: 'Player 1', b: 'Player 2' },

    selected: null, // { r, c }
    legalForSelected: [],
    hintMove: null,
    armedPower: null, // null | 'shield' | 'banana' | 'hop'
    activePuzzle: null,
    activePuzzleIndex: 0,
    puzzleMoveStep: 0,
    shopTab: 'costumes',
    tutIndex: 0,
    busy: false, // true during animations or AI thinking
    gameOver: false,
    usedUndoThisMatch: false,
    matchCaptures: 0,
    levelsPageStart: 1,

    pendingPromo: null, // { moves: [...], resolve: fn }
    dragInfo: null
  };

  // ---- DOM Cache ----
  const el = {
    body: document.body,
    hudBar: document.getElementById('hud-bar'),
    hudLevelBadge: document.getElementById('hud-level-badge'),
    hudBiomeName: document.getElementById('hud-biome-name'),
    hudCoins: document.getElementById('hud-coins'),
    hudStars: document.getElementById('hud-stars'),
    turnPill: document.getElementById('turn-pill'),
    turnText: document.getElementById('turn-text'),
    statusBanner: document.getElementById('status-banner'),

    boardShake: document.getElementById('board-shake'),
    boardGrid: document.getElementById('board-grid'),
    coordFiles: document.getElementById('coord-files'),
    coordRanks: document.getElementById('coord-ranks'),
    fxLayer: document.getElementById('fx-layer'),
    hintOverlay: document.getElementById('hint-overlay'),

    panelBlack: document.getElementById('panel-black'),
    panelWhite: document.getElementById('panel-white'),
    blackAvatar: document.getElementById('black-avatar'),
    blackName: document.getElementById('black-name'),
    blackSub: document.getElementById('black-sub'),
    blackClock: document.getElementById('black-clock'),
    blackBubble: document.getElementById('black-bubble'),
    capturedByBlack: document.getElementById('captured-by-black'),
    blackAdv: document.getElementById('black-adv'),

    whiteAvatar: document.getElementById('white-avatar'),
    whiteName: document.getElementById('white-name'),
    whiteSub: document.getElementById('white-sub'),
    whiteClock: document.getElementById('white-clock'),
    whiteBubble: document.getElementById('white-bubble'),
    capturedByWhite: document.getElementById('captured-by-white'),
    whiteAdv: document.getElementById('white-adv'),

    gameFooter: document.getElementById('game-footer'),
    moveTicker: document.getElementById('move-ticker'),
    lastSfxChip: document.getElementById('last-sfx-chip'),

    startOverlay: document.getElementById('start-overlay'),
    btnContinue: document.getElementById('btn-continue'),
    continueMatchHint: document.getElementById('continue-match-hint'),
    startLevelHint: document.getElementById('start-level-hint'),
    statBestLvl: document.getElementById('stat-best-lvl'),
    statStars: document.getElementById('stat-stars'),
    statCoins: document.getElementById('stat-coins'),
    statCaptures: document.getElementById('stat-captures'),
    btnToggleBgmStart: document.getElementById('btn-toggle-bgm-start'),
    btnModeBonk: document.getElementById('btn-mode-bonk'),
    btnModeClassic: document.getElementById('btn-mode-classic'),

    contextBanner: document.getElementById('context-banner'),
    contextBannerText: document.getElementById('context-banner-text'),
    btnPuzzleRetry: document.getElementById('btn-puzzle-retry'),
    btnPuzzleNext: document.getElementById('btn-puzzle-next'),

    bonkBar: document.getElementById('bonk-bar'),
    bonkMeterLabel: document.getElementById('bonk-meter-label'),
    bonkMeterFill: document.getElementById('bonk-meter-fill'),
    btnPwrShield: document.getElementById('btn-pwr-shield'),
    btnPwrBanana: document.getElementById('btn-pwr-banana'),
    btnPwrHop: document.getElementById('btn-pwr-hop'),

    shopModal: document.getElementById('shop-modal'),
    shopCoins: document.getElementById('shop-coins'),
    shopGrid: document.getElementById('shop-grid'),

    tutorialModal: document.getElementById('tutorial-modal'),
    tutEmoji: document.getElementById('tut-emoji'),
    tutTitle: document.getElementById('tut-title'),
    tutBody: document.getElementById('tut-body'),
    tutDots: document.getElementById('tut-dots'),
    btnTutPrev: document.getElementById('btn-tut-prev'),
    btnTutNext: document.getElementById('btn-tut-next'),

    audioPopover: document.getElementById('audio-popover'),
    chkBgm: document.getElementById('chk-bgm'),
    chkSfx: document.getElementById('chk-sfx'),
    rngVol: document.getElementById('rng-vol'),
    trackName: document.getElementById('track-name'),

    pvpModal: document.getElementById('pvp-modal'),
    pvpP1Name: document.getElementById('pvp-p1-name'),
    pvpP2Name: document.getElementById('pvp-p2-name'),
    pvpBiome: document.getElementById('pvp-biome'),
    pvpTimer: document.getElementById('pvp-timer'),
    pvpAutoflip: document.getElementById('pvp-autoflip'),

    levelsModal: document.getElementById('levels-modal'),
    levelsGrid: document.getElementById('levels-grid'),
    levelsRangeLabel: document.getElementById('levels-range-label'),

    promoModal: document.getElementById('promo-modal'),
    promoChoices: document.getElementById('promo-choices'),

    resultModal: document.getElementById('result-modal'),
    resultEmoji: document.getElementById('result-emoji'),
    resultTitle: document.getElementById('result-title'),
    resultSubtitle: document.getElementById('result-subtitle'),
    resultStars: document.getElementById('result-stars'),
    resultStats: document.getElementById('result-stats'),
    btnResultPrimary: document.getElementById('btn-result-primary'),
    btnResultSecondary: document.getElementById('btn-result-secondary')
  };

  // Wire screen shake & anime impact zoom to VFX engine
  state.vfx.shakeCallback = (intensity, durationMs) => {
    const start = performance.now();
    const tick = (now) => {
      const elapsed = now - start;
      if (elapsed >= durationMs) {
        el.boardShake.style.transform = 'translate3d(0,0,0)';
        return;
      }
      const decay = 1 - elapsed / durationMs;
      const dx = (Math.random() - 0.5) * intensity * 2 * decay;
      const dy = (Math.random() - 0.5) * intensity * 1.6 * decay;
      el.boardShake.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  let _zoomTimer = null;
  state.vfx.impactZoomCallback = () => {
    el.body.classList.add('anime-impact');
    if (_zoomTimer) clearTimeout(_zoomTimer);
    _zoomTimer = setTimeout(() => el.body.classList.remove('anime-impact'), 140);
  };

  // Cached SVG lookup (eliminates repeated string building on every move/tap!)
  const svgCache = new Map();
  function getPieceSVG(type, color, mood = 'idle') {
    const key = type + color + mood;
    let cached = svgCache.get(key);
    if (!cached) {
      cached = window.CartoonChars.getPieceSVG(type, color, mood);
      svgCache.set(key, cached);
    }
    return cached;
  }

  // Persistent 64-tile DOM pool (ZERO innerHTML='' thrashing!)
  let tileNodes = [];
  function ensureBoardGrid() {
    if (tileNodes.length === 64) return;
    el.boardGrid.innerHTML = '';
    tileNodes = [];
    for (let i = 0; i < 64; i++) {
      const tile = document.createElement('div');
      tile.className = 'tile light';

      const shadow = document.createElement('div');
      shadow.className = 'piece-shadow';
      shadow.style.display = 'none';

      const actor = document.createElement('div');
      actor.className = 'piece-actor';
      actor.style.display = 'none';

      const marker = document.createElement('div');
      marker.style.display = 'none';

      const shieldBadge = document.createElement('div');
      shieldBadge.className = 'shield-badge';
      shieldBadge.style.display = 'none';

      const bananaBadge = document.createElement('div');
      bananaBadge.className = 'banana-badge';
      bananaBadge.textContent = '🍌';
      bananaBadge.style.display = 'none';

      tile.appendChild(shadow);
      tile.appendChild(actor);
      tile.appendChild(marker);
      tile.appendChild(shieldBadge);
      tile.appendChild(bananaBadge);

      tile._shadow = shadow;
      tile._actor = actor;
      tile._marker = marker;
      tile._shield = shieldBadge;
      tile._banana = bananaBadge;
      tile._pieceKey = '';
      tile._r = 0;
      tile._c = 0;

      tile.addEventListener('pointerdown', (e) => onTilePointerDown(e, tile._r, tile._c));
      el.boardGrid.appendChild(tile);
      tileNodes.push(tile);
    }
  }

  // ---- Audio Setup ----
  function syncAudioFromSave() {
    state.audio.setBGM(state.save.bgmEnabled);
    state.audio.setSFX(state.save.sfxEnabled);
    state.audio.setVolume(state.save.volume);
    el.chkBgm.checked = state.save.bgmEnabled;
    el.chkSfx.checked = state.save.sfxEnabled;
    el.rngVol.value = Math.round(state.save.volume * 100);
    el.trackName.textContent = state.audio.getTrackName();
    el.btnToggleBgmStart.textContent = `🎵 Music: ${state.save.bgmEnabled ? 'ON' : 'OFF'}`;
    document.getElementById('btn-audio').textContent = state.save.bgmEnabled || state.save.sfxEnabled ? '🔊' : '🔇';
  }

  function unlockAudioOnce() {
    state.audio.unlock();
    if (state.save.bgmEnabled) {
      el.lastSfxChip.textContent = `🎵 ${state.audio.getTrackName()}`;
    }
  }

  // ---- Helpers ----
  function getTotalStars() {
    return Object.values(state.save.starsByLevel).reduce((a, b) => a + (b || 0), 0);
  }

  function setBiome(biomeId) {
    el.body.setAttribute('data-biome', biomeId);
    state.vfx.setBiome(biomeId);
  }

  function showBubble(color, text) {
    const bubble = color === WHITE ? el.whiteBubble : el.blackBubble;
    bubble.textContent = text;
    bubble.classList.remove('hidden');
    // Re-trigger pop animation
    bubble.style.animation = 'none';
    void bubble.offsetWidth;
    bubble.style.animation = '';
  }

  function applyCosmetics() {
    el.body.setAttribute('data-costume', state.save.equipped?.costume || 'classic');
    state.vfx.setVFXPack(state.save.equipped?.vfx || 'default');
  }

  function resolveBiomeId(defaultId) {
    const t = state.save.equipped?.theme || 'auto';
    if (t && t !== 'auto') return t;
    return defaultId || 'meadow';
  }

  function updateStatsUI() {
    const totalStars = getTotalStars();
    el.hudCoins.textContent = state.save.coins;
    el.hudStars.textContent = totalStars;
    el.statBestLvl.textContent = state.save.bestUnlocked;
    el.statStars.textContent = totalStars;
    if (el.statCoins) el.statCoins.textContent = state.save.coins;
    el.statCaptures.textContent = state.save.totalCaptures;
    const modeLabel = state.save.preferredMode === 'bonk' ? 'Bonk Battle' : 'Classic';
    el.startLevelHint.textContent = `${modeLabel} • Level ${state.save.currentLevel}`;
    if (el.btnModeBonk && el.btnModeClassic) {
      el.btnModeBonk.classList.toggle('active', state.save.preferredMode === 'bonk');
      el.btnModeClassic.classList.toggle('active', state.save.preferredMode === 'classic');
    }
    if (el.shopCoins) el.shopCoins.textContent = state.save.coins;
  }

  function getTileEl(r, c) {
    for (let i = 0; i < tileNodes.length; i++) {
      if (tileNodes[i]._r === r && tileNodes[i]._c === c) return tileNodes[i];
    }
    return null;
  }

  function getTileCenter(r, c) {
    const t = getTileEl(r, c);
    if (!t) return { x: window.innerWidth / 2, y: window.innerHeight / 2, w: 60, h: 60 };
    const rect = t.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      w: rect.width,
      h: rect.height
    };
  }

  // ---- Incremental Zero-Lag Board Rendering ----
  function renderCoords() {
    const files = state.flipped ? [...FILES].reverse() : FILES;
    const ranks = state.flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
    el.coordFiles.innerHTML = files.map(f => `<span>${f}</span>`).join('');
    el.coordRanks.innerHTML = ranks.map(r => `<span>${r}</span>`).join('');
  }

  function renderBoard() {
    ensureBoardGrid();
    const lastMove = state.engine.getLastMove();
    const inCheckWhite = state.engine.isInCheck(WHITE);
    const inCheckBlack = state.engine.isInCheck(BLACK);
    const kingW = inCheckWhite ? state.engine.findKing(WHITE) : null;
    const kingB = inCheckBlack ? state.engine.findKing(BLACK) : null;

    const legalMap = new Map();
    for (let i = 0; i < state.legalForSelected.length; i++) {
      const m = state.legalForSelected[i];
      const k = (m.toR << 3) | m.toC;
      legalMap.set(k, legalMap.get(k) || !!m.capture);
    }

    // Highlight valid targets if a Bonk Battle power is armed
    const powerTargets = new Set();
    if (state.armedPower === 'shield') {
      for (const t of state.engine.getValidShieldTargets(state.engine.turn)) powerTargets.add((t.r << 3) | t.c);
    } else if (state.armedPower === 'banana') {
      for (const t of state.engine.getValidBananaTargets(state.engine.turn)) powerTargets.add((t.r << 3) | t.c);
    } else if (state.armedPower === 'hop') {
      for (const m of state.engine.getValidHopMoves(state.engine.turn)) powerTargets.add((m.fromR << 3) | m.fromC);
    }

    const rows = state.flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
    const cols = state.flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

    let idx = 0;
    for (let ri = 0; ri < 8; ri++) {
      const r = rows[ri];
      for (let ci = 0; ci < 8; ci++) {
        const c = cols[ci];
        const tile = tileNodes[idx++];
        tile._r = r;
        tile._c = c;
        tile.dataset.r = r;
        tile.dataset.c = c;

        let cls = 'tile ' + ((r + c) % 2 === 0 ? 'light' : 'dark');
        if (lastMove && lastMove.fromR >= 0 && ((lastMove.fromR === r && lastMove.fromC === c) || (lastMove.toR === r && lastMove.toC === c))) {
          cls += ' last-move';
        }
        const isSelected = state.selected && state.selected.r === r && state.selected.c === c;
        if (isSelected) cls += ' selected';
        if ((kingW && kingW.r === r && kingW.c === c) || (kingB && kingB.r === r && kingB.c === c)) {
          cls += ' in-check';
        }
        if (powerTargets.has((r << 3) | c)) cls += ' power-target';
        if (tile.className !== cls) tile.className = cls;

        // Patch piece only when changed!
        const piece = state.engine.getPiece(r, c);
        if (piece) {
          const isKingPanicked = piece.type === 'k' && ((piece.color === WHITE && inCheckWhite) || (piece.color === BLACK && inCheckBlack));
          const mood = isKingPanicked ? 'panic' : (isSelected ? 'happy' : 'idle');
          const pKey = piece.type + piece.color + mood;
          if (tile._pieceKey !== pKey) {
            tile._pieceKey = pKey;
            tile._actor.innerHTML = getPieceSVG(piece.type, piece.color, mood);
            const svg = tile._actor.firstChild;
            if (svg && svg.style) svg.style.animationDelay = `${((r * 7 + c * 3) % 10) * 0.22}s`;
          }
          tile._shadow.style.display = '';
          tile._shadow.style.visibility = '';
          tile._actor.style.display = '';
          tile._actor.style.visibility = '';
          tile._actor.style.opacity = '';
          tile._shield.style.display = state.engine.isPieceShielded(piece) ? '' : 'none';
        } else {
          if (tile._pieceKey !== '') {
            tile._pieceKey = '';
            tile._actor.style.display = 'none';
            tile._shadow.style.display = 'none';
          }
          tile._shield.style.display = 'none';
        }

        // Banana Peel hazard badge
        tile._banana.style.display = state.engine.isBananaAt(r, c) ? '' : 'none';

        // Legal move marker
        const key = (r << 3) | c;
        if (legalMap.has(key)) {
          const mCls = legalMap.get(key) ? 'capture-ring' : 'move-dot';
          if (tile._marker.className !== mCls) tile._marker.className = mCls;
          tile._marker.style.display = '';
        } else {
          tile._marker.style.display = 'none';
        }
      }
    }

    renderCoords();
    renderHintArrow();
    renderCapturedTrays();
    updateTurnHUD();
    updateBonkBar();
  }

  function updateBonkBar() {
    if (!el.bonkBar) return;
    const show = state.inGame && state.engine.bonkMode && state.mode !== 'puzzle';
    el.bonkBar.classList.toggle('hidden', !show);
    if (!show) return;

    const meterOwner = state.mode === 'pvc' ? WHITE : state.engine.turn;
    const val = Math.max(0, Math.min(100, state.engine.bonkMeter[meterOwner] || 0));
    const isMyTurn = canHumanMove(meterOwner);
    const full = val >= 100;

    el.bonkMeterLabel.textContent = full ? '⚡ READY!' : `⚡ ${val}%`;
    el.bonkMeterFill.style.width = `${val}%`;
    el.bonkBar.classList.toggle('meter-ready', full);

    const canUse = full && isMyTurn && !state.busy && !state.gameOver;
    el.btnPwrShield.disabled = !canUse || state.engine.getValidShieldTargets(meterOwner).length === 0;
    el.btnPwrBanana.disabled = !canUse || state.engine.getValidBananaTargets(meterOwner).length === 0;
    el.btnPwrHop.disabled = !canUse || state.engine.getValidHopMoves(meterOwner).length === 0;

    el.btnPwrShield.classList.toggle('armed', state.armedPower === 'shield');
    el.btnPwrBanana.classList.toggle('armed', state.armedPower === 'banana');
    el.btnPwrHop.classList.toggle('armed', state.armedPower === 'hop');
  }

  function renderCapturedTrays() {
    const order = { q: 1, r: 2, b: 3, n: 4, p: 5 };
    const sortFn = (a, b) => (order[a.type] || 9) - (order[b.type] || 9);

    const byW = [...state.engine.captured.w].sort(sortFn);
    const byB = [...state.engine.captured.b].sort(sortFn);

    el.capturedByWhite.innerHTML = byW
      .map(p => `<span class="tray-piece-icon" title="${PIECE_NAMES[p.type]}">${window.CartoonChars.getPieceSVG(p.type, p.color, 'dizzy')}</span>`)
      .join('');
    el.capturedByBlack.innerHTML = byB
      .map(p => `<span class="tray-piece-icon" title="${PIECE_NAMES[p.type]}">${window.CartoonChars.getPieceSVG(p.type, p.color, 'dizzy')}</span>`)
      .join('');

    const mw = state.engine.getMaterialScore(WHITE);
    const mb = state.engine.getMaterialScore(BLACK);
    const diff = mw - mb;
    el.whiteAdv.textContent = diff > 0 ? `+${diff}` : '';
    el.blackAdv.textContent = diff < 0 ? `+${-diff}` : '';
  }

  function renderHintArrow() {
    el.hintOverlay.innerHTML = '';
    if (!state.hintMove) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    el.hintOverlay.setAttribute('width', String(vw));
    el.hintOverlay.setAttribute('height', String(vh));
    el.hintOverlay.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    const from = getTileCenter(state.hintMove.fromR, state.hintMove.fromC);
    const to = getTileCenter(state.hintMove.toR, state.hintMove.toC);
    const svgNS = 'http://www.w3.org/2000/svg';

    const defs = document.createElementNS(svgNS, 'defs');
    const marker = document.createElementNS(svgNS, 'marker');
    marker.setAttribute('id', 'hint-head');
    marker.setAttribute('markerWidth', '5');
    marker.setAttribute('markerHeight', '5');
    marker.setAttribute('refX', '2.5');
    marker.setAttribute('refY', '2.5');
    marker.setAttribute('orient', 'auto');
    const poly = document.createElementNS(svgNS, 'polygon');
    poly.setAttribute('points', '0,0 5,2.5 0,5');
    poly.setAttribute('fill', '#FFE047');
    poly.setAttribute('stroke', '#251C3D');
    poly.setAttribute('stroke-width', '0.6');
    marker.appendChild(poly);
    defs.appendChild(marker);
    el.hintOverlay.appendChild(defs);

    const line = document.createElementNS(svgNS, 'line');
    line.setAttribute('x1', from.x);
    line.setAttribute('y1', from.y);
    line.setAttribute('x2', to.x);
    line.setAttribute('y2', to.y);
    line.setAttribute('stroke', '#251C3D');
    line.setAttribute('stroke-width', '14');
    line.setAttribute('stroke-linecap', 'round');
    line.setAttribute('opacity', '0.65');
    el.hintOverlay.appendChild(line);

    const line2 = document.createElementNS(svgNS, 'line');
    line2.setAttribute('x1', from.x);
    line2.setAttribute('y1', from.y);
    line2.setAttribute('x2', to.x);
    line2.setAttribute('y2', to.y);
    line2.setAttribute('stroke', '#FFE047');
    line2.setAttribute('stroke-width', '8');
    line2.setAttribute('stroke-linecap', 'round');
    line2.setAttribute('marker-end', 'url(#hint-head)');
    el.hintOverlay.appendChild(line2);
  }

  function updateTurnHUD() {
    const turn = state.engine.turn;
    const isW = turn === WHITE;
    el.turnPill.className = 'turn-pill ' + (isW ? 'white-turn' : 'black-turn');
    if (state.mode === 'pvc') {
      el.turnText.textContent = isW ? 'Your Turn (White)' : `${state.levelConfig.name} Thinking…`;
    } else {
      el.turnText.textContent = isW ? `${state.pvpNames.w}'s Turn` : `${state.pvpNames.b}'s Turn`;
    }

    el.panelWhite.classList.toggle('active-turn', isW && !state.gameOver);
    el.panelBlack.classList.toggle('active-turn', !isW && !state.gameOver);

    const inCheck = state.engine.isInCheck(turn);
    if (inCheck && !state.gameOver) {
      el.statusBanner.textContent = 'CHECK! 😱';
      el.statusBanner.classList.remove('hidden');
    } else {
      el.statusBanner.classList.add('hidden');
    }

    // Update clocks
    if (state.timerEnabled) {
      el.whiteClock.classList.remove('hidden');
      el.blackClock.classList.remove('hidden');
      el.whiteClock.textContent = formatClock(state.clocks.w);
      el.blackClock.textContent = formatClock(state.clocks.b);
      el.whiteClock.classList.toggle('low-time', state.clocks.w <= 20);
      el.blackClock.classList.toggle('low-time', state.clocks.b <= 20);
    } else {
      el.whiteClock.classList.add('hidden');
      el.blackClock.classList.add('hidden');
    }
  }

  // Subtle native haptic tap feedback on Android (gracefully ignored elsewhere)
  function haptic(ms = 10) {
    try {
      if (navigator && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
    } catch {
      // Ignore
    }
  }

  // ---- Accurate 2.5D Touch Hit-Testing (works even on angled mobile boards!) ----
  function findTileAtPoint(clientX, clientY, allowSnap = true) {
    // 1. Direct bounding-box check across all 64 rendered tiles (immune to overlays!)
    let bestTile = null;
    let bestDist = Infinity;
    for (let i = 0; i < tileNodes.length; i++) {
      const t = tileNodes[i];
      const rect = t.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
        return t;
      }
      if (allowSnap) {
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const d = Math.hypot(clientX - cx, clientY - cy);
        const maxSnap = Math.max(rect.width, rect.height) * 0.92;
        if (d < bestDist && d <= maxSnap) {
          bestDist = d;
          bestTile = t;
        }
      }
    }
    return bestTile;
  }

  // ---- Input: Silky Touch Tap-to-Move + Magnetic Drag-and-Drop ----
  function canHumanMove(color) {
    if (!state.inGame || state.busy || state.gameOver) return false;
    if (state.mode === 'pvc' && color === BLACK) return false;
    return color === state.engine.turn;
  }

  function onTilePointerDown(e, r, c) {
    unlockAudioOnce();
    if (!state.inGame || state.busy || state.gameOver) return;
    // Ignore secondary fingers / right clicks
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (typeof state.dragCleanup === 'function') return;

    // Resolve exact tile using 2.5D geometry (handles edge taps cleanly!)
    const hitTile = findTileAtPoint(e.clientX, e.clientY, true);
    if (hitTile) {
      r = hitTile._r;
      c = hitTile._c;
    }

    // Visual instant press ripple on the tapped square
    const pressTile = getTileEl(r, c);
    if (pressTile) {
      pressTile.classList.add('touch-press');
      setTimeout(() => pressTile.classList.remove('touch-press'), 120);
    }

    // Handle armed Bonk Battle Power targeting first!
    if (state.armedPower) {
      const pwr = state.armedPower;
      const pos = getTileCenter(r, c);
      if (pwr === 'shield') {
        if (state.engine.applyShieldPower(r, c)) {
          state.armedPower = null;
          haptic(18);
          state.audio.playShield();
          state.vfx.spawnPowerVFX(pos.x, pos.y, 'shield');
          el.moveTicker.textContent = '🛡️ Shield up! Protected for 1 enemy turn!';
          el.lastSfxChip.textContent = '🛡️ Shield Activated!';
          renderBoard();
          saveCurrentMatch();
          return;
        }
      } else if (pwr === 'banana') {
        if (state.engine.applyBananaPower(r, c)) {
          state.armedPower = null;
          haptic(18);
          state.audio.playBanana();
          state.vfx.spawnPowerVFX(pos.x, pos.y, 'banana');
          el.moveTicker.textContent = '🍌 Banana Peel placed! Enemy blocked for 1 turn!';
          el.lastSfxChip.textContent = '🍌 Slippery Trap!';
          renderBoard();
          saveCurrentMatch();
          return;
        }
      } else if (pwr === 'hop') {
        const hopMove = state.engine.getValidHopMoves(state.engine.turn).find(m => m.fromR === r && m.fromC === c);
        if (hopMove) {
          state.armedPower = null;
          haptic(20);
          state.audio.playHop();
          state.vfx.spawnPowerVFX(pos.x, pos.y, 'hop');
          executeAnimatedMove(hopMove);
          return;
        }
      }
      state.armedPower = null;
      state.audio.playIllegal();
      renderBoard();
      return;
    }

    const piece = state.engine.getPiece(r, c);

    // Tapping a legal destination square for an already-selected piece
    if (state.selected) {
      const matching = state.legalForSelected.filter(m => m.toR === r && m.toC === c);
      if (matching.length > 0) {
        haptic(matching.some(m => m.capture) ? 24 : 12);
        handleMoveChoice(matching);
        return;
      }
      // Re-tapping the SAME selected piece smoothly deselects it (no annoying buzz!)
      if (state.selected.r === r && state.selected.c === c) {
        state.selected = null;
        state.legalForSelected = [];
        haptic(8);
        renderBoard();
        return;
      }
    }

    // Selecting (or switching to) a friendly piece — also arms smart drag tracking!
    if (piece && canHumanMove(piece.color)) {
      state.selected = { r, c };
      state.legalForSelected = state.engine.getLegalMovesFor(r, c);
      state.hintMove = null;
      haptic(10);
      state.audio.playSelect();
      renderBoard();
      startDrag(e, r, c, piece);
      return;
    }

    // Illegal / wrong piece tap feedback
    if (state.selected) {
      state.audio.playIllegal();
      haptic(14);
      state.selected = null;
      state.legalForSelected = [];
      renderBoard();
    } else if (piece && state.mode === 'pvc' && piece.color === BLACK) {
      state.audio.playIllegal();
      showBubble(BLACK, "Hey! Hands off my guys!");
    }
  }

  function startDrag(e, r, c, piece) {
    const pointerId = e.pointerId;
    const isTouch = e.pointerType === 'touch';
    const startX = e.clientX;
    const startY = e.clientY;
    // Bigger deadzone for touch so crisp taps NEVER accidentally become micro-drags!
    const deadzone = isTouch ? 14 : 8;
    // Lift dragged piece ABOVE finger on touchscreens so the target square is fully visible!
    const liftY = isTouch ? 58 : 22;
    let ghost = null;
    let ghostSize = 72;
    let lastHover = null;
    let dragging = false;
    const originTile = getTileEl(r, c);

    const onMove = (ev) => {
      if (ev.pointerId !== pointerId) return;
      if (ev.cancelable) ev.preventDefault();
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (!dragging && dist > deadzone) {
        dragging = true;
        const rect = originTile ? originTile.getBoundingClientRect() : { width: 52 };
        ghostSize = Math.max(58, Math.min(88, rect.width * 1.48));
        ghost = document.createElement('div');
        ghost.className = 'fx-piece';
        ghost.style.width = `${ghostSize}px`;
        ghost.style.height = `${ghostSize * 1.08}px`;
        ghost.innerHTML = getPieceSVG(piece.type, piece.color, 'happy');
        el.fxLayer.appendChild(ghost);
        if (originTile) originTile.classList.add('drag-source');
        haptic(8);
      }
      if (dragging && ghost) {
        const gx = ev.clientX - ghostSize / 2;
        const gy = ev.clientY - ghostSize * 0.78 - liftY;
        ghost.style.transform = `translate3d(${gx.toFixed(1)}px, ${gy.toFixed(1)}px, 0) scale(1.08)`;

        // Magnetic hit-test slightly aligned with the lifted piece on touch!
        const probeY = isTouch ? ev.clientY - 14 : ev.clientY;
        const t = findTileAtPoint(ev.clientX, probeY, true);
        const isValid = t && state.legalForSelected.some(m => m.toR === t._r && m.toC === t._c);

        if (lastHover && lastHover !== t) lastHover.classList.remove('drag-over');
        if (isValid && t !== lastHover) {
          t.classList.add('drag-over');
          lastHover = t;
          haptic(6);
        } else if (!isValid && lastHover) {
          lastHover.classList.remove('drag-over');
          lastHover = null;
        }
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      if (lastHover) lastHover.classList.remove('drag-over');
      if (originTile) originTile.classList.remove('drag-source');
      if (ghost) ghost.remove();
      state.dragCleanup = null;
    };

    const onUp = (ev) => {
      if (ev.pointerId !== pointerId) return;
      const dropTarget = lastHover;
      const wasDragging = dragging;
      cleanup();

      if (wasDragging && state.inGame && !state.busy && !state.gameOver) {
        const probeY = isTouch ? ev.clientY - 14 : ev.clientY;
        const t = dropTarget || findTileAtPoint(ev.clientX, probeY, true);
        if (t) {
          const matching = state.legalForSelected.filter(m => m.toR === t._r && m.toC === t._c);
          if (matching.length > 0) {
            haptic(matching.some(m => m.capture) ? 24 : 12);
            handleMoveChoice(matching);
            return;
          }
        }
        // Dropped off valid square -> keep piece selected so user can simply tap target!
        renderBoard();
      }
    };

    const onCancel = (ev) => {
      if (ev.pointerId !== pointerId) return;
      cleanup();
      renderBoard();
    };

    state.dragCleanup = cleanup;
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  }

  function handleMoveChoice(matchingMoves) {
    if (matchingMoves.length > 1 && matchingMoves[0].promotion) {
      openPromotionPicker(matchingMoves);
      return;
    }
    executeAnimatedMove(matchingMoves[0]);
  }

  function openPromotionPicker(moves) {
    const color = moves[0].piece.color;
    el.promoChoices.innerHTML = '';
    for (const m of moves) {
      const btn = document.createElement('button');
      btn.className = 'promo-btn';
      btn.innerHTML = `${window.CartoonChars.getPieceSVG(m.promotion, color, 'happy')}<span>${PIECE_NAMES[m.promotion]}</span>`;
      btn.addEventListener('click', () => {
        state.audio.playSelect();
        el.promoModal.classList.add('hidden');
        executeAnimatedMove(m);
      });
      el.promoChoices.appendChild(btn);
    }
    el.promoModal.classList.remove('hidden');
  }

  // ---- Match Cancellation Guard ----
  function cancelPendingWork() {
    state.matchId++;
    if (state.aiTimerId !== null) {
      clearTimeout(state.aiTimerId);
      state.aiTimerId = null;
    }
    if (state.resultTimerId !== null) {
      clearTimeout(state.resultTimerId);
      state.resultTimerId = null;
    }
    if (typeof state.dragCleanup === 'function') {
      state.dragCleanup();
    }
    if (el.fxLayer) el.fxLayer.innerHTML = '';
    if (el.promoModal) el.promoModal.classList.add('hidden');
    if (el.body) el.body.classList.remove('anime-impact');
    state.armedPower = null;
    state.busy = false;
  }

  // ---- GPU-Smooth Move Choreography + Anime Dash Afterimages + Spin-Out ----
  function spawnAfterimageGhost(piece, x, y, size, myMatchId) {
    const g = document.createElement('div');
    g.className = 'fx-piece fx-ghost-trail';
    g.style.width = `${size}px`;
    g.style.height = `${size * 1.08}px`;
    g.innerHTML = getPieceSVG(piece.type, piece.color, 'happy');
    g.style.transform = `translate3d(${(x - size / 2).toFixed(1)}px, ${(y - size * 0.78).toFixed(1)}px, 0) scale(0.95)`;
    el.fxLayer.appendChild(g);
    const start = performance.now();
    const fade = (now) => {
      if (myMatchId !== state.matchId) { g.remove(); return; }
      const t = (now - start) / 210;
      if (t >= 1) { g.remove(); return; }
      g.style.opacity = (0.42 * (1 - t)).toFixed(2);
      requestAnimationFrame(fade);
    };
    requestAnimationFrame(fade);
  }

  function animatePieceArc(piece, fromPos, toPos, duration = 200, mood = 'happy', isCaptureDash = false, myMatchId = state.matchId) {
    return new Promise((resolve) => {
      const size = Math.max(52, Math.min(84, fromPos.w * 1.16));
      const node = document.createElement('div');
      node.className = 'fx-piece';
      node.style.width = `${size}px`;
      node.style.height = `${size * 1.08}px`;
      node.innerHTML = getPieceSVG(piece.type, piece.color, mood);
      el.fxLayer.appendChild(node);

      const jumpHeight = isCaptureDash ? (piece.type === 'n' ? 92 : 60) : (piece.type === 'n' ? 76 : 38);
      const start = performance.now();
      let ghostCount = 0;

      const step = (now) => {
        if (myMatchId !== state.matchId) {
          node.remove();
          resolve(false);
          return;
        }
        const t = Math.min(1, (now - start) / duration);
        // Snappy anime ease-out for captures, smooth cubic for normal moves
        const ease = isCaptureDash
          ? (1 - Math.pow(1 - t, 3))
          : (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
        const x = fromPos.x + (toPos.x - fromPos.x) * ease;
        const y = fromPos.y + (toPos.y - fromPos.y) * ease - Math.sin(t * Math.PI) * jumpHeight;
        const scaleY = t < 0.18 ? 1.08 : t > 0.85 ? 0.88 + (t - 0.85) : 1.05;
        const scaleX = 2 - scaleY;
        const tilt = Math.sin(t * Math.PI) * (toPos.x >= fromPos.x ? (isCaptureDash ? 16 : 9) : (isCaptureDash ? -16 : -9));

        node.style.transform = `translate3d(${(x - size / 2).toFixed(1)}px, ${(y - size * 0.78).toFixed(1)}px, 0) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)}) rotate(${tilt.toFixed(1)}deg)`;

        if (isCaptureDash && ((t > 0.25 && ghostCount === 0) || (t > 0.55 && ghostCount === 1))) {
          ghostCount++;
          spawnAfterimageGhost(piece, x, y, size, myMatchId);
        }

        if (t < 1) {
          requestAnimationFrame(step);
        } else {
          node.remove();
          resolve(true);
        }
      };
      requestAnimationFrame(step);
    });
  }

  function animateEjectedVictim(piece, pos, myMatchId = state.matchId) {
    const size = Math.max(52, Math.min(82, pos.w * 1.14));
    const node = document.createElement('div');
    node.className = 'fx-piece';
    node.style.width = `${size}px`;
    node.style.height = `${size * 1.08}px`;
    node.innerHTML = getPieceSVG(piece.type, piece.color, 'dizzy');
    el.fxLayer.appendChild(node);

    const dirX = (Math.random() < 0.5 ? -1 : 1) * (200 + Math.random() * 140);
    const start = performance.now();
    const duration = 560;

    const step = (now) => {
      if (myMatchId !== state.matchId) { node.remove(); return; }
      const t = Math.min(1, (now - start) / duration);
      const x = pos.x + dirX * t;
      const y = pos.y - 250 * t + 430 * t * t;
      const rot = (dirX > 0 ? 1 : -1) * t * 760;
      const scale = Math.max(0.25, 1 - t * 0.55);

      node.style.transform = `translate3d(${(x - size / 2).toFixed(1)}px, ${(y - size * 0.75).toFixed(1)}px, 0) rotate(${rot.toFixed(0)}deg) scale(${scale.toFixed(2)})`;
      node.style.opacity = String(1 - Math.max(0, (t - 0.55) / 0.45));

      if (t < 1) requestAnimationFrame(step);
      else node.remove();
    };
    requestAnimationFrame(step);
  }

  async function executeAnimatedMove(move) {
    const myMatchId = state.matchId;
    state.busy = true;
    state.selected = null;
    state.legalForSelected = [];
    state.hintMove = null;

    const fromPos = getTileCenter(move.fromR, move.fromC);
    const toPos = getTileCenter(move.toR, move.toC);
    const movingPiece = { ...move.piece };
    const capturedPos = move.isEnPassant ? getTileCenter(move.epCapturedR, move.epCapturedC) : toPos;

    // Hide origin piece immediately while flying
    const originTile = getTileEl(move.fromR, move.fromC);
    if (originTile) {
      if (originTile._actor) originTile._actor.style.visibility = 'hidden';
      if (originTile._shadow) originTile._shadow.style.visibility = 'hidden';
    }

    // Play unique comedy move SFX!
    state.audio.playMove(movingPiece.type, {
      isCastle: move.isCastle,
      isDoublePush: move.isDoublePush
    });
    el.lastSfxChip.textContent = move.isCastle ? '🎢 Castle Switcheroo!' : (SFX_LABELS[movingPiece.type] || '🔊 Pop!');

    // If castling, also animate the rook sliding simultaneously!
    const anims = [animatePieceArc(movingPiece, fromPos, toPos, move.capture ? 185 : 195, 'happy', !!move.capture, myMatchId)];
    if (move.isCastle) {
      const rFrom = getTileCenter(move.rookFromR, move.rookFromC);
      const rTo = getTileCenter(move.rookToR, move.rookToC);
      const rookPiece = state.engine.getPiece(move.rookFromR, move.rookFromC);
      const rookTile = getTileEl(move.rookFromR, move.rookFromC);
      if (rookTile && rookTile._actor) rookTile._actor.style.visibility = 'hidden';
      if (rookPiece) anims.push(animatePieceArc({ ...rookPiece }, rFrom, rTo, 200, 'happy', false, myMatchId));
    }

    await Promise.all(anims);

    // Abort cleanly if Home, Restart, Undo, or Level Change happened during animation!
    if (myMatchId !== state.matchId || !state.inGame) return;

    // Apply move to chess engine
    const prevMeter = state.engine.bonkMeter[movingPiece.color] || 0;
    const result = state.engine.makeMove(move, true);
    const newMeter = state.engine.bonkMeter[movingPiece.color] || 0;
    if (state.engine.bonkMode && prevMeter < 100 && newMeter >= 100 && movingPiece.color === WHITE) {
      state.audio.playMeterFull();
      el.lastSfxChip.textContent = '⚡ BONK METER FULL!';
    }

    // Handle Daily/Practice Puzzle Mode validation!
    if (state.mode === 'puzzle' && state.activePuzzle && movingPiece.color === WHITE) {
      const puz = state.activePuzzle;
      renderBoard();
      if (result.isCheckmate) {
        state.busy = false;
        handlePuzzleSolved();
        return;
      }
      const sol = puz.solution[0];
      if (puz.type === 'Mate in 2' && state.puzzleMoveStep === 0 && move.fromR === sol.fromR && move.fromC === sol.fromC && move.toR === sol.toR && move.toC === sol.toC) {
        state.puzzleMoveStep = 1;
        el.moveTicker.textContent = 'Nice! Now finish the Checkmate in 1!';
        state.busy = true;
        const replies = state.engine.getAllLegalMoves(BLACK);
        if (replies.length > 0) {
          state.aiTimerId = setTimeout(() => {
            state.aiTimerId = null;
            if (myMatchId !== state.matchId || !state.inGame) return;
            state.busy = false;
            executeAnimatedMove(replies[0]);
          }, 260);
        } else {
          state.busy = false;
        }
        return;
      }
      // Wrong move! Offer instant retry
      state.audio.playIllegal();
      el.moveTicker.textContent = '❌ Not mate yet! Tap Undo or Retry to try again.';
      state.busy = false;
      return;
    }

    // Trigger Capture VFX & Comedy SFX!
    if (result.captured) {
      const style = move.isEnPassant ? 'yoink' : (CAPTURE_STYLE_BY_PIECE[movingPiece.type] || 'kaboom');
      state.audio.playCapture(style);
      state.vfx.spawnCaptureVFX(capturedPos.x, capturedPos.y, style);
      animateEjectedVictim(result.captured, capturedPos, myMatchId);
      state.matchCaptures++;
      if (movingPiece.color === WHITE || state.mode === 'pvp') {
        state.save.totalCaptures++;
        saveProgress(state.save);
      }
      showBubble(movingPiece.color, pick(ATTACK_QUIPS[movingPiece.type] || ATTACK_QUIPS.p));
      el.lastSfxChip.textContent = `💥 ${style.toUpperCase()}!`;
    } else {
      state.vfx.spawnMovePuff(toPos.x, toPos.y, movingPiece.type);
      if (movingPiece.color === BLACK && Math.random() < 0.35) {
        showBubble(BLACK, pick(IDLE_QUIPS));
      }
    }

    // Promotion sparkle VFX!
    if (move.promotion) {
      state.audio.playPromote();
      state.vfx.spawnPromotionVFX(toPos.x, toPos.y);
      showBubble(movingPiece.color, `Ta-da! Now I'm a ${PIECE_NAMES[move.promotion]}!`);
    }

    // Update ticker
    const who = movingPiece.color === WHITE
      ? (state.mode === 'pvc' ? 'You' : state.pvpNames.w)
      : (state.mode === 'pvc' ? state.levelConfig.name : state.pvpNames.b);
    el.moveTicker.textContent = `${who}: ${PIECE_NAMES[movingPiece.type]} (${result.notation})` +
      (result.captured ? ` — captured ${PIECE_NAMES[result.captured.type]}!` : '');

    // Auto-flip for PvP if enabled
    if (state.mode === 'pvp' && state.autoFlipPvP && !result.isCheckmate && !result.isStalemate) {
      state.flipped = state.engine.turn === BLACK;
    }

    // In Puzzle mode, after Black replies, just return turn to player
    if (state.mode === 'puzzle') {
      renderBoard();
      state.busy = false;
      return;
    }

    renderBoard();
    updateStatsUI();

    // Check / Checkmate / Draw checks
    const status = state.engine.getGameStatus();
    if (status.state === 'checkmate' || status.state === 'stalemate' || status.state === 'draw') {
      state.busy = false;
      clearSavedMatch();
      handleGameEnd(status, myMatchId);
      return;
    }

    if (status.state === 'check') {
      const checkedKing = state.engine.findKing(state.engine.turn);
      if (checkedKing) {
        const kp = getTileCenter(checkedKing.r, checkedKing.c);
        state.vfx.spawnCheckVFX(kp.x, kp.y);
      }
      state.audio.playCheck();
      showBubble(state.engine.turn, pick(PANIC_QUIPS));
      el.lastSfxChip.textContent = '🎺 DUN-DUN-DUUN! CHECK!';
    }

    state.busy = false;
    saveCurrentMatch();

    // Schedule AI turn in PvC
    if (state.mode === 'pvc' && state.engine.turn === BLACK && !state.gameOver) {
      scheduleAIMove();
    }
  }

  function scheduleAIMove() {
    if (state.aiTimerId !== null) clearTimeout(state.aiTimerId);
    const myMatchId = state.matchId;
    state.busy = true;
    updateTurnHUD();
    // Ultra-snappy response! Just 110ms so move animation finishes cleanly
    state.aiTimerId = setTimeout(() => {
      state.aiTimerId = null;
      if (myMatchId !== state.matchId || !state.inGame || state.gameOver || state.engine.turn !== BLACK) {
        return;
      }
      // In Bonk Battle, AI can unleash a smart power when its meter is FULL!
      if (state.engine.bonkMode && state.engine.bonkMeter[BLACK] >= 100 && window.ChessAI.chooseBonkPower) {
        const pwr = window.ChessAI.chooseBonkPower(state.engine);
        if (pwr && pwr.type === 'shield' && state.engine.applyShieldPower(pwr.r, pwr.c)) {
          const sp = getTileCenter(pwr.r, pwr.c);
          state.audio.playShield();
          state.vfx.spawnPowerVFX(sp.x, sp.y, 'shield');
          showBubble(BLACK, '🛡️ Shield up! Try bonking me now!');
          renderBoard();
        } else if (pwr && pwr.type === 'banana' && state.engine.applyBananaPower(pwr.r, pwr.c)) {
          const bp = getTileCenter(pwr.r, pwr.c);
          state.audio.playBanana();
          state.vfx.spawnPowerVFX(bp.x, bp.y, 'banana');
          showBubble(BLACK, '🍌 Watch your step!');
          renderBoard();
        } else if (pwr && pwr.type === 'hop' && pwr.move) {
          const hp = getTileCenter(pwr.move.fromR, pwr.move.fromC);
          state.audio.playHop();
          state.vfx.spawnPowerVFX(hp.x, hp.y, 'hop');
          showBubble(BLACK, '🦘 Boing! Over you I go!');
          state.busy = false;
          executeAnimatedMove(pwr.move);
          return;
        }
      }

      const aiMove = window.ChessAI.chooseBestMove(state.engine, state.levelConfig);
      if (myMatchId !== state.matchId || !state.inGame || state.gameOver) return;
      state.busy = false;
      if (aiMove) {
        executeAnimatedMove(aiMove);
      }
    }, 110);
  }

  // ---- Game End Handling ----
  function handleGameEnd(status, myMatchId = state.matchId) {
    if (myMatchId !== state.matchId) return;
    state.gameOver = true;
    stopClock();
    clearSavedMatch();
    updateContinueButton();

    if (state.mode === 'pvc') {
      const lvl = state.levelConfig.level;
      if (status.winner === WHITE) {
        state.audio.playVictory();
        state.vfx.spawnVictoryFireworks();
        state.save.winStreak++;

        // Calculate 1–3 stars
        let stars = 1;
        if (state.engine.fullMoveNumber <= 40) stars = 2;
        if (!state.usedUndoThisMatch && (state.engine.fullMoveNumber <= 30 || state.matchCaptures >= 5)) stars = 3;
        const prev = state.save.starsByLevel[lvl] || 0;
        if (stars > prev) state.save.starsByLevel[lvl] = stars;

        const reward = state.levelConfig.rewardBase + stars * 25;
        state.save.coins += reward;
        const nextLvl = lvl + 1;
        if (nextLvl > state.save.bestUnlocked) state.save.bestUnlocked = nextLvl;
        state.save.currentLevel = nextLvl;
        saveProgress(state.save);

        el.resultEmoji.textContent = state.levelConfig.isBoss ? '👑' : '🏆';
        el.resultTitle.textContent = state.levelConfig.isBoss ? 'BOSS BONKED!' : 'VICTORY!';
        el.resultSubtitle.textContent = `${status.reason} You out-goofed ${state.levelConfig.name}!`;
        el.resultStars.textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
        el.resultStats.innerHTML = `
          <div><span>Coins</span><strong>+${reward}</strong></div>
          <div><span>Captures</span><strong>${state.matchCaptures}</strong></div>
          <div><span>Streak</span><strong>${state.save.winStreak}🔥</strong></div>
        `;
        el.btnResultPrimary.textContent = `Level ${nextLvl} →`;
        el.btnResultPrimary.onclick = () => {
          state.audio.playClick();
          el.resultModal.classList.add('hidden');
          startPvCLevel(nextLvl);
        };
        el.btnResultSecondary.textContent = 'Main Menu';
        el.btnResultSecondary.onclick = () => {
          state.audio.playClick();
          goHome();
        };
      } else if (status.winner === BLACK) {
        state.audio.playDefeat();
        state.save.winStreak = 0;
        saveProgress(state.save);

        el.resultEmoji.textContent = '😵';
        el.resultTitle.textContent = 'BONKED!';
        el.resultSubtitle.textContent = `${status.reason} ${state.levelConfig.name} got lucky this time!`;
        el.resultStars.textContent = '☆☆☆';
        el.resultStats.innerHTML = `
          <div><span>Level</span><strong>${lvl}</strong></div>
          <div><span>Captures</span><strong>${state.matchCaptures}</strong></div>
          <div><span>Moves</span><strong>${state.engine.fullMoveNumber}</strong></div>
        `;
        el.btnResultPrimary.textContent = 'Rematch! 🔁';
        el.btnResultPrimary.onclick = () => {
          state.audio.playClick();
          el.resultModal.classList.add('hidden');
          startPvCLevel(lvl);
        };
        el.btnResultSecondary.textContent = 'Main Menu';
        el.btnResultSecondary.onclick = () => {
          state.audio.playClick();
          goHome();
        };
      } else {
        state.audio.playDraw();
        const reward = 40;
        state.save.coins += reward;
        saveProgress(state.save);

        el.resultEmoji.textContent = '🤝';
        el.resultTitle.textContent = 'IT’S A DRAW!';
        el.resultSubtitle.textContent = status.reason;
        el.resultStars.textContent = '⭐⭐☆';
        el.resultStats.innerHTML = `
          <div><span>Coins</span><strong>+${reward}</strong></div>
          <div><span>Captures</span><strong>${state.matchCaptures}</strong></div>
          <div><span>Moves</span><strong>${state.engine.fullMoveNumber}</strong></div>
        `;
        el.btnResultPrimary.textContent = 'Play Again 🔁';
        el.btnResultPrimary.onclick = () => {
          state.audio.playClick();
          el.resultModal.classList.add('hidden');
          startPvCLevel(lvl);
        };
        el.btnResultSecondary.textContent = 'Main Menu';
        el.btnResultSecondary.onclick = () => {
          state.audio.playClick();
          goHome();
        };
      }
    } else {
      // PvP Result
      if (status.winner) {
        state.audio.playVictory();
        state.vfx.spawnVictoryFireworks();
        if (status.winner === WHITE) state.save.pvpWhiteWins++;
        else state.save.pvpBlackWins++;
        saveProgress(state.save);
        const winnerName = status.winner === WHITE ? state.pvpNames.w : state.pvpNames.b;
        el.resultEmoji.textContent = '🎉';
        el.resultTitle.textContent = `${winnerName.toUpperCase()} WINS!`;
        el.resultSubtitle.textContent = status.reason;
      } else {
        state.audio.playDraw();
        el.resultEmoji.textContent = '🤝';
        el.resultTitle.textContent = 'DRAW!';
        el.resultSubtitle.textContent = status.reason;
      }
      el.resultStars.textContent = '⚔️';
      el.resultStats.innerHTML = `
        <div><span>${state.pvpNames.w}</span><strong>${state.save.pvpWhiteWins} W</strong></div>
        <div><span>${state.pvpNames.b}</span><strong>${state.save.pvpBlackWins} W</strong></div>
        <div><span>Captures</span><strong>${state.matchCaptures}</strong></div>
      `;
      el.btnResultPrimary.textContent = 'Rematch! 🔁';
      el.btnResultPrimary.onclick = () => {
        state.audio.playClick();
        el.resultModal.classList.add('hidden');
        startPvP(state.pvpNames.w, state.pvpNames.b, el.body.getAttribute('data-biome'), state.timerEnabled ? parseInt(el.pvpTimer.value, 10) : 0, state.autoFlipPvP);
      };
      el.btnResultSecondary.textContent = 'Main Menu';
      el.btnResultSecondary.onclick = () => {
        state.audio.playClick();
        goHome();
      };
    }

    updateStatsUI();
    state.resultTimerId = setTimeout(() => {
      state.resultTimerId = null;
      if (myMatchId !== state.matchId || !state.inGame) return;
      el.resultModal.classList.remove('hidden');
    }, 520);
  }

  // ---- Turn Clocks (PvP Optional) ----
  function stopClock() {
    if (state.clockInterval) {
      clearInterval(state.clockInterval);
      state.clockInterval = null;
    }
  }

  function startClock(seconds, existingClocks = null) {
    stopClock();
    state.timerEnabled = seconds > 0;
    state.timerInitialSec = seconds > 0 ? seconds : 0;
    if (!state.timerEnabled) return;
    state.clocks = existingClocks ? { w: existingClocks.w, b: existingClocks.b } : { w: seconds, b: seconds };
    const myMatchId = state.matchId;
    state.clockInterval = setInterval(() => {
      if (myMatchId !== state.matchId || !state.inGame || state.gameOver || state.busy) return;
      const t = state.engine.turn;
      state.clocks[t] = Math.max(0, state.clocks[t] - 1);
      updateTurnHUD();
      if (state.clocks[t] <= 0) {
        handleGameEnd({ state: 'timeout', winner: opponent(t), reason: "Time's up!" }, myMatchId);
      } else {
        saveCurrentMatch();
      }
    }, 1000);
  }

  // ---- Start Modes ----
  function showGameChrome(show) {
    el.startOverlay.classList.toggle('hidden', show);
    el.hudBar.classList.toggle('hidden', !show);
    el.panelBlack.classList.toggle('hidden', !show);
    el.panelWhite.classList.toggle('hidden', !show);
    el.gameFooter.classList.toggle('hidden', !show);
  }

  function startPvCLevel(lvl) {
    cancelPendingWork();
    stopClock();
    unlockAudioOnce();
    state.mode = 'pvc';
    state.activePuzzle = null;
    state.levelConfig = window.ChessAI.getLevelConfig(lvl);
    state.save.currentLevel = state.levelConfig.level;
    saveProgress(state.save);

    state.engine.reset();
    const isBonk = state.save.preferredMode === 'bonk';
    state.engine.bonkMode = isBonk;
    if (isBonk) {
      state.engine.bonkMeter = { w: 30, b: 30 };
    }

    // Apply Boss Special Rule on every 5th level!
    const bossRuleObj = window.BonkShop ? window.BonkShop.getBossRuleForLevel(state.levelConfig.level) : null;
    if (bossRuleObj && isBonk) {
      state.engine.bossRule = bossRuleObj.id;
      if (bossRuleObj.id === 'armor_plate') {
        const defender = state.engine.getPiece(0, 1) || state.engine.getPiece(1, 4);
        if (defender) state.engine.shield = { pieceId: defender.id, color: BLACK, expiresAfterTurn: WHITE };
      } else if (bossRuleObj.id === 'slippery_start') {
        state.engine.banana = { r: 3, c: 3, owner: BLACK, expiresAfterTurn: WHITE };
      }
      el.contextBannerText.textContent = `👑 ${bossRuleObj.icon} BOSS RULE — ${bossRuleObj.name}: ${bossRuleObj.short}`;
      el.btnPuzzleRetry.classList.add('hidden');
      el.btnPuzzleNext.classList.add('hidden');
      el.contextBanner.classList.remove('hidden');
    } else if (bossRuleObj) {
      el.contextBannerText.textContent = `👑 Boss Match! (Switch to Bonk Battle for ${bossRuleObj.icon} ${bossRuleObj.name} rule!)`;
      el.btnPuzzleRetry.classList.add('hidden');
      el.btnPuzzleNext.classList.add('hidden');
      el.contextBanner.classList.remove('hidden');
    } else {
      el.contextBanner.classList.add('hidden');
    }

    state.flipped = false;
    state.selected = null;
    state.legalForSelected = [];
    state.hintMove = null;
    state.gameOver = false;
    state.usedUndoThisMatch = false;
    state.matchCaptures = 0;
    state.timerEnabled = false;
    state.timerInitialSec = 0;

    setBiome(resolveBiomeId(state.levelConfig.biome.id));
    applyCosmetics();
    state.audio.setTrack(state.levelConfig.track);
    el.trackName.textContent = state.audio.getTrackName();

    el.hudLevelBadge.textContent = (state.levelConfig.isBoss ? '👑 BOSS ' : (isBonk ? '⚡ LVL ' : 'LVL ')) + state.levelConfig.level;
    el.hudBiomeName.textContent = `${state.levelConfig.biome.emoji} ${state.levelConfig.biome.name}`;

    el.blackAvatar.textContent = state.levelConfig.avatar;
    el.blackName.textContent = state.levelConfig.name;
    el.blackSub.textContent = `${state.levelConfig.tier} • ${state.levelConfig.rating}`;
    el.whiteAvatar.textContent = '😄';
    el.whiteName.textContent = 'You (Sunny)';
    el.whiteSub.textContent = `Streak: ${state.save.winStreak} 🔥`;

    el.moveTicker.textContent = `Level ${state.levelConfig.level}: Defeat ${state.levelConfig.name}!`;
    showBubble(BLACK, state.levelConfig.quip);
    el.whiteBubble.classList.add('hidden');
    el.lastSfxChip.textContent = `🎵 ${state.audio.getTrackName()}`;

    el.resultModal.classList.add('hidden');
    state.inGame = true;
    showGameChrome(true);
    updateStatsUI();
    renderBoard();
    saveCurrentMatch();

    // Auto-show 30-second tutorial once on first Bonk Battle launch!
    if (isBonk && !state.save.tutorialSeen) {
      state.save.tutorialSeen = true;
      saveProgress(state.save);
      openTutorial();
    }
  }

  function startPvP(p1, p2, biomeId, timerSec, autoFlip) {
    cancelPendingWork();
    stopClock();
    unlockAudioOnce();
    state.mode = 'pvp';
    state.activePuzzle = null;
    state.pvpNames = { w: p1 || 'Player 1', b: p2 || 'Player 2' };
    state.autoFlipPvP = !!autoFlip;
    state.levelConfig = null;

    state.engine.reset();
    const isBonk = state.save.preferredMode === 'bonk';
    state.engine.bonkMode = isBonk;
    if (isBonk) state.engine.bonkMeter = { w: 30, b: 30 };
    el.contextBanner.classList.add('hidden');
    state.flipped = false;
    state.selected = null;
    state.legalForSelected = [];
    state.hintMove = null;
    state.gameOver = false;
    state.usedUndoThisMatch = false;
    state.matchCaptures = 0;

    const biomeObj = window.ChessAI.BIOMES.find(b => b.id === biomeId) || window.ChessAI.BIOMES[0];
    setBiome(biomeObj.id);
    applyCosmetics();
    state.audio.setTrack(biomeObj.track);
    el.trackName.textContent = state.audio.getTrackName();

    el.hudLevelBadge.textContent = isBonk ? '⚡ PvP' : '⚔️ PvP';
    el.hudBiomeName.textContent = `${biomeObj.emoji} ${biomeObj.name}`;

    el.blackAvatar.textContent = '😈';
    el.blackName.textContent = state.pvpNames.b;
    el.blackSub.textContent = `Black • ${state.save.pvpBlackWins} Wins`;
    el.whiteAvatar.textContent = '😎';
    el.whiteName.textContent = state.pvpNames.w;
    el.whiteSub.textContent = `White • ${state.save.pvpWhiteWins} Wins`;

    el.moveTicker.textContent = `${state.pvpNames.w} vs ${state.pvpNames.b} — Let the bonking begin!`;
    showBubble(WHITE, 'Good luck! Prepare to get bonked!');
    el.blackBubble.classList.add('hidden');
    el.lastSfxChip.textContent = `🎵 ${state.audio.getTrackName()}`;

    el.resultModal.classList.add('hidden');
    state.inGame = true;
    startClock(timerSec);
    showGameChrome(true);
    updateStatsUI();
    renderBoard();
    saveCurrentMatch();
  }

  function continueSavedMatch() {
    const saved = loadSavedMatch();
    if (!saved) {
      updateContinueButton();
      return;
    }
    cancelPendingWork();
    stopClock();
    unlockAudioOnce();

    const loaded = state.engine.loadSerialized(saved.engine);
    if (!loaded) {
      clearSavedMatch();
      updateContinueButton();
      return;
    }

    state.mode = saved.mode === 'pvp' ? 'pvp' : 'pvc';
    state.flipped = !!saved.flipped;
    state.autoFlipPvP = !!saved.autoFlipPvP;
    state.selected = null;
    state.legalForSelected = [];
    state.hintMove = null;
    state.gameOver = false;
    state.usedUndoThisMatch = !!saved.usedUndoThisMatch;
    state.matchCaptures = saved.matchCaptures || 0;

    if (state.mode === 'pvc') {
      state.levelConfig = window.ChessAI.getLevelConfig(saved.level || state.save.currentLevel || 1);
      state.save.currentLevel = state.levelConfig.level;
      saveProgress(state.save);
      setBiome(state.levelConfig.biome.id);
      state.audio.setTrack(state.levelConfig.track);
      el.trackName.textContent = state.audio.getTrackName();
      el.hudLevelBadge.textContent = (state.levelConfig.isBoss ? '👑 BOSS ' : 'LVL ') + state.levelConfig.level;
      el.hudBiomeName.textContent = `${state.levelConfig.biome.emoji} ${state.levelConfig.biome.name}`;
      el.blackAvatar.textContent = state.levelConfig.avatar;
      el.blackName.textContent = state.levelConfig.name;
      el.blackSub.textContent = `${state.levelConfig.tier} • ${state.levelConfig.rating}`;
      el.whiteAvatar.textContent = '😄';
      el.whiteName.textContent = 'You (Sunny)';
      el.whiteSub.textContent = `Streak: ${state.save.winStreak} 🔥`;
      state.timerEnabled = false;
      state.timerInitialSec = 0;
    } else {
      state.levelConfig = null;
      state.pvpNames = {
        w: saved.pvpNames?.w || 'Player 1',
        b: saved.pvpNames?.b || 'Player 2'
      };
      const biomeObj = window.ChessAI.BIOMES.find(b => b.id === saved.biomeId) || window.ChessAI.BIOMES[0];
      setBiome(biomeObj.id);
      state.audio.setTrack(biomeObj.track);
      el.trackName.textContent = state.audio.getTrackName();
      el.hudLevelBadge.textContent = '⚔️ PvP';
      el.hudBiomeName.textContent = `${biomeObj.emoji} ${biomeObj.name}`;
      el.blackAvatar.textContent = '😈';
      el.blackName.textContent = state.pvpNames.b;
      el.blackSub.textContent = `Black • ${state.save.pvpBlackWins} Wins`;
      el.whiteAvatar.textContent = '😎';
      el.whiteName.textContent = state.pvpNames.w;
      el.whiteSub.textContent = `White • ${state.save.pvpWhiteWins} Wins`;
      if (saved.timerEnabled && saved.timerInitialSec > 0) {
        startClock(saved.timerInitialSec, saved.clocks);
      } else {
        state.timerEnabled = false;
        state.timerInitialSec = 0;
      }
    }

    el.moveTicker.textContent = saved.lastTickerText || 'Welcome back! Your match is resumed!';
    el.lastSfxChip.textContent = `🎵 ${state.audio.getTrackName()}`;
    el.resultModal.classList.add('hidden');
    state.inGame = true;
    showGameChrome(true);
    updateStatsUI();
    renderBoard();

    // If the user quit while it was the AI's turn in PvC, resume AI cleanly!
    if (state.mode === 'pvc' && state.engine.turn === BLACK) {
      scheduleAIMove();
    }
  }

  // ---- Offline Daily Puzzle Mode ----
  function startPuzzle(idx) {
    cancelPendingWork();
    stopClock();
    unlockAudioOnce();
    if (!window.BonkPuzzles) return;
    const puz = window.BonkPuzzles.getPuzzleByIndex(idx);
    state.mode = 'puzzle';
    state.activePuzzle = puz;
    state.activePuzzleIndex = ((idx % window.BonkPuzzles.PUZZLES.length) + window.BonkPuzzles.PUZZLES.length) % window.BonkPuzzles.PUZZLES.length;
    state.puzzleMoveStep = 0;
    state.levelConfig = null;
    state.flipped = false;
    state.selected = null;
    state.legalForSelected = [];
    state.hintMove = null;
    state.gameOver = false;
    state.timerEnabled = false;

    window.BonkPuzzles.loadPuzzleIntoEngine(state.engine, puz);
    setBiome(resolveBiomeId('castle'));
    applyCosmetics();

    const isDaily = state.activePuzzleIndex === window.BonkPuzzles.getDailyIndex();
    const solvedToday = isDaily && state.save.dailyPuzzleSolvedDate === window.BonkPuzzles.getTodayKey();
    el.hudLevelBadge.textContent = isDaily ? '📅 DAILY' : '🧩 PUZZLE';
    el.hudBiomeName.textContent = puz.type;

    el.contextBannerText.textContent = `🧩 ${puz.title} (${puz.type})${solvedToday ? ' — Solved Today! ✅' : ''}`;
    el.btnPuzzleRetry.classList.remove('hidden');
    el.btnPuzzleNext.classList.remove('hidden');
    el.contextBanner.classList.remove('hidden');

    el.blackAvatar.textContent = '🧠';
    el.blackName.textContent = 'Puzzle King';
    el.blackSub.textContent = puz.type;
    el.whiteAvatar.textContent = '🤩';
    el.whiteName.textContent = 'You (Solver)';
    el.whiteSub.textContent = `Streak: ${state.save.puzzleStreak} 🔥`;
    el.moveTicker.textContent = `💡 ${puz.hint}`;
    el.blackBubble.classList.add('hidden');
    el.whiteBubble.classList.add('hidden');

    el.resultModal.classList.add('hidden');
    state.inGame = true;
    showGameChrome(true);
    updateStatsUI();
    renderBoard();
  }

  function handlePuzzleSolved() {
    state.gameOver = true;
    state.audio.playVictory();
    state.vfx.spawnVictoryFireworks();
    const isDaily = state.activePuzzleIndex === window.BonkPuzzles.getDailyIndex();
    const today = window.BonkPuzzles.getTodayKey();
    let reward = 20;
    if (isDaily && state.save.dailyPuzzleSolvedDate !== today) {
      reward = 80;
      state.save.dailyPuzzleSolvedDate = today;
      state.save.puzzleStreak = (state.save.puzzleStreak || 0) + 1;
    }
    state.save.coins += reward;
    saveProgress(state.save);
    updateStatsUI();

    el.resultEmoji.textContent = '🧩';
    el.resultTitle.textContent = 'PUZZLE SOLVED!';
    el.resultSubtitle.textContent = `${state.activePuzzle.title} — Checkmate!`;
    el.resultStars.textContent = isDaily ? '📅✨' : '⭐⭐⭐';
    el.resultStats.innerHTML = `
      <div><span>Reward</span><strong>+${reward}🪙</strong></div>
      <div><span>Streak</span><strong>${state.save.puzzleStreak}🔥</strong></div>
      <div><span>Type</span><strong>${state.activePuzzle.type}</strong></div>
    `;
    el.btnResultPrimary.textContent = 'Next Puzzle ▶';
    el.btnResultPrimary.onclick = () => {
      state.audio.playClick();
      el.resultModal.classList.add('hidden');
      startPuzzle(state.activePuzzleIndex + 1);
    };
    el.btnResultSecondary.textContent = 'Main Menu';
    el.btnResultSecondary.onclick = () => {
      state.audio.playClick();
      goHome();
    };
    setTimeout(() => el.resultModal.classList.remove('hidden'), 420);
  }

  // ---- Cosmetic Coin Shop ----
  function openShop() {
    state.audio.playClick();
    unlockAudioOnce();
    renderShop();
    el.shopModal.classList.remove('hidden');
  }

  function renderShop() {
    if (!window.BonkShop) return;
    el.shopCoins.textContent = state.save.coins;
    const tab = state.shopTab || 'costumes';
    document.querySelectorAll('.shop-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    const list = tab === 'costumes' ? window.BonkShop.COSTUMES
               : tab === 'vfx' ? window.BonkShop.VFX_PACKS
               : window.BonkShop.BOARD_THEMES;
    const ownedKey = tab === 'costumes' ? 'costumes' : tab === 'vfx' ? 'vfx' : 'themes';
    const equipKey = tab === 'costumes' ? 'costume' : tab === 'vfx' ? 'vfx' : 'theme';

    el.shopGrid.innerHTML = '';
    for (const item of list) {
      const owned = state.save.owned[ownedKey].includes(item.id);
      const equipped = state.save.equipped[equipKey] === item.id;
      const card = document.createElement('div');
      card.className = 'shop-item' + (equipped ? ' equipped' : '');
      card.innerHTML = `
        <div class="shop-item-icon">${item.icon}</div>
        <div class="shop-item-name">${item.name}</div>
        <div class="shop-item-desc">${item.desc}</div>
        <button class="shop-btn ${equipped ? 'equipped-btn' : ''}" ${!owned && state.save.coins < item.price ? 'disabled' : ''}>
          ${equipped ? '✅ Equipped' : owned ? 'Equip' : `Buy ${item.price} 🪙`}
        </button>
      `;
      card.querySelector('.shop-btn').addEventListener('click', () => {
        if (equipped) return;
        if (!owned) {
          if (state.save.coins < item.price) { state.audio.playIllegal(); return; }
          state.save.coins -= item.price;
          state.save.owned[ownedKey].push(item.id);
          state.audio.playBuy();
        } else {
          state.audio.playSelect();
        }
        state.save.equipped[equipKey] = item.id;
        saveProgress(state.save);
        applyCosmetics();
        if (tab === 'themes') {
          setBiome(resolveBiomeId(state.levelConfig ? state.levelConfig.biome.id : 'meadow'));
        }
        updateStatsUI();
        renderShop();
      });
      el.shopGrid.appendChild(card);
    }
  }

  // ---- 30-Second Tutorial & 3-Star Guide ----
  function openTutorial() {
    state.tutIndex = 0;
    renderTutorialSlide();
    el.tutorialModal.classList.remove('hidden');
  }

  function renderTutorialSlide() {
    if (!window.BonkShop) return;
    const slides = window.BonkShop.TUTORIAL_SLIDES;
    const s = slides[state.tutIndex];
    el.tutEmoji.textContent = s.emoji;
    el.tutTitle.textContent = s.title;
    el.tutBody.textContent = s.body;
    el.tutDots.innerHTML = slides.map((_, i) => `<span class="tut-dot ${i === state.tutIndex ? 'active' : ''}"></span>`).join('');
    el.btnTutPrev.style.visibility = state.tutIndex === 0 ? 'hidden' : 'visible';
    el.btnTutNext.textContent = state.tutIndex === slides.length - 1 ? 'Got it! 🎉' : 'Next ▶';
  }

  function goHome() {
    // Save active unfinished match before returning to menu
    if (state.inGame && !state.gameOver && state.mode !== 'puzzle') {
      saveCurrentMatch();
    }
    cancelPendingWork();
    stopClock();
    state.inGame = false;
    state.gameOver = false;
    state.selected = null;
    state.legalForSelected = [];
    state.hintMove = null;
    state.activePuzzle = null;
    el.contextBanner.classList.add('hidden');
    el.bonkBar.classList.add('hidden');
    el.resultModal.classList.add('hidden');
    el.pvpModal.classList.add('hidden');
    el.levelsModal.classList.add('hidden');
    el.promoModal.classList.add('hidden');
    el.shopModal.classList.add('hidden');
    el.tutorialModal.classList.add('hidden');
    el.audioPopover.classList.add('hidden');

    state.engine.reset();
    showGameChrome(false);
    updateStatsUI();
    updateContinueButton();
    renderBoard();
  }

  // ---- Endless Levels Modal ----
  function renderLevelsPage() {
    const start = Math.max(1, state.levelsPageStart);
    const end = start + 14;
    el.levelsRangeLabel.textContent = `Levels ${start} – ${end}`;
    el.levelsGrid.innerHTML = '';

    for (let lvl = start; lvl <= end; lvl++) {
      const cfg = window.ChessAI.getLevelConfig(lvl);
      const unlocked = lvl <= state.save.bestUnlocked;
      const isCurrent = lvl === state.save.currentLevel;
      const stars = state.save.starsByLevel[lvl] || 0;

      const btn = document.createElement('button');
      btn.className = 'lvl-tile' +
        (cfg.isBoss ? ' boss' : '') +
        (isCurrent ? ' current' : '') +
        (!unlocked ? ' locked' : '');
      btn.disabled = !unlocked;
      btn.title = `${cfg.name} (${cfg.biome.name})`;
      btn.innerHTML = `
        <span class="lvl-num">${cfg.isBoss ? '👑 ' : ''}${lvl}</span>
        <span class="lvl-avatar">${unlocked ? cfg.avatar : '🔒'}</span>
        <span class="lvl-stars">${unlocked ? ('⭐'.repeat(stars) + '☆'.repeat(3 - stars)) : 'Locked'}</span>
      `;
      if (unlocked) {
        btn.addEventListener('click', () => {
          state.audio.playSelect();
          el.levelsModal.classList.add('hidden');
          startPvCLevel(lvl);
        });
      }
      el.levelsGrid.appendChild(btn);
    }
  }

  // ---- Wire Controls ----
  function bindEvents() {
    // Populate biome select for PvP
    el.pvpBiome.innerHTML = window.ChessAI.BIOMES
      .map(b => `<option value="${b.id}">${b.emoji} ${b.name}</option>`)
      .join('');

    // Start Screen Buttons
    el.btnModeBonk.addEventListener('click', () => {
      state.audio.playSelect();
      state.save.preferredMode = 'bonk';
      saveProgress(state.save);
      updateStatsUI();
    });
    el.btnModeClassic.addEventListener('click', () => {
      state.audio.playSelect();
      state.save.preferredMode = 'classic';
      saveProgress(state.save);
      updateStatsUI();
    });

    document.getElementById('btn-open-puzzle').addEventListener('click', () => {
      state.audio.playClick();
      startPuzzle(window.BonkPuzzles.getDailyIndex());
    });
    document.getElementById('btn-open-shop').addEventListener('click', openShop);
    document.getElementById('btn-open-tutorial').addEventListener('click', () => {
      state.audio.playClick();
      openTutorial();
    });

    document.querySelectorAll('.shop-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        state.audio.playClick();
        state.shopTab = btn.dataset.tab;
        renderShop();
      });
    });

    el.btnTutPrev.addEventListener('click', () => {
      state.audio.playClick();
      state.tutIndex = Math.max(0, state.tutIndex - 1);
      renderTutorialSlide();
    });
    el.btnTutNext.addEventListener('click', () => {
      state.audio.playClick();
      const total = window.BonkShop ? window.BonkShop.TUTORIAL_SLIDES.length : 4;
      if (state.tutIndex >= total - 1) {
        el.tutorialModal.classList.add('hidden');
      } else {
        state.tutIndex++;
        renderTutorialSlide();
      }
    });

    el.btnPuzzleRetry.addEventListener('click', () => {
      state.audio.playClick();
      startPuzzle(state.activePuzzleIndex);
    });
    el.btnPuzzleNext.addEventListener('click', () => {
      state.audio.playClick();
      startPuzzle(state.activePuzzleIndex + 1);
    });

    // Bonk Battle Power Buttons
    const togglePower = (pwr) => {
      if (!state.inGame || state.busy || state.gameOver || !state.engine.bonkMode) return;
      if (!canHumanMove(state.engine.turn) || state.engine.bonkMeter[state.engine.turn] < 100) {
        state.audio.playIllegal();
        return;
      }
      state.selected = null;
      state.legalForSelected = [];
      state.armedPower = state.armedPower === pwr ? null : pwr;
      state.audio.playSelect();
      if (state.armedPower === 'shield') el.moveTicker.textContent = '🛡️ Tap one of your pieces (not King) to Shield it!';
      else if (state.armedPower === 'banana') el.moveTicker.textContent = '🍌 Tap any empty square to drop a Banana Peel!';
      else if (state.armedPower === 'hop') el.moveTicker.textContent = '🦘 Tap a glowing pawn to Hop over the piece ahead!';
      renderBoard();
    };
    el.btnPwrShield.addEventListener('click', () => togglePower('shield'));
    el.btnPwrBanana.addEventListener('click', () => togglePower('banana'));
    el.btnPwrHop.addEventListener('click', () => togglePower('hop'));

    document.getElementById('btn-continue').addEventListener('click', () => {
      state.audio.playClick();
      continueSavedMatch();
    });

    document.getElementById('btn-play-pvc').addEventListener('click', () => {
      state.audio.playClick();
      startPvCLevel(state.save.currentLevel);
    });

    document.getElementById('btn-play-pvp').addEventListener('click', () => {
      state.audio.playClick();
      unlockAudioOnce();
      el.pvpModal.classList.remove('hidden');
    });

    document.getElementById('btn-start-pvp-go').addEventListener('click', () => {
      state.audio.playClick();
      el.pvpModal.classList.add('hidden');
      startPvP(
        el.pvpP1Name.value.trim() || 'Player 1',
        el.pvpP2Name.value.trim() || 'Player 2',
        el.pvpBiome.value,
        parseInt(el.pvpTimer.value, 10) || 0,
        el.pvpAutoflip.checked
      );
    });

    const openLevels = () => {
      state.audio.playClick();
      unlockAudioOnce();
      state.levelsPageStart = Math.floor((state.save.currentLevel - 1) / 15) * 15 + 1;
      renderLevelsPage();
      el.levelsModal.classList.remove('hidden');
    };
    document.getElementById('btn-open-levels').addEventListener('click', openLevels);
    document.getElementById('btn-levels').addEventListener('click', openLevels);

    document.getElementById('btn-lvl-prev').addEventListener('click', () => {
      state.audio.playClick();
      state.levelsPageStart = Math.max(1, state.levelsPageStart - 15);
      renderLevelsPage();
    });
    document.getElementById('btn-lvl-next').addEventListener('click', () => {
      state.audio.playClick();
      state.levelsPageStart += 15; // Truly endless!
      renderLevelsPage();
    });
    document.getElementById('btn-jump-frontier').addEventListener('click', () => {
      state.audio.playClick();
      el.levelsModal.classList.add('hidden');
      startPvCLevel(state.save.bestUnlocked);
    });

    el.btnToggleBgmStart.addEventListener('click', () => {
      state.save.bgmEnabled = !state.save.bgmEnabled;
      saveProgress(state.save);
      syncAudioFromSave();
      state.audio.playClick();
    });

    // Close X buttons
    document.querySelectorAll('.close-x').forEach(btn => {
      btn.addEventListener('click', () => {
        state.audio.playClick();
        document.getElementById(btn.dataset.close).classList.add('hidden');
      });
    });

    // HUD buttons
    document.getElementById('btn-home').addEventListener('click', () => {
      state.audio.playClick();
      goHome();
    });

    document.getElementById('btn-undo').addEventListener('click', () => {
      if (!state.inGame || state.engine.history.length === 0) {
        state.audio.playIllegal();
        return;
      }
      // Cancel any pending AI turn or in-flight animation cleanly!
      cancelPendingWork();
      state.audio.playUndo();
      state.usedUndoThisMatch = true;
      state.gameOver = false;
      state.selected = null;
      state.legalForSelected = [];
      state.hintMove = null;
      el.resultModal.classList.add('hidden');

      if (state.mode === 'pvc') {
        state.engine.undo();
        if (state.engine.turn === BLACK && state.engine.history.length > 0) {
          state.engine.undo();
        }
      } else {
        state.engine.undo();
      }
      renderBoard();
      saveCurrentMatch();
      el.moveTicker.textContent = 'Rewound time! *bwwoooop*';
    });

    document.getElementById('btn-hint').addEventListener('click', () => {
      if (!state.inGame || state.busy || state.gameOver) return;
      state.audio.playSelect();
      if (state.mode === 'puzzle' && state.activePuzzle && state.puzzleMoveStep === 0) {
        const s = state.activePuzzle.solution[0];
        state.hintMove = { fromR: s.fromR, fromC: s.fromC, toR: s.toR, toC: s.toC };
        renderHintArrow();
        el.moveTicker.textContent = `💡 ${state.activePuzzle.hint}`;
        return;
      }
      const hint = window.ChessAI.getHintMove(state.engine);
      state.hintMove = hint;
      renderHintArrow();
      if (hint) {
        el.moveTicker.textContent = `💡 Try moving your ${PIECE_NAMES[hint.piece.type]}!`;
      }
    });

    document.getElementById('btn-flip').addEventListener('click', () => {
      state.audio.playClick();
      state.flipped = !state.flipped;
      renderBoard();
      saveCurrentMatch();
    });

    document.getElementById('btn-restart').addEventListener('click', () => {
      state.audio.playClick();
      if (state.mode === 'puzzle') startPuzzle(state.activePuzzleIndex);
      else if (state.mode === 'pvc') startPvCLevel(state.levelConfig.level);
      else startPvP(state.pvpNames.w, state.pvpNames.b, el.body.getAttribute('data-biome'), state.timerInitialSec || 0, state.autoFlipPvP);
    });

    // Audio popover
    document.getElementById('btn-audio').addEventListener('click', (e) => {
      e.stopPropagation();
      unlockAudioOnce();
      el.audioPopover.classList.toggle('hidden');
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.audio-menu-wrap')) {
        el.audioPopover.classList.add('hidden');
      }
    });

    el.chkBgm.addEventListener('change', () => {
      state.save.bgmEnabled = el.chkBgm.checked;
      saveProgress(state.save);
      syncAudioFromSave();
    });
    el.chkSfx.addEventListener('change', () => {
      state.save.sfxEnabled = el.chkSfx.checked;
      saveProgress(state.save);
      syncAudioFromSave();
    });
    el.rngVol.addEventListener('input', () => {
      state.save.volume = parseInt(el.rngVol.value, 10) / 100;
      saveProgress(state.save);
      state.audio.setVolume(state.save.volume);
    });
    document.getElementById('btn-prev-track').addEventListener('click', () => {
      state.audio.setTrack(state.audio.trackIndex - 1);
      el.trackName.textContent = state.audio.getTrackName();
      el.lastSfxChip.textContent = `🎵 ${state.audio.getTrackName()}`;
      state.audio.playClick();
    });
    document.getElementById('btn-next-track').addEventListener('click', () => {
      state.audio.setTrack(state.audio.trackIndex + 1);
      el.trackName.textContent = state.audio.getTrackName();
      el.lastSfxChip.textContent = `🎵 ${state.audio.getTrackName()}`;
      state.audio.playClick();
    });

    // Keep hint arrow aligned on resize
    window.addEventListener('resize', () => {
      if (state.hintMove) renderHintArrow();
    });

    // Mobile lifecycle: pause/resume looping BGM & auto-save match when app goes to background
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        state.audio.stopBGM();
        if (state.inGame && !state.gameOver) saveCurrentMatch();
      } else if (state.save.bgmEnabled && state.audio._unlocked) {
        state.audio.unlock();
        state.audio.startBGM();
      }
    });
  }

  // ---- Init ----
  syncAudioFromSave();
  applyCosmetics();
  bindEvents();
  setBiome(resolveBiomeId(window.ChessAI.getLevelConfig(state.save.currentLevel).biome.id));
  updateStatsUI();
  updateContinueButton();
  renderBoard();
})();
