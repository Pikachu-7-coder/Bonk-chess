/* ==========================================================================
   BONK! Chess 2.5D — Cosmetic Coin Shop, Boss Rules & Tutorial Data
   100% Cosmetic (zero pay-to-win) + offline Boss special rule definitions.
   ========================================================================== */

(function (global) {
  'use strict';

  const COSTUMES = [
    { id: 'classic', name: 'Classic',    icon: '🎩', price: 0,   desc: 'Original goofy cartoon look' },
    { id: 'gold',    name: 'Royal Gold', icon: '👑', price: 150, desc: 'Golden champion glow outline' },
    { id: 'neon',    name: 'Neon Cyber', icon: '⚡', price: 240, desc: 'Electric cyan arcade tint' },
    { id: 'party',   name: 'Party Crew', icon: '🎉', price: 300, desc: 'Festive rainbow sparkle aura' }
  ];

  const VFX_PACKS = [
    { id: 'default', name: 'Anime Classic', icon: '💥', price: 0,   desc: 'Crisp katana slash & starburst' },
    { id: 'sakura',  name: 'Sakura Storm',  icon: '🌸', price: 200, desc: 'Pink petal & heart nova slashes' },
    { id: 'thunder', name: 'Gold Thunder',  icon: '🌩️', price: 260, desc: 'Golden lightning & shockwaves' },
    { id: 'rainbow', name: 'Rainbow Nova',  icon: '🌈', price: 340, desc: 'Multi-color prism triple slash' }
  ];

  const BOARD_THEMES = [
    { id: 'auto',    name: 'Auto Biome',     icon: '🌍', price: 0,   desc: 'Rotates each level' },
    { id: 'meadow',  name: 'Sunny Meadow',   icon: '🌼', price: 0,   desc: 'Lush hills & cream tiles' },
    { id: 'candy',   name: 'Candy Carnival', icon: '🍭', price: 150, desc: 'Cotton-candy sky & tiles' },
    { id: 'desert',  name: 'Golden Oasis',   icon: '🏜️', price: 180, desc: 'Warm dunes & amber wood' },
    { id: 'arctic',  name: 'Chilly Peaks',   icon: '❄️', price: 180, desc: 'Frosty blue crystal board' },
    { id: 'castle',  name: 'Cheeky Castle',  icon: '🏰', price: 220, desc: 'Royal twilight fortress' },
    { id: 'volcano', name: 'Lava Fiesta',    icon: '🌋', price: 260, desc: 'Spicy magma party board' },
    { id: 'cosmic',  name: 'Cosmic Circus',  icon: '🚀', price: 300, desc: 'Starry neon galaxy stage' }
  ];

  // Every 5th level is a Boss with ONE clearly explained special rule!
  const BOSS_RULES = [
    {
      id: 'armor_plate',
      name: 'Armor Plate',
      icon: '🛡️',
      short: 'Boss starts with 1 Shielded defender on Turn 1!'
    },
    {
      id: 'slippery_start',
      name: 'Slippery Start',
      icon: '🍌',
      short: 'Boss drops a Banana Peel in the center on Turn 1!'
    },
    {
      id: 'turbo_meter',
      name: 'Turbo Meter',
      icon: '⚡',
      short: 'Boss Bonk Meter charges 50% faster (+50 per capture/check)!'
    },
    {
      id: 'bouncy_shield',
      name: 'Bouncy Shield',
      icon: '🪖',
      short: 'Boss gains a free Shield on their first capture!'
    }
  ];

  function getBossRuleForLevel(lvl) {
    if (lvl % 5 !== 0) return null;
    const idx = (Math.floor(lvl / 5) - 1) % BOSS_RULES.length;
    return BOSS_RULES[idx];
  }

  const TUTORIAL_SLIDES = [
    {
      emoji: '⚡',
      title: 'Bonk Battle Mode',
      body: 'Every capture (+35) or check (+35) charges your Bonk Meter. At 100%, unleash one cheeky cartoon power on your turn!'
    },
    {
      emoji: '🛡️',
      title: 'Shield Power',
      body: 'Tap Shield, then tap one of your pieces (not your King). It cannot be captured for 1 enemy turn—great for traps!'
    },
    {
      emoji: '🍌',
      title: 'Banana Peel Power',
      body: 'Tap Banana, then tap any empty square. Enemy pieces cannot land on OR slide through it for 1 turn!'
    },
    {
      emoji: '🦘',
      title: 'Hop Power + 3 Stars',
      body: 'Tap Hop, then pick a pawn directly behind another piece to vault onto the empty square 2 steps ahead (never leaves your King in check)!\n\n⭐ Win match  •  ⭐⭐ ≤ 40 moves  •  ⭐⭐⭐ 0 Undos + (≤ 30 moves or 5+ captures)'
    }
  ];

  global.BonkShop = {
    COSTUMES,
    VFX_PACKS,
    BOARD_THEMES,
    BOSS_RULES,
    TUTORIAL_SLIDES,
    getBossRuleForLevel
  };
})(window);
