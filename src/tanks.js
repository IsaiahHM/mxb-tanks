import { BARREL_LENGTH, TANK_RADIUS } from './constants.js';

/**
 * 20 unique playable tanks spanning Starter, Tactical, Heavy, Sci-Fi, and Legendary tiers.
 */
export const TANK_TYPES = [
  {
    id: 'ranger', name: 'Ranger Mk.I', tier: 'Starter', cost: 0,
    hp: 100, fuel: 100, speed: 110, velocityMult: 1.0, damageMult: 1.0, armorMult: 1.0, blastMult: 1.0, coinBonus: 0,
    hullStyle: 'classic', bodyColor: '#4d7c0f', accentColor: '#a3e635',
    description: 'Reliable all-rounder with classic olive comic armor.',
  },
  {
    id: 'viper', name: 'Viper Scout', tier: 'Light', cost: 150,
    hp: 88, fuel: 165, speed: 150, velocityMult: 1.04, damageMult: 1.0, armorMult: 1.0, blastMult: 1.0, coinBonus: 0.15,
    hullStyle: 'sleek', bodyColor: '#65a30d', accentColor: '#fde047',
    description: 'Super agile hill-climber with +15% coin bonus.',
  },
  {
    id: 'sandstorm', name: 'Sandstorm Buggy', tier: 'Light', cost: 220,
    hp: 95, fuel: 150, speed: 140, velocityMult: 1.06, damageMult: 1.02, armorMult: 0.98, blastMult: 1.0, coinBonus: 0.1,
    hullStyle: 'sleek', bodyColor: '#d97706', accentColor: '#fef08a',
    description: 'Desert raider tuned for fast long-range flanking shots.',
  },
  {
    id: 'cobalt', name: 'Cobalt Striker', tier: 'Tactical', cost: 300,
    hp: 112, fuel: 120, speed: 120, velocityMult: 1.05, damageMult: 1.05, armorMult: 0.96, blastMult: 1.0, coinBonus: 0.05,
    hullStyle: 'classic', bodyColor: '#1d4ed8', accentColor: '#93c5fd',
    description: 'Precision blue-steel sniper chassis with balanced mobility.',
  },
  {
    id: 'titan', name: 'Titan Heavy', tier: 'Heavy', cost: 400,
    hp: 148, fuel: 78, speed: 86, velocityMult: 0.98, damageMult: 1.0, armorMult: 0.85, blastMult: 1.04, coinBonus: 0,
    hullStyle: 'heavy', bodyColor: '#b91c1c', accentColor: '#cbd5e1',
    description: 'Armored steel fortress that takes 15% less blast damage.',
  },
  {
    id: 'hornet', name: 'Hornet Recon', tier: 'Light', cost: 480,
    hp: 96, fuel: 170, speed: 155, velocityMult: 1.08, damageMult: 1.04, armorMult: 1.0, blastMult: 1.0, coinBonus: 0.2,
    hullStyle: 'sleek', bodyColor: '#eab308', accentColor: '#1f2937',
    description: 'Wasp-striped speedster with +20% coins and huge fuel tank.',
  },
  {
    id: 'frostbyte', name: 'Frostbyte Cryo', tier: 'Elemental', cost: 560,
    hp: 114, fuel: 115, speed: 112, velocityMult: 1.0, damageMult: 1.1, armorMult: 0.95, blastMult: 1.0, coinBonus: 0.05,
    chillsTarget: true, hullStyle: 'stealth', bodyColor: '#0284c7', accentColor: '#67e8f9',
    description: 'Cryo cannon: +10% damage and freezes enemy fuel in half!',
  },
  {
    id: 'shogun', name: 'Shogun Ronin', tier: 'Tactical', cost: 650,
    hp: 122, fuel: 115, speed: 118, velocityMult: 1.04, damageMult: 1.12, armorMult: 0.92, blastMult: 1.05, coinBonus: 0.1,
    hullStyle: 'heavy', bodyColor: '#991b1b', accentColor: '#facc15',
    description: 'Crimson & gold samurai armor delivering +12% strike power.',
  },
  {
    id: 'swampfox', name: 'Swamp Fox', tier: 'Tactical', cost: 720,
    hp: 118, fuel: 140, speed: 130, velocityMult: 1.03, damageMult: 1.08, armorMult: 0.94, blastMult: 1.08, coinBonus: 0.12,
    hullStyle: 'dome', bodyColor: '#047857', accentColor: '#5eead4',
    description: 'Amphibious ridge-runner with wider splash and high traction.',
  },
  {
    id: 'volt', name: 'Volt Railgun', tier: 'Sci-Fi', cost: 820,
    hp: 118, fuel: 125, speed: 122, velocityMult: 1.12, damageMult: 1.08, armorMult: 0.94, blastMult: 1.02, coinBonus: 0.1,
    hullStyle: 'rail', bodyColor: '#7e22ce', accentColor: '#facc15',
    description: 'Electromagnetic rail turret (+12% faster, flatter shots).',
  },
  {
    id: 'phantom', name: 'Phantom Stealth', tier: 'Sci-Fi', cost: 920,
    hp: 110, fuel: 155, speed: 142, velocityMult: 1.1, damageMult: 1.14, armorMult: 0.92, blastMult: 1.0, coinBonus: 0.15,
    hullStyle: 'stealth', bodyColor: '#1e293b', accentColor: '#34d399',
    description: 'Angular stealth wedge with lethal +14% sniper precision.',
  },
  {
    id: 'pyro', name: 'Pyro Mortar', tier: 'Elemental', cost: 1020,
    hp: 132, fuel: 100, speed: 102, velocityMult: 1.0, damageMult: 1.12, armorMult: 0.9, blastMult: 1.16, coinBonus: 0.1,
    hullStyle: 'dome', bodyColor: '#c2410c', accentColor: '#fde047',
    description: 'Volcanic mortar hull with +16% bigger explosion craters.',
  },
  {
    id: 'aegis', name: 'Aegis Bastion', tier: 'Heavy', cost: 1150,
    hp: 168, fuel: 88, speed: 92, velocityMult: 1.0, damageMult: 1.06, armorMult: 0.8, blastMult: 1.05, coinBonus: 0.1,
    hullStyle: 'heavy', bodyColor: '#e2e8f0', accentColor: '#2563eb',
    description: 'Titanium bunker tank: 168 HP and 20% blast resistance!',
  },
  {
    id: 'cyber', name: 'Cyber Synth', tier: 'Sci-Fi', cost: 1280,
    hp: 126, fuel: 140, speed: 135, velocityMult: 1.14, damageMult: 1.12, armorMult: 0.9, blastMult: 1.08, coinBonus: 0.2,
    hullStyle: 'rail', bodyColor: '#db2777', accentColor: '#22d3ee',
    description: 'Neon synthwave plasma cannon with +14% shot velocity.',
  },
  {
    id: 'goliath', name: 'Goliath Twin', tier: 'Heavy', cost: 1420,
    hp: 162, fuel: 95, speed: 96, velocityMult: 1.02, damageMult: 1.15, armorMult: 0.84, blastMult: 1.14, coinBonus: 0.12,
    hullStyle: 'boss', bodyColor: '#3f3f46', accentColor: '#facc15',
    description: 'Industrial twin-plated juggernaut built to shatter terrain.',
  },
  {
    id: 'valkyrie', name: 'Valkyrie Hover', tier: 'Sci-Fi', cost: 1580,
    hp: 134, fuel: 185, speed: 160, velocityMult: 1.12, damageMult: 1.12, armorMult: 0.9, blastMult: 1.06, coinBonus: 0.2,
    hullStyle: 'hover', bodyColor: '#f1f5f9', accentColor: '#38bdf8',
    description: 'Anti-grav hover chassis with massive fuel and agility.',
  },
  {
    id: 'eclipse', name: 'Eclipse Nova', tier: 'Elite', cost: 1750,
    hp: 144, fuel: 130, speed: 126, velocityMult: 1.15, damageMult: 1.18, armorMult: 0.86, blastMult: 1.12, coinBonus: 0.2,
    hullStyle: 'stealth', bodyColor: '#312e81', accentColor: '#e879f9',
    description: 'Void-forged elite tank with +18% damage and high velocity.',
  },
  {
    id: 'hydra', name: 'Hydra Siege', tier: 'Elite', cost: 1950,
    hp: 158, fuel: 112, speed: 110, velocityMult: 1.08, damageMult: 1.18, armorMult: 0.84, blastMult: 1.2, coinBonus: 0.2,
    hullStyle: 'dome', bodyColor: '#14532d', accentColor: '#4ade80',
    description: 'Venom siege engine with massive +20% explosion radius.',
  },
  {
    id: 'dreadnought', name: 'Obsidian Dreadnought', tier: 'Legendary', cost: 2200,
    hp: 180, fuel: 105, speed: 102, velocityMult: 1.08, damageMult: 1.2, armorMult: 0.82, blastMult: 1.2, coinBonus: 0.25,
    hullStyle: 'boss', bodyColor: '#0f172a', accentColor: '#f97316',
    description: 'Magma-core boss dreadnought with huge HP, blast & +25% coins.',
  },
  {
    id: 'solaris', name: 'Solaris Prime', tier: 'Legendary', cost: 2600,
    hp: 175, fuel: 150, speed: 140, velocityMult: 1.18, damageMult: 1.24, armorMult: 0.82, blastMult: 1.18, coinBonus: 0.3,
    hullStyle: 'hover', bodyColor: '#f59e0b', accentColor: '#fef9c3',
    description: 'Radiant golden champion: elite speed, armor, power & +30% coins!',
  },
];

const TANK_MAP = new Map(TANK_TYPES.map((t) => [t.id, t]));

export function getTankType(id) {
  return TANK_MAP.get(id) || TANK_TYPES[0];
}

/**
 * Draws a sleek comic-outlined tank with metallic shading and distinct hullStyle.
 */
export function drawTankSprite(ctx, tank, tankType, isActive = false) {
  const type = tankType || getTankType(tank?.tankTypeId);
  const dir = tank?.aim?.dir ?? tank?.facing ?? 1;
  const m = tank?.aim?.m ?? 0.5;
  const theta = Math.atan(m);
  const barrelAngle = dir === 1 ? -theta : Math.PI + theta;

  ctx.save();
  ctx.translate(tank.x, tank.y);

  // Multi-pass soft directional shadow + ground contact ambient occlusion (AO)
  const softShadow = ctx.createRadialGradient(3, 10, 4, 3, 10, 34);
  softShadow.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
  softShadow.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
  softShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = softShadow;
  ctx.beginPath();
  ctx.ellipse(3, 10, 34, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tight contact AO shadow directly under treads
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 22, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(tank.angle || 0);

  // Active turn glow ring
  if (isActive) {
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 5, 29, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const style = type.hullStyle || 'classic';

  // 1. Barrel (drawn behind turret)
  ctx.save();
  ctx.translate(0, -TANK_RADIUS * 0.35);
  ctx.rotate(barrelAngle);

  const bLen = style === 'rail' ? BARREL_LENGTH + 7 : style === 'boss' ? BARREL_LENGTH + 4 : BARREL_LENGTH;
  const bThick = style === 'heavy' || style === 'boss' ? 8 : 6.5;

  ctx.fillStyle = type.bodyColor;
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(0, -bThick / 2, bLen, bThick, 3);
  ctx.fill();
  ctx.stroke();

  // Accent energy stripe on barrel
  ctx.fillStyle = type.accentColor;
  ctx.fillRect(6, -1.5, bLen - 12, 3);

  // Muzzle brake
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(bLen - 5, -bThick * 0.72, 7, bThick * 1.44, 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 2. Treads / Hover Thrusters
  if (style === 'hover') {
    // Glowing anti-grav hover pads
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-22, -1, 44, 9, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = type.accentColor;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(-12, 8, 8, 2.8, 0, 0, Math.PI * 2);
    ctx.ellipse(12, 8, 8, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else {
    const treadW = style === 'heavy' || style === 'boss' ? 48 : 42;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-treadW / 2, -2, treadW, 11, 5.5);
    ctx.fill();
    ctx.stroke();

    // Wheel hubs
    const wheels = style === 'heavy' || style === 'boss' ? 5 : 4;
    for (let i = 0; i < wheels; i++) {
      const wx = -treadW / 2 + 7 + (i * (treadW - 14)) / (wheels - 1);
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(wx, 3.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 3. Hull
  const hullGrad = ctx.createLinearGradient(0, -14, 0, 2);
  hullGrad.addColorStop(0, type.accentColor);
  hullGrad.addColorStop(0.28, type.bodyColor);
  hullGrad.addColorStop(1, '#111827');

  ctx.fillStyle = hullGrad;
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (style === 'stealth' || style === 'sleek') {
    ctx.moveTo(-22, 0);
    ctx.lineTo(-14, -10);
    ctx.lineTo(15, -10);
    ctx.lineTo(24, 0);
    ctx.closePath();
  } else if (style === 'heavy' || style === 'boss') {
    ctx.roundRect(-24, -12, 48, 12, 4);
  } else {
    ctx.moveTo(-21, 0);
    ctx.lineTo(-16, -10);
    ctx.lineTo(16, -10);
    ctx.lineTo(21, 0);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  // Accent racing stripe on hull
  ctx.fillStyle = type.accentColor;
  ctx.fillRect(-12, -5.5, 24, 3);

  // 4. Turret
  ctx.fillStyle = type.bodyColor;
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (style === 'dome' || style === 'hover') {
    ctx.arc(0, -10, 11.5, Math.PI, 0);
    ctx.closePath();
  } else if (style === 'stealth' || style === 'rail') {
    ctx.moveTo(-13, -10);
    ctx.lineTo(-7, -20);
    ctx.lineTo(9, -20);
    ctx.lineTo(14, -10);
    ctx.closePath();
  } else {
    ctx.roundRect(-12, -20, 24, 11, [7, 7, 2, 2]);
  }
  ctx.fill();
  ctx.stroke();

  // Metallic glossy highlight on turret
  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.beginPath();
  ctx.roundRect(-7, -18, 12, 3.2, 2);
  ctx.fill();

  // Status effects (chilled / burning)
  if (tank.chilled) {
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -8, 22, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (tank.fireTicks > 0) {
    ctx.fillStyle = 'rgba(251, 146, 60, 0.85)';
    ctx.beginPath();
    ctx.arc(dir * -6, -24, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
