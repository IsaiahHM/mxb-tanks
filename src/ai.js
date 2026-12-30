import { WORLD_WIDTH, WATER_Y, AIM_LIMITS } from './constants.js';
import { getMuzzlePosition, aimToLaunchVelocity } from './math-engine.js';
import { WEAPONS } from './weapons.js';
import { getTankType } from './tanks.js';

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function snapToStep(val, step, min, max) {
  const snapped = Math.round(val / step) * step;
  return clamp(Number(snapped.toFixed(2)), min, max);
}

function isSolid(terrain, x, y) {
  if (!terrain || typeof terrain.isSolid !== 'function') return false;
  return terrain.isSolid(x, y);
}

function getAvailableWeapons(bot) {
  const list = Array.isArray(WEAPONS) ? WEAPONS : Object.values(WEAPONS || {});
  if (list.length === 0) {
    return [{ id: 'standard', speedMult: 1, gravityMult: 1, damage: 25 }];
  }
  return list.filter((w) => {
    if (!w || !w.id) return false;
    if (w.id === 'standard') return true;
    if (bot.ammo && typeof bot.ammo[w.id] === 'number') {
      return bot.ammo[w.id] > 0;
    }
    return true;
  });
}

function chooseWeapon(bot, target, dist, availableWeapons, biomeId = 'hills') {
  const byId = new Map(availableWeapons.map((w) => [w.id, w]));
  if (bot.botDifficulty === 'easy') {
    if (Math.random() < 0.8) return byId.get('standard') || availableWeapons[0];
    return byId.get('bouncer') || byId.get('standard') || availableWeapons[0];
  }

  if (bot.botDifficulty === 'hard') {
    // Hard bots are cave-aware and prefer Laser/Drill/Bouncer in tight spaces
    const hardOrder = biomeId === 'caves'
      ? ['laser', 'bouncer', 'drill', 'homing', 'triple_volley', 'standard']
      : dist < 270
        ? ['nuke', 'quake', 'triple_volley', 'napalm', 'laser', 'standard']
        : ['laser', 'homing', 'cluster', 'drill', 'nuke', 'standard'];
    for (const id of hardOrder) {
      if (byId.has(id) && (id === 'standard' || Math.random() < 0.78)) {
        return byId.get(id);
      }
    }
  }

  const preferredOrder = dist < 260
    ? ['quake', 'triple_volley', 'napalm', 'cluster', 'standard']
    : ['homing', 'cluster', 'triple_volley', 'bouncer', 'drill', 'standard'];

  for (const id of preferredOrder) {
    if (byId.has(id) && (id === 'standard' || Math.random() < 0.6)) {
      return byId.get(id);
    }
  }
  return byId.get('standard') || availableWeapons[0];
}

function simulateCandidate(bot, target, aim, wind, tankType, weapon, terrain) {
  const muzzle = getMuzzlePosition({ ...bot, aim });
  const { vx: initVx, vy: initVy, gEff } = aimToLaunchVelocity(aim, tankType, weapon);
  const isLaser = Boolean(weapon?.isLaser || weapon?.id === 'laser');

  const dt = 0.045;
  const maxSteps = isLaser ? 60 : 95;
  let x = muzzle.x;
  let y = muzzle.y;
  let vx = initVx;
  let vy = initVy;

  let minDist = Infinity;
  let hitSelf = false;

  for (let i = 0; i < maxSteps; i++) {
    if (!isLaser) {
      vx += wind * dt;
      vy += gEff * dt;
    }
    x += vx * dt;
    y += vy * dt;

    if (x < 0 || x > WORLD_WIDTH || y > WATER_Y) {
      break;
    }

    const dTarget = Math.hypot(x - target.x, y - target.y);
    if (dTarget < minDist) {
      minDist = dTarget;
    }

    if (i < 4 && Math.hypot(x - bot.x, y - bot.y) < 28) {
      hitSelf = true;
    }

    if (dTarget <= 22) {
      return { minDist: 0, impactDist: 0, hitSelf: false };
    }

    if (isSolid(terrain, x, y)) {
      const impactDist = Math.hypot(x - target.x, y - target.y);
      if (i < 6 && Math.hypot(x - bot.x, y - bot.y) < 42) {
        hitSelf = true;
      }
      return { minDist: Math.min(minDist, impactDist), impactDist, hitSelf };
    }
  }

  return { minDist, impactDist: minDist, hitSelf };
}

/**
 * Computes the AI bot's turn decision: movement, weapon selection, and y = mx + b aim.
 * Evaluates living opponents and tests candidate trajectories against real terrain.
 * @param {import('./constants.js').TankInstance} bot
 * @param {Object} state
 * @param {Object} terrain
 * @returns {{ moveDir: -1|0|1, moveDuration: number, weaponId: string, targetAim: import('./constants.js').AimParams }}
 */
export function computeBotTurn(bot, state, terrain) {
  const opponents = (state.tanks || []).filter((t) => t.alive && t.id !== bot.id);
  if (opponents.length === 0) {
    return {
      moveDir: 0,
      moveDuration: 0,
      weaponId: 'standard',
      targetAim: { ...bot.aim },
    };
  }

  // Pick closest / lowest-HP weighted target
  let target = opponents[0];
  let bestTargetScore = Infinity;
  for (const opp of opponents) {
    const d = Math.hypot(opp.x - bot.x, opp.y - bot.y);
    const score = d + opp.hp * 2.5;
    if (score < bestTargetScore) {
      bestTargetScore = score;
      target = opp;
    }
  }

  const distToTarget = Math.hypot(target.x - bot.x, target.y - bot.y);
  const dir = target.x >= bot.x ? 1 : -1;
  const tankType = getTankType(bot.tankTypeId);
  const availableWeapons = getAvailableWeapons(bot);
  const weapon = chooseWeapon(bot, target, distToTarget, availableWeapons, state.biomeId);
  const wind = state.wind || 0;

  // Optional tactical movement
  let moveDir = 0;
  let moveDuration = 0;
  if ((bot.fuel || 0) > 15 && bot.botDifficulty !== 'easy' && Math.random() < 0.45) {
    moveDir = Math.random() < 0.5 ? 1 : -1;
    moveDuration = 0.35 + Math.random() * 0.45;
  }

  // Search candidate (m, b, k) trajectories
  const mCandidates = [-0.6, -0.2, 0.2, 0.5, 0.8, 1.1, 1.4, 1.8, 2.2, 2.6];
  const bCandidates = [2.5, 4.5, 6.5, 8.5, 10.5, 12.5, 14.5];
  const kCandidates = [0.65, 1.0, 1.35];

  let bestAim = { m: 1.0, b: 8.0, k: 1.0, dir };
  let bestScore = Infinity;

  for (const k of kCandidates) {
    for (const m of mCandidates) {
      for (const b of bCandidates) {
        const candidateAim = { m, b, k, dir };
        const res = simulateCandidate(bot, target, candidateAim, wind, tankType, weapon, terrain);
        const penalty = res.hitSelf ? 500 : 0;
        const score = res.impactDist * 0.7 + res.minDist * 0.3 + penalty;

        if (score < bestScore) {
          bestScore = score;
          bestAim = candidateAim;
        }
        if (score < 12) break;
      }
      if (bestScore < 12) break;
    }
    if (bestScore < 12) break;
  }

  // Difficulty-scaled noise
  const difficulty = bot.botDifficulty || 'medium';
  const noiseMap = {
    easy: { m: 0.38, b: 2.2, k: 0.2 },
    medium: { m: 0.14, b: 0.8, k: 0.1 },
    hard: { m: 0.03, b: 0.2, k: 0.03 },
  };
  const noise = noiseMap[difficulty] || noiseMap.medium;

  const noisyM = bestAim.m + (Math.random() * 2 - 1) * noise.m;
  const noisyB = bestAim.b + (Math.random() * 2 - 1) * noise.b;
  const noisyK = bestAim.k + (Math.random() * 2 - 1) * noise.k;

  const taunts = {
    easy: ['Trying slope', 'Hope this lands!', 'Math time!'],
    medium: ['Dialing in', 'Watch this arc!', 'Calculating'],
    hard: ['Locked on!', 'Precision slope:', 'Pure math:'],
  };
  const pool = taunts[difficulty] || taunts.medium;
  const tauntPrefix = pool[Math.floor(Math.random() * pool.length)];

  return {
    moveDir,
    moveDuration,
    weaponId: weapon.id,
    tauntPrefix,
    targetAim: {
      m: snapToStep(noisyM, AIM_LIMITS.mStep, AIM_LIMITS.mMin, AIM_LIMITS.mMax),
      b: snapToStep(noisyB, AIM_LIMITS.bStep, AIM_LIMITS.bMin, AIM_LIMITS.bMax),
      k: snapToStep(noisyK, AIM_LIMITS.kStep, AIM_LIMITS.kMin, AIM_LIMITS.kMax),
      dir,
    },
  };
}
