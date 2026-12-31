import { WORLD_WIDTH, WORLD_HEIGHT, WATER_Y, TANK_RADIUS, BASE_GRAVITY } from './constants.js';
import { getMuzzlePosition, aimToLaunchVelocity } from './math-engine.js';
import { getWeapon } from './weapons.js';
import { getTankType } from './tanks.js';

let nextProjSeq = 1;

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function isTerrainSolid(terrain, x, y) {
  if (!terrain) return false;
  if (typeof terrain.isSolid === 'function') return terrain.isSolid(x, y);
  return false;
}

function carveTerrain(terrain, x, y, radius) {
  if (!terrain) return;
  if (typeof terrain.carveCrater === 'function') {
    terrain.carveCrater(x, y, radius);
  } else if (typeof terrain.carveCircle === 'function') {
    terrain.carveCircle(x, y, radius);
  } else if (typeof terrain.destroyCircle === 'function') {
    terrain.destroyCircle(x, y, radius);
  }
}

function computeTerrainAngle(terrain, x, footY) {
  const probeOffset = 10;
  const sampleSurface = (sx) => {
    for (let dy = -16; dy <= 16; dy++) {
      if (isTerrainSolid(terrain, sx, footY + dy)) {
        return footY + dy;
      }
    }
    return footY;
  };
  const yLeft = sampleSurface(clamp(x - probeOffset, 0, WORLD_WIDTH));
  const yRight = sampleSurface(clamp(x + probeOffset, 0, WORLD_WIDTH));
  const angle = Math.atan2(yRight - yLeft, probeOffset * 2);
  return clamp(angle, -0.85, 0.85);
}

function createProjectile(ownerId, weapon, muzzle, vx, vy, gEff, overrides = {}) {
  return {
    id: `proj_${nextProjSeq++}_${Math.random().toString(36).slice(2, 6)}`,
    ownerId,
    weaponId: weapon.id,
    x: muzzle.x,
    y: muzzle.y,
    vx,
    vy,
    gEff,
    age: 0,
    bouncesLeft: weapon.id === 'bouncer' ? 3 : 0,
    bouncesUsed: 0,
    drillTimeLeft: weapon.id === 'drill' ? 0.45 : 0,
    hasSplit: false,
    isSubmunition: false,
    isLaser: Boolean(weapon.id === 'laser' || weapon.isLaser),
    trail: [{ x: muzzle.x, y: muzzle.y }],
    alive: true,
    ...overrides,
  };
}

/**
 * Spawns one or more Projectile objects for the tank's active weapon.
 * @param {import('./constants.js').TankInstance} tank
 * @param {Object} weapon
 * @param {Object} tankType
 * @returns {Array<import('./constants.js').Projectile>}
 */
export function spawnWeaponProjectiles(tank, weapon, tankType) {
  const resolvedWeapon = weapon || getWeapon('standard') || { id: 'standard' };
  const resolvedType = tankType || getTankType(tank.tankTypeId);
  const muzzle = getMuzzlePosition(tank);

  if (resolvedWeapon.id === 'triple_volley') {
    const offsets = [-0.14, 0, 0.14];
    return offsets.map((dm) => {
      const aimVariant = { ...tank.aim, m: tank.aim.m + dm };
      const { vx, vy, gEff } = aimToLaunchVelocity(aimVariant, resolvedType, resolvedWeapon);
      return createProjectile(tank.id, resolvedWeapon, muzzle, vx, vy, gEff);
    });
  }

  const { vx, vy, gEff } = aimToLaunchVelocity(tank.aim, resolvedType, resolvedWeapon);
  if (resolvedWeapon.id === 'laser' || resolvedWeapon.isLaser) {
    return [createProjectile(tank.id, resolvedWeapon, muzzle, vx, vy, 0, { isLaser: true })];
  }

  return [createProjectile(tank.id, resolvedWeapon, muzzle, vx, vy, gEff)];
}

function applyDamageAndKnockback(state, x, y, radius, weapon, attackerTank, isSubmunition, callbacks, shotMeta = {}) {
  const attackerType = attackerTank ? getTankType(attackerTank.tankTypeId) : null;
  const baseDamage = (weapon?.damage ?? 28) * (isSubmunition ? 0.48 : 1) * (attackerType?.damageMult ?? 1);
  const isFrostbyte = attackerType?.id === 'frostbyte' || attackerType?.chillsTarget;
  const isQuake = weapon?.id === 'quake';
  const baseKnockback = isQuake ? (weapon?.knockback ?? 360) : (weapon?.knockback ?? 160);

  for (const tank of state.tanks || []) {
    if (!tank.alive) continue;
    const distCenter = Math.hypot(tank.x - x, tank.y - y);
    const effectiveDist = Math.max(0, distCenter - TANK_RADIUS * 0.4);
    const reach = radius + TANK_RADIUS;
    if (effectiveDist >= reach) continue;

    const falloff = Math.max(0, 1 - effectiveDist / reach);
    let dmg = baseDamage * (0.25 + 0.75 * falloff);
    if (isFrostbyte) {
      dmg *= 1.1;
      tank.chilled = true;
    }

    const targetType = getTankType(tank.tankTypeId);
    if (targetType?.armorMult && targetType.armorMult !== 1) {
      dmg *= targetType.armorMult;
    }

    const finalDmg = Math.max(1, Math.round(dmg));
    tank.hp = Math.max(0, tank.hp - finalDmg);
    const distFromAttacker = attackerTank ? Math.hypot(tank.x - attackerTank.x, tank.y - attackerTank.y) : 0;
    callbacks?.onDamage?.(tank, finalDmg, attackerTank?.id, {
      ...shotMeta,
      weaponId: weapon?.id || 'standard',
      directHitDist: distCenter,
      distFromAttacker,
    });

    if (attackerTank && tank.id !== attackerTank.id) {
      const coinReward = Math.max(2, Math.round(finalDmg * 0.4));
      callbacks?.onCoin?.(coinReward, tank.x, tank.y - TANK_RADIUS, attackerTank.id);
    }

    const kbAngle = Math.atan2(tank.y - y, tank.x - x);
    const kb = baseKnockback * falloff;
    tank.vx += Math.cos(kbAngle) * kb;
    tank.vy += Math.sin(kbAngle) * kb - 55 * falloff;

    if (tank.hp <= 0 && tank.alive) {
      tank.alive = false;
      callbacks?.onKill?.(tank, attackerTank?.id);
      if (attackerTank && tank.id !== attackerTank.id) {
        callbacks?.onCoin?.(50, tank.x, tank.y - TANK_RADIUS * 1.5, attackerTank.id);
      }
    }
  }

  for (const crate of state.crates || []) {
    if (!crate.alive) continue;
    if (Math.hypot(crate.x - x, crate.y - y) <= radius + 16) {
      crate.alive = false;
    }
  }
}

function explodeAt(state, terrain, x, y, weapon, attackerTank, isSubmunition, callbacks, shotMeta = {}) {
  const attackerType = attackerTank ? getTankType(attackerTank.tankTypeId) : null;
  const radiusMult = (isSubmunition ? 0.55 : 1) * (attackerType?.blastMult ?? 1);
  const blastRadius = (weapon?.blastRadius ?? weapon?.radius ?? 38) * radiusMult;
  const craterRadius = (weapon?.craterRadius ?? weapon?.blastRadius ?? weapon?.radius ?? 38) * radiusMult;

  carveTerrain(terrain, x, y, craterRadius);
  callbacks?.onExplosion?.(x, y, blastRadius, weapon?.color || '#facc15', weapon?.id || 'standard');

  if (weapon?.id === 'napalm') {
    if (!Array.isArray(state.firePools)) state.firePools = [];
    state.firePools.push({
      x,
      y,
      radius: blastRadius * 0.9,
      turnsLeft: 3,
      ownerId: attackerTank?.id || null,
    });
  }

  applyDamageAndKnockback(state, x, y, blastRadius, weapon, attackerTank, isSubmunition, callbacks, shotMeta);
}

function resolveLaserBeam(p, state, terrain, weapon, attackerTank, callbacks) {
  const mag = Math.hypot(p.vx, p.vy) || 1;
  const dx = p.vx / mag;
  const dy = p.vy / mag;
  const stepSize = 4;
  const maxSteps = Math.ceil((WORLD_WIDTH * 1.5) / stepSize);
  const maxSolidPierce = 180;

  let rx = p.x;
  let ry = p.y;
  let solidPierced = 0;
  const hitTanks = new Set();

  for (let i = 0; i < maxSteps; i++) {
    rx += dx * stepSize;
    ry += dy * stepSize;

    if (rx < -20 || rx > WORLD_WIDTH + 20 || ry < -200 || ry > WATER_Y + 20) {
      break;
    }

    if (isTerrainSolid(terrain, rx, ry)) {
      solidPierced += stepSize;
      if (i % 2 === 0) {
        carveTerrain(terrain, rx, ry, 7);
      }
      if (solidPierced >= maxSolidPierce) {
        break;
      }
    }

    for (const tank of state.tanks || []) {
      if (!tank.alive || hitTanks.has(tank.id)) continue;
      if (tank.id === p.ownerId && i < 6) continue;
      if (Math.hypot(rx - tank.x, ry - tank.y) <= TANK_RADIUS + 6) {
        hitTanks.add(tank.id);
        applyDamageAndKnockback(state, rx, ry, 24, weapon, attackerTank, false, callbacks);
      }
    }
  }

  callbacks?.onLaserBeam?.(p.x, p.y, rx, ry, weapon?.color || '#38bdf8');
  p.alive = false;
}

function steerHomingProjectile(p, state, dt) {
  let nearest = null;
  let nearestDist = 280;

  for (const tank of state.tanks || []) {
    if (!tank.alive || tank.id === p.ownerId) continue;
    const d = Math.hypot(tank.x - p.x, tank.y - p.y);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = tank;
    }
  }

  if (!nearest) return;

  const speed = Math.hypot(p.vx, p.vy) || 1;
  const desiredAngle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
  const currentAngle = Math.atan2(p.vy, p.vx);

  let diff = desiredAngle - currentAngle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  const maxTurn = 4.5 * dt;
  const nextAngle = currentAngle + clamp(diff, -maxTurn, maxTurn);
  p.vx = Math.cos(nextAngle) * speed;
  p.vy = Math.sin(nextAngle) * speed;
}

/**
 * Advances all active projectiles, handling wind, gravity, sub-stepping,
 * terrain/tank collisions, and all 10 weapon behaviors.
 * @param {Object} state
 * @param {Object} terrain
 * @param {number} dt
 * @param {Object} [callbacks]
 */
export function stepProjectiles(state, terrain, dt, callbacks = {}) {
  const projectiles = state.projectiles || [];
  const newlySpawned = [];

  for (const p of projectiles) {
    if (!p.alive) continue;

    const weapon = getWeapon(p.weaponId) || { id: p.weaponId };
    const attackerTank = (state.tanks || []).find((t) => t.id === p.ownerId) || null;

    if (p.isLaser) {
      resolveLaserBeam(p, state, terrain, weapon, attackerTank, callbacks);
      continue;
    }

    p.age += dt;
    p.vx += (state.wind || 0) * dt;
    p.vy += p.gEff * dt;

    if (p.weaponId === 'homing' && p.age > 0.4) {
      steerHomingProjectile(p, state, dt);
    }

    if (p.weaponId === 'cluster' && !p.hasSplit && !p.isSubmunition && p.vy > 40) {
      p.hasSplit = true;
      p.alive = false;
      const spreadVx = [-95, -48, 0, 48, 95];
      for (const dvx of spreadVx) {
        newlySpawned.push(
          createProjectile(
            p.ownerId,
            weapon,
            { x: p.x, y: p.y },
            p.vx + dvx,
            p.vy - 25,
            p.gEff,
            { hasSplit: true, isSubmunition: true, age: 0.2 }
          )
        );
      }
      continue;
    }

    const totalDx = p.vx * dt;
    const totalDy = p.vy * dt;
    const dist = Math.hypot(totalDx, totalDy);
    const subSteps = Math.max(1, Math.ceil(dist / 4));
    const stepX = totalDx / subSteps;
    const stepY = totalDy / subSteps;

    for (let s = 0; s < subSteps; s++) {
      const nx = p.x + stepX;
      const ny = p.y + stepY;

      if (nx < -40 || nx > WORLD_WIDTH + 40 || ny > WATER_Y + 20) {
        p.alive = false;
        break;
      }

      let hitTank = false;
      for (const tank of state.tanks || []) {
        if (!tank.alive) continue;
        if (tank.id === p.ownerId && p.age < 0.08) continue;
        if (Math.hypot(nx - tank.x, ny - tank.y) <= TANK_RADIUS) {
          p.x = nx;
          p.y = ny;
          explodeAt(state, terrain, nx, ny, weapon, attackerTank, p.isSubmunition, callbacks);
          p.alive = false;
          hitTank = true;
          break;
        }
      }
      if (hitTank) break;

      let hitCrate = false;
      for (const crate of state.crates || []) {
        if (!crate.alive) continue;
        if (Math.hypot(nx - crate.x, ny - crate.y) <= 16) {
          p.x = nx;
          p.y = ny;
          explodeAt(state, terrain, nx, ny, weapon, attackerTank, p.isSubmunition, callbacks);
          p.alive = false;
          hitCrate = true;
          break;
        }
      }
      if (hitCrate) break;

      if (isTerrainSolid(terrain, nx, ny)) {
        if (p.weaponId === 'drill' && p.drillTimeLeft > 0) {
          carveTerrain(terrain, nx, ny, 10);
          p.drillTimeLeft -= dt / subSteps;
          p.vx *= 0.985;
          p.vy *= 0.985;
          p.x = nx;
          p.y = ny;
          callbacks?.onDust?.(nx, ny);
          if (p.drillTimeLeft <= 0) {
            explodeAt(state, terrain, nx, ny, weapon, attackerTank, p.isSubmunition, callbacks);
            p.alive = false;
            break;
          }
          continue;
        }

        if (p.weaponId === 'bouncer' && p.bouncesLeft > 0) {
          const norm = terrain?.getNormal?.(nx, ny) || { nx: 0, ny: -1 };
          const normX = norm.nx ?? norm.x ?? 0;
          const normY = norm.ny ?? norm.y ?? -1;
          const dot = p.vx * normX + p.vy * normY;
          if (dot < 0) {
            p.vx = (p.vx - 2 * dot * normX) * 0.78;
            p.vy = (p.vy - 2 * dot * normY) * 0.78;
          }
          p.bouncesLeft -= 1;
          p.bouncesUsed = (p.bouncesUsed || 0) + 1;
          p.x += normX * 2;
          p.y += normY * 2;
          callbacks?.onBounce?.(p.x, p.y);
          break;
        }

        p.x = nx;
        p.y = ny;
        explodeAt(state, terrain, nx, ny, weapon, attackerTank, p.isSubmunition, callbacks, {
          bouncesUsed: p.bouncesUsed || 0,
          isLaser: p.isLaser,
        });
        p.alive = false;
        break;
      }

      p.x = nx;
      p.y = ny;
    }

    if (p.alive) {
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 28) {
        p.trail.shift();
      }
    }
  }

  if (newlySpawned.length > 0) {
    projectiles.push(...newlySpawned);
  }
}

/**
 * Applies gravity to tanks and crates, settles them onto terrain slopes,
 * handles water/lava elimination, and resolves crate pickups.
 * @param {Object} state
 * @param {Object} terrain
 * @param {number} dt
 * @param {Object} [callbacks]
 */
export function stepTanksAndCrates(state, terrain, dt, callbacks = {}) {
  const footOffset = TANK_RADIUS * 0.7;
  const waterLevel = state.waterY ?? WATER_Y;

  for (const tank of state.tanks || []) {
    if (!tank.alive) continue;

    tank.vy = (tank.vy || 0) + BASE_GRAVITY * dt;
    tank.vx = tank.vx || 0;

    tank.x = clamp(tank.x + tank.vx * dt, TANK_RADIUS, WORLD_WIDTH - TANK_RADIUS);
    tank.y += tank.vy * dt;

    // Prevent jumping through cave ceilings
    if (tank.vy < 0 && isTerrainSolid(terrain, tank.x, tank.y - TANK_RADIUS * 0.8)) {
      tank.vy = 20;
      tank.y += 4;
    }

    if (isTerrainSolid(terrain, tank.x, tank.y + footOffset)) {
      let lift = 0;
      while (lift < 20 && isTerrainSolid(terrain, tank.x, tank.y + footOffset)) {
        tank.y -= 1;
        lift++;
      }
      tank.vy = 0;
      tank.vx *= Math.pow(0.02, dt);
      if (Math.abs(tank.vx) < 2) tank.vx = 0;
      tank.angle = computeTerrainAngle(terrain, tank.x, tank.y + footOffset);
    } else {
      tank.vx *= Math.pow(0.45, dt);
    }

    if (tank.y >= waterLevel) {
      tank.hp = 0;
      tank.alive = false;
      callbacks?.onKill?.(tank, null);
    }
  }

  for (const crate of state.crates || []) {
    if (!crate.alive) continue;

    crate.vy = (crate.vy || 0) + BASE_GRAVITY * dt;
    crate.y += crate.vy * dt;

    if (isTerrainSolid(terrain, crate.x, crate.y + 12)) {
      let lift = 0;
      while (lift < 12 && isTerrainSolid(terrain, crate.x, crate.y + 12)) {
        crate.y -= 1;
        lift++;
      }
      crate.vy = 0;
      crate.landed = true;
    }

    if (crate.y >= waterLevel) {
      crate.alive = false;
      continue;
    }

    for (const tank of state.tanks || []) {
      if (!tank.alive) continue;
      if (Math.hypot(tank.x - crate.x, tank.y - crate.y) <= TANK_RADIUS + 16) {
        crate.alive = false;
        if (crate.kind === 'coins') {
          callbacks?.onCoin?.(crate.amount || 25, crate.x, crate.y, tank.id);
        } else if (crate.kind === 'health') {
          tank.hp = Math.min(tank.maxHp || 100, tank.hp + (crate.amount || 25));
        } else if (crate.kind === 'ammo') {
          if (tank.ammo && crate.weaponId) {
            tank.ammo[crate.weaponId] = (tank.ammo[crate.weaponId] || 0) + (crate.amount || 1);
          }
          callbacks?.onPickup?.(tank, crate);
        }
        break;
      }
    }
  }
}

/**
 * Moves a tank horizontally if fuel remains, climbing slopes up to 8px.
 * @param {import('./constants.js').TankInstance} tank
 * @param {Object} terrain
 * @param {number} moveDir -1, 0, or 1
 * @param {number} dt
 * @returns {boolean} True if tank moved
 */
export function moveTank(tank, terrain, moveDir, dt) {
  if (!tank.alive || !moveDir || tank.fuel <= 0) return false;

  const dir = moveDir > 0 ? 1 : -1;
  tank.facing = dir;
  if (tank.aim) {
    tank.aim.dir = dir;
  }

  const tankType = getTankType(tank.tankTypeId);
  const moveSpeed = (tankType?.moveSpeed || 110) * (tank.chilled ? 0.7 : 1);
  const nextX = clamp(tank.x + dir * moveSpeed * dt, TANK_RADIUS, WORLD_WIDTH - TANK_RADIUS);
  const footOffset = TANK_RADIUS * 0.7;
  const footY = tank.y + footOffset;

  let nextY = tank.y;
  if (isTerrainSolid(terrain, nextX, footY)) {
    let climbed = false;
    for (let step = 1; step <= 8; step++) {
      if (!isTerrainSolid(terrain, nextX, footY - step)) {
        nextY = tank.y - step;
        climbed = true;
        break;
      }
    }
    if (!climbed) return false;
  } else {
    for (let drop = 1; drop <= 6; drop++) {
      if (isTerrainSolid(terrain, nextX, footY + drop)) {
        nextY = tank.y + drop - 1;
        break;
      }
    }
  }

  const movedDist = Math.abs(nextX - tank.x);
  tank.x = nextX;
  tank.y = nextY;
  tank.wheelPhase = (tank.wheelPhase || 0) + dir * movedDist * 0.14;
  tank.angle = computeTerrainAngle(terrain, tank.x, tank.y + footOffset);
  tank.fuel = Math.max(0, tank.fuel - Math.max(movedDist * 0.5, dt * 18));
  return movedDist > 0.01;
}
