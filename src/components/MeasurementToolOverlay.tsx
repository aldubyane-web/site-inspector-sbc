import React, { useState, useRef } from 'react';

import { MeasurementItem, CalibrationScale, MeasurementPoint, DrawingAnnotation, LevelPlumbTool } from '../types';
import { useI18n } from '../i18n';

interface MeasurementToolOverlayProps {
  imageWidth?: number;
  imageHeight?: number;
  containerWidth?: number;
  containerHeight?: number;
  imageUrl?: string;
  measurements: MeasurementItem[];
  calibration?: CalibrationScale | null;
  initialCalibration?: CalibrationScale | null;
  annotations?: DrawingAnnotation[];
  levelTools?: LevelPlumbTool[];
  onUpdateMeasurements?: (measurements: MeasurementItem[]) => void;
  onMeasurementsChange?: (measurements: MeasurementItem[]) => void;
  onUpdateCalibration?: (calibration: CalibrationScale | null) => void;
  onCalibrationChange?: (calibration: CalibrationScale | null) => void;
  onUpdateAnnotations?: (annotations: DrawingAnnotation[]) => void;
  onUpdateLevelTools?: (tools: LevelPlumbTool[]) => void;
  isActive: boolean;
  onToggleActive?: () => void;
  onClose?: () => void;
}

export const PRESET_REFERENCES = [
  { nameAr: 'قطر سيخ تسليح Φ16 ملم', nameEn: 'Rebar Φ16 mm', valueMm: 16, unit: 'mm' as const },
  { nameAr: 'قطر سيخ تسليح Φ20 ملم', nameEn: 'Rebar Φ20 mm', valueMm: 20, unit: 'mm' as const },
  { nameAr: 'قطر سيخ تسليح Φ25 ملم', nameEn: 'Rebar Φ25 mm', valueMm: 25, unit: 'mm' as const },
  { nameAr: 'قطعة بسكوت خرساني 40 ملم', nameEn: 'Concrete Spacer 40 mm', valueMm: 40, unit: 'mm' as const },
  { nameAr: 'قطعة بسكوت خرساني 50 ملم', nameEn: 'Concrete Spacer 50 mm', valueMm: 50, unit: 'mm' as const },
  { nameAr: 'قطعة بسكوت خرساني 75 ملم (قواعد)', nameEn: 'Footing Spacer 75 mm', valueMm: 75, unit: 'mm' as const },
  { nameAr: 'تباعد كانات نمطي 150 ملم (15 سم)', nameEn: 'Stirrup Pitch 150 mm', valueMm: 150, unit: 'mm' as const },
  { nameAr: 'تباعد كانات نمطي 200 ملم (20 سم)', nameEn: 'Stirrup Pitch 200 mm', valueMm: 200, unit: 'mm' as const },
  { nameAr: 'شريط قياس / مسطرة 100 سم (1 متر)', nameEn: 'Measuring Tape 100 cm (1 m)', valueMm: 1000, unit: 'mm' as const },
  { nameAr: 'عرض عمود نمطي 300 ملم (30 سم)', nameEn: 'Standard Column 300 mm', valueMm: 300, unit: 'mm' as const },
];

export const MEASUREMENT_CATEGORIES = [
  { id: 'cover', nameAr: 'سمك الغطاء الخرساني (Cover)', sbcMinMm: 40, warning: 'الحد الأدنى 40 ملم للأعمدة / 75 ملم للقواعد (SBC 304)' },
  { id: 'spacing', nameAr: 'تباعد الكانات (Stirrup Spacing)', sbcMaxMm: 150, warning: 'الحد الأقصى للتباعد 150 ملم في مناطق التكثيف (SBC 304)' },
  { id: 'crack', nameAr: 'اتساع الشرخ (Crack Width)', sbcMaxMm: 0.3, warning: 'الحد الأقصى للشروخ 0.3 ملم للبيئة الجافة (SBC 304)' },
  { id: 'rebar_dia', nameAr: 'قطر سيخ التسليح (Rebar Diameter)' },
  { id: 'lap_splice', nameAr: 'طول وصلة التراكب (Lap Splice)' },
  { id: 'custom', nameAr: 'قياس حر عام (Custom Dimension)' },
];

export const MeasurementToolOverlay: React.FC<MeasurementToolOverlayProps> = ({
  imageWidth = 800,
  imageHeight = 600,
  containerWidth = 800,
  containerHeight = 600,
  imageUrl,
  measurements,
  calibration,
  initialCalibration,
  annotations = [],
  levelTools = [],
  onUpdateMeasurements,
  onMeasurementsChange,
  onUpdateCalibration,
  onCalibrationChange,
  onUpdateAnnotations,
  onUpdateLevelTools,
  isActive,
  onToggleActive,
  onClose,
}) => {
  const { language, dir } = useI18n();

  const effectiveCalibration = calibration ?? initialCalibration ?? null;
  const handleMeasurementsChange = onMeasurementsChange || onUpdateMeasurements || (() => {});
  const handleCalibrationChange = onCalibrationChange || onUpdateCalibration || (() => {});
  const handleClose = onClose || onToggleActive || (() => {});

  // Local state for annotations & level tools if not controlled from parent
  const [internalAnnotations, setInternalAnnotations] = useState<DrawingAnnotation[]>(annotations);
  const [internalLevelTools, setInternalLevelTools] = useState<LevelPlumbTool[]>(levelTools);

  const activeAnnotations = annotations.length > 0 ? annotations : internalAnnotations;
  const activeLevelTools = levelTools.length > 0 ? levelTools : internalLevelTools;

  const updateAnnotations = (newItems: DrawingAnnotation[]) => {
    setInternalAnnotations(newItems);
    onUpdateAnnotations?.(newItems);
  };

  const updateLevelTools = (newItems: LevelPlumbTool[]) => {
    setInternalLevelTools(newItems);
    onUpdateLevelTools?.(newItems);
  };

  // Tool Modes: measure, calibrate, level, plumb, draw
  const [toolMode, setToolMode] = useState<'calibrate' | 'measure' | 'level' | 'plumb' | 'draw'>(
    effectiveCalibration && effectiveCalibration.isSet ? 'measure' : 'calibrate'
  );

  // Drawing markup sub-mode
  const [drawingShape, setDrawingShape] = useState<'arrow' | 'rect' | 'circle' | 'line' | 'text'>('arrow');
  const [drawColor, setDrawColor] = useState<string>('#ef4444'); // red default for defects
  const [textLabelInput, setTextLabelInput] = useState<string>('ملاحظة عدم مطابقة');

  const [selectedUnit, setSelectedUnit] = useState<'mm' | 'cm' | 'm'>('mm');
  const [activeCategory, setActiveCategory] = useState<string>('cover');
  const [calibrationWarning, setCalibrationWarning] = useState<string | null>(null);

  // Drawing state
  const [startPoint, setStartPoint] = useState<MeasurementPoint | null>(null);
  const [currentMousePoint, setCurrentMousePoint] = useState<MeasurementPoint | null>(null);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);

  // Calibration input state
  const [selectedPreset, setSelectedPreset] = useState<number>(0);

  const svgRef = useRef<SVGSVGElement | null>(null);

  // Calculate pixel distance between two percentage points
  const calculatePixelDistance = (p1: MeasurementPoint, p2: MeasurementPoint): number => {
    const x1 = (p1.x / 100) * containerWidth;
    const y1 = (p1.y / 100) * containerHeight;
    const x2 = (p2.x / 100) * containerWidth;
    const y2 = (p2.y / 100) * containerHeight;
    return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
  };

  // Convert pixel distance to real-world units based on calibration
  const convertToRealDistance = (
    pixelDist: number,
    targetUnit: 'mm' | 'cm' | 'm'
  ): { value: number; formatted: string } => {
    if (!calibration || !calibration.isSet || calibration.pixelsPerMm <= 0) {
      return {
        value: 0,
        formatted: language === 'ar' ? 'يلزم المعايرة أولاً' : 'Calibrate first',
      };
    }

    const distMm = pixelDist / calibration.pixelsPerMm;

    if (targetUnit === 'cm') {
      const val = distMm / 10;
      return {
        value: val,
        formatted: `${val.toFixed(1)} سم`,
      };
    } else if (targetUnit === 'm') {
      const val = distMm / 1000;
      return {
        value: val,
        formatted: `${val.toFixed(2)} م`,
      };
    }
    return {
      value: distMm,
      formatted: `${Math.round(distMm)} مم`,
    };
  };

  // Get pointer coordinates relative to SVG in percentage
  const getCoordinatesFromEvent = (
    e: React.MouseEvent<SVGSVGElement> | React.TouchEvent<SVGSVGElement>
  ): MeasurementPoint | null => {
    if (!svgRef.current) return null;
    const rect = svgRef.current.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;

    if ('touches' in e) {
      if (e.touches.length === 0) return null;
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }

    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));

    return { x, y };
  };

  const handlePointerDown = (e: React.MouseEvent<SVGSVGElement> | React.TouchEvent<SVGSVGElement>) => {
    if (!isActive) return;
    const pt = getCoordinatesFromEvent(e);
    if (!pt) return;

    setStartPoint(pt);
    setCurrentMousePoint(pt);
    setIsDrawing(true);
  };

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement> | React.TouchEvent<SVGSVGElement>) => {
    if (!isActive || !isDrawing) return;
    const pt = getCoordinatesFromEvent(e);
    if (!pt) return;

    setCurrentMousePoint(pt);
  };

  const handlePointerUp = () => {
    if (!isActive || !isDrawing || !startPoint || !currentMousePoint) {
      setIsDrawing(false);
      setStartPoint(null);
      setCurrentMousePoint(null);
      return;
    }

    const pixelDist = calculatePixelDistance(startPoint, currentMousePoint);

    if (pixelDist < 6) {
      setIsDrawing(false);
      setStartPoint(null);
      setCurrentMousePoint(null);
      return;
    }

    // Handle CALIBRATE mode
    if (toolMode === 'calibrate') {
      const preset = PRESET_REFERENCES[selectedPreset];
      const pxPerMm = pixelDist / preset.valueMm;

      const newCalib: CalibrationScale = {
        p1: startPoint,
        p2: currentMousePoint,
        pixelDistance: pixelDist,
        realDistance: preset.valueMm,
        unit: 'mm',
        referenceName: preset.nameAr,
        pixelsPerMm: pxPerMm,
        isSet: true,
      };

      handleCalibrationChange(newCalib);
      setToolMode('measure');
      setCalibrationWarning(null);
    }
    // Handle MEASURE mode
    else if (toolMode === 'measure') {
      if (!calibration || !calibration.isSet) {
        setCalibrationWarning('تنبيه: يلزم إجراء المعايرة أولاً لضمان دقة القياسات.');
        setToolMode('calibrate');
        setIsDrawing(false);
        setStartPoint(null);
        setCurrentMousePoint(null);
        return;
      }

      const { value } = convertToRealDistance(pixelDist, selectedUnit);
      const catObj = MEASUREMENT_CATEGORIES.find((c) => c.id === activeCategory);

      let isCompliant = true;
      let warning = undefined;

      if (activeCategory === 'cover') {
        const mmVal = selectedUnit === 'cm' ? value * 10 : selectedUnit === 'm' ? value * 1000 : value;
        if (mmVal < 40) {
          isCompliant = false;
          warning = `الغطاء المقاس (${Math.round(mmVal)} ملم) أقل من الحد الأدنى 40 ملم (SBC 304)`;
        }
      } else if (activeCategory === 'spacing') {
        const mmVal = selectedUnit === 'cm' ? value * 10 : selectedUnit === 'm' ? value * 1000 : value;
        if (mmVal > 150) {
          isCompliant = false;
          warning = `تباعد الكانات (${Math.round(mmVal)} ملم) يتجاوز الحد المسموح 150 ملم (SBC 304)`;
        }
      }

      const newMeasurement: MeasurementItem = {
        id: `M-${Date.now().toString().slice(-4)}`,
        p1: startPoint,
        p2: currentMousePoint,
        pixelDistance: pixelDist,
        realDistance: value,
        unit: selectedUnit,
        label: catObj?.nameAr || 'قياس هندسي',
        targetCategory: activeCategory,
        isCompliant,
        complianceWarning: warning,
        sbcRequirementText: catObj?.warning,
        color: isCompliant ? '#10b981' : '#f43f5e',
      };

      handleMeasurementsChange([...measurements, newMeasurement]);
    }
    // Handle SPIRIT LEVEL (Horizontal Balance) mode
    else if (toolMode === 'level') {
      const dx = ((currentMousePoint.x - startPoint.x) / 100) * containerWidth;
      const dy = ((currentMousePoint.y - startPoint.y) / 100) * containerHeight;
      const angleRad = Math.atan2(dy, dx);
      let angleDeg = (angleRad * 180) / Math.PI;
      // Normalize deviation from horizontal (0° or 180°)
      let deviationDeg = Math.abs(angleDeg);
      if (deviationDeg > 90) deviationDeg = Math.abs(180 - deviationDeg);

      // Incline in mm per meter: tan(deg) * 1000
      const deviationMmPerM = Math.tan((deviationDeg * Math.PI) / 180) * 1000;
      // SBC tolerance: maximum 2 mm/m (approx 0.115°)
      const isWithinTolerance = deviationMmPerM <= 2.5;

      const newLevel: LevelPlumbTool = {
        id: `LVL-${Date.now().toString().slice(-4)}`,
        type: 'horizontal_level',
        p1: startPoint,
        p2: currentMousePoint,
        measuredAngleDeg: Number(deviationDeg.toFixed(2)),
        deviationMmPerM: Number(deviationMmPerM.toFixed(1)),
        sbcAllowedToleranceDeg: 0.14,
        isWithinTolerance,
        statusMessage: isWithinTolerance
          ? `مستوي ومطابق لكود SBC (الميل: ${deviationMmPerM.toFixed(1)} مم/م)`
          : `تفاوت ميل زائد (${deviationMmPerM.toFixed(1)} مم/م) - يتجاوز حد 2 مم/م`,
      };

      updateLevelTools([...activeLevelTools, newLevel]);
    }
    // Handle PLUMB (Vertical Column Alignment) mode
    else if (toolMode === 'plumb') {
      const dx = ((currentMousePoint.x - startPoint.x) / 100) * containerWidth;
      const dy = ((currentMousePoint.y - startPoint.y) / 100) * containerHeight;
      const angleRad = Math.atan2(Math.abs(dy), Math.abs(dx));
      const angleDeg = (angleRad * 180) / Math.PI;
      // Deviation from vertical (90°)
      const deviationDeg = Math.abs(90 - angleDeg);
      const deviationMmPerM = Math.tan((deviationDeg * Math.PI) / 180) * 1000;
      // SBC tolerance for column plumb is L/500 (2.0 mm per meter)
      const isWithinTolerance = deviationMmPerM <= 2.0;

      const newPlumb: LevelPlumbTool = {
        id: `PLM-${Date.now().toString().slice(-4)}`,
        type: 'vertical_plumb',
        p1: startPoint,
        p2: currentMousePoint,
        measuredAngleDeg: Number(deviationDeg.toFixed(2)),
        deviationMmPerM: Number(deviationMmPerM.toFixed(1)),
        sbcAllowedToleranceDeg: 0.12,
        isWithinTolerance,
        statusMessage: isWithinTolerance
          ? `شاقولي سليم (الميل: ${deviationMmPerM.toFixed(1)} مم/م ضمن L/500)`
          : `انحراف شاقولي غير مطابق (${deviationMmPerM.toFixed(1)} مم/م) - يتجاوز L/500`,
      };

      updateLevelTools([...activeLevelTools, newPlumb]);
    }
    // Handle DRAWING & MARKUP mode
    else if (toolMode === 'draw') {
      const newAnnotation: DrawingAnnotation = {
        id: `ANN-${Date.now().toString().slice(-4)}`,
        type: drawingShape,
        startX: startPoint.x,
        startY: startPoint.y,
        endX: currentMousePoint.x,
        endY: currentMousePoint.y,
        color: drawColor,
        text: drawingShape === 'text' ? textLabelInput : undefined,
        label: drawingShape === 'arrow' ? 'عنصر مرصود' : undefined,
      };

      updateAnnotations([...activeAnnotations, newAnnotation]);
    }

    setIsDrawing(false);
    setStartPoint(null);
    setCurrentMousePoint(null);
  };

  const handleDeleteItem = (type: 'measurement' | 'level' | 'annotation', id: string) => {
    if (type === 'measurement') {
      handleMeasurementsChange(measurements.filter((m) => m.id !== id));
    } else if (type === 'level') {
      updateLevelTools(activeLevelTools.filter((l) => l.id !== id));
    } else {
      updateAnnotations(activeAnnotations.filter((a) => a.id !== id));
    }
  };

  const handleClearAll = () => {
    handleMeasurementsChange([]);
    updateLevelTools([]);
    updateAnnotations([]);
  };

  const handleResetCalibration = () => {
    onUpdateCalibration?.(null);
    setToolMode('calibrate');
  };

  // Preview line or shape while dragging
  const renderDrawingPreview = () => {
    if (!isDrawing || !startPoint || !currentMousePoint) return null;

    const x1 = `${startPoint.x}%`;
    const y1 = `${startPoint.y}%`;
    const x2 = `${currentMousePoint.x}%`;
    const y2 = `${currentMousePoint.y}%`;

    const pixelDist = calculatePixelDistance(startPoint, currentMousePoint);

    if (toolMode === 'calibrate' || toolMode === 'measure') {
      const { formatted } = convertToRealDistance(pixelDist, selectedUnit);
      const isCalib = toolMode === 'calibrate';
      const strokeColor = isCalib ? '#f59e0b' : '#38bdf8';

      return (
        <g className="animate-pulse pointer-events-none">
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={strokeColor}
            strokeWidth="3"
            strokeDasharray={isCalib ? '6,4' : 'none'}
          />
          <circle cx={x1} cy={y1} r="5" fill={strokeColor} />
          <circle cx={x2} cy={y2} r="5" fill={strokeColor} />
          <text
            x={`${(startPoint.x + currentMousePoint.x) / 2}%`}
            y={`${(startPoint.y + currentMousePoint.y) / 2 - 2}%`}
            fill="#ffffff"
            fontSize="12"
            fontWeight="bold"
            textAnchor="middle"
            className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
          >
            {isCalib ? `معايرة: ${PRESET_REFERENCES[selectedPreset].nameAr}` : formatted}
          </text>
        </g>
      );
    }

    if (toolMode === 'level') {
      return (
        <g className="pointer-events-none">
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#10b981" strokeWidth="3" strokeDasharray="5,3" />
          <circle cx={x1} cy={y1} r="5" fill="#10b981" />
          <circle cx={x2} cy={y2} r="5" fill="#10b981" />
          <text
            x={`${(startPoint.x + currentMousePoint.x) / 2}%`}
            y={`${(startPoint.y + currentMousePoint.y) / 2 - 2}%`}
            fill="#10b981"
            fontSize="12"
            fontWeight="bold"
            textAnchor="middle"
          >
             جاري فحص استواء المنسوب الأفقي...
 </text>
        </g>
      );
    }

    if (toolMode === 'plumb') {
      return (
        <g className="pointer-events-none">
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#06b6d4" strokeWidth="3" strokeDasharray="5,3" />
          <circle cx={x1} cy={y1} r="5" fill="#06b6d4" />
          <circle cx={x2} cy={y2} r="5" fill="#06b6d4" />
          <text
            x={`${(startPoint.x + currentMousePoint.x) / 2 + 2}%`}
            y={`${(startPoint.y + currentMousePoint.y) / 2}%`}
            fill="#06b6d4"
            fontSize="12"
            fontWeight="bold"
          >
             فحص شاقولية واستقامة العمود...
 </text>
        </g>
      );
    }

    if (toolMode === 'draw') {
      const minX = Math.min(startPoint.x, currentMousePoint.x);
      const minY = Math.min(startPoint.y, currentMousePoint.y);
      const width = Math.abs(currentMousePoint.x - startPoint.x);
      const height = Math.abs(currentMousePoint.y - startPoint.y);

      if (drawingShape === 'rect') {
        return (
          <rect
            x={`${minX}%`}
            y={`${minY}%`}
            width={`${width}%`}
            height={`${height}%`}
            fill={`${drawColor}25`}
            stroke={drawColor}
            strokeWidth="2.5"
            strokeDasharray="4,4"
          />
        );
      }
      if (drawingShape === 'circle') {
        const radius = Math.sqrt(Math.pow(width, 2) + Math.pow(height, 2)) / 2;
        return (
          <circle
            cx={`${(startPoint.x + currentMousePoint.x) / 2}%`}
            cy={`${(startPoint.y + currentMousePoint.y) / 2}%`}
            r={`${radius}%`}
            fill={`${drawColor}25`}
            stroke={drawColor}
            strokeWidth="2.5"
          />
        );
      }
      return (
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={drawColor} strokeWidth="3" strokeDasharray="4,2" />
      );
    }

    return null;
  };

  return (
    <>
      {/* SVG Canvas Overlay */}
      <svg
        ref={svgRef}
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        onMouseUp={handlePointerUp}
        onTouchStart={handlePointerDown}
        onTouchMove={handlePointerMove}
        onTouchEnd={handlePointerUp}
        className={`absolute inset-0 w-full h-full z-20 select-none ${
          isActive ? 'cursor-crosshair pointer-events-auto' : 'pointer-events-none'
        }`}
        style={{ touchAction: 'none' }}
      >
        <defs>
          <marker id="arrow-red" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
            <path d="M 1 1 L 7 4 L 1 7 Z" fill="#ef4444" />
          </marker>
          <marker id="arrow-emerald" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
            <path d="M 1 1 L 7 4 L 1 7 Z" fill="#10b981" />
          </marker>
          <marker id="arrow-cyan" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
            <path d="M 1 1 L 7 4 L 1 7 Z" fill="#06b6d4" />
          </marker>
        </defs>

        {/* Render Measurements */}
        {measurements.map((m) => {
          const x1 = `${m.p1.x}%`;
          const y1 = `${m.p1.y}%`;
          const x2 = `${m.p2.x}%`;
          const y2 = `${m.p2.y}%`;
          const midX = `${(m.p1.x + m.p2.x) / 2}%`;
          const midY = `${(m.p1.y + m.p2.y) / 2}%`;
          const strokeColor = m.isCompliant ? '#10b981' : '#ef4444';

          return (
            <g key={m.id} className="group cursor-pointer">
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={strokeColor} strokeWidth="3" />
              <circle cx={x1} cy={y1} r="4" fill={strokeColor} />
              <circle cx={x2} cy={y2} r="4" fill={strokeColor} />
              <rect
                x={`calc(${midX} - 45px)`}
                y={`calc(${midY} - 16px)`}
                width="90"
                height="24"
                rx="6"
                fill="#0f172a"
                fillOpacity="0.9"
                stroke={strokeColor}
                strokeWidth="1.5"
              />
              <text
                x={midX}
                y={midY}
                dy="2"
                fill="#ffffff"
                fontSize="11"
                fontWeight="bold"
                textAnchor="middle"
              >
                {Math.round(m.realDistance)} {m.unit}
              </text>
            </g>
          );
        })}

        {/* Render Level & Plumb Tools */}
        {activeLevelTools.map((lvl) => {
          const x1 = `${lvl.p1.x}%`;
          const y1 = `${lvl.p1.y}%`;
          const x2 = `${lvl.p2.x}%`;
          const y2 = `${lvl.p2.y}%`;
          const midX = `${(lvl.p1.x + lvl.p2.x) / 2}%`;
          const midY = `${(lvl.p1.y + lvl.p2.y) / 2}%`;
          const strokeColor = lvl.isWithinTolerance ? '#10b981' : '#f59e0b';

          return (
            <g key={lvl.id} className="cursor-pointer">
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={strokeColor} strokeWidth="3.5" />
              <circle cx={x1} cy={y1} r="5" fill={strokeColor} />
              <circle cx={x2} cy={y2} r="5" fill={strokeColor} />
              {/* Bubble level indicator tag */}
              <g transform={`translate(0, 0)`}>
                <rect
                  x={`calc(${midX} - 65px)`}
                  y={`calc(${midY} - 20px)`}
                  width="130"
                  height="26"
                  rx="6"
                  fill="#020617"
                  fillOpacity="0.92"
                  stroke={strokeColor}
                  strokeWidth="1.5"
                />
                <text
                  x={midX}
                  y={midY}
                  dy="-3"
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {lvl.type === 'horizontal_level' ? 'ميزان أفق' : 'شاقول عمود'}: {lvl.measuredAngleDeg}°
                </text>
                <text
                  x={midX}
                  y={midY}
                  dy="9"
                  fill={strokeColor}
                  fontSize="9"
                  fontWeight="black"
                  textAnchor="middle"
                >
                  ({lvl.deviationMmPerM} مم/م) {lvl.isWithinTolerance ? '✓ مطابق' : 'تفاوت زائد'}
                </text>
              </g>
            </g>
          );
        })}

        {/* Render Annotations & Drawings */}
        {activeAnnotations.map((ann) => {
          const x1 = `${ann.startX}%`;
          const y1 = `${ann.startY}%`;
          const x2 = `${ann.endX}%`;
          const y2 = `${ann.endY}%`;

          if (ann.type === 'rect') {
            const minX = Math.min(ann.startX, ann.endX);
            const minY = Math.min(ann.startY, ann.endY);
            const w = Math.abs(ann.endX - ann.startX);
            const h = Math.abs(ann.endY - ann.startY);
            return (
              <rect
                key={ann.id}
                x={`${minX}%`}
                y={`${minY}%`}
                width={`${w}%`}
                height={`${h}%`}
                fill={`${ann.color}20`}
                stroke={ann.color}
                strokeWidth="2.5"
                rx="4"
              />
            );
          }
          if (ann.type === 'circle') {
            const w = Math.abs(ann.endX - ann.startX);
            const h = Math.abs(ann.endY - ann.startY);
            const r = Math.sqrt(Math.pow(w, 2) + Math.pow(h, 2)) / 2;
            return (
              <circle
                key={ann.id}
                cx={`${(ann.startX + ann.endX) / 2}%`}
                cy={`${(ann.startY + ann.endY) / 2}%`}
                r={`${r}%`}
                fill={`${ann.color}20`}
                stroke={ann.color}
                strokeWidth="2.5"
              />
            );
          }
          if (ann.type === 'text') {
            return (
              <g key={ann.id}>
                <rect
                  x={`calc(${x1} - 10px)`}
                  y={`calc(${y1} - 18px)`}
                  width="130"
                  height="26"
                  rx="6"
                  fill="#0f172a"
                  fillOpacity="0.9"
                  stroke={ann.color}
                  strokeWidth="1.5"
                />
                <text x={x1} y={y1} fill="#ffffff" fontSize="11" fontWeight="bold">
                  {ann.text || 'ملاحظة'}
                </text>
              </g>
            );
          }
          // Default Arrow
          return (
            <g key={ann.id}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={ann.color}
                strokeWidth="3.5"
                markerEnd="url(#arrow-red)"
              />
              <circle cx={x1} cy={y1} r="4" fill={ann.color} />
            </g>
          );
        })}

        {/* Live Dragging Preview */}
        {renderDrawingPreview()}
      </svg>

      {/* Modern Control Bar on Top */}
      {isActive && (
        <div
          dir={dir}
          className="absolute top-3 left-3 right-3 z-30 bg-slate-900/95 backdrop-blur-md border border-slate-700 rounded-2xl p-3 shadow-2xl text-xs text-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Main Mode Selector Pills */}
            <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded-xl border border-slate-700">
              <button
                type="button"
                onClick={() => setToolMode('measure')}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition ${
                  toolMode === 'measure' ? 'bg-sky-500 text-white shadow' : 'text-slate-300 hover:text-white'
                }`}
              >
                
                قياس الأبعاد
              </button>

              <button
                type="button"
                onClick={() => setToolMode('level')}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition ${
                  toolMode === 'level' ? 'bg-emerald-500 text-slate-950 shadow' : 'text-slate-300 hover:text-white'
                }`}
              >
                
                موازنة أفقية (ماء)
              </button>

              <button
                type="button"
                onClick={() => setToolMode('plumb')}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition ${
                  toolMode === 'plumb' ? 'bg-cyan-500 text-slate-950 shadow' : 'text-slate-300 hover:text-white'
                }`}
              >
                
                شاقول الأعمدة
              </button>

              <button
                type="button"
                onClick={() => setToolMode('draw')}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition ${
                  toolMode === 'draw' ? 'bg-rose-500 text-white shadow' : 'text-slate-300 hover:text-white'
                }`}
              >
                
                رسم وتأشير
              </button>

              <button
                type="button"
                onClick={() => setToolMode('calibrate')}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition ${
                  toolMode === 'calibrate' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-300 hover:text-white'
                }`}
              >
                
                المعايرة المرجعية
              </button>
            </div>

            {/* Quick Actions (Clear, Close) */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClearAll}
                className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-xs font-semibold transition flex items-center gap-1 border border-slate-700"
                title="مسح كافة الرسومات والقياسات"
              >
                
                مسح الكل
              </button>

              <button
                type="button"
                onClick={handleClose}
                className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg transition"
                title="إغلاق لوحة الأدوات"
              >
                <span className="text-base leading-none font-bold">×</span>
              </button>
            </div>
          </div>

          {/* Sub-bar: Options for current toolMode */}
          {toolMode === 'calibrate' && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-amber-500/10 p-2 rounded-xl text-amber-200">
              <div className="flex items-center gap-2">
                <span className="font-bold">1. اختر المرجع المعروف في صورتك:</span>
                <select
                  value={selectedPreset}
                  onChange={(e) => setSelectedPreset(Number(e.target.value))}
                  className="bg-slate-900 text-white text-xs px-2.5 py-1.5 rounded-lg border border-slate-700"
                >
                  {PRESET_REFERENCES.map((p, idx) => (
                    <option key={idx} value={idx}>
                      {p.nameAr}
                    </option>
                  ))}
                </select>
              </div>
              <span className="text-[11px] text-amber-300">
                2. انقر واسحب خطاً فوق هذا العنصر بالصورة لتثبيت المقياس تلقائياً
              </span>
            </div>
          )}

          {toolMode === 'measure' && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-slate-400 font-bold">نوع القياس:</span>
                {MEASUREMENT_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold transition ${
                      activeCategory === cat.id
                        ? 'bg-sky-500/30 text-sky-300 border border-sky-500/50'
                        : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {cat.nameAr}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slate-400">
                انقر واسحب بالماوس فوق العنصر لقياس الغطاء أو التباعد بالملم
              </span>
            </div>
          )}

          {toolMode === 'level' && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-800 flex items-center justify-between gap-2 bg-emerald-950/40 p-2 rounded-xl border border-emerald-500/30 text-emerald-200">
              <div className="flex items-center gap-2">
                
                <span className="font-bold">الموازنة الأفقية:</span>
                <span className="text-[11px] text-emerald-300">
                  اسحب خطاً على سطح الكمرة أو البلاطة لقياس زاوية الميل ومطابقتها مع تفاوت SBC (أقل من 2 مم/م).
                </span>
              </div>
            </div>
          )}

          {toolMode === 'plumb' && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-800 flex items-center justify-between gap-2 bg-cyan-950/40 p-2 rounded-xl border border-cyan-500/30 text-cyan-200">
              <div className="flex items-center gap-2">
                
                <span className="font-bold">شاقول الأعمدة:</span>
                <span className="text-[11px] text-cyan-300">
                  اسحب خطاً رأسياً على حافة العمود الخرساني للتحقق من عدم انحراف الشاقول عن حد L/500 بكود SBC 304.
                </span>
              </div>
            </div>
          )}

          {toolMode === 'draw' && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-slate-400 font-bold">الشكل:</span>
                <button
                  type="button"
                  onClick={() => setDrawingShape('arrow')}
                  className={`p-1.5 rounded-lg ${drawingShape === 'arrow' ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                  title="سهم تأشير"
                >
                  <span className="text-[11px] font-bold">{language === "ar" ? "سهم" : "Arrow"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDrawingShape('rect')}
                  className={`p-1.5 rounded-lg ${drawingShape === 'rect' ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                  title="مستطيل تأطير"
                >
                  <span className="text-[11px] font-bold">{language === "ar" ? "مربع" : "Box"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDrawingShape('circle')}
                  className={`p-1.5 rounded-lg ${drawingShape === 'circle' ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                  title="دائرة تمييز"
                >
                  <span className="text-[11px] font-bold">{language === "ar" ? "دائرة" : "Circle"}</span>
                </button>
              </div>

              {/* Color selector */}
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 font-bold">اللون:</span>
                {['#ef4444', '#f59e0b', '#10b981', '#06b6d4', '#ffffff'].map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setDrawColor(col)}
                    className={`w-5 h-5 rounded-full border-2 transition ${drawColor === col ? 'scale-125 border-white' : 'border-transparent'}`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};
