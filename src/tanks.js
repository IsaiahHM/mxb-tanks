import { BARREL_LENGTH, TANK_RADIUS } from './constants.js';

/**
 * 20 unique playable tanks with distinct mechanical attachments, armor plating,
 * turret profiles, visors, decals, and animated details.
 */
export const TANK_TYPES = [
  {
    id: 'ranger', name: 'Ranger Mk.I', tier: 'Starter', cost: 0,
    hp: 100, fuel: 100, speed: 110, velocityMult: 1.0, damageMult: 1.0, armorMult: 1.0, blastMult: 1.0, coinBonus: 0,
    hullStyle: 'classic', bodyColor: '#4d7c0f', accentColor: '#a3e635', visorColor: '#bef264',
    barrelStyle: 'standard', attachments: ['antenna', 'hatch', 'exhaust', 'rivets'], decal: 'star',
    description: 'Reliable all-rounder with classic olive armor, hatch & whip antenna.',
  },
  {
    id: 'viper', name: 'Viper Scout', tier: 'Light', cost: 150,
    hp: 88, fuel: 165, speed: 150, velocityMult: 1.04, damageMult: 1.0, armorMult: 1.0, blastMult: 1.0, coinBonus: 0.15,
    hullStyle: 'sleek', bodyColor: '#65a30d', accentColor: '#fde047', visorColor: '#fef08a',
    barrelStyle: 'long', attachments: ['spoiler', 'exhaust', 'visor'], decal: 'chevron',
    description: 'Super agile hill-climber with rear spoiler and +15% coin bonus.',
  },
  {
    id: 'sandstorm', name: 'Sandstorm Buggy', tier: 'Light', cost: 220,
    hp: 95, fuel: 150, speed: 140, velocityMult: 1.06, damageMult: 1.02, armorMult: 0.98, blastMult: 1.0, coinBonus: 0.1,
    hullStyle: 'sleek', bodyColor: '#d97706', accentColor: '#fef08a', visorColor: '#38bdf8',
    barrelStyle: 'standard', attachments: ['flag', 'canister', 'exhaust', 'rivets'], decal: 'stripe',
    description: 'Desert raider with fuel rack, pennant flag & fast flanking shots.',
  },
  {
    id: 'cobalt', name: 'Cobalt Striker', tier: 'Tactical', cost: 300,
    hp: 112, fuel: 120, speed: 120, velocityMult: 1.05, damageMult: 1.05, armorMult: 0.96, blastMult: 1.0, coinBonus: 0.05,
    hullStyle: 'classic', bodyColor: '#1d4ed8', accentColor: '#93c5fd', visorColor: '#38bdf8',
    barrelStyle: 'long', attachments: ['antenna', 'skirts', 'visor', 'rivets'], decal: 'chevron',
    description: 'Precision blue-steel sniper chassis with side skirts & long barrel.',
  },
  {
    id: 'titan', name: 'Titan Heavy', tier: 'Heavy', cost: 400,
    hp: 148, fuel: 78, speed: 86, velocityMult: 0.98, damageMult: 1.0, armorMult: 0.85, blastMult: 1.04, coinBonus: 0,
    hullStyle: 'heavy', bodyColor: '#b91c1c', accentColor: '#cbd5e1', visorColor: '#fca5a5',
    barrelStyle: 'heavy', attachments: ['skirts', 'era', 'exhaust', 'hatch', 'rivets'], decal: 'stripe',
    description: 'Armored steel fortress with reactive armor plates (-15% blast dmg).',
  },
  {
    id: 'hornet', name: 'Hornet Recon', tier: 'Light', cost: 480,
    hp: 96, fuel: 170, speed: 155, velocityMult: 1.08, damageMult: 1.04, armorMult: 1.0, blastMult: 1.0, coinBonus: 0.2,
    hullStyle: 'sleek', bodyColor: '#eab308', accentColor: '#1f2937', visorColor: '#facc15',
    barrelStyle: 'long', attachments: ['spoiler', 'antenna', 'visor'], decal: 'hazard',
    description: 'Wasp-striped speedster with hazard stripes, +20% coins & huge fuel.',
  },
  {
    id: 'frostbyte', name: 'Frostbyte Cryo', tier: 'Elemental', cost: 560,
    hp: 114, fuel: 115, speed: 112, velocityMult: 1.0, damageMult: 1.1, armorMult: 0.95, blastMult: 1.0, coinBonus: 0.05,
    chillsTarget: true, hullStyle: 'stealth', bodyColor: '#0284c7', accentColor: '#67e8f9', visorColor: '#e0f2fe',
    barrelStyle: 'cryo', attachments: ['crystals', 'canister', 'visor'], decal: 'chevron',
    description: 'Cryo tank with ice-crystal armor: +10% dmg & freezes enemy fuel!',
  },
  {
    id: 'shogun', name: 'Shogun Ronin', tier: 'Tactical', cost: 650,
    hp: 122, fuel: 115, speed: 118, velocityMult: 1.04, damageMult: 1.12, armorMult: 0.92, blastMult: 1.05, coinBonus: 0.1,
    hullStyle: 'heavy', bodyColor: '#991b1b', accentColor: '#facc15', visorColor: '#fde047',
    barrelStyle: 'heavy', attachments: ['crest', 'skirts', 'flag', 'rivets'], decal: 'stripe',
    description: 'Crimson & gold samurai armor with kabuto crest (+12% strike power).',
  },
  {
    id: 'swampfox', name: 'Swamp Fox', tier: 'Tactical', cost: 720,
    hp: 118, fuel: 140, speed: 130, velocityMult: 1.03, damageMult: 1.08, armorMult: 0.94, blastMult: 1.08, coinBonus: 0.12,
    hullStyle: 'dome', bodyColor: '#047857', accentColor: '#5eead4', visorColor: '#6ee7b7',
    barrelStyle: 'mortar', attachments: ['exhaust', 'canister', 'antenna', 'rivets'], decal: 'camo',
    description: 'Amphibious ridge-runner with snorkel exhaust & wider splash radius.',
  },
  {
    id: 'volt', name: 'Volt Railgun', tier: 'Sci-Fi', cost: 820,
    hp: 118, fuel: 125, speed: 122, velocityMult: 1.12, damageMult: 1.08, armorMult: 0.94, blastMult: 1.02, coinBonus: 0.1,
    hullStyle: 'rail', bodyColor: '#7e22ce', accentColor: '#facc15', visorColor: '#fde047',
    barrelStyle: 'rail', attachments: ['coils', 'vents', 'visor'], decal: 'chevron',
    description: 'Electromagnetic coiled rail turret (+12% faster, flatter shots).',
  },
  {
    id: 'phantom', name: 'Phantom Stealth', tier: 'Sci-Fi', cost: 920,
    hp: 110, fuel: 155, speed: 142, velocityMult: 1.1, damageMult: 1.14, armorMult: 0.92, blastMult: 1.0, coinBonus: 0.15,
    hullStyle: 'stealth', bodyColor: '#1e293b', accentColor: '#34d399', visorColor: '#34d399',
    barrelStyle: 'long', attachments: ['skirts', 'vents', 'visor'], decal: 'stealth',
    description: 'Faceted stealth wedge with glowing sensor slit (+14% precision).',
  },
  {
    id: 'pyro', name: 'Pyro Mortar', tier: 'Elemental', cost: 1020,
    hp: 132, fuel: 100, speed: 102, velocityMult: 1.0, damageMult: 1.12, armorMult: 0.9, blastMult: 1.16, coinBonus: 0.1,
    hullStyle: 'dome', bodyColor: '#c2410c', accentColor: '#fde047', visorColor: '#fb923c',
    barrelStyle: 'mortar', attachments: ['vents', 'exhaust', 'canister', 'rivets'], decal: 'hazard',
    description: 'Volcanic furnace mortar hull with +16% bigger explosion craters.',
  },
  {
    id: 'aegis', name: 'Aegis Bastion', tier: 'Heavy', cost: 1150,
    hp: 168, fuel: 88, speed: 92, velocityMult: 1.0, damageMult: 1.06, armorMult: 0.8, blastMult: 1.05, coinBonus: 0.1,
    hullStyle: 'heavy', bodyColor: '#e2e8f0', accentColor: '#2563eb', visorColor: '#38bdf8',
    barrelStyle: 'heavy', attachments: ['era', 'skirts', 'hatch', 'antenna', 'rivets'], decal: 'star',
    description: 'Titanium bunker tank: 168 HP, heavy plating & 20% blast resistance!',
  },
  {
    id: 'cyber', name: 'Cyber Synth', tier: 'Sci-Fi', cost: 1280,
    hp: 126, fuel: 140, speed: 135, velocityMult: 1.14, damageMult: 1.12, armorMult: 0.9, blastMult: 1.08, coinBonus: 0.2,
    hullStyle: 'rail', bodyColor: '#db2777', accentColor: '#22d3ee', visorColor: '#22d3ee',
    barrelStyle: 'rail', attachments: ['coils', 'spoiler', 'vents', 'visor'], decal: 'chevron',
    description: 'Neon synthwave plasma rail-tank with +14% velocity & +20% coins.',
  },
  {
    id: 'goliath', name: 'Goliath Twin', tier: 'Heavy', cost: 1420,
    hp: 162, fuel: 95, speed: 96, velocityMult: 1.02, damageMult: 1.15, armorMult: 0.84, blastMult: 1.14, coinBonus: 0.12,
    hullStyle: 'boss', bodyColor: '#3f3f46', accentColor: '#facc15', visorColor: '#facc15',
    barrelStyle: 'twin', attachments: ['ram', 'era', 'skirts', 'exhaust', 'rivets'], decal: 'hazard',
    description: 'Twin-barrel industrial juggernaut with iron ram & hazard armor.',
  },
  {
    id: 'valkyrie', name: 'Valkyrie Hover', tier: 'Sci-Fi', cost: 1580,
    hp: 134, fuel: 185, speed: 160, velocityMult: 1.12, damageMult: 1.12, armorMult: 0.9, blastMult: 1.06, coinBonus: 0.2,
    hullStyle: 'hover', bodyColor: '#f1f5f9', accentColor: '#38bdf8', visorColor: '#38bdf8',
    barrelStyle: 'rail', attachments: ['wings', 'vents', 'visor'], decal: 'chevron',
    description: 'Anti-grav winged hover-tank with huge fuel & smooth glide.',
  },
  {
    id: 'eclipse', name: 'Eclipse Nova', tier: 'Elite', cost: 1750,
    hp: 144, fuel: 130, speed: 126, velocityMult: 1.15, damageMult: 1.18, armorMult: 0.86, blastMult: 1.12, coinBonus: 0.2,
    hullStyle: 'stealth', bodyColor: '#312e81', accentColor: '#e879f9', visorColor: '#f0abfc',
    barrelStyle: 'rail', attachments: ['coils', 'crystals', 'vents', 'visor'], decal: 'stealth',
    description: 'Void-forged elite tank with plasma coils & +18% damage.',
  },
  {
    id: 'hydra', name: 'Hydra Siege', tier: 'Elite', cost: 1950,
    hp: 158, fuel: 112, speed: 110, velocityMult: 1.08, damageMult: 1.18, armorMult: 0.84, blastMult: 1.2, coinBonus: 0.2,
    hullStyle: 'dome', bodyColor: '#14532d', accentColor: '#4ade80', visorColor: '#4ade80',
    barrelStyle: 'twin', attachments: ['canister', 'vents', 'skirts', 'ram', 'rivets'], decal: 'camo',
    description: 'Twin-cannon venom siege engine with +20% explosion radius.',
  },
  {
    id: 'dreadnought', name: 'Obsidian Dreadnought', tier: 'Legendary', cost: 2200,
    hp: 180, fuel: 105, speed: 102, velocityMult: 1.08, damageMult: 1.2, armorMult: 0.82, blastMult: 1.2, coinBonus: 0.25,
    hullStyle: 'boss', bodyColor: '#0f172a', accentColor: '#f97316', visorColor: '#fb923c',
    barrelStyle: 'twin', attachments: ['ram', 'era', 'vents', 'skirts', 'exhaust', 'rivets'], decal: 'hazard',
    description: 'Magma-core boss dreadnought with twin cannons, ram & +25% coins.',
  },
  {
    id: 'solaris', name: 'Solaris Prime', tier: 'Legendary', cost: 2600,
    hp: 175, fuel: 150, speed: 140, velocityMult: 1.18, damageMult: 1.24, armorMult: 0.82, blastMult: 1.18, coinBonus: 0.3,
    hullStyle: 'hover', bodyColor: '#f59e0b', accentColor: '#fef9c3', visorColor: '#ffffff',
    barrelStyle: 'twin', attachments: ['wings', 'crest', 'coils', 'vents', 'visor'], decal: 'star',
    description: 'Radiant winged champion: twin rail-cannons, elite stats & +30% coins!',
  },
];

const TANK_MAP = new Map(TANK_TYPES.map((t) => [t.id, t]));

export function getTankType(id) {
  return TANK_MAP.get(id) || TANK_TYPES[0];
}

function hasAtt(type, name) {
  return Array.isArray(type.attachments) && type.attachments.includes(name);
}

/**
 * Draws a rich, detailed cartoon-animated tank with suspension, rivets, attachments,
 * recoil kickback, rolling wheels, glowing visors/cores, and soft ground shadows.
 */
export function drawTankSprite(ctx, tank, tankType, isActive = false, time = 0) {
  const type = tankType || getTankType(tank?.tankTypeId);
  const dir = tank?.aim?.dir ?? tank?.facing ?? 1;
  const m = tank?.aim?.m ?? 0.5;
  const theta = Math.atan(m);
  const barrelAngle = dir === 1 ? -theta : Math.PI + theta;
  const style = type.hullStyle || 'classic';
  const barrelStyle = type.barrelStyle || 'standard';
  const recoil = Math.max(0, Math.min(1, tank?.recoil || 0));
  const wheelPhase = tank?.wheelPhase || 0;

  // Expressive cartoon idle engine vibration / hover bob
  const idleBob = style === 'hover'
    ? Math.sin(time * 3.8 + (tank?.x || 0) * 0.05) * 2.4 - 2.2
    : Math.sin(time * 14 + (tank?.x || 0) * 0.1) * 0.45;

  ctx.save();
  ctx.translate(tank.x, tank.y);

  // 1. Multi-pass soft directional shadow + ground contact ambient occlusion (AO)
  const softShadow = ctx.createRadialGradient(3, 10, 4, 3, 10, 36);
  softShadow.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
  softShadow.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
  softShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = softShadow;
  ctx.beginPath();
  ctx.ellipse(3, 10, 36, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 24, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(tank.angle || 0);

  // Active turn glow ring
  if (isActive) {
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -time * 18;
    ctx.beginPath();
    ctx.ellipse(0, 5, 31, 10.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Back-mounted accessories (behind hull/turret, flipped with facing dir)
  ctx.save();
  ctx.translate(0, idleBob);

  // Whip antenna or pennant flag on rear deck
  if (hasAtt(type, 'antenna') || hasAtt(type, 'flag')) {
    const ax = -dir * 16;
    const sway = Math.sin(time * 4.5 + (tank?.x || 0)) * 3.5;
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ax, -10);
    ctx.quadraticCurveTo(ax - dir * 3, -23, ax + sway, -34);
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (hasAtt(type, 'flag')) {
      ctx.fillStyle = type.accentColor;
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ax + sway, -34);
      ctx.lineTo(ax + sway - dir * 11, -30);
      ctx.lineTo(ax + sway, -26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = type.visorColor || '#facc15';
      ctx.beginPath();
      ctx.arc(ax + sway, -34, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Exhaust pipe on rear hull
  if (hasAtt(type, 'exhaust')) {
    const ex = -dir * 20;
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0a0f18';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(ex - 3, -15, 6, 11, 2);
    ctx.fill();
    ctx.stroke();
    // Tiny animated exhaust puff
    const puffPhase = (time * 1.8 + (tank?.x || 0) * 0.03) % 1;
    ctx.fillStyle = `rgba(203, 213, 225, ${(0.45 * (1 - puffPhase)).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(ex - dir * puffPhase * 8, -17 - puffPhase * 11, 2.4 + puffPhase * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rear fuel / cryo / venom canister
  if (hasAtt(type, 'canister')) {
    const cx = -dir * 18;
    ctx.fillStyle = type.accentColor;
    ctx.strokeStyle = '#0a0f18';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - 4.5, -13, 9, 7, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0a0f18';
    ctx.fillRect(cx - 1.5, -13, 3, 7);
  }

  // Rear racing spoiler
  if (hasAtt(type, 'spoiler')) {
    const sx = -dir * 19;
    ctx.fillStyle = type.accentColor;
    ctx.strokeStyle = '#0a0f18';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, -9);
    ctx.lineTo(sx - dir * 6, -18);
    ctx.lineTo(sx + dir * 2, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 3. Detailed Cannon Barrel (with recoil kickback!)
  ctx.save();
  ctx.translate(0, -TANK_RADIUS * 0.42);
  ctx.rotate(barrelAngle);
  const kickX = -recoil * 7.5;
  ctx.translate(kickX, 0);

  const bLen =
    barrelStyle === 'rail' ? BARREL_LENGTH + 9 :
    barrelStyle === 'long' ? BARREL_LENGTH + 6 :
    barrelStyle === 'mortar' ? BARREL_LENGTH - 4 :
    barrelStyle === 'boss' || barrelStyle === 'twin' ? BARREL_LENGTH + 5 :
    BARREL_LENGTH;
  const bThick =
    barrelStyle === 'mortar' ? 10 :
    barrelStyle === 'heavy' ? 8.5 :
    barrelStyle === 'twin' ? 5 : 6.5;

  const drawSingleBarrel = (yOff) => {
    // Barrel collar / breech sleeve
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#0a0f18';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(0, yOff - bThick * 0.65, 11, bThick * 1.3, 2.5);
    ctx.fill();
    ctx.stroke();

    // Main barrel tube
    const bGrad = ctx.createLinearGradient(0, yOff - bThick / 2, 0, yOff + bThick / 2);
    bGrad.addColorStop(0, type.accentColor);
    bGrad.addColorStop(0.35, type.bodyColor);
    bGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.roundRect(7, yOff - bThick / 2, bLen - 7, bThick, 2.5);
    ctx.fill();
    ctx.stroke();

    // Railgun glowing plasma coils
    if (barrelStyle === 'rail' || hasAtt(type, 'coils')) {
      ctx.fillStyle = type.visorColor || '#38bdf8';
      for (let rx = 13; rx < bLen - 6; rx += 6.5) {
        ctx.fillRect(rx, yOff - bThick * 0.62, 2.8, bThick * 1.24);
      }
    } else {
      // Mid-barrel bore evacuator band
      ctx.fillStyle = type.accentColor;
      ctx.fillRect(bLen * 0.44, yOff - bThick * 0.56, 5.5, bThick * 1.12);
    }

    // Slotted muzzle brake
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(bLen - 5, yOff - bThick * 0.78, 7.5, bThick * 1.56, 2);
    ctx.fill();
    ctx.stroke();

    // Muzzle flash glow during recoil
    if (recoil > 0.55) {
      ctx.save();
      ctx.fillStyle = '#fef08a';
      ctx.globalAlpha = (recoil - 0.55) * 2.1;
      ctx.beginPath();
      ctx.ellipse(bLen + 7, yOff, 9, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  if (barrelStyle === 'twin') {
    drawSingleBarrel(-3.8);
    drawSingleBarrel(3.8);
  } else {
    drawSingleBarrel(0);
  }
  ctx.restore();

  ctx.restore(); // end idleBob for rear/barrel

  // 4. Treads, Suspension & Spinning Road Wheels (or Hover Thrusters)
  if (style === 'hover') {
    ctx.save();
    ctx.translate(0, idleBob);
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#0a0f18';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-24, -1, 48, 9, 5);
    ctx.fill();
    ctx.stroke();

    // Pulsing plasma thruster jets
    const glow = 0.65 + 0.35 * Math.sin(time * 9);
    ctx.fillStyle = type.visorColor || type.accentColor;
    ctx.globalAlpha = glow;
    ctx.beginPath();
    ctx.ellipse(-14, 9.5, 9, 3.2, 0, 0, Math.PI * 2);
    ctx.ellipse(0, 10.5, 7, 2.6, 0, 0, Math.PI * 2);
    ctx.ellipse(14, 9.5, 9, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  } else {
    const treadW = style === 'heavy' || style === 'boss' ? 50 : 44;
    // Outer track rubber belt
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#070b12';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-treadW / 2, -2, treadW, 12, 6);
    ctx.fill();
    ctx.stroke();

    // Animated tread cleats along bottom & top of track
    ctx.fillStyle = '#475569';
    const cleatOffset = ((wheelPhase * 10) % 7 + 7) % 7;
    for (let tx = -treadW / 2 + 5 + cleatOffset; tx < treadW / 2 - 5; tx += 7) {
      ctx.fillRect(tx, 8.2, 3, 2);
      ctx.fillRect(tx, -2.5, 3, 1.8);
    }

    // Inner track recess
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-treadW / 2 + 3, 0, treadW - 6, 8, 4);
    ctx.fill();

    // Spinning spoked road wheels + drive sprockets
    const wheels = style === 'heavy' || style === 'boss' ? 5 : 4;
    for (let i = 0; i < wheels; i++) {
      const wx = -treadW / 2 + 7.5 + (i * (treadW - 15)) / (wheels - 1);
      const wy = 4;
      const isEnd = i === 0 || i === wheels - 1;
      const wr = isEnd ? 3.8 : 3.4;

      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(wheelPhase);
      ctx.fillStyle = isEnd ? type.accentColor : '#94a3b8';
      ctx.strokeStyle = '#070b12';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, wr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Wheel spoke cross so spin is visible
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-wr + 1, 0);
      ctx.lineTo(wr - 1, 0);
      ctx.moveTo(0, -wr + 1);
      ctx.lineTo(0, wr - 1);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 5. Armored Hull (with idleBob)
  ctx.save();
  ctx.translate(0, idleBob);

  const hullGrad = ctx.createLinearGradient(0, -14, 0, 2);
  hullGrad.addColorStop(0, type.accentColor);
  hullGrad.addColorStop(0.28, type.bodyColor);
  hullGrad.addColorStop(1, '#0f172a');

  ctx.fillStyle = hullGrad;
  ctx.strokeStyle = '#0a0f18';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (style === 'stealth' || style === 'sleek') {
    ctx.moveTo(-24, 0);
    ctx.lineTo(-15, -10.5);
    ctx.lineTo(16, -10.5);
    ctx.lineTo(25, 0);
    ctx.closePath();
  } else if (style === 'heavy' || style === 'boss') {
    ctx.roundRect(-25, -12.5, 50, 12.5, 4);
  } else {
    ctx.moveTo(-22, 0);
    ctx.lineTo(-17, -10.5);
    ctx.lineTo(17, -10.5);
    ctx.lineTo(22, 0);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  // Side armor skirts overlapping top of treads
  if (hasAtt(type, 'skirts')) {
    ctx.fillStyle = type.bodyColor;
    ctx.strokeStyle = '#0a0f18';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-23, -3.5, 46, 5.5, 2.5);
    ctx.fill();
    ctx.stroke();
  }

  // Reactive Armor (ERA) bricks on hull side
  if (hasAtt(type, 'era')) {
    ctx.fillStyle = type.accentColor;
    ctx.strokeStyle = '#0a0f18';
    ctx.lineWidth = 1.4;
    for (let bx = -16; bx <= 10; bx += 8.5) {
      ctx.beginPath();
      ctx.roundRect(bx, -9.5, 6.5, 4.5, 1);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Hull Decals (hazard stripes, camo patches, racing chevron, star)
  if (type.decal === 'hazard') {
    ctx.save();
    ctx.fillStyle = '#111827';
    for (let hx = -14; hx <= 12; hx += 7) {
      ctx.beginPath();
      ctx.moveTo(hx, -2);
      ctx.lineTo(hx + 3.5, -2);
      ctx.lineTo(hx + 6, -8);
      ctx.lineTo(hx + 2.5, -8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (type.decal === 'camo') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
    ctx.beginPath();
    ctx.ellipse(-9, -6, 6, 3, 0.3, 0, Math.PI * 2);
    ctx.ellipse(8, -5, 7, 3, -0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (type.decal === 'chevron') {
    ctx.strokeStyle = type.accentColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-4, -8);
    ctx.lineTo(0, -5);
    ctx.lineTo(-4, -2);
    ctx.moveTo(2, -8);
    ctx.lineTo(6, -5);
    ctx.lineTo(2, -2);
    ctx.stroke();
  } else if (type.decal === 'star') {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, -5.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = type.accentColor;
    ctx.fillRect(-13, -6, 26, 2.6);
  }

  // Glowing furnace / plasma hull vents
  if (hasAtt(type, 'vents')) {
    const ventPulse = 0.65 + 0.35 * Math.sin(time * 6);
    ctx.fillStyle = type.visorColor || '#38bdf8';
    ctx.globalAlpha = ventPulse;
    for (let vx = -11; vx <= 11; vx += 7.3) {
      ctx.fillRect(vx - 1.5, -8.5, 3, 4);
    }
    ctx.globalAlpha = 1;
  }

  // Metallic armor rivets along hull
  if (hasAtt(type, 'rivets')) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let rx = -17; rx <= 17; rx += 8.5) {
      ctx.beginPath();
      ctx.arc(rx, -9.5, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Front spiked iron ram prow (for Boss / Heavy juggernauts)
  if (hasAtt(type, 'ram')) {
    const rx = dir * 24;
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#0a0f18';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx, -9);
    ctx.lineTo(rx + dir * 7, -5);
    ctx.lineTo(rx + dir * 5, 1);
    ctx.lineTo(rx, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 6. Sculpted Turret
  const tGrad = ctx.createLinearGradient(0, -23, 0, -10);
  tGrad.addColorStop(0, type.accentColor);
  tGrad.addColorStop(0.32, type.bodyColor);
  tGrad.addColorStop(1, '#111827');

  ctx.fillStyle = tGrad;
  ctx.strokeStyle = '#0a0f18';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (style === 'dome' || style === 'hover') {
    ctx.arc(0, -10.5, 12.5, Math.PI, 0);
    ctx.closePath();
  } else if (style === 'stealth' || style === 'rail') {
    ctx.moveTo(-14.5, -10.5);
    ctx.lineTo(-8, -21);
    ctx.lineTo(10, -21);
    ctx.lineTo(15.5, -10.5);
    ctx.closePath();
  } else if (style === 'boss' || style === 'heavy') {
    ctx.roundRect(-14.5, -22, 29, 12, [6, 6, 2, 2]);
  } else {
    ctx.roundRect(-13, -21, 26, 11.5, [7, 7, 2, 2]);
  }
  ctx.fill();
  ctx.stroke();

  // Turret top commander hatch
  if (hasAtt(type, 'hatch')) {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0a0f18';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-5, -24, 10, 3.5, 1.5);
    ctx.fill();
    ctx.stroke();
  }

  // Samurai Kabuto V-Crest (Shogun & Solaris)
  if (hasAtt(type, 'crest')) {
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#0a0f18';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(dir * 3, -20);
    ctx.lineTo(dir * 9, -28);
    ctx.lineTo(dir * 5, -21);
    ctx.lineTo(dir * -2, -27);
    ctx.lineTo(dir * 0, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Jagged cryo/void crystals on turret (Frostbyte & Eclipse)
  if (hasAtt(type, 'crystals')) {
    ctx.fillStyle = type.accentColor;
    ctx.strokeStyle = '#0a0f18';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-10, -18);
    ctx.lineTo(-14, -26);
    ctx.lineTo(-5, -20);
    ctx.lineTo(-2, -27);
    ctx.lineTo(2, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Winged aero fins (Valkyrie & Solaris)
  if (hasAtt(type, 'wings')) {
    ctx.fillStyle = type.accentColor;
    ctx.strokeStyle = '#0a0f18';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-dir * 8, -14);
    ctx.lineTo(-dir * 23, -23);
    ctx.lineTo(-dir * 16, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Expressive glowing optical visor / viewport on turret front
  const visorX = dir * 6;
  ctx.fillStyle = '#070b12';
  ctx.beginPath();
  ctx.roundRect(visorX - 4.5, -18.5, 9, 4.5, 2);
  ctx.fill();

  ctx.fillStyle = type.visorColor || '#38bdf8';
  ctx.beginPath();
  ctx.roundRect(visorX - 3.2, -17.5, 6.4, 2.5, 1.2);
  ctx.fill();

  // Metallic specular highlight streak on turret crown
  ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.beginPath();
  ctx.roundRect(-8, -19.5, 11, 2.6, 1.5);
  ctx.fill();

  ctx.restore(); // end hull/turret idleBob

  // Status effects (chilled / burning)
  if (tank.chilled) {
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -8, 24, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (tank.fireTicks > 0) {
    ctx.fillStyle = 'rgba(251, 146, 60, 0.88)';
    ctx.beginPath();
    ctx.arc(dir * -6, -26, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
