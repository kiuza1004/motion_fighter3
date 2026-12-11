import { MAP_HEIGHT, MAP_WIDTH, getActiveGrid } from './cityMap.js?v=1.7.1';
import { TEX_SIZE } from './textures.js?v=1.7.1';

/**
 * DOOM-style Canvas 2D DDA Raycaster for mobile & desktop.
 * Uses pure 2D context so there is zero WebGL context contention with MediaPipe.
 */
export class DoomRaycaster {
  constructor(canvas, assets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.assets = assets;
    this.width = 360;
    this.height = 540;
    this.zBuffer = new Float32Array(this.width);
    this.skylineCanvas = this._buildSkylineCanvas();
    this.resize();
  }

  loadStage() {
    // DoomRaycaster reads getActiveGrid() dynamically each frame.
  }

  resize() {
    const rect = this.canvas.parentElement
      ? this.canvas.parentElement.getBoundingClientRect()
      : { width: window.innerWidth, height: window.innerHeight };

    const aspect = Math.max(0.45, Math.min(2.2, rect.width / Math.max(1, rect.height)));
    // Keep horizontal ray count lean for locked 60fps on phones alongside MediaPipe
    const targetW = aspect < 1 ? 340 : 440;
    const targetH = Math.round(targetW / aspect);

    this.width = targetW;
    this.height = Math.max(220, Math.min(640, targetH));
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.zBuffer = new Float32Array(this.width);
    this.ctx.imageSmoothingEnabled = false;
  }

  _buildSkylineCanvas() {
    const w = 512;
    const h = 160;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    // Deep midnight arcane sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#070818');
    sky.addColorStop(0.55, '#191035');
    sky.addColorStop(0.85, '#3b1542');
    sky.addColorStop(1, '#591d46');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Stars
    for (let i = 0; i < 65; i++) {
      const sx = (i * 97) % w;
      const sy = (i * 31) % Math.floor(h * 0.55);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(200,235,255,0.85)' : 'rgba(255,255,255,0.45)';
      ctx.fillRect(sx, sy, 1, 1);
    }

    // Glowing arcane crimson-amber moon
    const mx = 140;
    const my = 46;
    const moonGlow = ctx.createRadialGradient(mx, my, 4, mx, my, 36);
    moonGlow.addColorStop(0, 'rgba(255, 226, 168, 0.95)');
    moonGlow.addColorStop(0.45, 'rgba(255, 110, 140, 0.32)');
    moonGlow.addColorStop(1, 'rgba(255, 110, 140, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(mx, my, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff0c2';
    ctx.beginPath();
    ctx.arc(mx, my, 12, 0, Math.PI * 2);
    ctx.fill();

    // Distant skyscraper silhouettes
    let x = 0;
    let idx = 0;
    while (x < w) {
      const bw = 14 + ((idx * 19) % 24);
      const bh = 28 + ((idx * 37) % 68);
      ctx.fillStyle = idx % 2 === 0 ? '#0c0c1c' : '#131026';
      ctx.fillRect(x, h - bh, bw, bh);

      // Tiny lit spire windows
      for (let wy = h - bh + 5; wy < h - 8; wy += 7) {
        for (let wx = x + 3; wx < x + bw - 3; wx += 5) {
          if ((wx * 13 + wy * 7) % 5 === 0) {
            ctx.fillStyle = (wx + wy) % 2 === 0 ? 'rgba(255,200,110,0.65)' : 'rgba(70,225,255,0.6)';
            ctx.fillRect(wx, wy, 2, 2);
          }
        }
      }
      x += bw - 2;
      idx++;
    }

    return c;
  }

  render(state) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const player = state.player;

    // Camera shake & walking head-bob
    const shakeX = state.shakeTime > 0 ? (Math.random() - 0.5) * state.shakeIntensity * 12 : 0;
    const shakeY = state.shakeTime > 0 ? (Math.random() - 0.5) * state.shakeIntensity * 10 : 0;
    const bobOffset = Math.sin(player.walkPhase) * player.bobAmount * 7;
    const horizon = Math.floor(h * 0.5 + bobOffset + shakeY);

    ctx.save();
    if (shakeX !== 0) ctx.translate(shakeX, 0);

    // 1. Scrolling city skybox
    const skyW = this.skylineCanvas.width;
    const normAngle = ((player.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const skyOffset = Math.floor((normAngle / (Math.PI * 2)) * skyW);
    const skyDrawH = Math.max(1, horizon + 12);
    ctx.drawImage(this.skylineCanvas, -skyOffset, 0, skyW, skyDrawH);
    ctx.drawImage(this.skylineCanvas, skyW - skyOffset, 0, skyW, skyDrawH);
    if (skyW * 2 - skyOffset < w) {
      ctx.drawImage(this.skylineCanvas, skyW * 2 - skyOffset, 0, skyW, skyDrawH);
    }

    // 2. Wet asphalt city road floor
    const floorGrad = ctx.createLinearGradient(0, horizon, 0, h);
    floorGrad.addColorStop(0, '#120d1c');
    floorGrad.addColorStop(0.25, '#191a26');
    floorGrad.addColorStop(1, '#262b3b');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, horizon, w, h - horizon);

    // Subtle reflective road lane sheen
    const roadGlow = ctx.createLinearGradient(w * 0.25, horizon, w * 0.75, h);
    roadGlow.addColorStop(0, 'rgba(130, 80, 220, 0.05)');
    roadGlow.addColorStop(0.5, 'rgba(60, 210, 255, 0.08)');
    roadGlow.addColorStop(1, 'rgba(255, 60, 150, 0.05)');
    ctx.fillStyle = roadGlow;
    ctx.fillRect(0, horizon, w, h - horizon);

    // 3. DDA Wall Raycasting
    const fov = w < h ? 1.06 : 1.22; // ~61 deg portrait, ~70 deg landscape
    const dirX = Math.cos(player.angle);
    const dirY = Math.sin(player.angle);
    const planeMag = Math.tan(fov / 2);
    const planeX = -dirY * planeMag;
    const planeY = dirX * planeMag;

    const flash = state.screenFlash;

    const grid = getActiveGrid();
    for (let x = 0; x < w; x++) {
      const cameraX = (2 * x) / w - 1;
      const rayDirX = dirX + planeX * cameraX;
      const rayDirY = dirY + planeY * cameraX;

      let mapX = Math.floor(player.x);
      let mapY = Math.floor(player.y);

      const deltaDistX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
      const deltaDistY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);

      let stepX = 0;
      let stepY = 0;
      let sideDistX = 0;
      let sideDistY = 0;

      if (rayDirX < 0) {
        stepX = -1;
        sideDistX = (player.x - mapX) * deltaDistX;
      } else {
        stepX = 1;
        sideDistX = (mapX + 1.0 - player.x) * deltaDistX;
      }
      if (rayDirY < 0) {
        stepY = -1;
        sideDistY = (player.y - mapY) * deltaDistY;
      } else {
        stepY = 1;
        sideDistY = (mapY + 1.0 - player.y) * deltaDistY;
      }

      let hit = 0;
      let side = 0;
      let steps = 0;

      while (hit === 0 && steps < 42) {
        steps++;
        if (sideDistX < sideDistY) {
          sideDistX += deltaDistX;
          mapX += stepX;
          side = 0;
        } else {
          sideDistY += deltaDistY;
          mapY += stepY;
          side = 1;
        }
        if (mapX < 0 || mapY < 0 || mapX >= MAP_WIDTH || mapY >= MAP_HEIGHT) {
          hit = 1;
          break;
        }
        const cell = grid[mapY][mapX];
        if (cell > 0 && cell !== 9) hit = cell === 8 ? 3 : cell;
      }

      const perpWallDist = Math.max(
        0.08,
        side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY
      );
      this.zBuffer[x] = perpWallDist;

      // Make city buildings feel tall and imposing (1.22x wall height scale)
      const projScale = (w / (2 * planeMag));
      const lineHeight = Math.floor((projScale * 1.18) / perpWallDist);
      const drawStart = Math.floor(horizon - lineHeight * 0.56);
      const drawEnd = Math.floor(horizon + lineHeight * 0.44);

      let wallX =
        side === 0
          ? player.y + perpWallDist * rayDirY
          : player.x + perpWallDist * rayDirX;
      wallX -= Math.floor(wallX);

      let texX = Math.floor(wallX * TEX_SIZE);
      if (side === 0 && rayDirX > 0) texX = TEX_SIZE - texX - 1;
      if (side === 1 && rayDirY < 0) texX = TEX_SIZE - texX - 1;
      texX = Math.max(0, Math.min(TEX_SIZE - 1, texX));

      const wallTex = this.assets.walls[hit] || this.assets.walls[1];
      ctx.drawImage(
        wallTex,
        texX,
        0,
        1,
        TEX_SIZE,
        x,
        drawStart,
        1,
        Math.max(1, drawEnd - drawStart)
      );

      // Distance fog + directional side shadow
      const sideShade = side === 1 ? 0.24 : 0.0;
      const distFog = Math.min(0.82, perpWallDist / 15.5);
      const darkness = Math.min(0.86, sideShade + distFog * 0.85);
      if (darkness > 0.02) {
        ctx.fillStyle = `rgba(11, 8, 24, ${darkness.toFixed(2)})`;
        ctx.fillRect(x, drawStart, 1, Math.max(1, drawEnd - drawStart));
      }
    }

    // 4. Dynamic ambient spell flash on walls/sky
    if (flash.alpha > 0.01) {
      ctx.fillStyle = `rgba(${flash.r}, ${flash.g}, ${flash.b}, ${(flash.alpha * 0.35).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 5. Z-Buffered Sprites (Monsters, Projectiles, Loot Orbs, 3D Particles)
    const sprites = [];
    for (const m of state.monsters) {
      if (m.dead && m.deathTimer <= 0) continue;
      const dx = m.x - player.x;
      const dy = m.y - player.y;
      sprites.push({
        kind: 'monster',
        ref: m,
        distSq: dx * dx + dy * dy
      });
    }
    for (const p of state.projectiles) {
      const dx = p.x - player.x;
      const dy = p.y - player.y;
      sprites.push({
        kind: 'projectile',
        ref: p,
        distSq: dx * dx + dy * dy
      });
    }
    for (const orb of state.pickups) {
      const dx = orb.x - player.x;
      const dy = orb.y - player.y;
      sprites.push({
        kind: 'pickup',
        ref: orb,
        distSq: dx * dx + dy * dy
      });
    }

    sprites.sort((a, b) => b.distSq - a.distSq);

    const invDet = 1.0 / (planeX * dirY - dirX * planeY);
    const projScale = w / (2 * planeMag);
    const screenTargets = new Map();

    for (const sp of sprites) {
      const ent = sp.ref;
      const spriteX = ent.x - player.x;
      const spriteY = ent.y - player.y;

      const transformX = invDet * (dirY * spriteX - dirX * spriteY);
      const transformY = invDet * (-planeY * spriteX + planeX * spriteY);
      if (transformY <= 0.18) continue;

      const screenX = Math.floor((w / 2) * (1 + transformX / transformY));

      if (sp.kind === 'monster') {
        const scale = ent.scale || 1.0;
        const spriteSize = Math.floor((projScale * scale) / transformY);
        if (spriteSize <= 2) continue;

        const floatY = ent.flyHeight ? Math.sin(state.time * 4 + ent.id) * 0.08 + ent.flyHeight : 0;
        const vMove = Math.floor((projScale * floatY) / transformY);
        const drawTop = Math.floor(horizon - spriteSize * 0.52 - vMove);
        const drawLeft = Math.floor(screenX - spriteSize / 2);

        const pack = this.assets.monsters[ent.type] || this.assets.monsters.imp;
        let tex = pack.idle0;
        if (ent.hitFlash > 0) {
          tex = pack.hit;
        } else if (ent.frozenTimer > 0) {
          tex = pack.frozen;
        } else if (ent.attackAnim > 0) {
          tex = pack.attack;
        } else {
          tex = Math.floor(state.time * 4 + ent.id) % 2 === 0 ? pack.idle0 : pack.idle1;
        }

        const alpha = ent.dead ? Math.max(0, ent.deathTimer / 0.45) : 1;
        const drawH = ent.dead ? Math.max(2, Math.floor(spriteSize * alpha)) : spriteSize;
        const adjustedTop = ent.dead ? drawTop + (spriteSize - drawH) : drawTop;

        const visible = this._drawSpriteColumnClipped(
          tex,
          drawLeft,
          adjustedTop,
          spriteSize,
          drawH,
          transformY,
          alpha
        );

        if (visible && !ent.dead) {
          screenTargets.set(ent.id, {
            x: screenX,
            y: drawTop + spriteSize * 0.42,
            size: spriteSize
          });

          // Compact HP bar above damaged or boss monsters
          if (ent.hp < ent.maxHp || ent.type === 'boss') {
            const barW = Math.max(24, Math.min(76, spriteSize * 0.65));
            const barX = Math.floor(screenX - barW / 2);
            const barY = Math.max(12, drawTop - 10);
            const ratio = Math.max(0, ent.hp / ent.maxHp);
            ctx.fillStyle = 'rgba(10, 10, 20, 0.78)';
            ctx.fillRect(barX - 1, barY - 1, barW + 2, 6);
            ctx.fillStyle = ent.type === 'boss' ? '#ff2a55' : '#ff6b4a';
            ctx.fillRect(barX, barY, Math.floor(barW * ratio), 4);
          }

          // Attack telegraph ring when monster is about to shoot
          if (ent.telegraphTimer > 0) {
            ctx.strokeStyle = 'rgba(255, 80, 140, 0.85)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(
              screenX,
              drawTop + spriteSize * 0.44,
              Math.max(8, spriteSize * 0.22 * (1 + ent.telegraphTimer)),
              0,
              Math.PI * 2
            );
            ctx.stroke();
          }
        }
      } else if (sp.kind === 'projectile') {
        const size = Math.max(8, Math.floor((projScale * (ent.size || 0.36)) / transformY));
        const drawTop = Math.floor(horizon - size * 0.5);
        const drawLeft = Math.floor(screenX - size / 2);
        const tex = this.assets.projectiles[ent.sprite] || this.assets.projectiles.fireball;
        this._drawSpriteColumnClipped(tex, drawLeft, drawTop, size, size, transformY, 1);
      } else if (sp.kind === 'pickup') {
        const size = Math.max(10, Math.floor((projScale * 0.35) / transformY));
        const hover = Math.sin(state.time * 5 + ent.x) * 6;
        const drawTop = Math.floor(horizon + size * 0.25 + hover);
        const drawLeft = Math.floor(screenX - size / 2);
        this._drawSpriteColumnClipped(
          this.assets.projectiles.healOrb,
          drawLeft,
          drawTop,
          size,
          size,
          transformY,
          0.95
        );
      }
    }

    // 6. Spell VFX Overlays (Lightning bolts, Frost wave, 2D screen bursts, Floating Damage)
    this._renderSpellOverlays(state, screenTargets, horizon);

    // 7. First-person DOOM Wizard Hands & Arcane Staff/Runes
    this._renderWizardHands(state, bobOffset);

    // 8. Arcane Shield Barrier Overlay
    if (player.shieldActive) {
      this._renderShieldOverlay(state.time);
    }

    // 9. Damage / Block screen vignette
    if (state.damageVignette > 0.01) {
      const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.72);
      vig.addColorStop(0, 'rgba(255, 20, 60, 0)');
      vig.addColorStop(1, `rgba(255, 20, 60, ${(state.damageVignette * 0.65).toFixed(2)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }

    // 10. Crisp Center Crosshair
    this._renderCrosshair(state, horizon);

    ctx.restore();

    // 11. Tactical City Minimap (bottom-left above spell bar, or top-left)
    this._renderMinimap(state);
  }

  _drawSpriteColumnClipped(tex, drawLeft, drawTop, drawW, drawH, depth, alpha) {
    const ctx = this.ctx;
    const startX = Math.max(0, drawLeft);
    const endX = Math.min(this.width - 1, drawLeft + drawW - 1);
    if (startX > endX) return false;

    const prevAlpha = ctx.globalAlpha;
    if (alpha < 1) ctx.globalAlpha = alpha;

    let anyVisible = false;
    const step = drawW > 100 ? 2 : 1;

    for (let sx = startX; sx <= endX; sx += step) {
      if (depth < this.zBuffer[sx]) {
        anyVisible = true;
        const u = (sx - drawLeft) / drawW;
        const texX = Math.max(0, Math.min(tex.width - 1, Math.floor(u * tex.width)));
        ctx.drawImage(tex, texX, 0, 1, tex.height, sx, drawTop, step, drawH);
      }
    }

    if (alpha < 1) ctx.globalAlpha = prevAlpha;
    return anyVisible;
  }

  _renderSpellOverlays(state, screenTargets, horizon) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    // Chain Lightning bolts
    for (const bolt of state.lightningBolts) {
      const alpha = Math.max(0, bolt.life / bolt.maxLife);
      let prevX = w * 0.5;
      let prevY = 0;

      ctx.save();
      ctx.strokeStyle = `rgba(110, 240, 255, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.shadowColor = '#38f2ff';
      ctx.shadowBlur = 12;

      for (const targetId of bolt.targetIds) {
        const pt = screenTargets.get(targetId) || { x: w * 0.5, y: horizon };
        this._drawJaggedBolt(prevX, prevY, pt.x, pt.y, 7);
        prevX = pt.x;
        prevY = pt.y;
      }

      // White core
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 1.5;
      prevX = w * 0.5;
      prevY = 0;
      for (const targetId of bolt.targetIds) {
        const pt = screenTargets.get(targetId) || { x: w * 0.5, y: horizon };
        this._drawJaggedBolt(prevX, prevY, pt.x, pt.y, 6);
        prevX = pt.x;
        prevY = pt.y;
      }
      ctx.restore();
    }

    // Expanding Frost Wave Ring
    for (const wave of state.frostWaves) {
      const p = 1 - wave.life / wave.maxLife;
      const radius = w * (0.12 + p * 0.72);
      const alpha = (1 - p) * 0.85;
      ctx.save();
      ctx.strokeStyle = `rgba(110, 242, 255, ${alpha.toFixed(2)})`;
      ctx.lineWidth = 6 * (1 - p * 0.6);
      ctx.beginPath();
      ctx.ellipse(w * 0.5, horizon + 12, radius, radius * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = `rgba(80, 220, 255, ${(alpha * 0.16).toFixed(2)})`;
      ctx.fill();
      ctx.restore();
    }

    // 2D impact bursts & embers
    for (const pt of state.screenParticles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color.replace('ALPHA', alpha.toFixed(2));
      ctx.beginPath();
      ctx.arc(pt.x * w, pt.y * h, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating damage numbers
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px system-ui, sans-serif';
    for (const pop of state.floatingTexts) {
      const alpha = Math.max(0, pop.life / pop.maxLife);
      const pt = pop.targetId ? screenTargets.get(pop.targetId) : null;
      const px = pt ? pt.x : pop.screenX * w;
      const py = (pt ? pt.y - 18 : pop.screenY * h) - (1 - alpha) * 28;
      ctx.fillStyle = `rgba(0, 0, 0, ${(alpha * 0.7).toFixed(2)})`;
      ctx.fillText(pop.text, px + 1, py + 1);
      ctx.fillStyle = pop.color.replace('ALPHA', alpha.toFixed(2));
      ctx.fillText(pop.text, px, py);
    }
    ctx.restore();
  }

  _drawJaggedBolt(x1, y1, x2, y2, segments) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const jitter = (Math.random() - 0.5) * 26;
      ctx.lineTo(x1 + (x2 - x1) * t + jitter, y1 + (y2 - y1) * t + (Math.random() - 0.5) * 12);
    }
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  _renderWizardHands(state, bobOffset) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const anim = state.castAnim;
    const t = state.time;

    const baseHandY = h - 38 + Math.abs(bobOffset) * 1.4;
    let leftX = w * 0.2;
    let rightX = w * 0.8;
    let leftY = baseHandY;
    let rightY = baseHandY;
    let auraColor = '#a855f7';
    let auraPower = 0.35;

    if (state.player.shieldActive) {
      leftX = w * 0.42;
      rightX = w * 0.58;
      leftY = h - 76;
      rightY = h - 76;
      auraColor = '#38f2ff';
      auraPower = 0.9;
    } else if (anim.timer > 0) {
      const p = Math.sin((anim.timer / anim.duration) * Math.PI);
      if (anim.spell === 'fireball') {
        if (anim.hand === 'left') {
          leftX = w * (0.2 + p * 0.24);
          leftY = baseHandY - p * 46;
        } else {
          rightX = w * (0.8 - p * 0.24);
          rightY = baseHandY - p * 46;
        }
        auraColor = '#ff7b29';
        auraPower = 0.95;
      } else if (anim.spell === 'lightning') {
        leftX = w * 0.26;
        rightX = w * 0.74;
        leftY = baseHandY - p * 74;
        rightY = baseHandY - p * 74;
        auraColor = '#38f2ff';
        auraPower = 1.0;
      } else if (anim.spell === 'frost') {
        leftX = w * (0.34 - p * 0.24);
        rightX = w * (0.66 + p * 0.24);
        leftY = baseHandY - p * 26;
        rightY = baseHandY - p * 26;
        auraColor = '#7beeff';
        auraPower = 0.95;
      }
    }

    this._drawGauntlet(leftX, leftY, -1, auraColor, auraPower, t);
    this._drawGauntlet(rightX, rightY, 1, auraColor, auraPower, t);
  }

  _drawGauntlet(x, y, side, auraColor, auraPower, time) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);

    // Floating magic rune ring behind hand
    ctx.save();
    ctx.rotate(time * 2.2 * side);
    ctx.strokeStyle = auraColor;
    ctx.globalAlpha = auraPower * 0.85;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -14, 19 + auraPower * 5, 0, Math.PI * 2);
    ctx.stroke();

    // Small rune diamond nodes
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const rx = Math.cos(a) * (19 + auraPower * 5);
      const ry = -14 + Math.sin(a) * (19 + auraPower * 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rx - 2, ry - 2, 4, 4);
    }
    ctx.restore();

    // Glowing arcane orb in palm
    const glow = ctx.createRadialGradient(0, -14, 2, 0, -14, 22);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.4, auraColor);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.globalAlpha = auraPower;
    ctx.beginPath();
    ctx.arc(0, -14, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Stylized wizard gauntlet sleeve & fingers
    ctx.fillStyle = '#1f1933';
    ctx.beginPath();
    ctx.moveTo(-16, 42);
    ctx.lineTo(-12, -2);
    ctx.lineTo(12, -2);
    ctx.lineTo(16, 42);
    ctx.closePath();
    ctx.fill();

    // Gold cuff trim
    ctx.fillStyle = '#d49a38';
    ctx.fillRect(-13, 6, 26, 4);

    // Armored hand + fingers
    ctx.fillStyle = '#33294d';
    ctx.beginPath();
    ctx.ellipse(0, -8, 12, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = auraColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }

  _renderShieldOverlay(time) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const pulse = 0.55 + Math.sin(time * 9) * 0.15;

    ctx.save();
    const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.15, w / 2, h / 2, w * 0.75);
    grad.addColorStop(0, 'rgba(56, 242, 255, 0.04)');
    grad.addColorStop(0.75, `rgba(56, 242, 255, ${(0.22 * pulse).toFixed(2)})`);
    grad.addColorStop(1, `rgba(120, 255, 255, ${(0.48 * pulse).toFixed(2)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Center hexagonal magic seal
    ctx.strokeStyle = `rgba(140, 250, 255, ${(0.7 * pulse).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const r = Math.min(w, h) * 0.24;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + time * 0.4;
      const hx = w / 2 + Math.cos(a) * r;
      const hy = h / 2 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  _renderCrosshair(state, horizon) {
    const ctx = this.ctx;
    const cx = Math.floor(this.width / 2);
    const cy = Math.floor(horizon);

    // Highlight crosshair if an enemy is roughly centered
    const hasAim = state.crosshairLocked;
    ctx.save();
    ctx.strokeStyle = hasAim ? '#ff5e5e' : 'rgba(180, 235, 255, 0.72)';
    ctx.lineWidth = hasAim ? 2 : 1.5;

    ctx.beginPath();
    ctx.arc(cx, cy, hasAim ? 9 : 7, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 12, cy);
    ctx.lineTo(cx - 5, cy);
    ctx.moveTo(cx + 5, cy);
    ctx.lineTo(cx + 12, cy);
    ctx.moveTo(cx, cy - 12);
    ctx.lineTo(cx, cy - 5);
    ctx.moveTo(cx, cy + 5);
    ctx.lineTo(cx, cy + 12);
    ctx.stroke();
    ctx.restore();
  }

  _renderMinimap(state) {
    const ctx = this.ctx;
    const cell = 3.2;
    const mapPx = Math.ceil(MAP_WIDTH * cell);
    const ox = 8;
    const oy = 56; // Below compact top HUD bar

    ctx.save();
    ctx.fillStyle = 'rgba(8, 10, 22, 0.72)';
    ctx.fillRect(ox - 2, oy - 2, mapPx + 4, mapPx + 4);
    ctx.strokeStyle = 'rgba(120, 170, 255, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox - 2, oy - 2, mapPx + 4, mapPx + 4);

    const grid = getActiveGrid();
    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const v = grid[y][x];
        if (v > 0) {
          ctx.fillStyle =
            v === 9 ? '#1d6fa5' : v === 8 ? '#2d6a4f' : v === 5 ? '#d49a38' : v === 3 ? '#7e48b8' : '#33415c';
          ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
        }
      }
    }

    // Objective beacon (next active/unvisited zone)
    if (state.objectivePos) {
      const bx = ox + state.objectivePos.x * cell;
      const by = oy + state.objectivePos.y * cell;
      const pulse = 2 + Math.sin(state.time * 6) * 1.2;
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(bx, by, pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active enemies
    for (const m of state.monsters) {
      if (m.dead) continue;
      ctx.fillStyle = m.type === 'boss' ? '#ff2a55' : '#ff6b4a';
      ctx.fillRect(ox + m.x * cell - 1.5, oy + m.y * cell - 1.5, 3, 3);
    }

    // Player dot & facing vector
    const px = ox + state.player.x * cell;
    const py = oy + state.player.y * cell;
    ctx.strokeStyle = '#38f2ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(state.player.angle) * 8, py + Math.sin(state.player.angle) * 8);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
