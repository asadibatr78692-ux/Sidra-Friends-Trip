import { useRef, useState } from 'react';
import { ArrowUp, Camera, Hand, Zap } from 'lucide-react';

interface TouchControlsProps {
  onJoystick: (x: number, y: number) => void;
  onJump: () => void;
  onRunToggle: (active: boolean) => void;
  onSwitchCamera: () => void;
  onInteract: () => void;
  canInteract: boolean;
}

export function TouchControls({
  onJoystick,
  onJump,
  onRunToggle,
  onSwitchCamera,
  onInteract,
  canInteract,
}: TouchControlsProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const touchIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [running, setRunning] = useState(false);

  const handleStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    const t = e.changedTouches[0];
    if (!t || !baseRef.current) return;
    touchIdRef.current = t.identifier;
    updateKnob(t.clientX, t.clientY);
  };

  const handleMove = (e: React.TouchEvent) => {
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === touchIdRef.current) {
        updateKnob(t.clientX, t.clientY);
      }
    }
  };

  const handleEnd = (e: React.TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === touchIdRef.current) {
        touchIdRef.current = null;
        setKnob({ x: 0, y: 0 });
        onJoystick(0, 0);
      }
    }
  };

  const updateKnob = (clientX: number, clientY: number) => {
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onJoystick(dx / maxR, dy / maxR);
  };

  const toggleRun = () => {
    const next = !running;
    setRunning(next);
    onRunToggle(next);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between p-4 pb-6">
      {/* Virtual Joystick */}
      <div
        ref={baseRef}
        onTouchStart={handleStart}
        onTouchMove={handleMove}
        onTouchEnd={handleEnd}
        onTouchCancel={handleEnd}
        className="pointer-events-auto relative w-28 h-28 rounded-full border-2 border-[#e5b13a]/55 bg-[#092016]/72 flex items-center justify-center touch-none"
        aria-label="Movement joystick"
      >
        <div
          className="w-12 h-12 rounded-full bg-[#e5b13a]/90 border-2 border-[#f7f3e8] shadow-md"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Action Buttons */}
      <div className="pointer-events-auto grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onSwitchCamera}
          className="w-12 h-12 rounded-full bg-[#0b2419]/85 border border-[#e5b13a]/50 text-[#f7f3e8] flex items-center justify-center active:scale-95 transition-transform"
          aria-label="Switch camera"
        >
          <Camera className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={toggleRun}
          className={`w-12 h-12 rounded-full border flex items-center justify-center active:scale-95 transition-transform ${
            running
              ? 'bg-[#e5b13a] border-[#f7f3e8] text-[#092016]'
              : 'bg-[#0b2419]/85 border-[#e5b13a]/50 text-[#f7f3e8]'
          }`}
          aria-label="Toggle run"
        >
          <Zap className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={onInteract}
          className={`w-12 h-12 rounded-full border flex items-center justify-center active:scale-95 transition-transform ${
            canInteract
              ? 'bg-[#e5b13a] border-[#f7f3e8] text-[#092016]'
              : 'bg-[#0b2419]/60 border-white/25 text-white/45'
          }`}
          aria-label="Interact"
        >
          <Hand className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={onJump}
          className="w-12 h-12 rounded-full bg-[#0b2419]/85 border border-[#e5b13a]/50 text-[#f7f3e8] flex items-center justify-center active:scale-95 transition-transform"
          aria-label="Jump"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
