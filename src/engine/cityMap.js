/**
 * 24x24 Cursed Metropolis Map & Auto-Patrol Route
 * 0: Street / Open Plaza
 * 1: Skyscraper (lit city windows)
 * 2: Neon Storefront
 * 3: Arcane Rune Stone Pillar
 * 4: Steel Quarantine Barrier
 * 5: Citadel Obsidian Gate
 */

export const MAP_WIDTH = 24;
export const MAP_HEIGHT = 24;

// prettier-ignore
export const CITY_GRID = [
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,2,2,1,1,3,0,0,0,0,0,3,1,2,2,1,1,2,2,1,1,1,1,1],
  [1,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,1,1,1],
  [1,1,0,0,0,2,2,4,0,0,3,0,0,0,0,0,0,0,0,0,0,2,1,1],
  [1,1,0,0,1,1,1,1,0,0,1,1,0,0,0,2,2,0,0,0,0,1,1,1],
  [1,2,0,0,1,1,1,1,0,0,1,1,0,0,0,1,1,0,0,0,0,2,1,1],
  [1,2,0,0,0,0,2,1,0,0,2,2,0,0,0,1,1,0,0,0,0,1,1,1],
  [1,1,1,4,0,0,2,1,0,0,1,1,0,0,0,4,5,0,0,0,5,4,1,1],
  [1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,1,5,0,0,0,5,1,1,1],
  [1,2,2,1,0,0,1,1,3,0,0,0,0,0,0,1,1,0,0,0,1,1,1,1],
  [1,2,0,0,0,0,1,1,0,0,0,0,0,0,3,1,3,0,0,0,0,3,1,1],
  [1,1,0,0,0,0,2,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,1],
  [1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,5,1],
  [1,2,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,1,1],
  [1,2,0,0,0,2,2,1,0,0,0,0,0,0,3,1,0,0,0,0,0,0,1,1],
  [1,1,0,0,0,1,1,1,3,0,0,0,0,1,1,1,0,0,0,0,0,0,5,1],
  [1,2,0,0,0,1,1,2,2,4,0,0,0,2,1,1,0,0,0,0,0,0,5,1],
  [1,2,0,0,0,2,1,1,1,1,0,0,0,2,1,3,0,0,0,0,0,0,5,1],
  [1,1,0,0,0,1,1,1,1,1,0,0,0,1,1,5,0,0,0,0,0,0,5,1],
  [1,2,0,0,0,2,2,0,0,0,0,0,0,0,0,5,0,0,0,0,0,0,5,1],
  [1,2,0,0,0,0,0,0,0,0,2,2,0,0,0,3,0,0,0,0,0,3,5,1],
  [1,1,0,0,0,0,0,0,0,0,1,1,1,1,1,1,5,5,5,5,5,5,1,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
];

export const PLAYER_START = {
  x: 3.0,
  y: 20.5,
  angle: -Math.PI / 2 // Facing North up Neon Boulevard
};

/**
 * Encounter zones across the city.
 * Both Free Motion and Auto-Patrol share these monster ambushes.
 */
export const ENCOUNTER_ZONES = [
  {
    id: 'zone_boulevard',
    name: '네온 진입로',
    triggerX: 3.0,
    triggerY: 16.5,
    triggerRadius: 3.2,
    monsters: [
      { type: 'imp', x: 2.6, y: 12.8 },
      { type: 'imp', x: 4.1, y: 12.2 }
    ]
  },
  {
    id: 'zone_crossroads',
    name: '중앙 마법 사거리',
    triggerX: 8.5,
    triggerY: 12.8,
    triggerRadius: 3.6,
    monsters: [
      { type: 'imp', x: 11.2, y: 11.2 },
      { type: 'gargoyle', x: 12.8, y: 12.8 },
      { type: 'golem', x: 11.8, y: 14.0 }
    ]
  },
  {
    id: 'zone_alley',
    name: '그림자 골목길',
    triggerX: 13.0,
    triggerY: 7.5,
    triggerRadius: 3.5,
    monsters: [
      { type: 'gargoyle', x: 12.8, y: 3.5 },
      { type: 'imp', x: 14.5, y: 3.2 },
      { type: 'golem', x: 17.5, y: 3.5 }
    ]
  },
  {
    id: 'zone_citadel',
    name: '시타델 보스 광장',
    triggerX: 18.8,
    triggerY: 11.5,
    triggerRadius: 4.2,
    isBossZone: true,
    monsters: [
      { type: 'imp', x: 17.0, y: 15.2 },
      { type: 'gargoyle', x: 20.8, y: 15.2 },
      { type: 'boss', x: 19.0, y: 18.0 }
    ]
  }
];

/**
 * Guided city patrol path for Auto-Patrol mode.
 * Each waypoint optionally links to an encounter zone where the hero pauses to fight.
 */
export const PATROL_WAYPOINTS = [
  { x: 3.0, y: 16.8, zoneId: 'zone_boulevard', lookAt: { x: 3.3, y: 12.5 } },
  { x: 3.0, y: 12.8 },
  { x: 8.2, y: 12.8, zoneId: 'zone_crossroads', lookAt: { x: 12.0, y: 12.6 } },
  { x: 12.8, y: 12.2 },
  { x: 13.0, y: 7.6, zoneId: 'zone_alley', lookAt: { x: 13.5, y: 3.4 } },
  { x: 13.4, y: 3.4 },
  { x: 18.8, y: 3.4 },
  { x: 18.8, y: 11.8, zoneId: 'zone_citadel', lookAt: { x: 19.0, y: 17.8 } },
  { x: 19.0, y: 15.5 }
];

export function getTile(x, y) {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= MAP_WIDTH || ty >= MAP_HEIGHT) {
    return 1;
  }
  return CITY_GRID[ty][tx];
}

export function isWall(x, y) {
  return getTile(x, y) > 0;
}

/**
 * Checks circular entity collision against grid tiles.
 */
export function canStandAt(x, y, radius = 0.28) {
  return (
    !isWall(x - radius, y - radius) &&
    !isWall(x + radius, y - radius) &&
    !isWall(x - radius, y + radius) &&
    !isWall(x + radius, y + radius)
  );
}

/**
 * Smooth wall-sliding movement helper.
 */
export function moveWithSlide(x, y, dx, dy, radius = 0.28) {
  let nx = x;
  let ny = y;
  if (canStandAt(x + dx, y, radius)) {
    nx = x + dx;
  }
  if (canStandAt(nx, y + dy, radius)) {
    ny = y + dy;
  }
  return { x: nx, y: ny };
}

/**
 * DDA line-of-sight check between two world points.
 */
export function hasLineOfSight(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.05) return true;
  const steps = Math.ceil(dist * 6);
  const sx = dx / steps;
  const sy = dy / steps;
  for (let i = 1; i < steps; i++) {
    if (isWall(x1 + sx * i, y1 + sy * i)) {
      return false;
    }
  }
  return true;
}
