/**
 * Procedural 2D PBR & Cinematic Rendering Helpers for MXB Tanks.
 * Provides:
 * - Procedural 2D value noise & fBM
 * - Normal map, roughness map & ambient occlusion shading for terrain
 * - HDRI sky dome & volumetric light shafts
 * - Planar water/lava reflection
 * - Subsurface scattering edge glow
 * - Filmic colour grading & vignette
 */

import { WORLD_WIDTH, WORLD_HEIGHT } from './constants.js';

/** Fast deterministic 2D hash in [0, 1) */
export function hash2D(ix, iy, seed = 1337) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Smooth 2D value noise in [0, 1] */
export function valueNoise2D(x, y, seed = 1337) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);

  const top = a + (b - a) * ux;
  const bot = c + (d - c) * ux;
  return top + (bot - top) * uy;
}

/** Multi-octave fractal Brownian motion (fBM) in [0, 1] */
export function fbm2D(x, y, seed = 1337, octaves = 3) {
  let val = 0;
  let amp = 0.55;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += valueNoise2D(x * freq, y * freq, seed + i * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return val / norm;
}

/**
 * Per-biome HDRI lighting, SSS tint, roughness profile, and colour grade presets.
 */
export const BIOME_LIGHTING = {
  hills: {
    sunX: 0.78, sunY: 0.16,
    sunColor: '#fffbeb', haloColor: 'rgba(253, 224, 71, 0.34)',
    horizonGlow: 'rgba(186, 230, 253, 0.55)',
    lightDir: [0.45, -0.78, 0.43],
    baseRoughness: 0.78, crustRoughness: 0.55,
    sssColor: [134, 239, 172], sssStrength: 0.34,
    rayColor: 'rgba(254, 249, 195, 0.11)',
    gradeWarm: 'rgba(251, 191, 36, 0.06)', gradeCool: 'rgba(14, 116, 144, 0.08)',
  },
  caves: {
    sunX: 0.5, sunY: 0.08,
    sunColor: '#c084fc', haloColor: 'rgba(168, 85, 247, 0.32)',
    horizonGlow: 'rgba(56, 189, 248, 0.25)',
    lightDir: [0.1, -0.88, 0.46],
    baseRoughness: 0.65, crustRoughness: 0.32,
    sssColor: [192, 132, 252], sssStrength: 0.48,
    rayColor: 'rgba(168, 85, 247, 0.12)',
    gradeWarm: 'rgba(192, 132, 252, 0.07)', gradeCool: 'rgba(15, 23, 42, 0.14)',
  },
  canyon: {
    sunX: 0.24, sunY: 0.18,
    sunColor: '#fef08a', haloColor: 'rgba(251, 146, 60, 0.42)',
    horizonGlow: 'rgba(253, 186, 116, 0.5)',
    lightDir: [-0.52, -0.74, 0.42],
    baseRoughness: 0.88, crustRoughness: 0.72,
    sssColor: [251, 146, 60], sssStrength: 0.3,
    rayColor: 'rgba(253, 186, 116, 0.13)',
    gradeWarm: 'rgba(249, 115, 22, 0.09)', gradeCool: 'rgba(30, 27, 75, 0.09)',
  },
  arctic: {
    sunX: 0.72, sunY: 0.15,
    sunColor: '#e0f2fe', haloColor: 'rgba(56, 189, 248, 0.34)',
    horizonGlow: 'rgba(125, 211, 252, 0.42)',
    lightDir: [0.42, -0.76, 0.49],
    baseRoughness: 0.26, crustRoughness: 0.18,
    sssColor: [103, 232, 249], sssStrength: 0.55,
    rayColor: 'rgba(186, 230, 253, 0.11)',
    gradeWarm: 'rgba(186, 230, 253, 0.05)', gradeCool: 'rgba(2, 132, 199, 0.11)',
  },
  volcano: {
    sunX: 0.52, sunY: 0.22,
    sunColor: '#fb923c', haloColor: 'rgba(239, 68, 68, 0.38)',
    horizonGlow: 'rgba(249, 115, 22, 0.42)',
    lightDir: [0.08, -0.68, 0.72],
    baseRoughness: 0.82, crustRoughness: 0.52,
    sssColor: [249, 115, 22], sssStrength: 0.52,
    rayColor: 'rgba(251, 146, 60, 0.11)',
    gradeWarm: 'rgba(239, 68, 68, 0.10)', gradeCool: 'rgba(12, 10, 9, 0.15)',
  },
  cyber_city: {
    sunX: 0.5, sunY: 0.26,
    sunColor: '#f43f5e', haloColor: 'rgba(236, 72, 153, 0.38)',
    horizonGlow: 'rgba(34, 211, 238, 0.32)',
    lightDir: [0.0, -0.74, 0.67],
    baseRoughness: 0.28, crustRoughness: 0.15,
    sssColor: [34, 211, 238], sssStrength: 0.55,
    rayColor: 'rgba(236, 72, 153, 0.12)',
    gradeWarm: 'rgba(236, 72, 153, 0.08)', gradeCool: 'rgba(6, 182, 212, 0.10)',
  },
  moon_base: {
    sunX: 0.81, sunY: 0.21,
    sunColor: '#e2e8f0', haloColor: 'rgba(96, 165, 250, 0.32)',
    horizonGlow: 'rgba(56, 189, 248, 0.18)',
    lightDir: [0.58, -0.66, 0.47],
    baseRoughness: 0.9, crustRoughness: 0.62,
    sssColor: [147, 197, 253], sssStrength: 0.26,
    rayColor: 'rgba(191, 219, 254, 0.09)',
    gradeWarm: 'rgba(148, 163, 184, 0.05)', gradeCool: 'rgba(15, 23, 42, 0.14)',
  },
  sky_islands: {
    sunX: 0.26, sunY: 0.14,
    sunColor: '#fef9c3', haloColor: 'rgba(250, 204, 21, 0.42)',
    horizonGlow: 'rgba(254, 240, 138, 0.48)',
    lightDir: [-0.46, -0.8, 0.38],
    baseRoughness: 0.72, crustRoughness: 0.45,
    sssColor: [134, 239, 172], sssStrength: 0.42,
    rayColor: 'rgba(254, 249, 195, 0.14)',
    gradeWarm: 'rgba(250, 204, 21, 0.07)', gradeCool: 'rgba(14, 165, 233, 0.08)',
  },
};

export function getBiomeLighting(biomeId) {
  return BIOME_LIGHTING[biomeId] || BIOME_LIGHTING.hills;
}

/**
 * Renders a rich multi-stop HDRI sky dome with atmospheric horizon scattering & sun/moon bloom.
 */
export function drawHdriSky(ctx, biome, time) {
  const light = getBiomeLighting(biome.id);
  const sunPx = light.sunX * WORLD_WIDTH;
  const sunPy = light.sunY * WORLD_HEIGHT;

  // Multi-stop zenith -> mid -> horizon atmospheric gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  skyGrad.addColorStop(0, biome.skyTop);
  skyGrad.addColorStop(0.58, biome.skyBottom);
  skyGrad.addColorStop(1, biome.silhouetteColor || biome.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Atmospheric horizon scatter band
  const horizonGrad = ctx.createLinearGradient(0, WORLD_HEIGHT * 0.42, 0, WORLD_HEIGHT * 0.92);
  horizonGrad.addColorStop(0, 'rgba(255,255,255,0)');
  horizonGrad.addColorStop(0.55, light.horizonGlow);
  horizonGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = horizonGrad;
  ctx.fillRect(0, WORLD_HEIGHT * 0.42, WORLD_WIDTH, WORLD_HEIGHT * 0.5);

  // HDRI solar/lunar bloom halo (skip disc on cyber_city/moon_base which draw custom sun/Earth)
  ctx.save();
  const pulse = 1 + Math.sin(time * 0.9) * 0.04;
  const halo = ctx.createRadialGradient(sunPx, sunPy, 10, sunPx, sunPy, 260 * pulse);
  halo.addColorStop(0, light.sunColor);
  halo.addColorStop(0.18, light.haloColor);
  halo.addColorStop(0.55, 'rgba(255,255,255,0.04)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunPx, sunPy, 260 * pulse, 0, Math.PI * 2);
  ctx.fill();

  if (biome.id !== 'cyber_city' && biome.id !== 'moon_base' && biome.id !== 'caves') {
    ctx.fillStyle = light.sunColor;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(sunPx, sunPy, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Renders animated volumetric light shafts (god-rays) radiating from the biome's light source.
 */
export function drawVolumetricLight(ctx, biomeId, time) {
  const light = getBiomeLighting(biomeId);
  const ox = light.sunX * WORLD_WIDTH;
  const oy = light.sunY * WORLD_HEIGHT - 40;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const rayCount = 6;
  for (let i = 0; i < rayCount; i++) {
    const baseAngle = 0.55 + (i / (rayCount - 1)) * 2.05;
    const sway = Math.sin(time * 0.45 + i * 1.3) * 0.06;
    const ang = baseAngle + sway;
    const spread = 0.075 + (i % 2) * 0.03;
    const len = 920;

    const x1 = ox + Math.cos(ang - spread) * len;
    const y1 = oy + Math.sin(ang - spread) * len;
    const x2 = ox + Math.cos(ang + spread) * len;
    const y2 = oy + Math.sin(ang + spread) * len;

    const grad = ctx.createLinearGradient(ox, oy, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
    grad.addColorStop(0, light.rayColor);
    grad.addColorStop(0.55, light.rayColor.replace(/[\d.]+\)$/, '0.045)'));
    grad.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Renders a real-time planar reflection of the battlefield into the water/lava surface at waterY.
 */
export function drawPlanarReflection(ctx, sourceCanvas, biome, waterY, time) {
  const reflHeight = Math.max(0, WORLD_HEIGHT - waterY);
  if (reflHeight <= 2) return;

  const isLava = biome.hazardType === 'lava';
  const sampleH = Math.min(waterY, reflHeight * 1.35);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, waterY, WORLD_WIDTH, reflHeight);
  ctx.clip();

  // Horizontal wave-rippled planar reflection strips
  const stripH = 5;
  ctx.globalAlpha = isLava ? 0.28 : 0.44;
  for (let dy = 0; dy < reflHeight; dy += stripH) {
    const sy = Math.max(0, waterY - dy * 1.15 - stripH);
    const ripple = Math.sin(dy * 0.22 + time * (isLava ? 3.0 : 5.2)) * (2.5 + dy * 0.06);
    ctx.save();
    ctx.translate(ripple, waterY + dy + stripH);
    ctx.scale(1, -1);
    ctx.drawImage(
      sourceCanvas,
      0, sy, WORLD_WIDTH, stripH,
      0, 0, WORLD_WIDTH, stripH
    );
    ctx.restore();
  }

  // Fresnel depth & fluid tint gradient over reflection
  const fluidGrad = ctx.createLinearGradient(0, waterY, 0, WORLD_HEIGHT);
  if (isLava) {
    fluidGrad.addColorStop(0, 'rgba(251, 146, 60, 0.72)');
    fluidGrad.addColorStop(0.5, 'rgba(220, 38, 38, 0.85)');
    fluidGrad.addColorStop(1, 'rgba(69, 10, 10, 0.96)');
  } else {
    fluidGrad.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
    fluidGrad.addColorStop(0.5, 'rgba(3, 105, 161, 0.58)');
    fluidGrad.addColorStop(1, 'rgba(7, 24, 46, 0.86)');
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = fluidGrad;
  ctx.fillRect(0, waterY, WORLD_WIDTH, reflHeight);

  // Specular surface shimmer glints
  ctx.fillStyle = isLava ? 'rgba(254, 240, 138, 0.55)' : 'rgba(224, 242, 254, 0.45)';
  for (let i = 0; i < 14; i++) {
    const gx = ((i * 113 + time * (18 + (i % 3) * 8)) % (WORLD_WIDTH + 60)) - 30;
    const gy = waterY + 6 + (i % 4) * 9;
    const gw = 16 + Math.sin(time * 3 + i) * 8;
    ctx.fillRect(gx, gy, gw, 2);
  }

  // Bright animated surface crest
  ctx.beginPath();
  for (let x = 0; x <= WORLD_WIDTH; x += 20) {
    const wave = Math.sin(x * 0.03 + time * (isLava ? 2.2 : 3.4)) * (isLava ? 2.6 : 3.8);
    if (x === 0) ctx.moveTo(x, waterY + wave);
    else ctx.lineTo(x, waterY + wave);
  }
  ctx.strokeStyle = isLava ? '#fde047' : '#e0f2fe';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.restore();
}

/**
 * Applies a subtle ACES-inspired filmic colour grade (split-tone highlights/shadows + soft vignette).
 */
export function drawColorGrade(ctx, biomeId) {
  const light = getBiomeLighting(biomeId);
  ctx.save();

  // Warm highlight lift
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = light.gradeWarm;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Cool shadow anchor
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = light.gradeCool;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Soft cinematic edge vignette
  ctx.globalCompositeOperation = 'source-over';
  const vig = ctx.createRadialGradient(
    WORLD_WIDTH * 0.5, WORLD_HEIGHT * 0.48, WORLD_WIDTH * 0.34,
    WORLD_WIDTH * 0.5, WORLD_HEIGHT * 0.5, WORLD_WIDTH * 0.68
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(3, 7, 16, 0.36)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.restore();
}
