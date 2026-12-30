import { DurableObject } from 'cloudflare:workers';

const MAX_PLAYERS = 6;
const ROOM_CODE_RE = /^[A-Z0-9]{4,8}$/;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Upgrade',
};

/**
 * Durable Object managing WebSocket relay for a single Slope Tanks room.
 */
export class GameRoom extends DurableObject {
  /**
   * Handle incoming HTTP / WebSocket upgrade requests for this room.
   * @param {Request} request
   * @returns {Promise<Response>}
   */
  async fetch(request) {
    const upgrade = request.headers.get('Upgrade');
    if (upgrade !== 'websocket') {
      return new Response(
        JSON.stringify({
          ok: true,
          players: this.ctx.getWebSockets().length,
          maxPlayers: MAX_PLAYERS,
        }),
        {
          headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
        }
      );
    }

    const activeSockets = this.ctx.getWebSockets();
    if (activeSockets.length >= MAX_PLAYERS) {
      return new Response('Room is full (max 6 players)', {
        status: 429,
        headers: CORS_HEADERS,
      });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      id: crypto.randomUUID(),
      name: 'Player',
      joinedAt: Date.now(),
    });

    return new Response(null, { status: 101, webSocket: client });
  }

  /**
   * Broadcast incoming JSON action to all other peers in the room.
   * @param {WebSocket} ws
   * @param {string | ArrayBuffer} rawMessage
   */
  async webSocketMessage(ws, rawMessage) {
    if (typeof rawMessage !== 'string') return;

    let msg;
    try {
      msg = JSON.parse(rawMessage);
    } catch {
      return;
    }

    if (!msg || typeof msg.type !== 'string') return;

    const meta = ws.deserializeAttachment() || {};
    if (msg.type === 'join' && msg.senderName) {
      meta.name = String(msg.senderName).slice(0, 24);
      meta.id = msg.senderId || meta.id;
      ws.serializeAttachment(meta);
    }

    const outgoing = JSON.stringify(msg);
    for (const peer of this.ctx.getWebSockets()) {
      if (peer === ws) continue;
      try {
        peer.send(outgoing);
      } catch {
        // Ignore broken sockets; webSocketClose/Error will clean up.
      }
    }
  }

  /**
   * Notify remaining peers when a player disconnects.
   * @param {WebSocket} ws
   */
  async webSocketClose(ws) {
    this._notifyLeave(ws);
  }

  /**
   * Notify remaining peers on socket error.
   * @param {WebSocket} ws
   */
  async webSocketError(ws) {
    this._notifyLeave(ws);
  }

  /**
   * @param {WebSocket} ws
   */
  _notifyLeave(ws) {
    const meta = ws.deserializeAttachment();
    if (!meta) return;

    const payload = JSON.stringify({
      type: 'player_left',
      senderId: meta.id,
      senderName: meta.name,
      ts: Date.now(),
    });

    for (const peer of this.ctx.getWebSockets()) {
      if (peer === ws) continue;
      try {
        peer.send(payload);
      } catch {
        // Ignore send errors on closing peers.
      }
    }
  }
}

export default {
  /**
   * Route WebSocket connections to the room's Durable Object.
   * @param {Request} request
   * @param {{ GAME_ROOM: DurableObjectNamespace }} env
   * @returns {Promise<Response>}
   */
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    if (url.pathname === '/' || url.pathname === '/health') {
      return new Response(
        JSON.stringify({ ok: true, service: 'slope-tanks-relay' }),
        { headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } }
      );
    }

    const pathMatch = url.pathname.match(/^\/room\/([A-Za-z0-9]{4,8})\/?$/);
    const rawCode = pathMatch ? pathMatch[1] : url.searchParams.get('room');
    const roomCode = rawCode ? rawCode.toUpperCase() : '';

    if (!ROOM_CODE_RE.test(roomCode)) {
      return new Response('Invalid or missing room code', {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    const id = env.GAME_ROOM.idFromName(roomCode);
    const stub = env.GAME_ROOM.get(id);
    return stub.fetch(request);
  },
};
