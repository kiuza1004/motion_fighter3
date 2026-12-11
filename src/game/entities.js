/**
 * Spell specs and monster archetype definitions.
 */

export const SPELL_CONFIG = {
  fireball: {
    id: 'fireball',
    name: '파이어볼',
    gestureLabel: '한 손 펀치',
    manaCost: 8,
    cooldown: 0.42,
    damage: 34,
    speed: 9.0
  },
  frost: {
    id: 'frost',
    name: '프로스트 웨이브',
    gestureLabel: '양팔 펼치기',
    manaCost: 20,
    cooldown: 2.2,
    damage: 28,
    range: 7.8,
    coneRad: 1.15
  },
  lightning: {
    id: 'lightning',
    name: '체인 라이트닝',
    gestureLabel: '양손 만세',
    manaCost: 28,
    cooldown: 3.0,
    damage: 58,
    chainDamage: 36,
    range: 9.5
  },
  shield: {
    id: 'shield',
    name: '아케인 실드',
    gestureLabel: '양팔 X 교차',
    manaPerSec: 12,
    reflectDamage: 26
  }
};

export const MONSTER_ARCHETYPES = {
  imp: {
    name: '그림자 임프',
    maxHp: 65,
    speed: 1.45,
    scale: 0.85,
    radius: 0.34,
    flyHeight: 0,
    preferredDist: 3.2,
    attackInterval: 2.4,
    projectileDamage: 10,
    projectileSpeed: 4.5,
    score: 150
  },
  gargoyle: {
    name: '네온 가고일',
    maxHp: 95,
    speed: 1.65,
    scale: 0.95,
    radius: 0.36,
    flyHeight: 0.14,
    preferredDist: 4.0,
    attackInterval: 2.2,
    projectileDamage: 12,
    projectileSpeed: 5.0,
    score: 250
  },
  golem: {
    name: '아스팔트 골렘',
    maxHp: 175,
    speed: 0.92,
    scale: 1.18,
    radius: 0.44,
    flyHeight: 0,
    preferredDist: 2.8,
    attackInterval: 2.9,
    projectileDamage: 17,
    projectileSpeed: 4.2,
    score: 350
  },
  boss: {
    name: '도시의 아크데몬',
    maxHp: 420,
    speed: 1.05,
    scale: 1.48,
    radius: 0.54,
    flyHeight: 0.04,
    preferredDist: 4.4,
    attackInterval: 2.5,
    projectileDamage: 15,
    projectileSpeed: 4.8,
    score: 1200,
    isBoss: true
  }
};

let nextEntityId = 1;

export function createMonster(type, x, y, zoneId) {
  const spec = MONSTER_ARCHETYPES[type] || MONSTER_ARCHETYPES.imp;
  return {
    id: nextEntityId++,
    type,
    name: spec.name,
    zoneId,
    x,
    y,
    hp: spec.maxHp,
    maxHp: spec.maxHp,
    speed: spec.speed,
    scale: spec.scale,
    radius: spec.radius,
    flyHeight: spec.flyHeight,
    preferredDist: spec.preferredDist,
    attackInterval: spec.attackInterval,
    projectileDamage: spec.projectileDamage,
    projectileSpeed: spec.projectileSpeed,
    score: spec.score,
    isBoss: Boolean(spec.isBoss),
    attackCooldown: 1.0 + Math.random() * 1.1,
    telegraphTimer: 0,
    attackAnim: 0,
    hitFlash: 0,
    frozenTimer: 0,
    stunTimer: 0,
    strafeDir: Math.random() > 0.5 ? 1 : -1,
    dead: false,
    deathTimer: 0
  };
}
