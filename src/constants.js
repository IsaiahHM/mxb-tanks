/**
 * Shared constants and data-structure contracts for Slope Tanks.
 * All 4 teams import from this file so modules integrate cleanly.
 */

export const WORLD_WIDTH = 1400;
export const WORLD_HEIGHT = 760;
export const WATER_Y = 718;

/** 30px = 1 mathematical coordinate unit on the y = mx + b grid */
export const GRID_UNIT = 30;

export const MAX_PLAYERS = 6;
export const MIN_PLAYERS = 2;

export const BASE_GRAVITY = 380; // px/s^2
export const TANK_RADIUS = 20;
export const BARREL_LENGTH = 28;
export const DEFAULT_TURN_SECONDS = 30;

export const STORAGE_KEY = 'slope_tanks_save_v1';

export const BIOMES = [
  'hills',
  'caves',
  'canyon',
  'arctic',
  'volcano',
  'cyber_city',
  'moon_base',
  'sky_islands',
];

export const STARTER_BIOMES = ['hills', 'caves', 'canyon', 'arctic', 'volcano'];

export const SHOP_MAPS = [
  {
    id: 'cyber_city',
    name: 'Neon Cyber City',
    icon: '🌃',
    cost: 350,
    skyGrad: 'linear-gradient(135deg, #09031a, #4c1d95, #ec4899)',
    description: 'Fight across neon rooftops & glass towers over an electric plasma grid!',
  },
  {
    id: 'moon_base',
    name: 'Lunar Crater Base',
    icon: '🌙',
    cost: 500,
    skyGrad: 'linear-gradient(135deg, #020617, #1e293b, #38bdf8)',
    description: 'Battle across deep moon craters and steel sky-bridges under Earthrise!',
  },
  {
    id: 'sky_islands',
    name: 'Floating Sky Islands',
    icon: '☁️',
    cost: 700,
    skyGrad: 'linear-gradient(135deg, #0284c7, #38bdf8, #fef08a)',
    description: 'Blast rivals off lush floating islands suspended high above the clouds!',
  },
];

export const PLAYER_COLORS = [
  '#4ade80', // P1: Neon Olive/Green
  '#f87171', // P2: Crimson Red
  '#38bdf8', // P3: Sky Cyan
  '#facc15', // P4: Arcade Gold
  '#c084fc', // P5: Electric Purple
  '#fb923c', // P6: Blaze Orange
];

export const AIM_LIMITS = {
  mMin: -3.0,
  mMax: 3.0,
  mStep: 0.1,
  bMin: 1.0,
  bMax: 15.0,
  bStep: 0.5,
  kMin: 0.25,
  kMax: 2.0,
  kStep: 0.05,
};

/**
 * Shared Data Shapes (JSDoc Contracts):
 *
 * @typedef {Object} AimParams
 * @property {number} m   - Slope (-3.0 to 3.0). Raises/lowers aim angle: atan(m).
 * @property {number} b   - Y-intercept / power boost (1.0 to 15.0). Controls range/speed.
 * @property {number} k   - Gravity curve factor (0.25 to 2.0). Curvier (>1) or straighter (<1).
 * @property {1|-1} dir   - Facing / horizontal firing direction (1 = right, -1 = left).
 *
 * @typedef {Object} TankInstance
 * @property {string} id
 * @property {string} name
 * @property {boolean} isBot
 * @property {'easy'|'medium'|'hard'} botDifficulty
 * @property {string} color
 * @property {string} tankTypeId
 * @property {number} x
 * @property {number} y
 * @property {number} vx
 * @property {number} vy
 * @property {number} angle        - Terrain tilt angle in radians
 * @property {number} hp
 * @property {number} maxHp
 * @property {number} fuel
 * @property {number} maxFuel
 * @property {boolean} alive
 * @property {1|-1} facing
 * @property {boolean} chilled
 * @property {AimParams} aim
 * @property {number} fireTicks    - Remaining turns of napalm burn
 *
 * @typedef {Object} Projectile
 * @property {string} id
 * @property {string} ownerId
 * @property {string} weaponId
 * @property {number} x
 * @property {number} y
 * @property {number} vx
 * @property {number} vy
 * @property {number} gEff         - Effective gravity px/s^2
 * @property {number} age
 * @property {number} bouncesLeft
 * @property {number} drillTimeLeft
 * @property {boolean} hasSplit
 * @property {boolean} isSubmunition
 * @property {boolean} isLaser
 * @property {Array<{x:number,y:number}>} trail
 * @property {boolean} alive
 *
 * @typedef {Object} Crate
 * @property {string} id
 * @property {number} x
 * @property {number} y
 * @property {number} vy
 * @property {'coins'|'health'|'ammo'} kind
 * @property {number} amount
 * @property {string} [weaponId]
 * @property {boolean} landed
 * @property {boolean} alive
 */
