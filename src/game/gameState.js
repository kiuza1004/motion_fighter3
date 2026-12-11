import {
  ENCOUNTER_ZONES,
  PATROL_WAYPOINTS,
  PLAYER_START,
  hasLineOfSight,
  isWall,
  moveWithSlide
} from '../engine/cityMap.js';
import { SPELL_CONFIG, createMonster } from './entities.js';

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class GameState {
  constructor(soundEngine, callbacks = {}) {
    this.sound = soundEngine;
    this.onBanner = callbacks.onBanner || (() => {});
    this.onGameOver = callbacks.onGameOver || (() => {});
    this.onVictory = callbacks.onVictory || (() => {});
    this.movementMode = 'motion'; // 'motion' | 'auto'
    this.reset();
  }

  setMovementMode(mode) {
    this.movementMode = mode === 'auto' ? 'auto' : 'motion';
  }

  reset() {
    this.status = 'ready'; // 'ready' | 'playing' | 'victory' | 'gameover'
    this.time = 0;
    this.score = 0;
    this.kills = 0;
    this.combo = 0;
    this.comboTimer = 0;

    this.player = {
      x: PLAYER_START.x,
      y: PLAYER_START.y,
      angle: PLAYER_START.angle,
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

    this.zones = ENCOUNTER_ZONES.map((z) => ({
      ...z,
      triggered: false,
      cleared: false
    }));

    this.patrolIndex = 0;
    this.monsters = [];
    this.projectiles = [];
    this.pickups = [];
    this.lightningBolts = [];
    this.frostWaves = [];
    this.screenParticles = [];
    this.floatingTexts = [];

    this.castAnim = {
      spell: null,
      hand: 'right',
      timer: 0,
      duration: 0.35
    };
    this.screenFlash = { r: 255, g: 140, b: 60, alpha: 0 };
    this.damageVignette = 0;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.crosshairLocked = false;
    this.objectivePos = { x: ENCOUNTER_ZONES[0].triggerX, y: ENCOUNTER_ZONES[0].triggerY };
    this.currentZoneName = '네온 진입로';
  }

  start() {
    this.reset();
    this.status = 'playing';
    this.onBanner('도시 정화 작전 개시!', '모션 마법으로 몬스터를 처치하세요');
  }

  /**
   * Main simulation tick.
   * input = { forward: -1..1, turn: -1..1, shieldHeld: boolean, spellEvents: [...] }
   */
  update(dt, input) {
    if (this.status !== 'playing') return;

    const clampedDt = Math.min(0.05, dt);
    this.time += clampedDt;

    // 1. Cooldowns, Mana & Timers
    const p = this.player;
    p.cooldowns.fireball = Math.max(0, p.cooldowns.fireball - clampedDt);
    p.cooldowns.frost = Math.max(0, p.cooldowns.frost - clampedDt);
    p.cooldowns.lightning = Math.max(0, p.cooldowns.lightning - clampedDt);

    // Shield state (consumes mana while active)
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

    // Visual feedback decay
    if (this.castAnim.timer > 0) {
      this.castAnim.timer = Math.max(0, this.castAnim.timer - clampedDt);
    }
    this.screenFlash.alpha = Math.max(0, this.screenFlash.alpha - clampedDt * 3.2);
    this.damageVignette = Math.max(0, this.damageVignette - clampedDt * 2.4);
    this.shakeTime = Math.max(0, this.shakeTime - clampedDt);

    // 2. Execute Spell Events
    if (input.spellEvents && input.spellEvents.length > 0 && !p.shieldActive) {
      for (const ev of input.spellEvents) {
        this.castSpell(ev.spell, ev.hand || 'right', ev.aimOffset || 0);
      }
    }

    // 3. Movement (Auto-Patrol vs Free Motion / Manual Override)
    const manualActive =
      Math.abs(input.manualForward || 0) > 0.05 || Math.abs(input.manualTurn || 0) > 0.05;

    if (this.movementMode === 'auto' && !manualActive) {
      this._updateAutoPatrol(clampedDt);
    } else {
      const fwd = manualActive ? input.manualForward : input.forward;
      const turn = manualActive ? input.manualTurn : input.turn;
      this._updateFreeMovement(clampedDt, fwd, turn);
    }

    // 4. Encounter Zone Triggers & Clear Checks
    this._updateZones();

    // 5. Update Monsters
    this._updateMonsters(clampedDt);

    // 6. Update Projectiles & Pickups
    this._updateProjectiles(clampedDt);
    this._updatePickups(clampedDt);

    // 7. Update Visual VFX Lists
    this._updateVfx(clampedDt);

    // 8. Check crosshair lock on nearest visible enemy
    this.crosshairLocked = Boolean(this._findAimedMonster(0.28, 10.5));
  }

  _updateFreeMovement(dt, forward, turn) {
    const p = this.player;
    const turnSpeed = 2.15;
    const moveSpeed = 3.15;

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

    // If enemies are actively fighting us, stop walking and smoothly face the closest threat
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

    if (this.patrolIndex >= PATROL_WAYPOINTS.length) {
      p.bobAmount = Math.max(0, p.bobAmount - dt * 4);
      return;
    }

    const wp = PATROL_WAYPOINTS[this.patrolIndex];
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

    // Only walk briskly once mostly aligned with street direction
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
            this.onBanner(`구역 진입: ${z.name}`, '몬스터 출현! 모션으로 마법을 시전하세요');
          }
        }
      } else if (!z.cleared) {
        const remaining = this.monsters.some((m) => m.zoneId === z.id && !m.dead);
        if (!remaining) {
          z.cleared = true;
          this.sound.playZoneClear();
          // Reward small heal on zone clear
          p.hp = Math.min(p.maxHp, p.hp + 18);
          this.onBanner(`✨ ${z.name} 정화 완료!`, '체력 +18 회복 · 다음 구역으로 전진하세요');
        }
      }

      if (!z.cleared && !nextObjective) {
        nextObjective = { x: z.triggerX, y: z.triggerY };
      }
    }

    this.objectivePos = nextObjective;

    // Victory if all encounter zones are cleared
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
      timer: 0.34,
      duration: 0.34
    };

    if (spellType === 'fireball') {
      // Gentle smart aim assist toward nearest visible monster inside +/- 18 deg
      let shotAngle = p.angle + aimOffset * 0.16;
      const target = this._findAimedMonster(0.32, 12.0);
      if (target) {
        const targetAngle = Math.atan2(target.y - p.y, target.x - p.x);
        const diff = normalizeAngle(targetAngle - p.angle);
        shotAngle = p.angle + diff * 0.85;
      }

      this.projectiles.push({
        fromPlayer: true,
        sprite: 'fireball',
        x: p.x + Math.cos(shotAngle) * 0.45,
        y: p.y + Math.sin(shotAngle) * 0.45,
        vx: Math.cos(shotAngle) * cfg.speed,
        vy: Math.sin(shotAngle) * cfg.speed,
        damage: cfg.damage,
        splashRadius: 0.72,
        size: 0.36,
        life: 2.2
      });

      this._triggerFlash(255, 130, 40, 0.5);
      this._spawnScreenBurst(0.5, 0.56, 'rgba(255, 160, 50, ALPHA)', 8);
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
        if (angDiff <= cfg.coneRad * 0.55 && hasLineOfSight(p.x, p.y, m.x, m.y)) {
          hitMonsters.push(m);
        }
      }

      for (const m of hitMonsters) {
        m.frozenTimer = 3.5;
        this._damageMonster(m, cfg.damage, '❄️ 빙결');
      }

      this.frostWaves.push({ life: 0.55, maxLife: 0.55 });
      this._triggerFlash(80, 230, 255, 0.65);
      this._spawnScreenBurst(0.5, 0.52, 'rgba(130, 245, 255, ALPHA)', 16);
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

        // Chain up to 2 nearby monsters
        const others = this.monsters
          .filter((m) => !m.dead && m.id !== primary.id)
          .map((m) => ({ m, d: Math.hypot(m.x - primary.x, m.y - primary.y) }))
          .filter((entry) => entry.d <= 4.5)
          .sort((a, b) => a.d - b.d)
          .slice(0, 2);

        for (const entry of others) {
          this._damageMonster(entry.m, cfg.chainDamage, '⚡ 연쇄');
          entry.m.stunTimer = 1.0;
          chainIds.push(entry.m.id);
        }
      } else {
        // Still strike dramatic thunderbolt down the center street!
        chainIds.push(0);
      }

      this.lightningBolts.push({ targetIds: chainIds, life: 0.34, maxLife: 0.34 });
      this._triggerFlash(160, 245, 255, 0.95);
      this._triggerShake(0.28, 0.9);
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
    monster.hitFlash = 0.16;

    const killed = monster.hp <= 0;
    this.sound.playHit(killed);

    this.floatingTexts.push({
      targetId: monster.id,
      screenX: 0.5,
      screenY: 0.45,
      text: labelPrefix ? `${labelPrefix} -${dmg}` : `-${dmg}`,
      color: killed ? 'rgba(255, 224, 102, ALPHA)' : 'rgba(255, 255, 255, ALPHA)',
      life: 0.75,
      maxLife: 0.75
    });

    if (killed) {
      monster.dead = true;
      monster.deathTimer = 0.45;
      this.kills += 1;
      this.combo += 1;
      this.comboTimer = 4.5;
      const bonus = Math.round(monster.score * (1 + Math.min(2, (this.combo - 1) * 0.2)));
      this.score += bonus;

      // Drop heal orb chance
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
        // Move toward preferred engagement distance + gentle lateral weave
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

        // Flying gargoyle & imp strafe lightly for lively DOOM combat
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

        // Attack telegraph & projectile firing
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
            m.telegraphTimer = 0.55; // Gives player clear visual cue to cross arms for Shield!
          }
        }
      }
    }
  }

  _fireMonsterAttack(monster, angleToPlayer) {
    const offsets = monster.isBoss ? [-0.16, 0, 0.16] : [0];
    for (const off of offsets) {
      const a = angleToPlayer + off;
      this.projectiles.push({
        fromPlayer: false,
        ownerId: monster.id,
        sprite: 'enemyOrb',
        x: monster.x + Math.cos(a) * 0.45,
        y: monster.y + Math.sin(a) * 0.45,
        vx: Math.cos(a) * monster.projectileSpeed,
        vy: Math.sin(a) * monster.projectileSpeed,
        damage: monster.projectileDamage,
        size: monster.isBoss ? 0.42 : 0.32,
        life: 3.4
      });
    }
  }

  _updateProjectiles(dt) {
    const p = this.player;
    const survivors = [];

    for (const proj of this.projectiles) {
      proj.life -= dt;
      if (proj.life <= 0) continue;

      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;

      if (isWall(proj.x, proj.y)) {
        if (proj.fromPlayer) {
          this._spawnScreenBurst(0.5, 0.5, 'rgba(255, 130, 50, ALPHA)', 5);
        }
        continue;
      }

      if (proj.fromPlayer) {
        let hitSomething = false;
        for (const m of this.monsters) {
          if (m.dead) continue;
          const dist = Math.hypot(m.x - proj.x, m.y - proj.y);
          if (dist <= m.radius + 0.36) {
            hitSomething = true;
            this._damageMonster(m, proj.damage);
            // Apply mild splash to adjacent enemies
            for (const other of this.monsters) {
              if (other.dead || other.id === m.id) continue;
              if (Math.hypot(other.x - proj.x, other.y - proj.y) <= proj.splashRadius) {
                this._damageMonster(other, Math.round(proj.damage * 0.45));
              }
            }
            this._triggerShake(0.12, 0.35);
            break;
          }
        }
        if (!hitSomething) survivors.push(proj);
      } else {
        // Enemy projectile hitting player
        const dist = Math.hypot(proj.x - p.x, proj.y - p.y);
        if (dist < 0.48) {
          if (p.shieldActive) {
            // Perfect Shield Block + Arcane Reflect!
            this.sound.playShieldBlock();
            this._triggerFlash(80, 245, 255, 0.6);
            this.floatingTexts.push({
              screenX: 0.5,
              screenY: 0.42,
              text: '🛡️ 완벽 방어 + 반사!',
              color: 'rgba(110, 245, 255, ALPHA)',
              life: 0.85,
              maxLife: 0.85
            });
            const attacker = this.monsters.find((m) => m.id === proj.ownerId && !m.dead);
            if (attacker) {
              this._damageMonster(attacker, SPELL_CONFIG.shield.reflectDamage, '🛡️ 반사');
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

      // Gentle magnetic pull within 2.5 tiles
      if (dist < 2.5 && dist > 0.01) {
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
