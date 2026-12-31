import { WORLD_WIDTH, WORLD_HEIGHT, WATER_Y } from './constants.js';
import { fbm2D, getBiomeLighting } from './pbr-fx.js';

export const BIOME_DEFS = {
  hills: {
    id: 'hills',
    name: 'Rolling Hills',
    skyTop: '#1e6091',
    skyBottom: '#90e0ef',
    hazardType: 'water',
    hazardColor: '#0ea5e9',
    crustColor: '#4ade80',
    bodyColor: '#6b4423',
    accentColor: '#4a2e16',
    silhouetteColor: '#2d6a4f',
  },
  caves: {
    id: 'caves',
    name: 'Crystal Caverns',
    skyTop: '#0b0d17',
    skyBottom: '#1e1b4b',
    hazardType: 'water',
    hazardColor: '#06b6d4',
    crustColor: '#64748b',
    bodyColor: '#334155',
    accentColor: '#a855f7',
    silhouetteColor: '#1e293b',
  },
  canyon: {
    id: 'canyon',
    name: 'Red Canyon',
    skyTop: '#9a3412',
    skyBottom: '#fdba74',
    hazardType: 'water',
    hazardColor: '#0284c7',
    crustColor: '#ea580c',
    bodyColor: '#9a3412',
    accentColor: '#7c2d12',
    silhouetteColor: '#c2410c',
  },
  arctic: {
    id: 'arctic',
    name: 'Arctic Peaks',
    skyTop: '#0f172a',
    skyBottom: '#38bdf8',
    hazardType: 'water',
    hazardColor: '#0369a1',
    crustColor: '#f8fafc',
    bodyColor: '#93c5fd',
    accentColor: '#3b82f6',
    silhouetteColor: '#1e3a8a',
  },
  volcano: {
    id: 'volcano',
    name: 'Obsidian Volcano',
    icon: '🌋',
    skyTop: '#1c0a0a',
    skyBottom: '#7f1d1d',
    hazardType: 'lava',
    hazardColor: '#f97316',
    crustColor: '#57534e',
    bodyColor: '#1c1917',
    accentColor: '#ef4444',
    silhouetteColor: '#450a0a',
  },
  cyber_city: {
    id: 'cyber_city',
    name: 'Neon Cyber City',
    icon: '🌃',
    skyTop: '#070316',
    skyBottom: '#4c1d95',
    hazardType: 'lava',
    hazardColor: '#ec4899',
    crustColor: '#22d3ee',
    bodyColor: '#1e1b4b',
    accentColor: '#f472b6',
    silhouetteColor: '#130c2e',
  },
  moon_base: {
    id: 'moon_base',
    name: 'Lunar Crater Base',
    icon: '🌙',
    skyTop: '#020617',
    skyBottom: '#1e293b',
    hazardType: 'water',
    hazardColor: '#38bdf8',
    crustColor: '#cbd5e1',
    bodyColor: '#475569',
    accentColor: '#94a3b8',
    silhouetteColor: '#0f172a',
  },
  sky_islands: {
    id: 'sky_islands',
    name: 'Floating Sky Islands',
    icon: '☁️',
    skyTop: '#0369a1',
    skyBottom: '#bae6fd',
    hazardType: 'water',
    hazardColor: '#38bdf8',
    crustColor: '#22c55e',
    bodyColor: '#92400e',
    accentColor: '#fbbf24',
    silhouetteColor: '#0284c7',
  },
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Value-noise 1D helper for smooth deterministic heightmaps.
 */
function createNoise1D(rng, count = 64) {
  const vals = new Float32Array(count);
  for (let i = 0; i < count; i++) vals[i] = rng();
  return (xNorm) => {
    const pos = Math.max(0, Math.min(1, xNorm)) * (count - 1);
    const i0 = Math.floor(pos);
    const i1 = Math.min(count - 1, i0 + 1);
    const f = pos - i0;
    const u = f * f * (3 - 2 * f);
    return lerp(vals[i0], vals[i1], u);
  };
}

export class Terrain {
  /**
   * @param {string} biomeId
   * @param {number} [seed=12345]
   */
  constructor(biomeId = 'hills', seed = 12345) {
    this.biomeId = BIOME_DEFS[biomeId] ? biomeId : 'hills';
    this.biome = BIOME_DEFS[this.biomeId];
    this.seed = seed >>> 0;
    this.rng = mulberry32(this.seed);

    this.width = WORLD_WIDTH;
    this.height = WORLD_HEIGHT;
    this.mask = new Uint8Array(WORLD_WIDTH * WORLD_HEIGHT);

    this.canvas = document.createElement('canvas');
    this.canvas.width = WORLD_WIDTH;
    this.canvas.height = WORLD_HEIGHT;
    this.ctx = this.canvas.getContext('2d');

    this._generate();
  }

  _setSolidRect(x0, y0, x1, y1, val = 1) {
    const sx = Math.max(0, Math.floor(x0));
    const ex = Math.min(WORLD_WIDTH - 1, Math.floor(x1));
    const sy = Math.max(0, Math.floor(y0));
    const ey = Math.min(WORLD_HEIGHT - 1, Math.floor(y1));
    for (let y = sy; y <= ey; y++) {
      const row = y * WORLD_WIDTH;
      for (let x = sx; x <= ex; x++) {
        this.mask[row + x] = val;
      }
    }
  }

  _setSolidCircle(cx, cy, r, val = 1) {
    const r2 = r * r;
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(WORLD_WIDTH - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(WORLD_HEIGHT - 1, Math.ceil(cy + r));
    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      const row = y * WORLD_WIDTH;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        if (dx * dx + dy * dy <= r2) {
          this.mask[row + x] = val;
        }
      }
    }
  }

  _generate() {
    const id = this.biomeId;
    if (id === 'hills') this._genHills();
    else if (id === 'caves') this._genCaves();
    else if (id === 'canyon') this._genCanyon();
    else if (id === 'arctic') this._genArctic();
    else if (id === 'volcano') this._genVolcano();
    else if (id === 'cyber_city') this._genCyberCity();
    else if (id === 'moon_base') this._genMoonBase();
    else if (id === 'sky_islands') this._genSkyIslands();

    this._paintTerrainFromMask();
  }

  _genHills() {
    const n1 = createNoise1D(this.rng, 10);
    const n2 = createNoise1D(this.rng, 24);
    const n3 = createNoise1D(this.rng, 52);
    const p1 = this.rng() * Math.PI * 2;
    const p2 = this.rng() * Math.PI * 2;

    for (let x = 0; x < WORLD_WIDTH; x++) {
      const t = x / WORLD_WIDTH;
      const base =
        470 +
        Math.sin(t * Math.PI * 2.5 + p1) * 75 +
        Math.sin(t * Math.PI * 5.2 + p2) * 32 +
        (n1(t) - 0.5) * 90 +
        (n2(t) - 0.5) * 40 +
        (n3(t) - 0.5) * 14;
      const surfY = Math.max(280, Math.min(WATER_Y - 38, Math.round(base)));
      for (let y = surfY; y < WORLD_HEIGHT; y++) {
        this.mask[y * WORLD_WIDTH + x] = 1;
      }
    }
  }

  _genCaves() {
    const ceilNoise = createNoise1D(this.rng, 18);
    const stalNoise = createNoise1D(this.rng, 48);
    const floorNoise = createNoise1D(this.rng, 16);
    const floorDetail = createNoise1D(this.rng, 40);

    // 1. Solid rock ceiling (top ~120-210px) with stalactites
    for (let x = 0; x < WORLD_WIDTH; x++) {
      const t = x / WORLD_WIDTH;
      const baseCeil = 125 + ceilNoise(t) * 55;
      const stal = Math.max(0, stalNoise(t) - 0.55) * 95;
      const ceilY = Math.min(210, Math.round(baseCeil + stal));
      for (let y = 0; y <= ceilY; y++) {
        this.mask[y * WORLD_WIDTH + x] = 1;
      }

      // 2. Undulating cavern floor with >= 280px vertical clearance
      const floorBase = 525 + (floorNoise(t) - 0.5) * 95 + (floorDetail(t) - 0.5) * 28;
      const floorY = Math.max(495, Math.min(WATER_Y - 40, Math.round(floorBase)));
      for (let y = floorY; y < WORLD_HEIGHT; y++) {
        this.mask[y * WORLD_WIDTH + x] = 1;
      }
    }

    // 3. Mid-level destructible rock bridges (leaving wide clearance above/below)
    const bridges = [
      { x0: 340, x1: 500, y: 365 },
      { x0: 900, x1: 1060, y: 350 },
    ];
    for (const br of bridges) {
      const span = br.x1 - br.x0;
      for (let x = br.x0; x <= br.x1; x++) {
        const u = (x - br.x0) / span;
        const arch = Math.sin(u * Math.PI) * 14;
        const thickness = 18 + Math.sin(u * Math.PI * 3) * 4;
        const top = Math.round(br.y - arch);
        const bot = Math.round(top + thickness);
        for (let y = top; y <= bot; y++) {
          this.mask[y * WORLD_WIDTH + x] = 1;
        }
      }
    }
  }

  _genCanyon() {
    const detail = createNoise1D(this.rng, 45);
    // Tall red-rock mesas separated by deep water channels
    const mesas = [
      { x0: 0, x1: 310, y: 400 },
      { x0: 410, x1: 680, y: 330 },
      { x0: 780, x1: 1050, y: 360 },
      { x0: 1130, x1: 1400, y: 420 },
    ];

    // Deep canyon floor (below water in gaps)
    for (let x = 0; x < WORLD_WIDTH; x++) {
      const t = x / WORLD_WIDTH;
      let ySurf = WATER_Y + 18 + Math.round((detail(t) - 0.5) * 14);
      for (const m of mesas) {
        if (x >= m.x0 && x <= m.x1) {
          const edgeDist = Math.min(x - m.x0, m.x1 - x);
          const bevel = edgeDist < 22 ? (22 - edgeDist) * 4.5 : 0;
          ySurf = Math.round(m.y + bevel + (detail(t) - 0.5) * 12);
          break;
        }
      }
      for (let y = Math.max(220, ySurf); y < WORLD_HEIGHT; y++) {
        this.mask[y * WORLD_WIDTH + x] = 1;
      }
    }

    // Destructible sandstone arches spanning water gaps
    const arches = [
      { x0: 295, x1: 425, y: 445 },
      { x0: 665, x1: 795, y: 395 },
      { x0: 1035, x1: 1145, y: 455 },
    ];
    for (const a of arches) {
      const span = a.x1 - a.x0;
      for (let x = a.x0; x <= a.x1; x++) {
        const u = (x - a.x0) / span;
        const archLift = Math.sin(u * Math.PI) * 28;
        const thick = 26 + (1 - Math.sin(u * Math.PI)) * 12;
        const top = Math.round(a.y - archLift);
        const bot = Math.round(top + thick);
        for (let y = top; y <= bot; y++) {
          this.mask[y * WORLD_WIDTH + x] = 1;
        }
      }
    }
  }

  _genArctic() {
    const n1 = createNoise1D(this.rng, 14);
    const n2 = createNoise1D(this.rng, 36);
    for (let x = 0; x < WORLD_WIDTH; x++) {
      const t = x / WORLD_WIDTH;
      // Jagged triangle-like peaks
      const tri1 = Math.abs(((t * 3.5 + this.rng() * 0.001) % 1) * 2 - 1);
      const tri2 = Math.abs(((t * 7.0) % 1) * 2 - 1);
      const base =
        510 -
        tri1 * 130 -
        tri2 * 45 +
        (n1(t) - 0.5) * 65 +
        (n2(t) - 0.5) * 24;
      const surfY = Math.max(260, Math.min(WATER_Y - 40, Math.round(base)));
      for (let y = surfY; y < WORLD_HEIGHT; y++) {
        this.mask[y * WORLD_WIDTH + x] = 1;
      }
    }
  }

  _genVolcano() {
    const n1 = createNoise1D(this.rng, 16);
    const n2 = createNoise1D(this.rng, 44);
    for (let x = 0; x < WORLD_WIDTH; x++) {
      const t = x / WORLD_WIDTH;
      // Twin volcanic ridges with central caldera dipping near magma
      const distCenter = Math.abs(t - 0.5) * 2;
      const ridge =
        Math.sin(t * Math.PI * 3.0) * 65 +
        (1 - Math.abs(distCenter - 0.45)) * 85;
      const base =
        525 -
        ridge +
        (n1(t) - 0.5) * 70 +
        (n2(t) - 0.5) * 26;
      const surfY = Math.max(270, Math.min(WATER_Y + 12, Math.round(base)));
      for (let y = surfY; y < WORLD_HEIGHT; y++) {
        this.mask[y * WORLD_WIDTH + x] = 1;
      }
    }
  }

  _genCyberCity() {
    // Stepped skyscraper rooftops + glowing neon skybridges
    const towers = [
      { x0: 40, x1: 230, y: 460 },
      { x0: 250, x1: 420, y: 375 },
      { x0: 455, x1: 650, y: 430 },
      { x0: 690, x1: 890, y: 345 },
      { x0: 930, x1: 1120, y: 425 },
      { x0: 1150, x1: 1360, y: 470 },
    ];
    for (const tw of towers) {
      const jitter = Math.round((this.rng() - 0.5) * 34);
      const topY = Math.max(290, Math.min(540, tw.y + jitter));
      this._setSolidRect(tw.x0, topY, tw.x1, WORLD_HEIGHT - 1, 1);
    }
    // Neon skybridges connecting rooftops
    const bridges = [
      { x0: 220, x1: 265, y: 475 },
      { x0: 410, x1: 468, y: 445 },
      { x0: 640, x1: 702, y: 440 },
      { x0: 880, x1: 942, y: 435 },
      { x0: 1110, x1: 1162, y: 480 },
    ];
    for (const br of bridges) {
      this._setSolidRect(br.x0, br.y, br.x1, br.y + 20, 1);
    }
  }

  _genMoonBase() {
    const n1 = createNoise1D(this.rng, 14);
    const n2 = createNoise1D(this.rng, 40);
    // Undulating lunar regolith
    for (let x = 0; x < WORLD_WIDTH; x++) {
      const t = x / WORLD_WIDTH;
      const base = 465 + (n1(t) - 0.5) * 95 + (n2(t) - 0.5) * 28;
      const surfY = Math.max(320, Math.min(WATER_Y - 55, Math.round(base)));
      for (let y = surfY; y < WORLD_HEIGHT; y++) {
        this.mask[y * WORLD_WIDTH + x] = 1;
      }
    }
    // Carve lunar impact craters with raised rims
    const craters = [240, 520, 810, 1110];
    for (const cx of craters) {
      const cy = this.getSurfaceY(cx, 0);
      const r = 48 + Math.round(this.rng() * 28);
      this._setSolidCircle(cx, cy - 8, r, 0);
    }
    // Add steel moon-base bridge across central crater
    this._setSolidRect(465, 385, 595, 405, 1);
    this._setSolidRect(755, 370, 875, 390, 1);
  }

  _genSkyIslands() {
    // 5 lush floating sky islands suspended over open clouds/water
    const islands = [
      { cx: 175, cy: 465, rx: 125, ry: 52 },
      { cx: 430, cy: 375, rx: 115, ry: 48 },
      { cx: 700, cy: 445, rx: 145, ry: 58 },
      { cx: 970, cy: 365, rx: 115, ry: 48 },
      { cx: 1225, cy: 465, rx: 125, ry: 52 },
    ];
    for (const isl of islands) {
      const dyJitter = Math.round((this.rng() - 0.5) * 32);
      const cy = isl.cy + dyJitter;
      for (let x = Math.max(0, isl.cx - isl.rx); x <= Math.min(WORLD_WIDTH - 1, isl.cx + isl.rx); x++) {
        const dx = (x - isl.cx) / isl.rx;
        if (Math.abs(dx) > 1) continue;
        const topCurve = Math.round(cy - Math.sqrt(1 - dx * dx) * 18);
        const botCurve = Math.round(cy + Math.pow(1 - dx * dx, 0.65) * isl.ry * 1.45);
        for (let y = topCurve; y <= Math.min(WATER_Y - 35, botCurve); y++) {
          this.mask[y * WORLD_WIDTH + x] = 1;
        }
      }
    }
  }

  _paintTerrainFromMask() {
    const img = this.ctx.createImageData(WORLD_WIDTH, WORLD_HEIGHT);
    const data = img.data;
    const crustRgb = hexToRgb(this.biome.crustColor);
    const bodyRgb = hexToRgb(this.biome.bodyColor);
    const accentRgb = hexToRgb(this.biome.accentColor);
    const id = this.biomeId;
    const light = getBiomeLighting(id);
    const [lx, ly, lz] = light.lightDir;
    // Halfway vector for Blinn-Phong specular (view = [0, 0, 1])
    const hx = lx;
    const hy = ly;
    const hz = lz + 1;
    const hLen = Math.hypot(hx, hy, hz) || 1;
    const nhx = hx / hLen;
    const nhy = hy / hLen;
    const nhz = hz / hLen;

    // Precompute a fast 1/4-resolution procedural noise heightfield for normal & roughness maps
    const nw = Math.ceil(WORLD_WIDTH / 4) + 2;
    const nh = Math.ceil(WORLD_HEIGHT / 4) + 2;
    const noiseGrid = new Float32Array(nw * nh);
    for (let gy = 0; gy < nh; gy++) {
      for (let gx = 0; gx < nw; gx++) {
        noiseGrid[gy * nw + gx] = fbm2D(gx * 0.14, gy * 0.14, this.seed, 3);
      }
    }
    const sampleH = (px, py) => {
      const gx = Math.min(nw - 2, Math.max(0, px >> 2));
      const gy = Math.min(nh - 2, Math.max(0, py >> 2));
      return noiseGrid[gy * nw + gx];
    };

    for (let x = 0; x < WORLD_WIDTH; x++) {
      let depthFromAir = 0;
      for (let y = 0; y < WORLD_HEIGHT; y++) {
        const idx = y * WORLD_WIDTH + x;
        if (this.mask[idx] === 0) {
          depthFromAir = 0;
          continue;
        }
        depthFromAir++;
        const p = idx * 4;

        // Crisp comic outline on outer silhouette
        const upAir = y > 0 && this.mask[(y - 1) * WORLD_WIDTH + x] === 0;
        const downAir = y < WORLD_HEIGHT - 1 && this.mask[(y + 1) * WORLD_WIDTH + x] === 0;
        const leftAir = x > 0 && this.mask[y * WORLD_WIDTH + (x - 1)] === 0;
        const rightAir = x < WORLD_WIDTH - 1 && this.mask[y * WORLD_WIDTH + (x + 1)] === 0;

        if (upAir || downAir || leftAir || rightAir) {
          data[p] = 14;
          data[p + 1] = 18;
          data[p + 2] = 26;
          data[p + 3] = 255;
          continue;
        }

        // 1. Procedural noise & strata base albedo
        const nVal = sampleH(x, y);
        const hash = ((x * 73856093) ^ (y * 19349663) ^ this.seed) & 255;
        const microGrain = (hash / 255 - 0.5) * 14;
        const strataWave = Math.sin(x * 0.015 + y * 0.042 + nVal * 3.2) * 0.5 + 0.5;
        const crustDepth = id === 'hills' || id === 'arctic' || id === 'sky_islands' ? 13 : 9;
        const isCrust = depthFromAir <= crustDepth && !(id === 'caves' && y < 220);

        let r, g, b;
        if (isCrust) {
          r = crustRgb[0] + (nVal - 0.5) * 26 + microGrain * 0.5;
          g = crustRgb[1] + (nVal - 0.5) * 26 + microGrain * 0.5;
          b = crustRgb[2] + (nVal - 0.5) * 26 + microGrain * 0.5;
        } else {
          const mix = Math.min(1, Math.max(0, strataWave * 0.55 + (nVal - 0.5) * 0.45));
          r = lerp(bodyRgb[0], accentRgb[0], mix) + microGrain;
          g = lerp(bodyRgb[1], accentRgb[1], mix) + microGrain;
          b = lerp(bodyRgb[2], accentRgb[2], mix) + microGrain;

          if (id === 'volcano' && Math.abs(Math.sin(x * 0.03 + y * 0.05 + nVal * 2)) > 0.962) {
            r = 251; g = 146; b = 60;
          }
          if (id === 'caves' && hash > 250 && depthFromAir > 4) {
            r = 192; g = 132; b = 252;
          }
          if (id === 'cyber_city' && (x % 22 < 8) && (y % 18 < 6) && depthFromAir > 12) {
            r = 34; g = 211; b = 238;
          }
        }

        // 2. Normal Map from procedural noise heightfield gradient
        const hL = sampleH(x - 4, y);
        const hR = sampleH(x + 4, y);
        const hU = sampleH(x, y - 4);
        const hD = sampleH(x, y + 4);
        let nx = (hL - hR) * 2.8;
        let ny = (hU - hD) * 2.8;
        let nz = 0.72;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        nx /= nLen; ny /= nLen; nz /= nLen;

        // 3. Roughness Map & Blinn-Phong PBR specular + diffuse lighting
        const roughness = Math.min(0.95, Math.max(0.14,
          (isCrust ? light.crustRoughness : light.baseRoughness) + (nVal - 0.5) * 0.25
        ));
        const ndotl = Math.max(0, nx * lx + ny * ly + nz * lz);
        const diffuse = 0.62 + 0.52 * ndotl;

        const ndoth = Math.max(0, nx * nhx + ny * nhy + nz * nhz);
        const shininess = 4 + (1 - roughness) * 34;
        const specIntensity = Math.pow(ndoth, shininess) * (1 - roughness) * 58;

        // 4. Ambient Occlusion (AO): darken crevices, deep rock & overhangs
        let occ = 0;
        if (y > 8 && this.mask[(y - 8) * WORLD_WIDTH + x]) occ += 0.25;
        if (x > 8 && this.mask[y * WORLD_WIDTH + (x - 8)]) occ += 0.25;
        if (x < WORLD_WIDTH - 9 && this.mask[y * WORLD_WIDTH + (x + 8)]) occ += 0.25;
        if (y < WORLD_HEIGHT - 9 && this.mask[(y + 8) * WORLD_WIDTH + x]) occ += 0.25;
        const depthAO = Math.min(0.28, depthFromAir * 0.0045);
        const ao = 1 - occ * 0.16 - depthAO;

        r = r * diffuse * ao + specIntensity;
        g = g * diffuse * ao + specIntensity;
        b = b * diffuse * ao + specIntensity;

        // 5. Subsurface Scattering (SSS): warm/translucent backlit rim on thin edges
        if (depthFromAir <= 11) {
          const edgeFactor = (1 - depthFromAir / 11) * light.sssStrength;
          r += light.sssColor[0] * edgeFactor;
          g += light.sssColor[1] * edgeFactor;
          b += light.sssColor[2] * edgeFactor;
        }

        data[p] = Math.max(0, Math.min(255, r));
        data[p + 1] = Math.max(0, Math.min(255, g));
        data[p + 2] = Math.max(0, Math.min(255, b));
        data[p + 3] = 255;
      }
    }

    this.ctx.putImageData(img, 0, 0);

    // Add glowing crystals in caves
    if (id === 'caves') {
      this._drawCaveCrystals();
    }
  }

  _drawCaveCrystals() {
    const ctx = this.ctx;
    ctx.save();
    for (let i = 0; i < 16; i++) {
      const cx = 60 + Math.floor(this.rng() * (WORLD_WIDTH - 120));
      const isCeiling = this.rng() < 0.5;
      let cy = -1;
      if (isCeiling) {
        for (let y = 80; y < 230; y++) {
          if (this.isSolid(cx, y) && !this.isSolid(cx, y + 1)) {
            cy = y;
            break;
          }
        }
      } else {
        for (let y = 440; y < WATER_Y - 20; y++) {
          if (!this.isSolid(cx, y) && this.isSolid(cx, y + 1)) {
            cy = y;
            break;
          }
        }
      }
      if (cy < 0) continue;

      const dir = isCeiling ? 1 : -1;
      const h = 14 + this.rng() * 14;
      const w = 6 + this.rng() * 5;
      ctx.fillStyle = this.rng() < 0.5 ? '#c084fc' : '#38bdf8';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - w, cy);
      ctx.lineTo(cx, cy + dir * h);
      ctx.lineTo(cx + w, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  isSolid(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || ix >= WORLD_WIDTH || iy < 0 || iy >= WORLD_HEIGHT) {
      return false;
    }
    return this.mask[iy * WORLD_WIDTH + ix] === 1;
  }

  /**
   * Finds first solid pixel at or below startY, or WATER_Y if none.
   * @param {number} x
   * @param {number} [startY=0]
   * @returns {number}
   */
  getSurfaceY(x, startY = 0) {
    const ix = Math.max(0, Math.min(WORLD_WIDTH - 1, Math.floor(x)));
    const sy = Math.max(0, Math.floor(startY));
    for (let y = sy; y < WORLD_HEIGHT; y++) {
      if (this.mask[y * WORLD_WIDTH + ix] === 1) {
        return y;
      }
    }
    return WATER_Y;
  }

  /**
   * Finds `count` well-spaced safe floor spots with >= 80px open air above them,
   * never inside solid rock or below WATER_Y - 30.
   * @param {number} count
   * @returns {Array<{x:number, y:number}>}
   */
  findSpawnPoints(count) {
    const n = Math.max(1, Math.min(6, count));
    const margin = 90;
    const usableW = WORLD_WIDTH - margin * 2;
    const sectorW = usableW / n;
    const points = [];

    for (let i = 0; i < n; i++) {
      const sectorStart = margin + i * sectorW;
      const sectorEnd = sectorStart + sectorW;
      let best = null;

      // Sample candidate x positions across the sector
      for (let step = 0; step < 18; step++) {
        const frac = step === 0 ? 0.5 : (step % 2 === 1 ? 0.5 + step * 0.025 : 0.5 - step * 0.025);
        const cx = Math.round(
          Math.max(sectorStart + 18, Math.min(sectorEnd - 18, sectorStart + frac * sectorW))
        );

        // Scan downward for air->solid floor transitions with >= 80px headroom
        let airRun = 0;
        for (let y = 20; y < WATER_Y - 30; y++) {
          if (!this.isSolid(cx, y)) {
            airRun++;
          } else {
            if (airRun >= 80) {
              // Verify horizontal clearance for tank body at y - 16
              const clearLeft = !this.isSolid(cx - 14, y - 16);
              const clearRight = !this.isSolid(cx + 14, y - 16);
              if (clearLeft && clearRight) {
                best = { x: cx, y };
                break;
              }
            }
            airRun = 0;
          }
        }
        if (best) break;
      }

      if (!best) {
        // Fallback: safe midpoint
        const fx = Math.round(sectorStart + sectorW * 0.5);
        const fy = Math.min(WATER_Y - 40, this.getSurfaceY(fx, this.biomeId === 'caves' ? 240 : 0));
        best = { x: fx, y: fy };
      }
      points.push(best);
    }

    return points;
  }

  /**
   * Carves a circular crater from both solidity mask and offscreen canvas with scorch rim.
   * @param {number} cx
   * @param {number} cy
   * @param {number} radius
   */
  carveCrater(cx, cy, radius) {
    const r = Math.max(1, radius);
    const r2 = r * r;
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(WORLD_WIDTH - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(WORLD_HEIGHT - 1, Math.ceil(cy + r));

    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      const row = y * WORLD_WIDTH;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        if (dx * dx + dy * dy <= r2) {
          this.mask[row + x] = 0;
        }
      }
    }

    const ctx = this.ctx;
    ctx.save();

    // Scorch rim on remaining terrain
    ctx.globalCompositeOperation = 'source-atop';
    ctx.strokeStyle = 'rgba(17, 17, 17, 0.72)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    ctx.stroke();

    // Punch out crater hole
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Estimates surface tilt angle in radians around (x, y).
   * @param {number} x
   * @param {number} y
   * @returns {number}
   */
  getSlopeAngle(x, y) {
    const span = 10;
    const startY = Math.max(0, Math.floor(y - 24));
    const yL = this.getSurfaceY(x - span, startY);
    const yR = this.getSurfaceY(x + span, startY);
    const raw = Math.atan2(yR - yL, span * 2);
    return Math.max(-Math.PI / 3, Math.min(Math.PI / 3, raw));
  }

  /**
   * Returns outward unit normal { nx, ny } for bouncer reflection.
   * @param {number} x
   * @param {number} y
   * @returns {{nx:number, ny:number}}
   */
  getNormal(x, y) {
    let nx = 0;
    let ny = 0;
    const r = 5;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx === 0 && dy === 0) continue;
        if (dx * dx + dy * dy > r * r) continue;
        if (this.isSolid(x + dx, y + dy)) {
          nx -= dx;
          ny -= dy;
        }
      }
    }
    const len = Math.hypot(nx, ny);
    if (len < 1e-4) {
      return { nx: 0, ny: -1 };
    }
    return { nx: nx / len, ny: ny / len };
  }

  /**
   * Draws offscreen terrain canvas onto main context.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    ctx.drawImage(this.canvas, 0, 0);
  }
}
