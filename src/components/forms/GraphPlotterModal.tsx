import React, { useRef, useState } from 'react';
import { Check, Download, Orbit, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import {
  FormGraphSpec,
  GeometryShapeId,
  GraphMode,
  getDefaultGraphSpec,
} from '../../data/formPresets';
import {
  GraphCanvasPreview,
  drawGraphSpecToCanvas,
  is3DGeometryShape,
} from './GraphCanvasPreview';

interface GraphPlotterModalProps {
  language: 'en' | 'km';
  initialSpec?: FormGraphSpec | null;
  onSave: (spec: FormGraphSpec) => void;
  onClose: () => void;
}

const CURVE_COLORS = ['#2532F0', '#E11D1D', '#059669', '#7C3AED', '#EA580C', '#0284C7'];

const GEO_SHAPES: { id: GeometryShapeId; en: string; km: string }[] = [
  { id: 'right_triangle', en: 'Right Triangle', km: 'ត្រីកោណកែង' },
  { id: 'triangle', en: 'Triangle', km: 'ត្រីកោណ' },
  { id: 'circle', en: 'Circle', km: 'រង្វង់' },
  { id: 'rectangle', en: 'Rectangle', km: 'ចតុកោណកែង' },
  { id: 'trapezoid', en: 'Trapezoid', km: 'ចតុកោណព្នាយ' },
  { id: 'cube', en: 'Cube / Prism', km: 'គូប / ប្រលេពីប៉ែត' },
  { id: 'cylinder', en: 'Cylinder', km: 'ស៊ីឡាំង' },
  { id: 'cone', en: 'Cone', km: 'កោណ' },
  { id: 'sphere', en: 'Sphere', km: 'ស្វ៊ែរ' },
  { id: 'pyramid', en: 'Pyramid', km: 'ពីរ៉ាមីត' },
];

export const GraphPlotterModal: React.FC<GraphPlotterModalProps> = ({
  language,
  initialSpec,
  onSave,
  onClose,
}) => {
  const isKm = language === 'km';
  const [spec, setSpec] = useState<FormGraphSpec>(() => {
    if (initialSpec) {
      return {
        ...getDefaultGraphSpec(),
        ...initialSpec,
        functions: (initialSpec.functions || []).map((f) => ({ ...f })),
        points: (initialSpec.points || []).map((p) => ({ ...p })),
      };
    }
    return getDefaultGraphSpec();
  });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const is3DActive =
    spec.mode === '3d' || (spec.mode === 'geometry' && is3DGeometryShape(spec.geometryShape));

  const setViewAngles = (rotZ: number, rotX: number) => {
    setSpec((p) => ({ ...p, rotZ, rotX }));
  };

  const handleDownloadPng = () => {
    const temp = document.createElement('canvas');
    drawGraphSpecToCanvas(temp, spec, 960, 520);
    const a = document.createElement('a');
    a.href = temp.toDataURL('image/png');
    a.download = `math-graph-${spec.mode}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const apply2DPreset = (preset: 'parabola' | 'cubic' | 'trig' | 'exp') => {
    if (preset === 'parabola') {
      setSpec((p) => ({
        ...p,
        mode: '2d',
        xMin: -7,
        xMax: 7,
        yMin: -5.5,
        yMax: 5.5,
        functions: [
          { id: 'fn_1', expr: 'y = x^2 - 2*x - 3', color: '#2532F0' },
          { id: 'fn_2', expr: 'y = x + 1', color: '#E11D1D' },
        ],
        points: [{ id: 'pt_1', x: 1, y: -4, label: 'I(1, -4)', color: '#059669', dashed: true }],
      }));
    } else if (preset === 'cubic') {
      setSpec((p) => ({
        ...p,
        mode: '2d',
        xMin: -4,
        xMax: 4,
        yMin: -5,
        yMax: 5,
        functions: [{ id: 'fn_1', expr: 'y = x^3 - 3*x', color: '#7C3AED' }],
        points: [
          { id: 'pt_1', x: -1, y: 2, label: 'A(-1, 2)', color: '#059669', dashed: true },
          { id: 'pt_2', x: 1, y: -2, label: 'B(1, -2)', color: '#E11D1D', dashed: true },
        ],
      }));
    } else if (preset === 'trig') {
      setSpec((p) => ({
        ...p,
        mode: '2d',
        xMin: -6.5,
        xMax: 6.5,
        yMin: -2,
        yMax: 2,
        functions: [
          { id: 'fn_1', expr: 'y = sin(x)', color: '#2532F0' },
          { id: 'fn_2', expr: 'y = cos(x)', color: '#EA580C' },
        ],
        points: [],
      }));
    } else {
      setSpec((p) => ({
        ...p,
        mode: '2d',
        xMin: -4,
        xMax: 6,
        yMin: -3,
        yMax: 7,
        functions: [
          { id: 'fn_1', expr: 'y = exp(x)', color: '#E11D1D' },
          { id: 'fn_2', expr: 'y = ln(x)', color: '#0284C7' },
          { id: 'fn_3', expr: 'y = x', color: '#64748B' },
        ],
        points: [
          { id: 'pt_1', x: 0, y: 1, label: '(0, 1)', color: '#059669', dashed: false },
          { id: 'pt_2', x: 1, y: 0, label: '(1, 0)', color: '#059669', dashed: false },
        ],
      }));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-xl shadow-2xl border border-[#CBD5E1] overflow-hidden flex flex-col max-h-[93vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#1E3A8A] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <Orbit className="w-5 h-5" />
            <h3 className="font-display font-semibold text-base">
              {isKm
                ? 'សង់ក្រាប 2D/3D និងធរណីមាត្រ'
                : '2D / 3D Graph & Geometry Builder'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-full hover:bg-white/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto pw-scroll">
          {/* Mode Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 bg-[#F1F5F9] p-1 rounded-lg">
              {(
                [
                  { id: '2d', en: '2D Functions', km: 'ក្រាប 2D' },
                  { id: '3d', en: '3D Surface', km: 'ក្រាប 3D' },
                  { id: 'geometry', en: 'Geometry', km: 'ធរណីមាត្រ' },
                ] as { id: GraphMode; en: string; km: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSpec((p) => ({ ...p, mode: m.id }))}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    spec.mode === m.id
                      ? 'bg-[#1E3A8A] text-white shadow-xs'
                      : 'text-[#334155] hover:text-[#0F172A]'
                  }`}
                >
                  {isKm ? m.km : m.en}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#CBD5E1] rounded-md text-[#1E293B] hover:bg-[#F8FAFC] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isKm ? 'ទាញយក PNG' : 'Download PNG'}</span>
            </button>
          </div>

          {/* Live Graph Preview */}
          <div className="bg-[#F8FAFC] rounded-xl p-2 border border-[#E2E8F0] space-y-2">
            <GraphCanvasPreview
              spec={spec}
              width={660}
              height={340}
              interactiveRotate={is3DActive}
              onRotateChange={(rotZ, rotX) => setViewAngles(rotZ, rotX)}
              onCanvasReady={(el) => {
                canvasRef.current = el;
              }}
            />
            {is3DActive && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#475569]">
                <div className="flex items-center gap-1.5">
                  <Orbit className="w-3.5 h-3.5 text-[#1E3A8A]" />
                  <span>
                    {isKm
                      ? 'អូសលើរូបដោយផ្ទាល់ដើម្បីបង្វិល 3D · តម្រុយ (x ; y ; z)'
                      : 'Drag directly on canvas to rotate 3D · Axes (x ; y ; z)'}
                  </span>
                </div>
                <span className="font-mono text-[#1E293B] bg-white border border-[#E2E8F0] px-2 py-0.5 rounded">
                  Z: {spec.rotZ}° · X: {spec.rotX}°
                </span>
              </div>
            )}
          </div>

          {/* Mode-Specific Controls */}
          {spec.mode === '2d' && (
            <div className="space-y-4">
              {/* Quick Presets */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-[#475569] mr-1">
                  {isKm ? 'គំរូរហ័ស៖' : 'Presets:'}
                </span>
                <button
                  type="button"
                  onClick={() => apply2DPreset('parabola')}
                  className="px-2.5 py-1 text-xs rounded border border-[#CBD5E1] bg-white hover:border-[#1E3A8A] cursor-pointer"
                >
                  {isKm ? 'ប៉ារ៉ាបូល + បន្ទាត់' : 'Parabola + Line'}
                </button>
                <button
                  type="button"
                  onClick={() => apply2DPreset('cubic')}
                  className="px-2.5 py-1 text-xs rounded border border-[#CBD5E1] bg-white hover:border-[#1E3A8A] cursor-pointer"
                >
                  {isKm ? 'ដឺក្រេទី៣' : 'Cubic'}
                </button>
                <button
                  type="button"
                  onClick={() => apply2DPreset('trig')}
                  className="px-2.5 py-1 text-xs rounded border border-[#CBD5E1] bg-white hover:border-[#1E3A8A] cursor-pointer"
                >
                  sin &amp; cos
                </button>
                <button
                  type="button"
                  onClick={() => apply2DPreset('exp')}
                  className="px-2.5 py-1 text-xs rounded border border-[#CBD5E1] bg-white hover:border-[#1E3A8A] cursor-pointer"
                >
                  eˣ &amp; ln(x)
                </button>
              </div>

              {/* Curves Editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1E293B]">
                    {isKm ? 'អនុគមន៍ (ឧ. y = x^2 - 2*x - 3)' : 'Functions (e.g. y = x^2 - 2*x - 3)'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSpec((p) => ({
                        ...p,
                        functions: [
                          ...p.functions,
                          {
                            id: 'fn_' + Date.now(),
                            expr: 'y = 0.5*x + 2',
                            color: CURVE_COLORS[p.functions.length % CURVE_COLORS.length],
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isKm ? 'បន្ថែមខ្សែកោង' : 'Add curve'}</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {spec.functions.map((f, idx) => (
                    <div key={f.id} className="flex items-center gap-2">
                      <input
                        type="color"
                        value={f.color}
                        onChange={(e) =>
                          setSpec((p) => ({
                            ...p,
                            functions: p.functions.map((it) =>
                              it.id === f.id ? { ...it, color: e.target.value } : it
                            ),
                          }))
                        }
                        aria-label={`Color for function ${idx + 1}`}
                        className="w-8 h-8 rounded border border-[#CBD5E1] cursor-pointer shrink-0"
                      />
                      <input
                        type="text"
                        value={f.expr}
                        onChange={(e) =>
                          setSpec((p) => ({
                            ...p,
                            functions: p.functions.map((it) =>
                              it.id === f.id ? { ...it, expr: e.target.value } : it
                            ),
                          }))
                        }
                        placeholder="y = x^2 - 2*x - 3"
                        className="flex-1 px-3 py-1.5 text-sm font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded focus:outline-none focus:border-[#1E3A8A]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setSpec((p) => ({
                            ...p,
                            functions: p.functions.filter((it) => it.id !== f.id),
                          }))
                        }
                        aria-label="Remove curve"
                        className="p-1.5 text-[#64748B] hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Points Editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1E293B]">
                    {isKm ? 'ចំណុចពិសេស (កំពូល / ចំណុចប្រសព្វ)' : 'Labeled points (vertex / intercepts)'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSpec((p) => ({
                        ...p,
                        points: [
                          ...p.points,
                          {
                            id: 'pt_' + Date.now(),
                            x: 0,
                            y: 0,
                            label: 'A(0, 0)',
                            color: '#059669',
                            dashed: true,
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isKm ? 'បន្ថែមចំណុច' : 'Add point'}</span>
                  </button>
                </div>

                {spec.points.map((pt) => (
                  <div key={pt.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="color"
                      value={pt.color}
                      onChange={(e) =>
                        setSpec((p) => ({
                          ...p,
                          points: p.points.map((it) =>
                            it.id === pt.id ? { ...it, color: e.target.value } : it
                          ),
                        }))
                      }
                      className="col-span-2 sm:col-span-1 w-full h-8 rounded border border-[#CBD5E1] cursor-pointer"
                    />
                    <input
                      type="text"
                      value={pt.label}
                      onChange={(e) =>
                        setSpec((p) => ({
                          ...p,
                          points: p.points.map((it) =>
                            it.id === pt.id ? { ...it, label: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder="I(1, -4)"
                      className="col-span-4 sm:col-span-4 px-2.5 py-1.5 text-xs font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded"
                    />
                    <input
                      type="number"
                      step="0.5"
                      value={pt.x}
                      onChange={(e) =>
                        setSpec((p) => ({
                          ...p,
                          points: p.points.map((it) =>
                            it.id === pt.id ? { ...it, x: Number(e.target.value) } : it
                          ),
                        }))
                      }
                      aria-label="Point X"
                      className="col-span-2 px-2 py-1.5 text-xs font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded"
                    />
                    <input
                      type="number"
                      step="0.5"
                      value={pt.y}
                      onChange={(e) =>
                        setSpec((p) => ({
                          ...p,
                          points: p.points.map((it) =>
                            it.id === pt.id ? { ...it, y: Number(e.target.value) } : it
                          ),
                        }))
                      }
                      aria-label="Point Y"
                      className="col-span-2 px-2 py-1.5 text-xs font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded"
                    />
                    <label className="hidden sm:flex col-span-2 items-center gap-1 text-[11px] text-[#475569] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pt.dashed !== false}
                        onChange={(e) =>
                          setSpec((p) => ({
                            ...p,
                            points: p.points.map((it) =>
                              it.id === pt.id ? { ...it, dashed: e.target.checked } : it
                            ),
                          }))
                        }
                      />
                      <span>{isKm ? 'ចុចៗ' : 'Dash'}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setSpec((p) => ({
                          ...p,
                          points: p.points.filter((it) => it.id !== pt.id),
                        }))
                      }
                      className="col-span-2 sm:col-span-1 flex justify-center p-1 text-[#64748B] hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Axis Ranges */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-[#E2E8F0]">
                {(
                  [
                    ['xMin', 'X Min'],
                    ['xMax', 'X Max'],
                    ['yMin', 'Y Min'],
                    ['yMax', 'Y Max'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="block">
                    <span className="text-[11px] font-medium text-[#64748B]">{label}</span>
                    <input
                      type="number"
                      step="1"
                      value={spec[key]}
                      onChange={(e) =>
                        setSpec((p) => ({ ...p, [key]: Number(e.target.value) }))
                      }
                      className="mt-0.5 w-full px-2.5 py-1.5 text-xs font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {spec.mode === '3d' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#1E293B]">
                  {isKm ? 'សមីការផ្ទៃ 3D (z = f(x, y))' : '3D Surface equation z = f(x, y)'}
                </label>
                <input
                  type="text"
                  value={spec.surfaceExpr}
                  onChange={(e) => setSpec((p) => ({ ...p, surfaceExpr: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[
                    'sin(sqrt(x^2 + y^2))',
                    'cos(x) * sin(y)',
                    '0.18 * (x^2 - y^2)',
                    '0.16 * (x^2 + y^2) - 1.5',
                  ].map((expr) => (
                    <button
                      key={expr}
                      type="button"
                      onClick={() => setSpec((p) => ({ ...p, surfaceExpr: expr }))}
                      className="px-2.5 py-1 text-xs font-mono rounded border border-[#CBD5E1] bg-white hover:border-[#1E3A8A] cursor-pointer"
                    >
                      {expr}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {spec.mode === 'geometry' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {GEO_SHAPES.map((shape) => {
                  const shapeIs3D = is3DGeometryShape(shape.id);
                  return (
                    <button
                      key={shape.id}
                      type="button"
                      onClick={() => setSpec((p) => ({ ...p, geometryShape: shape.id }))}
                      className={`px-2 py-2 text-xs font-medium rounded-md border text-center cursor-pointer transition-colors ${
                        spec.geometryShape === shape.id
                          ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                          : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <span>{isKm ? shape.km : shape.en}</span>
                      {shapeIs3D && (
                        <span
                          className={`ml-1 text-[10px] font-bold ${
                            spec.geometryShape === shape.id ? 'text-blue-200' : 'text-[#2563EB]'
                          }`}
                        >
                          3D
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <label className="block col-span-2 sm:col-span-5">
                  <span className="text-[11px] font-medium text-[#64748B]">
                    {isKm ? 'ចំណងជើងរូប (ស្រេចចិត្ត)' : 'Figure title (optional)'}
                  </span>
                  <input
                    type="text"
                    value={spec.geoTitle || ''}
                    onChange={(e) => setSpec((p) => ({ ...p, geoTitle: e.target.value }))}
                    placeholder={isKm ? 'ឧ. ត្រីកោណកែង ABC' : 'e.g. Right triangle ABC'}
                    className="mt-0.5 w-full px-2.5 py-1.5 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded"
                  />
                </label>
                {(
                  [
                    ['geoLabelA', 'Label a / r / L'],
                    ['geoLabelB', 'Label b / W'],
                    ['geoLabelC', 'Label c'],
                    ['geoLabelH', 'Label h (height)'],
                  ] as const
                ).map(([key, lbl]) => (
                  <label key={key} className="block">
                    <span className="text-[11px] font-medium text-[#64748B]">{lbl}</span>
                    <input
                      type="text"
                      value={spec[key]}
                      onChange={(e) => setSpec((p) => ({ ...p, [key]: e.target.value }))}
                      className="mt-0.5 w-full px-2.5 py-1.5 text-xs font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Shared 3D View Presets & Rotation Controls for 3D Surface and 3D Geometry */}
          {is3DActive && (
            <div className="space-y-3 pt-3 border-t border-[#E2E8F0]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-[#475569] mr-1">
                  {isKm ? 'ទិដ្ឋភាពកាមេរ៉ា៖' : 'View presets:'}
                </span>
                {(
                  [
                    { label: '3D (Oxyz)', rotZ: 42, rotX: 28 },
                    { label: 'Top (Oxy)', rotZ: 270, rotX: 82 },
                    { label: 'Front (Oxz)', rotZ: 270, rotX: 0 },
                    { label: 'Side (Oyz)', rotZ: 0, rotX: 0 },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setViewAngles(preset.rotZ, preset.rotX)}
                    className={`px-2.5 py-1 text-xs font-medium rounded border cursor-pointer transition-colors ${
                      spec.rotZ === preset.rotZ && spec.rotX === preset.rotX
                        ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                        : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#1E3A8A]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setViewAngles(42, 28)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC] cursor-pointer ml-auto"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{isKm ? 'កំណត់ឡើងវិញ' : 'Reset'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <div className="flex justify-between text-xs text-[#475569]">
                    <span>{isKm ? 'បង្វិលជុំវិញអ័ក្ស z (Azimuth)' : 'Rotate around z (Azimuth)'}</span>
                    <span className="font-mono-num">{spec.rotZ}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={spec.rotZ}
                    onChange={(e) => setViewAngles(Number(e.target.value), spec.rotX)}
                    className="w-full accent-[#1E3A8A]"
                  />
                </label>
                <label className="block space-y-1">
                  <div className="flex justify-between text-xs text-[#475569]">
                    <span>{isKm ? 'មុំមើលឡើង/ចុះ (Elevation)' : 'Elevation tilt'}</span>
                    <span className="font-mono-num">{spec.rotX}°</span>
                  </div>
                  <input
                    type="range"
                    min={-80}
                    max={82}
                    value={spec.rotX}
                    onChange={(e) => setViewAngles(spec.rotZ, Number(e.target.value))}
                    className="w-full accent-[#1E3A8A]"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs sm:text-sm font-medium text-[#334155] border border-[#CBD5E1] rounded-lg hover:bg-white cursor-pointer"
          >
            {isKm ? 'បោះបង់' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => onSave(spec)}
            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#1E3A8A] rounded-lg hover:bg-[#1E40AF] cursor-pointer whitespace-nowrap"
          >
            <Check className="w-4 h-4" />
            <span>{isKm ? 'បញ្ចូលក្រាបក្នុងសំណួរ' : 'Attach Graph to Question'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
