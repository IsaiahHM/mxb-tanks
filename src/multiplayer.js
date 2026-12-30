const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generate a 5-character room code without ambiguous characters.
 * @returns {string}
 */
function generateRoomCode() {
  let code = '';
  for (let i = 0; i < 5; i += 1) {
    code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return code;
}

/**
 * Generate a short unique client identifier.
 * @returns {string}
 */
function generateClientId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().slice(0, 8);
  }
  return Math.random().toString(36).slice(2, 10);
}

/**
 * Normalize an online server base URL into a WebSocket room URL.
 * @param {string} serverUrl
 * @param {string} roomCode
 * @returns {string}
 */
function buildWebSocketUrl(serverUrl, roomCode) {
  const cleaned = (serverUrl || '').trim().replace(/\/+$/, '');
  if (!cleaned) {
    throw new Error('Server URL is required for online multiplayer.');
  }
  const wsBase = cleaned.replace(/^http(s?):\/\//i, 'ws$1://');
  return `${wsBase}/room/${encodeURIComponent(roomCode)}`;
}

/**
 * Handles local, same-browser BroadcastChannel, and online WebSocket multiplayer.
 */
export class MultiplayerClient {
  constructor() {
    /** @type {'local'|'broadcast'|'online'} */
    this.mode = 'local';
    this.roomCode = '';
    this.playerName = 'Commander';
    this.clientId = generateClientId();
    this.isHost = false;
    this.connected = false;

    /** @type {BroadcastChannel|null} */
    this._channel = null;
    /** @type {WebSocket|null} */
    this._socket = null;
    /** @type {Set<Function>} */
    this._handlers = new Set();
  }

  /**
   * Create a new room as host.
   * @param {'local'|'broadcast'|'online'} mode
   * @param {string} playerName
   * @param {string} [serverUrl]
   * @returns {Promise<{ roomCode: string, clientId: string, isHost: boolean }>}
   */
  async createRoom(mode, playerName, serverUrl = '') {
    this.disconnect();
    this.mode = mode || 'local';
    this.playerName = (playerName || 'Host').trim().slice(0, 24) || 'Host';
    this.isHost = true;
    this.roomCode = generateRoomCode();

    if (this.mode === 'local') {
      this.connected = true;
      return { roomCode: this.roomCode, clientId: this.clientId, isHost: true };
    }

    await this._connectTransport(serverUrl);
    this.sendAction('join', {
      playerName: this.playerName,
      isHost: true,
    });

    return { roomCode: this.roomCode, clientId: this.clientId, isHost: true };
  }

  /**
   * Join an existing room by room code.
   * @param {'local'|'broadcast'|'online'} mode
   * @param {string} roomCode
   * @param {string} playerName
   * @param {string} [serverUrl]
   * @returns {Promise<{ roomCode: string, clientId: string, isHost: boolean }>}
   */
  async joinRoom(mode, roomCode, playerName, serverUrl = '') {
    this.disconnect();
    const normalized = (roomCode || '').trim().toUpperCase();
    if (!normalized) {
      throw new Error('Room code is required.');
    }

    this.mode = mode || 'broadcast';
    this.roomCode = normalized;
    this.playerName = (playerName || 'Guest').trim().slice(0, 24) || 'Guest';
    this.isHost = false;

    if (this.mode === 'local') {
      this.connected = true;
      return { roomCode: this.roomCode, clientId: this.clientId, isHost: false };
    }

    await this._connectTransport(serverUrl);
    this.sendAction('join', {
      playerName: this.playerName,
      isHost: false,
    });
    this.sendAction('request_state', {});

    return { roomCode: this.roomCode, clientId: this.clientId, isHost: false };
  }

  /**
   * Send a game action to peers in the room.
   * @param {'start_match'|'move_tank'|'update_aim'|'fire_shot'|'sync_roster'|'state_sync'|'join'|'request_state'} type
   * @param {Record<string, any>} [payload]
   */
  sendAction(type, payload = {}) {
    if (this.mode === 'local') return;

    const message = {
      type,
      payload,
      senderId: this.clientId,
      senderName: this.playerName,
      roomCode: this.roomCode,
      ts: Date.now(),
    };

    if (this.mode === 'broadcast' && this._channel) {
      this._channel.postMessage(message);
      return;
    }

    if (this.mode === 'online' && this._socket && this._socket.readyState === WebSocket.OPEN) {
      this._socket.send(JSON.stringify(message));
    }
  }

  /**
   * Register a listener for incoming peer messages.
   * @param {(msg: { type: string, payload: any, senderId: string, senderName: string }) => void} handler
   * @returns {() => void} Unsubscribe callback
   */
  onMessage(handler) {
    this._handlers.add(handler);
    return () => {
      this._handlers.delete(handler);
    };
  }

  /**
   * Disconnect active channel or WebSocket.
   */
  disconnect() {
    this.connected = false;
    if (this._channel) {
      this._channel.close();
      this._channel = null;
    }
    if (this._socket) {
      this._socket.close();
      this._socket = null;
    }
  }

  /**
   * @param {string} serverUrl
   * @returns {Promise<void>}
   */
  async _connectTransport(serverUrl) {
    if (this.mode === 'broadcast') {
      if (typeof BroadcastChannel === 'undefined') {
        throw new Error('BroadcastChannel is not supported in this browser.');
      }
      this._channel = new BroadcastChannel(`slope_tanks_room_${this.roomCode}`);
      this._channel.onmessage = (event) => {
        const msg = event.data;
        if (!msg || msg.senderId === this.clientId) return;
        this._emit(msg);
      };
      this.connected = true;
      return;
    }

    if (this.mode === 'online') {
      const wsUrl = buildWebSocketUrl(serverUrl, this.roomCode);
      await new Promise((resolve, reject) => {
        const ws = new WebSocket(wsUrl);
        let settled = false;

        ws.onopen = () => {
          settled = true;
          this._socket = ws;
          this.connected = true;
          resolve();
        };

        ws.onerror = () => {
          if (!settled) {
            settled = true;
            reject(new Error(`Unable to connect to ${wsUrl}`));
          }
        };

        ws.onclose = () => {
          this.connected = false;
          this._emit({ type: 'disconnected', payload: {}, senderId: 'system', senderName: 'System' });
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (!msg || msg.senderId === this.clientId) return;
            this._emit(msg);
          } catch {
            // Ignore malformed JSON messages.
          }
        };
      });
    }
  }

  /**
   * @param {any} msg
   */
  _emit(msg) {
    for (const handler of this._handlers) {
      try {
        handler(msg);
      } catch (err) {
        console.error('Multiplayer handler error:', err);
      }
    }
  }
}
