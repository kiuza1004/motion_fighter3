import { MAP_HEIGHT, MAP_WIDTH, STAGES, getStageById } from './stages.js?v=1.7.1';

export { MAP_HEIGHT, MAP_WIDTH, STAGES, getStageById };

let activeStage = STAGES[0];

export function setActiveStage(stageId) {
  activeStage = getStageById(stageId);
  return activeStage;
}

export function getActiveStage() {
  return activeStage;
}

export function getActiveGrid() {
  return activeStage.grid;
}

export function getTile(x, y) {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= MAP_WIDTH || ty >= MAP_HEIGHT) {
    return 1;
  }
  return activeStage.grid[ty][tx];
}

/**
 * Returns true if tile blocks walking (walls 1..5, trees 8, deep river water 9).
 */
export function isWall(x, y) {
  return getTile(x, y) > 0;
}

/**
 * Returns true if tile blocks line-of-sight or magic projectiles.
 * River water (9) and low railings/boulders (4) let fireballs & vision pass right over!
 */
export function blocksSight(x, y) {
  const t = getTile(x, y);
  return t === 1 || t === 2 || t === 3 || t === 5;
}

export function canStandAt(x, y, radius = 0.28) {
  return (
    !isWall(x - radius, y - radius) &&
    !isWall(x + radius, y - radius) &&
    !isWall(x - radius, y + radius) &&
    !isWall(x + radius, y + radius)
  );
}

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
 * Line-of-sight check between two world points (passes freely over water & low barriers).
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
    if (blocksSight(x1 + sx * i, y1 + sy * i)) {
      return false;
    }
  }
  return true;
}
