import { BASE_GRAVITY, GRID_UNIT, BARREL_LENGTH, TANK_RADIUS } from './constants.js';

/**
 * Computes the world-space muzzle tip position for a tank's barrel.
 * Canvas Y is up-negative, so positive slope m aims upward.
 * @param {import('./constants.js').TankInstance} tank
 * @returns {{ x: number, y: number }}
 */
export function getMuzzlePosition(tank) {
  const m = tank?.aim?.m ?? 0;
  const dir = tank?.aim?.dir ?? tank?.facing ?? 1;
  const theta = Math.atan(m);
  const turretY = tank.y - TANK_RADIUS * 0.3;

  return {
    x: tank.x + dir * Math.cos(theta) * BARREL_LENGTH,
    y: turretY - Math.sin(theta) * BARREL_LENGTH,
  };
}

/**
 * Converts y = mx + b aim parameters, tank type, and weapon modifiers
 * into initial launch velocity and effective gravity.
 * @param {import('./constants.js').AimParams} aim
 * @param {Object} [tankType]
 * @param {Object} [weapon]
 * @returns {{ vx: number, vy: number, gEff: number, speed: number, theta: number }}
 */
export function aimToLaunchVelocity(aim, tankType, weapon) {
  const theta = Math.atan(aim.m);
  const speed = (220 + aim.b * 46) * (tankType?.velocityMult || 1) * (weapon?.speedMult || 1);
  const vx = aim.dir * Math.cos(theta) * speed;
  const vy = -Math.sin(theta) * speed;
  const gEff = BASE_GRAVITY * aim.k * (weapon?.gravityMult ?? 1);

  return { vx, vy, gEff, speed, theta };
}

/**
 * Formats aim parameters into a readable linear equation string.
 * @param {import('./constants.js').AimParams} aim
 * @returns {string}
 */
export function formatEquation(aim) {
  const mVal = Math.abs(aim.m) < 0.05 ? 0 : Number(aim.m.toFixed(2));
  const bVal = Number(aim.b.toFixed(1));
  const sign = bVal >= 0 ? '+' : '-';
  return `y = ${mVal}x ${sign} ${Math.abs(bVal)}`;
}

/**
 * Samples the linear y = mx + b guide line, intercept point, and rise/run triangle
 * in canvas coordinates for rendering.
 * @param {number} muzzleX
 * @param {number} muzzleY
 * @param {import('./constants.js').AimParams} aim
 * @param {number} [maxUnits=12]
 * @returns {{
 *   linePoints: Array<{x: number, y: number}>,
 *   interceptPoint: {x: number, y: number},
 *   triangle: { p0: {x: number, y: number}, p1: {x: number, y: number}, p2: {x: number, y: number}, rise: number, run: number }
 * }}
 */
export function sampleLinearGuide(muzzleX, muzzleY, aim, maxUnits = 12) {
  const dir = aim.dir || 1;
  const m = aim.m || 0;
  const linePoints = [];
  const step = 1;

  for (let u = 0; u <= maxUnits; u += step) {
    linePoints.push({
      x: muzzleX + dir * u * GRID_UNIT,
      y: muzzleY - m * u * GRID_UNIT,
    });
  }

  const interceptPoint = { x: muzzleX, y: muzzleY };

  const u0 = maxUnits >= 3 ? 1 : 0;
  const run = Math.max(1, Math.min(2, maxUnits - u0));
  const u1 = u0 + run;

  const p0 = {
    x: muzzleX + dir * u0 * GRID_UNIT,
    y: muzzleY - m * u0 * GRID_UNIT,
  };
  const p1 = {
    x: muzzleX + dir * u1 * GRID_UNIT,
    y: muzzleY - m * u0 * GRID_UNIT,
  };
  const p2 = {
    x: muzzleX + dir * u1 * GRID_UNIT,
    y: muzzleY - m * u1 * GRID_UNIT,
  };
  const rise = Number((m * run).toFixed(2));

  return {
    linePoints,
    interceptPoint,
    triangle: { p0, p1, p2, rise, run },
  };
}

/**
 * Simulates projectile motion for preview rendering using fixed dt = 0.04.
 * @param {number} muzzleX
 * @param {number} muzzleY
 * @param {import('./constants.js').AimParams} aim
 * @param {number} wind
 * @param {Object} [tankType]
 * @param {Object} [weapon]
 * @param {number} [steps=36]
 * @returns {Array<{x: number, y: number}>}
 */
export function sampleTrajectoryPreview(muzzleX, muzzleY, aim, wind, tankType, weapon, steps = 36) {
  const dt = 0.04;
  const { vx: initVx, vy: initVy, gEff } = aimToLaunchVelocity(aim, tankType, weapon);
  const isLaser = Boolean(weapon?.isLaser || weapon?.id === 'laser');

  let x = muzzleX;
  let y = muzzleY;
  let vx = initVx;
  let vy = initVy;

  const points = [{ x, y }];
  for (let i = 0; i < steps; i++) {
    if (!isLaser) {
      vx += (wind || 0) * dt;
      vy += gEff * dt;
    }
    x += vx * dt;
    y += vy * dt;
    points.push({ x, y });
  }

  return points;
}
