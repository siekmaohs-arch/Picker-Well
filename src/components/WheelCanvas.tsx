import React, { useCallback, useEffect, useRef, useState } from 'react';
import { WheelEntry, WheelSettings } from '../types/wheel';
import { playAssignChime, playTickSound, playWinFanfare } from '../utils/audio';

interface WheelCanvasProps {
  entries: WheelEntry[];
  colors: string[];
  settings: WheelSettings;
  isSpinning: boolean;
  onSpinStart: () => void;
  onSpinEnd: (winner: WheelEntry) => void;
  spinTrigger: number; // increment to trigger spin via Spacebar or external button
  spinDurationOverride?: number;
  useAssignChime?: boolean;
  spotlight?: { name: string; teamName: string; color: string } | null;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
}

function getContrastTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#161A14';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.52 ? '#FFFFFF' : '#161A14';
}

function getSliceColor(index: number, total: number, palette: string[], customColor?: string): string {
  if (customColor) return customColor;
  if (palette.length === 0) return '#245308';
  // Prevent last slice matching first slice when total % palette.length === 1
  if (total > 1 && index === total - 1 && total % palette.length === 1 && palette.length > 2) {
    return palette[1];
  }
  return palette[index % palette.length];
}

function truncateToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(text.slice(0, mid) + '…').width <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return lo > 0 ? text.slice(0, lo) + '…' : '…';
}

export const WheelCanvas: React.FC<WheelCanvasProps> = ({
  entries,
  colors,
  settings,
  isSpinning,
  onSpinStart,
  onSpinEnd,
  spinTrigger,
  spinDurationOverride,
  useAssignChime = false,
  spotlight = null,
  onCanvasReady,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rotationRef = useRef<number>(-Math.PI / 2);
  const animFrameRef = useRef<number | null>(null);
  const isSpinningRef = useRef<boolean>(false);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const [canvasSize, setCanvasSize] = useState<number>(580);
  const [fontsLoaded, setFontsLoaded] = useState<boolean>(false);
  const [hoveredPointerLabel, setHoveredPointerLabel] = useState<string>('');

  useEffect(() => {
    onCanvasReady?.(canvasRef.current);
    return () => onCanvasReady?.(null);
  }, [onCanvasReady]);

  const activeEntries = entries.filter((e) => !e.hidden);

  // Wait for Noto Sans Khmer & Plus Jakarta Sans before painting canvas
  useEffect(() => {
    let mounted = true;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (mounted) setFontsLoaded(true);
      });
    } else {
      setFontsLoaded(true);
    }
    return () => {
      mounted = false;
    };
  }, []);

  // Load any custom slice images
  useEffect(() => {
    activeEntries.forEach((entry) => {
      const url = entry.meta?.imageUrl;
      if (url && !imageCacheRef.current.has(url)) {
        const img = new Image();
        img.onload = () => {
          imageCacheRef.current.set(url, img);
          drawWheel(rotationRef.current);
        };
        img.src = url;
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries]);

  // Responsive canvas sizing based on available viewport
  useEffect(() => {
    const updateSize = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const maxByHeight = Math.max(300, window.innerHeight - 170);
      const maxByWidth = Math.max(280, rect.width - 24);
      const size = Math.min(maxByWidth, maxByHeight, 660);
      setCanvasSize(Math.floor(size));
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    if (containerRef.current) observer.observe(containerRef.current);
    window.addEventListener('resize', updateSize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  const getWinnerAtRotation = useCallback(
    (rot: number): { index: number; entry: WheelEntry | null } => {
      const count = activeEntries.length;
      if (count === 0) return { index: -1, entry: null };
      const sliceAngle = (Math.PI * 2) / count;
      const pointerAngle = -Math.PI / 2; // 12 o'clock
      const rel = (((pointerAngle - rot) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const idx = Math.floor(rel / sliceAngle) % count;
      return { index: idx, entry: activeEntries[idx] ?? null };
    },
    [activeEntries]
  );

  const drawWheel = useCallback(
    (rot: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const size = canvasSize;
      if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const outerRadius = size * 0.465;
      const hubRadius = Math.max(36, outerRadius * 0.19);
      const count = activeEntries.length;

      // Subtle drop shadow under the entire wheel
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy + 4, outerRadius, 0, Math.PI * 2);
      ctx.shadowColor = 'rgba(20, 28, 16, 0.18)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#E2E6DE';
      ctx.fill();
      ctx.restore();

      if (count === 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
        ctx.fillStyle = '#CBD3C4';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        ctx.fillStyle = '#33412B';
        ctx.font = '600 16px "Plus Jakarta Sans", "Noto Sans Khmer", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          settings.language === 'km' ? 'សូមបញ្ចូលឈ្មោះដើម្បីបង្វិល' : 'Add entries to spin',
          cx,
          cy - hubRadius - 30
        );
      } else {
        const sliceAngle = (Math.PI * 2) / count;
        const { index: activeIdx } = getWinnerAtRotation(rot);

        // Compute readable font size depending on slice count & radius
        const arcHeight = outerRadius * 0.72 * sliceAngle;
        const baseFont =
          count <= 8
            ? 20
            : count <= 16
              ? 16
              : count <= 28
                ? 13.5
                : count <= 42
                  ? 11.5
                  : 9.5;
        const fontSize = Math.max(8, Math.min(baseFont, arcHeight * 0.62, outerRadius * 0.085));

        for (let i = 0; i < count; i++) {
          const startAngle = rot + i * sliceAngle;
          const endAngle = startAngle + sliceAngle;
          const midAngle = startAngle + sliceAngle / 2;
          const entry = activeEntries[i];
          const fillHex = getSliceColor(i, count, colors, entry.color);

          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, outerRadius, startAngle, endAngle);
          ctx.closePath();
          ctx.fillStyle = fillHex;
          ctx.fill();

          if (settings.showSliceBorders || count <= 1) {
            ctx.lineWidth = 1.25;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
            ctx.stroke();
          }

          // Optional subtle highlight on the slice currently at 12 o'clock while spinning
          if (isSpinning && i === activeIdx) {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, outerRadius, startAngle, endAngle);
            ctx.closePath();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.fill();
            ctx.restore();
          }

          // Draw uploaded image thumbnail if present
          const imgUrl = entry.meta?.imageUrl;
          const cachedImg = imgUrl ? imageCacheRef.current.get(imgUrl) : undefined;
          if (cachedImg) {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, outerRadius, startAngle, endAngle);
            ctx.closePath();
            ctx.clip();

            ctx.translate(cx, cy);
            ctx.rotate(midAngle);
            const imgSize = Math.min(outerRadius * 0.42, arcHeight * 1.4);
            const dist = outerRadius * 0.65;
            ctx.drawImage(cachedImg, dist - imgSize / 2, -imgSize / 2, imgSize, imgSize);
            ctx.restore();
          }

          // Draw slice label radially, always upright
          const displayLabel = settings.mysteryMode ? '?' : entry.label;
          if (displayLabel) {
            ctx.save();
            ctx.translate(cx, cy);
            const normalizedCos = Math.cos(midAngle);
            const textColor = getContrastTextColor(fillHex);
            ctx.fillStyle = textColor;
            ctx.font = `600 ${fontSize}px "Noto Sans Khmer", "Plus Jakarta Sans", sans-serif`;
            ctx.textBaseline = 'middle';

            const outerPad = outerRadius * 0.93;
            const innerPad = hubRadius + 16;
            const maxTextWidth = Math.max(30, outerPad - innerPad);
            const fitted = truncateToWidth(ctx, displayLabel, maxTextWidth);

            if (normalizedCos >= 0) {
              ctx.rotate(midAngle);
              ctx.textAlign = 'right';
              ctx.fillText(fitted, outerPad, 0);
            } else {
              ctx.rotate(midAngle + Math.PI);
              ctx.textAlign = 'left';
              ctx.fillText(fitted, -outerPad, 0);
            }
            ctx.restore();
          }
        }
      }

      // Outer subtle peg markers around the rim (at slice boundaries if <= 48 slices)
      if (count > 1 && count <= 48) {
        const sliceAngle = (Math.PI * 2) / count;
        for (let i = 0; i < count; i++) {
          const a = rot + i * sliceAngle;
          const px = cx + Math.cos(a) * (outerRadius - 4);
          const py = cy + Math.sin(a) * (outerRadius - 4);
          ctx.beginPath();
          ctx.arc(px, py, 2, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.fill();
        }
      }

      // Top 12 o'clock small outer indicator triangle so precision edge spins are crystal clear
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy - outerRadius + 8);
      ctx.lineTo(cx - 7, cy - outerRadius - 6);
      ctx.lineTo(cx + 7, cy - outerRadius - 6);
      ctx.closePath();
      ctx.fillStyle = '#20231F';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.restore();

      // Center iconic SPIN hub with upward-pointing teardrop pointer (matching screenshot)
      ctx.save();
      ctx.translate(cx, cy);

      // Hub shadow
      ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 2;

      // Teardrop + Circle unified silhouette pointing straight UP (-PI/2)
      ctx.beginPath();
      const tipY = -(hubRadius + hubRadius * 0.42);
      const startDeg = -Math.PI / 2 + 0.42;
      const endDeg = -Math.PI / 2 - 0.42 + Math.PI * 2;
      ctx.arc(0, 0, hubRadius, startDeg, endDeg);
      ctx.quadraticCurveTo(-hubRadius * 0.36, -hubRadius * 0.92, 0, tipY);
      ctx.quadraticCurveTo(hubRadius * 0.36, -hubRadius * 0.92, Math.cos(startDeg) * hubRadius, Math.sin(startDeg) * hubRadius);
      ctx.closePath();

      ctx.fillStyle = '#1E201D';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      // "SPIN" label inside center hub
      ctx.fillStyle = '#FFFFFF';
      const spinFont = Math.max(13, Math.round(hubRadius * 0.36));
      ctx.font = `700 ${spinFont}px "Outfit", "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(settings.language === 'km' ? 'បង្វិល' : 'SPIN', 0, 1);
      ctx.restore();
    },
    [
      activeEntries,
      canvasSize,
      colors,
      getWinnerAtRotation,
      isSpinning,
      settings.language,
      settings.mysteryMode,
      settings.showSliceBorders,
    ]
  );

  // Redraw when data, theme, size, or fonts update
  useEffect(() => {
    drawWheel(rotationRef.current);
  }, [drawWheel, fontsLoaded]);

  const startSpin = useCallback(() => {
    if (isSpinningRef.current || activeEntries.length === 0) return;
    isSpinningRef.current = true;
    onSpinStart();

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const effectiveSec = spinDurationOverride ?? settings.spinDuration;
    const durationMs = prefersReduced ? 350 : Math.max(700, effectiveSec * 1000);
    const startRotation = rotationRef.current;

    const count = activeEntries.length;
    const sliceAngle = (Math.PI * 2) / count;
    // Choose an unbiased random winning slice & inner-slice offset (avoid landing right on boundary)
    const targetIndex = Math.floor(Math.random() * count);
    const innerOffset = (0.15 + Math.random() * 0.7) * sliceAngle;
    const targetRelAngle = targetIndex * sliceAngle + innerOffset;
    const pointerAngle = -Math.PI / 2;
    const desiredMod = (((pointerAngle - targetRelAngle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const currentMod = ((startRotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    let deltaMod = desiredMod - currentMod;
    if (deltaMod <= 0) deltaMod += Math.PI * 2;

    const fullRotations = prefersReduced
      ? 1
      : Math.max(2, Math.round(effectiveSec * 1.4)) * Math.PI * 2;
    const totalDelta = fullRotations + deltaMod;

    const startTime = performance.now();
    let lastSliceIdx = getWinnerAtRotation(startRotation).index;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Quartic ease-out for natural friction deceleration
      const eased = 1 - Math.pow(1 - t, 4);
      const currentRot = startRotation + totalDelta * eased;
      rotationRef.current = currentRot;

      const currentWinner = getWinnerAtRotation(currentRot);
      if (currentWinner.index !== lastSliceIdx) {
        lastSliceIdx = currentWinner.index;
        playTickSound(settings.soundPreset, settings.soundVolume);
        if (currentWinner.entry) {
          setHoveredPointerLabel(settings.mysteryMode ? '?' : currentWinner.entry.label);
        }
      }

      drawWheel(currentRot);

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(tick);
      } else {
        animFrameRef.current = null;
        isSpinningRef.current = false;
        const finalResult = getWinnerAtRotation(rotationRef.current);
        if (useAssignChime && count > 1) {
          playAssignChime(settings.soundPreset, settings.soundVolume);
        } else {
          playWinFanfare(settings.soundPreset, settings.soundVolume);
        }
        setHoveredPointerLabel('');
        if (finalResult.entry) {
          onSpinEnd(finalResult.entry);
        }
      }
    };

    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
    }
    animFrameRef.current = requestAnimationFrame(tick);
  }, [
    activeEntries.length,
    drawWheel,
    getWinnerAtRotation,
    onSpinEnd,
    onSpinStart,
    settings.mysteryMode,
    settings.soundPreset,
    settings.soundVolume,
    settings.spinDuration,
    spinDurationOverride,
    useAssignChime,
  ]);

  const startSpinRef = useRef(startSpin);
  startSpinRef.current = startSpin;

  // Trigger spin when external spinTrigger increments (e.g. Spacebar or auto-spin loop)
  useEffect(() => {
    if (spinTrigger > 0) {
      startSpinRef.current();
    }
  }, [spinTrigger]);

  useEffect(() => {
    return () => {
      isSpinningRef.current = false;
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative flex flex-col items-center justify-center w-full h-full select-none py-3"
    >
      {/* Live pointer ticker during spin */}
      <div className="h-7 mb-1 flex items-center justify-center">
        {isSpinning && hoveredPointerLabel ? (
          <span className="text-sm font-semibold text-[#245308] bg-white/80 px-3 py-0.5 rounded border border-[#245308]/15 shadow-xs max-w-xs truncate">
            {hoveredPointerLabel}
          </span>
        ) : (
          <span className="text-xs text-[#4C5744]">
            {settings.language === 'km'
              ? 'ចុចលើកង់ ឬចុច Space ដើម្បីបង្វិល'
              : 'Click the wheel or press Space to spin'}
          </span>
        )}
      </div>

      <div className="relative" style={{ width: canvasSize, height: canvasSize }}>
        <button
          type="button"
          onClick={startSpin}
          disabled={isSpinning || activeEntries.length === 0}
          aria-label={settings.language === 'km' ? 'បង្វិលកង់' : 'Spin the wheel'}
          className="relative rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#245308] disabled:cursor-not-allowed transition-transform active:scale-[0.992] w-full h-full"
        >
          <canvas
            ref={canvasRef}
            style={{ width: canvasSize, height: canvasSize }}
            className="block rounded-full"
          />
        </button>

        {/* Live video-style draft spotlight overlay */}
        {spotlight && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
            <div className="animate-pw-spotlight bg-white/95 backdrop-blur-xs border-2 border-[#245308] shadow-2xl rounded-lg px-6 py-4 text-center max-w-[82%]">
              <div className="text-xs font-semibold text-[#55614C] mb-1">
                {spotlight.teamName}
              </div>
              <div className="font-display font-bold text-2xl sm:text-3xl text-[#181C16] leading-tight">
                {spotlight.name}
              </div>
              <div
                className="mt-2 mx-auto h-1.5 w-16 rounded-full"
                style={{ backgroundColor: spotlight.color }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
