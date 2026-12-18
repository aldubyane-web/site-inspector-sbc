import React, { useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  BlueprintDeviationPin,
  BlueprintLayerId,
  RectificationFollowUpItem,
} from '../types';
import { latLngToUtmGridReference } from '../services/mapService';
import { LeafletSiteMap } from './LeafletSiteMap';

interface InteractivePlanStudioProps {
  language: 'ar' | 'en';
  blueprintPreview: string;
  blueprintTitle: string;
  siteImageUrl?: string | null;
  activeLayer: BlueprintLayerId;
  onChangeLayer: (layer: BlueprintLayerId) => void;
  pins: BlueprintDeviationPin[];
  onChangePins: (pins: BlueprintDeviationPin[]) => void;
  siteLatitude?: number;
  siteLongitude?: number;
  siteGpsAccuracyMeters?: number;
  siteLocationName?: string;
  availableNcrs?: RectificationFollowUpItem[];
  onLinkPinToNewNcr?: (pin: BlueprintDeviationPin) => void;
  onLinkPinToExistingNcr?: (pin: BlueprintDeviationPin, ncrId: string) => void;
  onExportToast?: (msg: string) => void;
}

type PlanToolMode = 'pin' | 'arrow' | 'circle' | 'rect' | 'measure' | 'view';

export function isPdfSource(src?: string | null): boolean {
  if (!src) return false;
  return src.startsWith('data:application/pdf') || /\.pdf(\?|$)/i.test(src);
}

const LAYER_META: {
  id: BlueprintLayerId;
  labelAr: string;
  labelEn: string;
  accent: string;
  badgeClass: string;
}[] = [
  {
    id: 'architectural',
    labelAr: 'معماري',
    labelEn: 'Architectural',
    accent: '#38bdf8',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  },
  {
    id: 'structural',
    labelAr: 'إنشائي',
    labelEn: 'Structural',
    accent: '#f59e0b',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  },
  {
    id: 'electrical',
    labelAr: 'كهرباء',
    labelEn: 'Electrical',
    accent: '#eab308',
    badgeClass: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
  },
  {
    id: 'mechanical',
    labelAr: 'ميكانيكا',
    labelEn: 'Mechanical',
    accent: '#10b981',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  },
];

export const InteractivePlanStudio: React.FC<InteractivePlanStudioProps> = ({
  language,
  blueprintPreview,
  blueprintTitle,
  siteImageUrl,
  activeLayer,
  onChangeLayer,
  pins,
  onChangePins,
  siteLatitude = 24.4672,
  siteLongitude = 39.6111,
  siteGpsAccuracyMeters,
  siteLocationName,
  availableNcrs = [],
  onLinkPinToNewNcr,
  onLinkPinToExistingNcr,
  onExportToast,
}) => {
  const isEn = language === 'en';
  const [compareMode, setCompareMode] = useState<'overlay' | 'side-by-side'>(
    siteImageUrl ? 'overlay' : 'side-by-side'
  );
  const [opacity, setOpacity] = useState<number>(58);
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [offsetXPercent, setOffsetXPercent] = useState<number>(0);
  const [offsetYPercent, setOffsetYPercent] = useState<number>(0);

  const [toolMode, setToolMode] = useState<PlanToolMode>('pin');
  const [pinLabelInput, setPinLabelInput] = useState<string>(
    isEn ? 'Column Offset Deviation' : 'انحراف محور عمود عن المخطط'
  );
  const [elevationInput, setElevationInput] = useState<string>('+3.20m');
  const [pinNoteInput, setPinNoteInput] = useState<string>('');
  const [planWidthMeters, setPlanWidthMeters] = useState<number>(12);
  const [pendingMeasureStart, setPendingMeasureStart] = useState<{ xPercent: number; yPercent: number } | null>(null);
  const [selectedExistingNcrId, setSelectedExistingNcrId] = useState<string>(availableNcrs[0]?.id || '');
  const [showSatelliteMiniMap, setShowSatelliteMiniMap] = useState<boolean>(false);
  const [satelliteLayerType, setSatelliteLayerType] = useState<'satellite' | 'streets'>('satellite');
  const [exportingPng, setExportingPng] = useState<boolean>(false);

  const canvasExportRef = useRef<HTMLDivElement | null>(null);

  const activeLayerObj = useMemo(
    () => LAYER_META.find((l) => l.id === activeLayer) || LAYER_META[1],
    [activeLayer]
  );

  const visiblePins = useMemo(
    () => pins.filter((p) => p.layerId === activeLayer),
    [pins, activeLayer]
  );

  const handlePlanCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (toolMode === 'view') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const xPercent = Math.max(2, Math.min(98, Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(2))));
    const yPercent = Math.max(2, Math.min(98, Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(2))));

    if (toolMode === 'measure') {
      if (!pendingMeasureStart) {
        setPendingMeasureStart({ xPercent, yPercent });
        return;
      }
      const dxMeters = ((xPercent - pendingMeasureStart.xPercent) / 100) * planWidthMeters;
      const dyMeters = ((yPercent - pendingMeasureStart.yPercent) / 100) * (planWidthMeters * 0.65);
      const distMeters = Math.sqrt(dxMeters * dxMeters + dyMeters * dyMeters);
      const distLabel = `${distMeters.toFixed(2)} m`;
      const newPin: BlueprintDeviationPin = {
        id: `plan-pin-${Date.now()}`,
        xPercent: pendingMeasureStart.xPercent,
        yPercent: pendingMeasureStart.yPercent,
        shape: 'measure',
        label: pinLabelInput.trim() || (isEn ? `Measured Span ${distLabel}` : `قياس مسافة ${distLabel}`),
        elevationLevel: elevationInput.trim() || undefined,
        note: pinNoteInput.trim() || undefined,
        layerId: activeLayer,
        measureP2: { xPercent, yPercent },
        distanceLabel: distLabel,
        gpsLat: siteLatitude,
        gpsLng: siteLongitude,
        gpsAccuracyMeters: siteGpsAccuracyMeters,
        gridReference: latLngToUtmGridReference(siteLatitude, siteLongitude),
        locationName: siteLocationName,
        createdAt: new Date().toISOString(),
      };
      onChangePins([...pins, newPin]);
      setPendingMeasureStart(null);
      return;
    }

    const newPin: BlueprintDeviationPin = {
      id: `plan-pin-${Date.now()}`,
      xPercent,
      yPercent,
      shape: toolMode,
      label: pinLabelInput.trim() || (isEn ? `Deviation #${pins.length + 1}` : `انحراف #${pins.length + 1}`),
      elevationLevel: elevationInput.trim() || undefined,
      note: pinNoteInput.trim() || undefined,
      layerId: activeLayer,
      gpsLat: siteLatitude,
      gpsLng: siteLongitude,
      gpsAccuracyMeters: siteGpsAccuracyMeters,
      gridReference: latLngToUtmGridReference(siteLatitude, siteLongitude),
      locationName: siteLocationName,
      createdAt: new Date().toISOString(),
    };
    onChangePins([...pins, newPin]);
  };

  const handleDeletePin = (id: string) => {
    onChangePins(pins.filter((p) => p.id !== id));
  };

  const handleExportAnnotatedPng = async () => {
    if (!canvasExportRef.current || exportingPng) return;
    setExportingPng(true);
    try {
      const dataUrl = await toPng(canvasExportRef.current, {
        pixelRatio: 2,
        backgroundColor: '#070b14',
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `annotated-plan-${activeLayer}-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onExportToast?.(
        isEn
          ? 'Annotated blueprint PNG downloaded successfully.'
          : 'تم تصدير المخطط المعلّم بالدبابيس والقياسات بصيغة PNG بنجاح.'
      );
    } catch {
      onExportToast?.(
        isEn
          ? 'Could not rasterize PDF/external preview; try loading an image/DXF plan.'
          : 'تعذّر تصدير PNG للمعاينة الحالية؛ استخدم صورة أو مخطط DXF لتحويل مباشر.'
      );
    } finally {
      setExportingPng(false);
    }
  };

  const renderPlanVisual = (src: string, extraStyle?: React.CSSProperties) => {
    if (isPdfSource(src)) {
      return (
        <div
          className="w-full h-full flex flex-col items-center justify-center bg-[#070b14] text-slate-200 relative"
          style={extraStyle}
        >
          <object data={src} type="application/pdf" className="w-full h-full pointer-events-none">
            <div className="p-6 text-center space-y-2">
              <div className="text-xs font-black text-sky-300">
                {isEn ? 'PDF Blueprint Loaded' : 'تم تحميل مخطط PDF التنفيذي'}
              </div>
              <div className="text-[11px] text-slate-400">{blueprintTitle}</div>
            </div>
          </object>
        </div>
      );
    }
    return (
      <img
        src={src}
        alt={blueprintTitle}
        className="w-full h-full object-contain pointer-events-none select-none"
        style={extraStyle}
      />
    );
  };

  const gridRef = latLngToUtmGridReference(siteLatitude, siteLongitude);

  return (
    <div
      id="interactive-plan-studio"
      className="rounded-2xl bg-[#070b14] border-2 border-indigo-500/35 p-4 sm:p-5 space-y-4 shadow-xl"
    >
      {/* Top Bar: Studio Title + Layers Switcher + Export PNG */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <span className="inline-flex items-center px-2 py-0.5 rounded bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 text-[10px] font-black">
            {isEn ? 'INTERACTIVE PLAN-VS-REALITY WORKSPACE' : 'استوديو قراءة المخطط التفاعلي مقابل الواقع'}
          </span>
          <h4 className="text-sm font-black text-white mt-1">
            {blueprintTitle}
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Layer Switcher */}
          <span className="text-[11px] font-bold text-slate-400 me-1">
            {isEn ? 'Layer:' : 'الطبقة:'}
          </span>
          {LAYER_META.map((layer) => (
            <button
              key={layer.id}
              type="button"
              id={`plan-layer-${layer.id}`}
              onClick={() => onChangeLayer(layer.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                activeLayer === layer.id
                  ? `${layer.badgeClass} ring-1 ring-white/25`
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {isEn ? layer.labelEn : layer.labelAr}
            </button>
          ))}

          <button
            type="button"
            id="plan-toggle-satellite-sync"
            onClick={() => setShowSatelliteMiniMap((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
              showSatelliteMiniMap
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            {isEn ? 'GPS Satellite Pin' : 'ربط GPS والقمر الصناعي'}
          </button>

          <button
            type="button"
            id="plan-export-annotated-png"
            onClick={handleExportAnnotatedPng}
            disabled={exportingPng}
            className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] cursor-pointer disabled:opacity-60"
          >
            {exportingPng
              ? isEn
                ? 'Exporting...'
                : 'جاري التصدير...'
              : isEn
              ? 'Export Annotated PNG'
              : 'تصدير المخطط المعلّم PNG'}
          </button>
        </div>
      </div>

      {/* Mode Switcher (Transparent Overlay vs Side-by-Side) + Overlay Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/75 border border-slate-800 rounded-xl p-2.5 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            id="plan-mode-overlay"
            onClick={() => setCompareMode('overlay')}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
              compareMode === 'overlay'
                ? 'bg-sky-500 text-slate-950 font-black'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            {isEn ? 'Transparent Overlay' : 'وضع الشفافية المتراكبة'}
          </button>
          <button
            type="button"
            id="plan-mode-side-by-side"
            onClick={() => setCompareMode('side-by-side')}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
              compareMode === 'side-by-side'
                ? 'bg-sky-500 text-slate-950 font-black'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            {isEn ? 'Side-by-Side' : 'جنباً إلى جنب'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          {compareMode === 'overlay' && (
            <label className="flex items-center gap-1.5 text-slate-300">
              <span>{isEn ? 'Opacity' : 'الشفافية'}: <strong className="text-sky-300">{opacity}%</strong></span>
              <input
                type="range"
                min={0}
                max={100}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-24 accent-sky-400 cursor-pointer"
              />
            </label>
          )}
          <label className="flex items-center gap-1.5 text-slate-300">
            <span>{isEn ? 'Zoom' : 'التكبير'}: <strong className="text-amber-300">{zoomScale.toFixed(1)}×</strong></span>
            <input
              type="range"
              min={1}
              max={2.4}
              step={0.1}
              value={zoomScale}
              onChange={(e) => setZoomScale(Number(e.target.value))}
              className="w-20 accent-amber-400 cursor-pointer"
            />
          </label>
          <label className="flex items-center gap-1 text-slate-300">
            <span>X:</span>
            <input
              type="range"
              min={-25}
              max={25}
              value={offsetXPercent}
              onChange={(e) => setOffsetXPercent(Number(e.target.value))}
              className="w-16 accent-emerald-400 cursor-pointer"
            />
          </label>
          <label className="flex items-center gap-1 text-slate-300">
            <span>Y:</span>
            <input
              type="range"
              min={-25}
              max={25}
              value={offsetYPercent}
              onChange={(e) => setOffsetYPercent(Number(e.target.value))}
              className="w-16 accent-emerald-400 cursor-pointer"
            />
          </label>
          {(zoomScale !== 1 || offsetXPercent !== 0 || offsetYPercent !== 0) && (
            <button
              type="button"
              onClick={() => {
                setZoomScale(1);
                setOffsetXPercent(0);
                setOffsetYPercent(0);
              }}
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              {isEn ? 'Reset View' : 'إعادة الضبط'}
            </button>
          )}
        </div>
      </div>

      {/* Markup & Distance Toolbar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 bg-slate-900/60 border border-slate-800 rounded-xl p-2.5 text-xs">
        <div className="lg:col-span-5 flex flex-wrap items-center gap-1.5">
          {[
            { id: 'pin' as const, labelAr: 'دبوس انحراف', labelEn: 'Drop Pin' },
            { id: 'arrow' as const, labelAr: 'سهم', labelEn: 'Arrow' },
            { id: 'circle' as const, labelAr: 'دائرة', labelEn: 'Circle' },
            { id: 'rect' as const, labelAr: 'مربع', labelEn: 'Box' },
            { id: 'measure' as const, labelAr: 'مسطرة قياس', labelEn: 'Measure' },
            { id: 'view' as const, labelAr: 'تصفح', labelEn: 'Pan' },
          ].map((tool) => (
            <button
              key={tool.id}
              type="button"
              id={`plan-tool-${tool.id}`}
              onClick={() => {
                setToolMode(tool.id);
                setPendingMeasureStart(null);
              }}
              className={`px-2.5 py-1.5 rounded-lg font-bold border cursor-pointer ${
                toolMode === tool.id
                  ? 'bg-amber-500 text-slate-950 border-amber-300 font-black'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {isEn ? tool.labelEn : tool.labelAr}
            </button>
          ))}
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            value={pinLabelInput}
            onChange={(e) => setPinLabelInput(e.target.value)}
            placeholder={isEn ? 'Marker Label...' : 'وصف علامة الانحراف...'}
            className="bg-[#070b14] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
          />
          <input
            type="text"
            id="plan-elevation-input"
            value={elevationInput}
            onChange={(e) => setElevationInput(e.target.value)}
            placeholder={isEn ? 'Elevation (e.g. +3.20m)' : 'المنسوب (مثل +3.20م)'}
            className="bg-[#070b14] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-amber-300"
          />
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-400 shrink-0">
              {isEn ? 'Scale W(m):' : 'عرض اللوحة(م):'}
            </span>
            <input
              type="number"
              min={1}
              max={500}
              value={planWidthMeters}
              onChange={(e) => setPlanWidthMeters(Math.max(1, Number(e.target.value) || 10))}
              className="w-full bg-[#070b14] border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono text-cyan-300"
            />
          </div>
        </div>
      </div>

      {/* Hint bar */}
      <div className="text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <span>
          {toolMode === 'measure'
            ? pendingMeasureStart
              ? isEn
                ? 'Click second point on plan to compute distance in meters.'
                : 'انقر على النقطة الثانية لحساب المسافة بالمتر على المخطط.'
              : isEn
              ? 'Click start point on plan to begin distance measurement.'
              : 'انقر على نقطة البداية على المخطط لقياس المسافة.'
            : toolMode === 'view'
            ? isEn
              ? 'View mode active — switch to Pin or Measure to annotate the drawing.'
              : 'وضع المعاينة نشط — اختر دبوس أو مسطرة لإضافة علامات على المخطط.'
            : isEn
            ? 'Click directly anywhere on the Blueprint Canvas to place a Deviation Pin or Markup.'
            : 'انقر مباشرة فوق أي موضع في المخطط لإسقاط دبوس الانحراف أو المنسوب.'}
        </span>
        <span className="font-mono text-cyan-300" dir="ltr">
          GPS: {siteLatitude.toFixed(5)}, {siteLongitude.toFixed(5)} | {gridRef}
        </span>
      </div>

      {/* Main Split: Plan Verification Canvas (+ Optional Reality Side-by-Side + Optional Satellite Map) */}
      <div
        className={`grid gap-4 ${
          compareMode === 'side-by-side' && siteImageUrl
            ? 'grid-cols-1 lg:grid-cols-2'
            : 'grid-cols-1'
        }`}
      >
        {/* Plan Interactive Canvas (Annotated PNG export root) */}
        <div
          ref={canvasExportRef}
          onClick={handlePlanCanvasClick}
          data-testid="interactive-plan-canvas"
          className={`relative aspect-video min-h-[300px] bg-[#050811] rounded-2xl overflow-hidden border border-slate-700/80 ${
            toolMode === 'view' ? 'cursor-default' : 'cursor-crosshair'
          }`}
        >
          {/* Base Reality Photo if Overlay mode is active */}
          {compareMode === 'overlay' && siteImageUrl && (
            <img
              src={siteImageUrl}
              alt={isEn ? 'Site Reality Photo' : 'صورة الواقع الميداني'}
              className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
            />
          )}

          {/* Blueprint layer with opacity, pan offset & zoom */}
          <div
            className="absolute inset-0 w-full h-full pointer-events-none transition-transform duration-150"
            style={{
              opacity: compareMode === 'overlay' && siteImageUrl ? opacity / 100 : 1,
              mixBlendMode: compareMode === 'overlay' && siteImageUrl ? 'screen' : 'normal',
              transform: `translate(${offsetXPercent}%, ${offsetYPercent}%) scale(${zoomScale})`,
              transformOrigin: 'center center',
            }}
          >
            {renderPlanVisual(blueprintPreview)}
          </div>

          {/* Layer Watermark Badge */}
          <div className="absolute top-2.5 right-2.5 z-20 pointer-events-none flex items-center gap-1.5">
            <span className={`px-2 py-0.5 rounded-md border text-[10px] font-black backdrop-blur-md ${activeLayerObj.badgeClass}`}>
              {isEn ? activeLayerObj.labelEn : `طبقة: ${activeLayerObj.labelAr}`}
            </span>
          </div>

          {/* SVG Vector Annotations Overlay (Arrows, Circles, Rects, Measure Rulers) */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none z-15"
          >
            {pendingMeasureStart && (
              <circle
                cx={pendingMeasureStart.xPercent}
                cy={pendingMeasureStart.yPercent}
                r="1.2"
                fill="#22d3ee"
                stroke="#ffffff"
                strokeWidth="0.4"
              />
            )}
            {visiblePins.map((pin) => {
              const color = pin.linkedNcrId ? '#10b981' : activeLayerObj.accent;
              if (pin.shape === 'measure' && pin.measureP2) {
                return (
                  <g key={pin.id}>
                    <line
                      x1={pin.xPercent}
                      y1={pin.yPercent}
                      x2={pin.measureP2.xPercent}
                      y2={pin.measureP2.yPercent}
                      stroke="#22d3ee"
                      strokeWidth="0.7"
                      strokeDasharray="1.5 1"
                    />
                    <circle cx={pin.xPercent} cy={pin.yPercent} r="1" fill="#22d3ee" />
                    <circle cx={pin.measureP2.xPercent} cy={pin.measureP2.yPercent} r="1" fill="#22d3ee" />
                  </g>
                );
              }
              if (pin.shape === 'circle') {
                return (
                  <circle
                    key={pin.id}
                    cx={pin.xPercent}
                    cy={pin.yPercent}
                    r="4.5"
                    fill="none"
                    stroke={color}
                    strokeWidth="0.7"
                  />
                );
              }
              if (pin.shape === 'rect') {
                return (
                  <rect
                    key={pin.id}
                    x={pin.xPercent - 4.5}
                    y={pin.yPercent - 4.5}
                    width="9"
                    height="9"
                    fill="none"
                    stroke={color}
                    strokeWidth="0.7"
                  />
                );
              }
              if (pin.shape === 'arrow') {
                return (
                  <g key={pin.id}>
                    <line
                      x1={Math.max(2, pin.xPercent - 6)}
                      y1={Math.max(2, pin.yPercent - 6)}
                      x2={pin.xPercent}
                      y2={pin.yPercent}
                      stroke={color}
                      strokeWidth="0.8"
                    />
                    <circle cx={pin.xPercent} cy={pin.yPercent} r="1.2" fill={color} />
                  </g>
                );
              }
              return null;
            })}
          </svg>

          {/* Interactive HTML Pins & Distance Labels */}
          {visiblePins.map((pin, idx) => {
            const labelBg = pin.linkedNcrId ? 'bg-emerald-600 border-emerald-200' : 'bg-amber-500 border-white';
            const textColor = pin.linkedNcrId ? 'text-white' : 'text-slate-950';
            const displayX =
              pin.shape === 'measure' && pin.measureP2
                ? (pin.xPercent + pin.measureP2.xPercent) / 2
                : pin.xPercent;
            const displayY =
              pin.shape === 'measure' && pin.measureP2
                ? (pin.yPercent + pin.measureP2.yPercent) / 2
                : pin.yPercent;

            return (
              <div
                key={pin.id}
                onClick={(e) => e.stopPropagation()}
                style={{ left: `${displayX}%`, top: `${displayY}%` }}
                className="absolute -translate-x-1/2 -translate-y-full z-25 flex flex-col items-center"
              >
                <div
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-black shadow-lg whitespace-nowrap ${labelBg} ${textColor}`}
                >
                  #{idx + 1} {pin.distanceLabel ? `${pin.distanceLabel} ` : ''}
                  {pin.label}
                  {pin.elevationLevel ? ` (${pin.elevationLevel})` : ''}
                </div>
                <div className="w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-white shadow" />
              </div>
            );
          })}
        </div>

        {/* Side-by-Side Site Reality Photo */}
        {compareMode === 'side-by-side' && (
          <div className="relative aspect-video min-h-[300px] bg-[#050811] rounded-2xl overflow-hidden border border-amber-500/40 flex items-center justify-center">
            {siteImageUrl ? (
              <>
                <img
                  src={siteImageUrl}
                  alt={isEn ? 'As-Built Site Reality' : 'صورة الواقع الميداني'}
                  className="w-full h-full object-contain"
                />
                <div className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-md bg-black/80 text-amber-300 text-[10px] font-black border border-amber-500/40">
                  {isEn ? 'As-Built Site Photo' : 'الواقع الميداني المنفذ'}
                </div>
              </>
            ) : (
              <div className="p-6 text-center text-xs text-slate-400">
                {isEn
                  ? 'Upload or load a site reality photo above to enable Transparent Overlay and Side-by-Side verification.'
                  : 'ارفع أو اختر صورة الواقع الميداني أعلاه لتفعيل المطابقة الشفافة والمعاينة جنباً إلى جنب.'}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Synchronized Satellite Map Panel */}
      {showSatelliteMiniMap && (
        <div className="p-3 rounded-xl bg-slate-900/75 border border-cyan-500/35 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-bold text-cyan-300">
              {isEn
                ? `Plan & Satellite GPS Synchronization (${pins.length} pins)`
                : `تزامن دبابيس المخطط مع موقع القمر الصناعي (${pins.length} علامة)`}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSatelliteLayerType('satellite')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  satelliteLayerType === 'satellite'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-slate-950 border-slate-700 text-slate-300'
                }`}
              >
                {isEn ? 'Esri Satellite' : 'أقمار صناعية'}
              </button>
              <button
                type="button"
                onClick={() => setSatelliteLayerType('streets')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  satelliteLayerType === 'streets'
                    ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                    : 'bg-slate-950 border-slate-700 text-slate-300'
                }`}
              >
                {isEn ? 'OSM Streets' : 'شوارع OSM'}
              </button>
            </div>
          </div>
          <LeafletSiteMap
            latitude={siteLatitude}
            longitude={siteLongitude}
            zoom={17}
            baseLayer={satelliteLayerType}
            draggablePin={false}
            heightClassName="h-[210px]"
            primaryPinLabel={siteLocationName || blueprintTitle.slice(0, 20)}
          />
        </div>
      )}

      {/* Placed Deviation Pins & 1-Click NCR Linking Registry */}
      <div className="space-y-2 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-black text-slate-200">
            {isEn
              ? `Deviation Pins & Measurements (${pins.length} total | ${visiblePins.length} in ${activeLayerObj.labelEn})`
              : `دبابيس الانحراف والقياسات على المخطط (${pins.length} إجمالي | ${visiblePins.length} في طبقة ${activeLayerObj.labelAr})`}
          </span>

          {availableNcrs.length > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400">
                {isEn ? 'Target Existing NCR:' : 'NCR للربط المباشر:'}
              </span>
              <select
                value={selectedExistingNcrId}
                onChange={(e) => setSelectedExistingNcrId(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-white max-w-[220px]"
              >
                {availableNcrs.map((ncr) => (
                  <option key={ncr.id} value={ncr.id}>
                    {ncr.findingId || ncr.id} — {ncr.title.slice(0, 32)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {pins.length === 0 ? (
          <div className="p-3 rounded-xl bg-slate-900/50 border border-slate-800 text-[11px] text-slate-400">
            {isEn
              ? 'No deviation pins placed yet. Select Drop Pin or Measure and click anywhere on the plan above.'
              : 'لم يتم إسقاط أي دبابيس انحراف بعد. اختر «دبوس انحراف» أو «مسطرة قياس» ثم انقر فوق أي نقطة في المخطط أعلاه.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {pins.map((pin, idx) => (
              <div
                key={pin.id}
                className="p-3 rounded-xl bg-slate-900/85 border border-slate-800 flex flex-col justify-between gap-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono text-[10px] font-black">
                        #{idx + 1} ({pin.xPercent.toFixed(1)}%, {pin.yPercent.toFixed(1)}%)
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-bold">
                        {pin.layerId}
                      </span>
                      {pin.elevationLevel && (
                        <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[10px] font-mono font-bold">
                          EL {pin.elevationLevel}
                        </span>
                      )}
                      {pin.distanceLabel && (
                        <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[10px] font-mono font-bold">
                          {pin.distanceLabel}
                        </span>
                      )}
                    </div>
                    <div className="font-bold text-white truncate">{pin.label}</div>
                    {pin.linkedNcrId && (
                      <div className="text-[11px] font-bold text-emerald-400">
                        {isEn
                          ? `Linked to NCR: ${pin.linkedNcrTitle || pin.linkedNcrId}`
                          : `مرتبط بـ NCR: ${pin.linkedNcrTitle || pin.linkedNcrId}`}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeletePin(pin.id)}
                    className="text-rose-400 hover:text-rose-300 text-[11px] font-bold px-2 py-0.5 rounded bg-rose-950/40 border border-rose-500/30 cursor-pointer shrink-0"
                  >
                    {isEn ? 'Remove' : 'حذف'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/80">
                  {onLinkPinToNewNcr && (
                    <button
                      type="button"
                      id={`plan-pin-create-ncr-${idx}`}
                      onClick={() => onLinkPinToNewNcr(pin)}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10.5px] cursor-pointer"
                    >
                      {isEn ? '+ Create New Obs / NCR' : '+ إنشاء ملاحظة / NCR جديدة'}
                    </button>
                  )}
                  {onLinkPinToExistingNcr && selectedExistingNcrId && (
                    <button
                      type="button"
                      id={`plan-pin-link-existing-${idx}`}
                      onClick={() => onLinkPinToExistingNcr(pin, selectedExistingNcrId)}
                      className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 font-bold text-[10.5px] cursor-pointer"
                    >
                      {isEn ? 'Link Existing NCR' : 'ربط بـ NCR محدد'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default InteractivePlanStudio;
