import { STORAGE_KEY, STARTER_BIOMES, SHOP_MAPS } from './constants.js';
import { TANK_TYPES, getTankType, drawTankSprite } from './tanks.js';

function createDefaultProfile() {
  return {
    coins: 200,
    ownedTanks: ['ranger'],
    equippedTankId: 'ranger',
    ownedMaps: [...STARTER_BIOMES],
    stats: {
      wins: 0,
      matches: 0,
      kills: 0,
    },
  };
}

/**
 * Persistent player profile & economy store backed by localStorage.
 * Ammo is no longer bought in the shop — every tank starts each battle
 * with at least 1 of every weapon and earns more from crates & kills!
 */
export class ProfileStore {
  constructor() {
    this.data = this._load();
  }

  get coins() {
    return this.data.coins;
  }

  get ownedTanks() {
    return this.data.ownedTanks;
  }

  get equippedTankId() {
    return this.data.equippedTankId;
  }

  get ownedMaps() {
    return this.data.ownedMaps;
  }

  get stats() {
    return this.data.stats;
  }

  _load() {
    const defaults = createDefaultProfile();
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('slope_tanks_save_v1');
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      const ownedTanks =
        Array.isArray(parsed.ownedTanks) && parsed.ownedTanks.length > 0
          ? Array.from(new Set(['ranger', ...parsed.ownedTanks]))
          : defaults.ownedTanks;
      const ownedMaps =
        Array.isArray(parsed.ownedMaps) && parsed.ownedMaps.length > 0
          ? Array.from(new Set([...STARTER_BIOMES, ...parsed.ownedMaps]))
          : defaults.ownedMaps;
      return {
        coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins)) : defaults.coins,
        ownedTanks,
        equippedTankId: ownedTanks.includes(parsed.equippedTankId) ? parsed.equippedTankId : 'ranger',
        ownedMaps,
        stats: {
          wins: Number(parsed.stats?.wins) || 0,
          matches: Number(parsed.stats?.matches) || 0,
          kills: Number(parsed.stats?.kills) || 0,
        },
      };
    } catch {
      return defaults;
    }
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // ignore quota errors
    }
  }

  addCoins(n) {
    const amount = Math.floor(Number(n) || 0);
    if (amount <= 0) return this.data.coins;
    this.data.coins += amount;
    this._save();
    return this.data.coins;
  }

  buyTank(id) {
    const tank = getTankType(id);
    if (!tank || tank.id !== id) return { ok: false, reason: 'Unknown tank' };
    if (this.data.ownedTanks.includes(id)) return { ok: false, reason: 'Already owned' };
    if (this.data.coins < tank.cost) return { ok: false, reason: 'Not enough coins' };

    this.data.coins -= tank.cost;
    this.data.ownedTanks.push(id);
    this.data.equippedTankId = id;
    this._save();
    return { ok: true, tank };
  }

  equipTank(id) {
    if (!this.data.ownedTanks.includes(id)) return false;
    this.data.equippedTankId = id;
    this._save();
    return true;
  }

  hasMap(mapId) {
    return this.data.ownedMaps.includes(mapId);
  }

  buyMap(mapId) {
    const mapDef = SHOP_MAPS.find((m) => m.id === mapId);
    if (!mapDef) return { ok: false, reason: 'Unknown map' };
    if (this.data.ownedMaps.includes(mapId)) return { ok: false, reason: 'Already unlocked' };
    if (this.data.coins < mapDef.cost) return { ok: false, reason: 'Not enough coins' };

    this.data.coins -= mapDef.cost;
    this.data.ownedMaps.push(mapId);
    this._save();
    return { ok: true, map: mapDef };
  }

  recordMatch(won, kills = 0) {
    this.data.stats.matches += 1;
    if (won) this.data.stats.wins += 1;
    this.data.stats.kills += Math.max(0, Math.floor(kills));
    this._save();
  }
}

let activeShopTab = 'tanks';

export function setShopTab(tab) {
  if (tab === 'tanks' || tab === 'maps') activeShopTab = tab;
}

/**
 * Renders the Armory & Map Shop modal (20 Tanks + 3 Unlockable Maps).
 */
export function renderShopModal(containerEl, store, onUpdate = () => {}) {
  if (!containerEl) return;
  containerEl.innerHTML = '';

  const unlockedShopMaps = SHOP_MAPS.filter((m) => store.hasMap(m.id)).length;

  // Tabs
  const tabs = document.createElement('div');
  tabs.className = 'shop-tabs';

  const tanksTab = document.createElement('button');
  tanksTab.type = 'button';
  tanksTab.className = `shop-tab ${activeShopTab === 'tanks' ? 'active' : ''}`;
  tanksTab.textContent = `🛡️ Tanks (${store.ownedTanks.length}/${TANK_TYPES.length})`;
  tanksTab.addEventListener('click', () => {
    activeShopTab = 'tanks';
    renderShopModal(containerEl, store, onUpdate);
  });

  const mapsTab = document.createElement('button');
  mapsTab.type = 'button';
  mapsTab.className = `shop-tab ${activeShopTab === 'maps' ? 'active' : ''}`;
  mapsTab.textContent = `🗺️ Unlockable Maps (${unlockedShopMaps}/${SHOP_MAPS.length})`;
  mapsTab.addEventListener('click', () => {
    activeShopTab = 'maps';
    renderShopModal(containerEl, store, onUpdate);
  });

  tabs.append(tanksTab, mapsTab);
  containerEl.appendChild(tabs);

  const grid = document.createElement('div');
  grid.className = 'shop-grid';

  if (activeShopTab === 'tanks') {
    for (const tank of TANK_TYPES) {
      const owned = store.ownedTanks.includes(tank.id);
      const equipped = store.equippedTankId === tank.id;
      const canAfford = store.coins >= tank.cost;

      const card = document.createElement('div');
      card.className = `shop-card-item ${equipped ? 'equipped' : ''}`;

      // Mini canvas preview of the actual tank
      const preview = document.createElement('canvas');
      preview.width = 160;
      preview.height = 72;
      preview.className = 'tank-preview-canvas';
      const pctx = preview.getContext('2d');
      drawTankSprite(
        pctx,
        { x: 76, y: 54, angle: 0, facing: 1, aim: { m: 0.45, b: 8, k: 1, dir: 1 }, tankTypeId: tank.id },
        tank,
        equipped
      );

      const header = document.createElement('div');
      header.className = 'shop-card-head';
      header.innerHTML = `<span class="shop-item-name">${tank.name}</span><span class="tier-pill">${tank.tier}</span>`;

      const desc = document.createElement('p');
      desc.className = 'shop-item-desc';
      desc.textContent = tank.description;

      const stats = document.createElement('div');
      stats.className = 'shop-stats';
      stats.innerHTML = `
        <span>❤️ ${tank.hp}</span>
        <span>⛽ ${tank.fuel}</span>
        <span>⚔️ ${Math.round(tank.damageMult * 100)}%</span>
        <span>💥 ${Math.round(tank.blastMult * 100)}%</span>
      `;

      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      if (equipped) {
        actionBtn.className = 'btn btn-small btn-green';
        actionBtn.textContent = '✓ Equipped';
        actionBtn.disabled = true;
      } else if (owned) {
        actionBtn.className = 'btn btn-small btn-cyan';
        actionBtn.textContent = 'Equip Tank';
        actionBtn.addEventListener('click', () => {
          store.equipTank(tank.id);
          onUpdate();
          renderShopModal(containerEl, store, onUpdate);
        });
      } else {
        actionBtn.className = 'btn btn-small btn-yellow';
        actionBtn.textContent = `🪙 Buy (${tank.cost})`;
        actionBtn.disabled = !canAfford;
        actionBtn.addEventListener('click', () => {
          const res = store.buyTank(tank.id);
          if (res.ok) {
            onUpdate();
            renderShopModal(containerEl, store, onUpdate);
          }
        });
      }

      card.append(preview, header, desc, stats, actionBtn);
      grid.appendChild(card);
    }
  } else {
    for (const mapDef of SHOP_MAPS) {
      const owned = store.hasMap(mapDef.id);
      const canAfford = store.coins >= mapDef.cost;

      const card = document.createElement('div');
      card.className = `shop-card-item map-shop-card ${owned ? 'equipped' : ''}`;

      const banner = document.createElement('div');
      banner.className = 'map-preview-banner';
      banner.style.background = mapDef.skyGrad;
      banner.innerHTML = `<span class="map-preview-icon">${mapDef.icon}</span>`;

      const header = document.createElement('div');
      header.className = 'shop-card-head';
      header.innerHTML = `<span class="shop-item-name">${mapDef.name}</span><span class="tier-pill">${owned ? 'Unlocked' : 'Map'}</span>`;

      const desc = document.createElement('p');
      desc.className = 'shop-item-desc';
      desc.textContent = mapDef.description;

      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      if (owned) {
        actionBtn.className = 'btn btn-small btn-green';
        actionBtn.textContent = '✓ Available in Lobby';
        actionBtn.disabled = true;
      } else {
        actionBtn.className = 'btn btn-small btn-yellow';
        actionBtn.textContent = `🪙 Unlock Map (${mapDef.cost})`;
        actionBtn.disabled = !canAfford;
        actionBtn.addEventListener('click', () => {
          const res = store.buyMap(mapDef.id);
          if (res.ok) {
            onUpdate();
            renderShopModal(containerEl, store, onUpdate);
          }
        });
      }

      card.append(banner, header, desc, actionBtn);
      grid.appendChild(card);
    }
  }

  containerEl.appendChild(grid);
}
