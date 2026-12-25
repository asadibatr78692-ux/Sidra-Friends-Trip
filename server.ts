import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import crypto from 'crypto';
import type {
  BusState,
  BoatState,
  ChatMessage,
  ClientWsMessage,
  PlayerState,
  RoomSnapshot,
  ServerWsMessage,
  ZoneId,
} from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const VALID_ZONES: ZoneId[] = ['campus', 'edakkal', 'kuruva', 'chembra'];
const BUS_JOURNEY_MS = 14000;
const MAX_CHAT_HISTORY = 80;
const MAX_PLAYERS_PER_ROOM = 24;

interface ConnectedClient {
  id: string;
  socket: WebSocket;
  roomCode: string | null;
  alive: boolean;
}

interface Room {
  code: string;
  hostId: string;
  players: Map<string, PlayerState>;
  clients: Map<string, ConnectedClient>;
  bus: BusState;
  boat: BoatState;
  messages: ChatMessage[];
  sharedDiscoveries: Set<string>;
  busTimer: NodeJS.Timeout | null;
}

const rooms = new Map<string, Room>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[crypto.randomInt(chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function finiteNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function isZone(value: unknown): value is ZoneId {
  return typeof value === 'string' && VALID_ZONES.includes(value as ZoneId);
}

function sendJson(socket: WebSocket, msg: ServerWsMessage) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(msg));
  }
}

function broadcast(room: Room, msg: ServerWsMessage, excludeId?: string) {
  const payload = JSON.stringify(msg);
  for (const [id, client] of room.clients) {
    if (excludeId && id === excludeId) continue;
    if (client.socket.readyState === WebSocket.OPEN) {
      client.socket.send(payload);
    }
  }
}

function addSystemMessage(room: Room, text: string) {
  const msg: ChatMessage = {
    id: crypto.randomUUID(),
    senderId: 'system',
    senderName: 'Trip Guide',
    text,
    timestamp: Date.now(),
    system: true,
  };
  room.messages.push(msg);
  if (room.messages.length > MAX_CHAT_HISTORY) room.messages.shift();
  broadcast(room, { type: 'chat:message', message: msg });
}

function snapshotRoom(room: Room): RoomSnapshot {
  const bus: BusState = { ...room.bus };
  if (bus.travelling) {
    bus.progress = Math.min(1, (Date.now() - bus.startedAt) / bus.durationMs);
  }
  return {
    code: room.code,
    hostId: room.hostId,
    players: Array.from(room.players.values()),
    bus,
    boat: { ...room.boat },
    messages: [...room.messages],
    sharedDiscoveries: Array.from(room.sharedDiscoveries),
  };
}

function createInitialBus(): BusState {
  return {
    zone: 'campus',
    travelling: false,
    fromZone: 'campus',
    toZone: 'campus',
    progress: 0,
    startedAt: 0,
    durationMs: BUS_JOURNEY_MS,
    doorOpen: true,
    hornSeq: 0,
  };
}

function createInitialBoat(): BoatState {
  return {
    x: -14,
    z: 8,
    yaw: 0.4,
    driverId: null,
  };
}

function leaveCurrentRoom(client: ConnectedClient) {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  const leaving = room.players.get(client.id);
  room.players.delete(client.id);
  room.clients.delete(client.id);

  if (room.boat.driverId === client.id) {
    room.boat.driverId = null;
    broadcast(room, { type: 'boat:updated', boat: { ...room.boat } });
  }

  if (room.clients.size === 0) {
    if (room.busTimer) clearTimeout(room.busTimer);
    rooms.delete(room.code);
    return;
  }

  if (room.hostId === client.id) {
    const nextHost = room.clients.keys().next().value;
    if (nextHost) room.hostId = nextHost;
  }

  broadcast(room, { type: 'player:left', playerId: client.id, hostId: room.hostId });
  if (leaving) {
    addSystemMessage(room, `${leaving.name} left the trip room.`);
  }
}

function createPlayer(id: string, name: string, presetId: string, zone: ZoneId): PlayerState {
  const spawnMap: Record<ZoneId, { x: number; z: number; yaw: number }> = {
    campus: { x: 0, z: 18, yaw: Math.PI },
    edakkal: { x: 0, z: 32, yaw: Math.PI },
    kuruva: { x: -30, z: 10, yaw: Math.PI * 0.5 },
    chembra: { x: 0, z: 42, yaw: Math.PI },
  };
  const s = spawnMap[zone];
  return {
    id,
    name: sanitizeText(name, 20) || 'Student',
    presetId: sanitizeText(presetId, 24) || 'kurta-emerald',
    zone,
    x: s.x + (Math.random() - 0.5) * 4,
    y: 0,
    z: s.z + (Math.random() - 0.5) * 4,
    yaw: s.yaw,
    anim: 'idle',
    seatedInBus: false,
    seatIndex: 0,
    inBoat: false,
    updatedAt: Date.now(),
  };
}

function startBusJourney(room: Room, toZone: ZoneId) {
  if (room.bus.travelling || room.bus.zone === toZone) return;
  const fromZone = room.bus.zone;
  room.bus = {
    zone: fromZone,
    travelling: true,
    fromZone,
    toZone,
    progress: 0,
    startedAt: Date.now(),
    durationMs: BUS_JOURNEY_MS,
    doorOpen: false,
    hornSeq: room.bus.hornSeq + 1,
  };
  broadcast(room, { type: 'bus:updated', bus: { ...room.bus } });
  const labelMap: Record<ZoneId, string> = {
    campus: 'Darul Huda Islamic University',
    edakkal: 'Edakkal Caves',
    kuruva: 'Kuruva Islands',
    chembra: 'Chembra Peak',
  };
  addSystemMessage(room, `Tourist bus departed for ${labelMap[toZone]}. Enjoy the Wayanad ghat road scenery.`);

  if (room.busTimer) clearTimeout(room.busTimer);
  room.busTimer = setTimeout(() => {
    room.bus.travelling = false;
    room.bus.zone = toZone;
    room.bus.fromZone = toZone;
    room.bus.toZone = toZone;
    room.bus.progress = 1;
    room.bus.doorOpen = true;
    // Move seated players along with the bus
    for (const p of room.players.values()) {
      if (p.seatedInBus) {
        p.zone = toZone;
      }
    }
    broadcast(room, { type: 'bus:updated', bus: { ...room.bus } });
    addSystemMessage(room, `Arrived at ${labelMap[toZone]}. Step outside to explore.`);
  }, BUS_JOURNEY_MS);
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', activeRooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = sanitizeText(req.params.code, 10).toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false, message: `Room ${code} was not found.` });
      return;
    }
    res.json({
      exists: true,
      code: room.code,
      playerCount: room.players.size,
      maxPlayers: MAX_PLAYERS_PER_ROOM,
      zone: room.bus.zone,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (socket) => {
    const client: ConnectedClient = {
      id: crypto.randomUUID(),
      socket,
      roomCode: null,
      alive: true,
    };

    socket.on('pong', () => {
      client.alive = true;
    });

    socket.on('message', (raw) => {
      let msg: ClientWsMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientWsMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'ping') {
        sendJson(socket, { type: 'pong' });
        return;
      }

      if (msg.type === 'room:create') {
        leaveCurrentRoom(client);
        const code = generateRoomCode();
        const player = createPlayer(client.id, msg.name, msg.presetId, 'campus');
        const room: Room = {
          code,
          hostId: client.id,
          players: new Map([[client.id, player]]),
          clients: new Map([[client.id, client]]),
          bus: createInitialBus(),
          boat: createInitialBoat(),
          messages: [],
          sharedDiscoveries: new Set(),
          busTimer: null,
        };
        rooms.set(code, room);
        client.roomCode = code;
        addSystemMessage(room, `${player.name} created room ${code}. Share the code with classmates to join.`);
        sendJson(socket, { type: 'room:joined', selfId: client.id, snapshot: snapshotRoom(room) });
        return;
      }

      if (msg.type === 'room:join') {
        const code = sanitizeText(msg.code, 10).toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendJson(socket, { type: 'room:error', message: `No active trip room found with code "${code}".` });
          return;
        }
        if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
          sendJson(socket, { type: 'room:error', message: 'This trip room is currently full.' });
          return;
        }
        leaveCurrentRoom(client);
        const player = createPlayer(client.id, msg.name, msg.presetId, room.bus.zone);
        room.players.set(client.id, player);
        room.clients.set(client.id, client);
        client.roomCode = code;

        sendJson(socket, { type: 'room:joined', selfId: client.id, snapshot: snapshotRoom(room) });
        broadcast(room, { type: 'player:joined', player }, client.id);
        addSystemMessage(room, `${player.name} joined the trip.`);
        return;
      }

      if (msg.type === 'room:leave') {
        leaveCurrentRoom(client);
        return;
      }

      if (!client.roomCode) return;
      const room = rooms.get(client.roomCode);
      if (!room) return;
      const player = room.players.get(client.id);
      if (!player) return;

      switch (msg.type) {
        case 'player:update': {
          player.zone = isZone(msg.zone) ? msg.zone : player.zone;
          player.x = finiteNumber(msg.x, player.x, -260, 260);
          player.y = finiteNumber(msg.y, player.y, -20, 120);
          player.z = finiteNumber(msg.z, player.z, -260, 260);
          player.yaw = finiteNumber(msg.yaw, player.yaw, -Math.PI * 100, Math.PI * 100);
          player.anim =
            msg.anim === 'walk' || msg.anim === 'run' || msg.anim === 'jump' || msg.anim === 'sit'
              ? msg.anim
              : 'idle';
          player.seatedInBus = Boolean(msg.seatedInBus);
          player.seatIndex = Math.floor(finiteNumber(msg.seatIndex, 0, 0, 19));
          player.inBoat = Boolean(msg.inBoat);
          player.updatedAt = Date.now();
          broadcast(room, { type: 'player:updated', player }, client.id);
          break;
        }
        case 'chat:send': {
          const text = sanitizeText(msg.text, 240);
          if (!text) break;
          const chatMsg: ChatMessage = {
            id: crypto.randomUUID(),
            senderId: player.id,
            senderName: player.name,
            text,
            timestamp: Date.now(),
          };
          room.messages.push(chatMsg);
          if (room.messages.length > MAX_CHAT_HISTORY) room.messages.shift();
          broadcast(room, { type: 'chat:message', message: chatMsg });
          break;
        }
        case 'bus:travel': {
          if (isZone(msg.toZone)) {
            startBusJourney(room, msg.toZone);
          }
          break;
        }
        case 'bus:door': {
          if (!room.bus.travelling) {
            room.bus.doorOpen = Boolean(msg.open);
            broadcast(room, { type: 'bus:updated', bus: { ...room.bus } });
          }
          break;
        }
        case 'bus:horn': {
          room.bus.hornSeq += 1;
          broadcast(room, { type: 'bus:updated', bus: { ...room.bus } });
          break;
        }
        case 'boat:update': {
          room.boat.x = finiteNumber(msg.x, room.boat.x, -45, 45);
          room.boat.z = finiteNumber(msg.z, room.boat.z, -45, 45);
          room.boat.yaw = finiteNumber(msg.yaw, room.boat.yaw, -Math.PI * 100, Math.PI * 100);
          room.boat.driverId = msg.driving ? client.id : room.boat.driverId === client.id ? null : room.boat.driverId;
          broadcast(room, { type: 'boat:updated', boat: { ...room.boat } }, client.id);
          break;
        }
        case 'discovery:add': {
          const itemId = sanitizeText(msg.itemId, 60);
          const label = sanitizeText(msg.label, 80);
          if (!itemId) break;
          if (!room.sharedDiscoveries.has(itemId)) {
            room.sharedDiscoveries.add(itemId);
            broadcast(room, {
              type: 'discovery:added',
              itemId,
              byName: player.name,
              label,
            });
            if (label) {
              addSystemMessage(room, `${player.name} discovered: ${label}`);
            }
          }
          break;
        }
      }
    });

    socket.on('close', () => {
      leaveCurrentRoom(client);
    });
    socket.on('error', () => {
      leaveCurrentRoom(client);
    });
  });

  // Periodic heartbeat to prune dead sockets
  const heartbeat = setInterval(() => {
    for (const room of rooms.values()) {
      for (const client of Array.from(room.clients.values())) {
        if (!client.alive) {
          client.socket.terminate();
          leaveCurrentRoom(client);
          continue;
        }
        client.alive = false;
        client.socket.ping();
      }
    }
  }, 30000);
  wss.on('close', () => clearInterval(heartbeat));

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Darul Huda – Wayanad Explorer server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
