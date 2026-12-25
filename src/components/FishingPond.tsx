import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Fish, Pause, Play, RotateCcw } from 'lucide-react';
import { WheelEntry, WheelSettings } from '../types/wheel';
import { playCatchSound, playSplashSound, playWinFanfare } from '../utils/audio';

interface FishingPondProps {
  entries: WheelEntry[];
  colors: string[];
  settings: WheelSettings;
  castTrigger: number;
  autoFish: boolean;
  hideCaught: boolean;
  spotlight: { name: string; catchNumber: number; color: string } | null;
  onCastStart: () => void;
  onCatchEnd: (entry: WheelEntry) => void;
  onToggleAutoFish: () => void;
  onToggleHideCaught: () => void;
  onReleaseAll: () => void;
}

type HookPhase = 'IDLE' | 'DROPPING' | 'BITING' | 'REELING' | 'CAUGHT';

interface FishEntity {
  id: string;
  entry: WheelEntry;
  x: number; // normalized 0..1 of pond width
  y: number; // normalized water depth 0..1 (0 = surface, 1 = bed)
  vx: number;
  dir: 1 | -1;
  tailPhase: number;
  bobPhase: number;
  scale: number;
  bodyColor: string;
  finColor: string;
  stripeColor: string;
}

interface Bubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  alpha: number;
  drift: number;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

interface SplashDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

interface LilyPad {
  x: number; // 0..1
  size: number;
  angle: number;
  hasFlower: boolean;
  flowerColor: string;
}

const FISH_PALETTES: Array<{ body: string; fin: string; stripe: string }> = [
  { body: '#F7B917', fin: '#FFE07A', stripe: '#D97706' }, // Golden koi
  { body: '#F97316', fin: '#FDBA74', stripe: '#FFFFFF' }, // Clown goldfish
  { body: '#EF4444', fin: '#FCA5A5', stripe: '#FEE2E2' }, // Vermilion carp
  { body: '#10B981', fin: '#A7F3D0', stripe: '#065F46' }, // Jade fish
  { body: '#EAB308', fin: '#FEF08A', stripe: '#713F12' }, // Sunburst perch
  { body: '#EC4899', fin: '#FBCFE8', stripe: '#FFFFFF' }, // Lotus rose fish
  { body: '#38BDF8', fin: '#BAE6FD', stripe: '#0284C7' }, // Sky tetra
  { body: '#A3E635', fin: '#ECFCCB', stripe: '#3F6212' }, // Olive lime fish
];

const LILY_PADS: LilyPad[] = [
  { x: 0.11, size: 22, angle: 0.5, hasFlower: true, flowerColor: '#FBCFE8' },
  { x: 0.16, size: 15, angle: 1.9, hasFlower: false, flowerColor: '#FFFFFF' },
  { x: 0.86, size: 24, angle: 2.5, hasFlower: true, flowerColor: '#FCEB8C' },
  { x: 0.92, size: 16, angle: 0.9, hasFlower: false, flowerColor: '#FBCFE8' },
];

function drawFishShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  height: number,
  dir: 1 | -1,
  tailWag: number,
  bodyColor: string,
  finColor: string,
  stripeColor: string,
  isHooked: boolean,
  rotation = 0
) {
  ctx.save();
  ctx.translate(x, y);
  if (rotation !== 0) ctx.rotate(rotation);
  if (dir === -1 && !isHooked) {
    ctx.scale(-1, 1);
  }

  // Soft underwater shadow
  ctx.save();
  ctx.fillStyle = 'rgba(4, 28, 38, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, height * 0.45, length * 0.48, height * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Tail fin (animated wag)
  ctx.fillStyle = finColor;
  ctx.beginPath();
  const tailBaseX = -length * 0.42;
  const wagOffset = Math.sin(tailWag) * (isHooked ? 9 : 5.5);
  ctx.moveTo(tailBaseX, 0);
  ctx.quadraticCurveTo(tailBaseX - length * 0.18, -height * 0.45 + wagOffset * 0.5, tailBaseX - length * 0.34, -height * 0.62 + wagOffset);
  ctx.quadraticCurveTo(tailBaseX - length * 0.22, wagOffset * 0.4, tailBaseX - length * 0.34, height * 0.62 + wagOffset);
  ctx.quadraticCurveTo(tailBaseX - length * 0.18, height * 0.45 + wagOffset * 0.5, tailBaseX, 0);
  ctx.closePath();
  ctx.fill();

  // Dorsal fin
  ctx.fillStyle = finColor;
  ctx.beginPath();
  ctx.moveTo(-length * 0.18, -height * 0.42);
  ctx.quadraticCurveTo(-length * 0.02, -height * 0.92, length * 0.18, -height * 0.42);
  ctx.closePath();
  ctx.fill();

  // Main body
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.ellipse(0, 0, length * 0.5, height * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle decorative stripe
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, length * 0.5, height * 0.5, 0, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.ellipse(length * 0.05, height * 0.28, length * 0.42, height * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = stripeColor;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.ellipse(-length * 0.06, 0, length * 0.09, height * 0.58, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();

  // Outline for crisp contrast against teal water
  ctx.strokeStyle = 'rgba(15, 23, 20, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, length * 0.5, height * 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Pectoral fin
  ctx.fillStyle = finColor;
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  ctx.ellipse(-length * 0.02, height * 0.18, length * 0.15, height * 0.16, 0.45 + Math.sin(tailWag * 0.8) * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Eye
  const eyeX = length * 0.28;
  const eyeY = -height * 0.11;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, Math.max(3, height * 0.16), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#181C16';
  ctx.beginPath();
  ctx.arc(eyeX + 1, eyeY, Math.max(1.8, height * 0.095), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(eyeX + 1.5, eyeY - 1, Math.max(0.8, height * 0.04), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export const FishingPond: React.FC<FishingPondProps> = ({
  entries,
  colors,
  settings,
  castTrigger,
  autoFish,
  hideCaught,
  spotlight,
  onCastStart,
  onCatchEnd,
  onToggleAutoFish,
  onToggleHideCaught,
  onReleaseAll,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const activeEntries = useMemo(() => entries.filter((e) => !e.hidden), [entries]);
  const hiddenCount = entries.length - activeEntries.length;

  const fishListRef = useRef<FishEntity[]>([]);
  const bubblesRef = useRef<Bubble[]>([]);
  const ripplesRef = useRef<Ripple[]>([]);
  const splashDropsRef = useRef<SplashDrop[]>([]);

  const phaseRef = useRef<HookPhase>('IDLE');
  const phaseTimerRef = useRef<number>(0);
  const hookPosRef = useRef<{ x: number; y: number; startX: number; startY: number; targetX: number; targetY: number }>({
    x: 0.5,
    y: 0.14,
    startX: 0.5,
    startY: 0.14,
    targetX: 0.5,
    targetY: 0.55,
  });
  const targetFishIdRef = useRef<string | null>(null);
  const caughtEntryRef = useRef<WheelEntry | null>(null);
  const hoverPointRef = useRef<{ x: number; y: number } | null>(null);
  const lastCastTriggerRef = useRef<number>(castTrigger);
  const timeRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const onCastStartRef = useRef(onCastStart);
  onCastStartRef.current = onCastStart;
  const onCatchEndRef = useRef(onCatchEnd);
  onCatchEndRef.current = onCatchEnd;
  const activeEntriesRef = useRef(activeEntries);
  activeEntriesRef.current = activeEntries;
  const autoFishRef = useRef(autoFish);
  autoFishRef.current = autoFish;
  const hideCaughtRef = useRef(hideCaught);
  hideCaughtRef.current = hideCaught;

  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }, []);

  // Wait for Noto Sans Khmer font before drawing canvas labels
  useEffect(() => {
    let mounted = true;
    document.fonts?.ready.then(() => {
      if (mounted) setFontsLoaded(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Keep swimming fish entities synced cleanly with activeEntries
  useEffect(() => {
    const existingMap = new Map(fishListRef.current.map((f) => [f.id, f]));
    const count = activeEntries.length;
    const laneCount = Math.min(6, Math.max(2, Math.ceil(count / 5)));

    fishListRef.current = activeEntries.map((entry, idx) => {
      const prev = existingMap.get(entry.id);
      if (prev) {
        return { ...prev, entry };
      }
      const palette = FISH_PALETTES[idx % FISH_PALETTES.length];
      const useCustomColor = entry.color || (colors.length > 0 && idx % 3 === 0 ? colors[idx % colors.length] : null);
      const lane = idx % laneCount;
      const laneBand = 0.72 / laneCount;
      const baseY = 0.14 + lane * laneBand + Math.random() * (laneBand * 0.65);
      const dir: 1 | -1 = idx % 2 === 0 ? 1 : -1;
      return {
        id: entry.id,
        entry,
        x: 0.08 + ((idx * 0.273 + Math.random() * 0.14) % 0.84),
        y: Math.max(0.14, Math.min(0.86, baseY)),
        vx: 0.028 + Math.random() * 0.036,
        dir,
        tailPhase: Math.random() * Math.PI * 2,
        bobPhase: Math.random() * Math.PI * 2,
        scale: count > 22 ? 0.86 : count > 14 ? 0.94 : 1.05,
        bodyColor: useCustomColor || palette.body,
        finColor: palette.fin,
        stripeColor: palette.stripe,
      };
    });

    // Clear target if it vanished
    if (
      targetFishIdRef.current &&
      !activeEntries.some((e) => e.id === targetFishIdRef.current) &&
      phaseRef.current !== 'REELING' &&
      phaseRef.current !== 'CAUGHT'
    ) {
      targetFishIdRef.current = null;
      phaseRef.current = 'IDLE';
      setIsBusy(false);
    }
  }, [activeEntries, colors]);

  // Seed ambient bubbles once
  useEffect(() => {
    if (bubblesRef.current.length === 0) {
      bubblesRef.current = Array.from({ length: 18 }, () => ({
        x: Math.random(),
        y: 0.1 + Math.random() * 0.88,
        r: 2 + Math.random() * 4.5,
        vy: 0.03 + Math.random() * 0.05,
        alpha: 0.22 + Math.random() * 0.35,
        drift: Math.random() * Math.PI * 2,
      }));
    }
  }, []);

  const startCast = useCallback(
    (clickNormX?: number, clickNormWaterY?: number) => {
      if (phaseRef.current !== 'IDLE') return;
      const pool = fishListRef.current;
      if (pool.length === 0) return;

      // Always pick fairly at random from active fish in the pond
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      targetFishIdRef.current = chosen.id;
      caughtEntryRef.current = chosen.entry;

      const targetX =
        clickNormX !== undefined
          ? Math.max(0.12, Math.min(0.88, clickNormX))
          : Math.max(0.16, Math.min(0.84, chosen.x));
      const targetWaterY =
        clickNormWaterY !== undefined
          ? Math.max(0.22, Math.min(0.76, clickNormWaterY))
          : Math.max(0.24, Math.min(0.72, chosen.y));

      hookPosRef.current = {
        x: 0.5,
        y: 0.0,
        startX: 0.5,
        startY: 0.0,
        targetX,
        targetY: targetWaterY,
      };

      phaseRef.current = 'DROPPING';
      phaseTimerRef.current = 0;
      setIsBusy(true);
      onCastStartRef.current();

      // Add immediate splash ripple & droplets where line hits water
      ripplesRef.current.push({
        x: targetX,
        y: 0,
        r: 4,
        maxR: 54,
        alpha: 0.9,
      });
      for (let i = 0; i < 10; i++) {
        splashDropsRef.current.push({
          x: targetX,
          y: 0,
          vx: (Math.random() - 0.5) * 0.16,
          vy: -(0.14 + Math.random() * 0.16),
          r: 2 + Math.random() * 2.5,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.2,
        });
      }

      playSplashSound(settingsRef.current.soundPreset, settingsRef.current.soundVolume);
    },
    []
  );

  // Trigger cast when parent increments castTrigger (Spacebar or Auto-Fish loop)
  useEffect(() => {
    if (castTrigger !== lastCastTriggerRef.current) {
      lastCastTriggerRef.current = castTrigger;
      startCast();
    }
  }, [castTrigger, startCast]);

  // Main Canvas animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 800;
    let height = 500;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(300, Math.floor(rect.width));
      height = Math.max(320, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    const draw = (now: number) => {
      const dt = Math.min(0.05, lastFrameRef.current ? (now - lastFrameRef.current) / 1000 : 0.016);
      lastFrameRef.current = now;
      timeRef.current += dt;

      const t = timeRef.current;
      const surfaceY = Math.round(height * 0.27);
      const pondHeight = height - surfaceY;
      const rodBaseX = width * 0.5;
      const dockY = surfaceY - 12;

      // ─── 1. Update Simulation State ──────────────────────────────────────
      const fastFactor = autoFishRef.current ? 1.65 : 1.0;
      const phase = phaseRef.current;

      if (phase === 'DROPPING') {
        phaseTimerRef.current += dt * fastFactor;
        const dur = prefersReducedMotion ? 0.16 : 0.52;
        const p = Math.min(1, phaseTimerRef.current / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        hookPosRef.current.x =
          hookPosRef.current.startX + (hookPosRef.current.targetX - hookPosRef.current.startX) * eased;
        hookPosRef.current.y = eased * hookPosRef.current.targetY;

        if (p >= 1) {
          phaseRef.current = 'BITING';
          phaseTimerRef.current = 0;
          ripplesRef.current.push({
            x: hookPosRef.current.x,
            y: 0,
            r: 6,
            maxR: 62,
            alpha: 0.75,
          });
        }
      } else if (phase === 'BITING') {
        phaseTimerRef.current += dt * fastFactor;
        const dur = prefersReducedMotion ? 0.12 : 0.45;
        if (phaseTimerRef.current >= dur) {
          phaseRef.current = 'REELING';
          phaseTimerRef.current = 0;
          // Burst of excitement bubbles
          for (let i = 0; i < 8; i++) {
            bubblesRef.current.push({
              x: hookPosRef.current.x + (Math.random() - 0.5) * 0.04,
              y: hookPosRef.current.y + (Math.random() - 0.5) * 0.04,
              r: 2.5 + Math.random() * 4,
              vy: 0.08 + Math.random() * 0.06,
              alpha: 0.72,
              drift: Math.random() * Math.PI * 2,
            });
          }
          playSplashSound(settingsRef.current.soundPreset, settingsRef.current.soundVolume * 0.75);
        }
      } else if (phase === 'REELING') {
        phaseTimerRef.current += dt * fastFactor;
        const dur = prefersReducedMotion ? 0.18 : 0.65;
        const p = Math.min(1, phaseTimerRef.current / dur);
        const eased = p * p * (3 - 2 * p);
        const prevY = hookPosRef.current.y;
        hookPosRef.current.x =
          hookPosRef.current.targetX + (0.5 - hookPosRef.current.targetX) * eased;
        hookPosRef.current.y = hookPosRef.current.targetY * (1 - eased) - eased * 0.16;

        // Splash exiting water surface
        if (prevY >= 0 && hookPosRef.current.y < 0) {
          ripplesRef.current.push({
            x: hookPosRef.current.x,
            y: 0,
            r: 5,
            maxR: 68,
            alpha: 0.95,
          });
          for (let i = 0; i < 12; i++) {
            splashDropsRef.current.push({
              x: hookPosRef.current.x,
              y: 0,
              vx: (Math.random() - 0.5) * 0.18,
              vy: -(0.16 + Math.random() * 0.2),
              r: 2 + Math.random() * 3,
              life: 0,
              maxLife: 0.45 + Math.random() * 0.25,
            });
          }
        }

        if (p >= 1) {
          phaseRef.current = 'CAUGHT';
          phaseTimerRef.current = 0;
          if (activeEntriesRef.current.length <= 1 && hideCaughtRef.current) {
            playWinFanfare(settingsRef.current.soundPreset, settingsRef.current.soundVolume);
          } else {
            playCatchSound(settingsRef.current.soundPreset, settingsRef.current.soundVolume);
          }
        }
      } else if (phase === 'CAUGHT') {
        phaseTimerRef.current += dt;
        const dur = autoFishRef.current ? 0.22 : 0.28;
        if (phaseTimerRef.current >= dur) {
          const entry = caughtEntryRef.current;
          phaseRef.current = 'IDLE';
          targetFishIdRef.current = null;
          caughtEntryRef.current = null;
          hookPosRef.current.x = 0.5;
          hookPosRef.current.y = 0;
          setIsBusy(false);
          if (entry) {
            onCatchEndRef.current(entry);
          }
        }
      }

      // Update swimming fish
      const targetId = targetFishIdRef.current;
      fishListRef.current.forEach((fish) => {
        const isTarget = fish.id === targetId && (phase === 'DROPPING' || phase === 'BITING');
        if (fish.id === targetId && (phase === 'REELING' || phase === 'CAUGHT')) {
          fish.tailPhase += dt * 18;
          return;
        }

        if (isTarget) {
          // Chosen fish excitedly swims straight toward the dangling bait hook
          const dx = hookPosRef.current.x - fish.x;
          const dy = hookPosRef.current.y - fish.y;
          const speed = autoFishRef.current ? 4.8 : 3.2;
          fish.x += dx * Math.min(1, dt * speed);
          fish.y += dy * Math.min(1, dt * speed);
          if (Math.abs(dx) > 0.004) fish.dir = dx >= 0 ? 1 : -1;
          fish.tailPhase += dt * 14;
        } else {
          const speedMul = prefersReducedMotion ? 0.35 : 1;
          fish.x += fish.vx * fish.dir * dt * speedMul;
          if (fish.x > 0.92) {
            fish.x = 0.92;
            fish.dir = -1;
          } else if (fish.x < 0.08) {
            fish.x = 0.08;
            fish.dir = 1;
          }
          fish.tailPhase += dt * (4.5 + fish.vx * 35) * speedMul;
          fish.bobPhase += dt * 1.8 * speedMul;
        }
      });

      // Update bubbles
      bubblesRef.current = bubblesRef.current.filter((b) => {
        b.y -= b.vy * dt * (prefersReducedMotion ? 0.4 : 1);
        b.x += Math.sin(t * 2 + b.drift) * 0.008 * dt;
        if (b.y < 0.02) {
          if (bubblesRef.current.length <= 20) {
            b.y = 0.94 + Math.random() * 0.05;
            b.x = 0.06 + Math.random() * 0.88;
            return true;
          }
          return false;
        }
        return true;
      });

      // Update ripples
      ripplesRef.current = ripplesRef.current.filter((rp) => {
        rp.r += 78 * dt;
        rp.alpha = Math.max(0, 1 - rp.r / rp.maxR);
        return rp.alpha > 0.02;
      });

      // Update splash droplets
      splashDropsRef.current = splashDropsRef.current.filter((d) => {
        d.life += dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 0.65 * dt;
        return d.life < d.maxLife;
      });

      // ─── 2. Paint Sky, Banks & Bamboo Dock ───────────────────────────────
      ctx.clearRect(0, 0, width, height);

      // Soft warm sunlit sky harmonized with Picker Wheel olive palette
      const skyGrad = ctx.createLinearGradient(0, 0, 0, surfaceY);
      skyGrad.addColorStop(0, '#DCE9DA');
      skyGrad.addColorStop(0.58, '#ECF3E8');
      skyGrad.addColorStop(1, '#F7F3DC');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, surfaceY + 4);

      // Subtle distant hills
      ctx.fillStyle = '#B9C7A8';
      ctx.beginPath();
      ctx.moveTo(0, surfaceY);
      ctx.quadraticCurveTo(width * 0.16, surfaceY - 38, width * 0.36, surfaceY - 12);
      ctx.quadraticCurveTo(width * 0.62, surfaceY - 46, width * 0.85, surfaceY - 14);
      ctx.quadraticCurveTo(width * 0.95, surfaceY - 26, width, surfaceY - 6);
      ctx.lineTo(width, surfaceY + 2);
      ctx.lineTo(0, surfaceY + 2);
      ctx.closePath();
      ctx.fill();

      // Closer lush olive bank strip
      ctx.fillStyle = '#738C3B';
      ctx.beginPath();
      ctx.moveTo(0, surfaceY);
      ctx.quadraticCurveTo(width * 0.2, surfaceY - 14, width * 0.45, surfaceY - 5);
      ctx.quadraticCurveTo(width * 0.72, surfaceY - 16, width, surfaceY - 3);
      ctx.lineTo(width, surfaceY + 4);
      ctx.lineTo(0, surfaceY + 4);
      ctx.closePath();
      ctx.fill();

      // Swaying reeds on left and right banks
      const reedGroups = [
        { x: 0.04, h: 48, tilt: -0.1 },
        { x: 0.065, h: 60, tilt: 0.08 },
        { x: 0.09, h: 42, tilt: 0.15 },
        { x: 0.91, h: 46, tilt: -0.12 },
        { x: 0.938, h: 62, tilt: -0.06 },
        { x: 0.96, h: 40, tilt: 0.12 },
      ];
      reedGroups.forEach((rg, idx) => {
        const rx = width * rg.x;
        const sway = Math.sin(t * 1.4 + idx) * (prefersReducedMotion ? 1.5 : 5);
        ctx.strokeStyle = idx % 2 === 0 ? '#3F6212' : '#245308';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rx, surfaceY + 2);
        ctx.quadraticCurveTo(rx + sway * 0.5 + rg.tilt * 18, surfaceY - rg.h * 0.5, rx + sway + rg.tilt * 30, surfaceY - rg.h);
        ctx.stroke();

        // Cattail head on taller reeds
        if (rg.h > 50) {
          ctx.fillStyle = '#5C3A21';
          ctx.beginPath();
          ctx.ellipse(rx + sway + rg.tilt * 26, surfaceY - rg.h + 10, 4, 10, rg.tilt * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Wooden dock in center
      const dockW = Math.min(130, width * 0.24);
      const dockX = rodBaseX - dockW / 2;
      // Support posts
      ctx.fillStyle = '#4A311B';
      ctx.fillRect(dockX + 10, dockY + 8, 9, 26);
      ctx.fillRect(dockX + dockW - 19, dockY + 8, 9, 26);
      // Dock deck planks
      ctx.fillStyle = '#8B5A2B';
      drawRoundedRect(ctx, dockX, dockY, dockW, 11, 3);
      ctx.fill();
      ctx.strokeStyle = '#5C3A21';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Fishing rod tip computation (bends dramatically during BITING / REELING)
      const isPulling = phase === 'BITING' || phase === 'REELING' || phase === 'CAUGHT';
      const bendAmount = isPulling ? 18 + Math.sin(t * 22) * 3 : 2 + Math.sin(t * 1.6) * 1.5;
      const rodButtX = rodBaseX - 18;
      const rodButtY = dockY - 12;
      const rodTipX = rodBaseX + 44 + (phase === 'DROPPING' ? 6 : 0);
      const rodTipY = dockY - 58 + bendAmount;

      // Simple friendly angler hat & silhouette sitting on dock
      ctx.fillStyle = '#245308';
      drawRoundedRect(ctx, rodBaseX - 24, dockY - 26, 22, 26, 6);
      ctx.fill();
      // Head
      ctx.fillStyle = '#F3C79B';
      ctx.beginPath();
      ctx.arc(rodBaseX - 13, dockY - 34, 8.5, 0, Math.PI * 2);
      ctx.fill();
      // Classic conical bamboo hat (ដួនខ្មែរ)
      ctx.fillStyle = '#EAB308';
      ctx.beginPath();
      ctx.moveTo(rodBaseX - 29, dockY - 38);
      ctx.lineTo(rodBaseX - 13, dockY - 52);
      ctx.lineTo(rodBaseX + 3, dockY - 38);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#854D0E';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Curved fishing rod
      ctx.strokeStyle = '#5C3A21';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(rodButtX, rodButtY);
      ctx.quadraticCurveTo(rodBaseX + 12, dockY - 62, rodTipX, rodTipY);
      ctx.stroke();

      // ─── 3. Paint Pond Water Layers ──────────────────────────────────────
      const waterGrad = ctx.createLinearGradient(0, surfaceY, 0, height);
      waterGrad.addColorStop(0, '#36A3C2');
      waterGrad.addColorStop(0.22, '#1B7B99');
      waterGrad.addColorStop(0.62, '#10546B');
      waterGrad.addColorStop(1, '#093444');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, surfaceY, width, pondHeight);

      // Gentle caustic sunlight rays drifting underwater
      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = '#E0F7FF';
      for (let i = 0; i < 5; i++) {
        const rayX = width * (0.1 + i * 0.2) + Math.sin(t * 0.6 + i * 1.3) * 18;
        ctx.beginPath();
        ctx.moveTo(rayX - 22, surfaceY);
        ctx.lineTo(rayX + 22, surfaceY);
        ctx.lineTo(rayX + 78, height);
        ctx.lineTo(rayX + 8, height);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Pond bed smooth pebbles & seagrass
      ctx.fillStyle = '#072733';
      ctx.fillRect(0, height - 18, width, 18);
      for (let i = 0; i < 16; i++) {
        const px = ((i * 73 + 21) % 98) * (width / 100);
        const pw = 14 + (i % 4) * 8;
        const ph = 6 + (i % 3) * 3;
        ctx.fillStyle = i % 2 === 0 ? '#114252' : '#0E3746';
        ctx.beginPath();
        ctx.ellipse(px, height - 10 + (i % 3) * 2, pw, ph, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Gentle underwater kelp blades
      [0.06, 0.14, 0.84, 0.93].forEach((kx, idx) => {
        const bx = width * kx;
        const sway = Math.sin(t * 1.2 + idx * 1.8) * (prefersReducedMotion ? 2 : 9);
        ctx.strokeStyle = 'rgba(74, 158, 128, 0.42)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, height - 6);
        ctx.quadraticCurveTo(bx + sway, height - 55, bx - sway * 0.6, height - 96);
        ctx.stroke();
      });

      // Rising bubbles
      bubblesRef.current.forEach((b) => {
        const bx = b.x * width;
        const by = surfaceY + b.y * pondHeight;
        ctx.strokeStyle = `rgba(214, 245, 255, ${b.alpha})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(bx, by, b.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha * 0.45})`;
        ctx.beginPath();
        ctx.arc(bx - b.r * 0.3, by - b.r * 0.3, b.r * 0.25, 0, Math.PI * 2);
        ctx.fill();
      });

      // Surface wave highlight ribbon
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 247, 255, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 18) {
        const wy = surfaceY + Math.sin(x * 0.025 + t * 2.1) * (prefersReducedMotion ? 1 : 3);
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
      ctx.restore();

      // Expanding surface ripples
      ripplesRef.current.forEach((rp) => {
        ctx.save();
        ctx.strokeStyle = `rgba(224, 247, 255, ${rp.alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(rp.x * width, surfaceY + 2, rp.r, rp.r * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      // Floating lily pads
      LILY_PADS.forEach((pad, idx) => {
        const px = pad.x * width;
        const py = surfaceY + 4 + Math.sin(t * 1.1 + idx) * (prefersReducedMotion ? 0.5 : 2);
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(1, 0.42);
        ctx.fillStyle = '#4E8232';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, pad.size, pad.angle + 0.35, pad.angle + Math.PI * 2 - 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#245308';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        if (pad.hasFlower) {
          ctx.fillStyle = pad.flowerColor;
          for (let p = 0; p < 6; p++) {
            const a = (p / 6) * Math.PI * 2;
            ctx.beginPath();
            ctx.ellipse(Math.cos(a) * 6, Math.sin(a) * 6, 6, 3.2, a, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#F7B917';
          ctx.beginPath();
          ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // Hover preview target ring on water surface when idle
      if (phase === 'IDLE' && hoverPointRef.current && fishListRef.current.length > 0) {
        const hx = hoverPointRef.current.x * width;
        const hy = surfaceY + hoverPointRef.current.y * pondHeight;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(hx, hy, 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // ─── 4. Fishing Line & Hook ──────────────────────────────────────────
      const hookScreenX =
        phase === 'IDLE'
          ? rodTipX + Math.sin(t * 1.9) * (prefersReducedMotion ? 1 : 6)
          : hookPosRef.current.x * width;
      const hookScreenY =
        phase === 'IDLE'
          ? surfaceY - 12 + Math.cos(t * 1.9) * (prefersReducedMotion ? 0.5 : 3)
          : surfaceY + hookPosRef.current.y * pondHeight;

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(rodTipX, rodTipY);
      const midX = (rodTipX + hookScreenX) / 2;
      const midY = (rodTipY + hookScreenY) / 2 + (phase === 'IDLE' ? 14 : 4);
      ctx.quadraticCurveTo(midX, midY, hookScreenX, hookScreenY);
      ctx.stroke();

      // Red & white fishing bobber at water line when casting/biting
      if (phase === 'DROPPING' || phase === 'BITING') {
        const bobDip = phase === 'BITING' ? Math.sin(t * 28) * 5 : Math.sin(t * 5) * 2;
        const bx = hookScreenX;
        const by = surfaceY + bobDip;
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(bx, by, 6.5, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(bx, by, 6.5, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = '#181C16';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Metallic J-Hook
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hookScreenX, hookScreenY - 6);
      ctx.lineTo(hookScreenX, hookScreenY + 7);
      ctx.arc(hookScreenX - 4.5, hookScreenY + 7, 4.5, 0, Math.PI, false);
      ctx.stroke();
      ctx.restore();

      // ─── 5. Paint Swimming Fish & Name Labels ────────────────────────────
      const baseLen = Math.max(46, Math.min(68, width * 0.085));
      const baseH = baseLen * 0.56;
      const fontSize = Math.max(11, Math.min(13, width < 520 ? 11 : 12.5));
      ctx.font = `600 ${fontSize}px "Noto Sans Khmer", "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      let hookedFish: FishEntity | null = null;

      fishListRef.current.forEach((fish) => {
        if (fish.id === targetId && (phase === 'REELING' || phase === 'CAUGHT')) {
          hookedFish = fish;
          return;
        }
        const fx = fish.x * width;
        const fy = surfaceY + fish.y * pondHeight + Math.sin(fish.bobPhase) * (prefersReducedMotion ? 1 : 4.5);
        const len = baseLen * fish.scale;
        const fh = baseH * fish.scale;
        const isHighlighted = fish.id === targetId && phase === 'BITING';

        drawFishShape(
          ctx,
          fx,
          fy,
          len,
          fh,
          fish.dir,
          fish.tailPhase,
          fish.bodyColor,
          fish.finColor,
          fish.stripeColor,
          false,
          isHighlighted ? Math.sin(t * 25) * 0.14 : 0
        );

        // Clean high-contrast name tag hovering neatly above fish
        const shortLabel =
          fish.entry.label.length > 18 ? fish.entry.label.slice(0, 17) + '…' : fish.entry.label;
        const textW = ctx.measureText(shortLabel).width;
        const padX = 7;
        const tagW = textW + padX * 2;
        const tagH = fontSize + 9;
        const tagX = fx - tagW / 2;
        const tagY = fy - fh * 0.62 - tagH - 3;

        ctx.fillStyle = isHighlighted ? '#F7B917' : 'rgba(255, 255, 255, 0.9)';
        drawRoundedRect(ctx, tagX, tagY, tagW, tagH, 6);
        ctx.fill();
        ctx.strokeStyle = isHighlighted ? '#245308' : 'rgba(15, 34, 42, 0.25)';
        ctx.lineWidth = isHighlighted ? 1.6 : 1;
        ctx.stroke();

        ctx.fillStyle = '#181C16';
        ctx.fillText(shortLabel, fx, tagY + tagH / 2 + 0.5);
      });

      // Draw hooked fish dangling energetically from the hook
      if (hookedFish) {
        const hf = hookedFish as FishEntity;
        const len = baseLen * 1.18;
        const fh = baseH * 1.18;
        const fx = hookScreenX;
        const fy = hookScreenY + len * 0.34;

        drawFishShape(
          ctx,
          fx,
          fy,
          len,
          fh,
          1,
          hf.tailPhase,
          hf.bodyColor,
          hf.finColor,
          hf.stripeColor,
          true,
          -Math.PI / 2 + Math.sin(t * 16) * 0.14
        );

        // Highlighted name plate next to caught fish
        const label = hf.entry.label;
        ctx.font = `700 ${Math.max(13, fontSize + 2)}px "Noto Sans Khmer", "Plus Jakarta Sans", sans-serif`;
        const tw = ctx.measureText(label).width;
        const bw = tw + 20;
        const bh = 28;
        const bx = Math.max(12, Math.min(width - bw - 12, fx - bw / 2));
        const by = Math.max(10, fy - len * 0.65 - bh);

        ctx.fillStyle = '#F7B917';
        drawRoundedRect(ctx, bx, by, bw, bh, 8);
        ctx.fill();
        ctx.strokeStyle = '#245308';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#181C16';
        ctx.fillText(label, bx + bw / 2, by + bh / 2 + 0.5);
      }

      // Splash droplets exiting/entering water
      splashDropsRef.current.forEach((d) => {
        const alpha = Math.max(0, 1 - d.life / d.maxLife);
        ctx.fillStyle = `rgba(224, 247, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(d.x * width, surfaceY + d.y * pondHeight, d.r, 0, Math.PI * 2);
        ctx.fill();
      });

      rafRef.current = window.requestAnimationFrame(draw);
    };

    rafRef.current = window.requestAnimationFrame(draw);
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      observer.disconnect();
    };
  }, [fontsLoaded, prefersReducedMotion]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || activeEntries.length === 0 || isBusy) return;
    const rect = canvas.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width;
    const surfaceY = rect.height * 0.27;
    const pondHeight = rect.height - surfaceY;
    const rawWaterY = (e.clientY - rect.top - surfaceY) / Math.max(1, pondHeight);
    startCast(normX, rawWaterY > 0.08 ? rawWaterY : undefined);
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || activeEntries.length === 0) {
      hoverPointRef.current = null;
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width;
    const surfaceY = rect.height * 0.27;
    const pondHeight = rect.height - surfaceY;
    const normWaterY = (e.clientY - rect.top - surfaceY) / Math.max(1, pondHeight);
    if (normWaterY > 0.04 && normWaterY < 0.94) {
      hoverPointRef.current = { x: normX, y: normWaterY };
    } else {
      hoverPointRef.current = null;
    }
  };

  const isKm = settings.language === 'km';
  const totalCount = entries.length;
  const pondEmpty = activeEntries.length === 0;

  return (
    <div className="w-full max-w-4xl flex flex-col gap-3">
      {/* Pond Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isBusy || pondEmpty}
            onClick={() => startCast()}
            className="min-h-[42px] px-4 py-2 rounded font-semibold text-sm bg-[#245308] hover:bg-[#1B4006] disabled:opacity-45 disabled:cursor-not-allowed text-white flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-sm"
          >
            <Fish className="w-4 h-4" />
            <span>{isKm ? 'ស្ទូចត្រី' : 'Cast Hook'}</span>
          </button>

          <button
            type="button"
            disabled={totalCount === 0}
            onClick={onToggleAutoFish}
            className={`min-h-[42px] px-4 py-2 rounded font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap border ${
              autoFish
                ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white border-[#B91C1C]'
                : 'bg-[#F7B917] hover:bg-[#eab015] text-[#181C16] border-[#D99F0E]'
            }`}
          >
            {autoFish ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>
              {autoFish
                ? isKm
                  ? 'បញ្ឈប់អូតូ'
                  : 'Stop Auto'
                : isKm
                  ? 'ស្ទូចអូតូ'
                  : 'Auto-Fish'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleHideCaught}
            className={`min-h-[42px] px-3 py-2 rounded text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border ${
              hideCaught
                ? 'bg-[#EEF3E8] text-[#245308] border-[#96A38C]'
                : 'bg-white text-[#4C5744] border-[#CBD3C4]'
            }`}
          >
            {hideCaught ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>
              {isKm ? 'លាក់ត្រីដែលចាប់បាន' : 'Hide Caught'}
            </span>
          </button>

          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={onReleaseAll}
              className="min-h-[42px] px-3 py-2 rounded text-xs font-semibold bg-white hover:bg-[#F7FAF4] text-[#245308] border border-[#96A38C] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isKm ? 'លែងត្រីទាំងអស់' : 'Release All'}</span>
            </button>
          )}
        </div>

        <div className="text-xs font-medium text-[#343E2D] font-mono-num whitespace-nowrap">
          {isKm
            ? `នៅសល់ ${activeEntries.length} / ${totalCount} ត្រី`
            : `${activeEntries.length} / ${totalCount} fish left`}
        </div>
      </div>

      {/* Animated Pond Stage */}
      <div
        ref={containerRef}
        className="relative w-full h-[460px] sm:h-[520px] rounded-xl overflow-hidden border border-[#96A38C] shadow-sm bg-[#0E4D64] select-none"
      >
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          onMouseMove={handleCanvasMouseMove}
          onMouseLeave={() => {
            hoverPointRef.current = null;
          }}
          className={`w-full h-full block ${!pondEmpty && !isBusy ? 'cursor-crosshair' : 'cursor-default'}`}
        />

        {/* Quiet spotlight banner during auto-fish catch */}
        {spotlight && (
          <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-20 animate-[pwSpotlight_0.35s_ease-out]">
            <div className="bg-[#181C16]/92 text-white px-5 py-2.5 rounded-lg shadow-lg border border-[#F7B917] flex items-center gap-3">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: spotlight.color }}
              />
              <span className="font-mono-num text-xs font-semibold text-[#F7B917]">
                #{spotlight.catchNumber}
              </span>
              <span className="font-display font-semibold text-base sm:text-lg whitespace-nowrap">
                {spotlight.name}
              </span>
            </div>
          </div>
        )}

        {/* Calm hint line along bottom when idle */}
        {!pondEmpty && !isBusy && !autoFish && !spotlight && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#082C38]/75 text-white/90 text-xs font-medium px-3.5 py-1.5 rounded-full whitespace-nowrap">
            {isKm
              ? 'ចុចលើស្រះទឹក ឬចុច Space ដើម្បីស្ទូចត្រី'
              : 'Click pond or press Space to cast hook'}
          </div>
        )}

        {/* Empty Pond State */}
        {pondEmpty && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#093444]/65 backdrop-blur-[2px] p-4">
            <div className="bg-white rounded-xl p-6 max-w-sm w-full text-center shadow-xl border border-[#CBD3C4] space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-[#EEF5E7] flex items-center justify-center text-[#245308]">
                <Fish className="w-6 h-6" />
              </div>
              <h2 className="font-display font-semibold text-xl text-[#181C16]">
                {totalCount === 0
                  ? isKm
                    ? 'មិនទាន់មានឈ្មោះត្រីទេ'
                    : 'Pond is empty'
                  : isKm
                    ? 'ស្ទូចបានត្រីអស់ហើយ!'
                    : 'All fish caught!'}
              </h2>
              <p className="text-sm text-[#55614C]">
                {totalCount === 0
                  ? isKm
                    ? 'សូមបន្ថែមឈ្មោះសិស្សនៅខាងស្តាំ ដើម្បីចាប់ផ្តើម។'
                    : 'Add student names in the Inputs panel to start fishing.'
                  : isKm
                    ? `អ្នកបានស្ទូចសិស្សទាំង ${totalCount} នាក់រួចរាល់។`
                    : `You caught all ${totalCount} entries from the pond.`}
              </p>
              {hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={onReleaseAll}
                  className="w-full min-h-[42px] px-4 py-2 rounded font-semibold text-sm bg-[#245308] hover:bg-[#1B4006] text-white flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{isKm ? 'លែងត្រីទាំងអស់' : 'Release All Fish'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
