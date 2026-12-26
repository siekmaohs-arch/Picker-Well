import React, { useEffect, useRef, useState } from 'react';
import { FormGraphSpec, GeometryShapeId } from '../../data/formPresets';
import { compileMathExpression, formatFormulaLegend } from '../../utils/mathParser';

const GEOMETRY_3D_SHAPES: ReadonlySet<GeometryShapeId> = new Set([
  'cube',
  'cylinder',
  'cone',
  'sphere',
  'pyramid',
]);

export function is3DGeometryShape(shape: GeometryShapeId): boolean {
  return GEOMETRY_3D_SHAPES.has(shape);
}

interface GraphCanvasPreviewProps {
  spec: FormGraphSpec;
  width?: number;
  height?: number;
  className?: string;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
  interactiveRotate?: boolean;
  onRotateChange?: (rotZ: number, rotX: number) => void;
}

export function drawGraphSpecToCanvas(
  canvas: HTMLCanvasElement,
  spec: FormGraphSpec,
  logicalWidth: number,
  logicalHeight: number
) {
  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
  canvas.width = Math.round(logicalWidth * dpr);
  canvas.height = Math.round(logicalHeight * dpr);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);

  // Crisp white card background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  if (spec.mode === '2d') {
    draw2DGraph(ctx, spec, logicalWidth, logicalHeight);
  } else if (spec.mode === '3d') {
    draw3DSurface(ctx, spec, logicalWidth, logicalHeight);
  } else {
    drawGeometryFigure(ctx, spec, logicalWidth, logicalHeight);
  }

  ctx.restore();
}

function niceStep(range: number): number {
  const raw = range / 8;
  const pow = Math.pow(10, Math.floor(Math.log10(Math.max(0.001, raw))));
  const scaled = raw / pow;
  if (scaled <= 1.2) return 1 * pow;
  if (scaled <= 2.5) return 2 * pow;
  if (scaled <= 5.5) return 5 * pow;
  return 10 * pow;
}

function draw2DGraph(
  ctx: CanvasRenderingContext2D,
  spec: FormGraphSpec,
  w: number,
  h: number
) {
  const xMin = Number.isFinite(spec.xMin) ? spec.xMin : -7;
  const xMax = Number.isFinite(spec.xMax) && spec.xMax > xMin ? spec.xMax : xMin + 14;
  const yMin = Number.isFinite(spec.yMin) ? spec.yMin : -5.5;
  const yMax = Number.isFinite(spec.yMax) && spec.yMax > yMin ? spec.yMax : yMin + 11;

  const toPxX = (x: number) => ((x - xMin) / (xMax - xMin)) * w;
  const toPxY = (y: number) => h - ((y - yMin) / (yMax - yMin)) * h;

  const stepX = niceStep(xMax - xMin);
  const stepY = niceStep(yMax - yMin);

  // Subtle grid
  if (spec.showGrid !== false) {
    ctx.strokeStyle = '#EEF2F6';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const startX = Math.ceil(xMin / stepX) * stepX;
    for (let x = startX; x <= xMax; x += stepX) {
      const px = Math.round(toPxX(x)) + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
    }
    const startY = Math.ceil(yMin / stepY) * stepY;
    for (let y = startY; y <= yMax; y += stepY) {
      const py = Math.round(toPxY(y)) + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
    }
    ctx.stroke();
  }

  // Coordinate Axes
  const originX = toPxX(0);
  const originY = toPxY(0);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (originY >= 0 && originY <= h) {
    ctx.moveTo(8, originY);
    ctx.lineTo(w - 10, originY);
  }
  if (originX >= 0 && originX <= w) {
    ctx.moveTo(originX, h - 8);
    ctx.lineTo(originX, 10);
  }
  ctx.stroke();

  // Axis arrowheads
  ctx.fillStyle = '#334155';
  if (originY >= 0 && originY <= h) {
    ctx.beginPath();
    ctx.moveTo(w - 5, originY);
    ctx.lineTo(w - 13, originY - 4);
    ctx.lineTo(w - 13, originY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.font = 'italic bold 13px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('x', w - 10, Math.max(16, originY - 6));
  }
  if (originX >= 0 && originX <= w) {
    ctx.beginPath();
    ctx.moveTo(originX, 5);
    ctx.lineTo(originX - 4, 13);
    ctx.lineTo(originX + 4, 13);
    ctx.closePath();
    ctx.fill();
    ctx.font = 'italic bold 13px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('y', Math.min(w - 16, originX + 8), 8);
  }

  // Axis tick numbers
  ctx.font = '10.5px "JetBrains Mono", monospace';
  ctx.fillStyle = '#64748B';
  if (originY >= 0 && originY <= h) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const startX = Math.ceil(xMin / stepX) * stepX;
    for (let x = startX; x <= xMax; x += stepX) {
      if (Math.abs(x) < 1e-6) continue;
      const px = toPxX(x);
      if (px < 18 || px > w - 22) continue;
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, originY - 3);
      ctx.lineTo(px, originY + 3);
      ctx.stroke();
      ctx.fillText(String(Number(x.toFixed(2))), px, Math.min(h - 14, originY + 6));
    }
  }
  if (originX >= 0 && originX <= w) {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const startY = Math.ceil(yMin / stepY) * stepY;
    for (let y = startY; y <= yMax; y += stepY) {
      if (Math.abs(y) < 1e-6) continue;
      const py = toPxY(y);
      if (py < 18 || py > h - 18) continue;
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(originX - 3, py);
      ctx.lineTo(originX + 3, py);
      ctx.stroke();
      ctx.fillText(String(Number(y.toFixed(2))), Math.max(22, originX - 6), py);
    }
  }
  if (originX >= 10 && originX <= w - 10 && originY >= 10 && originY <= h - 10) {
    ctx.font = 'italic 11px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#334155';
    ctx.fillText('O', originX - 5, originY + 5);
  }

  // Plot each function curve
  const samples = Math.max(360, w);
  spec.functions.forEach((fnItem) => {
    if (!fnItem.expr.trim()) return;
    const fn = compileMathExpression(fnItem.expr);
    ctx.strokeStyle = fnItem.color || '#2532F0';
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    let started = false;
    let prevY = 0;

    for (let i = 0; i <= samples; i++) {
      const x = xMin + (i / samples) * (xMax - xMin);
      const y = fn(x);
      if (!Number.isFinite(y) || Math.abs(y) > (yMax - yMin) * 8) {
        started = false;
        continue;
      }
      const px = toPxX(x);
      const py = toPxY(y);
      if (!started || Math.abs(py - prevY) > h * 0.9) {
        ctx.moveTo(px, py);
        started = true;
      } else {
        ctx.lineTo(px, py);
      }
      prevY = py;
    }
    ctx.stroke();
  });

  // Plot labeled points & dashed projections to axes
  spec.points.forEach((pt) => {
    const px = toPxX(pt.x);
    const py = toPxY(pt.y);
    if (pt.dashed !== false) {
      ctx.save();
      ctx.strokeStyle = pt.color || '#059669';
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, originY);
      ctx.moveTo(px, py);
      ctx.lineTo(originX, py);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = pt.color || '#059669';
    ctx.beginPath();
    ctx.arc(px, py, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (pt.label) {
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.fillStyle = pt.color || '#047857';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(pt.label, Math.min(w - 72, px + 7), Math.max(16, py - 6));
    }
  });

  // Crisp top-left legend box
  const legendItems: { color: string; text: string }[] = [
    ...spec.functions
      .filter((f) => f.expr.trim())
      .map((f) => ({ color: f.color, text: formatFormulaLegend(f.expr) })),
    ...spec.points
      .filter((p) => p.label.trim())
      .map((p) => ({ color: p.color, text: p.label })),
  ];

  if (legendItems.length > 0) {
    ctx.font = '11.5px "JetBrains Mono", monospace';
    const lineH = 18;
    const padX = 10;
    const padY = 8;
    const maxTextW = Math.max(...legendItems.map((it) => ctx.measureText(it.text).width), 48);
    const boxW = Math.min(w - 24, maxTextW + padX * 2 + 20);
    const boxH = legendItems.length * lineH + padY * 2 - 2;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(10, 10, boxW, boxH, 7);
    ctx.fill();
    ctx.stroke();

    legendItems.forEach((it, idx) => {
      const cy = 10 + padY + idx * lineH + 7;
      ctx.strokeStyle = it.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(10 + padX, cy);
      ctx.lineTo(10 + padX + 12, cy);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(it.text, 10 + padX + 18, cy, boxW - padX * 2 - 20);
    });
  }
}

/* =========================================================================
   Right-handed Z-up 3D Projection & Shared Oxyz Coordinate System Engine
   Matches Khmer / French textbook convention:
     +x (Red)   -> forward-left
     +y (Green) -> forward-right
     +z (Blue)  -> straight UP
   ========================================================================= */

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface ProjectedPoint {
  sx: number;
  sy: number;
  depth: number;
  scale: number;
}

interface Camera3D {
  project: (x: number, y: number, z: number) => ProjectedPoint;
  camDir: Vec3;
  zStretch: number;
  baseScale: number;
}

interface OxyzBounds {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  zMin: number;
  zMax: number;
  xyStep: number;
  zStep: number;
  showPlaneGrid?: boolean;
  originLabel?: string;
}

const AXIS_COLORS = {
  x: '#DC2626',
  y: '#059669',
  z: '#2563EB',
};

function normalizeVec3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function create3DCamera(
  rotZDeg: number,
  rotXDeg: number,
  cx: number,
  cy: number,
  baseScale: number,
  zStretch = 1,
  perspDist = 26
): Camera3D {
  const az = (rotZDeg * Math.PI) / 180;
  const el = (rotXDeg * Math.PI) / 180;
  const cosAz = Math.cos(az);
  const sinAz = Math.sin(az);
  const cosEl = Math.cos(el);
  const sinEl = Math.sin(el);

  // Unit vector pointing FROM origin TOWARD the camera
  const camDir: Vec3 = {
    x: cosEl * cosAz,
    y: cosEl * sinAz,
    z: sinEl,
  };
  // Screen-right = up × camDir (normalized on XY plane so +z always vertical)
  const right: Vec3 = { x: -sinAz, y: cosAz, z: 0 };
  // Screen-up = camDir × right
  const up: Vec3 = {
    x: -sinEl * cosAz,
    y: -sinEl * sinAz,
    z: cosEl,
  };

  const project = (x: number, y: number, z: number): ProjectedPoint => {
    const zs = z * zStretch;
    const depth = x * camDir.x + y * camDir.y + zs * camDir.z;
    const persp = perspDist / Math.max(8, perspDist - depth);
    const rx = x * right.x + y * right.y + zs * right.z;
    const ry = x * up.x + y * up.y + zs * up.z;
    return {
      sx: cx + rx * baseScale * persp,
      sy: cy - ry * baseScale * persp,
      depth,
      scale: baseScale * persp,
    };
  };

  return { project, camDir, zStretch, baseScale };
}

function haloText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  font: string,
  align: CanvasTextAlign = 'center',
  baseline: CanvasTextBaseline = 'middle',
  haloWidth = 3.5
) {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.lineJoin = 'round';
  ctx.lineWidth = haloWidth;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  color: string,
  size = 9
) {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(
    toX - size * Math.cos(angle - Math.PI / 6.5),
    toY - size * Math.sin(angle - Math.PI / 6.5)
  );
  ctx.lineTo(
    toX - size * Math.cos(angle + Math.PI / 6.5),
    toY - size * Math.sin(angle + Math.PI / 6.5)
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawOxyFloorGrid(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  bounds: OxyzBounds
) {
  if (bounds.showPlaneGrid === false) return;
  const { xMin, xMax, yMin, yMax, xyStep } = bounds;

  // Translucent Oxy base plane
  const c1 = cam.project(xMin, yMin, 0);
  const c2 = cam.project(xMax, yMin, 0);
  const c3 = cam.project(xMax, yMax, 0);
  const c4 = cam.project(xMin, yMax, 0);

  ctx.save();
  ctx.fillStyle = 'rgba(241, 245, 249, 0.55)';
  ctx.beginPath();
  ctx.moveTo(c1.sx, c1.sy);
  ctx.lineTo(c2.sx, c2.sy);
  ctx.lineTo(c3.sx, c3.sy);
  ctx.lineTo(c4.sx, c4.sy);
  ctx.closePath();
  ctx.fill();

  // Grid lines parallel to Y (constant X)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  for (let x = Math.ceil(xMin / xyStep) * xyStep; x <= xMax + 1e-6; x += xyStep) {
    const a = cam.project(x, yMin, 0);
    const b = cam.project(x, yMax, 0);
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
  }
  // Grid lines parallel to X (constant Y)
  for (let y = Math.ceil(yMin / xyStep) * xyStep; y <= yMax + 1e-6; y += xyStep) {
    const a = cam.project(xMin, y, 0);
    const b = cam.project(xMax, y, 0);
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
  }
  ctx.stroke();

  // Subtle plane border
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(c1.sx, c1.sy);
  ctx.lineTo(c2.sx, c2.sy);
  ctx.lineTo(c3.sx, c3.sy);
  ctx.lineTo(c4.sx, c4.sy);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawOxyzAxes(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  bounds: OxyzBounds,
  phase: 'back' | 'front' | 'all' = 'all'
) {
  const { xMin, xMax, yMin, yMax, zMin, zMax, xyStep, zStep } = bounds;
  const o = cam.project(0, 0, 0);

  const axisDefs: {
    key: 'x' | 'y' | 'z';
    color: string;
    negEnd: Vec3;
    posEnd: Vec3;
    ticks: { v: number; pos: Vec3; tickDir: Vec3; labelOffset: [number, number] }[];
    label: string;
  }[] = [
    {
      key: 'x',
      color: AXIS_COLORS.x,
      negEnd: { x: xMin, y: 0, z: 0 },
      posEnd: { x: xMax + 0.55, y: 0, z: 0 },
      ticks: (() => {
        const arr: { v: number; pos: Vec3; tickDir: Vec3; labelOffset: [number, number] }[] = [];
        for (let v = Math.ceil(xMin / xyStep) * xyStep; v <= xMax + 1e-6; v += xyStep) {
          if (Math.abs(v) < 1e-6) continue;
          arr.push({
            v: Number(v.toFixed(1)),
            pos: { x: v, y: 0, z: 0 },
            tickDir: { x: 0, y: 0.14, z: 0 },
            labelOffset: [0, 12],
          });
        }
        return arr;
      })(),
      label: 'x',
    },
    {
      key: 'y',
      color: AXIS_COLORS.y,
      negEnd: { x: 0, y: yMin, z: 0 },
      posEnd: { x: 0, y: yMax + 0.55, z: 0 },
      ticks: (() => {
        const arr: { v: number; pos: Vec3; tickDir: Vec3; labelOffset: [number, number] }[] = [];
        for (let v = Math.ceil(yMin / xyStep) * xyStep; v <= yMax + 1e-6; v += xyStep) {
          if (Math.abs(v) < 1e-6) continue;
          arr.push({
            v: Number(v.toFixed(1)),
            pos: { x: 0, y: v, z: 0 },
            tickDir: { x: 0.14, y: 0, z: 0 },
            labelOffset: [0, 12],
          });
        }
        return arr;
      })(),
      label: 'y',
    },
    {
      key: 'z',
      color: AXIS_COLORS.z,
      negEnd: { x: 0, y: 0, z: zMin },
      posEnd: { x: 0, y: 0, z: zMax + 0.45 / Math.max(0.5, cam.zStretch) },
      ticks: (() => {
        const arr: { v: number; pos: Vec3; tickDir: Vec3; labelOffset: [number, number] }[] = [];
        for (let v = Math.ceil(zMin / zStep) * zStep; v <= zMax + 1e-6; v += zStep) {
          if (Math.abs(v) < 1e-6) continue;
          arr.push({
            v: Number(v.toFixed(1)),
            pos: { x: 0, y: 0, z: v },
            tickDir: { x: 0.12, y: 0, z: 0 },
            labelOffset: [-13, 0],
          });
        }
        return arr;
      })(),
      label: 'z',
    },
  ];

  // Draw rays in back/front/all passes
  axisDefs.forEach((ax) => {
    const pNeg = cam.project(ax.negEnd.x, ax.negEnd.y, ax.negEnd.z);
    const pPos = cam.project(ax.posEnd.x, ax.posEnd.y, ax.posEnd.z);

    if (phase === 'back' || phase === 'all') {
      // Negative ray dashed & softer
      ctx.save();
      ctx.strokeStyle = ax.color;
      ctx.globalAlpha = phase === 'back' ? 0.55 : 0.48;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(o.sx, o.sy);
      ctx.lineTo(pNeg.sx, pNeg.sy);
      ctx.stroke();
      ctx.restore();

      // Subtle under-surface positive ray
      if (phase === 'back') {
        ctx.save();
        ctx.strokeStyle = ax.color;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(o.sx, o.sy);
        ctx.lineTo(pPos.sx, pPos.sy);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (phase === 'front' || phase === 'all') {
      // Crisp solid positive ray overlay so (x; y; z) are always unmistakably clear
      ctx.save();
      ctx.strokeStyle = ax.color;
      ctx.globalAlpha = phase === 'front' ? 0.92 : 1;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(o.sx, o.sy);
      ctx.lineTo(pPos.sx, pPos.sy);
      ctx.stroke();
      ctx.restore();

      // Arrowhead
      const dx = pPos.sx - o.sx;
      const dy = pPos.sy - o.sy;
      if (Math.hypot(dx, dy) > 10) {
        drawArrowHead(ctx, o.sx, o.sy, pPos.sx, pPos.sy, ax.color, 9.5);
      }

      // Tick marks & numeric coordinate labels
      ax.ticks.forEach((tk) => {
        const pt = cam.project(tk.pos.x, tk.pos.y, tk.pos.z);
        const ptA = cam.project(
          tk.pos.x - tk.tickDir.x,
          tk.pos.y - tk.tickDir.y,
          tk.pos.z - tk.tickDir.z
        );
        const ptB = cam.project(
          tk.pos.x + tk.tickDir.x,
          tk.pos.y + tk.tickDir.y,
          tk.pos.z + tk.tickDir.z
        );

        ctx.save();
        ctx.strokeStyle = tk.v < 0 ? `${ax.color}AA` : ax.color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(ptA.sx, ptA.sy);
        ctx.lineTo(ptB.sx, ptB.sy);
        ctx.stroke();
        ctx.restore();

        haloText(
          ctx,
          String(tk.v),
          pt.sx + tk.labelOffset[0],
          pt.sy + tk.labelOffset[1],
          tk.v < 0 ? '#475569' : '#1E293B',
          '600 9.5px "JetBrains Mono", monospace',
          ax.key === 'z' ? 'right' : 'center',
          'middle',
          3.2
        );
      });

      // Axis tip letter label
      const len = Math.hypot(dx, dy) || 1;
      const labelX = pPos.sx + (dx / len) * 14;
      const labelY = pPos.sy + (dy / len) * 14;
      haloText(
        ctx,
        ax.label,
        labelX,
        labelY,
        ax.color,
        'italic bold 14px Georgia, serif',
        'center',
        'middle',
        4
      );
    }
  });

  if (phase === 'front' || phase === 'all') {
    // Origin dot & label
    ctx.save();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(o.sx, o.sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    haloText(
      ctx,
      bounds.originLabel || 'O(0;0;0)',
      o.sx - 8,
      o.sy + 14,
      '#0F172A',
      'bold 9.5px "JetBrains Mono", monospace',
      'right',
      'middle',
      3.5
    );
  }
}

function drawAxisLegendBadge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
) {
  const bx = 10;
  const by = h - 30;
  ctx.save();
  ctx.font = 'bold 10.5px "JetBrains Mono", monospace';
  const items = [
    { label: 'x', color: AXIS_COLORS.x },
    { label: 'y', color: AXIS_COLORS.y },
    { label: 'z', color: AXIS_COLORS.z },
  ];
  const bw = Math.min(w - 20, 128);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, 22, 6);
  ctx.fill();
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  ctx.fillText('(', bx + 8, by + 11.5);
  let curX = bx + 16;
  items.forEach((it, idx) => {
    ctx.fillStyle = it.color;
    ctx.font = 'italic bold 12px Georgia, serif';
    ctx.fillText(it.label, curX, by + 11);
    curX += 11;
    if (idx < items.length - 1) {
      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 10.5px "JetBrains Mono", monospace';
      ctx.fillText(';', curX + 2, by + 11);
      curX += 11;
    }
  });
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 10.5px "JetBrains Mono", monospace';
  ctx.fillText(')  Oxyz', curX + 2, by + 11.5);
  ctx.restore();
}

function draw3DSurface(
  ctx: CanvasRenderingContext2D,
  spec: FormGraphSpec,
  w: number,
  h: number
) {
  const fn = compileMathExpression(spec.surfaceExpr || 'sin(sqrt(x^2+y^2))');
  const cx = w * 0.5;
  const cy = h * 0.54;
  const scale = Math.min(w, h) * 0.088;

  // Subtle background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#F8FAFC');
  bg.addColorStop(1, '#FFFFFF');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Sample 3D grid first so z axis ticks match real function values
  const n = 24;
  const range = 4;
  const rawZGrid: number[][] = [];
  let zMin = Infinity;
  let zMax = -Infinity;

  for (let i = 0; i <= n; i++) {
    const row: number[] = [];
    const x = -range + (i / n) * (range * 2);
    for (let j = 0; j <= n; j++) {
      const y = -range + (j / n) * (range * 2);
      const rawZ = fn(x, y);
      const z = Number.isFinite(rawZ) ? Math.max(-4, Math.min(4, rawZ)) : 0;
      zMin = Math.min(zMin, z);
      zMax = Math.max(zMax, z);
      row.push(z);
    }
    rawZGrid.push(row);
  }

  const zSpan = Math.max(0.1, zMax - zMin);
  // Nice symmetric or enclosing integer bounds for the z axis
  const zAxisMin = Math.min(-1, Math.floor(zMin));
  const zAxisMax = Math.max(2, Math.ceil(zMax));
  // Slight visual vertical exaggeration when amplitude is small (e.g. sin waves)
  // while keeping ticks anchored at the exact same zStretch coordinate!
  const zStretch = zSpan <= 2.4 ? 1.45 : zSpan <= 4.5 ? 1.0 : 0.72;
  const zStep = zAxisMax - zAxisMin > 5 ? 2 : 1;

  const cam = create3DCamera(spec.rotZ ?? 42, spec.rotX ?? 28, cx, cy, scale, zStretch, 28);

  const bounds: OxyzBounds = {
    xMin: -range,
    xMax: range,
    yMin: -range,
    yMax: range,
    zMin: zAxisMin,
    zMax: zAxisMax,
    xyStep: 2,
    zStep,
    showPlaneGrid: true,
    originLabel: 'O',
  };

  // Back pass: floor grid + subtle full axes
  drawOxyFloorGrid(ctx, cam, bounds);
  drawOxyzAxes(ctx, cam, bounds, 'back');

  // Project grid points
  const grid: (ProjectedPoint & { x: number; y: number; z: number })[][] = [];
  for (let i = 0; i <= n; i++) {
    const row: (ProjectedPoint & { x: number; y: number; z: number })[] = [];
    const x = -range + (i / n) * (range * 2);
    for (let j = 0; j <= n; j++) {
      const y = -range + (j / n) * (range * 2);
      const z = rawZGrid[i][j];
      const p = cam.project(x, y, z);
      row.push({ x, y, z, ...p });
    }
    grid.push(row);
  }

  // Build & depth-sort quads back-to-front (painter's algorithm)
  const quads: {
    p1: ProjectedPoint & { z: number };
    p2: ProjectedPoint & { z: number };
    p3: ProjectedPoint & { z: number };
    p4: ProjectedPoint & { z: number };
    avgDepth: number;
    avgZ: number;
  }[] = [];

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const p1 = grid[i][j];
      const p2 = grid[i + 1][j];
      const p3 = grid[i + 1][j + 1];
      const p4 = grid[i][j + 1];
      quads.push({
        p1,
        p2,
        p3,
        p4,
        avgDepth: (p1.depth + p2.depth + p3.depth + p4.depth) / 4,
        avgZ: (p1.z + p2.z + p3.z + p4.z) / 4,
      });
    }
  }
  quads.sort((a, b) => a.avgDepth - b.avgDepth);

  // Draw surface quads translucent enough to see axes/grid clearly
  for (const q of quads) {
    const t = Math.max(0, Math.min(1, (q.avgZ - zMin) / zSpan));
    const r = Math.round(59 + t * 165);
    const g = Math.round(130 - Math.abs(t - 0.5) * 45 + (1 - t) * 55);
    const b = Math.round(246 - t * 135);

    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.68)`;
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.22)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(q.p1.sx, q.p1.sy);
    ctx.lineTo(q.p2.sx, q.p2.sy);
    ctx.lineTo(q.p3.sx, q.p3.sy);
    ctx.lineTo(q.p4.sx, q.p4.sy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Front pass: crisp solid positive axes, ticks, arrowheads, labels with white halos
  drawOxyzAxes(ctx, cam, bounds, 'front');

  // Optional 3D points attached to spec
  spec.points.forEach((pt) => {
    const x = pt.x;
    const y = pt.y;
    const zVal = fn(x, y);
    const z = Number.isFinite(zVal) ? Math.max(-4, Math.min(4, zVal)) : 0;
    const pSurf = cam.project(x, y, z);
    const pBase = cam.project(x, y, 0);
    ctx.save();
    ctx.strokeStyle = pt.color || '#059669';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(pBase.sx, pBase.sy);
    ctx.lineTo(pSurf.sx, pSurf.sy);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = pt.color || '#059669';
    ctx.beginPath();
    ctx.arc(pSurf.sx, pSurf.sy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (pt.label) {
      haloText(ctx, pt.label, pSurf.sx + 7, pSurf.sy - 8, pt.color || '#047857', 'bold 10px "JetBrains Mono", monospace', 'left', 'middle');
    }
  });

  // Top-left equation badge
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.font = '11.5px "JetBrains Mono", monospace';
  const lbl = `z = ${spec.surfaceExpr || 'sin(sqrt(x^2+y^2))'}`;
  const lw = Math.min(w - 24, ctx.measureText(lbl).width + 20);
  ctx.beginPath();
  ctx.roundRect(10, 10, lw, 28, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0F172A';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(lbl, 20, 24, lw - 16);

  // Top-right coordinate range pill
  const rangeText = `x,y ∈ [-${range}; ${range}]  z ∈ [${Number(zMin.toFixed(1))}; ${Number(zMax.toFixed(1))}]`;
  ctx.font = '10px "JetBrains Mono", monospace';
  const rw = Math.min(w - 24, ctx.measureText(rangeText).width + 16);
  if (w > 340) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.strokeStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.roundRect(w - rw - 10, 10, rw, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rangeText, w - rw / 2 - 10, 22, rw - 10);
  }

  drawAxisLegendBadge(ctx, w, h);
}

/* =========================================================================
   Rotatable 3D Geometry Solids inside True Oxyz Coordinate System
   ========================================================================= */

interface Face3D {
  pts: Vec3[];
  fillRGB: [number, number, number];
  alpha?: number;
  stroke?: string;
}

function drawSortedFaces(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  faces: Face3D[],
  defaultStroke = 'rgba(30, 58, 138, 0.55)',
  lineWidth = 1.15
) {
  const lightDir = normalizeVec3({
    x: cam.camDir.x * 0.55 + 0.35,
    y: cam.camDir.y * 0.55 + 0.25,
    z: cam.camDir.z * 0.45 + 0.85,
  });

  const projectedFaces = faces.map((f) => {
    const pPts = f.pts.map((p) => cam.project(p.x, p.y, p.z));
    const avgDepth = pPts.reduce((acc, p) => acc + p.depth, 0) / pPts.length;
    // Compute face normal for simple diffuse shading
    let shade = 0.82;
    if (f.pts.length >= 3) {
      const a = f.pts[0];
      const b = f.pts[1];
      const c = f.pts[2];
      const ux = b.x - a.x;
      const uy = b.y - a.y;
      const uz = b.z - a.z;
      const vx = c.x - a.x;
      const vy = c.y - a.y;
      const vz = c.z - a.z;
      const n = normalizeVec3({
        x: uy * vz - uz * vy,
        y: uz * vx - ux * vz,
        z: ux * vy - uy * vx,
      });
      const ndl = Math.abs(n.x * lightDir.x + n.y * lightDir.y + n.z * lightDir.z);
      shade = 0.62 + ndl * 0.38;
    }
    return { f, pPts, avgDepth, shade };
  });

  projectedFaces.sort((a, b) => a.avgDepth - b.avgDepth);

  for (const item of projectedFaces) {
    const [r, g, b] = item.f.fillRGB;
    const sr = Math.min(255, Math.round(r * item.shade + 255 * (1 - item.shade) * 0.25));
    const sg = Math.min(255, Math.round(g * item.shade + 255 * (1 - item.shade) * 0.25));
    const sb = Math.min(255, Math.round(b * item.shade + 255 * (1 - item.shade) * 0.2));
    ctx.save();
    ctx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, ${item.f.alpha ?? 0.34})`;
    ctx.strokeStyle = item.f.stroke ?? defaultStroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    item.pPts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    });
    ctx.closePath();
    ctx.fill();
    if (lineWidth > 0 && item.f.stroke !== 'none') ctx.stroke();
    ctx.restore();
  }
}

function drawVertexDotAndLabel(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  pos: Vec3,
  text: string,
  color = '#0F172A',
  offsetX = 8,
  offsetY = -8
) {
  const p = cam.project(pos.x, pos.y, pos.z);
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  haloText(
    ctx,
    text,
    p.sx + offsetX,
    p.sy + offsetY,
    color,
    'bold 10.5px "JetBrains Mono", "Noto Sans Khmer", monospace',
    offsetX >= 0 ? 'left' : 'right',
    'middle',
    3.6
  );
}

function draw3DSegment(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  a: Vec3,
  b: Vec3,
  color: string,
  lineWidth = 2,
  dash?: number[]
) {
  const pa = cam.project(a.x, a.y, a.z);
  const pb = cam.project(b.x, b.y, b.z);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(pa.sx, pa.sy);
  ctx.lineTo(pb.sx, pb.sy);
  ctx.stroke();
  ctx.restore();
}

function drawMidpointLabel(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  a: Vec3,
  b: Vec3,
  text: string,
  color = '#1E3A8A',
  offsetX = 0,
  offsetY = -10
) {
  if (!text) return;
  const pa = cam.project(a.x, a.y, a.z);
  const pb = cam.project(b.x, b.y, b.z);
  haloText(
    ctx,
    text,
    (pa.sx + pb.sx) / 2 + offsetX,
    (pa.sy + pb.sy) / 2 + offsetY,
    color,
    'bold 11.5px "JetBrains Mono", "Noto Sans Khmer", sans-serif',
    'center',
    'middle',
    3.8
  );
}

function draw3DGeometryInOxyz(
  ctx: CanvasRenderingContext2D,
  spec: FormGraphSpec,
  w: number,
  h: number
) {
  // Subtle clean studio backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#F8FAFC');
  bg.addColorStop(1, '#FFFFFF');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.58;
  const rotZ = spec.rotZ ?? 42;
  const rotX = spec.rotX ?? 26;

  // Pick optimal bounds per solid so integers & vertices look clean and spacious
  const isCube = spec.geometryShape === 'cube';
  const isSphere = spec.geometryShape === 'sphere';
  const bounds: OxyzBounds = isCube
    ? {
        xMin: -1,
        xMax: 4,
        yMin: -1,
        yMax: 4,
        zMin: -0.5,
        zMax: 4,
        xyStep: 1,
        zStep: 1,
        showPlaneGrid: true,
        originLabel: 'O(0;0;0)',
      }
    : isSphere
      ? {
          xMin: -3,
          xMax: 3,
          yMin: -3,
          yMax: 3,
          zMin: -3,
          zMax: 3,
          xyStep: 1,
          zStep: 1,
          showPlaneGrid: true,
          originLabel: 'O(0;0;0)',
        }
      : {
          xMin: -3,
          xMax: 3,
          yMin: -3,
          yMax: 3,
          zMin: -0.5,
          zMax: 4,
          xyStep: 1,
          zStep: 1,
          showPlaneGrid: true,
          originLabel: 'O(0;0;0)',
        };

  const scaleFactor = isCube ? 0.132 : isSphere ? 0.125 : 0.118;
  const centerY = isSphere ? h * 0.52 : cy;
  const centerX = isCube ? w * 0.5 : cx;
  const cam = create3DCamera(rotZ, rotX, centerX, centerY, Math.min(w, h) * scaleFactor, 1, 26);

  drawOxyFloorGrid(ctx, cam, bounds);
  drawOxyzAxes(ctx, cam, bounds, 'back');

  switch (spec.geometryShape) {
    case 'cube': {
      // Real integer cube [0,3] × [0,3] × [0,3] anchored at origin O(0,0,0)
      const a = 3;
      const O: Vec3 = { x: 0, y: 0, z: 0 };
      const A: Vec3 = { x: a, y: 0, z: 0 };
      const B: Vec3 = { x: a, y: a, z: 0 };
      const C: Vec3 = { x: 0, y: a, z: 0 };
      const Op: Vec3 = { x: 0, y: 0, z: a };
      const Ap: Vec3 = { x: a, y: 0, z: a };
      const Bp: Vec3 = { x: a, y: a, z: a };
      const Cp: Vec3 = { x: 0, y: a, z: a };

      const faces: Face3D[] = [
        { pts: [O, A, B, C], fillRGB: [59, 130, 246], alpha: 0.22 },
        { pts: [Op, Ap, Bp, Cp], fillRGB: [96, 165, 250], alpha: 0.36 },
        { pts: [O, A, Ap, Op], fillRGB: [59, 130, 246], alpha: 0.28 },
        { pts: [C, B, Bp, Cp], fillRGB: [37, 99, 235], alpha: 0.3 },
        { pts: [O, C, Cp, Op], fillRGB: [59, 130, 246], alpha: 0.26 },
        { pts: [A, B, Bp, Ap], fillRGB: [37, 99, 235], alpha: 0.34 },
      ];
      drawSortedFaces(ctx, cam, faces, '#1E3A8A', 1.65);

      // Re-draw crisp positive axes on top of translucent cube faces
      drawOxyzAxes(ctx, cam, bounds, 'front');

      // Highlight key edge labels
      drawMidpointLabel(ctx, cam, O, A, spec.geoLabelA || 'a = 3', '#B91C1C', -10, 12);
      drawMidpointLabel(ctx, cam, O, C, spec.geoLabelB || 'b = 3', '#047857', 12, 12);
      drawMidpointLabel(ctx, cam, O, Op, spec.geoLabelC || 'c = 3', '#1D4ED8', -20, 0);

      // Key corner coordinate dots & labels
      drawVertexDotAndLabel(ctx, cam, A, 'A(3;0;0)', '#B91C1C', -8, 13);
      drawVertexDotAndLabel(ctx, cam, B, 'B(3;3;0)', '#0F172A', 6, 12);
      drawVertexDotAndLabel(ctx, cam, C, 'C(0;3;0)', '#047857', 8, 12);
      drawVertexDotAndLabel(ctx, cam, Op, "O'(0;0;3)", '#1D4ED8', -8, -10);
      drawVertexDotAndLabel(ctx, cam, Bp, "B'(3;3;3)", '#1E3A8A', 8, -10);
      break;
    }

    case 'pyramid': {
      // Square pyramid centered at O(0,0,0), base [-2,2]×[-2,2], apex S(0,0,3)
      const h2 = 2;
      const apexZ = 3;
      const A: Vec3 = { x: h2, y: -h2, z: 0 };
      const B: Vec3 = { x: h2, y: h2, z: 0 };
      const C: Vec3 = { x: -h2, y: h2, z: 0 };
      const D: Vec3 = { x: -h2, y: -h2, z: 0 };
      const S: Vec3 = { x: 0, y: 0, z: apexZ };
      const O: Vec3 = { x: 0, y: 0, z: 0 };

      const faces: Face3D[] = [
        { pts: [A, B, C, D], fillRGB: [59, 130, 246], alpha: 0.22 },
        { pts: [A, B, S], fillRGB: [37, 99, 235], alpha: 0.34 },
        { pts: [B, C, S], fillRGB: [59, 130, 246], alpha: 0.28 },
        { pts: [C, D, S], fillRGB: [96, 165, 250], alpha: 0.24 },
        { pts: [D, A, S], fillRGB: [59, 130, 246], alpha: 0.3 },
      ];
      drawSortedFaces(ctx, cam, faces, '#1E3A8A', 1.7);

      // Dashed base diagonals
      draw3DSegment(ctx, cam, A, C, 'rgba(100,116,139,0.55)', 1.2, [4, 4]);
      draw3DSegment(ctx, cam, B, D, 'rgba(100,116,139,0.55)', 1.2, [4, 4]);

      drawOxyzAxes(ctx, cam, bounds, 'front');

      // Central height SO in red
      draw3DSegment(ctx, cam, O, S, '#DC2626', 2.2, [5, 4]);
      drawMidpointLabel(ctx, cam, O, S, spec.geoLabelH || 'h = 3', '#DC2626', 18, 0);
      drawMidpointLabel(ctx, cam, A, B, spec.geoLabelA || 'a = 4', '#1E3A8A', 0, 14);

      drawVertexDotAndLabel(ctx, cam, S, 'S(0;0;3)', '#1D4ED8', 8, -8);
      drawVertexDotAndLabel(ctx, cam, A, 'A(2;-2;0)', '#0F172A', -8, 12);
      drawVertexDotAndLabel(ctx, cam, B, 'B(2;2;0)', '#0F172A', 6, 12);
      drawVertexDotAndLabel(ctx, cam, C, 'C(-2;2;0)', '#0F172A', 8, -8);
      drawVertexDotAndLabel(ctx, cam, D, 'D(-2;-2;0)', '#0F172A', -8, -8);
      break;
    }

    case 'cylinder': {
      // Cylinder radius r = 2, height h = 3 centered on z axis
      const r = 2;
      const height = 3;
      const segs = 36;
      const faces: Face3D[] = [];
      const botPts: Vec3[] = [];
      const topPts: Vec3[] = [];

      for (let i = 0; i < segs; i++) {
        const t = (i / segs) * Math.PI * 2;
        botPts.push({ x: r * Math.cos(t), y: r * Math.sin(t), z: 0 });
        topPts.push({ x: r * Math.cos(t), y: r * Math.sin(t), z: height });
      }
      for (let i = 0; i < segs; i++) {
        const ni = (i + 1) % segs;
        faces.push({
          pts: [botPts[i], botPts[ni], topPts[ni], topPts[i]],
          fillRGB: [59, 130, 246],
          alpha: 0.28,
          stroke: 'none',
        });
      }
      faces.push({ pts: botPts, fillRGB: [37, 99, 235], alpha: 0.2, stroke: 'none' });
      faces.push({ pts: topPts, fillRGB: [96, 165, 250], alpha: 0.34, stroke: 'none' });
      drawSortedFaces(ctx, cam, faces, 'none', 0);

      // Draw circular rim edges (dashed when behind center)
      for (let i = 0; i < segs; i++) {
        const ni = (i + 1) % segs;
        const pMidB = cam.project(
          (botPts[i].x + botPts[ni].x) / 2,
          (botPts[i].y + botPts[ni].y) / 2,
          0
        );
        const isFrontB = pMidB.depth >= 0;
        draw3DSegment(
          ctx,
          cam,
          botPts[i],
          botPts[ni],
          isFrontB ? '#1E3A8A' : 'rgba(30, 58, 138, 0.45)',
          isFrontB ? 1.9 : 1.25,
          isFrontB ? undefined : [4, 4]
        );
        draw3DSegment(ctx, cam, topPts[i], topPts[ni], '#1E3A8A', 1.85);
      }

      // Draw silhouette tangent vertical lines perpendicular to camDir
      const xyLen = Math.hypot(cam.camDir.x, cam.camDir.y);
      const tx = xyLen > 0.05 ? -cam.camDir.y / xyLen : 1;
      const ty = xyLen > 0.05 ? cam.camDir.x / xyLen : 0;
      const sL0: Vec3 = { x: tx * r, y: ty * r, z: 0 };
      const sL1: Vec3 = { x: tx * r, y: ty * r, z: height };
      const sR0: Vec3 = { x: -tx * r, y: -ty * r, z: 0 };
      const sR1: Vec3 = { x: -tx * r, y: -ty * r, z: height };
      draw3DSegment(ctx, cam, sL0, sL1, '#1E3A8A', 2);
      draw3DSegment(ctx, cam, sR0, sR1, '#1E3A8A', 2);

      drawOxyzAxes(ctx, cam, bounds, 'front');

      // Radius r and height h indicators
      const topC: Vec3 = { x: 0, y: 0, z: height };
      const topR: Vec3 = { x: 0, y: r, z: height };
      draw3DSegment(ctx, cam, topC, topR, '#DC2626', 2.2);
      drawMidpointLabel(ctx, cam, topC, topR, spec.geoLabelA || 'r = 2', '#DC2626', 0, -12);
      drawMidpointLabel(ctx, cam, sR0, sR1, spec.geoLabelH || 'h = 3', '#1E3A8A', -18, 0);

      drawVertexDotAndLabel(ctx, cam, topC, "O'(0;0;3)", '#1D4ED8', -8, -10);
      drawVertexDotAndLabel(ctx, cam, { x: r, y: 0, z: 0 }, 'A(2;0;0)', '#B91C1C', -8, 13);
      drawVertexDotAndLabel(ctx, cam, { x: 0, y: r, z: 0 }, 'B(0;2;0)', '#047857', 8, 13);
      break;
    }

    case 'cone': {
      // Cone base radius r = 2 at z = 0, apex S(0, 0, 3)
      const r = 2;
      const height = 3;
      const segs = 36;
      const S: Vec3 = { x: 0, y: 0, z: height };
      const O: Vec3 = { x: 0, y: 0, z: 0 };
      const basePts: Vec3[] = [];
      for (let i = 0; i < segs; i++) {
        const t = (i / segs) * Math.PI * 2;
        basePts.push({ x: r * Math.cos(t), y: r * Math.sin(t), z: 0 });
      }
      const faces: Face3D[] = [
        { pts: basePts, fillRGB: [37, 99, 235], alpha: 0.22, stroke: 'none' },
      ];
      for (let i = 0; i < segs; i++) {
        const ni = (i + 1) % segs;
        faces.push({
          pts: [basePts[i], basePts[ni], S],
          fillRGB: [59, 130, 246],
          alpha: 0.29,
          stroke: 'none',
        });
      }
      drawSortedFaces(ctx, cam, faces, 'none', 0);

      // Base rim (front solid, back dashed)
      for (let i = 0; i < segs; i++) {
        const ni = (i + 1) % segs;
        const pMid = cam.project(
          (basePts[i].x + basePts[ni].x) / 2,
          (basePts[i].y + basePts[ni].y) / 2,
          0
        );
        const isFront = pMid.depth >= 0;
        draw3DSegment(
          ctx,
          cam,
          basePts[i],
          basePts[ni],
          isFront ? '#1E3A8A' : 'rgba(30, 58, 138, 0.45)',
          isFront ? 1.9 : 1.25,
          isFront ? undefined : [4, 4]
        );
      }

      // Silhouette slant lines
      const xyLen = Math.hypot(cam.camDir.x, cam.camDir.y);
      const tx = xyLen > 0.05 ? -cam.camDir.y / xyLen : 1;
      const ty = xyLen > 0.05 ? cam.camDir.x / xyLen : 0;
      draw3DSegment(ctx, cam, { x: tx * r, y: ty * r, z: 0 }, S, '#1E3A8A', 2);
      draw3DSegment(ctx, cam, { x: -tx * r, y: -ty * r, z: 0 }, S, '#1E3A8A', 2);

      drawOxyzAxes(ctx, cam, bounds, 'front');

      // Height SO & radius r
      draw3DSegment(ctx, cam, O, S, '#DC2626', 2.2, [5, 4]);
      const radPt: Vec3 = { x: 0, y: r, z: 0 };
      draw3DSegment(ctx, cam, O, radPt, '#DC2626', 2.2);
      drawMidpointLabel(ctx, cam, O, S, spec.geoLabelH || 'h = 3', '#DC2626', -18, 0);
      drawMidpointLabel(ctx, cam, O, radPt, spec.geoLabelA || 'r = 2', '#DC2626', 6, 13);

      drawVertexDotAndLabel(ctx, cam, S, 'S(0;0;3)', '#1D4ED8', 8, -8);
      drawVertexDotAndLabel(ctx, cam, { x: r, y: 0, z: 0 }, 'A(2;0;0)', '#B91C1C', -8, 13);
      drawVertexDotAndLabel(ctx, cam, { x: 0, y: r, z: 0 }, 'B(0;2;0)', '#047857', 8, 13);
      break;
    }

    case 'sphere': {
      // Sphere centered at O(0,0,0), radius r = 2
      const r = 2;
      const oProj = cam.project(0, 0, 0);
      const rPx = r * oProj.scale;

      // Soft lit sphere disk
      const grad = ctx.createRadialGradient(
        oProj.sx - rPx * 0.28,
        oProj.sy - rPx * 0.3,
        rPx * 0.08,
        oProj.sx,
        oProj.sy,
        rPx
      );
      grad.addColorStop(0, 'rgba(219, 234, 254, 0.72)');
      grad.addColorStop(0.65, 'rgba(96, 165, 250, 0.28)');
      grad.addColorStop(1, 'rgba(30, 64, 175, 0.42)');
      ctx.save();
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(oProj.sx, oProj.sy, rPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      const drawGreatCircle = (
        pointAt: (t: number) => Vec3,
        colorFront: string,
        colorBack: string,
        widthFront = 1.65
      ) => {
        const segs = 48;
        for (let i = 0; i < segs; i++) {
          const t1 = (i / segs) * Math.PI * 2;
          const t2 = ((i + 1) / segs) * Math.PI * 2;
          const p1 = pointAt(t1);
          const p2 = pointAt(t2);
          const prMid = cam.project((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, (p1.z + p2.z) / 2);
          const isFront = prMid.depth >= 0;
          draw3DSegment(
            ctx,
            cam,
            p1,
            p2,
            isFront ? colorFront : colorBack,
            isFront ? widthFront : 1.05,
            isFront ? undefined : [4, 4]
          );
        }
      };

      // Equator (Oxy) and two principal meridians (Oxz, Oyz)
      drawGreatCircle(
        (t) => ({ x: r * Math.cos(t), y: r * Math.sin(t), z: 0 }),
        '#1E3A8A',
        'rgba(30,58,138,0.38)',
        1.7
      );
      drawGreatCircle(
        (t) => ({ x: r * Math.cos(t), y: 0, z: r * Math.sin(t) }),
        'rgba(220,38,38,0.6)',
        'rgba(220,38,38,0.22)',
        1.25
      );
      drawGreatCircle(
        (t) => ({ x: 0, y: r * Math.cos(t), z: r * Math.sin(t) }),
        'rgba(5,150,105,0.6)',
        'rgba(5,150,105,0.22)',
        1.25
      );

      // ±45° latitude rings for clear 3D curvature
      const zLat = r * Math.sin(Math.PI / 4);
      const rLat = r * Math.cos(Math.PI / 4);
      drawGreatCircle(
        (t) => ({ x: rLat * Math.cos(t), y: rLat * Math.sin(t), z: zLat }),
        'rgba(30,58,138,0.45)',
        'rgba(30,58,138,0.18)',
        1
      );
      drawGreatCircle(
        (t) => ({ x: rLat * Math.cos(t), y: rLat * Math.sin(t), z: -zLat }),
        'rgba(30,58,138,0.35)',
        'rgba(30,58,138,0.15)',
        1
      );

      drawOxyzAxes(ctx, cam, bounds, 'front');

      // Radius vector in red
      const radEnd: Vec3 = { x: r, y: 0, z: 0 };
      draw3DSegment(ctx, cam, { x: 0, y: 0, z: 0 }, radEnd, '#DC2626', 2.4);
      drawMidpointLabel(ctx, cam, { x: 0, y: 0, z: 0 }, radEnd, spec.geoLabelA || 'r = 2', '#DC2626', 0, -13);

      drawVertexDotAndLabel(ctx, cam, { x: r, y: 0, z: 0 }, 'A(2;0;0)', '#B91C1C', -8, 13);
      drawVertexDotAndLabel(ctx, cam, { x: 0, y: r, z: 0 }, 'B(0;2;0)', '#047857', 8, 13);
      drawVertexDotAndLabel(ctx, cam, { x: 0, y: 0, z: r }, 'C(0;0;2)', '#1D4ED8', 8, -10);
      break;
    }
  }

  // Title badge
  if (spec.geoTitle) {
    ctx.save();
    ctx.font = 'bold 12px "Plus Jakarta Sans", "Noto Sans Khmer", sans-serif';
    const tw = Math.min(w - 24, ctx.measureText(spec.geoTitle).width + 20);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(10, 10, tw, 26, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.geoTitle, 20, 23, tw - 16);
    ctx.restore();
  }

  drawAxisLegendBadge(ctx, w, h);
}

function drawGeometryFigure(
  ctx: CanvasRenderingContext2D,
  spec: FormGraphSpec,
  w: number,
  h: number
) {
  if (is3DGeometryShape(spec.geometryShape)) {
    draw3DGeometryInOxyz(ctx, spec, w, h);
    return;
  }

  const cx = w / 2;
  const cy = h / 2 + 8;
  const s = Math.min(w, h) * 0.34;

  ctx.strokeStyle = '#1E3A8A';
  ctx.fillStyle = 'rgba(59, 130, 246, 0.12)';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const label = (text: string, x: number, y: number, color = '#0F172A') => {
    if (!text) return;
    ctx.font = 'bold 13px "JetBrains Mono", "Noto Sans Khmer", sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  };

  if (spec.geoTitle) {
    ctx.font = 'bold 13px "Plus Jakarta Sans", "Noto Sans Khmer", sans-serif';
    ctx.fillStyle = '#334155';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(spec.geoTitle, 14, 12);
  }

  switch (spec.geometryShape) {
    case 'right_triangle': {
      const x1 = cx - s;
      const y1 = cy + s * 0.72;
      const x2 = cx + s;
      const y2 = y1;
      const x3 = x1;
      const y3 = cy - s * 0.85;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(x1, y1 - 16, 16, 16);
      label(spec.geoLabelA || 'a', x1 - 24, (y1 + y3) / 2, '#1E3A8A');
      label(spec.geoLabelB || 'b', (x1 + x2) / 2, y1 + 20, '#1E3A8A');
      label(spec.geoLabelC || 'c', (x2 + x3) / 2 + 22, (y2 + y3) / 2 - 10, '#DC2626');
      break;
    }
    case 'triangle': {
      const x1 = cx - s * 1.1;
      const y1 = cy + s * 0.72;
      const x2 = cx + s * 1.1;
      const y2 = y1;
      const x3 = cx - s * 0.15;
      const y3 = cy - s * 0.82;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(x3, y3);
      ctx.lineTo(x3, y1);
      ctx.stroke();
      ctx.restore();
      label(spec.geoLabelH || 'h', x3 + 18, (y1 + y3) / 2, '#DC2626');
      label(spec.geoLabelA || 'a', (x1 + x3) / 2 - 22, (y1 + y3) / 2);
      label(spec.geoLabelB || 'b', cx, y1 + 20);
      label(spec.geoLabelC || 'c', (x2 + x3) / 2 + 22, (y2 + y3) / 2);
      break;
    }
    case 'circle': {
      ctx.beginPath();
      ctx.arc(cx, cy - 4, s * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 4);
      ctx.lineTo(cx + s * 0.88, cy - 4);
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(cx, cy - 4, 3.8, 0, Math.PI * 2);
      ctx.fill();
      label('O', cx - 12, cy - 12);
      label(spec.geoLabelA || 'r', cx + s * 0.44, cy - 18, '#DC2626');
      break;
    }
    case 'rectangle': {
      const rw = s * 1.9;
      const rh = s * 1.15;
      ctx.beginPath();
      ctx.rect(cx - rw / 2, cy - rh / 2, rw, rh);
      ctx.fill();
      ctx.stroke();
      label(spec.geoLabelA || 'L', cx, cy + rh / 2 + 20);
      label(spec.geoLabelB || 'W', cx + rw / 2 + 24, cy);
      break;
    }
    case 'trapezoid': {
      const bw = s * 2.1;
      const tw = s * 1.15;
      const th = s * 1.2;
      const yTop = cy - th / 2;
      const yBot = cy + th / 2;
      ctx.beginPath();
      ctx.moveTo(cx - tw / 2, yTop);
      ctx.lineTo(cx + tw / 2, yTop);
      ctx.lineTo(cx + bw / 2, yBot);
      ctx.lineTo(cx - bw / 2, yBot);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(cx - tw / 2, yTop);
      ctx.lineTo(cx - tw / 2, yBot);
      ctx.stroke();
      ctx.restore();
      label(spec.geoLabelA || 'a', cx, yTop - 16);
      label(spec.geoLabelB || 'b', cx, yBot + 18);
      label(spec.geoLabelH || 'h', cx - tw / 2 + 16, cy, '#DC2626');
      break;
    }
  }
}

export const GraphCanvasPreview: React.FC<GraphCanvasPreviewProps> = ({
  spec,
  width = 620,
  height = 330,
  className = '',
  onCanvasReady,
  interactiveRotate = false,
  onRotateChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    startRotZ: number;
    startRotX: number;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawGraphSpecToCanvas(canvas, spec, width, height);
    onCanvasReady?.(canvas);
  }, [height, onCanvasReady, spec, width]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactiveRotate || !onRotateChange) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startRotZ: spec.rotZ ?? 42,
      startRotX: spec.rotX ?? 28,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactiveRotate || !onRotateChange) return;
    const state = dragRef.current;
    if (!state || !state.active || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const nextZ = ((Math.round(state.startRotZ - dx * 0.5) % 360) + 360) % 360;
    const nextX = Math.max(-80, Math.min(82, Math.round(state.startRotX + dy * 0.45)));
    onRotateChange(nextZ, nextX);
  };

  const endDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setIsDragging(false);
  };

  return (
    <canvas
      ref={canvasRef}
      style={{ aspectRatio: `${width} / ${height}` }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className={`block w-full h-auto bg-white rounded-lg border border-[#E2E8F0] select-none ${
        interactiveRotate
          ? isDragging
            ? 'touch-none cursor-grabbing'
            : 'touch-none cursor-grab'
          : ''
      } ${className}`}
    />
  );
};
