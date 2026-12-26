/* ==========================================================================
   Cartoon Comedy Chess 2.5D — Handcrafted SVG Cartoon Character Sprites
   All 6 chess pieces x 2 teams with die-cut sticker outlines, chunky shading,
   2.5D pedestal bases, and dynamic moods (idle / happy / panic / dizzy).
   ========================================================================== */

(function (global) {
  'use strict';

  const PALETTES = {
    w: {
      body: '#FFF8E7',
      bodyDark: '#E9D6B5',
      trim: '#FFD147',
      trimDark: '#DF9B1D',
      accent: '#4FB4FF',
      accentDark: '#2678C9',
      cape: '#FF6B6B',
      capeDark: '#C94141',
      cheek: '#FF9EBB',
      baseTop: '#FFE799',
      baseSide: '#C78A22',
      ink: '#251C3D',
      gem: '#5CE1FF',
      helmet: '#DDE8F6',
      helmetDark: '#A8BBD6'
    },
    b: {
      body: '#5E4B8A',
      bodyDark: '#3A2B5C',
      trim: '#FF9F43',
      trimDark: '#C9671B',
      accent: '#FF5C8D',
      accentDark: '#B8305E',
      cape: '#2AD1B5',
      capeDark: '#178C7A',
      cheek: '#FF7EB6',
      baseTop: '#9A7FE0',
      baseSide: '#322254',
      ink: '#170E2B',
      gem: '#FFE047',
      helmet: '#47366E',
      helmetDark: '#291D45'
    }
  };

  function renderEyes(cx, cy, gap, mood, p, scale = 1) {
    const r = 4.6 * scale;
    const lx = cx - gap;
    const rx = cx + gap;
    if (mood === 'dizzy') {
      const s = 4 * scale;
      return `
        <g stroke="${p.ink}" stroke-width="2.4" stroke-linecap="round">
          <line x1="${lx - s}" y1="${cy - s}" x2="${lx + s}" y2="${cy + s}"/>
          <line x1="${lx + s}" y1="${cy - s}" x2="${lx - s}" y2="${cy + s}"/>
          <line x1="${rx - s}" y1="${cy - s}" x2="${rx + s}" y2="${cy + s}"/>
          <line x1="${rx + s}" y1="${cy - s}" x2="${rx - s}" y2="${cy + s}"/>
        </g>
      `;
    }
    if (mood === 'panic') {
      return `
        <g>
          <circle cx="${lx}" cy="${cy}" r="${r * 1.25}" fill="#FFFFFF" stroke="${p.ink}" stroke-width="2.2"/>
          <circle cx="${rx}" cy="${cy}" r="${r * 1.25}" fill="#FFFFFF" stroke="${p.ink}" stroke-width="2.2"/>
          <circle cx="${lx + 0.6}" cy="${cy - 0.5}" r="${r * 0.42}" fill="${p.ink}"/>
          <circle cx="${rx - 0.6}" cy="${cy - 0.5}" r="${r * 0.42}" fill="${p.ink}"/>
          <circle cx="${lx + 1.5}" cy="${cy - 1.8}" r="${r * 0.22}" fill="#FFFFFF"/>
          <circle cx="${rx - 0.2}" cy="${cy - 1.8}" r="${r * 0.22}" fill="#FFFFFF"/>
          <path d="M ${rx + 9} ${cy - 12} Q ${rx + 15} ${cy - 4} ${rx + 10} ${cy + 1} Q ${rx + 5} ${cy - 4} ${rx + 9} ${cy - 12} Z" fill="#5CE1FF" stroke="${p.ink}" stroke-width="1.6"/>
        </g>
      `;
    }
    if (mood === 'happy') {
      return `
        <g fill="none" stroke="${p.ink}" stroke-width="2.8" stroke-linecap="round">
          <path d="M ${lx - 4.5 * scale} ${cy + 1} Q ${lx} ${cy - 5 * scale} ${lx + 4.5 * scale} ${cy + 1}"/>
          <path d="M ${rx - 4.5 * scale} ${cy + 1} Q ${rx} ${cy - 5 * scale} ${rx + 4.5 * scale} ${cy + 1}"/>
        </g>
      `;
    }
    return `
      <g class="char-eyes">
        <ellipse cx="${lx}" cy="${cy}" rx="${r}" ry="${r * 1.15}" fill="#FFFFFF" stroke="${p.ink}" stroke-width="2"/>
        <ellipse cx="${rx}" cy="${cy}" rx="${r}" ry="${r * 1.15}" fill="#FFFFFF" stroke="${p.ink}" stroke-width="2"/>
        <circle cx="${lx + 0.8}" cy="${cy + 0.6}" r="${r * 0.56}" fill="${p.ink}"/>
        <circle cx="${rx + 0.8}" cy="${cy + 0.6}" r="${r * 0.56}" fill="${p.ink}"/>
        <circle cx="${lx - 1.1}" cy="${cy - 1.6}" r="${r * 0.28}" fill="#FFFFFF"/>
        <circle cx="${rx - 1.1}" cy="${cy - 1.6}" r="${r * 0.28}" fill="#FFFFFF"/>
      </g>
    `;
  }

  function renderPedestal(p) {
    return `
      <g>
        <ellipse cx="50" cy="89" rx="28" ry="8.5" fill="${p.baseSide}" stroke="${p.ink}" stroke-width="3"/>
        <ellipse cx="50" cy="84" rx="28" ry="8.2" fill="${p.baseTop}" stroke="${p.ink}" stroke-width="3"/>
        <ellipse cx="44" cy="82" rx="14" ry="2.8" fill="#FFFFFF" opacity="0.45"/>
      </g>
    `;
  }

  function buildPawn(p, mood) {
    return `
      ${renderPedestal(p)}
      <!-- Cape -->
      <path d="M 32 58 Q 22 72 28 80 L 72 80 Q 78 72 68 58 Z" fill="${p.cape}" stroke="${p.ink}" stroke-width="3" stroke-linejoin="round"/>
      <!-- Plump Body -->
      <path d="M 32 80 Q 30 56 50 54 Q 70 56 68 80 Z" fill="${p.body}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M 55 56 Q 66 60 65 79 L 52 79 Z" fill="${p.bodyDark}" opacity="0.5"/>
      <!-- Little Shield -->
      <path d="M 22 61 L 36 59 L 37 72 Q 30 80 22 73 Z" fill="${p.trim}" stroke="${p.ink}" stroke-width="2.8" stroke-linejoin="round"/>
      <circle cx="29.5" cy="68" r="3" fill="${p.accent}"/>
      <!-- Tiny Bop Mallet -->
      <g transform="rotate(-18 75 64)">
        <rect x="73" y="54" width="4.5" height="22" rx="2" fill="#B5743C" stroke="${p.ink}" stroke-width="2.2"/>
        <rect x="66" y="45" width="18" height="11" rx="4" fill="${p.accent}" stroke="${p.ink}" stroke-width="2.6"/>
        <rect x="68" y="47" width="8" height="3" rx="1.5" fill="#FFFFFF" opacity="0.55"/>
      </g>
      <!-- Head -->
      <circle cx="50" cy="43" r="18.5" fill="${p.body}" stroke="${p.ink}" stroke-width="3.2"/>
      <!-- Blush -->
      <ellipse cx="37" cy="48" rx="4.2" ry="2.4" fill="${p.cheek}" opacity="0.72"/>
      <ellipse cx="63" cy="48" rx="4.2" ry="2.4" fill="${p.cheek}" opacity="0.72"/>
      <!-- Helmet -->
      <path d="M 30 39 Q 31 19 50 18 Q 69 19 70 39 Z" fill="${p.helmet}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M 35 32 Q 40 23 50 22" fill="none" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" opacity="0.65"/>
      <rect x="28" y="34" width="44" height="6.5" rx="3.2" fill="${p.trim}" stroke="${p.ink}" stroke-width="2.8"/>
      <!-- Goofy Plume -->
      <circle cx="50" cy="14" r="6" fill="${p.cape}" stroke="${p.ink}" stroke-width="2.8"/>
      <!-- Face -->
      ${renderEyes(50, 44, 7.2, mood, p, 0.92)}
      ${mood === 'panic'
        ? `<ellipse cx="50" cy="53" rx="4.5" ry="5" fill="#3A1B2E" stroke="${p.ink}" stroke-width="2"/>`
        : `<path d="M 44 51.5 Q 50 57 56 51.5" fill="none" stroke="${p.ink}" stroke-width="2.5" stroke-linecap="round"/>`
      }
    `;
  }

  function buildRook(p, mood) {
    return `
      ${renderPedestal(p)}
      <!-- Stubby Fists -->
      <circle cx="22" cy="59" r="8" fill="${p.bodyDark}" stroke="${p.ink}" stroke-width="3"/>
      <circle cx="78" cy="59" r="8" fill="${p.bodyDark}" stroke="${p.ink}" stroke-width="3"/>
      <!-- Chunky Tower Body -->
      <path d="M 27 81 L 31 32 L 69 32 L 73 81 Z" fill="${p.body}" stroke="${p.ink}" stroke-width="3.4" stroke-linejoin="round"/>
      <path d="M 55 34 L 68 34 L 71 79 L 55 79 Z" fill="${p.bodyDark}" opacity="0.48"/>
      <!-- Stone Brick Lines -->
      <line x1="30" y1="62" x2="43" y2="62" stroke="${p.ink}" stroke-width="2" opacity="0.28"/>
      <line x1="59" y1="68" x2="71" y2="68" stroke="${p.ink}" stroke-width="2" opacity="0.28"/>
      <line x1="33" y1="38" x2="44" y2="38" stroke="${p.ink}" stroke-width="2" opacity="0.25"/>
      <!-- Battlements Crown -->
      <path d="M 23 34 L 23 16 L 33 16 L 33 24 L 44 24 L 44 13 L 56 13 L 56 24 L 67 24 L 67 16 L 77 16 L 77 34 Z"
            fill="${p.trim}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
      <rect x="26" y="29" width="48" height="4.5" rx="2" fill="${p.trimDark}" opacity="0.6"/>
      <!-- Thick Unibrow -->
      <path d="M 35 42 Q 50 47 65 42" fill="none" stroke="${p.ink}" stroke-width="4.5" stroke-linecap="round"/>
      <!-- Eyes -->
      ${renderEyes(50, 49, 8.8, mood, p, 0.96)}
      <!-- Cheeks -->
      <ellipse cx="35" cy="56" rx="4.2" ry="2.2" fill="${p.cheek}" opacity="0.65"/>
      <ellipse cx="65" cy="56" rx="4.2" ry="2.2" fill="${p.cheek}" opacity="0.65"/>
      <!-- Arch Doorway Mouth -->
      ${mood === 'panic'
        ? `<path d="M 41 72 Q 41 59 50 59 Q 59 59 59 72 Z" fill="#2A1633" stroke="${p.ink}" stroke-width="2.6"/>`
        : `<path d="M 39 74 Q 39 61 50 61 Q 61 61 61 74 Z" fill="${p.accentDark}" stroke="${p.ink}" stroke-width="2.8"/>
           <rect x="44" y="62.5" width="12" height="4.5" rx="1.5" fill="#FFFFFF"/>`
      }
      <!-- Belt Trim -->
      <rect x="27" y="74" width="46" height="6" rx="3" fill="${p.accent}" stroke="${p.ink}" stroke-width="2.6"/>
    `;
  }

  function buildKnight(p, mood) {
    return `
      ${renderPedestal(p)}
      <!-- Floppy Wild Mane -->
      <path d="M 55 18 Q 76 18 79 34 Q 70 35 76 46 Q 66 47 72 58 Q 62 58 60 66 L 52 50 Z"
            fill="${p.cape}" stroke="${p.ink}" stroke-width="3" stroke-linejoin="round"/>
      <!-- Horse Torso -->
      <path d="M 32 82 Q 30 56 42 42 Q 52 24 62 28 Q 68 42 66 82 Z" fill="${p.body}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
      <!-- Cute Saddle Scarf -->
      <path d="M 31 64 Q 50 74 68 62 L 69 72 Q 50 82 30 73 Z" fill="${p.accent}" stroke="${p.ink}" stroke-width="2.8" stroke-linejoin="round"/>
      <circle cx="50" cy="70" r="4.5" fill="${p.trim}" stroke="${p.ink}" stroke-width="2.2"/>
      <!-- Ears -->
      <path d="M 41 25 L 36 8 L 49 18 Z" fill="${p.body}" stroke="${p.ink}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M 52 22 L 56 6 L 64 20 Z" fill="${p.bodyDark}" stroke="${p.ink}" stroke-width="3" stroke-linejoin="round"/>
      <!-- Horse Head & Goofy Snout -->
      <ellipse cx="42" cy="40" rx="22" ry="16" transform="rotate(-14 42 40)" fill="${p.body}" stroke="${p.ink}" stroke-width="3.2"/>
      <ellipse cx="29" cy="47" rx="13" ry="10.5" fill="${p.bodyDark}" stroke="${p.ink}" stroke-width="3"/>
      <!-- Helmet Plume Crest -->
      <path d="M 45 14 Q 52 3 63 10 Q 56 15 55 21 Z" fill="${p.trim}" stroke="${p.ink}" stroke-width="2.6" stroke-linejoin="round"/>
      <!-- Nostrils -->
      <circle cx="24" cy="44" r="2.2" fill="${p.ink}"/>
      <circle cx="32" cy="43" r="2.2" fill="${p.ink}"/>
      <!-- Giant Goofy Buck Teeth! -->
      <path d="M 22 52 Q 30 57 38 51" fill="none" stroke="${p.ink}" stroke-width="2.4" stroke-linecap="round"/>
      <rect x="26" y="53" width="5" height="6" rx="1" fill="#FFFFFF" stroke="${p.ink}" stroke-width="1.8"/>
      <rect x="31" y="53" width="5" height="5.5" rx="1" fill="#FFFFFF" stroke="${p.ink}" stroke-width="1.8"/>
      <!-- Googly Eyes -->
      ${renderEyes(47, 32, 7.6, mood, p, 0.96)}
      <!-- Rosy Cheek -->
      <ellipse cx="55" cy="42" rx="4.5" ry="2.5" fill="${p.cheek}" opacity="0.72"/>
    `;
  }

  function buildBishop(p, mood) {
    return `
      ${renderPedestal(p)}
      <!-- Magic Staff -->
      <line x1="78" y1="82" x2="73" y2="28" stroke="#9B6435" stroke-width="4.5" stroke-linecap="round"/>
      <circle cx="72" cy="22" r="9" fill="${p.gem}" stroke="${p.ink}" stroke-width="2.8"/>
      <circle cx="69.5" cy="19" r="3" fill="#FFFFFF" opacity="0.8"/>
      <!-- Robe Body -->
      <path d="M 29 82 Q 31 54 50 50 Q 69 54 71 82 Z" fill="${p.accent}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M 45 52 L 55 52 L 58 81 L 42 81 Z" fill="${p.trim}" stroke="${p.ink}" stroke-width="2.4"/>
      <path d="M 46 66 L 54 66 M 50 61 L 50 71" stroke="${p.ink}" stroke-width="2.6" stroke-linecap="round"/>
      <!-- Head -->
      <circle cx="50" cy="44" r="15.5" fill="${p.body}" stroke="${p.ink}" stroke-width="3.2"/>
      <!-- Tall Quirky Mitre Hat -->
      <path d="M 33 38 Q 33 17 50 8 Q 67 17 67 38 Z" fill="${p.body}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M 33 32 Q 50 26 67 32 L 67 39 Q 50 34 33 39 Z" fill="${p.trim}" stroke="${p.ink}" stroke-width="2.6"/>
      <path d="M 52 13 L 58 27" stroke="${p.ink}" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="50" cy="7" r="4.8" fill="${p.trim}" stroke="${p.ink}" stroke-width="2.5"/>
      <!-- Round Glasses Frames -->
      <circle cx="43" cy="43" r="6.8" fill="none" stroke="${p.trimDark}" stroke-width="2.6"/>
      <circle cx="57" cy="43" r="6.8" fill="none" stroke="${p.trimDark}" stroke-width="2.6"/>
      <line x1="49.8" y1="43" x2="50.2" y2="43" stroke="${p.trimDark}" stroke-width="2.6"/>
      <!-- Eyes -->
      ${renderEyes(50, 43, 7, mood, p, 0.84)}
      <!-- Silly Mustache / Smile -->
      <path d="M 41 52 Q 46 49 50 53 Q 54 49 59 52" fill="none" stroke="${p.ink}" stroke-width="2.6" stroke-linecap="round"/>
    `;
  }

  function buildQueen(p, mood) {
    return `
      ${renderPedestal(p)}
      <!-- Royal Cape -->
      <path d="M 24 81 Q 18 54 34 48 L 66 48 Q 82 54 76 81 Z" fill="${p.cape}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
      <!-- Sparkling Wand -->
      <line x1="78" y1="77" x2="77" y2="30" stroke="${p.trim}" stroke-width="4" stroke-linecap="round"/>
      <polygon points="77,15 80,23 88,24 82,29 84,37 77,32 70,37 72,29 66,24 74,23"
               fill="${p.gem}" stroke="${p.ink}" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Gown Body -->
      <path d="M 32 82 Q 36 53 50 51 Q 64 53 68 82 Z" fill="${p.body}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M 39 58 L 50 66 L 61 58" fill="none" stroke="${p.trim}" stroke-width="4" stroke-linecap="round"/>
      <circle cx="50" cy="68" r="4.5" fill="${p.accent}" stroke="${p.ink}" stroke-width="2"/>
      <!-- Dramatic Hair Puff -->
      <path d="M 29 44 Q 24 27 39 24 L 61 24 Q 76 27 71 44 Z" fill="${p.accentDark}" stroke="${p.ink}" stroke-width="3"/>
      <!-- Head -->
      <circle cx="50" cy="40" r="15.5" fill="${p.body}" stroke="${p.ink}" stroke-width="3.2"/>
      <!-- Glamorous 5-Point Crown -->
      <path d="M 31 30 L 29 14 L 40 22 L 50 7 L 60 22 L 71 14 L 69 30 Z"
            fill="${p.trim}" stroke="${p.ink}" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="29" cy="13" r="3" fill="${p.gem}" stroke="${p.ink}" stroke-width="1.8"/>
      <circle cx="50" cy="6" r="4" fill="${p.accent}" stroke="${p.ink}" stroke-width="1.8"/>
      <circle cx="71" cy="13" r="3" fill="${p.gem}" stroke="${p.ink}" stroke-width="1.8"/>
      <!-- Eyelashes -->
      <path d="M 37 36 L 34 33 M 63 36 L 66 33" stroke="${p.ink}" stroke-width="2.4" stroke-linecap="round"/>
      <!-- Eyes -->
      ${renderEyes(50, 40, 7, mood, p, 0.9)}
      <!-- Cheeks -->
      <ellipse cx="38" cy="46" rx="4" ry="2.2" fill="${p.cheek}" opacity="0.8"/>
      <ellipse cx="62" cy="46" rx="4" ry="2.2" fill="${p.cheek}" opacity="0.8"/>
      <!-- Sassy Smirk -->
      ${mood === 'panic'
        ? `<ellipse cx="50" cy="50" rx="4" ry="4.5" fill="#3A1B2E" stroke="${p.ink}" stroke-width="2"/>`
        : `<path d="M 44 48 Q 51 54 57 47" fill="none" stroke="${p.ink}" stroke-width="2.6" stroke-linecap="round"/>`
      }
    `;
  }

  function buildKing(p, mood) {
    return `
      ${renderPedestal(p)}
      <!-- Fluffy Royal Cape -->
      <path d="M 20 82 Q 16 50 36 46 L 64 46 Q 84 50 80 82 Z" fill="${p.cape}" stroke="${p.ink}" stroke-width="3.4" stroke-linejoin="round"/>
      <!-- Fur Collar Trim -->
      <path d="M 28 52 Q 36 46 44 52 Q 50 47 56 52 Q 64 46 72 52 Q 72 60 50 61 Q 28 60 28 52 Z"
            fill="#FFFFFF" stroke="${p.ink}" stroke-width="2.6" stroke-linejoin="round"/>
      <!-- Chubby Royal Belly -->
      <path d="M 30 82 Q 28 56 50 56 Q 72 56 70 82 Z" fill="${p.body}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
      <rect x="47" y="59" width="6" height="22" fill="${p.trim}" stroke="${p.ink}" stroke-width="2"/>
      <!-- Tiny Royal Scepter -->
      <g transform="rotate(14 78 60)">
        <line x1="78" y1="78" x2="78" y2="44" stroke="${p.trim}" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="78" cy="40" r="6.5" fill="${p.gem}" stroke="${p.ink}" stroke-width="2.5"/>
      </g>
      <!-- Chubby Head -->
      <circle cx="50" cy="41" r="17" fill="${p.body}" stroke="${p.ink}" stroke-width="3.2"/>
      <!-- Big Crooked Royal Crown -->
      <g transform="rotate(${mood === 'panic' ? -10 : -5} 50 22)">
        <path d="M 30 28 L 28 11 L 41 19 L 50 7 L 59 19 L 72 11 L 70 28 Z"
              fill="${p.trim}" stroke="${p.ink}" stroke-width="3.2" stroke-linejoin="round"/>
        <rect x="29" y="24" width="42" height="5.5" rx="2" fill="${p.trimDark}" stroke="${p.ink}" stroke-width="2"/>
        <circle cx="50" cy="19" r="3.6" fill="${p.accent}" stroke="${p.ink}" stroke-width="1.8"/>
        <!-- Iconic Royal Cross -->
        <path d="M 50 1 L 50 9 M 46 5 L 54 5" stroke="${p.ink}" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M 50 1 L 50 9 M 46 5 L 54 5" stroke="${p.trim}" stroke-width="1.8" stroke-linecap="round"/>
      </g>
      <!-- Eyes -->
      ${renderEyes(50, 39, 7.6, mood, p, 0.96)}
      <!-- Rosy Cheeks -->
      <ellipse cx="36" cy="46" rx="4.6" ry="2.6" fill="${p.cheek}" opacity="0.78"/>
      <ellipse cx="64" cy="46" rx="4.6" ry="2.6" fill="${p.cheek}" opacity="0.78"/>
      <!-- Majestic Fluffy Mustache -->
      <path d="M 50 47 Q 41 43 36 51 Q 44 54 50 50 Q 56 54 64 51 Q 59 43 50 47 Z"
            fill="${p.color === 'b' ? '#2A1B42' : '#FFFFFF'}" stroke="${p.ink}" stroke-width="2.5" stroke-linejoin="round"/>
      ${mood === 'panic'
        ? `<ellipse cx="50" cy="54" rx="5" ry="4.5" fill="#3A1B2E" stroke="${p.ink}" stroke-width="2"/>`
        : ''
      }
    `;
  }

  const BUILDERS = {
    p: buildPawn,
    r: buildRook,
    n: buildKnight,
    b: buildBishop,
    q: buildQueen,
    k: buildKing
  };

  function getPieceSVG(type, color, mood = 'idle', extraClass = '') {
    const p = { ...(PALETTES[color] || PALETTES.w), color };
    const builder = BUILDERS[type] || buildPawn;
    const inner = builder(p, mood);
    return `<svg class="piece-svg ${extraClass}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
  }

  global.CartoonChars = {
    getPieceSVG,
    PALETTES
  };
})(window);
