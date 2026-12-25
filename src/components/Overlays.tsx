import { useState } from 'react';
import {
  Award,
  Bus,
  Check,
  Copy,
  Download,
  MapPin,
  Send,
  Users,
  X,
} from 'lucide-react';
import type {
  CapturedPhoto,
  ChatMessage,
  GameSettings,
  PlaqueInfo,
  PlayerState,
  WeatherId,
  ZoneId,
} from '../game/types';
import {
  BADGES,
  CHARACTER_PRESETS,
  DESTINATIONS,
  DESTINATION_ORDER,
  MISSIONS,
  RELICS,
} from '../game/worldData';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}

export function ModalShell({
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-2xl',
}: ModalShellProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#04100a]/80">
      <div
        className={`w-full ${maxWidth} max-h-[86vh] flex flex-col rounded-2xl bg-[#0c2419] border border-[#e5b13a]/40 shadow-2xl overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#e5b13a]/20 bg-[#091c13]">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold text-[#f7f3e8] truncate">{title}</h2>
            {subtitle && (
              <p className="text-xs text-[#e5b13a]/90 mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#f7f3e8]/75 hover:text-[#f7f3e8] hover:bg-white/10 transition-colors shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto expedition-scroll flex-1">{children}</div>
      </div>
    </div>
  );
}

// --- Character Selection ---
interface CharacterModalProps {
  name: string;
  presetId: string;
  onSave: (name: string, presetId: string) => void;
  onClose: () => void;
}

export function CharacterModal({ name, presetId, onSave, onClose }: CharacterModalProps) {
  const [draftName, setDraftName] = useState(name);
  const [draftPreset, setDraftPreset] = useState(presetId);

  return (
    <ModalShell
      title="Character Selection"
      subtitle="Choose your student name and explorer outfit for the trip"
      onClose={onClose}
    >
      <div className="space-y-5">
        <div>
          <label className="block text-xs font-semibold text-[#e5b13a] mb-2">
            Display Name
          </label>
          <input
            type="text"
            value={draftName}
            maxLength={20}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder="Enter your name"
            className="w-full px-4 py-2.5 rounded-lg bg-[#081a12] border border-[#e5b13a]/35 text-[#f7f3e8] placeholder-[#f7f3e8]/35 focus:outline-none focus:border-[#ebb93f]"
          />
        </div>

        <div>
          <p className="text-xs font-semibold text-[#e5b13a] mb-2.5">Explorer Outfit</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CHARACTER_PRESETS.map((p) => {
              const selected = draftPreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setDraftPreset(p.id)}
                  className={`flex items-center gap-3.5 p-3 rounded-xl border text-left transition-colors ${
                    selected
                      ? 'bg-[#16422e] border-[#ebb93f]'
                      : 'bg-[#091c13] border-white/12 hover:border-[#e5b13a]/50'
                  }`}
                >
                  <div className="relative w-12 h-14 rounded-lg bg-[#0b2619] border border-white/10 flex flex-col items-center justify-center shrink-0">
                    <span
                      className="w-4 h-4 rounded-full mb-0.5 border border-black/20"
                      style={{ backgroundColor: p.skinColor }}
                    />
                    <span
                      className="w-7 h-4 rounded-t-sm"
                      style={{ backgroundColor: p.topColor }}
                    />
                    <span
                      className="w-6 h-3.5 rounded-b-sm"
                      style={{ backgroundColor: p.bottomColor }}
                    />
                    {selected && (
                      <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#ebb93f] text-[#081a12] flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[#f7f3e8] truncate">{p.name}</div>
                    <div className="text-xs text-[#f7f3e8]/65 truncate">{p.role}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-medium text-[#f7f3e8]/80 hover:bg-white/10 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draftName.trim() || 'Student', draftPreset);
              onClose();
            }}
            className="px-5 py-2 rounded-lg text-sm font-semibold bg-[#e5b13a] text-[#081a12] hover:bg-[#f0c04f] transition-colors"
          >
            Save Character
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

// --- Settings ---
interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  const weatherOptions: { id: WeatherId; label: string }[] = [
    { id: 'morning', label: 'Clear Morning' },
    { id: 'golden', label: 'Golden Hour' },
    { id: 'mist', label: 'Wayanad Mist' },
    { id: 'rain', label: 'Light Rain' },
  ];

  return (
    <ModalShell
      title="Settings"
      subtitle="Optimize graphics, atmosphere, and controls for your device"
      onClose={onClose}
      maxWidth="max-w-lg"
    >
      <div className="space-y-5">
        <div>
          <p className="text-xs font-semibold text-[#e5b13a] mb-2">Graphics Quality</p>
          <div className="grid grid-cols-3 gap-2">
            {(['high', 'balanced', 'mobile'] as const).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onChange({ ...settings, quality: q })}
                className={`py-2 px-3 rounded-lg text-xs font-semibold capitalize border transition-colors ${
                  settings.quality === q
                    ? 'bg-[#e5b13a] text-[#081a12] border-[#e5b13a]'
                    : 'bg-[#091c13] text-[#f7f3e8]/80 border-white/15 hover:border-[#e5b13a]/50'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#e5b13a] mb-2">Weather & Lighting</p>
          <div className="grid grid-cols-2 gap-2">
            {weatherOptions.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => onChange({ ...settings, weather: w.id })}
                className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                  settings.weather === w.id
                    ? 'bg-[#195138] text-[#f7f3e8] border-[#ebb93f]'
                    : 'bg-[#091c13] text-[#f7f3e8]/75 border-white/15 hover:border-[#e5b13a]/40'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="font-semibold text-[#e5b13a]">Look Sensitivity</span>
            <span className="font-mono-num text-[#f7f3e8]/80">{settings.sensitivity.toFixed(1)}×</span>
          </div>
          <input
            type="range"
            min={0.4}
            max={2.0}
            step={0.1}
            value={settings.sensitivity}
            onChange={(e) => onChange({ ...settings, sensitivity: Number(e.target.value) })}
            className="w-full accent-[#e5b13a]"
          />
        </div>

        <div className="flex items-center justify-between py-2 border-t border-white/10">
          <div>
            <div className="text-sm font-medium text-[#f7f3e8]">Ambient Sound & SFX</div>
            <div className="text-xs text-[#f7f3e8]/60">Footsteps, nature breeze, coach horn, chimes</div>
          </div>
          <button
            type="button"
            onClick={() => onChange({ ...settings, soundEnabled: !settings.soundEnabled })}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              settings.soundEnabled
                ? 'bg-[#e5b13a] text-[#081a12] border-[#e5b13a]'
                : 'bg-[#091c13] text-[#f7f3e8]/70 border-white/20'
            }`}
          >
            {settings.soundEnabled ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex items-center justify-between py-2 border-t border-white/10">
          <div>
            <div className="text-sm font-medium text-[#f7f3e8]">Mobile Touch Controls</div>
            <div className="text-xs text-[#f7f3e8]/60">Show virtual joystick & action buttons</div>
          </div>
          <div className="flex gap-1">
            {(['auto', 'on', 'off'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChange({ ...settings, showTouchControls: m })}
                className={`px-2.5 py-1 rounded text-xs font-semibold capitalize border transition-colors ${
                  settings.showTouchControls === m
                    ? 'bg-[#195138] text-[#f7f3e8] border-[#ebb93f]'
                    : 'bg-[#091c13] text-[#f7f3e8]/65 border-white/15'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

// --- Multiplayer Create / Join Room Modal ---
interface MultiplayerModalProps {
  initialTab: 'create' | 'join';
  roomCode: string | null;
  playerCount: number;
  error: string | null;
  loading: boolean;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export function MultiplayerModal({
  initialTab,
  roomCode,
  playerCount,
  error,
  loading,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onClose,
}: MultiplayerModalProps) {
  const [tab, setTab] = useState<'create' | 'join'>(initialTab);
  const [codeInput, setCodeInput] = useState('');
  const [copied, setCopied] = useState(false);

  const shareUrl = roomCode
    ? `${window.location.origin}${window.location.pathname}?room=${roomCode}`
    : '';

  const copyCode = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(shareUrl || roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <ModalShell
      title="Multiplayer Class Trip"
      subtitle="Travel together in real time across Wayanad via WebSockets"
      onClose={onClose}
      maxWidth="max-w-lg"
    >
      {roomCode ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[#091c13] border border-[#e5b13a]/40 text-center">
            <div className="text-xs text-[#e5b13a] mb-1">Active Room Code</div>
            <div className="font-mono-num text-3xl font-bold tracking-[0.22em] text-[#f7f3e8]">
              {roomCode}
            </div>
            <div className="text-xs text-[#f7f3e8]/65 mt-2">
              {playerCount} connected {playerCount === 1 ? 'classmate' : 'classmates'} · Real-time sync active
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={copyCode}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#195138] border border-[#e5b13a]/40 text-sm font-semibold text-[#f7f3e8] hover:bg-[#1e6143] transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-[#ebb93f]" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Invite Link Copied' : 'Copy Invite Link'}
            </button>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="py-2.5 px-4 rounded-lg bg-[#3d1a1a] border border-red-400/35 text-sm font-semibold text-red-200 hover:bg-[#4e2222] transition-colors"
            >
              Leave
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex gap-1 p-1 rounded-lg bg-[#091c13] border border-white/10">
            <button
              type="button"
              onClick={() => setTab('create')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                tab === 'create' ? 'bg-[#e5b13a] text-[#081a12]' : 'text-[#f7f3e8]/75 hover:text-[#f7f3e8]'
              }`}
            >
              Create Room
            </button>
            <button
              type="button"
              onClick={() => setTab('join')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                tab === 'join' ? 'bg-[#e5b13a] text-[#081a12]' : 'text-[#f7f3e8]/75 hover:text-[#f7f3e8]'
              }`}
            >
              Join With Code
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-950/70 border border-red-400/40 text-xs text-red-200">
              {error}
            </div>
          )}

          {tab === 'create' ? (
            <div className="space-y-4">
              <p className="text-sm text-[#f7f3e8]/80 leading-relaxed">
                Start a live multiplayer room hosted on the server. You will receive a unique 6-character code to invite your classmates onto the Darul Huda tourist coach together.
              </p>
              <button
                type="button"
                disabled={loading}
                onClick={onCreateRoom}
                className="w-full py-3 rounded-xl bg-[#e5b13a] text-[#081a12] font-semibold text-sm hover:bg-[#f0c04f] disabled:opacity-50 transition-colors"
              >
                {loading ? 'Creating Room...' : 'Create Trip Room'}
              </button>
            </div>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (codeInput.trim().length >= 4) {
                  onJoinRoom(codeInput.trim().toUpperCase());
                }
              }}
            >
              <div>
                <label className="block text-xs font-semibold text-[#e5b13a] mb-2">
                  Enter 6-Character Room Code
                </label>
                <input
                  type="text"
                  value={codeInput}
                  maxLength={8}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g. DHW842"
                  className="w-full px-4 py-3 rounded-lg bg-[#081a12] border border-[#e5b13a]/35 font-mono-num text-center text-xl tracking-[0.2em] uppercase text-[#f7f3e8] placeholder-[#f7f3e8]/30 focus:outline-none focus:border-[#ebb93f]"
                />
              </div>
              <button
                type="submit"
                disabled={loading || codeInput.trim().length < 4}
                className="w-full py-3 rounded-xl bg-[#e5b13a] text-[#081a12] font-semibold text-sm hover:bg-[#f0c04f] disabled:opacity-50 transition-colors"
              >
                {loading ? 'Connecting...' : 'Join Class Trip'}
              </button>
            </form>
          )}
        </div>
      )}
    </ModalShell>
  );
}

// --- About Our Trip ---
export function AboutModal({ onClose }: { onClose: () => void }) {
  return (
    <ModalShell
      title="About Our Trip"
      subtitle="Darul Huda Islamic University · Wayanad Virtual Class Trip"
      onClose={onClose}
    >
      <div className="space-y-5 text-sm text-[#f7f3e8]/85 leading-relaxed">
        <p>
          Darul Huda – Wayanad Explorer recreates the unforgettable experience of a Kerala university class trip climbing from the palms of Chemmad into the misty hills of Wayanad aboard our white-and-emerald tourist coach.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {DESTINATION_ORDER.map((id, i) => {
            const d = DESTINATIONS[id];
            return (
              <div key={id} className="p-4 rounded-xl bg-[#091c13] border border-[#e5b13a]/25">
                <div className="text-xs text-[#e5b13a] font-medium">
                  {i === 0 ? 'Starting Point' : `Stop ${i}`} · {d.elevation}
                </div>
                <div className="font-display font-bold text-base text-[#f7f3e8] mt-0.5">
                  {d.title}
                </div>
                <p className="text-xs text-[#f7f3e8]/70 mt-1.5 leading-relaxed">{d.summary}</p>
              </div>
            );
          })}
        </div>
        <div className="p-4 rounded-xl bg-[#091c13] border border-white/10 text-xs text-[#f7f3e8]/75 space-y-1">
          <div className="font-semibold text-[#e5b13a]">Controls Reference</div>
          <div>Desktop: W A S D move · Shift run · Space jump · Mouse drag look · C switch camera · E interact</div>
          <div>Mobile: Virtual joystick · Touch drag look · Dedicated Jump, Run, Camera & Interact buttons</div>
        </div>
      </div>
    </ModalShell>
  );
}

// --- Tourist Bus Destination Selector ---
interface TravelModalProps {
  currentZone: ZoneId;
  onDepart: (toZone: ZoneId) => void;
  onHorn: () => void;
  onClose: () => void;
}

export function TravelModal({ currentZone, onDepart, onHorn, onClose }: TravelModalProps) {
  return (
    <ModalShell
      title="Darul Huda Tourist Bus"
      subtitle="Select your next destination along the Wayanad ghat road"
      onClose={onClose}
      maxWidth="max-w-xl"
    >
      <div className="space-y-3">
        {DESTINATION_ORDER.map((id) => {
          const d = DESTINATIONS[id];
          const isHere = id === currentZone;
          return (
            <button
              key={id}
              type="button"
              disabled={isHere}
              onClick={() => {
                onDepart(id);
                onClose();
              }}
              className={`w-full flex items-center justify-between gap-4 p-4 rounded-xl border text-left transition-colors ${
                isHere
                  ? 'bg-[#113827]/60 border-[#e5b13a]/40 cursor-default'
                  : 'bg-[#091c13] border-white/15 hover:border-[#ebb93f] hover:bg-[#133827]'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#e5b13a] shrink-0" />
                  <span className="font-display font-bold text-[#f7f3e8] truncate">{d.title}</span>
                </div>
                <div className="text-xs text-[#f7f3e8]/65 mt-1 pl-6">
                  {d.region} · {d.elevation}
                </div>
              </div>
              <span
                className={`text-xs font-semibold px-3 py-1.5 rounded-lg shrink-0 ${
                  isHere
                    ? 'text-[#e5b13a] bg-[#0b2419]'
                    : 'bg-[#e5b13a] text-[#081a12]'
                }`}
              >
                {isHere ? 'Current Stop' : 'Depart'}
              </span>
            </button>
          );
        })}
        <div className="pt-2 flex justify-between items-center border-t border-white/10">
          <button
            type="button"
            onClick={onHorn}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#195138] text-xs font-semibold text-[#f7f3e8] hover:bg-[#216949] transition-colors"
          >
            <Bus className="w-4 h-4 text-[#e5b13a]" />
            Sound Coach Horn
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-[#f7f3e8]/75 hover:bg-white/10 transition-colors"
          >
            Stay Here
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

// --- Plaque Educational Reader ---
export function PlaqueModal({ plaque, onClose }: { plaque: PlaqueInfo; onClose: () => void }) {
  return (
    <ModalShell
      title={plaque.title}
      subtitle={`${plaque.subtitle} · ${DESTINATIONS[plaque.zone].title}`}
      onClose={onClose}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        <p className="text-sm text-[#f7f3e8]/90 leading-relaxed">{plaque.body}</p>
        <div className="p-4 rounded-xl bg-[#091c13] border border-[#e5b13a]/35">
          <div className="text-xs font-semibold text-[#e5b13a] mb-1">Field Guide Fact</div>
          <p className="text-sm text-[#f7f3e8]/85 leading-relaxed">{plaque.fact}</p>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-[#e5b13a] text-[#081a12] text-sm font-semibold hover:bg-[#f0c04f] transition-colors"
          >
            Continue Exploring
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

// --- Missions, Badges & Group Photos Journal ---
interface JournalModalProps {
  completedMissions: string[];
  collectedRelics: string[];
  readPlaques: string[];
  photos: CapturedPhoto[];
  onClose: () => void;
}

export function JournalModal({
  completedMissions,
  collectedRelics,
  readPlaques,
  photos,
  onClose,
}: JournalModalProps) {
  const [tab, setTab] = useState<'missions' | 'badges' | 'photos'>('missions');

  return (
    <ModalShell
      title="Trip Journal & Memories"
      subtitle={`${completedMissions.length}/${MISSIONS.length} Missions · ${collectedRelics.length}/${RELICS.length} Relics · ${readPlaques.length} Facts · ${photos.length} Photos`}
      onClose={onClose}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-4">
        <div className="flex gap-1 p-1 rounded-lg bg-[#091c13] border border-white/10">
          {(
            [
              ['missions', 'Missions'],
              ['badges', 'Achievement Badges'],
              ['photos', `Class Photos (${photos.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                tab === id ? 'bg-[#e5b13a] text-[#081a12]' : 'text-[#f7f3e8]/75 hover:text-[#f7f3e8]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'missions' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {MISSIONS.map((m) => {
              const done = completedMissions.includes(m.id);
              return (
                <div
                  key={m.id}
                  className={`p-3.5 rounded-xl border flex items-start gap-3 ${
                    done
                      ? 'bg-[#133b28] border-[#e5b13a]/50'
                      : 'bg-[#091c13] border-white/10'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-md mt-0.5 flex items-center justify-center shrink-0 border ${
                      done
                        ? 'bg-[#e5b13a] border-[#e5b13a] text-[#081a12]'
                        : 'border-white/30'
                    }`}
                  >
                    {done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                  <div className="min-w-0">
                    <div className={`text-sm font-semibold ${done ? 'text-[#f7f3e8]' : 'text-[#f7f3e8]/85'}`}>
                      {m.title}
                    </div>
                    <div className="text-xs text-[#f7f3e8]/60 mt-0.5">{m.description}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'badges' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {BADGES.map((b) => {
              const earned = b.requirementIds.every((id) => completedMissions.includes(id));
              return (
                <div
                  key={b.id}
                  className={`p-4 rounded-xl border flex items-center gap-3.5 ${
                    earned
                      ? 'bg-[#14402b] border-[#ebb93f]'
                      : 'bg-[#091c13] border-white/10 opacity-65'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                      earned ? 'bg-[#e5b13a] text-[#081a12]' : 'bg-white/10 text-white/45'
                    }`}
                  >
                    <Award className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-[#f7f3e8]">{b.title}</div>
                    <div className="text-xs text-[#f7f3e8]/65 mt-0.5">{b.description}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'photos' && (
          <div>
            {photos.length === 0 ? (
              <div className="p-8 text-center rounded-xl bg-[#091c13] border border-white/10 text-sm text-[#f7f3e8]/65">
                No virtual group photos captured yet. Click the Camera icon in the HUD or stand at a golden photo spot marker to save a memory.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {photos.map((ph) => (
                  <div
                    key={ph.id}
                    className="rounded-xl overflow-hidden bg-[#091c13] border border-[#e5b13a]/30"
                  >
                    <img
                      src={ph.dataUrl}
                      alt={ph.zoneTitle}
                      className="w-full aspect-video object-cover block"
                    />
                    <div className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#f7f3e8] truncate">
                          {ph.zoneTitle}
                        </div>
                        <div className="text-[11px] text-[#f7f3e8]/60 truncate">
                          {ph.playersPresent.join(', ')}
                        </div>
                      </div>
                      <a
                        href={ph.dataUrl}
                        download={`darul-huda-wayanad-${ph.zone}.png`}
                        className="p-2 rounded-lg bg-[#195138] text-[#f7f3e8] hover:bg-[#236d4b] transition-colors shrink-0"
                        title="Download photo"
                      >
                        <Download className="w-4 h-4" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
}

// --- Real-Time Multiplayer Chat Drawer ---
interface ChatDrawerProps {
  roomCode: string | null;
  players: PlayerState[];
  messages: ChatMessage[];
  onSend: (text: string) => void;
  onOpenMultiplayer: () => void;
  onClose: () => void;
}

export function ChatDrawer({
  roomCode,
  players,
  messages,
  onSend,
  onOpenMultiplayer,
  onClose,
}: ChatDrawerProps) {
  const [text, setText] = useState('');

  return (
    <div className="fixed top-20 right-4 bottom-28 w-80 max-w-[calc(100vw-2rem)] z-30 flex flex-col rounded-2xl bg-[#0b2419]/96 border border-[#e5b13a]/40 shadow-2xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#081a12]">
        <div className="flex items-center gap-2 min-w-0">
          <Users className="w-4 h-4 text-[#e5b13a] shrink-0" />
          <span className="text-sm font-semibold text-[#f7f3e8] truncate">
            {roomCode ? `Room ${roomCode}` : 'Classmates Chat'}
          </span>
          {roomCode && (
            <span className="text-xs font-mono-num text-[#e5b13a]/90">({players.length})</span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-[#f7f3e8]/65 hover:text-[#f7f3e8]"
          aria-label="Close chat"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {!roomCode ? (
        <div className="p-5 flex-1 flex flex-col items-center justify-center text-center gap-3">
          <p className="text-sm text-[#f7f3e8]/75">
            Create or join a live room to see classmates in 3D and chat together on the trip.
          </p>
          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="px-4 py-2 rounded-lg bg-[#e5b13a] text-[#081a12] text-xs font-semibold hover:bg-[#f0c04f] transition-colors"
          >
            Open Multiplayer
          </button>
        </div>
      ) : (
        <>
          <div className="px-4 py-2 border-b border-white/10 flex flex-wrap gap-x-2 gap-y-1 text-[11px] text-[#f7f3e8]/75 bg-[#091e15]">
            {players.map((p) => (
              <span key={p.id}>
                {p.name}
                <span className="text-[#e5b13a]/70"> ({DESTINATIONS[p.zone].shortTitle})</span>
              </span>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto expedition-scroll p-3 space-y-2">
            {messages.map((m) => (
              <div
                key={m.id}
                className={
                  m.system
                    ? 'text-[11px] text-[#e5b13a]/90 italic px-1'
                    : 'rounded-lg bg-[#081a12] border border-white/10 px-3 py-2 text-xs'
                }
              >
                {!m.system && (
                  <div className="font-semibold text-[#ebb93f] mb-0.5">{m.senderName}</div>
                )}
                <div className={m.system ? '' : 'text-[#f7f3e8]/90 break-words'}>{m.text}</div>
              </div>
            ))}
          </div>

          <form
            className="p-2.5 border-t border-white/10 flex gap-2 bg-[#081a12]"
            onSubmit={(e) => {
              e.preventDefault();
              if (!text.trim()) return;
              onSend(text.trim());
              setText('');
            }}
          >
            <input
              type="text"
              value={text}
              maxLength={240}
              onChange={(e) => setText(e.target.value)}
              placeholder="Message classmates..."
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#0c2419] border border-white/15 text-xs text-[#f7f3e8] placeholder-[#f7f3e8]/40 focus:outline-none focus:border-[#e5b13a]"
            />
            <button
              type="submit"
              className="w-9 h-9 rounded-lg bg-[#e5b13a] text-[#081a12] flex items-center justify-center hover:bg-[#f0c04f] shrink-0"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </>
      )}
    </div>
  );
}
