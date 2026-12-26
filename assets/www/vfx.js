/* ==========================================================================
   Cartoon Comedy Chess 2.5D — High-FPS Anime Kill VFX & Particle Engine
   Optimized for silky 60fps on BOTH desktop and mobile Android WebView:
   - Anime radial manga speed lines on every capture!
   - Glowing crescent katana energy slashes across captured pieces
   - Piece-specific anime finishers (Uppercut, Titan Crush, Thunder Dash,
     Arcane Lightning Smite, Prismatic Triple-Slash, Royal Crown Breaker,
     Shadow Step Yoink)
   - Hit-stop impact flash & expanding anime halo rings
   - GPU-friendly DPR capping & zero heavy canvas shadowBlur
   ========================================================================== */

(function (global) {
  'use strict';

  const COMIC_WORDS = {
    kaboom: ['BONK!', 'K.O.!', 'POW!', 'SMASH!', 'BAM!'],
    slam:   ['KRONK!', 'CRUSH!', 'IMPACT!', 'STOMP!', 'KA-BOOM!'],
    yeet:   ['YEET!', 'SLASH!', 'FLASH!', 'WHOA!', 'BYEEE!'],
    zap:    ['ZAP!', 'SMITE!', 'SHAZAM!', 'THUNDER!', 'ZING!'],
    nova:   ['SLAY!', 'NOVA!', 'FINAL!', 'CRITICAL!', 'FABULOUS!'],
    squish: ['SQUISH!', 'ROYAL K.O.!', 'CROWNED!', 'BOOM!', 'FLOP!'],
    yoink:  ['YOINK!', 'NINJA!', 'SNATCH!', 'GOTCHA!']
  };

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  class VFXEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.particles = [];
      this.rings = [];
      this.texts = [];
      this.bolts = [];
      this.bursts = [];
      this.slashes = [];
      this.speedLines = [];
      this.ambient = [];
      this.biome = 'meadow';
      this.vfxPack = 'default'; // 'default' | 'sakura' | 'thunder' | 'rainbow'
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = 1;
      this.flashAlpha = 0;
      this.flashColor = '#FFFFFF';
      this.shakeCallback = null;
      this.impactZoomCallback = null;
      this._rafId = null;

      this.resize();
      window.addEventListener('resize', () => this.resize());
      this._initAmbient();
      this._lastTime = performance.now();
      this._loop = this._loop.bind(this);
      this._rafId = requestAnimationFrame(this._loop);
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      // Cap DPR at 1.5 for rock-solid locked 60fps on mobile WebView!
      this.dpr = Math.min(1.5, window.devicePixelRatio || 1);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    setBiome(biomeId) {
      this.biome = biomeId || 'meadow';
      this._initAmbient();
    }

    setVFXPack(packId) {
      this.vfxPack = packId || 'default';
    }

    spawnPowerVFX(x, y, type) {
      if (type === 'shield') {
        this.rings.push({ x, y, r: 8, maxR: 78, color: '#5CE1FF', lineWidth: 7, life: 0, maxLife: 0.45 });
        this.texts.push({ text: 'SHIELD!', x, y: y - 34, vy: -55, color: '#5CE1FF', stroke: '#1B1330', scale: 0.4, targetScale: 1.0, rot: -0.05, life: 0, maxLife: 0.85 });
      } else if (type === 'banana') {
        this.rings.push({ x, y, r: 6, maxR: 66, color: '#FFE047', lineWidth: 6, life: 0, maxLife: 0.4 });
        this.texts.push({ text: 'SLIP!', x, y: y - 30, vy: -50, color: '#FFE047', stroke: '#1B1330', scale: 0.4, targetScale: 1.0, rot: 0.08, life: 0, maxLife: 0.8 });
      } else {
        this.rings.push({ x, y, r: 8, maxR: 74, color: '#7EF7A8', lineWidth: 6, life: 0, maxLife: 0.42 });
        this.texts.push({ text: 'HOP!', x, y: y - 34, vy: -70, color: '#7EF7A8', stroke: '#1B1330', scale: 0.4, targetScale: 1.05, rot: -0.06, life: 0, maxLife: 0.82 });
      }
      const cols = type === 'shield' ? ['#5CE1FF', '#FFFFFF', '#72EFDD'] : type === 'banana' ? ['#FFE047', '#FFA94D', '#FFFFFF'] : ['#7EF7A8', '#FFE047', '#FFFFFF'];
      for (let i = 0; i < 16; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 80 + Math.random() * 140;
        this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, size: 6 + Math.random() * 5, color: pick(cols), shape: 'star', life: 0, maxLife: 0.45, gravity: 180, rot: a, vRot: 8 });
      }
    }

    _initAmbient() {
      this.ambient = [];
      const count = 16; // lightweight & crisp
      for (let i = 0; i < count; i++) {
        this.ambient.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          vx: (Math.random() - 0.5) * 14,
          vy: (this.biome === 'volcano' || this.biome === 'cosmic') ? -(14 + Math.random() * 20) : (10 + Math.random() * 14),
          size: 3 + Math.random() * 4,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.22 + Math.random() * 0.35
        });
      }
    }

    screenShake(intensity = 10, durationMs = 240) {
      if (typeof this.shakeCallback === 'function') {
        this.shakeCallback(intensity, durationMs);
      }
    }

    triggerImpactZoom() {
      if (typeof this.impactZoomCallback === 'function') {
        this.impactZoomCallback();
      }
    }

    spawnFlash(color = '#FFFFFF', alpha = 0.28) {
      this.flashColor = color;
      this.flashAlpha = Math.max(this.flashAlpha, alpha);
    }

    // ---- Move puff / trail VFX ----
    spawnMovePuff(x, y, pieceType) {
      const colors = {
        p: ['#FFF3C4', '#FFFFFF', '#FFE066'],
        n: ['#FFE066', '#FFA94D', '#FFFFFF'],
        b: ['#74C0FC', '#D0BFFF', '#FFFFFF'],
        r: ['#DEE2E6', '#ADB5BD', '#FFF3BF'],
        q: ['#FF85C0', '#FFE066', '#72EFDD'],
        k: ['#FFD43B', '#FFF3BF', '#FFFFFF']
      }[pieceType] || ['#FFFFFF', '#FFE066'];

      const count = pieceType === 'q' ? 10 : 7;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 35 + Math.random() * 68;
        this.particles.push({
          x,
          y: y + 8,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp * 0.5 - 20,
          size: 4 + Math.random() * (pieceType === 'r' ? 7 : 4.5),
          color: pick(colors),
          shape: pieceType === 'q' || pieceType === 'b' ? 'star' : 'circle',
          life: 0,
          maxLife: 0.34 + Math.random() * 0.18,
          gravity: pieceType === 'r' ? 110 : -15,
          rot: Math.random() * 6.28,
          vRot: (Math.random() - 0.5) * 6
        });
      }
    }

    // ---- Anime Crescent Slash Helper ----
    _spawnSlash(x, y, angle, length, color, delay = 0, width = 20) {
      this.slashes.push({
        x, y, angle, length, color, width,
        life: -delay,
        maxLife: 0.32
      });
    }

    // ---- Anime Manga Radial Speed Lines Helper ----
    _spawnSpeedLines(x, y, color = '#FFFFFF', count = 26) {
      const maxDist = Math.hypot(this.width, this.height) * 0.85;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
        this.speedLines.push({
          x, y,
          angle: a,
          innerR: 48 + Math.random() * 65,
          outerR: maxDist,
          width: 2 + Math.random() * 6,
          color: i % 3 === 0 ? color : '#FFFFFF',
          life: 0,
          maxLife: 0.28 + Math.random() * 0.12
        });
      }
    }

    // ---- Signature ANIME + COMEDY Capture Finisher VFX ----
    spawnCaptureVFX(x, y, style = 'kaboom', customWord = null) {
      const word = customWord || pick(COMIC_WORDS[style] || COMIC_WORDS.kaboom);

      const palettes = {
        kaboom: ['#FFD43B', '#FF6B6B', '#FFFFFF', '#FF9F43'],
        slam:   ['#FF5722', '#FFA94D', '#FFE066', '#FFFFFF'],
        yeet:   ['#5CE1FF', '#FFE066', '#FFFFFF', '#38BDF8'],
        zap:    ['#C77DFF', '#72EFDD', '#FFE047', '#FFFFFF'],
        nova:   ['#FF5C8D', '#FFE047', '#5CE1FF', '#9B72FF', '#6EE7B7'],
        squish: ['#FFD147', '#FFF3BF', '#FF6B6B', '#FFA94D'],
        yoink:  ['#9B72FF', '#5CE1FF', '#FFFFFF', '#FFE066']
      };
      // Cosmetic Capture VFX Pack Override!
      let cols = palettes[style] || palettes.kaboom;
      let effectiveStyle = style;
      if (this.vfxPack === 'sakura') {
        cols = ['#FF85C0', '#FFB3D9', '#FFFFFF', '#FF4D94'];
        effectiveStyle = 'nova';
      } else if (this.vfxPack === 'thunder') {
        cols = ['#FFE047', '#FFA94D', '#FFFFFF', '#FFF3BF'];
        effectiveStyle = 'zap';
      } else if (this.vfxPack === 'rainbow') {
        cols = ['#FF5C8D', '#FFE047', '#5CE1FF', '#7EF7A8', '#C77DFF'];
        effectiveStyle = 'nova';
      }
      const primary = cols[0];
      const secondary = cols[1];

      // 1. Anime Impact Zoom + White Manga Flash Frame!
      this.spawnFlash(effectiveStyle === 'zap' ? '#E0AAFF' : '#FFFFFF', 0.42);
      this.triggerImpactZoom();

      // 2. Radial Anime Action Speed Lines!
      this._spawnSpeedLines(x, y, primary, effectiveStyle === 'nova' || effectiveStyle === 'slam' ? 32 : 22);

      // 3. Signature Glowing Anime Katana Slash Arcs!
      const baseAngle = -0.68 + (Math.random() - 0.5) * 0.3;
      if (effectiveStyle === 'nova') {
        // Queen Prismatic TRIPLE anime slash!
        this._spawnSlash(x, y, -0.75, 220, cols[0], 0, 26);
        this._spawnSlash(x, y, 0.75, 220, cols[1], 0.05, 24);
        this._spawnSlash(x, y, 0.02, 240, cols[2], 0.1, 28);
      } else if (effectiveStyle === 'yeet') {
        // Knight Thunder Hoof X-Slash!
        this._spawnSlash(x, y, -0.65, 210, '#5CE1FF', 0, 24);
        this._spawnSlash(x, y, 0.65, 195, '#FFE066', 0.05, 20);
      } else if (effectiveStyle === 'slam') {
        // Rook Meteor Heavy Cross-Smash!
        this._spawnSlash(x, y, 1.57, 215, '#FF5722', 0, 30);
        this._spawnSlash(x, y, 0, 190, '#FFA94D', 0.04, 22);
      } else if (effectiveStyle === 'zap') {
        // Bishop Arcane Smite Lightning + Diagonal Rune Slash!
        this._spawnLightning(x, y - 360, x, y + 6);
        this._spawnSlash(x, y, -0.5, 200, cols[0], 0.02, 22);
      } else if (effectiveStyle === 'yoink') {
        // En Passant Shadow Step Slash!
        this._spawnSlash(x, y, -0.2, 200, '#9B72FF', 0, 22);
        this._spawnSlash(x, y, 0.25, 165, '#5CE1FF', 0.06, 16);
      } else {
        // Pawn / King crisp anime slash!
        this._spawnSlash(x, y, baseAngle, 185, primary, 0, 22);
      }

      // 4. Spiky Comic Starburst Badge
      this.bursts.push({
        x, y: y - 8,
        r: 18,
        maxR: style === 'slam' || style === 'nova' ? 98 : 80,
        spikes: style === 'zap' ? 14 : 11,
        color1: primary,
        color2: secondary,
        life: 0,
        maxLife: 0.36,
        rot: Math.random() * Math.PI
      });

      // 5. Dual Anime Energy Shockwave Rings
      this.rings.push({
        x, y, r: 10, maxR: style === 'slam' || style === 'nova' ? 156 : 118,
        color: '#FFFFFF', lineWidth: 8,
        life: 0, maxLife: 0.34
      });
      this.rings.push({
        x, y, r: 4, maxR: style === 'slam' || style === 'nova' ? 186 : 142,
        color: primary, lineWidth: 6,
        life: 0, maxLife: 0.48
      });

      // 6. Crisp High-Speed Energy Shards & Anime Stars
      const shapes = style === 'nova' ? ['confetti', 'star', 'heart'] :
                     style === 'slam' ? ['rock', 'shard', 'star'] :
                     style === 'squish' ? ['coin', 'star', 'shard'] :
                     ['shard', 'star', 'confetti'];

      const count = style === 'nova' ? 34 : style === 'slam' ? 28 : 24;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 140 + Math.random() * 340;
        this.particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 95,
          size: 6 + Math.random() * 9,
          color: pick(cols),
          shape: pick(shapes),
          life: 0,
          maxLife: 0.42 + Math.random() * 0.36,
          gravity: style === 'nova' ? 240 : 420,
          rot: a,
          vRot: (Math.random() - 0.5) * 14
        });
      }

      // 7. Bold Anime Impact Text Popup
      this.texts.push({
        text: word,
        x, y: y - 34,
        vy: -78,
        color: primary,
        stroke: '#1B1330',
        scale: 0.25,
        targetScale: style === 'nova' || style === 'slam' ? 1.32 : 1.15,
        rot: (Math.random() - 0.5) * 0.26,
        life: 0,
        maxLife: 0.85
      });

      this.screenShake(style === 'slam' ? 15 : style === 'nova' ? 13 : 10, 240);
    }

    _spawnLightning(x1, y1, x2, y2) {
      const pts = [{ x: x1, y: y1 }];
      const segs = 9;
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        pts.push({
          x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 60,
          y: y1 + (y2 - y1) * t
        });
      }
      pts.push({ x: x2, y: y2 });
      this.bolts.push({ pts, life: 0, maxLife: 0.28 });
    }

    spawnCheckVFX(x, y) {
      this._spawnSpeedLines(x, y, '#FF4757', 16);
      this._spawnLightning(x, y - 220, x, y - 10);
      this.rings.push({ x, y, r: 10, maxR: 102, color: '#FF4757', lineWidth: 7, life: 0, maxLife: 0.38 });
      this.texts.push({
        text: 'CHECK!',
        x, y: y - 54,
        vy: -60,
        color: '#FF5E57',
        stroke: '#1B1330',
        scale: 0.35,
        targetScale: 1.28,
        rot: -0.09,
        life: 0,
        maxLife: 0.95
      });
      this.screenShake(11, 220);
    }

    spawnPromotionVFX(x, y) {
      this.spawnCaptureVFX(x, y, 'nova', 'LEVEL UP!');
    }

    spawnVictoryFireworks() {
      const cols = ['#FFD43B', '#FF5C8D', '#5CE1FF', '#6EE7B7', '#C77DFF', '#FFA94D'];
      for (let i = 0; i < 80; i++) {
        this.particles.push({
          x: Math.random() * this.width,
          y: -20 - Math.random() * 200,
          vx: (Math.random() - 0.5) * 160,
          vy: 160 + Math.random() * 200,
          size: 7 + Math.random() * 7,
          color: pick(cols),
          shape: pick(['confetti', 'star', 'circle']),
          life: 0,
          maxLife: 1.9 + Math.random() * 1.1,
          gravity: 110,
          rot: Math.random() * 6.28,
          vRot: (Math.random() - 0.5) * 12
        });
      }
      [0.25, 0.5, 0.75].forEach((fx, idx) => {
        setTimeout(() => {
          const cx = this.width * fx;
          const cy = this.height * (0.28 + Math.random() * 0.14);
          this._spawnSlash(cx, cy, -0.7, 160, pick(cols), 0, 16);
          this.rings.push({ x: cx, y: cy, r: 8, maxR: 120, color: pick(cols), lineWidth: 6, life: 0, maxLife: 0.45 });
          for (let i = 0; i < 24; i++) {
            const a = (Math.PI * 2 * i) / 24;
            const sp = 140 + Math.random() * 160;
            this.particles.push({
              x: cx, y: cy,
              vx: Math.cos(a) * sp,
              vy: Math.sin(a) * sp,
              size: 6 + Math.random() * 6,
              color: pick(cols),
              shape: 'star',
              life: 0,
              maxLife: 0.7 + Math.random() * 0.4,
              gravity: 200,
              rot: Math.random() * 6,
              vRot: 8
            });
          }
        }, idx * 180);
      });
    }

    _drawStar(ctx, r) {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }

    _drawHeart(ctx, r) {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.7);
      ctx.bezierCurveTo(-r * 1.1, r * 0.1, -r * 0.9, -r * 0.9, 0, -r * 0.25);
      ctx.bezierCurveTo(r * 0.9, -r * 0.9, r * 1.1, r * 0.1, 0, r * 0.7);
      ctx.fill();
    }

    _drawAmbient(ctx, dt) {
      const colMap = {
        meadow: '#FFFFFF',
        candy: '#FFD6E7',
        desert: '#FFE8A3',
        arctic: '#FFFFFF',
        castle: '#D0BFFF',
        volcano: '#FF9F43',
        cosmic: '#FFE066'
      };
      ctx.fillStyle = colMap[this.biome] || '#FFFFFF';

      for (const a of this.ambient) {
        a.phase += dt * 1.6;
        a.x += (a.vx + Math.sin(a.phase) * 12) * dt;
        a.y += a.vy * dt;
        if (a.y > this.height + 16) a.y = -16;
        if (a.y < -16) a.y = this.height + 16;
        if (a.x > this.width + 16) a.x = -16;
        if (a.x < -16) a.x = this.width + 16;

        ctx.globalAlpha = a.alpha * (0.65 + 0.35 * Math.sin(a.phase * 1.4));
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    _loop(now) {
      const dt = Math.min(0.05, (now - this._lastTime) / 1000);
      this._lastTime = now;
      const ctx = this.ctx;

      ctx.clearRect(0, 0, this.width, this.height);

      // Ambient biome motes
      this._drawAmbient(ctx, dt);

      // 1. Anime Radial Manga Speed Lines
      if (this.speedLines.length > 0) {
        ctx.save();
        for (let i = this.speedLines.length - 1; i >= 0; i--) {
          const s = this.speedLines[i];
          s.life += dt;
          if (s.life >= s.maxLife) { this.speedLines.splice(i, 1); continue; }
          const t = s.life / s.maxLife;
          const alpha = (1 - t) * 0.85;
          const inner = s.innerR + t * 90;
          const cos = Math.cos(s.angle);
          const sin = Math.sin(s.angle);
          const px = -sin * s.width * (1 - t * 0.5);
          const py = cos * s.width * (1 - t * 0.5);

          ctx.globalAlpha = alpha;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.moveTo(s.x + cos * inner, s.y + sin * inner);
          ctx.lineTo(s.x + cos * s.outerR + px, s.y + sin * s.outerR + py);
          ctx.lineTo(s.x + cos * s.outerR - px, s.y + sin * s.outerR - py);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 2. Screen Impact Flash
      if (this.flashAlpha > 0.008) {
        ctx.save();
        ctx.globalAlpha = this.flashAlpha;
        ctx.fillStyle = this.flashColor;
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.restore();
        this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.4);
      }

      // 3. Comic Spiky Starbursts
      for (let i = this.bursts.length - 1; i >= 0; i--) {
        const b = this.bursts[i];
        b.life += dt;
        if (b.life >= b.maxLife) { this.bursts.splice(i, 1); continue; }
        const t = b.life / b.maxLife;
        const rad = b.maxR * Math.sin(Math.min(1, t * 1.7) * Math.PI * 0.5);
        const alpha = 1 - Math.max(0, (t - 0.45) * 1.85);
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot + t * 0.7);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.beginPath();
        const total = b.spikes * 2;
        for (let s = 0; s < total; s++) {
          const a = (Math.PI * 2 * s) / total;
          const rr = s % 2 === 0 ? rad : rad * 0.46;
          if (s === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fillStyle = b.color2;
        ctx.strokeStyle = '#1B1330';
        ctx.lineWidth = 4;
        ctx.fill();
        ctx.stroke();
        ctx.scale(0.66, 0.66);
        ctx.fillStyle = b.color1;
        ctx.fill();
        ctx.restore();
      }

      // 4. Dual Anime Shockwave Rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life += dt;
        if (r.life >= r.maxLife) { this.rings.splice(i, 1); continue; }
        const t = r.life / r.maxLife;
        const curR = r.r + (r.maxR - r.r) * (1 - Math.pow(1 - t, 3));
        ctx.save();
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.lineWidth * (1 - t * 0.72);
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, curR, curR * 0.64, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Anime Lightning Pillar Bolts
      for (let i = this.bolts.length - 1; i >= 0; i--) {
        const bl = this.bolts[i];
        bl.life += dt;
        if (bl.life >= bl.maxLife) { this.bolts.splice(i, 1); continue; }
        const alpha = 1 - bl.life / bl.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        bl.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.strokeStyle = '#C77DFF';
        ctx.lineWidth = 18;
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.restore();
      }

      // 6. Anime Crescent Katana Energy Slashes!
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        const sl = this.slashes[i];
        sl.life += dt;
        if (sl.life < 0) continue; // delayed multi-slash
        if (sl.life >= sl.maxLife) { this.slashes.splice(i, 1); continue; }
        const t = sl.life / sl.maxLife;
        const halfLen = (sl.length * 0.5) * (0.55 + Math.min(1, t * 2.8) * 0.65);
        const thickness = sl.width * (1 - t * 0.85);
        const alpha = t < 0.2 ? 1 : (1 - (t - 0.2) / 0.8);

        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.rotate(sl.angle);
        ctx.globalAlpha = Math.max(0, alpha);

        // Outer glowing colored crescent blade
        ctx.fillStyle = sl.color;
        ctx.beginPath();
        ctx.moveTo(-halfLen, 0);
        ctx.quadraticCurveTo(0, -thickness * 1.5, halfLen, 0);
        ctx.quadraticCurveTo(0, thickness * 0.55, -halfLen, 0);
        ctx.closePath();
        ctx.fill();

        // Crisp blinding white anime slash core
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(-halfLen * 0.88, -thickness * 0.1);
        ctx.quadraticCurveTo(0, -thickness * 0.9, halfLen * 0.88, -thickness * 0.1);
        ctx.quadraticCurveTo(0, thickness * 0.15, -halfLen * 0.88, -thickness * 0.1);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      }

      // 7. Particles (Shards, Stars, Rocks, Coins, Confetti)
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) { this.particles.splice(i, 1); continue; }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;
        const t = p.life / p.maxLife;
        const alpha = t < 0.7 ? 1 : (1 - t) / 0.3;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;

        if (p.shape === 'shard') {
          ctx.beginPath();
          ctx.moveTo(-p.size * 1.5, 0);
          ctx.lineTo(0, -p.size * 0.42);
          ctx.lineTo(p.size * 1.5, 0);
          ctx.lineTo(0, p.size * 0.42);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'star') {
          this._drawStar(ctx, p.size);
        } else if (p.shape === 'heart') {
          this._drawHeart(ctx, p.size);
        } else if (p.shape === 'confetti') {
          ctx.fillRect(-p.size * 0.7, -p.size * 0.35, p.size * 1.4, p.size * 0.7);
        } else if (p.shape === 'rock') {
          ctx.fillRect(-p.size * 0.55, -p.size * 0.55, p.size * 1.1, p.size * 1.1);
        } else if (p.shape === 'coin') {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 0.65, p.size * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.58, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 8. Bold Anime Impact Text Popups
      for (let i = this.texts.length - 1; i >= 0; i--) {
        const tx = this.texts[i];
        tx.life += dt;
        if (tx.life >= tx.maxLife) { this.texts.splice(i, 1); continue; }
        const t = tx.life / tx.maxLife;
        tx.y += tx.vy * dt * (1 - t * 0.8);
        const s = t < 0.16
          ? tx.targetScale * (0.35 + 1.0 * (t / 0.16))
          : t < 0.28
            ? tx.targetScale * (1.35 - 0.35 * ((t - 0.16) / 0.12))
            : tx.targetScale;
        const alpha = t < 0.68 ? 1 : (1 - t) / 0.32;

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(tx.x, tx.y);
        ctx.rotate(tx.rot);
        ctx.scale(s, s);
        ctx.font = '900 36px "Fredoka", "Trebuchet MS", "Arial Rounded MT Bold", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 10;
        ctx.strokeStyle = tx.stroke;
        ctx.strokeText(tx.text, 0, 0);
        ctx.fillStyle = tx.color;
        ctx.fillText(tx.text, 0, 0);
        ctx.restore();
      }

      this._rafId = requestAnimationFrame(this._loop);
    }
  }

  global.VFXEngine = VFXEngine;
})(window);
