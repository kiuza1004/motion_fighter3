/**
 * Procedural 64x64 city wall textures, monster sprites, and spell sprites.
 * Zero external image assets -> instant load, 100% offline/GitHub Pages compatible.
 */

export const TEX_SIZE = 64;

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function deterministicRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildSkyscraperTexture() {
  const c = makeCanvas(TEX_SIZE, TEX_SIZE);
  const ctx = c.getContext('2d');
  const rand = deterministicRand(101);

  // Dark slate concrete base
  ctx.fillStyle = '#1b2030';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Subtle concrete panel seams & grit
  for (let y = 0; y < TEX_SIZE; y += 8) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, y, TEX_SIZE, 1);
  }
  for (let i = 0; i < 160; i++) {
    const px = Math.floor(rand() * TEX_SIZE);
    const py = Math.floor(rand() * TEX_SIZE);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(px, py, 2, 2);
  }

  // Architectural vertical ribs
  ctx.fillStyle = '#272f45';
  ctx.fillRect(0, 0, 4, TEX_SIZE);
  ctx.fillRect(30, 0, 4, TEX_SIZE);
  ctx.fillRect(60, 0, 4, TEX_SIZE);

  // Skyscraper apartment windows (lit warm amber, cyan, or dark)
  const cols = [8, 19, 38, 49];
  const rows = [7, 21, 35, 49];
  rows.forEach((ry, ri) => {
    cols.forEach((cx, ci) => {
      // Frame
      ctx.fillStyle = '#0e111a';
      ctx.fillRect(cx - 1, ry - 1, 9, 10);

      const roll = rand();
      if (roll > 0.58) {
        // Warm amber apartment window
        ctx.fillStyle = '#ffbf5e';
        ctx.fillRect(cx, ry, 7, 8);
        ctx.fillStyle = '#ffe9a8';
        ctx.fillRect(cx + 1, ry + 1, 5, 3);
      } else if (roll > 0.34) {
        // Neon cyan office light
        ctx.fillStyle = '#38d9f5';
        ctx.fillRect(cx, ry, 7, 8);
        ctx.fillStyle = '#b4f5ff';
        ctx.fillRect(cx + 1, ry + 1, 5, 3);
      } else {
        // Dark reflective glass
        ctx.fillStyle = '#141c2e';
        ctx.fillRect(cx, ry, 7, 8);
        ctx.fillStyle = '#243554';
        ctx.fillRect(cx + 1, ry + 1, 2, 5);
      }
      // Window sill
      ctx.fillStyle = '#38435e';
      ctx.fillRect(cx - 1, ry + 8, 9, 2);
    });
  });

  // Base curb trim
  ctx.fillStyle = '#12151f';
  ctx.fillRect(0, 60, TEX_SIZE, 4);
  return c;
}

function buildNeonShopTexture() {
  const c = makeCanvas(TEX_SIZE, TEX_SIZE);
  const ctx = c.getContext('2d');
  const rand = deterministicRand(202);

  // Dark urban brick upper wall
  ctx.fillStyle = '#2a1c28';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  for (let y = 0; y < 34; y += 6) {
    const offset = (y / 6) % 2 === 0 ? 0 : 6;
    ctx.fillStyle = '#180f18';
    ctx.fillRect(0, y, TEX_SIZE, 1);
    for (let x = offset; x < TEX_SIZE; x += 12) {
      ctx.fillRect(x, y, 1, 6);
      if (rand() > 0.5) {
        ctx.fillStyle = 'rgba(255,100,180,0.06)';
        ctx.fillRect(x + 1, y + 1, 10, 4);
        ctx.fillStyle = '#180f18';
      }
    }
  }

  // Glowing magenta-cyan cyberpunk shop sign
  ctx.fillStyle = '#110a1a';
  ctx.fillRect(6, 7, 52, 16);
  ctx.strokeStyle = '#ff2e97';
  ctx.lineWidth = 2;
  ctx.strokeRect(7, 8, 50, 14);

  // Stylized neon glyph bars inside sign
  ctx.fillStyle = '#40f9ff';
  ctx.fillRect(12, 12, 8, 2);
  ctx.fillRect(15, 12, 2, 7);
  ctx.fillRect(24, 12, 10, 2);
  ctx.fillRect(24, 16, 10, 2);
  ctx.fillStyle = '#ff5db1';
  ctx.fillRect(39, 11, 2, 8);
  ctx.fillRect(44, 11, 8, 2);
  ctx.fillRect(44, 15, 6, 2);
  ctx.fillRect(44, 18, 8, 2);

  // Striped awning
  for (let x = 0; x < TEX_SIZE; x += 8) {
    ctx.fillStyle = (x / 8) % 2 === 0 ? '#781d48' : '#24182b';
    ctx.fillRect(x, 26, 8, 7);
  }
  ctx.fillStyle = '#0f0a14';
  ctx.fillRect(0, 33, TEX_SIZE, 2);

  // Corrugated metal storefront shutter below
  ctx.fillStyle = '#252836';
  ctx.fillRect(4, 35, 56, 26);
  for (let y = 37; y < 60; y += 3) {
    ctx.fillStyle = '#33394d';
    ctx.fillRect(6, y, 52, 1);
    ctx.fillStyle = '#171924';
    ctx.fillRect(6, y + 1, 52, 1);
  }

  // Subtle neon reflection splash on shutter
  ctx.fillStyle = 'rgba(255, 46, 151, 0.14)';
  ctx.fillRect(6, 35, 52, 10);

  // Street curb
  ctx.fillStyle = '#14161f';
  ctx.fillRect(0, 61, TEX_SIZE, 3);
  return c;
}

function buildRunePillarTexture() {
  const c = makeCanvas(TEX_SIZE, TEX_SIZE);
  const ctx = c.getContext('2d');
  const rand = deterministicRand(303);

  // Dark carved basalt stone
  ctx.fillStyle = '#232233';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(180,170,255,0.06)' : 'rgba(0,0,0,0.18)';
    ctx.fillRect(Math.floor(rand() * TEX_SIZE), Math.floor(rand() * TEX_SIZE), 2, 2);
  }

  // Stone block seams
  ctx.fillStyle = '#14121f';
  ctx.fillRect(0, 12, TEX_SIZE, 2);
  ctx.fillRect(0, 50, TEX_SIZE, 2);
  ctx.fillRect(8, 12, 2, 38);
  ctx.fillRect(54, 12, 2, 38);

  // Ornate border pillars
  ctx.fillStyle = '#363452';
  ctx.fillRect(0, 0, 8, TEX_SIZE);
  ctx.fillRect(56, 0, 8, TEX_SIZE);
  ctx.fillRect(0, 0, TEX_SIZE, 6);
  ctx.fillRect(0, 58, TEX_SIZE, 6);

  // Glowing arcane diamond rune in center
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(32, 16);
  ctx.lineTo(48, 32);
  ctx.lineTo(32, 48);
  ctx.lineTo(16, 32);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = '#e9d5ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(32, 21);
  ctx.lineTo(42, 32);
  ctx.lineTo(32, 43);
  ctx.lineTo(22, 32);
  ctx.closePath();
  ctx.stroke();

  // Inner radiant orb
  ctx.fillStyle = '#38f2ff';
  ctx.fillRect(30, 30, 4, 4);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(31, 31, 2, 2);

  return c;
}

function buildBarricadeTexture() {
  const c = makeCanvas(TEX_SIZE, TEX_SIZE);
  const ctx = c.getContext('2d');

  // Heavy industrial steel wall
  ctx.fillStyle = '#2c303a';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Riveted steel plates
  ctx.strokeStyle = '#161920';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, 60, 26);
  ctx.strokeRect(2, 36, 60, 26);

  // Hazard yellow/black chevron band across center
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 26, TEX_SIZE, 12);
  ctx.clip();
  ctx.fillStyle = '#f5b82e';
  ctx.fillRect(0, 26, TEX_SIZE, 12);
  ctx.fillStyle = '#14151a';
  for (let x = -16; x < TEX_SIZE + 16; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x, 38);
    ctx.lineTo(x + 7, 38);
    ctx.lineTo(x + 15, 26);
    ctx.lineTo(x + 8, 26);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Metallic bolts & red warning LED
  ctx.fillStyle = '#5a6275';
  const bolts = [
    [6, 6], [56, 6], [6, 22], [56, 22],
    [6, 42], [56, 42], [6, 56], [56, 56]
  ];
  for (const [bx, by] of bolts) {
    ctx.fillRect(bx, by, 3, 3);
  }
  ctx.fillStyle = '#ff3b4e';
  ctx.fillRect(28, 10, 8, 4);
  ctx.fillStyle = '#ffb3ba';
  ctx.fillRect(30, 11, 4, 2);

  return c;
}

function buildCitadelGateTexture() {
  const c = makeCanvas(TEX_SIZE, TEX_SIZE);
  const ctx = c.getContext('2d');

  // Obsidian stone
  ctx.fillStyle = '#1a1119';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Crimson marble veins
  ctx.strokeStyle = '#4c162b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(22, 24);
  ctx.lineTo(14, 64);
  ctx.moveTo(52, 0);
  ctx.lineTo(44, 30);
  ctx.lineTo(54, 64);
  ctx.stroke();

  // Ornate gold cathedral trim
  ctx.fillStyle = '#d49a38';
  ctx.fillRect(0, 0, TEX_SIZE, 5);
  ctx.fillRect(0, 59, TEX_SIZE, 5);
  ctx.fillRect(0, 0, 5, TEX_SIZE);
  ctx.fillRect(59, 0, 5, TEX_SIZE);

  // Pointed Gothic arch with crimson glow
  ctx.fillStyle = '#330b1c';
  ctx.beginPath();
  ctx.moveTo(14, 59);
  ctx.lineTo(14, 26);
  ctx.quadraticCurveTo(32, 6, 50, 26);
  ctx.lineTo(50, 59);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ff5733';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Glowing demon-eye emblem
  ctx.fillStyle = '#ff2a55';
  ctx.beginPath();
  ctx.ellipse(32, 32, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe066';
  ctx.fillRect(31, 28, 2, 8);

  return c;
}

/**
 * Generates high-contrast DOOM-style monster sprites with animation & hit frames.
 */
function buildMonsterSprite(type, frame = 0, isHit = false, isFrozen = false) {
  const size = 96;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const cx = size / 2;

  const bob = frame === 1 ? -4 : 0;
  const attackPose = frame === 2;

  if (type === 'imp') {
    // Shadow Imp: crouched agile neon-crimson demon
    ctx.save();
    ctx.translate(0, bob);

    // Legs
    ctx.fillStyle = '#5c1428';
    ctx.fillRect(cx - 18, 66, 11, 22);
    ctx.fillRect(cx + 7, 66, 11, 22);

    // Torso
    ctx.fillStyle = '#8f1d38';
    ctx.beginPath();
    ctx.ellipse(cx, 54, 20, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glowing ribcage marks
    ctx.fillStyle = '#ff6b4a';
    ctx.fillRect(cx - 8, 46, 16, 3);
    ctx.fillRect(cx - 6, 53, 12, 3);

    // Clawed arms
    ctx.strokeStyle = '#a82240';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (attackPose) {
      ctx.moveTo(cx - 18, 46);
      ctx.lineTo(cx - 34, 26);
      ctx.moveTo(cx + 18, 46);
      ctx.lineTo(cx + 34, 26);
    } else {
      ctx.moveTo(cx - 18, 46);
      ctx.lineTo(cx - 30, 60);
      ctx.moveTo(cx + 18, 46);
      ctx.lineTo(cx + 30, 56);
    }
    ctx.stroke();

    // Head & curved horns
    ctx.fillStyle = '#b82545';
    ctx.beginPath();
    ctx.arc(cx, 30, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#24141d';
    ctx.beginPath();
    ctx.moveTo(cx - 11, 22);
    ctx.lineTo(cx - 24, 6);
    ctx.lineTo(cx - 5, 16);
    ctx.moveTo(cx + 11, 22);
    ctx.lineTo(cx + 24, 6);
    ctx.lineTo(cx + 5, 16);
    ctx.fill();

    // Blazing eyes & jagged grin
    ctx.fillStyle = '#ffea00';
    ctx.fillRect(cx - 9, 25, 6, 4);
    ctx.fillRect(cx + 3, 25, 6, 4);
    ctx.fillStyle = '#1a060c';
    ctx.fillRect(cx - 8, 35, 16, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 6, 35, 3, 3);
    ctx.fillRect(cx + 3, 35, 3, 3);

    // Attack flame orb in hands
    if (attackPose) {
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.arc(cx - 34, 24, 7, 0, Math.PI * 2);
      ctx.arc(cx + 34, 24, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (type === 'gargoyle') {
    // Neon Gargoyle: hovering winged violet stone fiend
    const wingSpread = frame === 1 ? 10 : 0;
    ctx.save();
    ctx.translate(0, -6 + bob);

    // Bat-like stone wings
    ctx.fillStyle = '#472a7a';
    ctx.beginPath();
    ctx.moveTo(cx - 10, 40);
    ctx.lineTo(6, 18 + wingSpread);
    ctx.lineTo(14, 54);
    ctx.lineTo(cx - 10, 56);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + 10, 40);
    ctx.lineTo(size - 6, 18 + wingSpread);
    ctx.lineTo(size - 14, 54);
    ctx.lineTo(cx + 10, 56);
    ctx.closePath();
    ctx.fill();

    // Wing neon edges
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Torso
    ctx.fillStyle = '#5f4396';
    ctx.beginPath();
    ctx.moveTo(cx, 24);
    ctx.lineTo(cx + 18, 46);
    ctx.lineTo(cx + 8, 76);
    ctx.lineTo(cx - 8, 76);
    ctx.lineTo(cx - 18, 46);
    ctx.closePath();
    ctx.fill();

    // Chest arcane core
    ctx.fillStyle = attackPose ? '#ff47d1' : '#38f2ff';
    ctx.beginPath();
    ctx.arc(cx, 48, attackPose ? 9 : 6, 0, Math.PI * 2);
    ctx.fill();

    // Head + sharp crest
    ctx.fillStyle = '#7556b3';
    ctx.beginPath();
    ctx.arc(cx, 26, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#38f2ff';
    ctx.fillRect(cx - 8, 22, 5, 4);
    ctx.fillRect(cx + 3, 22, 5, 4);
    ctx.restore();
  } else if (type === 'golem') {
    // Street Golem: massive armored asphalt brute with glowing amber core
    ctx.save();
    ctx.translate(0, bob * 0.5);

    // Heavy pillar legs
    ctx.fillStyle = '#343b4a';
    ctx.fillRect(cx - 24, 62, 18, 30);
    ctx.fillRect(cx + 6, 62, 18, 30);

    // Hulking shoulders & torso
    ctx.fillStyle = '#485266';
    ctx.fillRect(cx - 32, 24, 64, 42);
    ctx.strokeStyle = '#1c212b';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - 32, 24, 64, 42);

    // Giant fists
    ctx.fillStyle = '#5c6880';
    const armY = attackPose ? 18 : 42;
    ctx.fillRect(cx - 44, armY, 15, 28);
    ctx.fillRect(cx + 29, armY, 15, 28);

    // Glowing furnace core in chest
    ctx.fillStyle = attackPose ? '#ff4d2e' : '#ffaa1d';
    ctx.fillRect(cx - 12, 34, 24, 18);
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(cx - 6, 38, 12, 10);

    // Helmet head & visor
    ctx.fillStyle = '#384052';
    ctx.fillRect(cx - 14, 10, 28, 18);
    ctx.fillStyle = '#ff4d2e';
    ctx.fillRect(cx - 10, 16, 20, 5);
    ctx.restore();
  } else if (type === 'boss') {
    // Arch-Demon Overlord: towering multi-horned crimson boss
    ctx.save();
    ctx.translate(0, bob * 0.6);

    // Dark aura wings / cape
    ctx.fillStyle = '#2d0618';
    ctx.beginPath();
    ctx.moveTo(cx, 16);
    ctx.lineTo(4, 86);
    ctx.lineTo(size - 4, 86);
    ctx.closePath();
    ctx.fill();

    // Armored body
    ctx.fillStyle = '#6e0d25';
    ctx.fillRect(cx - 26, 32, 52, 48);
    ctx.strokeStyle = '#f5b82e';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - 26, 32, 52, 48);

    // Golden skull/rune chest sigil
    ctx.fillStyle = '#ff385c';
    ctx.beginPath();
    ctx.arc(cx, 54, attackPose ? 14 : 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(cx, 54, 5, 0, Math.PI * 2);
    ctx.fill();

    // Shoulders with spikes
    ctx.fillStyle = '#9e1334';
    ctx.fillRect(cx - 40, 28, 18, 20);
    ctx.fillRect(cx + 22, 28, 18, 20);

    // Crown of massive horns
    ctx.fillStyle = '#f5b82e';
    ctx.beginPath();
    ctx.moveTo(cx - 14, 22);
    ctx.lineTo(cx - 36, 2);
    ctx.lineTo(cx - 6, 14);
    ctx.moveTo(cx + 14, 22);
    ctx.lineTo(cx + 36, 2);
    ctx.lineTo(cx + 6, 14);
    ctx.fill();

    // Demon skull head
    ctx.fillStyle = '#b3173c';
    ctx.beginPath();
    ctx.arc(cx, 24, 15, 0, Math.PI * 2);
    ctx.fill();

    // Piercing golden-white eyes
    ctx.fillStyle = '#fff59d';
    ctx.fillRect(cx - 10, 19, 7, 5);
    ctx.fillRect(cx + 3, 19, 7, 5);

    if (attackPose) {
      ctx.fillStyle = 'rgba(255, 70, 50, 0.85)';
      ctx.beginPath();
      ctx.arc(cx - 34, 48, 10, 0, Math.PI * 2);
      ctx.arc(cx + 34, 48, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Apply hit flash or frost tint overlay using source-atop
  if (isHit) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(0, 0, size, size);
  } else if (isFrozen) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(80, 225, 255, 0.42)';
    ctx.fillRect(0, 0, size, size);
  }

  return c;
}

function buildOrbSprite(innerColor, midColor, outerColor) {
  const size = 48;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const g = ctx.createRadialGradient(cx, cx, 2, cx, cx, cx - 2);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.45, midColor);
  g.addColorStop(0.8, outerColor);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cx, cx - 2, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

export function createAssetPack() {
  const walls = {
    1: buildSkyscraperTexture(),
    2: buildNeonShopTexture(),
    3: buildRunePillarTexture(),
    4: buildBarricadeTexture(),
    5: buildCitadelGateTexture()
  };

  const monsterTypes = ['imp', 'gargoyle', 'golem', 'boss'];
  const monsters = {};
  for (const t of monsterTypes) {
    monsters[t] = {
      idle0: buildMonsterSprite(t, 0, false, false),
      idle1: buildMonsterSprite(t, 1, false, false),
      attack: buildMonsterSprite(t, 2, false, false),
      hit: buildMonsterSprite(t, 0, true, false),
      frozen: buildMonsterSprite(t, 0, false, true)
    };
  }

  const projectiles = {
    fireball: buildOrbSprite('#ffffff', '#ffae2b', 'rgba(255, 45, 0, 0.65)'),
    frost: buildOrbSprite('#ffffff', '#63f2ff', 'rgba(30, 144, 255, 0.55)'),
    enemyOrb: buildOrbSprite('#ffe0f5', '#ff2e88', 'rgba(130, 0, 180, 0.65)'),
    healOrb: buildOrbSprite('#ffffff', '#4ade80', 'rgba(16, 185, 129, 0.55)')
  };

  return { walls, monsters, projectiles };
}
