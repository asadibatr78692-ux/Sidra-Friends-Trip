import { useEffect, useRef } from 'react';
import type { HudSnapshot } from '../game/types';
import {
  DESTINATIONS,
  PHOTO_SPOTS,
  PLAQUES,
  RELICS,
  chembraHeartLakeDepth,
  kuruvaRiverMask,
} from '../game/worldData';

interface MiniMapProps {
  hud: HudSnapshot;
  collectedRelics: string[];
}

export function MiniMap({ hud, collectedRelics }: MiniMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 128;
    const half = size / 2;
    const dest = DESTINATIONS[hud.zone];
    const scale = (half - 8) / dest.mapRadius;

    ctx.clearRect(0, 0, size, size);

    // Background disc
    ctx.fillStyle = '#0c2319';
    ctx.fillRect(0, 0, size, size);

    // Subtle compass grid
    ctx.strokeStyle = 'rgba(229, 177, 58, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(half, 0);
    ctx.lineTo(half, size);
    ctx.moveTo(0, half);
    ctx.lineTo(size, half);
    ctx.stroke();

    const toMap = (wx: number, wz: number): [number, number] => [
      half + wx * scale,
      half + wz * scale,
    ];

    // Draw zone landmarks
    if (hud.zone === 'campus') {
      const [px, py] = toMap(-19, -16);
      ctx.fillStyle = 'rgba(200, 191, 173, 0.35)';
      ctx.fillRect(px, py, 38 * scale, 36 * scale);
      const [ax, ay] = toMap(-7, -4.5);
      ctx.fillStyle = '#e5b13a';
      ctx.fillRect(ax, ay, 14 * scale, 2.5);
    } else if (hud.zone === 'edakkal') {
      ctx.fillStyle = 'rgba(130, 120, 105, 0.55)';
      const [cx, cy] = toMap(-10, -21);
      ctx.fillRect(cx, cy, 20 * scale, 24 * scale);
      ctx.fillStyle = '#b88966';
      const [tx, ty] = toMap(-2, -16);
      ctx.fillRect(tx, ty, 4 * scale, 48 * scale);
    } else if (hud.zone === 'kuruva') {
      ctx.fillStyle = 'rgba(45, 147, 135, 0.65)';
      for (let wz = -dest.mapRadius; wz <= dest.mapRadius; wz += 4) {
        for (let wx = -dest.mapRadius; wx <= dest.mapRadius; wx += 4) {
          if (kuruvaRiverMask(wx, wz) > 0.24) {
            const [mx, my] = toMap(wx, wz);
            ctx.fillRect(mx - 2, my - 2, 5, 5);
          }
        }
      }
      // Bridges
      ctx.strokeStyle = '#c89b60';
      ctx.lineWidth = 3;
      const [b1x, b1y] = toMap(-23, 1.5);
      const [b1ex] = toMap(-4, 1.5);
      ctx.beginPath();
      ctx.moveTo(b1x, b1y);
      ctx.lineTo(b1ex, b1y);
      ctx.stroke();
      const [b2x, b2y] = toMap(5, -3);
      const [b2ex] = toMap(19, -3);
      ctx.beginPath();
      ctx.moveTo(b2x, b2y);
      ctx.lineTo(b2ex, b2y);
      ctx.stroke();
    } else if (hud.zone === 'chembra') {
      ctx.fillStyle = 'rgba(56, 163, 165, 0.85)';
      for (let wz = -14; wz <= 20; wz += 2.5) {
        for (let wx = -14; wx <= 14; wx += 2.5) {
          if (chembraHeartLakeDepth(wx, wz) > 0) {
            const [mx, my] = toMap(wx, wz);
            ctx.fillRect(mx - 1.5, my - 1.5, 3, 3);
          }
        }
      }
    }

    // Plaques (ivory squares)
    ctx.fillStyle = '#e7e1cf';
    PLAQUES.filter((p) => p.zone === hud.zone).forEach((p) => {
      const [mx, my] = toMap(p.x, p.z);
      ctx.fillRect(mx - 2.5, my - 2.5, 5, 5);
    });

    // Photo spots (cyan rings)
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.4;
    PHOTO_SPOTS.filter((p) => p.zone === hud.zone).forEach((p) => {
      const [mx, my] = toMap(p.x, p.z);
      ctx.beginPath();
      ctx.arc(mx, my, 4, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Uncollected Relics (gold diamonds)
    ctx.fillStyle = '#f2c14e';
    RELICS.filter((r) => r.zone === hud.zone && !collectedRelics.includes(r.id)).forEach((r) => {
      const [mx, my] = toMap(r.x, r.z);
      ctx.beginPath();
      ctx.moveTo(mx, my - 4);
      ctx.lineTo(mx + 4, my);
      ctx.lineTo(mx, my + 4);
      ctx.lineTo(mx - 4, my);
      ctx.closePath();
      ctx.fill();
    });

    // Bus marker
    if (!hud.busTravelling) {
      const [bx, by] = toMap(dest.busPosition.x, dest.busPosition.z);
      ctx.fillStyle = '#f7f3e8';
      ctx.strokeStyle = '#15603d';
      ctx.lineWidth = 1.5;
      ctx.fillRect(bx - 4, by - 2.5, 8, 5);
      ctx.strokeRect(bx - 4, by - 2.5, 8, 5);
    }

    // Bamboo raft marker in Kuruva
    if (hud.zone === 'kuruva') {
      const [rx, ry] = toMap(hud.boatPos.x, hud.boatPos.z);
      ctx.fillStyle = '#a3cf62';
      ctx.fillRect(rx - 3, ry - 2, 6, 4);
    }

    // Real multiplayer classmates in same zone
    ctx.fillStyle = '#60a5fa';
    hud.otherPlayers
      .filter((p) => p.zone === hud.zone)
      .forEach((p) => {
        const [ox, oy] = toMap(p.x, p.z);
        ctx.beginPath();
        ctx.arc(ox, oy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });

    // Local Player Arrow
    const [px, py] = toMap(hud.playerPos.x, hud.playerPos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(hud.playerPos.yaw + Math.PI);
    ctx.fillStyle = '#ebb93f';
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(4, 4.5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // North indicator
    ctx.fillStyle = 'rgba(247, 243, 232, 0.72)';
    ctx.font = 'bold 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('N', half, 10);
  }, [hud, collectedRelics]);

  return (
    <div className="relative w-32 h-32 rounded-xl overflow-hidden border border-[#e5b13a]/45 shadow-lg bg-[#0c2319]">
      <canvas ref={canvasRef} width={128} height={128} className="w-full h-full block" />
      <div className="absolute bottom-1 left-0 right-0 text-center text-[10px] font-medium text-[#f7f3e8]/80 pointer-events-none truncate px-1">
        {DESTINATIONS[hud.zone].shortTitle}
      </div>
    </div>
  );
}
