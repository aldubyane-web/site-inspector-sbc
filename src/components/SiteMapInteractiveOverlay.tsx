import React from 'react';
import { SiteMapMarker, SiteMapVector } from '../types';
import {
  MapBoundingBox,
  coordinatesToPercent,
  calculateDistanceMeters,
  calculateBearing,
  bearingToCompass,
  calculatePolygonArea,
  calculatePolygonPerimeter,
} from '../services/mapService';

interface SiteMapInteractiveOverlayProps {
  containerWidth: number;
  containerHeight: number;
  bbox: MapBoundingBox;
  markers: SiteMapMarker[];
  vectors: SiteMapVector[];
  selectedMarkerIds: Set<string>;
  activeVectorId: string | null;
  showBoundaryPolygon: boolean;
  isDragModeEnabled: boolean;
  language: 'ar' | 'en';
  onVectorHeadDragStart: (e: React.PointerEvent, vector: SiteMapVector) => void;
  onVectorStartDragStart: (e: React.PointerEvent, vector: SiteMapVector) => void;
  onSelectVector: (vectorId: string) => void;
  activeDragFeedback?: {
    type: 'marker' | 'vector_head' | 'vector_start';
    x: number;
    y: number;
    title?: string;
    lat: number;
    lng: number;
    bearing?: number;
    distanceMeters?: number;
  } | null;
}

export const SiteMapInteractiveOverlay: React.FC<SiteMapInteractiveOverlayProps> = ({
  containerWidth,
  containerHeight,
  bbox,
  markers,
  vectors,
  selectedMarkerIds,
  activeVectorId,
  showBoundaryPolygon,
  isDragModeEnabled,
  language,
  onVectorHeadDragStart,
  onVectorStartDragStart,
  onSelectVector,
  activeDragFeedback,
}) => {
  if (containerWidth <= 0 || containerHeight <= 0) return null;

  // 1. Boundary Polygon Points
  const boundaryMarkers = markers.filter((m) => m.type === 'boundary');
  const boundaryPointsPercent = boundaryMarkers.map((m) =>
    coordinatesToPercent(m.latitude, m.longitude, bbox)
  );

  const boundarySvgPoints = boundaryPointsPercent
    .map(
      (p) =>
        `${((p.leftPercent / 100) * containerWidth).toFixed(1)},${(
          (p.topPercent / 100) * containerHeight
        ).toFixed(1)}`
    )
    .join('');

  const boundaryArea = calculatePolygonArea(
    boundaryMarkers.map((m) => ({ latitude: m.latitude, longitude: m.longitude }))
  );
  const boundaryPerimeter = calculatePolygonPerimeter(
    boundaryMarkers.map((m) => ({ latitude: m.latitude, longitude: m.longitude }))
  );

  return (
    <div className="absolute inset-0 pointer-events-none z-15 overflow-hidden">
      <svg
        className="w-full h-full absolute inset-0"
        viewBox={`0 0 ${containerWidth} ${containerHeight}`}
        preserveAspectRatio="none"
      >
        <defs>
          {/* Arrowhead Marker Definitions for different vector colors */}
          <marker
            id="arrow-cyan"
            viewBox="0 0 10 10"
            refX="6"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#06b6d4" />
          </marker>
          <marker
            id="arrow-sky"
            viewBox="0 0 10 10"
            refX="6"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
          </marker>
          <marker
            id="arrow-amber"
            viewBox="0 0 10 10"
            refX="6"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
          </marker>
          <marker
            id="arrow-purple"
            viewBox="0 0 10 10"
            refX="6"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#a855f7" />
          </marker>
          <marker
            id="arrow-emerald"
            viewBox="0 0 10 10"
            refX="6"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#10b981" />
          </marker>
          <marker
            id="arrow-rose"
            viewBox="0 0 10 10"
            refX="6"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#f43f5e" />
          </marker>

          {/* Glow filter for active lines and handles */}
          <filter id="vector-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* ========================================================================= */}
        {/* 1. SITE BOUNDARY POLYGON (حدود ومحيط المشروع) */}
        {/* ========================================================================= */}
        {showBoundaryPolygon && boundaryMarkers.length >= 2 && (
          <g className="boundary-group">
            {boundaryMarkers.length >= 3 && (
              <polygon
                points={boundarySvgPoints}
                fill="rgba(6, 182, 212, 0.12)"
                stroke="rgba(6, 182, 212, 0.85)"
                strokeWidth="2.5"
                strokeDasharray="6 4"
                className="transition-all duration-75"
              />
            )}

            {/* Boundary Edge Segments & Distances */}
            {boundaryMarkers.map((m, idx) => {
              if (idx === boundaryMarkers.length - 1 && boundaryMarkers.length < 3) return null;
              const nextIdx = (idx + 1) % boundaryMarkers.length;
              const next = boundaryMarkers[nextIdx];

              const p1 = boundaryPointsPercent[idx];
              const p2 = boundaryPointsPercent[nextIdx];

              const x1 = (p1.leftPercent / 100) * containerWidth;
              const y1 = (p1.topPercent / 100) * containerHeight;
              const x2 = (p2.leftPercent / 100) * containerWidth;
              const y2 = (p2.topPercent / 100) * containerHeight;

              const distance = calculateDistanceMeters(
                m.latitude,
                m.longitude,
                next.latitude,
                next.longitude
              );

              const midX = (x1 + x2) / 2;
              const midY = (y1 + y2) / 2;

              return (
                <g key={`boundary-seg-${m.id}-${next.id}`}>
                  {boundaryMarkers.length === 2 && (
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#06b6d4"
                      strokeWidth="2.5"
                      strokeDasharray="5 3"
                    />
                  )}
                  {/* Metric distance badge */}
                  <g transform={`translate(${midX}, ${midY})`}>
                    <rect
                      x="-28"
                      y="-11"
                      width="56"
                      height="22"
                      rx="6"
                      fill="#090e18"
                      fillOpacity="0.9"
                      stroke="#06b6d4"
                      strokeWidth="1.2"
                    />
                    <text
                      x="0"
                      y="4"
                      textAnchor="middle"
                      fill="#38bdf8"
                      fontSize="10"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      {distance} {language === 'ar' ? 'م' : 'm'}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        )}

        {/* ========================================================================= */}
        {/* 2. MULTI-SELECT GROUP BOUNDING HALO */}
        {/* ========================================================================= */}
        {selectedMarkerIds.size > 1 && (
          <g className="multi-select-group">
            {markers
              .filter((m) => selectedMarkerIds.has(m.id))
              .map((m, idx, arr) => {
                if (idx === arr.length - 1) return null;
                const next = arr[idx + 1];
                const p1 = coordinatesToPercent(m.latitude, m.longitude, bbox);
                const p2 = coordinatesToPercent(next.latitude, next.longitude, bbox);
                const x1 = (p1.leftPercent / 100) * containerWidth;
                const y1 = (p1.topPercent / 100) * containerHeight;
                const x2 = (p2.leftPercent / 100) * containerWidth;
                const y2 = (p2.topPercent / 100) * containerHeight;
                return (
                  <line
                    key={`multi-link-${m.id}-${next.id}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#a855f7"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                    strokeOpacity="0.7"
                  />
                );
              })}
          </g>
        )}

        {/* ========================================================================= */}
        {/* 3. SITE DIRECTION VECTORS & AXES (محاور واتجاهات الموقع والأسهم) */}
        {/* ========================================================================= */}
        {vectors.map((vec) => {
          const pStart = coordinatesToPercent(vec.startLat, vec.startLng, bbox);
          const pEnd = coordinatesToPercent(vec.endLat, vec.endLng, bbox);

          const x1 = (pStart.leftPercent / 100) * containerWidth;
          const y1 = (pStart.topPercent / 100) * containerHeight;
          const x2 = (pEnd.leftPercent / 100) * containerWidth;
          const y2 = (pEnd.topPercent / 100) * containerHeight;

          const isActive = activeVectorId === vec.id;
          const strokeColor = vec.color || '#06b6d4';

          const bearing = calculateBearing(vec.startLat, vec.startLng, vec.endLat, vec.endLng);
          const distance = calculateDistanceMeters(
            vec.startLat,
            vec.startLng,
            vec.endLat,
            vec.endLng
          );
          const compassDir = bearingToCompass(bearing, language);

          // Get appropriate marker id
          let markerId = 'arrow-cyan';
          if (strokeColor.includes('38bdf8') || strokeColor.includes('sky')) markerId = 'arrow-sky';
          else if (strokeColor.includes('f59e0b') || strokeColor.includes('amber')) markerId = 'arrow-amber';
          else if (strokeColor.includes('a855f7') || strokeColor.includes('purple')) markerId = 'arrow-purple';
          else if (strokeColor.includes('10b981') || strokeColor.includes('emerald')) markerId = 'arrow-emerald';
          else if (strokeColor.includes('f43f5e') || strokeColor.includes('rose')) markerId = 'arrow-rose';

          const midX = (x1 + x2) / 2;
          const midY = (y1 + y2) / 2;

          return (
            <g
              key={vec.id}
              className="group/vector cursor-pointer pointer-events-auto"
              onClick={() => onSelectVector(vec.id)}
            >
              {/* Backing Wide Hover/Hit Area */}
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="transparent"
                strokeWidth="24"
                className="cursor-pointer"
              />

              {/* Glowing Outline under arrow line if active */}
              {isActive && (
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={strokeColor}
                  strokeWidth="8"
                  strokeOpacity="0.3"
                  strokeLinecap="round"
                />
              )}

              {/* Actual Vector Arrow Body */}
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={strokeColor}
                strokeWidth={isActive ? '3.5' : '2.5'}
                strokeDasharray={vec.type === 'setback' ? '6 3' : undefined}
                markerEnd={`url(#${markerId})`}
                className="transition-all"
              />

              {/* Angle & Distance Information Badge along the Arrow */}
              <g transform={`translate(${midX}, ${midY})`}>
                <rect
                  x="-55"
                  y="-12"
                  width="110"
                  height="24"
                  rx="8"
                  fill="#060911"
                  fillOpacity="0.92"
                  stroke={isActive ? strokeColor : '#334155'}
                  strokeWidth="1.2"
                  className="shadow-lg"
                />
                <text
                  x="0"
                  y="4"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="9.5"
                  fontWeight="bold"
                  fontFamily="sans-serif"
                >
                  {bearing}° {compassDir} • {distance} {language === 'ar' ? 'م' : 'm'}
                </text>
              </g>

              {/* ------------------------------------------------------------- */}
              {/* INTERACTIVE DRAG HANDLE: START POINT (ANCHOR) */}
              {/* ------------------------------------------------------------- */}
              <g
                transform={`translate(${x1}, ${y1})`}
                className="pointer-events-auto cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => onVectorStartDragStart(e, vec)}
                style={{ touchAction: 'none' }}
              >
                <circle
                  r={isActive ? '9' : '7'}
                  fill={strokeColor}
                  stroke="#ffffff"
                  strokeWidth="2"
                  className="hover:scale-125 transition-transform"
                />
                <circle r="3" fill="#090e18" />
              </g>

              {/* ------------------------------------------------------------- */}
              {/* INTERACTIVE DRAG HANDLE: ARROW HEAD (ROTATE & EXTEND) */}
              {/* ------------------------------------------------------------- */}
              <g
                transform={`translate(${x2}, ${y2})`}
                className="pointer-events-auto cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => onVectorHeadDragStart(e, vec)}
                style={{ touchAction: 'none' }}
              >
                {/* Visual pulse ring when vector is active */}
                {isActive && (
                  <circle
                    r="16"
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="1.5"
                    strokeDasharray="4 2"
                    className="animate-spin"
                  />
                )}
                <circle
                  r={isActive ? '11' : '9'}
                  fill="#090e18"
                  stroke={strokeColor}
                  strokeWidth="2.5"
                  className="hover:scale-130 transition-transform shadow-xl"
                />
                <circle r="4.5" fill={strokeColor} />
              </g>
            </g>
          );
        })}
      </svg>

      {/* ========================================================================= */}
      {/* 4. REAL-TIME FLOATING DRAG HUD (تحديث فوري للمسافة والزاوية والإحداثيات) */}
      {/* ========================================================================= */}
      {activeDragFeedback && (
        <div
          style={{
            left: `${Math.max(10, Math.min(containerWidth - 190, activeDragFeedback.x))}px`,
            top: `${Math.max(10, activeDragFeedback.y - 45)}px`,
          }}
          className="absolute z-50 pointer-events-none -translate-x-1/2 -translate-y-full px-3 py-1.5 rounded-xl bg-slate-950/95 border border-cyan-400 text-white shadow-2xl backdrop-blur-md text-[11px] font-bold flex flex-col items-center gap-0.5 animate-in fade-in duration-100"
        >
          {activeDragFeedback.title && (
            <span className="text-cyan-300 text-[10px] font-black">
              {activeDragFeedback.title}
            </span>
          )}

          {activeDragFeedback.bearing !== undefined &&
            activeDragFeedback.distanceMeters !== undefined && (
              <div className="flex items-center gap-1.5 text-amber-300 font-mono">
                <span> {activeDragFeedback.bearing}°</span>
                <span>({bearingToCompass(activeDragFeedback.bearing, language)})</span>
                <span className="text-white">•</span>
                <span className="text-emerald-400 font-black">
                   {activeDragFeedback.distanceMeters} {language === 'ar' ? 'م' : 'm'}
                </span>
              </div>
            )}

          <div className="text-[10px] font-mono text-slate-300">
            {activeDragFeedback.lat.toFixed(5)}°N, {activeDragFeedback.lng.toFixed(5)}°E
          </div>

          {/* Tiny bottom indicator triangle */}
          <div className="w-0 h-0 border-x-4 border-x-transparent border-t-5 border-t-cyan-400 mx-auto -mb-2 mt-0.5" />
        </div>
      )}

      {/* Floating Boundary Geometry Summary Chip if Boundary markers exist */}
      {showBoundaryPolygon && boundaryMarkers.length >= 3 && (
        <div className="absolute top-3 left-3 z-20 pointer-events-auto flex items-center gap-2 p-2 rounded-2xl bg-slate-950/90 border border-cyan-500/40 text-xs shadow-xl backdrop-blur-md">
          <span className="text-cyan-300 font-black text-[11px]">
             {language === 'ar' ? 'بيانات حدود الموقع:' : 'Boundary Metrics:'}
          </span>
          <div className="flex items-center gap-2 font-mono text-[11px] text-white">
            <span className="bg-cyan-950/80 px-2 py-0.5 rounded-lg border border-cyan-500/30 text-cyan-300">
              {language === 'ar' ? 'المحيط:' : 'Perimeter:'} {boundaryPerimeter} {language === 'ar' ? 'م' : 'm'}
            </span>
            <span className="bg-emerald-950/80 px-2 py-0.5 rounded-lg border border-emerald-500/30 text-emerald-300 font-bold">
              {language === 'ar' ? 'المساحة:' : 'Area:'} {boundaryArea.toLocaleString()} {language === 'ar' ? 'م²' : 'm²'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
