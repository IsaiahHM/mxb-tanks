import { WORLD_WIDTH, WORLD_HEIGHT, WATER_Y, GRID_UNIT } from './constants.js';
import { BIOME_DEFS } from './terrain.js';
import { drawTankSprite, getTankType } from './tanks.js';
import { getWeapon } from './weapons.js';
import {
  getMuzzlePosition,
  sampleLinearGuide,
  sampleTrajectoryPreview,
} from './math-engine.js';
import {
  drawHdriSky,
  drawVolumetricLight,
  drawPlanarReflection,
  drawColorGrade,
} from './pbr-fx.js';

export class Renderer {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.shockwaves = [];
    this.floatingTexts = [];
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.time = 0;

    // Pre-seeded stars / clouds / embers for smooth parallax sky
    this.stars = Array.from({ length: 55 }, (_, i) => ({
      x: ((i * 257 + 41) % WORLD_WIDTH),
      y: ((i * 131 + 19) % 340),
      r: 1 + (i % 3) * 0.7,
      phase: i * 0.9,
    }));

    this.clouds = Array.from({ length: 7 }, (_, i) => ({
      x: i * 220 + 60,
      y: 55 + (i % 3) * 48,
      w: 90 + (i % 4) * 28,
      speed: 8 + (i % 3) * 4,
    }));

    this.embers = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 173 + 30) % WORLD_WIDTH,
      y: 120 + ((i * 89) % (WATER_Y - 120)),
      speed: 18 + (i % 5) * 9,
      size: 2 + (i % 3),
      phase: i * 0.7,
    }));
  }

  /**
   * @param {number} intensity
   */
  triggerShake(intensity) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, 0.32);
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} [radius=35]
   * @param {string} [color='#fb923c']
   * @param {number} [count=26]
   */
  spawnExplosion(x, y, radius = 35, color = '#fb923c', count = 26) {
    this.shockwaves.push({
      x,
      y,
      radius: 4,
      maxRadius: Math.max(20, radius * 1.45),
      alpha: 1,
      color,
    });

    const palette = [color, '#facc15', '#ef4444', '#ffffff', '#334155'];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 60 + Math.random() * (radius * 4.5);
      const isSmoke = i % 4 === 0;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        size: isSmoke ? 6 + Math.random() * 6 : 2.5 + Math.random() * 4.5,
        color: isSmoke ? '#475569' : palette[i % (palette.length - 1)],
        life: 0.4 + Math.random() * 0.45,
        maxLife: 0.85,
        gravity: isSmoke ? -35 : 260,
        drag: isSmoke ? 0.94 : 0.97,
      });
    }
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} [count=8]
   */
  spawnDust(x, y, count = 8) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * Math.random();
      const spd = 25 + Math.random() * 55;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 10,
        size: 3 + Math.random() * 4,
        color: '#cbd5e1',
        life: 0.3 + Math.random() * 0.25,
        maxLife: 0.55,
        gravity: 40,
        drag: 0.93,
      });
    }
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {string} text
   * @param {string} [color='#facc15']
   */
  spawnFloatingText(x, y, text, color = '#facc15') {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 1.15,
      maxLife: 1.15,
    });
  }

  /**
   * @param {number} dt
   */
  updateEffects(dt) {
    this.time += dt;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeIntensity = 0;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 11);
      sw.alpha -= dt * 2.8;
      if (sw.alpha <= 0) this.shockwaves.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y -= 42 * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  /**
   * Main render entry point.
   * @param {Object} state
   * @param {import('./terrain.js').Terrain} terrain
   * @param {number} [dt=0]
   */
  render(state, terrain, dt = 0) {
    if (dt > 0) this.updateEffects(dt);

    const ctx = this.ctx;
    const biomeId = state.biomeId || terrain?.biomeId || 'hills';
    const biome = BIOME_DEFS[biomeId] || BIOME_DEFS.hills;

    ctx.save();
    ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Screen shake
    if (this.shakeTime > 0 && this.shakeIntensity > 0) {
      const mag = this.shakeIntensity * (this.shakeTime / 0.32);
      const sx = (Math.random() - 0.5) * 2 * mag;
      const sy = (Math.random() - 0.5) * 2 * mag;
      ctx.translate(sx, sy);
    }

    // 1. Sky & parallax silhouettes
    this._drawSkyAndSilhouettes(ctx, biome);

    // 2. Destructible terrain
    if (terrain) terrain.render(ctx);

    // 2b. Volumetric light shafts (god-rays) & ambient atmospheric particles
    drawVolumetricLight(ctx, biomeId, this.time);
    this._drawAmbientMotes(ctx, biomeId);

    // 3. Fire pools
    if (Array.isArray(state.firePools)) {
      this._drawFirePools(ctx, state.firePools);
    }

    // 4. Parachute crates
    if (Array.isArray(state.crates)) {
      this._drawCrates(ctx, state.crates);
    }

    // 5. Tanks
    const tanks = state.tanks || state.players || [];
    const activeTank =
      state.activeTank ||
      (typeof state.activePlayerIndex === 'number' ? tanks[state.activePlayerIndex] : null) ||
      tanks.find((t) => t.id === state.activeTankId) ||
      null;

    for (const tank of tanks) {
      if (!tank || !tank.alive) continue;
      const isActive = activeTank && tank.id === activeTank.id;
      this._drawTank(ctx, tank, isActive);
    }

    // 6. Coordinate Grid & y = mx + b Aiming Overlay
    if (state.phase === 'AIMING' && activeTank && activeTank.alive) {
      this._drawAimingOverlay(ctx, activeTank, state, terrain);
    }

    // 7. Projectiles & lasers
    if (Array.isArray(state.projectiles)) {
      this._drawProjectiles(ctx, state.projectiles);
    }
    if (Array.isArray(state.lasers)) {
      this._drawLasers(ctx, state.lasers);
    }

    // 8. Planar Reflection + Animated Water / Lava at dynamic Sudden Death waterY
    this._drawHazardFluid(ctx, biome, state.waterY ?? WATER_Y);

    // 9. Shockwaves, Particles, Floating Text
    this._drawEffects(ctx);

    // 10. Filmic Colour Grade & Vignette
    drawColorGrade(ctx, biomeId);

    ctx.restore();
  }

  _drawSkyAndSilhouettes(ctx, biome) {
    drawHdriSky(ctx, biome, this.time);

    const id = biome.id;

    // Stars & Aurora for Arctic / Caves / Cyber City / Moon Base
    if (id === 'arctic' || id === 'caves' || id === 'cyber_city' || id === 'moon_base') {
      for (const s of this.stars) {
        const alpha = 0.4 + 0.5 * Math.sin(this.time * 2.2 + s.phase);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Neon synthwave sun + grid horizon for Cyber City
    if (id === 'cyber_city') {
      ctx.save();
      const sunGrad = ctx.createLinearGradient(700, 90, 700, 290);
      sunGrad.addColorStop(0, '#facc15');
      sunGrad.addColorStop(0.55, '#f43f5e');
      sunGrad.addColorStop(1, '#a855f7');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(700, 210, 95, 0, Math.PI * 2);
      ctx.fill();
      // Synthwave horizontal stripes across sun
      ctx.fillStyle = '#1e0b3a';
      for (let sy = 195; sy < 305; sy += 14) {
        ctx.fillRect(590, sy, 220, 4);
      }
      ctx.restore();
    }

    // Earthrise globe for Moon Base
    if (id === 'moon_base') {
      ctx.save();
      const earthGrad = ctx.createRadialGradient(1120, 145, 18, 1140, 165, 85);
      earthGrad.addColorStop(0, '#60a5fa');
      earthGrad.addColorStop(0.55, '#1d4ed8');
      earthGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = earthGrad;
      ctx.beginPath();
      ctx.arc(1140, 165, 82, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(74, 222, 128, 0.45)';
      ctx.beginPath();
      ctx.arc(1125, 150, 26, 0, Math.PI * 2);
      ctx.arc(1165, 180, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (id === 'arctic') {
      // Aurora borealis ribbons
      ctx.save();
      for (let band = 0; band < 2; band++) {
        ctx.beginPath();
        const baseY = 95 + band * 45;
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= WORLD_WIDTH; x += 40) {
          const wave = Math.sin(x * 0.005 + this.time * 0.7 + band) * 26;
          ctx.lineTo(x, baseY + wave);
        }
        ctx.strokeStyle =
          band === 0 ? 'rgba(74, 222, 128, 0.22)' : 'rgba(56, 189, 248, 0.2)';
        ctx.lineWidth = 28;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      ctx.restore();
    }

    // Clouds for Hills, Canyon & Sky Islands
    if (id === 'hills' || id === 'canyon' || id === 'sky_islands') {
      ctx.save();
      ctx.fillStyle =
        id === 'canyon' ? 'rgba(254, 215, 170, 0.35)' : 'rgba(255, 255, 255, 0.45)';
      for (const c of this.clouds) {
        const cx = ((c.x + this.time * c.speed) % (WORLD_WIDTH + 200)) - 100;
        ctx.beginPath();
        ctx.arc(cx, c.y, c.w * 0.28, 0, Math.PI * 2);
        ctx.arc(cx + c.w * 0.24, c.y - 10, c.w * 0.32, 0, Math.PI * 2);
        ctx.arc(cx + c.w * 0.52, c.y, c.w * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Rising embers for Volcano
    if (id === 'volcano') {
      ctx.save();
      for (const e of this.embers) {
        const ey = WATER_Y - ((this.time * e.speed + e.y) % (WATER_Y - 60));
        const ex = e.x + Math.sin(this.time * 2 + e.phase) * 14;
        ctx.fillStyle = 'rgba(251, 146, 60, 0.75)';
        ctx.beginPath();
        ctx.arc(ex, ey, e.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Distant parallax ridge silhouette
    if (id !== 'caves') {
      ctx.save();
      ctx.fillStyle = biome.silhouetteColor || 'rgba(15, 23, 42, 0.35)';
      ctx.globalAlpha = 0.38;
      ctx.beginPath();
      ctx.moveTo(0, WORLD_HEIGHT);
      for (let x = 0; x <= WORLD_WIDTH; x += 60) {
        const h =
          id === 'canyon'
            ? 430 + Math.floor(Math.sin(x * 0.008) * 2) * 35
            : 440 + Math.sin(x * 0.006 + 1.2) * 75 + Math.cos(x * 0.015) * 30;
        ctx.lineTo(x, h);
      }
      ctx.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  _drawFirePools(ctx, firePools) {
    ctx.save();
    for (const pool of firePools) {
      if (!pool) continue;
      const r = pool.radius || 22;
      // Glowing ember base
      const grad = ctx.createRadialGradient(pool.x, pool.y, 2, pool.x, pool.y, r);
      grad.addColorStop(0, 'rgba(250, 204, 21, 0.85)');
      grad.addColorStop(0.5, 'rgba(249, 115, 22, 0.65)');
      grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(pool.x, pool.y, r, r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      // Flickering flame tongues
      for (let i = -2; i <= 2; i++) {
        const fx = pool.x + i * (r * 0.32);
        const fh = 10 + Math.sin(this.time * 14 + i * 1.7 + pool.x) * 6;
        ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#f97316';
        ctx.beginPath();
        ctx.moveTo(fx - 5, pool.y);
        ctx.lineTo(fx, pool.y - fh - 6);
        ctx.lineTo(fx + 5, pool.y);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawCrates(ctx, crates) {
    ctx.save();
    for (const c of crates) {
      if (!c || !c.alive) continue;

      // Parachute if still falling
      if (!c.landed) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(c.x - 10, c.y - 10);
        ctx.lineTo(c.x - 18, c.y - 34);
        ctx.moveTo(c.x + 10, c.y - 10);
        ctx.lineTo(c.x + 18, c.y - 34);
        ctx.stroke();

        ctx.fillStyle = c.kind === 'health' ? '#ef4444' : c.kind === 'coins' ? '#facc15' : '#38bdf8';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(c.x, c.y - 34, 18, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Crate box
      const size = 22;
      const half = size / 2;
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2.5;
      ctx.fillRect(c.x - half, c.y - size, size, size);
      ctx.strokeRect(c.x - half, c.y - size, size, size);

      // Icon badge
      ctx.fillStyle = c.kind === 'health' ? '#4ade80' : c.kind === 'coins' ? '#facc15' : '#38bdf8';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const icon = c.kind === 'health' ? '+' : c.kind === 'coins' ? '$' : '★';
      ctx.fillText(icon, c.x, c.y - half);
    }
    ctx.restore();
  }

  _drawTank(ctx, tank, isActive) {
    const tankType = getTankType(tank.tankTypeId);
    drawTankSprite(ctx, tank, tankType, isActive, this.time);

    ctx.save();
    const barW = 44;
    const barH = 7;
    const bx = tank.x - barW / 2;
    const by = tank.y - 38;
    const hpRatio = Math.max(0, Math.min(1, tank.hp / (tank.maxHp || 100)));

    // HP bar
    ctx.fillStyle = '#111';
    ctx.fillRect(bx - 1.5, by - 1.5, barW + 3, barH + 3);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle = hpRatio > 0.5 ? '#4ade80' : hpRatio > 0.25 ? '#facc15' : '#ef4444';
    ctx.fillRect(bx, by, barW * hpRatio, barH);

    // Status indicators (chilled / burning)
    if (tank.chilled) {
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('❄', bx + barW + 4, by + 6);
    }
    if (tank.fireTicks > 0) {
      ctx.fillStyle = '#f97316';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('🔥', bx - 4, by + 6);
    }

    // Name badge
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#111';
    ctx.strokeText(tank.name || 'Tank', tank.x, by - 5);
    ctx.fillStyle = tank.color || '#fff';
    ctx.fillText(tank.name || 'Tank', tank.x, by - 5);

    // Active turn bobbing arrow
    if (isActive) {
      const bob = Math.sin(this.time * 6) * 4;
      const ay = by - 22 + bob;
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(tank.x - 8, ay - 9);
      ctx.lineTo(tank.x + 8, ay - 9);
      ctx.lineTo(tank.x, ay);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _getMuzzleSafe(tank) {
    try {
      const m = getMuzzlePosition(tank);
      if (m && Number.isFinite(m.x) && Number.isFinite(m.y)) return m;
    } catch {
      // fallback below
    }
    return { x: tank.x + (tank.facing || 1) * 20, y: tank.y - 16 };
  }

  _getLinearGuideSafe(tank, muzzle) {
    try {
      const pts = sampleLinearGuide(tank);
      if (Array.isArray(pts) && pts.length >= 2 && Number.isFinite(pts[0].x)) return pts;
    } catch {
      // try alternate signature
    }
    try {
      const pts = sampleLinearGuide(muzzle, tank.aim);
      if (Array.isArray(pts) && pts.length >= 2 && Number.isFinite(pts[0].x)) return pts;
    } catch {
      // fallback below
    }
    const aim = tank.aim || { m: 1, b: 5, k: 1, dir: tank.facing || 1 };
    const dir = aim.dir || tank.facing || 1;
    const pts = [];
    for (let u = 0; u <= 10; u += 0.5) {
      pts.push({
        x: muzzle.x + dir * u * GRID_UNIT,
        y: muzzle.y - (aim.m * u + aim.b) * GRID_UNIT,
      });
    }
    return pts;
  }

  _getTrajectorySafe(tank, muzzle) {
    try {
      const pts = sampleTrajectoryPreview(tank);
      if (Array.isArray(pts) && pts.length >= 2 && Number.isFinite(pts[0].x)) return pts;
    } catch {
      // try alternate signature
    }
    try {
      const pts = sampleTrajectoryPreview(muzzle, tank.aim);
      if (Array.isArray(pts) && pts.length >= 2 && Number.isFinite(pts[0].x)) return pts;
    } catch {
      // fallback below
    }
    return [];
  }

  _drawAimingOverlay(ctx, tank, state, terrain) {
    const muzzle = this._getMuzzleSafe(tank);
    const aim = tank.aim || { m: 1, b: 8, k: 1, dir: tank.facing || 1 };
    const dir = aim.dir || tank.facing || 1;
    const aimAssist = state.aimAssist || (state.showFullGuide ? 'rookie' : 'classic');
    const wind = state.windEnabled ? (state.wind || 0) : 0;
    const waterY = state.waterY ?? WATER_Y;
    const tankType = getTankType(tank.tankTypeId);
    const weapon = getWeapon(tank.selectedWeaponId || 'standard');

    ctx.save();

    // 1. Subtle coordinate grid around muzzle spaced by GRID_UNIT
    const rangeUnits = 6;
    const minX = muzzle.x - rangeUnits * GRID_UNIT;
    const maxX = muzzle.x + rangeUnits * GRID_UNIT;
    const minY = muzzle.y - rangeUnits * GRID_UNIT;
    const maxY = muzzle.y + 3 * GRID_UNIT;

    ctx.lineWidth = 1;
    for (let u = -rangeUnits; u <= rangeUnits; u++) {
      const gx = muzzle.x + u * GRID_UNIT;
      ctx.strokeStyle = u === 0 ? 'rgba(56, 189, 248, 0.5)' : 'rgba(255, 255, 255, 0.1)';
      ctx.beginPath();
      ctx.moveTo(gx, minY);
      ctx.lineTo(gx, maxY);
      ctx.stroke();

      if (u !== 0 && u % 2 === 0) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.68)';
        ctx.font = '10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(u * dir), gx, muzzle.y + 12);
      }
    }

    for (let v = -2; v <= rangeUnits; v++) {
      const gy = muzzle.y - v * GRID_UNIT;
      ctx.strokeStyle = v === 0 ? 'rgba(56, 189, 248, 0.5)' : 'rgba(255, 255, 255, 0.1)';
      ctx.beginPath();
      ctx.moveTo(minX, gy);
      ctx.lineTo(maxX, gy);
      ctx.stroke();

      if (v > 0 && v % 2 === 0) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.68)';
        ctx.font = '10px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(String(v), muzzle.x - 5, gy + 3);
      }
    }

    // 1b. Relative (x, y) coordinates above every living enemy tank
    for (const other of state.tanks || []) {
      if (!other || !other.alive || other.id === tank.id) continue;
      const relX = Number((((other.x - muzzle.x) * dir) / GRID_UNIT).toFixed(1));
      const relY = Number(((muzzle.y - other.y) / GRID_UNIT).toFixed(1));
      const coordText = `(${relX}, ${relY >= 0 ? '+' : ''}${relY})`;

      ctx.save();
      ctx.font = 'bold 11px monospace';
      const tw = ctx.measureText(coordText).width + 12;
      const bx = other.x - tw / 2;
      const by = other.y - 60;
      ctx.fillStyle = 'rgba(7, 12, 22, 0.78)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 18, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#bae6fd';
      ctx.textAlign = 'center';
      ctx.fillText(coordText, other.x, by + 13);
      ctx.restore();
    }

    // 1c. Previous-Shot Ghost Trail (so player can adjust m, b, k from last turn!)
    if (!tank.isBot && tank.lastShot?.points?.length > 2) {
      const pts = tank.lastShot.points;
      ctx.save();
      ctx.setLineDash([4, 7]);
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.48)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      const mid = pts[Math.min(pts.length - 1, Math.floor(pts.length * 0.45))];
      if (mid && tank.lastShot.equation) {
        ctx.font = 'bold 10px monospace';
        const lbl = `Last: ${tank.lastShot.equation}`;
        const lw = ctx.measureText(lbl).width + 10;
        ctx.fillStyle = 'rgba(15, 10, 32, 0.72)';
        ctx.beginPath();
        ctx.roundRect(mid.x - lw / 2, mid.y - 22, lw, 16, 5);
        ctx.fill();
        ctx.fillStyle = '#d8b4fe';
        ctx.textAlign = 'center';
        ctx.fillText(lbl, mid.x, mid.y - 10);
      }
      ctx.restore();
    }

    // 2. Linear slope guide y = mx + b & rise/run triangle
    const linearGuide = sampleLinearGuide(muzzle.x, muzzle.y, aim, aimAssist === 'pro' ? 12 : 5);
    const guidePts = linearGuide?.linePoints || [];
    if (guidePts.length >= 2) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = aimAssist === 'pro' ? 'rgba(250, 204, 21, 0.85)' : 'rgba(250, 204, 21, 0.45)';
      ctx.lineWidth = aimAssist === 'pro' ? 2.5 : 2;
      ctx.beginPath();
      ctx.moveTo(guidePts[0].x, guidePts[0].y);
      for (let i = 1; i < guidePts.length; i++) {
        ctx.lineTo(guidePts[i].x, guidePts[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    if (linearGuide?.triangle) {
      const { p0, p1, p2, rise, run } = linearGuide.triangle;
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      ctx.font = 'bold 11px monospace';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 3;
      ctx.fillStyle = '#38bdf8';
      ctx.textAlign = 'center';
      ctx.strokeText(`run=${run}`, (p0.x + p1.x) / 2, p1.y + 13);
      ctx.fillText(`run=${run}`, (p0.x + p1.x) / 2, p1.y + 13);

      ctx.textAlign = dir > 0 ? 'left' : 'right';
      const riseText = `rise=${rise}`;
      ctx.strokeText(riseText, p1.x + dir * 5, (p1.y + p2.y) / 2 + 4);
      ctx.fillText(riseText, p1.x + dir * 5, (p1.y + p2.y) / 2 + 4);
      ctx.restore();
    }

    // 3. Dotted trajectory arc (Rookie = 100% + crosshair, Classic = 40%, Pro Math = hidden!)
    if (aimAssist !== 'pro') {
      const rawPts = sampleTrajectoryPreview(muzzle.x, muzzle.y, aim, wind, tankType, weapon, 95);
      const visiblePts = [];
      let impactPoint = null;
      let clusterSplitPt = null;

      for (let i = 0; i < rawPts.length; i++) {
        const pt = rawPts[i];
        visiblePts.push(pt);

        if (weapon?.id === 'cluster' && !clusterSplitPt && i > 2) {
          const prev = rawPts[i - 1];
          if (pt.y - prev.y > 1.8) clusterSplitPt = pt;
        }

        if (i > 1) {
          if (pt.x < 0 || pt.x > WORLD_WIDTH || pt.y >= waterY) {
            impactPoint = pt;
            break;
          }
          if (terrain && terrain.isSolid(pt.x, pt.y)) {
            impactPoint = pt;
            break;
          }
        }
      }

      const isRookie = aimAssist === 'rookie';
      const drawCount = isRookie
        ? visiblePts.length
        : Math.max(4, Math.floor(visiblePts.length * 0.42));

      if (drawCount >= 2) {
        ctx.save();
        ctx.setLineDash(weapon?.id === 'laser' ? [12, 4] : [8, 8]);
        ctx.lineDashOffset = -this.time * 28;
        ctx.strokeStyle = weapon?.id === 'laser'
          ? 'rgba(34, 211, 238, 0.92)'
          : (weapon?.trailColor || 'rgba(250, 204, 21, 0.85)');
        ctx.lineWidth = weapon?.id === 'laser' ? 3.5 : 3;
        ctx.beginPath();
        ctx.moveTo(visiblePts[0].x, visiblePts[0].y);
        for (let i = 1; i < drawCount; i++) {
          ctx.lineTo(visiblePts[i].x, visiblePts[i].y);
        }
        ctx.stroke();
        ctx.restore();

        for (let i = 1; i < drawCount; i += 2) {
          const pt = visiblePts[i];
          const t = i / drawCount;
          const alpha = isRookie ? Math.max(0.35, 1 - t * 0.45) : Math.max(0.15, 1 - t * 0.85);
          const radius = i % 4 === 1 ? 4.2 : 3.0;

          ctx.fillStyle = weapon?.id === 'laser'
            ? `rgba(165, 243, 252, ${alpha.toFixed(2)})`
            : `rgba(255, 250, 220, ${alpha.toFixed(2)})`;
          ctx.strokeStyle = `rgba(17, 17, 17, ${(alpha * 0.95).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Cluster bomb split indicator
        if (clusterSplitPt && isRookie) {
          ctx.save();
          ctx.fillStyle = '#f97316';
          ctx.strokeStyle = '#111';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(clusterSplitPt.x, clusterSplitPt.y, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.font = 'bold 10px monospace';
          ctx.fillStyle = '#fdba74';
          ctx.textAlign = 'center';
          ctx.fillText('💥 SPLIT x5', clusterSplitPt.x, clusterSplitPt.y - 10);
          ctx.restore();
        }

        // Bouncer reflection arrow preview
        if (weapon?.id === 'bouncer' && isRookie && impactPoint && visiblePts.length >= 2 && terrain?.getNormal) {
          const prev = visiblePts[visiblePts.length - 2];
          const inVx = impactPoint.x - prev.x;
          const inVy = impactPoint.y - prev.y;
          const norm = terrain.getNormal(impactPoint.x, impactPoint.y);
          const dot = inVx * norm.nx + inVy * norm.ny;
          const rx = inVx - 2 * dot * norm.nx;
          const ry = inVy - 2 * dot * norm.ny;
          const rLen = Math.hypot(rx, ry) || 1;
          const arrowLen = 46;
          const ex = impactPoint.x + (rx / rLen) * arrowLen;
          const ey = impactPoint.y + (ry / rLen) * arrowLen;

          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(impactPoint.x, impactPoint.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.arc(ex, ey, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Target crosshair at predicted impact point (Rookie mode)
        if (isRookie && impactPoint) {
          const pulse = 1 + Math.sin(this.time * 7) * 0.14;
          const r = 11 * pulse;
          ctx.save();
          ctx.translate(impactPoint.x, impactPoint.y);
          ctx.strokeStyle = '#111';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = weapon?.id === 'laser' ? '#22d3ee' : '#facc15';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.moveTo(-r - 5, 0);
          ctx.lineTo(-r + 4, 0);
          ctx.moveTo(r - 4, 0);
          ctx.lineTo(r + 5, 0);
          ctx.moveTo(0, -r - 5);
          ctx.lineTo(0, -r + 4);
          ctx.moveTo(0, r - 4);
          ctx.lineTo(0, r + 5);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 4. Bot comic speech bubble showing live y = mx + b calculation
    if (tank.isBot && tank.speechBubble) {
      ctx.save();
      ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
      const msg = tank.speechBubble;
      const bw = ctx.measureText(msg).width + 20;
      const bh = 28;
      const bx = Math.max(10, Math.min(WORLD_WIDTH - bw - 10, tank.x - bw / 2));
      const by = Math.max(12, tank.y - 84);

      ctx.fillStyle = '#fef9c3';
      ctx.strokeStyle = '#070b12';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 10);
      ctx.fill();
      ctx.stroke();

      // Tail triangle
      ctx.beginPath();
      ctx.moveTo(tank.x - 6, by + bh);
      ctx.lineTo(tank.x + 6, by + bh);
      ctx.lineTo(tank.x, by + bh + 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.fillText(msg, bx + bw / 2, by + 18);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawProjectiles(ctx, projectiles) {
    ctx.save();
    for (const p of projectiles) {
      if (!p || !p.alive) continue;
      const weapon = getWeapon ? getWeapon(p.weaponId) : null;
      const color = weapon?.color || '#facc15';

      // Glowing trail
      if (Array.isArray(p.trail) && p.trail.length > 1) {
        for (let i = 1; i < p.trail.length; i++) {
          const prev = p.trail[i - 1];
          const curr = p.trail[i];
          const frac = i / p.trail.length;
          ctx.strokeStyle = color;
          ctx.globalAlpha = frac * 0.75;
          ctx.lineWidth = 1.5 + frac * 4.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // Velocity Motion Blur: multi-sample ghost smears along (-vx, -vy)
      const speed = Math.hypot(p.vx || 0, p.vy || 0);
      const ang = Math.atan2(p.vy || 0, p.vx || 1);
      const blurLen = Math.min(28, speed * 0.032);
      if (blurLen > 3) {
        ctx.save();
        for (let b = 3; b >= 1; b--) {
          const frac = b / 3;
          ctx.globalAlpha = 0.16 * (1 - frac * 0.5);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.ellipse(
            p.x - Math.cos(ang) * blurLen * frac,
            p.y - Math.sin(ang) * blurLen * frac,
            7 + blurLen * 0.22,
            3.8,
            ang,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        ctx.restore();
      }

      // Projectile body
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);

      ctx.fillStyle = color;
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hot nose tip
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(3, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
    ctx.restore();
  }

  _drawLasers(ctx, lasers) {
    ctx.save();
    for (const l of lasers) {
      if (!l) continue;
      const alpha = l.alpha !== undefined ? l.alpha : 1;
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';

      // Outer glow
      ctx.strokeStyle = l.color || '#38bdf8';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();

      // Inner white-hot core
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawAmbientMotes(ctx, biomeId) {
    ctx.save();
    const isSnow = biomeId === 'arctic';
    const isCyber = biomeId === 'cyber_city';
    const isVolcano = biomeId === 'volcano';
    for (let i = 0; i < this.embers.length; i++) {
      const m = this.embers[i];
      const mx = (m.x + Math.sin(this.time * 0.9 + m.phase) * 32 + this.time * (isSnow ? 14 : 6) + WORLD_WIDTH) % WORLD_WIDTH;
      const my = isVolcano
        ? (WATER_Y - ((this.time * m.speed + i * 37) % (WATER_Y - 60)))
        : ((m.y + this.time * (isSnow ? 24 : 9)) % (WATER_Y - 20));
      const alpha = 0.25 + 0.35 * Math.sin(this.time * 2.2 + m.phase);
      ctx.fillStyle = isSnow
        ? `rgba(224, 242, 254, ${alpha.toFixed(2)})`
        : isCyber
          ? `rgba(34, 211, 238, ${alpha.toFixed(2)})`
          : isVolcano
            ? `rgba(251, 146, 60, ${alpha.toFixed(2)})`
            : `rgba(254, 249, 195, ${(alpha * 0.65).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(mx, my, isSnow ? m.size * 0.9 : m.size * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawHazardFluid(ctx, biome, waterY = WATER_Y) {
    drawPlanarReflection(ctx, this.canvas, biome, waterY, this.time);
  }

  _drawEffects(ctx) {
    ctx.save();

    // Shockwaves with soft outer bloom
    for (const sw of this.shockwaves) {
      ctx.globalAlpha = Math.max(0, sw.alpha * 0.45);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = Math.max(0, sw.alpha);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Particles with velocity motion-blur streaks & subsurface-scattered smoke halos
    for (const p of this.particles) {
      const alpha = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.6)));
      const speed = Math.hypot(p.vx || 0, p.vy || 0);

      if (speed > 130) {
        // Directional motion blur streak for fast sparks & debris
        const ang = Math.atan2(p.vy, p.vx);
        const streak = Math.min(18, speed * 0.032);
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.8, p.size * 0.85);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - Math.cos(ang) * streak, p.y - Math.sin(ang) * streak);
        ctx.stroke();
      } else {
        // Soft backlit SSS smoke puff / glowing ember
        ctx.globalAlpha = alpha * 0.35;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(p.x + 1.5, p.y - 1.5, p.size * 1.35, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Floating damage/coin text
    ctx.globalAlpha = 1;
    ctx.font = '900 16px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / 0.4));
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#111';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }

    ctx.restore();
  }
}
