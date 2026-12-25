import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Bus,
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  Home,
  MessageSquare,
  Settings as SettingsIcon,
  Users,
} from 'lucide-react';
import { WayanadGameEngine } from './game/engine';
import { MultiplayerClient } from './game/multiplayer';
import type {
  CapturedPhoto,
  ChatMessage,
  GameSettings,
  HudSnapshot,
  InteractPrompt,
  PlaqueInfo,
  PlayerState,
  ServerWsMessage,
  ZoneId,
} from './game/types';
import {
  CHARACTER_PRESETS,
  DESTINATIONS,
  MISSIONS,
  PLAQUES,
  RELICS,
} from './game/worldData';
import { MiniMap } from './components/MiniMap';
import { TouchControls } from './components/TouchControls';
import {
  AboutModal,
  CharacterModal,
  ChatDrawer,
  JournalModal,
  MultiplayerModal,
  PlaqueModal,
  SettingsModal,
  TravelModal,
} from './components/Overlays';

type ActiveModal =
  | null
  | 'character'
  | 'settings'
  | 'multiplayer_create'
  | 'multiplayer_join'
  | 'about'
  | 'travel'
  | 'journal';

const DEFAULT_SETTINGS: GameSettings = {
  quality: typeof window !== 'undefined' && window.innerWidth < 768 ? 'mobile' : 'high',
  soundEnabled: true,
  sensitivity: 1.0,
  weather: 'morning',
  showTouchControls: 'auto',
};

const INITIAL_HUD: HudSnapshot = {
  zone: 'campus',
  cameraMode: 'third',
  stamina: 100,
  seatedInBus: false,
  busTravelling: false,
  busFromZone: 'campus',
  busToZone: 'campus',
  busProgress: 0,
  busDoorOpen: true,
  inBoat: false,
  interactPrompt: null,
  playerPos: { x: 0, y: 0, z: 18, yaw: Math.PI },
  boatPos: { x: -14, z: 8, yaw: 0.4 },
  otherPlayers: [],
};

function loadSaved<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<WayanadGameEngine | null>(null);
  const mpRef = useRef<MultiplayerClient | null>(null);
  const selfIdRef = useRef<string | null>(null);
  const playersMapRef = useRef<Map<string, PlayerState>>(new Map());

  const [engineReady, setEngineReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [inMenu, setInMenu] = useState(true);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [activePlaque, setActivePlaque] = useState<PlaqueInfo | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);

  const [playerName, setPlayerName] = useState(() => loadSaved('dh_name', 'Scholar'));
  const [presetId, setPresetId] = useState(() => loadSaved('dh_preset', CHARACTER_PRESETS[0].id));
  const [settings, setSettings] = useState<GameSettings>(() =>
    loadSaved('dh_settings', DEFAULT_SETTINGS)
  );
  const [collectedRelics, setCollectedRelics] = useState<string[]>(() =>
    loadSaved('dh_relics', [])
  );
  const [readPlaques, setReadPlaques] = useState<string[]>(() => loadSaved('dh_plaques', []));
  const [completedMissions, setCompletedMissions] = useState<string[]>(() =>
    loadSaved('dh_missions', [])
  );
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [roomPlayers, setRoomPlayers] = useState<PlayerState[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [mpError, setMpError] = useState<string | null>(null);
  const [mpLoading, setMpLoading] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const markMission = useCallback(
    (missionId: string, label: string) => {
      setCompletedMissions((prev) => {
        if (prev.includes(missionId)) return prev;
        const next = [...prev, missionId];
        localStorage.setItem('dh_missions', JSON.stringify(next));
        engineRef.current?.setCompletedMissions(next);
        engineRef.current?.playChime();
        showToast(`Milestone unlocked: ${label}`);
        mpRef.current?.send({ type: 'discovery:add', itemId: missionId, label });
        return next;
      });
    },
    [showToast]
  );

  const handleTakePhoto = useCallback(() => {
    if (!engineRef.current) return;
    const dataUrl = engineRef.current.captureGroupPhoto();
    const presentNames = [
      playerName,
      ...roomPlayers
        .filter((p) => p.id !== selfIdRef.current && p.zone === hud.zone)
        .map((p) => p.name),
    ];
    const shot: CapturedPhoto = {
      id: `${Date.now()}`,
      zone: hud.zone,
      zoneTitle: DESTINATIONS[hud.zone].title,
      dataUrl,
      timestamp: Date.now(),
      playersPresent: presentNames,
    };
    setPhotos((prev) => [shot, ...prev].slice(0, 12));
    markMission('take-photo', 'Captured a Virtual Class Photo');
    showToast('Photo saved to Trip Journal & Memories');
  }, [hud.zone, markMission, playerName, roomPlayers, showToast]);

  const handleInteract = useCallback(
    (prompt: InteractPrompt) => {
      const engine = engineRef.current;
      if (!engine) return;
      switch (prompt.actionType) {
        case 'bus_board': {
          const seatIdx = Math.max(0, roomPlayers.findIndex((p) => p.id === selfIdRef.current));
          engine.boardBus(seatIdx);
          setActiveModal('travel');
          break;
        }
        case 'bus_exit':
          engine.exitBus();
          break;
        case 'bus_travel':
          setActiveModal('travel');
          break;
        case 'boat_board':
          engine.boardBoat();
          showToast('Use W/A/S/D or joystick to paddle across the Kabini River');
          break;
        case 'boat_exit':
          engine.exitBoat();
          break;
        case 'plaque': {
          const pl = PLAQUES.find((p) => p.id === prompt.targetId);
          if (!pl) break;
          setActivePlaque(pl);
          setReadPlaques((prev) => {
            if (prev.includes(pl.id)) return prev;
            const next = [...prev, pl.id];
            localStorage.setItem('dh_plaques', JSON.stringify(next));
            if (next.length >= 3) {
              markMission('read-3-facts', 'Discovered 3 Wayanad Facts');
            }
            return next;
          });
          break;
        }
        case 'relic': {
          const r = RELICS.find((x) => x.id === prompt.targetId);
          if (!r) break;
          setCollectedRelics((prev) => {
            if (prev.includes(r.id)) return prev;
            const next = [...prev, r.id];
            localStorage.setItem('dh_relics', JSON.stringify(next));
            engine.setCollectedRelics(next);
            markMission(r.id, `Found ${r.title}`);
            return next;
          });
          break;
        }
        case 'photo_spot':
          handleTakePhoto();
          break;
      }
    },
    [handleTakePhoto, markMission, roomPlayers, showToast]
  );

  // Refs to keep callbacks fresh inside WebGL engine without tearing down canvas
  const interactCbRef = useRef(handleInteract);
  interactCbRef.current = handleInteract;
  const missionCbRef = useRef(markMission);
  missionCbRef.current = markMission;

  // Mount Three.js engine once
  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new WayanadGameEngine(mountRef.current, settings, {
      onHudUpdate: (snap) => setHud(snap),
      onInteract: (prompt) => interactCbRef.current(prompt),
      onMissionComplete: (id, label) => missionCbRef.current(id, label),
      onLocalPlayerEmit: (payload) => {
        mpRef.current?.send({ type: 'player:update', ...payload });
      },
      onBoatEmit: (payload) => {
        mpRef.current?.send({ type: 'boat:update', ...payload });
      },
      onReady: () => setEngineReady(true),
      onContextLost: (lost) => setContextLost(lost),
    });
    engine.setPlayerIdentity(playerName, presetId);
    engine.setCollectedRelics(collectedRelics);
    engine.setCompletedMissions(completedMissions);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mount Multiplayer WebSocket client once
  useEffect(() => {
    const syncList = () => {
      const list = Array.from(playersMapRef.current.values());
      setRoomPlayers(list);
      engineRef.current?.syncRemotePlayers(list, selfIdRef.current);
    };

    const mp = new MultiplayerClient(
      (msg: ServerWsMessage) => {
        switch (msg.type) {
          case 'room:joined': {
            selfIdRef.current = msg.selfId;
            setRoomCode(msg.snapshot.code);
            setMessages(msg.snapshot.messages);
            setMpError(null);
            setMpLoading(false);
            playersMapRef.current.clear();
            msg.snapshot.players.forEach((p) => playersMapRef.current.set(p.id, p));
            syncList();
            engineRef.current?.applyBusState(msg.snapshot.bus);
            engineRef.current?.applyBoatState(msg.snapshot.boat);
            engineRef.current?.spawnInZone(msg.snapshot.bus.zone);
            engineRef.current?.setMenuMode(false);
            setInMenu(false);
            setActiveModal(null);
            showToast(`Joined trip room ${msg.snapshot.code}`);
            break;
          }
          case 'room:error': {
            setMpLoading(false);
            setMpError(msg.message);
            break;
          }
          case 'player:joined': {
            playersMapRef.current.set(msg.player.id, msg.player);
            syncList();
            break;
          }
          case 'player:updated': {
            playersMapRef.current.set(msg.player.id, msg.player);
            syncList();
            break;
          }
          case 'player:left': {
            playersMapRef.current.delete(msg.playerId);
            syncList();
            break;
          }
          case 'chat:message': {
            setMessages((prev) => [...prev.slice(-79), msg.message]);
            break;
          }
          case 'bus:updated': {
            engineRef.current?.applyBusState(msg.bus);
            break;
          }
          case 'boat:updated': {
            engineRef.current?.applyBoatState(msg.boat);
            break;
          }
          case 'discovery:added': {
            if (msg.label) {
              showToast(`${msg.byName} discovered: ${msg.label}`);
            }
            break;
          }
        }
      },
      () => {}
    );
    mpRef.current = mp;

    // Auto-open Join modal if URL includes ?room=CODE
    const params = new URLSearchParams(window.location.search);
    if (params.get('room')) {
      setActiveModal('multiplayer_join');
    }

    return () => {
      mp.disconnect();
      mpRef.current = null;
    };
  }, [showToast]);

  const handleSaveCharacter = (name: string, preset: string) => {
    setPlayerName(name);
    setPresetId(preset);
    localStorage.setItem('dh_name', JSON.stringify(name));
    localStorage.setItem('dh_preset', JSON.stringify(preset));
    engineRef.current?.setPlayerIdentity(name, preset);
    showToast(`Ready as ${name}`);
  };

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    localStorage.setItem('dh_settings', JSON.stringify(next));
    engineRef.current?.updateSettings(next);
  };

  const handleStartSolo = () => {
    engineRef.current?.setMenuMode(false);
    setInMenu(false);
    setActiveModal(null);
  };

  const handleCreateRoom = async () => {
    setMpLoading(true);
    setMpError(null);
    try {
      await mpRef.current?.connect();
      mpRef.current?.send({ type: 'room:create', name: playerName, presetId });
    } catch {
      setMpLoading(false);
      setMpError('Unable to reach the multiplayer server right now.');
    }
  };

  const handleJoinRoom = async (code: string) => {
    setMpLoading(true);
    setMpError(null);
    try {
      const check = await fetch(`/api/rooms/${encodeURIComponent(code)}`);
      if (!check.ok) {
        setMpLoading(false);
        setMpError(`No active room found with code "${code}".`);
        return;
      }
      await mpRef.current?.connect();
      mpRef.current?.send({ type: 'room:join', code, name: playerName, presetId });
    } catch {
      setMpLoading(false);
      setMpError('Unable to connect to the trip room.');
    }
  };

  const handleLeaveRoom = () => {
    mpRef.current?.send({ type: 'room:leave' });
    setRoomCode(null);
    setRoomPlayers([]);
    setMessages([]);
    playersMapRef.current.clear();
    engineRef.current?.syncRemotePlayers([], null);
    showToast('Returned to solo exploration');
  };

  const handleBusDepart = (toZone: ZoneId) => {
    if (roomCode) {
      mpRef.current?.send({ type: 'bus:travel', toZone });
    } else {
      // Real local bus ghat-road journey sequence
      const start = Date.now();
      const durationMs = 11000;
      engineRef.current?.applyBusState({
        zone: hud.zone,
        travelling: true,
        fromZone: hud.zone,
        toZone,
        progress: 0,
        startedAt: start,
        durationMs,
        doorOpen: false,
        hornSeq: Date.now(),
      });
      window.setTimeout(() => {
        engineRef.current?.applyBusState({
          zone: toZone,
          travelling: false,
          fromZone: toZone,
          toZone,
          progress: 1,
          startedAt: 0,
          durationMs,
          doorOpen: true,
          hornSeq: Date.now(),
        });
        showToast(`Arrived at ${DESTINATIONS[toZone].title}`);
      }, durationMs);
    }
  };

  const handleBusHorn = () => {
    if (roomCode) {
      mpRef.current?.send({ type: 'bus:horn' });
    } else {
      engineRef.current?.playHorn();
    }
  };

  const isTouchDevice =
    settings.showTouchControls === 'on' ||
    (settings.showTouchControls === 'auto' &&
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0));

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#06150e]">
      {/* Dedicated Isolated WebGL Canvas Mount */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full z-0" />

      {/* Branded Loading Screen */}
      {!engineReady && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#06150e] px-6 text-center">
          <img
            src="/assets/aistudio/image_75647878.png"
            alt="Darul Huda – Wayanad Explorer"
            className="w-72 sm:w-80 h-auto mb-6 object-contain"
          />
          <div className="w-56 h-1.5 rounded-full bg-white/10 overflow-hidden mb-3">
            <div className="h-full w-2/3 bg-[#e5b13a] rounded-full" />
          </div>
          <p className="text-xs text-[#f7f3e8]/75 tracking-wide">
            Preparing Darul Huda campus & Wayanad terrain...
          </p>
        </div>
      )}

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06150e]/95 p-6 text-center">
          <div className="max-w-sm rounded-2xl bg-[#0c2419] border border-[#e5b13a]/40 p-6">
            <h2 className="font-display text-xl font-bold text-[#f7f3e8] mb-2">
              Graphics Context Paused
            </h2>
            <p className="text-xs text-[#f7f3e8]/75 mb-4">
              Your device temporarily paused WebGL rendering. Refresh if the scene does not resume automatically.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#e5b13a] text-[#081a12] text-xs font-semibold"
            >
              Reload Trip
            </button>
          </div>
        </div>
      )}

      {/* ---------------- MAIN MENU (Over Live 3D Campus Orbit) ---------------- */}
      {engineReady && inMenu && (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-between p-6 bg-gradient-to-b from-[#04120c]/55 via-[#04120c]/25 to-[#04120c]/80">
          <div className="w-full max-w-5xl flex items-center justify-between text-xs text-[#f7f3e8]/85">
            <span>Darul Huda Islamic University · Wayanad</span>
            <span className="font-mono-num">
              {playerName} {roomCode ? `· Room ${roomCode}` : ''}
            </span>
          </div>

          <div className="flex flex-col items-center text-center max-w-xl w-full">
            <img
              src="/assets/aistudio/image_75647878.png"
              alt="Darul Huda – Wayanad Explorer"
              className="w-[290px] sm:w-[400px] h-auto mb-6 object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.65)]"
            />

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 w-full max-w-lg">
              <button
                type="button"
                onClick={handleStartSolo}
                className="col-span-2 sm:col-span-3 py-3.5 px-6 rounded-xl bg-[#e5b13a] text-[#081a12] font-bold text-sm tracking-wide hover:bg-[#f0c04f] shadow-lg transition-colors whitespace-nowrap"
              >
                Play Game
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('multiplayer_create')}
                className="py-2.5 px-4 rounded-xl bg-[#0b2419]/92 border border-[#e5b13a]/45 text-[#f7f3e8] font-semibold text-xs hover:bg-[#143d2b] transition-colors whitespace-nowrap"
              >
                Multiplayer
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('multiplayer_join')}
                className="py-2.5 px-4 rounded-xl bg-[#0b2419]/92 border border-[#e5b13a]/45 text-[#f7f3e8] font-semibold text-xs hover:bg-[#143d2b] transition-colors whitespace-nowrap"
              >
                Join Room
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('character')}
                className="py-2.5 px-4 rounded-xl bg-[#0b2419]/92 border border-white/20 text-[#f7f3e8] font-semibold text-xs hover:bg-[#143d2b] transition-colors whitespace-nowrap"
              >
                Character Selection
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('settings')}
                className="py-2.5 px-4 rounded-xl bg-[#0b2419]/92 border border-white/20 text-[#f7f3e8] font-semibold text-xs hover:bg-[#143d2b] transition-colors whitespace-nowrap"
              >
                Settings
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('about')}
                className="col-span-2 sm:col-span-2 py-2.5 px-4 rounded-xl bg-[#0b2419]/92 border border-white/20 text-[#f7f3e8] font-semibold text-xs hover:bg-[#143d2b] transition-colors whitespace-nowrap"
              >
                About Our Trip
              </button>
            </div>
          </div>

          <div className="text-xs text-[#f7f3e8]/65 text-center">
            Edakkal Caves · Kuruva Islands · Chembra Peak
          </div>
        </div>
      )}

      {/* ---------------- IN-GAME HUD ---------------- */}
      {engineReady && !inMenu && (
        <>
          {/* Toast Notification */}
          {toast && (
            <div className="fixed top-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-lg bg-[#0b2419]/95 border border-[#e5b13a]/60 text-xs font-semibold text-[#f7f3e8] shadow-xl whitespace-nowrap max-w-[92vw] truncate">
              {toast}
            </div>
          )}

          {/* Top-Left Player & Mission Status */}
          {!hudHidden && (
            <div className="fixed top-3 left-3 z-20 p-3 rounded-xl bg-[#0b2419]/90 border border-[#e5b13a]/35 min-w-[205px] max-w-[240px] shadow-lg">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-semibold text-sm text-[#f7f3e8] truncate">{playerName}</span>
                {roomCode && (
                  <span className="font-mono-num text-[11px] text-[#e5b13a] shrink-0">
                    {roomCode}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[#e5b13a]/95 truncate mb-2">
                {DESTINATIONS[hud.zone].title}
              </div>
              {/* Stamina bar */}
              <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden mb-1.5">
                <div
                  className="h-full bg-[#e5b13a] transition-all duration-100"
                  style={{ width: `${hud.stamina}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#f7f3e8]/75 font-mono-num">
                <span>Stamina {hud.stamina}%</span>
                <span>
                  {completedMissions.length}/{MISSIONS.length}
                </span>
              </div>
            </div>
          )}

          {/* Top-Right Mini-Map & Utility Strip */}
          <div className="fixed top-3 right-3 z-20 flex flex-col items-end gap-2">
            {!hudHidden && (
              <MiniMap hud={hud} collectedRelics={collectedRelics} />
            )}
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#0b2419]/90 border border-[#e5b13a]/30 shadow-lg">
              <button
                type="button"
                onClick={() => setChatOpen((v) => !v)}
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                  chatOpen ? 'bg-[#e5b13a] text-[#081a12]' : 'text-[#f7f3e8] hover:bg-white/10'
                }`}
                title="Classmates Chat"
              >
                <MessageSquare className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleTakePhoto}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#f7f3e8] hover:bg-white/10 transition-colors"
                title="Take Virtual Group Photo"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('journal')}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#f7f3e8] hover:bg-white/10 transition-colors"
                title="Trip Journal & Badges"
              >
                <BookOpen className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveModal(roomCode ? 'multiplayer_create' : 'multiplayer_join')
                }
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#f7f3e8] hover:bg-white/10 transition-colors"
                title="Multiplayer Room"
              >
                <Users className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('settings')}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#f7f3e8] hover:bg-white/10 transition-colors"
                title="Settings"
              >
                <SettingsIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.setMenuMode(true);
                  setInMenu(true);
                }}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#f7f3e8] hover:bg-white/10 transition-colors"
                title="Main Menu"
              >
                <Home className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Bus Travelling Banner */}
          {hud.busTravelling && hud.seatedInBus && (
            <div className="fixed top-24 left-1/2 -translate-x-1/2 z-20 px-5 py-2.5 rounded-xl bg-[#0b2419]/92 border border-[#e5b13a]/50 text-center shadow-xl min-w-[260px]">
              <div className="text-xs font-semibold text-[#e5b13a]">
                En route to {DESTINATIONS[hud.busToZone].title}
              </div>
              <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden mt-2">
                <div
                  className="h-full bg-[#e5b13a] transition-all duration-150"
                  style={{ width: `${Math.round(hud.busProgress * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Bottom-Center Dock + Context Interact Prompt */}
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 max-w-[94vw]">
            {hud.interactPrompt && (
              <button
                type="button"
                onClick={() => handleInteract(hud.interactPrompt!)}
                className="px-4 py-2 rounded-xl bg-[#e5b13a] text-[#081a12] font-semibold text-xs shadow-lg hover:bg-[#f0c04f] transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                <span className="font-mono-num px-1.5 py-0.5 rounded bg-[#081a12]/15 text-[10px]">
                  E
                </span>
                <span>{hud.interactPrompt.label}</span>
              </button>
            )}

            <div className="flex flex-col items-center">
              <button
                type="button"
                onClick={() => setHudHidden((h) => !h)}
                className="px-3 py-0.5 rounded-t-lg bg-[#0b2419]/88 border border-b-0 border-[#e5b13a]/30 text-[10px] text-[#f7f3e8]/75 hover:text-[#f7f3e8] flex items-center gap-1"
              >
                {hudHidden ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                {hudHidden ? 'Show HUD' : 'Hide HUD'}
              </button>

              {!hudHidden && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#0b2419]/92 border border-[#e5b13a]/35 shadow-xl">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleCameraMode()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#143d2b] text-xs font-semibold text-[#f7f3e8] hover:bg-[#1a4e37] transition-colors whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#e5b13a]" />
                    {hud.busTravelling && hud.seatedInBus
                      ? 'Switch View'
                      : hud.cameraMode === 'third'
                        ? '3rd Person'
                        : '1st Person'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!hud.seatedInBus && !hud.busTravelling) {
                        engineRef.current?.boardBus(0);
                      }
                      setActiveModal('travel');
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#143d2b] text-xs font-semibold text-[#f7f3e8] hover:bg-[#1a4e37] transition-colors whitespace-nowrap"
                  >
                    <Bus className="w-3.5 h-3.5 text-[#e5b13a]" />
                    Tourist Bus
                  </button>
                  {hud.seatedInBus && (
                    <button
                      type="button"
                      onClick={handleBusHorn}
                      className="px-3 py-1.5 rounded-lg bg-[#e5b13a] text-[#081a12] text-xs font-semibold hover:bg-[#f0c04f] transition-colors whitespace-nowrap"
                    >
                      Horn
                    </button>
                  )}
                  <span className="hidden md:inline text-[11px] text-[#f7f3e8]/55 pl-1 whitespace-nowrap">
                    WASD · Drag Look · C Camera · E Interact
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Mobile Touch Controls */}
          {isTouchDevice && !hudHidden && (
            <TouchControls
              onJoystick={(x, y) => engineRef.current?.setJoystick(x, y)}
              onJump={() => engineRef.current?.triggerJump()}
              onRunToggle={(active) => engineRef.current?.setMobileRun(active)}
              onSwitchCamera={() => engineRef.current?.toggleCameraMode()}
              onInteract={() => engineRef.current?.triggerInteract()}
              canInteract={Boolean(hud.interactPrompt)}
            />
          )}

          {/* Live Multiplayer Chat Drawer */}
          {chatOpen && (
            <ChatDrawer
              roomCode={roomCode}
              players={roomPlayers}
              messages={messages}
              onSend={(text) => mpRef.current?.send({ type: 'chat:send', text })}
              onOpenMultiplayer={() => {
                setChatOpen(false);
                setActiveModal('multiplayer_create');
              }}
              onClose={() => setChatOpen(false)}
            />
          )}
        </>
      )}

      {/* ---------------- MODALS ---------------- */}
      {activeModal === 'character' && (
        <CharacterModal
          name={playerName}
          presetId={presetId}
          onSave={handleSaveCharacter}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'settings' && (
        <SettingsModal
          settings={settings}
          onChange={handleUpdateSettings}
          onClose={() => setActiveModal(null)}
        />
      )}
      {(activeModal === 'multiplayer_create' || activeModal === 'multiplayer_join') && (
        <MultiplayerModal
          initialTab={activeModal === 'multiplayer_join' ? 'join' : 'create'}
          roomCode={roomCode}
          playerCount={roomPlayers.length}
          error={mpError}
          loading={mpLoading}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onLeaveRoom={handleLeaveRoom}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'about' && <AboutModal onClose={() => setActiveModal(null)} />}
      {activeModal === 'travel' && (
        <TravelModal
          currentZone={hud.zone}
          onDepart={handleBusDepart}
          onHorn={handleBusHorn}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activeModal === 'journal' && (
        <JournalModal
          completedMissions={completedMissions}
          collectedRelics={collectedRelics}
          readPlaques={readPlaques}
          photos={photos}
          onClose={() => setActiveModal(null)}
        />
      )}
      {activePlaque && (
        <PlaqueModal plaque={activePlaque} onClose={() => setActivePlaque(null)} />
      )}
    </div>
  );
}
