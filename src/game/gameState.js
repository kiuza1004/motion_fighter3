import {
  blocksSight,
  getActiveStage,
  hasLineOfSight,
  moveWithSlide,
  setActiveStage
} from '../engine/cityMap.js?v=1.7.0';
import { SPELL_CONFIG, createMonster } from './entities.js?v=1.7.0';

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Raycasts horizontally in 2D map space to find where an untargeted spell hits an opaque wall.
 * Passes cleanly over river water (9) and low cover (4).
 */
function raycastWallEndpoint(ox, oy, angle, maxDist = 11.5) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const step = 0.14;
  let dist = 0.5;
  while (dist < maxDist) {
    const px = ox + dx * dist;
    const py = oy + dy * dist;
    if (blocksSight(px, py)) {
      return { x: ox + dx * Math.max(0.5, dist - step), y: oy + dy * Math.max(0.5, dist - step), dist };
    }
    dist += step;
  }
  return { x: ox + dx * maxDist, y: oy + dy * maxDist, dist: maxDist };
}

export class GameState {
  constructor(soundEngine, callbacks = {}) {
    this.sound = soundEngine;
    this.onBanner = callbacks.onBanner || (() => {});
    this.onGameOver = callbacks.onGameOver || (() => {});
    this.onVictory = callbacks.onVictory || (() => {});
    this.movementMode = 'motion'; // 'motion' | 'auto'
    this.speedMultiplier = 1.0;
    this.reset();
  }

  setMovementMode(mode) {
    this.movementMode = mode === 'auto' ? 'auto' : 'motion';
  }

  setSpeedMultiplier(mult) {
    this.speedMultiplier = Math.max(0.5, Math.min(1.8, Number(mult) || 1.0));
  }

  setStage(stageId) {
    setActiveStage(stageId);
    this.reset();
    return getActiveStage();
  }

  reset() {
    const stage = getActiveStage();
    this.stage = stage;
    this.status = 'ready'; // 'ready' | 'playing' | 'victory' | 'gameover'
    this.time = 0;
    this.score = 0;
    this.kills = 0;
    this.combo = 0;
    this.comboTimer = 0;

    this.player = {
      x: stage.start.x,
      y: stage.start.y,
      angle: stage.start.angle,
      hp: 100,
      maxHp: 100,
      mana: 100,
      maxMana: 100,
      walkPhase: 0,
      bobAmount: 0,
      stepSoundAccum: 0,
      shieldActive: false,
      cooldowns: {
        fireball: 0,
        frost: 0,
        lightning: 0
      }
    };

    this.zones = stage.zones.map((z) => ({
      ...z,
      triggered: false,
      cleared: false
    }));

    this.patrolIndex = 0;
    this.monsters = [];
    this.projectiles = [];
    this.pickups = [];
    this.explosions = [];
    this.lightningBolts = [];
    this.frostWaves = [];
    this.screenParticles = [];
    this.floatingTexts = [];

    this.castAnim = {
      spell: null,
      hand: 'right',
      timer: 0,
      duration: 0.42
    };
    this.screenFlash = { r: 255, g: 140, b: 60, alpha: 0 };
    this.damageVignette = 0;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.crosshairLocked = false;
    this.lockedMonsterId = null;
    this.objectivePos = { x: stage.zones[0].triggerX, y: stage.zones[0].triggerY };
    this.currentZoneName = stage.zones[0].name;
  }

  start() {
    this.reset();
    this.status = 'playing';
    this.onBanner(`${this.stage.icon} ${this.stage.name} 진입!`, '손끝에서 발사되는 모션 마법으로 몬스터를 처치하세요');
  }

  /**
   * Computes exact 3D fingertip origin in world space (X=worldX, Y=height, Z=worldY)
   * aligned precisely with the visible 1st-person 3D wizard gauntlet fingertip.
   */
  getHandFingertip3D(hand = 'right') {
    const p = this.player;
    const fx = Math.cos(p.angle);
    const fz = Math.sin(p.angle);
    // Right vector in Three.js world space (X, Y, Z) where forward = (fx, 0, fz), up = (0, 1, 0)
    const rx = -fz;
    const rz = fx;
    const side = hand === 'left' ? -1 : hand === 'center' ? 0 : 1;
    const bob = Math.sin(p.walkPhase) * p.bobAmount * 0.05;

    return {
      x: p.x + fx * 0.86 + rx * (side * 0.27),
      y: 1.32 + bob,
      z: p.y + fz * 0.86 + rz * (side * 0.27)
    };
  }

  update(dt, input) {
    if (this.status !== 'playing') return;

    const clampedDt = Math.min(0.05, dt);
    this.time += clampedDt;

    const p = this.player;
    p.cooldowns.fireball = Math.max(0, p.cooldowns.fireball - clampedDt);
    p.cooldowns.frost = Math.max(0, p.cooldowns.frost - clampedDt);
    p.cooldowns.lightning = Math.max(0, p.cooldowns.lightning - clampedDt);

    if (input.shieldHeld && p.mana > 3) {
      p.shieldActive = true;
      p.mana = Math.max(0, p.mana - SPELL_CONFIG.shield.manaPerSec * clampedDt);
    } else {
      p.shieldActive = false;
      p.mana = Math.min(p.maxMana, p.mana + 18 * clampedDt);
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= clampedDt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    if (this.castAnim.timer > 0) {
      this.castAnim.timer = Math.max(0, this.castAnim.timer - clampedDt);
    }
    this.screenFlash.alpha = Math.max(0, this.screenFlash.alpha - clampedDt * 3.0);
    this.damageVignette = Math.max(0, this.damageVignette - clampedDt * 2.4);
    this.shakeTime = Math.max(0, this.shakeTime - clampedDt);

    // 1. Spell events
    if (input.spellEvents && input.spellEvents.length > 0 && !p.shieldActive) {
      for (const ev of input.spellEvents) {
        this.castSpell(ev.spell, ev.hand || 'right', ev.aimOffset || 0);
      }
    }

    // 2. Movement
    const manualActive =
      Math.abs(input.manualForward || 0) > 0.05 || Math.abs(input.manualTurn || 0) > 0.05;

    if (this.movementMode === 'auto' && !manualActive) {
      this._updateAutoPatrol(clampedDt);
    } else {
      const fwd = manualActive ? input.manualForward : input.forward;
      const turn = manualActive ? input.manualTurn : input.turn;
      this._updateFreeMovement(clampedDt, fwd, turn);
    }

    // 3. Encounter zones, monsters, projectiles, pickups, VFX
    this._updateZones();
    this._updateMonsters(clampedDt);
    this._updateProjectiles(clampedDt);
    this._updatePickups(clampedDt);
    this._updateVfx(clampedDt);

    const aimed = this._findAimedMonster(0.32, 11.5);
    this.crosshairLocked = Boolean(aimed);
    this.lockedMonsterId = aimed ? aimed.id : null;
  }

  _updateFreeMovement(dt, forward, turn) {
    const p = this.player;
    const speedScale = this.speedMultiplier || 1.0;
    const turnSpeed = 2.15 * (0.7 + speedScale * 0.3);
    const moveSpeed = 3.2 * speedScale;

    if (Math.abs(turn) > 0.01) {
      p.angle = normalizeAngle(p.angle + turn * turnSpeed * dt);
    }

    if (Math.abs(forward) > 0.02) {
      const stepDist = forward * moveSpeed * dt;
      const dx = Math.cos(p.angle) * stepDist;
      const dy = Math.sin(p.angle) * stepDist;
      const moved = moveWithSlide(p.x, p.y, dx, dy, 0.3);
      const actualDist = Math.hypot(moved.x - p.x, moved.y - p.y);
      p.x = moved.x;
      p.y = moved.y;

      p.walkPhase += actualDist * 5.2;
      p.bobAmount = Math.min(1, p.bobAmount + dt * 5);
      p.stepSoundAccum += actualDist;
      if (p.stepSoundAccum > 1.15) {
        p.stepSoundAccum = 0;
        this.sound.playStep();
      }
    } else {
      p.bobAmount = Math.max(0, p.bobAmount - dt * 5);
    }
  }

  _updateAutoPatrol(dt) {
    const p = this.player;
    const aliveMonsters = this.monsters.filter((m) => !m.dead);

    if (aliveMonsters.length > 0) {
      let nearest = aliveMonsters[0];
      let bestDist = Infinity;
      for (const m of aliveMonsters) {
        const d = Math.hypot(m.x - p.x, m.y - p.y);
        if (d < bestDist) {
          bestDist = d;
          nearest = m;
        }
      }
      const targetAngle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
      const diff = normalizeAngle(targetAngle - p.angle);
      p.angle = normalizeAngle(p.angle + Math.sign(diff) * Math.min(Math.abs(diff), 2.8 * dt));
      p.bobAmount = Math.max(0, p.bobAmount - dt * 4);
      return;
    }

    const waypoints = this.stage.waypoints;
    if (this.patrolIndex >= waypoints.length) {
      p.bobAmount = Math.max(0, p.bobAmount - dt * 4);
      return;
    }

    const wp = waypoints[this.patrolIndex];
    const dx = wp.x - p.x;
    const dy = wp.y - p.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 0.35) {
      if (wp.lookAt) {
        const lookAngle = Math.atan2(wp.lookAt.y - p.y, wp.lookAt.x - p.x);
        const diff = normalizeAngle(lookAngle - p.angle);
        p.angle = normalizeAngle(p.angle + Math.sign(diff) * Math.min(Math.abs(diff), 3.0 * dt));
      }
      this.patrolIndex++;
      return;
    }

    const desiredAngle = Math.atan2(dy, dx);
    const diff = normalizeAngle(desiredAngle - p.angle);
    p.angle = normalizeAngle(p.angle + Math.sign(diff) * Math.min(Math.abs(diff), 2.6 * dt));

    const alignFactor = Math.max(0.25, Math.cos(diff));
    const speed = 2.65 * alignFactor;
    const step = Math.min(dist, speed * dt);
    const moved = moveWithSlide(
      p.x,
      p.y,
      (dx / dist) * step,
      (dy / dist) * step,
      0.28
    );
    const actualDist = Math.hypot(moved.x - p.x, moved.y - p.y);
    p.x = moved.x;
    p.y = moved.y;
    p.walkPhase += actualDist * 5.2;
    p.bobAmount = Math.min(1, p.bobAmount + dt * 4);
    p.stepSoundAccum += actualDist;
    if (p.stepSoundAccum > 1.2) {
      p.stepSoundAccum = 0;
      this.sound.playStep();
    }
  }

  _updateZones() {
    const p = this.player;
    let nextObjective = null;

    for (const z of this.zones) {
      if (!z.triggered) {
        const dist = Math.hypot(z.triggerX - p.x, z.triggerY - p.y);
        if (dist <= z.triggerRadius) {
          z.triggered = true;
          this.currentZoneName = z.name;
          for (const spec of z.monsters) {
            this.monsters.push(createMonster(spec.type, spec.x, spec.y, z.id));
          }
          if (z.isBossZone) {
            this.onBanner(`⚠️ BOSS 출현: ${z.name}`, '아크데몬을 처치하여 도시를 해방하세요!');
          } else {
            this.onBanner(`구역 진입: ${z.name}`, '몬스터 출현! 손끝에서 마법을 발사하세요');
          }
        }
      } else if (!z.cleared) {
        const remaining = this.monsters.some((m) => m.zoneId === z.id && !m.dead);
        if (!remaining) {
          z.cleared = true;
          this.sound.playZoneClear();
          p.hp = Math.min(p.maxHp, p.hp + 18);
          this.onBanner(`✨ ${z.name} 정화 완료!`, '체력 +18 회복 · 다음 구역으로 전진하세요');
        }
      }

      if (!z.cleared && !nextObjective) {
        nextObjective = { x: z.triggerX, y: z.triggerY };
      }
    }

    this.objectivePos = nextObjective;

    if (this.zones.every((z) => z.cleared)) {
      this.status = 'victory';
      this.sound.playZoneClear();
      this.onVictory({
        score: this.score,
        kills: this.kills,
        time: this.time
      });
    }
  }

  castSpell(spellType, hand = 'right', aimOffset = 0) {
    if (this.status !== 'playing') return false;
    const p = this.player;
    const cfg = SPELL_CONFIG[spellType];
    if (!cfg) return false;

    if (p.cooldowns[spellType] > 0) return false;
    if (p.mana < cfg.manaCost) return false;

    p.mana -= cfg.manaCost;
    p.cooldowns[spellType] = cfg.cooldown;
    this.castAnim = {
      spell: spellType,
      hand,
      timer: 0.42,
      duration: 0.42
    };

    if (spellType === 'fireball') {
      const start3D = this.getHandFingertip3D(hand);
      const target = this._findAimedMonster(0.38, 12.5);
      const side = hand === 'left' ? -1 : 1;
      const fx = Math.cos(p.angle);
      const fz = Math.sin(p.angle);
      const rx = -fz;
      const rz = fx;

      let end3D;
      let targetId = null;
      if (target) {
        targetId = target.id;
        end3D = {
          x: target.x,
          y: 1.05 + (target.flyHeight || 0) * 1.6,
          z: target.y
        };
      } else {
        const shotAngle = p.angle + aimOffset * 0.14;
        const wallHit = raycastWallEndpoint(p.x, p.y, shotAngle, 11.0);
        end3D = { x: wallHit.x, y: 1.35, z: wallHit.y };
      }

      const dist = Math.hypot(end3D.x - start3D.x, end3D.z - start3D.z);
      // Dramatic sweeping arc outward from casting fingertip + elevated flame trajectory!
      const curveSide = side * Math.min(1.15, 0.34 + dist * 0.16);
      const arcLift = Math.min(1.15, 0.32 + dist * 0.11);
      const ctrl3D = {
        x: (start3D.x + end3D.x) * 0.5 + rx * curveSide,
        y: Math.max(start3D.y, end3D.y) + arcLift,
        z: (start3D.z + end3D.z) * 0.5 + rz * curveSide
      };

      // Cinematic readable flight (~5.4 tiles/sec) so the glowing arc from fingertip to monster really shines!
      const duration = Math.max(0.36, Math.min(1.25, dist / 5.4));

      this.projectiles.push({
        fromPlayer: true,
        curved: true,
        kind: 'fireball',
        sprite: 'fireball',
        hand,
        targetId,
        start: start3D,
        ctrl: ctrl3D,
        end: end3D,
        x: start3D.x,
        height: start3D.y,
        y: start3D.z,
        t: 0,
        duration,
        trail: [{ x: start3D.x, y: start3D.y, z: start3D.z }],
        damage: cfg.damage,
        splashRadius: 0.85,
        size: 0.38,
        life: duration + 0.2
      });

      this._triggerFlash(255, 130, 40, 0.45);
      this._spawnScreenBurst(hand === 'left' ? 0.26 : 0.74, 0.72, 'rgba(255, 165, 50, ALPHA)', 10);
      this.sound.playFireball();
      return true;
    }

    if (spellType === 'frost') {
      const hitMonsters = [];
      for (const m of this.monsters) {
        if (m.dead) continue;
        const dx = m.x - p.x;
        const dy = m.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > cfg.range) continue;
        const angDiff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - p.angle));
        if (angDiff <= cfg.coneRad * 0.58 && hasLineOfSight(p.x, p.y, m.x, m.y)) {
          hitMonsters.push(m);
        }
      }

      for (const m of hitMonsters) {
        m.frozenTimer = 3.5;
        this._damageMonster(m, cfg.damage, '❄️ 빙결');
        this.explosions.push({
          x: m.x,
          y: 1.0 + (m.flyHeight || 0),
          z: m.y,
          color: 0x63f2ff,
          life: 0.48,
          maxLife: 0.48,
          radius: 1.0
        });
      }

      this.frostWaves.push({
        originX: p.x,
        originZ: p.y,
        angle: p.angle,
        range: cfg.range,
        life: 0.62,
        maxLife: 0.62
      });
      this._triggerFlash(80, 230, 255, 0.62);
      this._spawnScreenBurst(0.5, 0.56, 'rgba(130, 245, 255, ALPHA)', 16);
      this._triggerShake(0.18, 0.45);
      this.sound.playFrost();
      return true;
    }

    if (spellType === 'lightning') {
      const primary = this._findAimedMonster(0.75, cfg.range);
      const chainIds = [];

      if (primary) {
        this._damageMonster(primary, cfg.damage, '⚡ 감전');
        primary.stunTimer = 1.3;
        chainIds.push(primary.id);
        this.explosions.push({
          x: primary.x,
          y: 1.1 + (primary.flyHeight || 0),
          z: primary.y,
          color: 0x5ef6ff,
          life: 0.42,
          maxLife: 0.42,
          radius: 1.1
        });

        const others = this.monsters
          .filter((m) => !m.dead && m.id !== primary.id)
          .map((m) => ({ m, d: Math.hypot(m.x - primary.x, m.y - primary.y) }))
          .filter((entry) => entry.d <= 4.8)
          .sort((a, b) => a.d - b.d)
          .slice(0, 2);

        for (const entry of others) {
          this._damageMonster(entry.m, cfg.chainDamage, '⚡ 연쇄');
          entry.m.stunTimer = 1.0;
          chainIds.push(entry.m.id);
          this.explosions.push({
            x: entry.m.x,
            y: 1.05 + (entry.m.flyHeight || 0),
            z: entry.m.y,
            color: 0x5ef6ff,
            life: 0.38,
            maxLife: 0.38,
            radius: 0.9
          });
        }
      } else {
        chainIds.push(0);
      }

      const fallbackEnd = raycastWallEndpoint(p.x, p.y, p.angle, 8.5);
      this.lightningBolts.push({
        targetIds: chainIds,
        fallbackPos: { x: fallbackEnd.x, y: 1.2, z: fallbackEnd.y },
        life: 0.38,
        maxLife: 0.38
      });
      this._triggerFlash(160, 245, 255, 0.92);
      this._triggerShake(0.28, 0.85);
      this.sound.playLightning();
      return true;
    }

    return false;
  }

  _findAimedMonster(maxAngleRad, maxRange) {
    const p = this.player;
    let best = null;
    let bestScore = Infinity;

    for (const m of this.monsters) {
      if (m.dead) continue;
      const dx = m.x - p.x;
      const dy = m.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRange) continue;
      const angDiff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - p.angle));
      if (angDiff > maxAngleRad) continue;
      if (!hasLineOfSight(p.x, p.y, m.x, m.y)) continue;

      const score = angDiff * 3.5 + dist * 0.15;
      if (score < bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best;
  }

  _damageMonster(monster, dmg, labelPrefix = '') {
    if (monster.dead) return;
    monster.hp -= dmg;
    monster.hitFlash = 0.22;

    const killed = monster.hp <= 0;
    this.sound.playHit(killed);

    this.floatingTexts.push({
      targetId: monster.id,
      worldX: monster.x,
      worldY: 1.7 + (monster.flyHeight || 0),
      worldZ: monster.y,
      screenX: 0.5,
      screenY: 0.45,
      text: labelPrefix ? `${labelPrefix} -${dmg}` : `-${dmg}`,
      color: killed ? 'rgba(255, 224, 102, ALPHA)' : 'rgba(255, 255, 255, ALPHA)',
      life: 0.82,
      maxLife: 0.82
    });

    if (killed) {
      monster.dead = true;
      monster.deathTimer = 0.5;
      this.kills += 1;
      this.combo += 1;
      this.comboTimer = 4.5;
      const bonus = Math.round(monster.score * (1 + Math.min(2, (this.combo - 1) * 0.2)));
      this.score += bonus;

      this.explosions.push({
        x: monster.x,
        y: 1.0 + (monster.flyHeight || 0),
        z: monster.y,
        color: 0xff5a36,
        life: 0.6,
        maxLife: 0.6,
        radius: monster.isBoss ? 2.2 : 1.3
      });

      if (monster.type === 'golem' || monster.isBoss || Math.random() < 0.45) {
        this.pickups.push({
          x: monster.x,
          y: monster.y,
          heal: 22
        });
      }
    }
  }

  _updateMonsters(dt) {
    const p = this.player;

    for (const m of this.monsters) {
      if (m.dead) {
        m.deathTimer = Math.max(0, m.deathTimer - dt);
        continue;
      }

      m.hitFlash = Math.max(0, m.hitFlash - dt);
      m.attackAnim = Math.max(0, m.attackAnim - dt);
      m.frozenTimer = Math.max(0, m.frozenTimer - dt);
      m.stunTimer = Math.max(0, m.stunTimer - dt);

      if (m.stunTimer > 0) continue;

      const slowFactor = m.frozenTimer > 0 ? 0.35 : 1.0;
      const dx = p.x - m.x;
      const dy = p.y - m.y;
      const dist = Math.hypot(dx, dy);
      const canSee = dist < 11.5 && hasLineOfSight(m.x, m.y, p.x, p.y);

      if (canSee) {
        const nx = dx / Math.max(0.01, dist);
        const ny = dy / Math.max(0.01, dist);
        let moveX = 0;
        let moveY = 0;

        if (dist > m.preferredDist + 0.5) {
          moveX += nx;
          moveY += ny;
        } else if (dist < m.preferredDist - 0.8) {
          moveX -= nx * 0.5;
          moveY -= ny * 0.5;
        }

        if (m.type === 'gargoyle' || m.type === 'imp') {
          moveX += -ny * 0.45 * m.strafeDir;
          moveY += nx * 0.45 * m.strafeDir;
          if (Math.random() < dt * 0.4) m.strafeDir *= -1;
        }

        const mag = Math.hypot(moveX, moveY);
        if (mag > 0.05) {
          const step = m.speed * slowFactor * dt;
          const moved = moveWithSlide(
            m.x,
            m.y,
            (moveX / mag) * step,
            (moveY / mag) * step,
            m.radius
          );
          m.x = moved.x;
          m.y = moved.y;
        }

        if (m.telegraphTimer > 0) {
          m.telegraphTimer -= dt * slowFactor;
          if (m.telegraphTimer <= 0) {
            this._fireMonsterAttack(m, Math.atan2(dy, dx));
            m.attackAnim = 0.35;
            m.attackCooldown = m.attackInterval * (0.85 + Math.random() * 0.3);
          }
        } else {
          m.attackCooldown -= dt * slowFactor;
          if (m.attackCooldown <= 0 && dist < 9.5) {
            m.telegraphTimer = 0.58;
          }
        }
      }
    }
  }

  _fireMonsterAttack(monster, angleToPlayer) {
    const offsets = monster.isBoss ? [-0.16, 0, 0.16] : [0];
    for (const off of offsets) {
      const a = angleToPlayer + off;
      const sx = monster.x + Math.cos(a) * 0.45;
      const sy = monster.y + Math.sin(a) * 0.45;
      const h = 1.15 + (monster.flyHeight || 0) * 1.4;
      this.projectiles.push({
        fromPlayer: false,
        curved: false,
        kind: 'enemyOrb',
        ownerId: monster.id,
        sprite: 'enemyOrb',
        x: sx,
        y: sy,
        height: h,
        vx: Math.cos(a) * monster.projectileSpeed,
        vy: Math.sin(a) * monster.projectileSpeed,
        trail: [{ x: sx, y: h, z: sy }],
        damage: monster.projectileDamage,
        size: monster.isBoss ? 0.44 : 0.34,
        life: 3.4
      });
    }
  }

  _spawnReflectedBolt(attacker) {
    const start3D = this.getHandFingertip3D('center');
    const end3D = {
      x: attacker.x,
      y: 1.1 + (attacker.flyHeight || 0) * 1.5,
      z: attacker.y
    };
    const dist = Math.hypot(end3D.x - start3D.x, end3D.z - start3D.z);
    const ctrl3D = {
      x: (start3D.x + end3D.x) * 0.5,
      y: Math.max(start3D.y, end3D.y) + 0.75,
      z: (start3D.z + end3D.z) * 0.5
    };
    const duration = Math.max(0.26, Math.min(0.8, dist / 8.0));

    this.projectiles.push({
      fromPlayer: true,
      curved: true,
      kind: 'reflect',
      sprite: 'frost',
      hand: 'center',
      targetId: attacker.id,
      start: start3D,
      ctrl: ctrl3D,
      end: end3D,
      x: start3D.x,
      height: start3D.y,
      y: start3D.z,
      t: 0,
      duration,
      trail: [{ x: start3D.x, y: start3D.y, z: start3D.z }],
      damage: SPELL_CONFIG.shield.reflectDamage,
      splashRadius: 0.6,
      size: 0.34,
      life: duration + 0.15
    });
  }

  _updateProjectiles(dt) {
    const p = this.player;
    const survivors = [];

    for (const proj of this.projectiles) {
      proj.life -= dt;
      if (proj.life <= 0) continue;

      if (proj.curved) {
        // Track live target position gently as the curved fireball flies toward them!
        if (proj.targetId) {
          const liveTarget = this.monsters.find((m) => m.id === proj.targetId && !m.dead);
          if (liveTarget) {
            proj.end.x = liveTarget.x;
            proj.end.y = 1.05 + (liveTarget.flyHeight || 0) * 1.6;
            proj.end.z = liveTarget.y;
          }
        }

        proj.t = Math.min(1, proj.t + dt / proj.duration);
        const u = 1 - proj.t;
        const bx = u * u * proj.start.x + 2 * u * proj.t * proj.ctrl.x + proj.t * proj.t * proj.end.x;
        const by = u * u * proj.start.y + 2 * u * proj.t * proj.ctrl.y + proj.t * proj.t * proj.end.y;
        const bz = u * u * proj.start.z + 2 * u * proj.t * proj.ctrl.z + proj.t * proj.t * proj.end.z;

        proj.x = bx;
        proj.height = by;
        proj.y = bz;
        proj.trail.push({ x: bx, y: by, z: bz });
        if (proj.trail.length > 18) proj.trail.shift();

        // Check mid-flight collision with any monster along the path
        let hitMonster = null;
        for (const m of this.monsters) {
          if (m.dead) continue;
          const dist = Math.hypot(m.x - proj.x, m.y - proj.y);
          if (dist <= m.radius + 0.42 && proj.t > 0.12) {
            hitMonster = m;
            break;
          }
        }

        const wallBlocked = proj.t > 0.15 && blocksSight(proj.x, proj.y);
        if (hitMonster || proj.t >= 1 || wallBlocked) {
          // Detonate curved fireball with 3D explosion & splash!
          const expColor = proj.kind === 'reflect' ? 0x38f2ff : 0xff7b29;
          this.explosions.push({
            x: proj.x,
            y: proj.height,
            z: proj.y,
            color: expColor,
            life: 0.48,
            maxLife: 0.48,
            radius: 1.15
          });

          if (hitMonster) {
            const prefix = proj.kind === 'reflect' ? '🛡️ 반사' : '🔥';
            this._damageMonster(hitMonster, proj.damage, prefix);
            for (const other of this.monsters) {
              if (other.dead || other.id === hitMonster.id) continue;
              if (Math.hypot(other.x - proj.x, other.y - proj.y) <= proj.splashRadius) {
                this._damageMonster(other, Math.round(proj.damage * 0.45));
              }
            }
            this._triggerShake(0.14, 0.42);
            this._triggerFlash(255, 115, 35, 0.35);
          } else {
            // Check splash near end point even if enemy dodged slightly
            let splashed = false;
            for (const m of this.monsters) {
              if (m.dead) continue;
              if (Math.hypot(m.x - proj.x, m.y - proj.y) <= proj.splashRadius + m.radius) {
                this._damageMonster(m, proj.damage, proj.kind === 'reflect' ? '🛡️ 반사' : '🔥');
                splashed = true;
              }
            }
            if (splashed) this._triggerShake(0.14, 0.38);
          }
          continue;
        }

        survivors.push(proj);
        continue;
      }

      // Linear enemy projectiles
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.trail.push({ x: proj.x, y: proj.height, z: proj.y });
      if (proj.trail.length > 12) proj.trail.shift();

      if (blocksSight(proj.x, proj.y)) {
        this.explosions.push({
          x: proj.x,
          y: proj.height,
          z: proj.y,
          color: 0xff2e97,
          life: 0.3,
          maxLife: 0.3,
          radius: 0.65
        });
        continue;
      }

      const dist = Math.hypot(proj.x - p.x, proj.y - p.y);
      if (dist < 0.52) {
        if (p.shieldActive) {
          this.sound.playShieldBlock();
          this._triggerFlash(80, 245, 255, 0.6);
          this.floatingTexts.push({
            screenX: 0.5,
            screenY: 0.42,
            text: '🛡️ 완벽 방어 + 반사탄!',
            color: 'rgba(110, 245, 255, ALPHA)',
            life: 0.85,
            maxLife: 0.85
          });
          const attacker = this.monsters.find((m) => m.id === proj.ownerId && !m.dead);
          if (attacker) {
            this._spawnReflectedBolt(attacker);
          }
        } else {
          p.hp = Math.max(0, p.hp - proj.damage);
          this.damageVignette = 1.0;
          this._triggerShake(0.22, 0.75);
          this.sound.playPlayerHurt();
          if (p.hp <= 0) {
            this.status = 'gameover';
            this.onGameOver({
              score: this.score,
              kills: this.kills,
              time: this.time
            });
          }
        }
        continue;
      }

      survivors.push(proj);
    }

    this.projectiles = survivors;
  }

  _updatePickups(dt) {
    const p = this.player;
    const remaining = [];
    for (const orb of this.pickups) {
      const dx = p.x - orb.x;
      const dy = p.y - orb.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 2.6 && dist > 0.01) {
        orb.x += (dx / dist) * 2.8 * dt;
        orb.y += (dy / dist) * 2.8 * dt;
      }

      if (dist < 0.65) {
        p.hp = Math.min(p.maxHp, p.hp + orb.heal);
        this.sound.playHeal();
        this.floatingTexts.push({
          screenX: 0.5,
          screenY: 0.58,
          text: `+${orb.heal} HP`,
          color: 'rgba(74, 222, 128, ALPHA)',
          life: 0.9,
          maxLife: 0.9
        });
      } else {
        remaining.push(orb);
      }
    }
    this.pickups = remaining;
  }

  _updateVfx(dt) {
    this.explosions = this.explosions
      .map((e) => ({ ...e, life: e.life - dt }))
      .filter((e) => e.life > 0);

    this.lightningBolts = this.lightningBolts
      .map((b) => ({ ...b, life: b.life - dt }))
      .filter((b) => b.life > 0);

    this.frostWaves = this.frostWaves
      .map((w) => ({ ...w, life: w.life - dt }))
      .filter((w) => w.life > 0);

    this.screenParticles = this.screenParticles
      .map((pt) => ({
        ...pt,
        x: pt.x + pt.vx * dt,
        y: pt.y + pt.vy * dt,
        life: pt.life - dt
      }))
      .filter((pt) => pt.life > 0);

    this.floatingTexts = this.floatingTexts
      .map((ft) => ({ ...ft, life: ft.life - dt }))
      .filter((ft) => ft.life > 0);
  }

  _triggerFlash(r, g, b, alpha) {
    this.screenFlash = { r, g, b, alpha };
  }

  _triggerShake(duration, intensity) {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  _spawnScreenBurst(cx, cy, colorTemplate, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.12 + Math.random() * 0.42;
      this.screenParticles.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2 + Math.random() * 3,
        color: colorTemplate,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6
      });
    }
  }
}
