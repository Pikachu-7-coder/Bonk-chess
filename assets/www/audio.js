/* ==========================================================================
   Cartoon Comedy Chess 2.5D — Web Audio Comedy SFX & Looping BGM Engine
   - Zero external audio files needed (100% Web Audio synthesis, instant load!)
   - Unique comedic sound signature for EVERY chess piece move
   - 7 hilarious capture SFX combos (bonk, crunch, yeet, zap, nova, squish, yoink)
   - Seamless lookahead-scheduled looping BGM across 4 cheeky cartoon tracks
   ========================================================================== */

(function (global) {
  'use strict';

  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  // 4 Catchy, cheeky, cartoon looping tracks (16-step / 32-step patterns)
  const TRACKS = [
    {
      name: 'Bouncy Kingdom',
      bpm: 126,
      bassWave: 'triangle',
      leadWave: 'sine',
      bass: [48, 0, 55, 0, 48, 0, 55, 0, 53, 0, 60, 0, 55, 0, 52, 0,
             45, 0, 52, 0, 48, 0, 55, 0, 50, 0, 55, 0, 48, 0, 48, 55],
      lead: [72, 0, 76, 79, 81, 0, 79, 0, 76, 74, 72, 0, 74, 0, 79, 0,
             72, 0, 76, 79, 84, 0, 81, 79, 76, 0, 74, 71, 72, 0, 0, 0],
      wood: [1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1,
             1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 1, 0]
    },
    {
      name: 'Sneaky Castle',
      bpm: 112,
      bassWave: 'sawtooth',
      leadWave: 'triangle',
      bass: [45, 0, 48, 0, 52, 0, 48, 0, 45, 0, 47, 0, 48, 0, 52, 0,
             41, 0, 45, 0, 48, 0, 45, 0, 43, 0, 47, 0, 40, 0, 44, 0],
      lead: [69, 0, 72, 71, 69, 0, 64, 0, 69, 72, 76, 0, 75, 0, 76, 0,
             77, 0, 76, 74, 72, 0, 69, 0, 71, 0, 68, 64, 69, 0, 0, 0],
      wood: [1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0,
             1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1]
    },
    {
      name: 'Candy Carnival',
      bpm: 138,
      bassWave: 'triangle',
      leadWave: 'square',
      bass: [53, 0, 60, 0, 53, 0, 60, 0, 55, 0, 62, 0, 55, 0, 62, 0,
             57, 0, 64, 0, 58, 0, 65, 0, 60, 0, 55, 0, 53, 0, 60, 0],
      lead: [77, 0, 81, 0, 84, 81, 77, 0, 79, 0, 82, 0, 86, 82, 79, 0,
             81, 84, 86, 0, 84, 81, 79, 77, 79, 0, 76, 0, 77, 0, 0, 0],
      wood: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1,
             1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0]
    },
    {
      name: 'Boss Showdown',
      bpm: 146,
      bassWave: 'sawtooth',
      leadWave: 'triangle',
      bass: [40, 40, 47, 0, 43, 0, 47, 0, 40, 40, 48, 0, 47, 0, 43, 42,
             45, 45, 52, 0, 48, 0, 52, 0, 47, 0, 45, 0, 43, 0, 42, 47],
      lead: [76, 0, 76, 79, 83, 0, 79, 76, 74, 0, 76, 79, 81, 0, 79, 0,
             76, 79, 83, 84, 83, 0, 79, 76, 74, 0, 72, 71, 76, 0, 0, 0],
      wood: [1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 0,
             1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0]
    }
  ];

  class ComedyAudio {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.bgmGain = null;
      this.sfxGain = null;
      this.sfxEnabled = true;
      this.bgmEnabled = true;
      this.volume = 0.7;
      this.trackIndex = 0;

      // Scheduler state
      this._bgmTimer = null;
      this._stepIndex = 0;
      this._nextNoteTime = 0;
      this._unlocked = false;
    }

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.bgmGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.bgmGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this._applyVolumes();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this._unlocked = true;
      if (this.bgmEnabled && !this._bgmTimer) {
        this.startBGM();
      }
      return true;
    }

    _applyVolumes() {
      if (!this.masterGain) return;
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
      this.bgmGain.gain.setTargetAtTime(this.bgmEnabled ? 0.24 : 0, this.ctx.currentTime, 0.04);
      this.sfxGain.gain.setTargetAtTime(this.sfxEnabled ? 0.85 : 0, this.ctx.currentTime, 0.02);
    }

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, v));
      this._applyVolumes();
    }

    setBGM(enabled) {
      this.bgmEnabled = !!enabled;
      this._applyVolumes();
      if (this.bgmEnabled) {
        this.unlock();
        this.startBGM();
      } else {
        this.stopBGM();
      }
    }

    setSFX(enabled) {
      this.sfxEnabled = !!enabled;
      this._applyVolumes();
    }

    setTrack(index) {
      this.trackIndex = ((index % TRACKS.length) + TRACKS.length) % TRACKS.length;
      this._stepIndex = 0;
    }

    getTrackName() {
      return TRACKS[this.trackIndex].name;
    }

    startBGM() {
      if (!this.ctx || !this.bgmEnabled || this._bgmTimer) return;
      this._nextNoteTime = this.ctx.currentTime + 0.06;
      const scheduleAhead = 0.14;

      const tick = () => {
        if (!this.bgmEnabled || !this.ctx) return;
        const track = TRACKS[this.trackIndex];
        const stepDur = (60 / track.bpm) / 2; // eighth notes
        while (this._nextNoteTime < this.ctx.currentTime + scheduleAhead) {
          this._scheduleBGMStep(track, this._stepIndex, this._nextNoteTime, stepDur);
          this._nextNoteTime += stepDur;
          this._stepIndex = (this._stepIndex + 1) % track.lead.length;
        }
      };

      this._bgmTimer = setInterval(tick, 35);
    }

    stopBGM() {
      if (this._bgmTimer) {
        clearInterval(this._bgmTimer);
        this._bgmTimer = null;
      }
    }

    _scheduleBGMStep(track, step, t, dur) {
      // Bassline
      const bNote = track.bass[step];
      if (bNote > 0) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = track.bassWave;
        osc.frequency.setValueAtTime(midiToFreq(bNote), t);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(420, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.28, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.85);
        osc.connect(filter);
        filter.connect(g);
        g.connect(this.bgmGain);
        osc.start(t);
        osc.stop(t + dur * 0.9);
      }

      // Cheerful cartoon melody (marimba/glockenspiel feel)
      const lNote = track.lead[step];
      if (lNote > 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = track.leadWave;
        const f = midiToFreq(lNote);
        osc.frequency.setValueAtTime(f, t);
        // Subtle playful pitch chirp on upbeat notes
        if (step % 8 === 3) {
          osc.frequency.exponentialRampToValueAtTime(f * 1.03, t + 0.05);
          osc.frequency.exponentialRampToValueAtTime(f, t + 0.1);
        }
        const vol = track.leadWave === 'square' ? 0.09 : 0.18;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.95);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(t);
        osc.stop(t + dur);
      }

      // Woodblock / playful percussion tick
      if (track.wood[step]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const hi = step % 4 === 0 ? 780 : 1080;
        osc.frequency.setValueAtTime(hi, t);
        osc.frequency.exponentialRampToValueAtTime(hi * 0.45, t + 0.045);
        g.gain.setValueAtTime(0.11, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(t);
        osc.stop(t + 0.06);
      }

      // Tiny comedic slide whistle accent every 32 steps
      if (step === 29 && Math.random() < 0.35) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(920, t);
        osc.frequency.exponentialRampToValueAtTime(1480, t + 0.14);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.08, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(g);
        g.connect(this.bgmGain);
        osc.start(t);
        osc.stop(t + 0.18);
      }
    }

    // ---- Helper primitives ----
    _ready() {
      if (!this.sfxEnabled) return false;
      this.unlock();
      return !!this.ctx;
    }

    _tone(type, f1, f2, dur, vol = 0.25, delay = 0) {
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, f1), t);
      if (f2 !== null && f2 !== f1) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + dur);
      }
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + Math.min(0.015, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    _noise(dur, freq = 1200, q = 1.2, vol = 0.25, delay = 0) {
      const t = this.ctx.currentTime + delay;
      const bufSize = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq, t);
      filter.Q.setValueAtTime(q, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      src.start(t);
      src.stop(t + dur + 0.02);
    }

    _randJitter(base, pct = 0.08) {
      return base * (1 + (Math.random() - 0.5) * pct * 2);
    }

    // ---- UI & Feedback SFX ----
    playClick() {
      if (!this._ready()) return;
      this._tone('sine', this._randJitter(520), 760, 0.075, 0.18);
    }

    playSelect() {
      if (!this._ready()) return;
      this._tone('triangle', this._randJitter(440), 660, 0.09, 0.22);
      this._tone('sine', 880, 1020, 0.06, 0.09, 0.03);
    }

    playIllegal() {
      if (!this._ready()) return;
      this._tone('sawtooth', 190, 120, 0.16, 0.18);
      this._tone('square', 145, 95, 0.18, 0.12, 0.09);
    }

    playUndo() {
      if (!this._ready()) return;
      this._tone('sine', 720, 260, 0.16, 0.2);
      this._tone('triangle', 540, 200, 0.16, 0.12, 0.06);
    }

    // ---- UNIQUE COMEDY MOVE SFX FOR EVERY PIECE ----
    playMove(pieceType, extra = {}) {
      if (!this._ready()) return;

      if (extra.isCastle) {
        // Roller-coaster switcheroo whoosh + duo horn!
        this._tone('sine', 300, 980, 0.2, 0.22);
        this._tone('triangle', 523, 523, 0.12, 0.2, 0.14);
        this._tone('triangle', 659, 659, 0.16, 0.24, 0.24);
        this._tone('sine', 784, 1046, 0.22, 0.18, 0.34);
        this._noise(0.18, 1600, 2, 0.12, 0.02);
        return;
      }

      const j = (f) => this._randJitter(f, 0.07);

      switch (pieceType) {
        case 'p':
          // Cute squeaky rubber-duck step + bloop-boop!
          if (extra.isDoublePush) {
            this._tone('sine', j(300), j(680), 0.11, 0.24);
            this._tone('sine', j(420), j(860), 0.12, 0.22, 0.08);
            this._tone('triangle', j(700), j(920), 0.07, 0.12, 0.16);
          } else {
            this._tone('sine', j(340), j(590), 0.095, 0.22);
            this._tone('triangle', j(680), j(480), 0.07, 0.12, 0.06);
          }
          break;

        case 'n':
          // Clip-clop hooves + springy cartoon BOING + goofy horse chirp!
          this._noise(0.04, 1100, 4, 0.26, 0);
          this._noise(0.04, 1450, 4, 0.26, 0.07);
          this._tone('sine', j(220), j(620), 0.15, 0.24, 0.11);
          this._tone('triangle', j(620), j(390), 0.11, 0.18, 0.21);
          // Mini neigh wobble
          this._tone('sawtooth', j(900), j(1250), 0.08, 0.06, 0.24);
          this._tone('sawtooth', j(1250), j(720), 0.1, 0.05, 0.31);
          break;

        case 'b':
          // Magical wizard slide whistle zwoop + sparkly chimes!
          this._tone('sine', j(380), j(1180), 0.22, 0.2);
          this._tone('sine', j(1320), j(1320), 0.14, 0.11, 0.14);
          this._tone('sine', j(1760), j(1760), 0.16, 0.1, 0.2);
          break;

        case 'r':
          // Heavy goofy STOMP-THUD-RUMBLE + tuba toot!
          this._tone('triangle', j(135), 48, 0.16, 0.42, 0);
          this._noise(0.12, 240, 1.2, 0.26, 0);
          this._tone('sawtooth', j(110), 82, 0.18, 0.14, 0.1);
          this._tone('triangle', j(125), 52, 0.14, 0.32, 0.15);
          break;

        case 'q':
          // Glamorous royal harp sweep + tiara sparkle ting!
          [523, 659, 784, 988, 1046].forEach((f, idx) => {
            this._tone('sine', j(f), f * 1.01, 0.16, 0.12, idx * 0.038);
          });
          this._noise(0.12, 3400, 3, 0.06, 0.02);
          this._tone('triangle', 2093, 2120, 0.22, 0.08, 0.19);
          break;

        case 'k':
          // Pompous royal tuba "OOM-pah" + crown clink!
          this._tone('sawtooth', j(130), j(118), 0.14, 0.16, 0);
          this._tone('sawtooth', j(196), j(196), 0.1, 0.12, 0.13);
          this._tone('sine', 1568, 1590, 0.12, 0.09, 0.22);
          break;
      }
    }

    // ---- SPECIAL ANIME + COMEDY CAPTURE SFX (7+ unique effects!) ----
    playAnimeSlash(delay = 0) {
      // Crisp katana SHING + sub-bass impact drop!
      this._noise(0.11, 4200, 3.8, 0.24, delay);
      this._tone('sine', 2400, 520, 0.14, 0.16, delay);
      this._tone('triangle', 125, 34, 0.24, 0.34, delay + 0.02);
    }

    playCapture(style = 'kaboom') {
      if (!this._ready()) return;
      this.playAnimeSlash(0);

      switch (style) {
        case 'slam': // Rook CRUNCH!
          this._tone('sawtooth', 160, 36, 0.32, 0.42);
          this._noise(0.28, 360, 0.9, 0.38);
          this._tone('square', 98, 42, 0.22, 0.22, 0.08);
          // Cartoon spring wobble after
          this._tone('sine', 240, 560, 0.12, 0.16, 0.22);
          this._tone('sine', 560, 300, 0.14, 0.14, 0.32);
          break;

        case 'yeet': // Knight YEET!
          this._tone('sine', 240, 1420, 0.28, 0.28);
          this._noise(0.2, 1800, 2, 0.22);
          this._tone('triangle', 880, 340, 0.16, 0.24, 0.14);
          this._tone('sine', 1500, 420, 0.24, 0.14, 0.26); // flying away whistle
          break;

        case 'zap': // Bishop magic ZAP!
          this._tone('sawtooth', 1600, 180, 0.18, 0.24);
          this._tone('square', 980, 260, 0.2, 0.18, 0.05);
          this._noise(0.18, 2800, 3.2, 0.22, 0.02);
          [1046, 1318, 1568].forEach((f, i) => {
            this._tone('sine', f, f * 1.04, 0.12, 0.12, 0.12 + i * 0.04);
          });
          break;

        case 'nova': // Queen fabulous STARBURST!
          this._noise(0.16, 2600, 1.5, 0.2);
          this._tone('sine', 360, 90, 0.22, 0.3);
          [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => {
            this._tone('triangle', f, f * 1.02, 0.18, 0.14, 0.04 + i * 0.032);
          });
          break;

        case 'squish': // King royal belly-flop SQUISH!
          this._tone('sine', 320, 72, 0.2, 0.38);
          this._tone('sawtooth', 220, 105, 0.14, 0.2, 0.08);
          this._tone('sine', 140, 520, 0.11, 0.2, 0.18); // comic pop-back
          this._tone('triangle', 1200, 1480, 0.14, 0.12, 0.25); // coin clink
          break;

        case 'yoink': // En passant sneaky YOINK!
          this._tone('sine', 420, 1320, 0.16, 0.24);
          this._tone('triangle', 1320, 620, 0.12, 0.18, 0.13);
          this._tone('sine', 780, 1560, 0.14, 0.16, 0.22);
          break;

        default: // Classic comic BONK + KABOOM!
          // Hollow coconut/mallet BONK
          this._tone('sine', 640, 210, 0.11, 0.35);
          this._tone('triangle', 480, 160, 0.14, 0.26, 0.02);
          // Pow burst
          this._noise(0.16, 950, 1.1, 0.28, 0.03);
          // Flying cartoon slide whistle
          this._tone('sine', 520, 1480, 0.2, 0.15, 0.1);
          this._tone('sine', 1480, 380, 0.26, 0.14, 0.28);
          break;
      }
    }

    playPromote() {
      if (!this._ready()) return;
      [523, 659, 784, 1046, 1318].forEach((f, i) => {
        this._tone('triangle', f, f, 0.18, 0.2, i * 0.06);
      });
      this._tone('sine', 1568, 1568, 0.35, 0.18, 0.3);
    }

    playCheck() {
      if (!this._ready()) return;
      // Dramatic comical DUN-DUN-DUUUUN + alarm chirp!
      this._tone('sawtooth', 196, 196, 0.15, 0.24, 0);
      this._tone('sawtooth', 196, 196, 0.15, 0.24, 0.16);
      this._tone('sawtooth', 155, 148, 0.45, 0.28, 0.34);
      this._tone('triangle', 1046, 1420, 0.1, 0.14, 0.48); // startled squeak!
    }

    playVictory() {
      if (!this._ready()) return;
      const melody = [
        [523, 0.0, 0.14], [523, 0.15, 0.14], [523, 0.3, 0.14],
        [659, 0.45, 0.22], [784, 0.68, 0.2], [1046, 0.9, 0.52]
      ];
      melody.forEach(([f, d, len]) => {
        this._tone('triangle', f, f, len, 0.24, d);
        this._tone('sine', f * 1.5, f * 1.5, len * 0.8, 0.08, d);
      });
      // Celebratory pops
      for (let i = 0; i < 6; i++) {
        this._noise(0.06, 2200 + i * 250, 2.5, 0.14, 0.95 + i * 0.09);
      }
    }

    playDefeat() {
      if (!this._ready()) return;
      // Classic comedy sad trombone: WAH-WAH-WAH-WAAAAH
      this._tone('sawtooth', 293, 286, 0.26, 0.22, 0.0);
      this._tone('sawtooth', 277, 270, 0.26, 0.22, 0.3);
      this._tone('sawtooth', 261, 255, 0.26, 0.22, 0.6);
      this._tone('sawtooth', 246, 185, 0.72, 0.26, 0.92);
    }

    playDraw() {
      if (!this._ready()) return;
      this._tone('triangle', 440, 440, 0.16, 0.2, 0);
      this._tone('triangle', 392, 392, 0.16, 0.2, 0.18);
      this._tone('triangle', 349, 440, 0.28, 0.2, 0.38);
    }

    // ---- Bonk Battle Power, Shop & Puzzle SFX ----
    playShield() {
      if (!this._ready()) return;
      this._tone('sine', 440, 880, 0.18, 0.22, 0);
      this._tone('triangle', 660, 1320, 0.22, 0.16, 0.07);
      this._tone('sine', 1320, 1760, 0.18, 0.1, 0.16);
    }

    playBanana() {
      if (!this._ready()) return;
      // Comical cartoon slip-splat!
      this._tone('sine', 960, 320, 0.18, 0.22, 0);
      this._tone('triangle', 320, 740, 0.12, 0.18, 0.14);
      this._noise(0.08, 1200, 2, 0.18, 0.04);
    }

    playHop() {
      if (!this._ready()) return;
      this._tone('sine', 240, 820, 0.18, 0.28, 0);
      this._tone('triangle', 820, 480, 0.14, 0.18, 0.14);
      this._tone('sine', 640, 1180, 0.12, 0.14, 0.2);
    }

    playMeterFull() {
      if (!this._ready()) return;
      [587, 784, 1046, 1318].forEach((f, i) => {
        this._tone('triangle', f, f * 1.03, 0.15, 0.16, i * 0.055);
      });
    }

    playBuy() {
      if (!this._ready()) return;
      this._tone('sine', 988, 988, 0.09, 0.2, 0);
      this._tone('sine', 1319, 1319, 0.24, 0.22, 0.08);
    }
  }

  global.ComedyAudio = ComedyAudio;
  global.BGM_TRACKS = TRACKS;
})(window);
