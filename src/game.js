import {
  WORLD_WIDTH,
  WATER_Y,
  MAX_PLAYERS,
  MIN_PLAYERS,
  PLAYER_COLORS,
  DEFAULT_TURN_SECONDS,
  AIM_LIMITS,
  STARTER_BIOMES,
  SHOP_MAPS,
} from './constants.js';
import { Terrain, BIOME_DEFS } from './terrain.js';
import { Renderer } from './graphics.js';
import { AudioManager } from './audio.js';
import { formatEquation, getMuzzlePosition, sampleTrajectoryPreview } from './math-engine.js';
import {
  spawnWeaponProjectiles,
  stepProjectiles,
  stepTanksAndCrates,
  moveTank,
} from './physics.js';
import { computeBotTurn } from './ai.js';
import { TANK_TYPES, getTankType } from './tanks.js';
import { WEAPONS, getWeapon } from './weapons.js';
import { ProfileStore, renderShopModal, setShopTab } from './shop.js';
import { MultiplayerClient } from './multiplayer.js';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

const store = new ProfileStore();
const mp = new MultiplayerClient();
const audio = new AudioManager();

const els = {
  lobbyScreen: document.getElementById('lobby-screen'),
  battleScreen: document.getElementById('battle-screen'),
  lobbyCoins: document.getElementById('lobby-coins'),
  battleCoins: document.getElementById('battle-coins'),
  shopCoins: document.getElementById('shop-coins'),
  openShopBtn: document.getElementById('open-shop-btn'),
  closeShopBtn: document.getElementById('close-shop-btn'),
  shopModal: document.getElementById('shop-modal'),
  shopContent: document.getElementById('shop-content'),
  openHelpBtn: document.getElementById('open-help-btn'),
  battleHelpBtn: document.getElementById('battle-help-btn'),
  closeHelpBtn: document.getElementById('close-help-btn'),
  helpModal: document.getElementById('help-modal'),
  installBtn: document.getElementById('install-app-btn'),

  modeTabs: document.querySelectorAll('.mode-tab'),
  roomPanel: document.getElementById('room-panel'),
  mpPlayerName: document.getElementById('mp-player-name'),
  serverUrlField: document.getElementById('server-url-field'),
  mpServerUrl: document.getElementById('mp-server-url'),
  createRoomBtn: document.getElementById('create-room-btn'),
  joinCodeInput: document.getElementById('join-code-input'),
  joinRoomBtn: document.getElementById('join-room-btn'),
  roomStatus: document.getElementById('room-status'),

  addPlayerBtn: document.getElementById('add-player-btn'),
  removePlayerBtn: document.getElementById('remove-player-btn'),
  rosterList: document.getElementById('roster-list'),
  biomeSelector: document.getElementById('biome-selector'),
  aimAssistButtons: document.querySelectorAll('#aim-assist-selector .pill-btn'),
  timerButtons: document.querySelectorAll('#timer-selector .pill-btn'),
  windToggle: document.getElementById('wind-toggle'),
  startBattleBtn: document.getElementById('start-battle-btn'),

  canvas: document.getElementById('game-canvas'),
  turnIndicator: document.getElementById('turn-indicator'),
  timerBadge: document.getElementById('timer-badge'),
  windBadge: document.getElementById('wind-badge'),
  suddenDeathBadge: document.getElementById('sudden-death-badge'),
  statusBanner: document.getElementById('status-banner'),
  muteBtn: document.getElementById('mute-btn'),
  leaveBattleBtn: document.getElementById('leave-battle-btn'),

  equationDisplay: document.getElementById('equation-display'),
  dirLeftBtn: document.getElementById('dir-left-btn'),
  dirRightBtn: document.getElementById('dir-right-btn'),
  aimAssistSelect: document.getElementById('aim-assist-select'),

  mSlider: document.getElementById('m-slider'),
  mInput: document.getElementById('m-input'),
  mDec: document.getElementById('m-dec'),
  mInc: document.getElementById('m-inc'),

  bSlider: document.getElementById('b-slider'),
  bInput: document.getElementById('b-input'),
  bDec: document.getElementById('b-dec'),
  bInc: document.getElementById('b-inc'),

  kSlider: document.getElementById('k-slider'),
  kInput: document.getElementById('k-input'),
  kDec: document.getElementById('k-dec'),
  kInc: document.getElementById('k-inc'),

  moveLeftBtn: document.getElementById('move-left-btn'),
  moveRightBtn: document.getElementById('move-right-btn'),
  jumpPackBtn: document.getElementById('jump-pack-btn'),
  fuelBar: document.getElementById('fuel-bar'),
  fireBtn: document.getElementById('fire-btn'),
  weaponSelect: document.getElementById('weapon-select'),
  weaponInfo: document.getElementById('weapon-info'),

  victoryModal: document.getElementById('victory-modal'),
  victoryTitle: document.getElementById('victory-title'),
  victorySubtitle: document.getElementById('victory-subtitle'),
  victoryStats: document.getElementById('victory-stats'),
  victoryCoins: document.getElementById('victory-coins'),
  playAgainBtn: document.getElementById('play-again-btn'),
  victoryLobbyBtn: document.getElementById('victory-lobby-btn'),
};

const renderer = new Renderer(els.canvas);

/** Lobby configuration */
const lobby = {
  mode: 'local',
  biomeId: 'hills',
  aimAssist: 'rookie',
  turnSeconds: DEFAULT_TURN_SECONDS,
  windEnabled: true,
  roster: [
    { name: 'Player 1', role: 'human', tankTypeId: store.equippedTankId, clientId: mp.clientId },
    { name: 'Bot Alpha', role: 'bot-medium', tankTypeId: 'ranger', clientId: null },
  ],
};

/** Active match state */
let terrain = null;
let state = {
  phase: 'IDLE',
  biomeId: 'hills',
  seed: 12345,
  wind: 0,
  windEnabled: true,
  turnSeconds: DEFAULT_TURN_SECONDS,
  turnTimer: DEFAULT_TURN_SECONDS,
  tanks: [],
  activePlayerIndex: 0,
  showFullGuide: true,
  projectiles: [],
  lasers: [],
  crates: [],
  firePools: [],
  turnCount: 0,
  nextTurnDelay: 0,
  fireElapsed: 0,
  botPlan: null,
  matchStats: {
    hitsByTank: {},
    killsByTank: {},
    humanHits: 0,
    humanKills: 0,
    crateCoins: 0,
    victoryBonus: 0,
  },
};

const keysHeld = { left: false, right: false };
let deferredInstallPrompt = null;
let lastFrameTime = performance.now();
let lastAimSyncTs = 0;

/* -------------------------------------------------------------------------- */
/*                               PWA INSTALL                                  */
/* -------------------------------------------------------------------------- */
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  els.installBtn?.classList.remove('hidden');
});

els.installBtn?.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  els.installBtn.classList.add('hidden');
});

/* -------------------------------------------------------------------------- */
/*                              COINS & SHOP                                  */
/* -------------------------------------------------------------------------- */
function refreshCoinBadges() {
  const coins = String(store.coins);
  if (els.lobbyCoins) els.lobbyCoins.textContent = coins;
  if (els.battleCoins) els.battleCoins.textContent = coins;
  if (els.shopCoins) els.shopCoins.textContent = coins;
}

function openShop(initialTab = null) {
  audio.playClick();
  if (initialTab) setShopTab(initialTab);
  els.shopModal.classList.remove('hidden');
  renderShopModal(els.shopContent, store, () => {
    refreshCoinBadges();
    renderBiomes();
    // Sync P1 tank if equipped changed
    if (lobby.roster[0] && lobby.roster[0].role === 'human') {
      lobby.roster[0].tankTypeId = store.equippedTankId;
      renderRoster();
    }
  });
}

els.openShopBtn?.addEventListener('click', () => openShop());
els.closeShopBtn?.addEventListener('click', () => {
  audio.playClick();
  els.shopModal.classList.add('hidden');
});

function openHelp() {
  audio.playClick();
  els.helpModal?.classList.remove('hidden');
}

els.openHelpBtn?.addEventListener('click', openHelp);
els.battleHelpBtn?.addEventListener('click', openHelp);
els.closeHelpBtn?.addEventListener('click', () => {
  audio.playClick();
  els.helpModal?.classList.add('hidden');
});

/* -------------------------------------------------------------------------- */
/*                               LOBBY UI                                     */
/* -------------------------------------------------------------------------- */
function renderRoster() {
  if (!els.rosterList) return;
  els.rosterList.innerHTML = '';

  lobby.roster.forEach((slot, idx) => {
    const row = document.createElement('div');
    row.className = 'roster-row';

    const colorDot = document.createElement('span');
    colorDot.className = 'roster-color';
    colorDot.style.background = PLAYER_COLORS[idx % PLAYER_COLORS.length];

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.maxLength = 18;
    nameInput.value = slot.name;
    nameInput.className = 'roster-name';
    nameInput.addEventListener('input', () => {
      slot.name = nameInput.value.trim() || `Tank ${idx + 1}`;
      syncLobbyRoster();
    });

    const roleSelect = document.createElement('select');
    roleSelect.className = 'roster-role';
    const roles = [
      { value: 'human', label: 'Human' },
      { value: 'bot-easy', label: 'Bot (Easy)' },
      { value: 'bot-medium', label: 'Bot (Medium)' },
      { value: 'bot-hard', label: 'Bot (Hard)' },
    ];
    for (const r of roles) {
      const opt = document.createElement('option');
      opt.value = r.value;
      opt.textContent = r.label;
      if (slot.role === r.value) opt.selected = true;
      roleSelect.appendChild(opt);
    }
    roleSelect.addEventListener('change', () => {
      slot.role = roleSelect.value;
      syncLobbyRoster();
    });

    const tankSelect = document.createElement('select');
    tankSelect.className = 'roster-tank';
    const availableTanks = idx === 0 && slot.role === 'human'
      ? TANK_TYPES.filter((t) => store.ownedTanks.includes(t.id))
      : TANK_TYPES;

    for (const t of availableTanks) {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.name;
      if (slot.tankTypeId === t.id) opt.selected = true;
      tankSelect.appendChild(opt);
    }
    tankSelect.addEventListener('change', () => {
      slot.tankTypeId = tankSelect.value;
      if (idx === 0 && slot.role === 'human') {
        store.equipTank(slot.tankTypeId);
      }
      syncLobbyRoster();
    });

    row.append(colorDot, nameInput, roleSelect, tankSelect);
    els.rosterList.appendChild(row);
  });
}

function syncLobbyRoster() {
  if (lobby.mode !== 'local' && mp.connected && mp.isHost) {
    mp.sendAction('sync_roster', {
      roster: lobby.roster,
      biomeId: lobby.biomeId,
      turnSeconds: lobby.turnSeconds,
      windEnabled: lobby.windEnabled,
    });
  }
}

els.addPlayerBtn?.addEventListener('click', () => {
  if (lobby.roster.length >= MAX_PLAYERS) return;
  audio.playClick();
  const idx = lobby.roster.length + 1;
  lobby.roster.push({
    name: `Bot ${idx}`,
    role: 'bot-medium',
    tankTypeId: 'ranger',
    clientId: null,
  });
  renderRoster();
  syncLobbyRoster();
});

els.removePlayerBtn?.addEventListener('click', () => {
  if (lobby.roster.length <= MIN_PLAYERS) return;
  audio.playClick();
  lobby.roster.pop();
  renderRoster();
  syncLobbyRoster();
});

els.modeTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    audio.playClick();
    els.modeTabs.forEach((t) => {
      t.classList.remove('active');
      t.setAttribute('aria-selected', 'false');
    });
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');

    lobby.mode = tab.dataset.mode || 'local';
    if (lobby.mode === 'local') {
      els.roomPanel.classList.add('hidden');
      mp.disconnect();
    } else {
      els.roomPanel.classList.remove('hidden');
      els.serverUrlField.classList.toggle('hidden', lobby.mode !== 'online');
    }
  });
});

const BIOME_SWATCHES = {
  hills: 'linear-gradient(90deg, #4ade80, #38bdf8)',
  caves: 'linear-gradient(90deg, #a855f7, #334155)',
  canyon: 'linear-gradient(90deg, #f97316, #fdba74)',
  arctic: 'linear-gradient(90deg, #f8fafc, #38bdf8)',
  volcano: 'linear-gradient(90deg, #ef4444, #f97316)',
  cyber_city: 'linear-gradient(90deg, #22d3ee, #ec4899)',
  moon_base: 'linear-gradient(90deg, #cbd5e1, #38bdf8)',
  sky_islands: 'linear-gradient(90deg, #4ade80, #fef08a)',
};

const BIOME_ICONS = {
  hills: '🌲',
  caves: '🦇',
  canyon: '🏜️',
  arctic: '❄️',
  volcano: '🌋',
  cyber_city: '🌃',
  moon_base: '🌙',
  sky_islands: '☁️',
};

function renderBiomes() {
  if (!els.biomeSelector) return;
  els.biomeSelector.innerHTML = '';

  const allBiomeIds = [...STARTER_BIOMES, ...SHOP_MAPS.map((m) => m.id)];
  for (const id of allBiomeIds) {
    const def = BIOME_DEFS[id];
    const shopDef = SHOP_MAPS.find((m) => m.id === id);
    const unlocked = store.hasMap(id);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'biome-btn';
    btn.dataset.biome = id;
    btn.style.setProperty('--biome-swatch', BIOME_SWATCHES[id] || BIOME_SWATCHES.hills);

    if (!unlocked && shopDef) {
      btn.classList.add('locked');
      btn.innerHTML = `<span>${shopDef.icon} ${shopDef.name}</span><span class="biome-lock-tag">🔒 ${shopDef.cost}🪙 Shop</span>`;
      btn.addEventListener('click', () => openShop('maps'));
    } else {
      if (lobby.biomeId === id) btn.classList.add('active');
      const icon = BIOME_ICONS[id] || '🗺️';
      const label = def?.name || id;
      btn.innerHTML = `<span>${icon} ${label}</span>`;
      btn.addEventListener('click', () => {
        audio.playClick();
        lobby.biomeId = id;
        renderBiomes();
        syncLobbyRoster();
      });
    }

    els.biomeSelector.appendChild(btn);
  }
}

els.aimAssistButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.playClick();
    els.aimAssistButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    lobby.aimAssist = btn.dataset.assist || 'rookie';
  });
});

els.timerButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.playClick();
    els.timerButtons.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    lobby.turnSeconds = Number(btn.dataset.seconds) || 0;
    syncLobbyRoster();
  });
});

els.windToggle?.addEventListener('change', () => {
  lobby.windEnabled = Boolean(els.windToggle.checked);
  syncLobbyRoster();
});

els.createRoomBtn?.addEventListener('click', async () => {
  audio.playClick();
  try {
    const name = els.mpPlayerName.value.trim() || 'Host';
    const url = els.mpServerUrl.value.trim();
    const res = await mp.createRoom(lobby.mode, name, url);
    lobby.roster[0].name = name;
    lobby.roster[0].clientId = res.clientId;
    renderRoster();
    els.roomStatus.textContent = `Room ${res.roomCode} created (Host). Share code with friends!`;
  } catch (err) {
    els.roomStatus.textContent = `Error: ${err.message}`;
  }
});

els.joinRoomBtn?.addEventListener('click', async () => {
  audio.playClick();
  try {
    const name = els.mpPlayerName.value.trim() || 'Guest';
    const code = els.joinCodeInput.value.trim().toUpperCase();
    const url = els.mpServerUrl.value.trim();
    const res = await mp.joinRoom(lobby.mode, code, name, url);
    els.roomStatus.textContent = `Joined room ${res.roomCode}. Waiting for host to start...`;
  } catch (err) {
    els.roomStatus.textContent = `Error: ${err.message}`;
  }
});

/* -------------------------------------------------------------------------- */
/*                            MULTIPLAYER MESSAGES                            */
/* -------------------------------------------------------------------------- */
mp.onMessage((msg) => {
  const { type, payload, senderId, senderName } = msg;

  if (type === 'join' && mp.isHost) {
    const existing = lobby.roster.find((r) => r.clientId === senderId);
    if (!existing) {
      const botIdx = lobby.roster.findIndex((r) => r.role.startsWith('bot-'));
      if (botIdx !== -1) {
        lobby.roster[botIdx] = {
          name: senderName || `Player ${botIdx + 1}`,
          role: 'human',
          tankTypeId: 'ranger',
          clientId: senderId,
        };
      } else if (lobby.roster.length < MAX_PLAYERS) {
        lobby.roster.push({
          name: senderName || `Player ${lobby.roster.length + 1}`,
          role: 'human',
          tankTypeId: 'ranger',
          clientId: senderId,
        });
      }
      renderRoster();
    }
    syncLobbyRoster();
    els.roomStatus.textContent = `Room ${mp.roomCode}: ${senderName} joined!`;
    return;
  }

  if (type === 'request_state' && mp.isHost) {
    syncLobbyRoster();
    return;
  }

  if (type === 'sync_roster' && !mp.isHost && payload?.roster) {
    lobby.roster = payload.roster;
    lobby.biomeId = payload.biomeId || lobby.biomeId;
    lobby.turnSeconds = payload.turnSeconds ?? lobby.turnSeconds;
    lobby.windEnabled = payload.windEnabled ?? lobby.windEnabled;
    renderRoster();
    return;
  }

  if (type === 'start_match' && payload) {
    beginMatch(payload);
    return;
  }

  if (type === 'move_tank' && payload) {
    const tank = state.tanks.find((t) => t.id === payload.tankId);
    if (tank) {
      tank.x = payload.x;
      tank.y = payload.y;
      tank.angle = payload.angle;
      tank.fuel = payload.fuel;
      tank.facing = payload.facing;
    }
    return;
  }

  if (type === 'update_aim' && payload) {
    const tank = state.tanks.find((t) => t.id === payload.tankId);
    if (tank && payload.aim) {
      tank.aim = { ...payload.aim };
      tank.facing = payload.aim.dir || tank.facing;
      if (payload.weaponId) tank.selectedWeaponId = payload.weaponId;
      if (getActiveTank()?.id === tank.id) syncAimControlsFromTank(tank);
    }
    return;
  }

  if (type === 'jump_pack' && payload) {
    const tank = state.tanks.find((t) => t.id === payload.tankId);
    if (tank) triggerJumpPack(tank, true);
    return;
  }

  if (type === 'fire_shot' && payload) {
    const tank = state.tanks.find((t) => t.id === payload.tankId);
    if (tank) {
      if (payload.aim) tank.aim = { ...payload.aim };
      if (payload.weaponId) tank.selectedWeaponId = payload.weaponId;
      executeFire(tank, true);
    }
  }
});

/* -------------------------------------------------------------------------- */
/*                              MATCH SETUP                                   */
/* -------------------------------------------------------------------------- */
function createTankFromSlot(slot, idx, spawn) {
  const tankType = getTankType(slot.tankTypeId);
  const isBot = slot.role.startsWith('bot-');
  const difficulty = isBot ? slot.role.replace('bot-', '') : 'medium';
  const dir = spawn.x < WORLD_WIDTH / 2 ? 1 : -1;

  const ammo = {};
  for (const w of WEAPONS) {
    // Every tank starts each battle with unlimited Standard Shell + 1 of every special weapon!
    ammo[w.id] = w.unlimited ? Infinity : 1;
  }

  return {
    id: `tank_${idx}`,
    name: slot.name || `Player ${idx + 1}`,
    isBot,
    botDifficulty: difficulty,
    color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
    tankTypeId: tankType.id,
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    angle: 0,
    hp: tankType.hp,
    maxHp: tankType.hp,
    fuel: tankType.fuel,
    maxFuel: tankType.fuel,
    alive: true,
    facing: dir,
    chilled: false,
    jumpPackAvailable: true,
    recoil: 0,
    wheelPhase: 0,
    aim: { m: 1.0, b: 8.0, k: 1.0, dir },
    fireTicks: 0,
    selectedWeaponId: 'standard',
    ownerClientId: slot.clientId || null,
    ammo,
  };
}

function beginMatch(config = null) {
  const seed = config?.seed ?? Math.floor(Math.random() * 999999);
  const biomeId = config?.biomeId || lobby.biomeId;
  const roster = config?.roster || lobby.roster;
  const turnSeconds = config?.turnSeconds ?? lobby.turnSeconds;
  const windEnabled = config?.windEnabled ?? lobby.windEnabled;

  terrain = new Terrain(biomeId, seed);
  const spawns = terrain.findSpawnPoints(roster.length);

  state = {
    phase: 'AIMING',
    biomeId,
    seed,
    aimAssist: config?.aimAssist || lobby.aimAssist || 'rookie',
    waterY: WATER_Y,
    suddenDeath: false,
    wind: windEnabled ? Math.round((Math.random() - 0.5) * 80) : 0,
    windEnabled,
    turnSeconds,
    turnTimer: turnSeconds,
    tanks: roster.map((slot, i) => createTankFromSlot(slot, i, spawns[i])),
    activePlayerIndex: 0,
    showFullGuide: (config?.aimAssist || lobby.aimAssist || 'rookie') === 'rookie',
    projectiles: [],
    lasers: [],
    crates: [],
    firePools: [],
    turnCount: 1,
    nextTurnDelay: 0,
    fireElapsed: 0,
    botPlan: null,
    matchStats: {
      hitsByTank: {},
      killsByTank: {},
      humanHits: 0,
      humanKills: 0,
      crateCoins: 0,
      victoryBonus: 0,
    },
  };

  if (els.aimAssistSelect) els.aimAssistSelect.value = state.aimAssist;
  els.suddenDeathBadge?.classList.add('hidden');
  els.victoryModal.classList.add('hidden');
  els.lobbyScreen.classList.remove('active');
  els.lobbyScreen.classList.add('hidden');
  els.battleScreen.classList.remove('hidden');
  els.battleScreen.classList.add('active');

  onTurnEntered();
}

els.startBattleBtn?.addEventListener('click', () => {
  audio.playClick();
  const seed = Math.floor(Math.random() * 999999);
  const config = {
    seed,
    biomeId: lobby.biomeId,
    roster: lobby.roster,
    turnSeconds: lobby.turnSeconds,
    windEnabled: lobby.windEnabled,
  };
  if (lobby.mode !== 'local' && mp.connected && mp.isHost) {
    mp.sendAction('start_match', config);
  }
  beginMatch(config);
});

els.leaveBattleBtn?.addEventListener('click', () => {
  audio.playClick();
  returnToLobby();
});

els.playAgainBtn?.addEventListener('click', () => {
  audio.playClick();
  beginMatch();
});

els.victoryLobbyBtn?.addEventListener('click', () => {
  audio.playClick();
  returnToLobby();
});

function returnToLobby() {
  state.phase = 'IDLE';
  if (els.aimAssistSelect) els.aimAssistSelect.value = state.aimAssist;
  els.suddenDeathBadge?.classList.add('hidden');
  els.victoryModal.classList.add('hidden');
  els.battleScreen.classList.remove('active');
  els.battleScreen.classList.add('hidden');
  els.lobbyScreen.classList.remove('hidden');
  els.lobbyScreen.classList.add('active');
  refreshCoinBadges();
  renderRoster();
}

/* -------------------------------------------------------------------------- */
/*                           TURN & AIMING CONTROLS                           */
/* -------------------------------------------------------------------------- */
function getActiveTank() {
  return state.tanks[state.activePlayerIndex] || null;
}

function isLocalTurn(tank) {
  if (!tank || !tank.alive || tank.isBot) return false;
  if (lobby.mode === 'local') return true;
  if (!tank.ownerClientId) return mp.isHost;
  return tank.ownerClientId === mp.clientId;
}

function onTurnEntered() {
  const tank = getActiveTank();
  if (!tank) return;

  const tankType = getTankType(tank.tankTypeId);
  tank.fuel = tank.chilled ? Math.round(tankType.fuel * 0.5) : tankType.fuel;
  tank.maxFuel = tankType.fuel;
  tank.chilled = false;
  state.turnTimer = state.turnSeconds;
  state.botPlan = null;

  if (tank.fireTicks > 0) {
    tank.fireTicks -= 1;
    const burnDmg = 8;
    tank.hp = Math.max(0, tank.hp - burnDmg);
    renderer.spawnFloatingText(tank.x, tank.y - 28, `🔥 -${burnDmg}`, '#fb923c');
    if (tank.hp <= 0) {
      tank.alive = false;
      advanceTurn();
      return;
    }
  }

  audio.playTurn();
  syncAimControlsFromTank(tank);
  renderWeaponBar(tank);
  updateBattleHUD();

  if (tank.isBot && (lobby.mode === 'local' || mp.isHost)) {
    const plan = computeBotTurn(tank, state, terrain);
    state.botPlan = {
      active: true,
      elapsed: 0,
      duration: 0.9,
      moveDir: plan.moveDir,
      moveDuration: plan.moveDuration,
      weaponId: plan.weaponId,
      tauntPrefix: plan.tauntPrefix || 'Aiming:',
      startAim: { ...tank.aim },
      targetAim: { ...plan.targetAim },
      fired: false,
    };
    tank.selectedWeaponId = plan.weaponId;
    tank.speechBubble = `${plan.tauntPrefix || 'Aiming:'} ${formatEquation(tank.aim)}`;
    renderWeaponBar(tank);
  }
}

function syncAimControlsFromTank(tank) {
  if (!tank) return;
  const { m, b, k, dir } = tank.aim;

  els.mSlider.value = m;
  els.mInput.value = Number(m).toFixed(1);
  els.bSlider.value = b;
  els.bInput.value = Number(b).toFixed(1);
  els.kSlider.value = k;
  els.kInput.value = Number(k).toFixed(2);

  els.dirLeftBtn.classList.toggle('active', dir === -1);
  els.dirRightBtn.classList.toggle('active', dir === 1);
  els.equationDisplay.textContent = formatEquation(tank.aim);

  const fuelPct = tank.maxFuel > 0 ? clamp((tank.fuel / tank.maxFuel) * 100, 0, 100) : 0;
  els.fuelBar.style.width = `${fuelPct}%`;
}

function updateBattleHUD() {
  const tank = getActiveTank();
  if (tank) {
    els.turnIndicator.textContent = `Turn: ${tank.name}`;
    els.turnIndicator.style.borderColor = tank.color;
  }

  els.timerBadge.textContent = state.turnSeconds > 0
    ? `⏱️ ${Math.ceil(state.turnTimer)}s`
    : '⏱️ Off';

  const windDir = state.wind > 4 ? '→' : state.wind < -4 ? '←' : '•';
  els.windBadge.textContent = state.windEnabled
    ? `💨 Wind: ${windDir} ${Math.abs(Math.round(state.wind))}`
    : '💨 Wind: Off';

  if (state.phase === 'AIMING' && tank) {
    els.statusBanner.textContent = tank.isBot
      ? `🤖 ${tank.name}`
      : isLocalTurn(tank)
        ? `🎯 ${tank.name}'s Turn`
        : `⏳ ${tank.name}`;
  } else if (state.phase === 'FIRING') {
    els.statusBanner.textContent = '💥 Firing!';
  }

  const canControl = state.phase === 'AIMING' && isLocalTurn(tank);
  els.fireBtn.disabled = !canControl;
  els.moveLeftBtn.disabled = !canControl;
  els.moveRightBtn.disabled = !canControl;
  if (els.jumpPackBtn) {
    const hasPack = Boolean(tank?.jumpPackAvailable);
    els.jumpPackBtn.disabled = !canControl || !hasPack;
    els.jumpPackBtn.textContent = hasPack ? '🚀 Jump (1)' : '🚀 Used';
  }
}

function renderWeaponBar(tank) {
  if (!els.weaponSelect || !tank) return;
  els.weaponSelect.innerHTML = '';

  // Fallback to standard if current weapon is out of ammo
  const currentW = getWeapon(tank.selectedWeaponId);
  if (currentW && !currentW.unlimited && (tank.ammo?.[currentW.id] ?? 0) <= 0) {
    tank.selectedWeaponId = 'standard';
  }

  for (const w of WEAPONS) {
    const count = w.unlimited ? Infinity : (tank.ammo?.[w.id] ?? 0);
    const opt = document.createElement('option');
    opt.value = w.id;
    const countLabel = w.unlimited ? '∞' : `×${count}`;
    opt.textContent = `${w.icon} ${w.name} (${countLabel})`;
    if (!w.unlimited && count <= 0) opt.disabled = true;
    if (tank.selectedWeaponId === w.id) opt.selected = true;
    els.weaponSelect.appendChild(opt);
  }

  els.weaponSelect.disabled = !(state.phase === 'AIMING' && isLocalTurn(tank));

  if (els.weaponInfo) {
    const activeW = getWeapon(tank.selectedWeaponId);
    if (activeW) {
      const shortEffects = {
        standard: 'Classic shell',
        bouncer: 'Bounces ×3',
        cluster: 'Splits ×5',
        triple_volley: '3-shell spread',
        drill: 'Tunnels rock',
        napalm: 'Burning fire',
        quake: 'Heavy knockback',
        laser: 'Straight line',
        homing: 'Seeks target',
        nuke: 'Huge blast',
      };
      const tag = shortEffects[activeW.id] || activeW.name;
      els.weaponInfo.textContent = `${tag} • DMG ${activeW.damage}`;
    }
  }
}

els.weaponSelect?.addEventListener('change', () => {
  const tank = getActiveTank();
  if (!tank || !isLocalTurn(tank) || state.phase !== 'AIMING') return;
  audio.playClick();
  tank.selectedWeaponId = els.weaponSelect.value;
  renderWeaponBar(tank);
  broadcastAim(tank);
});

function broadcastAim(tank) {
  if (lobby.mode === 'local' || !mp.connected) return;
  const now = performance.now();
  if (now - lastAimSyncTs < 60) return;
  lastAimSyncTs = now;
  mp.sendAction('update_aim', {
    tankId: tank.id,
    aim: tank.aim,
    weaponId: tank.selectedWeaponId,
  });
}

function setAimParam(key, rawValue) {
  const tank = getActiveTank();
  if (!tank || state.phase !== 'AIMING' || !isLocalTurn(tank)) return;

  let val = Number(rawValue);
  if (!Number.isFinite(val)) return;

  if (key === 'm') val = clamp(Math.round(val * 10) / 10, AIM_LIMITS.mMin, AIM_LIMITS.mMax);
  if (key === 'b') val = clamp(Math.round(val * 2) / 2, AIM_LIMITS.bMin, AIM_LIMITS.bMax);
  if (key === 'k') val = clamp(Math.round(val * 20) / 20, AIM_LIMITS.kMin, AIM_LIMITS.kMax);

  tank.aim[key] = val;
  syncAimControlsFromTank(tank);
  broadcastAim(tank);
}

function bindSliderAndInput(slider, input, decBtn, incBtn, key, step) {
  slider?.addEventListener('input', () => setAimParam(key, slider.value));
  input?.addEventListener('change', () => setAimParam(key, input.value));
  decBtn?.addEventListener('click', () => {
    const tank = getActiveTank();
    if (tank) setAimParam(key, tank.aim[key] - step);
  });
  incBtn?.addEventListener('click', () => {
    const tank = getActiveTank();
    if (tank) setAimParam(key, tank.aim[key] + step);
  });
}

bindSliderAndInput(els.mSlider, els.mInput, els.mDec, els.mInc, 'm', AIM_LIMITS.mStep);
bindSliderAndInput(els.bSlider, els.bInput, els.bDec, els.bInc, 'b', AIM_LIMITS.bStep);
bindSliderAndInput(els.kSlider, els.kInput, els.kDec, els.kInc, 'k', AIM_LIMITS.kStep);

els.dirLeftBtn?.addEventListener('click', () => {
  const tank = getActiveTank();
  if (!tank || state.phase !== 'AIMING' || !isLocalTurn(tank)) return;
  audio.playClick();
  tank.aim.dir = -1;
  tank.facing = -1;
  syncAimControlsFromTank(tank);
  broadcastAim(tank);
});

els.dirRightBtn?.addEventListener('click', () => {
  const tank = getActiveTank();
  if (!tank || state.phase !== 'AIMING' || !isLocalTurn(tank)) return;
  audio.playClick();
  tank.aim.dir = 1;
  tank.facing = 1;
  syncAimControlsFromTank(tank);
  broadcastAim(tank);
});

els.aimAssistSelect?.addEventListener('change', () => {
  state.aimAssist = els.aimAssistSelect.value || 'rookie';
  state.showFullGuide = state.aimAssist === 'rookie';
});

els.muteBtn?.addEventListener('click', () => {
  const muted = audio.toggleMute();
  els.muteBtn.textContent = muted ? '🔇' : '🔊';
});

els.fireBtn?.addEventListener('click', () => {
  const tank = getActiveTank();
  if (!tank || state.phase !== 'AIMING' || !isLocalTurn(tank)) return;
  executeFire(tank, false);
});

/* Keyboard & hold-to-move */
window.addEventListener('keydown', (e) => {
  if (state.phase !== 'AIMING') return;
  if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;

  if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') keysHeld.left = true;
  if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') keysHeld.right = true;
  if (e.key === 'j' || e.key === 'J') {
    const tank = getActiveTank();
    if (tank && isLocalTurn(tank)) triggerJumpPack(tank, false);
  }
  if (e.code === 'Space') {
    e.preventDefault();
    const tank = getActiveTank();
    if (tank && isLocalTurn(tank)) executeFire(tank, false);
  }
});

window.addEventListener('keyup', (e) => {
  if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') keysHeld.left = false;
  if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') keysHeld.right = false;
});

function bindHoldMove(btn, dirKey) {
  const start = () => { keysHeld[dirKey] = true; };
  const stop = () => { keysHeld[dirKey] = false; };
  btn?.addEventListener('mousedown', start);
  btn?.addEventListener('touchstart', start, { passive: true });
  btn?.addEventListener('mouseup', stop);
  btn?.addEventListener('mouseleave', stop);
  btn?.addEventListener('touchend', stop);
}
bindHoldMove(els.moveLeftBtn, 'left');
bindHoldMove(els.moveRightBtn, 'right');

function triggerJumpPack(tank, fromRemote = false) {
  if (!tank || !tank.alive || state.phase !== 'AIMING' || !tank.jumpPackAvailable) return;
  tank.jumpPackAvailable = false;
  const dir = tank.aim?.dir || tank.facing || 1;
  tank.facing = dir;
  tank.y = Math.max(24, tank.y - 8);
  tank.vy = -345;
  tank.vx = dir * 155;

  renderer.spawnExplosion(tank.x, tank.y + 12, 22, '#38bdf8', 18);
  renderer.spawnDust(tank.x, tank.y + 14, 10);
  renderer.spawnFloatingText(tank.x, tank.y - 30, '🚀 JUMP PACK!', '#38bdf8');
  audio.playFire('homing');
  updateBattleHUD();

  if (!fromRemote && lobby.mode !== 'local' && mp.connected) {
    mp.sendAction('jump_pack', { tankId: tank.id });
  }
}

els.jumpPackBtn?.addEventListener('click', () => {
  const tank = getActiveTank();
  if (tank && isLocalTurn(tank)) triggerJumpPack(tank, false);
});

/* -------------------------------------------------------------------------- */
/*                              FIRING & PHYSICS                              */
/* -------------------------------------------------------------------------- */
function executeFire(tank, fromRemote = false) {
  if (!tank || !tank.alive || state.phase !== 'AIMING') return;

  const weapon = getWeapon(tank.selectedWeaponId) || getWeapon('standard');
  if (!weapon.unlimited) {
    const owned = tank.ammo?.[weapon.id] ?? 0;
    if (owned <= 0) {
      tank.selectedWeaponId = 'standard';
      renderWeaponBar(tank);
      return;
    }
    tank.ammo[weapon.id] = owned - 1;
  }

  if (!fromRemote && lobby.mode !== 'local' && mp.connected) {
    mp.sendAction('fire_shot', {
      tankId: tank.id,
      aim: tank.aim,
      weaponId: weapon.id,
    });
  }

  const tankType = getTankType(tank.tankTypeId);
  // Save previous-shot ghost arc for human players to iterate their y = mx + b next turn
  if (!tank.isBot) {
    const muzzle = getMuzzlePosition(tank);
    const wind = state.windEnabled ? state.wind : 0;
    const rawPts = sampleTrajectoryPreview(muzzle.x, muzzle.y, tank.aim, wind, tankType, weapon, 90);
    const clipped = [];
    for (let i = 0; i < rawPts.length; i++) {
      clipped.push(rawPts[i]);
      if (i > 1 && (rawPts[i].y >= state.waterY || terrain?.isSolid(rawPts[i].x, rawPts[i].y))) break;
    }
    tank.lastShot = {
      equation: formatEquation(tank.aim),
      points: clipped,
      weaponId: weapon.id,
    };
  }
  tank.speechBubble = '';

  const spawned = spawnWeaponProjectiles(tank, weapon, tankType);
  tank.recoil = 1.0;
  state.projectiles.push(...spawned);
  state.phase = 'FIRING';
  state.fireElapsed = 0;

  audio.playFire(weapon.id);
  updateBattleHUD();
}

const physicsCallbacks = {
  onExplosion(x, y, radius, color) {
    renderer.spawnExplosion(x, y, radius, color);
    renderer.triggerShake(Math.min(14, radius * 0.22));
    audio.playExplosion(radius);
  },
  onLaserBeam(x1, y1, x2, y2, color) {
    state.lasers.push({ x1, y1, x2, y2, color, life: 0.3, maxLife: 0.3 });
    audio.playLaser();
    renderer.triggerShake(6);
  },
  onBounce(x, y) {
    renderer.spawnDust(x, y, 6);
    audio.playBounce();
  },
  onDust(x, y) {
    renderer.spawnDust(x, y, 5);
  },
  onDamage(victim, dmg, attackerId, shotMeta = {}) {
    renderer.spawnFloatingText(victim.x, victim.y - 26, `-${dmg}`, '#f87171');
    const attacker = state.tanks.find((t) => t.id === attackerId);
    if (attacker && attacker.id !== victim.id && !attacker.isBot) {
      state.matchStats.humanHits += 1;
      const assistMult = state.aimAssist === 'pro' ? 1.5 : state.aimAssist === 'classic' ? 1.2 : 1.0;
      let bonus = Math.round(15 * assistMult);

      // Trick-shot math callouts!
      if (shotMeta.bouncesUsed >= 1) {
        bonus += Math.round(30 * assistMult);
        renderer.spawnFloatingText(victim.x, victim.y - 52, `📐 BANK SHOT! +${Math.round(30 * assistMult)}🪙`, '#4ade80');
      } else if (shotMeta.isLaser || shotMeta.weaponId === 'laser') {
        bonus += Math.round(30 * assistMult);
        renderer.spawnFloatingText(victim.x, victim.y - 52, `⚡ LINEAR SNIPE! +${Math.round(30 * assistMult)}🪙`, '#22d3ee');
      } else if (shotMeta.directHitDist !== undefined && shotMeta.directHitDist <= 26) {
        bonus += Math.round(25 * assistMult);
        renderer.spawnFloatingText(victim.x, victim.y - 52, `🎯 BULLSEYE! +${Math.round(25 * assistMult)}🪙`, '#facc15');
      } else if (shotMeta.distFromAttacker >= 650) {
        bonus += Math.round(20 * assistMult);
        renderer.spawnFloatingText(victim.x, victim.y - 52, `🚀 LONG SHOT! +${Math.round(20 * assistMult)}🪙`, '#c084fc');
      }

      store.addCoins(bonus);
      refreshCoinBadges();
    }
  },
  onKill(victim, attackerId) {
    renderer.spawnExplosion(victim.x, victim.y, 48, '#facc15', 34);
    audio.playExplosion(48);
    if (victim.y >= WATER_Y) audio.playSplash();
    const attacker = state.tanks.find((t) => t.id === attackerId);
    if (attacker && attacker.id !== victim.id) {
      // Grant +1 random special ammo for eliminating an opponent!
      const specialWeapons = WEAPONS.filter((w) => !w.unlimited);
      const bonusW = specialWeapons[Math.floor(Math.random() * specialWeapons.length)];
      if (bonusW) {
        attacker.ammo[bonusW.id] = (attacker.ammo[bonusW.id] || 0) + 1;
        renderer.spawnFloatingText(attacker.x, attacker.y - 40, `+1 ${bonusW.icon} ${bonusW.name}!`, '#38bdf8');
        if (getActiveTank()?.id === attacker.id) renderWeaponBar(attacker);
      }
      if (!attacker.isBot) {
        state.matchStats.humanKills += 1;
        store.addCoins(40);
        refreshCoinBadges();
      }
    }
  },
  onCoin(amount, x, y, collectorId) {
    const collector = state.tanks.find((t) => t.id === collectorId);
    if (collector && !collector.isBot) {
      state.matchStats.crateCoins += amount;
      store.addCoins(amount);
      refreshCoinBadges();
    }
    renderer.spawnFloatingText(x, y, `+${amount}🪙`, '#facc15');
    audio.playCoin();
  },
  onPickup(tank, crate) {
    const label = crate.kind === 'health'
      ? `+${crate.amount} HP`
      : crate.kind === 'ammo'
        ? `+${crate.amount} ${crate.weaponId || 'Ammo'}`
        : `+${crate.amount}🪙`;
    renderer.spawnFloatingText(tank.x, tank.y - 32, label, '#4ade80');
    audio.playCoin();
  },
};

function spawnSupplyCrate() {
  const x = 140 + Math.random() * (WORLD_WIDTH - 280);
  const roll = Math.random();
  const specialWeapons = WEAPONS.filter((w) => !w.unlimited);
  const randomWeapon = specialWeapons[Math.floor(Math.random() * specialWeapons.length)];

  const crate = roll < 0.5
    ? { id: `c_${Date.now()}`, x, y: 20, vy: 0, kind: 'ammo', amount: 2, weaponId: randomWeapon?.id || 'bouncer', landed: false, alive: true }
    : roll < 0.75
      ? { id: `c_${Date.now()}`, x, y: 20, vy: 0, kind: 'health', amount: 25, landed: false, alive: true }
      : { id: `c_${Date.now()}`, x, y: 20, vy: 0, kind: 'coins', amount: 30, landed: false, alive: true };

  state.crates.push(crate);
}

function advanceTurn() {
  const aliveTanks = state.tanks.filter((t) => t.alive);
  if (aliveTanks.length <= 1) {
    endMatch(aliveTanks[0] || null);
    return;
  }

  state.turnCount += 1;
  if (state.windEnabled) {
    state.wind = clamp(state.wind + Math.round((Math.random() - 0.5) * 30), -70, 70);
  }
  if (state.turnCount % 2 === 0) {
    spawnSupplyCrate();
  }

  // Worms-style Sudden Death after turn 14: water/lava rises every turn!
  if (state.turnCount >= 14) {
    state.suddenDeath = true;
    state.waterY = Math.max(400, state.waterY - 22);
    els.suddenDeathBadge?.classList.remove('hidden');
    renderer.spawnFloatingText(WORLD_WIDTH / 2, state.waterY - 24, '⚠️ SUDDEN DEATH: HAZARD RISING!', '#f43f5e');
  }

  // Advance to next alive tank
  let nextIdx = state.activePlayerIndex;
  for (let i = 0; i < state.tanks.length; i++) {
    nextIdx = (nextIdx + 1) % state.tanks.length;
    if (state.tanks[nextIdx].alive) break;
  }
  state.activePlayerIndex = nextIdx;
  state.phase = 'AIMING';
  onTurnEntered();
}

function endMatch(winner) {
  state.phase = 'GAME_OVER';
  audio.playVictory();

  const humanWon = Boolean(winner && !winner.isBot);
  if (humanWon) {
    state.matchStats.victoryBonus = 100;
    store.addCoins(100);
  }
  store.recordMatch(humanWon, state.matchStats.humanKills);
  refreshCoinBadges();

  els.victoryTitle.textContent = winner ? `🏆 ${winner.name} Wins!` : '💥 Draw!';
  els.victorySubtitle.textContent = winner
    ? `Survived ${state.turnCount} turns in the ${state.biomeId.toUpperCase()} arena.`
    : 'All tanks were destroyed!';

  const hitCoins = state.matchStats.humanHits * 15;
  const killCoins = state.matchStats.humanKills * 40;
  const totalCoins = hitCoins + killCoins + state.matchStats.crateCoins + state.matchStats.victoryBonus;

  els.victoryStats.innerHTML = `
    <div>Direct Hits: <strong>${state.matchStats.humanHits}</strong></div>
    <div>Eliminations: <strong>${state.matchStats.humanKills}</strong></div>
    <div>Turns Played: <strong>${state.turnCount}</strong></div>
  `;
  els.victoryCoins.innerHTML = `
    <div>Hits (+15 each): <strong>+${hitCoins} 🪙</strong></div>
    <div>Kills (+40 each): <strong>+${killCoins} 🪙</strong></div>
    <div>Crates &amp; Pickups: <strong>+${state.matchStats.crateCoins} 🪙</strong></div>
    <div>Victory Bonus: <strong>+${state.matchStats.victoryBonus} 🪙</strong></div>
    <div class="total-coins">Total Earned: <strong>+${totalCoins} 🪙</strong></div>
  `;

  els.victoryModal.classList.remove('hidden');
}

/* -------------------------------------------------------------------------- */
/*                                MAIN LOOP                                   */
/* -------------------------------------------------------------------------- */
function stepGame(dt) {
  if (state.phase === 'IDLE' || !terrain) return;

  // Decay laser visuals & tank barrel recoil
  for (const l of state.lasers) l.life -= dt;
  state.lasers = state.lasers.filter((l) => l.life > 0);
  for (const t of state.tanks) {
    if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 4.2);
  }

  const activeTank = getActiveTank();

  if (state.phase === 'AIMING' && activeTank) {
    if (state.turnSeconds > 0) {
      state.turnTimer = Math.max(0, state.turnTimer - dt);
      els.timerBadge.textContent = `⏱️ ${Math.ceil(state.turnTimer)}s`;
      if (state.turnTimer <= 0) {
        advanceTurn();
        return;
      }
    }

    // Human movement
    if (isLocalTurn(activeTank)) {
      const moveDir = (keysHeld.right ? 1 : 0) - (keysHeld.left ? 1 : 0);
      if (moveDir !== 0 && activeTank.fuel > 0) {
        moveTank(activeTank, terrain, moveDir, dt);
        syncAimControlsFromTank(activeTank);
        if (lobby.mode !== 'local' && mp.connected) {
          mp.sendAction('move_tank', {
            tankId: activeTank.id,
            x: activeTank.x,
            y: activeTank.y,
            angle: activeTank.angle,
            fuel: activeTank.fuel,
            facing: activeTank.facing,
          });
        }
      }
    }

    // Bot smooth aim & fire
    if (activeTank.isBot && state.botPlan && !state.botPlan.fired) {
      const plan = state.botPlan;
      plan.elapsed += dt;
      const t = clamp(plan.elapsed / plan.duration, 0, 1);
      const ease = t * (2 - t);

      if (plan.moveDir !== 0 && plan.elapsed < plan.moveDuration) {
        moveTank(activeTank, terrain, plan.moveDir, dt);
      }

      activeTank.aim = {
        m: plan.startAim.m + (plan.targetAim.m - plan.startAim.m) * ease,
        b: plan.startAim.b + (plan.targetAim.b - plan.startAim.b) * ease,
        k: plan.startAim.k + (plan.targetAim.k - plan.startAim.k) * ease,
        dir: plan.targetAim.dir,
      };
      activeTank.facing = plan.targetAim.dir;
      activeTank.speechBubble = `${plan.tauntPrefix || 'Aiming:'} ${formatEquation(activeTank.aim)}`;
      syncAimControlsFromTank(activeTank);

      if (t >= 1) {
        plan.fired = true;
        executeFire(activeTank, false);
      }
    }
  }

  if (state.phase === 'FIRING') {
    state.fireElapsed += dt;
    stepProjectiles(state, terrain, dt, physicsCallbacks);
    stepTanksAndCrates(state, terrain, dt, physicsCallbacks);

    const anyAliveProj = state.projectiles.some((p) => p.alive);
    const tanksMoving = state.tanks.some((t) => t.alive && Math.abs(t.vy) > 8);

    if ((!anyAliveProj && !tanksMoving) || state.fireElapsed > 12) {
      state.projectiles = [];
      state.phase = 'NEXT_TURN';
      state.nextTurnDelay = 0.55;
    }
  } else if (state.phase === 'NEXT_TURN') {
    stepTanksAndCrates(state, terrain, dt, physicsCallbacks);
    state.nextTurnDelay -= dt;
    if (state.nextTurnDelay <= 0) {
      advanceTurn();
    }
  } else {
    stepTanksAndCrates(state, terrain, dt, physicsCallbacks);
  }
}

function gameLoop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
  lastFrameTime = now;

  stepGame(dt);
  if (state.phase !== 'IDLE' && terrain) {
    renderer.render(state, terrain, dt);
  }

  requestAnimationFrame(gameLoop);
}

/* Initial boot */
refreshCoinBadges();
renderBiomes();
renderRoster();
requestAnimationFrame(gameLoop);
