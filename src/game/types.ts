export type ZoneId = 'campus' | 'edakkal' | 'kuruva' | 'chembra';

export type WeatherId = 'morning' | 'golden' | 'mist' | 'rain';

export type GraphicsQuality = 'high' | 'balanced' | 'mobile';

export type CameraMode = 'third' | 'first';

export type AnimState = 'idle' | 'walk' | 'run' | 'jump' | 'sit';

export interface CharacterPreset {
  id: string;
  name: string;
  role: string;
  topColor: string;
  bottomColor: string;
  accentColor: string;
  skinColor: string;
  hairColor: string;
  capStyle: 'none' | 'kufi' | 'trek';
  backpackColor: string;
}

export interface PlayerState {
  id: string;
  name: string;
  presetId: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  anim: AnimState;
  seatedInBus: boolean;
  seatIndex: number;
  inBoat: boolean;
  updatedAt: number;
}

export interface BusState {
  zone: ZoneId;
  travelling: boolean;
  fromZone: ZoneId;
  toZone: ZoneId;
  progress: number; // 0..1 along ghat road journey
  startedAt: number;
  durationMs: number;
  doorOpen: boolean;
  hornSeq: number;
}

export interface BoatState {
  x: number;
  z: number;
  yaw: number;
  driverId: string | null;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface RoomSnapshot {
  code: string;
  hostId: string;
  players: PlayerState[];
  bus: BusState;
  boat: BoatState;
  messages: ChatMessage[];
  sharedDiscoveries: string[];
}

export interface DestinationInfo {
  id: ZoneId;
  title: string;
  shortTitle: string;
  region: string;
  elevation: string;
  summary: string;
  spawn: { x: number; z: number; yaw: number };
  busPosition: { x: number; z: number; yaw: number };
  mapRadius: number;
}

export interface PlaqueInfo {
  id: string;
  zone: ZoneId;
  x: number;
  z: number;
  title: string;
  subtitle: string;
  body: string;
  fact: string;
}

export interface RelicInfo {
  id: string;
  zone: ZoneId;
  x: number;
  z: number;
  title: string;
  description: string;
  color: string;
}

export interface MissionItem {
  id: string;
  zone: ZoneId | 'any';
  title: string;
  description: string;
  category: 'explore' | 'activity' | 'relic' | 'fact' | 'photo';
}

export interface BadgeInfo {
  id: string;
  title: string;
  description: string;
  requirementIds: string[];
}

export interface CapturedPhoto {
  id: string;
  zone: ZoneId;
  zoneTitle: string;
  dataUrl: string;
  timestamp: number;
  playersPresent: string[];
}

export interface GameSettings {
  quality: GraphicsQuality;
  soundEnabled: boolean;
  sensitivity: number; // 0.4..2.0
  weather: WeatherId;
  showTouchControls: 'auto' | 'on' | 'off';
}

export interface InteractPrompt {
  id: string;
  label: string;
  actionType: 'bus_board' | 'bus_exit' | 'bus_travel' | 'plaque' | 'relic' | 'boat_board' | 'boat_exit' | 'photo_spot';
  targetId?: string;
}

export interface HudSnapshot {
  zone: ZoneId;
  cameraMode: CameraMode;
  stamina: number;
  seatedInBus: boolean;
  busTravelling: boolean;
  busFromZone: ZoneId;
  busToZone: ZoneId;
  busProgress: number;
  busDoorOpen: boolean;
  inBoat: boolean;
  interactPrompt: InteractPrompt | null;
  playerPos: { x: number; y: number; z: number; yaw: number };
  boatPos: { x: number; z: number; yaw: number };
  otherPlayers: PlayerState[];
}

// Client -> Server WebSocket messages
export type ClientWsMessage =
  | { type: 'room:create'; name: string; presetId: string }
  | { type: 'room:join'; code: string; name: string; presetId: string }
  | { type: 'room:leave' }
  | {
      type: 'player:update';
      zone: ZoneId;
      x: number;
      y: number;
      z: number;
      yaw: number;
      anim: AnimState;
      seatedInBus: boolean;
      seatIndex: number;
      inBoat: boolean;
    }
  | { type: 'chat:send'; text: string }
  | { type: 'bus:travel'; toZone: ZoneId }
  | { type: 'bus:door'; open: boolean }
  | { type: 'bus:horn' }
  | { type: 'boat:update'; x: number; z: number; yaw: number; driving: boolean }
  | { type: 'discovery:add'; itemId: string; label: string }
  | { type: 'ping' };

// Server -> Client WebSocket messages
export type ServerWsMessage =
  | { type: 'room:joined'; selfId: string; snapshot: RoomSnapshot }
  | { type: 'room:error'; message: string }
  | { type: 'player:joined'; player: PlayerState }
  | { type: 'player:updated'; player: PlayerState }
  | { type: 'player:left'; playerId: string; hostId: string }
  | { type: 'chat:message'; message: ChatMessage }
  | { type: 'bus:updated'; bus: BusState }
  | { type: 'boat:updated'; boat: BoatState }
  | { type: 'discovery:added'; itemId: string; byName: string; label: string }
  | { type: 'pong' };
