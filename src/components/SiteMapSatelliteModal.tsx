import React, { useState, useEffect, useRef, useCallback } from 'react';

import { useI18n } from '../i18n';
import { MapViewMode, SiteMapMarker, SiteMapData, SiteMapVector, ProjectFile } from '../types';
import {
  getMapUrlsForMode,
  pixelToCoordinates,
  coordinatesToPercent,
  MARKER_CATEGORIES,
  VECTOR_CATEGORIES,
  VectorPreset,
  calculateBoundingBox,
  calculateBearing,
  calculateDistanceMeters,
  bearingToCompass,
  destinationPoint,
  calculatePolygonArea,
  calculatePolygonPerimeter,
  getAirportT2BarcodeMarkers,
  buildBarcodeQrUrl,
  buildNavigationUrl,
  buildGoogleMapsUrl,
  buildOsmUrl,
  latLngToUtmGridReference,
} from '../services/mapService';
import {
  SAUDI_PROJECT_LOCATIONS,
  LocationPreset,
  reverseGeocodeCoordinates,
  geocodeLocation
} from '../services/nasaService';
import { SiteMapInteractiveOverlay } from './SiteMapInteractiveOverlay';
import { LeafletSiteMap } from './LeafletSiteMap';
import { SurveyHandoffModal } from './SurveyHandoffModal';

function buildOfflineMapFallbackSvg(latVal: number, lngVal: number, zoomVal: number, modeLabel: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="896" viewBox="0 0 1280 896">
    <defs>
      <pattern id="grid" width="64" height="64" patternUnits="userSpaceOnUse">
        <path d="M 64 0 L 0 0 0 64" fill="none" stroke="#1e293b" stroke-width="1"/>
      </pattern>
      <radialGradient id="glow" cx="50%" cy="50%" r="55%">
        <stop offset="0%" stop-color="#0e293b" stop-opacity="0.75"/>
        <stop offset="100%" stop-color="#060a14" stop-opacity="1"/>
      </radialGradient>
    </defs>
    <rect width="1280" height="896" fill="url(#glow)"/>
    <rect width="1280" height="896" fill="url(#grid)"/>
    <line x1="640" y1="0" x2="640" y2="896" stroke="#0891b2" stroke-width="1" stroke-dasharray="8 8" opacity="0.5"/>
    <line x1="0" y1="448" x2="1280" y2="448" stroke="#0891b2" stroke-width="1" stroke-dasharray="8 8" opacity="0.5"/>
    <circle cx="640" cy="448" r="140" fill="none" stroke="#22d3ee" stroke-width="1.5" opacity="0.35"/>
    <circle cx="640" cy="448" r="280" fill="none" stroke="#22d3ee" stroke-width="1" stroke-dasharray="6 6" opacity="0.22"/>
    <text x="640" y="70" text-anchor="middle" fill="#67e8f9" font-family="monospace" font-size="22" font-weight="bold">SBC GIS TELEMETRY GRID — ${modeLabel.toUpperCase()}</text>
    <text x="640" y="102" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="16">${latVal.toFixed(5)}°N , ${lngVal.toFixed(5)}°E  |  ZOOM ${zoomVal}X</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildOfflineQrSvg(code: string): string {
  const safeCode = (code || 'SBC-QR').slice(0, 14).replace(/[<>&"]/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
    <rect width="120" height="120" fill="#ffffff"/>
    <rect x="8" y="8" width="32" height="32" fill="none" stroke="#0f172a" stroke-width="5"/>
    <rect x="17" y="17" width="14" height="14" fill="#0f172a"/>
    <rect x="80" y="8" width="32" height="32" fill="none" stroke="#0f172a" stroke-width="5"/>
    <rect x="89" y="17" width="14" height="14" fill="#0f172a"/>
    <rect x="8" y="80" width="32" height="32" fill="none" stroke="#0f172a" stroke-width="5"/>
    <rect x="17" y="89" width="14" height="14" fill="#0f172a"/>
    <rect x="50" y="50" width="20" height="20" fill="#0f172a"/>
    <rect x="80" y="80" width="14" height="14" fill="#0f172a"/>
    <rect x="98" y="98" width="14" height="14" fill="#0f172a"/>
    <text x="60" y="114" text-anchor="middle" fill="#0f172a" font-family="monospace" font-size="9" font-weight="bold">${safeCode}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

interface SiteMapSatelliteModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects?: ProjectFile[];
  activeProjectId?: string;
  onSelectProject?: (projectId: string) => void;
  currentLocationName?: string;
  currentLatitude?: number;
  currentLongitude?: number;
  initialZoom?: number;
  initialViewMode?: MapViewMode;
  initialElevationMeters?: number;
  initialBoundaryClosed?: boolean;
  initialMarkers?: SiteMapMarker[];
  initialVectors?: SiteMapVector[];
  onApplySiteLocation?: (data: SiteMapData) => void;
}

interface HistorySnapshot {
  markers: SiteMapMarker[];
  vectors: SiteMapVector[];
}

interface DraggingState {
  type: 'marker' | 'vector_head' | 'vector_start';
  targetId: string;
  startClientX: number;
  startClientY: number;
  initialMarkersPos: { id: string; lat: number; lng: number }[];
  initialVector?: SiteMapVector;
}

export const SiteMapSatelliteModal: React.FC<SiteMapSatelliteModalProps> = ({
  isOpen,
  onClose,
  projects = [],
  activeProjectId,
  onSelectProject,
  currentLocationName,
  currentLatitude = 24.5532,
  currentLongitude = 39.7051,
  initialZoom = 16,
  initialViewMode = 'satellite',
  initialElevationMeters = 655,
  initialBoundaryClosed = true,
  initialMarkers = [],
  initialVectors = [],
  onApplySiteLocation,
}) => {
  const { language, dir } = useI18n();

  // Core Coordinates & Zoom
  const [lat, setLat] = useState<number>(currentLatitude);
  const [lng, setLng] = useState<number>(currentLongitude);
  const [zoom, setZoom] = useState<number>(initialZoom);
  const [highResMode, setHighResMode] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<MapViewMode>(initialViewMode);
  const [locationName, setLocationName] = useState<string>(
    currentLocationName ||
      (language === 'ar'
        ? 'مطار الأمير محمد بن عبدالعزيز الدولي — المطار الثاني (المدينة المنورة)'
        : 'Prince Mohammad Bin Abdulaziz Int. Airport — Terminal 2 (Madinah)')
  );
  const [elevationMeters, setElevationMeters] = useState<number>(initialElevationMeters);

  // Markers State (Pre-populated with Airport Terminal 2 Barcode/QR Checkpoints when none provided)
  const [markers, setMarkers] = useState<SiteMapMarker[]>(() => {
    if (initialMarkers && initialMarkers.length > 0) return initialMarkers;
    return getAirportT2BarcodeMarkers(language);
  });

  // Direction Vectors & Axes State
  const [vectors, setVectors] = useState<SiteMapVector[]>(() => {
    if (initialVectors && initialVectors.length > 0) return initialVectors;
    // Default initial axis vector from center
    const dest = destinationPoint(currentLatitude, currentLongitude, 45, 45);
    return [
      {
        id: 'vector-axis-1',
        title: language === 'ar' ? 'محور البناء والتوجيه الإنشائي' : 'Structural Building Axis',
        type: 'axis',
        startLat: currentLatitude,
        startLng: currentLongitude,
        endLat: dest.lat,
        endLng: dest.lng,
        color: '#06b6d4',
      },
    ];
  });

  // Selection & Mode States
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);
  const [selectedMarkerIds, setSelectedMarkerIds] = useState<Set<string>>(new Set());
  const [isMultiSelectMode, setIsMultiSelectMode] = useState<boolean>(false);
  const [activeVectorId, setActiveVectorId] = useState<string | null>(null);
  const [showBoundaryPolygon, setShowBoundaryPolygon] = useState<boolean>(true);
  const [isDirectDragEnabled, setIsDirectDragEnabled] = useState<boolean>(true);
  const [showPinCoordsOnMap, setShowPinCoordsOnMap] = useState<boolean>(true);

  // History (Undo / Redo) State
  const [history, setHistory] = useState<HistorySnapshot[]>(() => [
    { markers, vectors },
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  // Form & Adding States
  const [isAddingMarker, setIsAddingMarker] = useState<boolean>(false);
  const [newMarkerType, setNewMarkerType] = useState<SiteMapMarker['type']>('barcode');
  const [newMarkerTitle, setNewMarkerTitle] = useState<string>('');
  const [newMarkerBarcodeCode, setNewMarkerBarcodeCode] = useState<string>('');
  const [newMarkerZoneLabel, setNewMarkerZoneLabel] = useState<string>('');
  const [newMarkerNotes, setNewMarkerNotes] = useState<string>('');

  const [isAddingVector, setIsAddingVector] = useState<boolean>(false);
  const [newVectorType, setNewVectorType] = useState<SiteMapVector['type']>('axis');
  const [newVectorTitle, setNewVectorTitle] = useState<string>('');
  const [newVectorLength, setNewVectorLength] = useState<number>(40);
  const [newVectorBearing, setNewVectorBearing] = useState<number>(45);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [isLocatingGps, setIsLocatingGps] = useState<boolean>(false);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [isImageLoading, setIsImageLoading] = useState<boolean>(true);
  const [isApplyingSnapshot, setIsApplyingSnapshot] = useState<boolean>(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [clickToPinMode, setClickToPinMode] = useState<boolean>(false);
  const [isKsaProjectsView, setIsKsaProjectsView] = useState<boolean>(false);
  const [selectedOverviewProjectId, setSelectedOverviewProjectId] = useState<string | null>(
    activeProjectId || projects[0]?.id || null
  );
  const [manualLatInput, setManualLatInput] = useState<string>(String(currentLatitude));
  const [manualLngInput, setManualLngInput] = useState<string>(String(currentLongitude));
  const [baseMapError, setBaseMapError] = useState<boolean>(false);
  const [overlayMapError, setOverlayMapError] = useState<boolean>(false);
  const [qrFallbackIds, setQrFallbackIds] = useState<Set<string>>(new Set());
  const [isLeafletMode, setIsLeafletMode] = useState<boolean>(true);
  const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState<number | undefined>(undefined);
  const [isSurveyHandoffOpen, setIsSurveyHandoffOpen] = useState<boolean>(false);

  useEffect(() => {
    setManualLatInput(lat.toFixed(5));
    setManualLngInput(lng.toFixed(5));
  }, [lat, lng]);

  useEffect(() => {
    setBaseMapError(false);
    setOverlayMapError(false);
  }, [lat, lng, zoom, viewMode, highResMode]);

  useEffect(() => {
    if (!isOpen || !isImageLoading || baseMapError) return;
    const timer = setTimeout(() => {
      setBaseMapError(true);
      setIsImageLoading(false);
    }, 2500);
    return () => clearTimeout(timer);
  }, [isOpen, isImageLoading, baseMapError, lat, lng, zoom, viewMode]);

  // Active Dragging State & Tooltip
  const [draggingState, setDraggingState] = useState<DraggingState | null>(null);
  const [activeDragFeedback, setActiveDragFeedback] = useState<{
    type: 'marker' | 'vector_head' | 'vector_start';
    x: number;
    y: number;
    title?: string;
    lat: number;
    lng: number;
    bearing?: number;
    distanceMeters?: number;
  } | null>(null);

  const longPressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [longPressActiveMarkerId, setLongPressActiveMarkerId] = useState<string | null>(null);

  // Map Container & Dimensions
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const [containerDimensions, setContainerDimensions] = useState<{ width: number; height: number }>({
    width: 900,
    height: 600,
  });

  // Track map container resize
  useEffect(() => {
    if (!mapContainerRef.current) return;
    const updateDimensions = () => {
      if (mapContainerRef.current) {
        setContainerDimensions({
          width: mapContainerRef.current.clientWidth,
          height: mapContainerRef.current.clientHeight,
        });
      }
    };
    updateDimensions();
    const observer = new ResizeObserver(updateDimensions);
    observer.observe(mapContainerRef.current);
    return () => observer.disconnect();
  }, [isOpen]);

  // Compute high-resolution map bounding box and URLs
  const mapInfo = getMapUrlsForMode(lat, lng, zoom, viewMode, highResMode);
  const isRoadmapMode = viewMode === 'roadmap' || viewMode === 'standard';
  const barcodeMarkers = markers.filter((m) => m.type === 'barcode' || Boolean(m.barcodeCode));

  // Fast 1-click toggle between Satellite & Updated Roadmap/Streets
  const handleQuickToggleSatelliteRoadmap = () => {
    setViewMode((prev) => (prev === 'roadmap' || prev === 'standard' ? 'satellite' : 'roadmap'));
    setIsImageLoading(true);
  };

  // Load or focus calibrated Airport Phase 2 (Terminal 2) Barcode Points
  const handleLoadAirportT2Barcodes = () => {
    const presetPoints = getAirportT2BarcodeMarkers(language);
    setLat(24.5532);
    setLng(39.7051);
    setZoom(16);
    setElevationMeters(655);
    setLocationName(
      language === 'ar'
        ? 'مطار الأمير محمد بن عبدالعزيز الدولي — المطار الثاني (المدينة المنورة)'
        : 'Prince Mohammad Bin Abdulaziz Int. Airport — Terminal 2 (Madinah)'
    );
    const existingIds = new Set(markers.map((m) => m.id));
    const merged = [...markers];
    for (const pt of presetPoints) {
      if (!existingIds.has(pt.id)) merged.push(pt);
    }
    setMarkers(merged);
    recordHistory(merged, vectors);
    setSelectedMarkerId(presetPoints[0].id);
    setIsImageLoading(true);
    setSaveToast(
      language === 'ar'
        ? 'تم تحميل وتمركز نقاط باركود المطار الثاني بنجاح'
        : 'Airport Terminal 2 barcode points loaded & centered'
    );
    setTimeout(() => setSaveToast(null), 2500);
  };

  // Copy exact coordinates to clipboard
  const handleCopyCoordinates = async (mLat: number, mLng: number, label?: string) => {
    const text = `${label ? `${label} — ` : ''}${mLat.toFixed(6)}, ${mLng.toFixed(6)}`;
    try {
      await navigator.clipboard.writeText(text);
      setSaveToast(
        language === 'ar'
          ? `تم نسخ الإحداثيات: ${mLat.toFixed(5)}°N, ${mLng.toFixed(5)}°E`
          : `Coordinates copied: ${mLat.toFixed(5)}°N, ${mLng.toFixed(5)}°E`
      );
      setTimeout(() => setSaveToast(null), 2200);
    } catch {
      setSaveToast(text);
      setTimeout(() => setSaveToast(null), 2200);
    }
  };

  // Smooth Mouse-Wheel Zoom
  const wheelLockRef = useRef<number>(0);
  const handleMapWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const now = Date.now();
    if (now - wheelLockRef.current < 220) return;
    wheelLockRef.current = now;
    if (e.deltaY < 0) {
      setZoom((prev) => {
        const next = Math.min(prev + 1, 20);
        if (next !== prev) setIsImageLoading(true);
        return next;
      });
    } else if (e.deltaY > 0) {
      setZoom((prev) => {
        const next = Math.max(prev - 1, 8);
        if (next !== prev) setIsImageLoading(true);
        return next;
      });
    }
  };

  // Sync with prop coordinates, zoom, viewMode, markers & vectors when opening
  useEffect(() => {
    if (isOpen) {
      if (typeof currentLatitude === 'number' && typeof currentLongitude === 'number') {
        setLat(currentLatitude);
        setLng(currentLongitude);
      }
      if (currentLocationName) {
        setLocationName(currentLocationName);
      }
      if (typeof initialZoom === 'number') {
        setZoom(initialZoom);
      }
      if (initialViewMode) {
        setViewMode(initialViewMode);
      }
      if (typeof initialElevationMeters === 'number') {
        setElevationMeters(initialElevationMeters);
      }
      if (typeof initialBoundaryClosed === 'boolean') {
        setShowBoundaryPolygon(initialBoundaryClosed);
      }
      if (initialMarkers && initialMarkers.length > 0) {
        setMarkers(initialMarkers);
      }
      if (initialVectors && initialVectors.length > 0) {
        setVectors(initialVectors);
      }
      setIsImageLoading(true);
    }
  }, [
    isOpen,
    currentLatitude,
    currentLongitude,
    currentLocationName,
    initialZoom,
    initialViewMode,
    initialElevationMeters,
    initialBoundaryClosed,
    initialMarkers,
    initialVectors,
  ]);

  // Record action to Undo / Redo history
  const recordHistory = useCallback(
    (newMarkers: SiteMapMarker[], newVectors: SiteMapVector[]) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const next = [...sliced, { markers: newMarkers, vectors: newVectors }];
        return next.slice(-25); // keep last 25 states
      });
      setHistoryIndex((prev) => Math.min(prev + 1, 24));
    },
    [historyIndex]
  );

  // Undo Action
  const handleUndo = useCallback(() => {
    if (historyIndex > 0) {
      const prevIdx = historyIndex - 1;
      const target = history[prevIdx];
      setMarkers(target.markers);
      setVectors(target.vectors);
      setHistoryIndex(prevIdx);
      setSaveToast(language === 'ar' ? 'تم التراجع عن آخر تعديل' : 'Last modification undone');
      setTimeout(() => setSaveToast(null), 1500);
    }
  }, [historyIndex, history, language]);

  // Redo Action
  const handleRedo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const nextIdx = historyIndex + 1;
      const target = history[nextIdx];
      setMarkers(target.markers);
      setVectors(target.vectors);
      setHistoryIndex(nextIdx);
      setSaveToast(language === 'ar' ? 'تمت استعادة التعديل' : 'Modification restored');
      setTimeout(() => setSaveToast(null), 1500);
    }
  }, [historyIndex, history, language]);

  // Keyboard Shortcuts (Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z') ||
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y')
      ) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleUndo, handleRedo]);

  // Handle GPS location acquisition
  const handleGetGpsLocation = () => {
    setMapError(null);
    if (!navigator.geolocation) {
      setMapError(language === 'ar' ? 'خاصية تحديد الموقع الجغرافي غير مدعومة في متصفحك' : 'Geolocation is not supported');
      return;
    }

    setIsLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const userLat = Number(pos.coords.latitude.toFixed(6));
        const userLng = Number(pos.coords.longitude.toFixed(6));
        setLat(userLat);
        setLng(userLng);
        setGpsAccuracy(Math.round(pos.coords.accuracy));
        setIsLocatingGps(false);
        setIsImageLoading(true);

        try {
          const res = await reverseGeocodeCoordinates(userLat, userLng);
          if (res) {
            setLocationName(res.formattedAddress || res.name);
            setElevationMeters(res.elevationMeters || 620);
          }
        } catch {
          // silently continue
        }

        setSaveToast(
          language === 'ar'
            ? `تم التحديد المباشر عبر GPS بدقة ±${Math.round(pos.coords.accuracy)}م`
            : `GPS Acquired (±${Math.round(pos.coords.accuracy)}m)`
        );
        setTimeout(() => setSaveToast(null), 3000);
      },
      () => {
        setIsLocatingGps(false);
        setMapError(
          language === 'ar'
            ? 'تعذر جلب إحداثيات GPS. تأكد من تفعيل صلاحية الوصول للموقع في المتصفح.'
            : 'Could not acquire GPS position. Please allow location permissions.'
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  // Preset location selection
  const handleSelectPreset = (preset: LocationPreset) => {
    setMapError(null);
    setLat(preset.latitude);
    setLng(preset.longitude);
    setLocationName(language === 'ar' ? preset.nameAr : preset.nameEn);
    setElevationMeters(preset.elevationMeters);
    setZoom(15);
    setIsImageLoading(true);
  };

  // Search Address or Saudi District
  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setMapError(null);
    setIsSearching(true);
    try {
      const geo = await geocodeLocation(searchQuery);
      if (geo) {
        setLat(geo.latitude);
        setLng(geo.longitude);
        setLocationName(geo.formattedAddress || geo.name);
        setElevationMeters(geo.elevationMeters);
        setZoom(15);
        setIsImageLoading(true);
        setSaveToast(language === 'ar' ? 'تم العثور على الموقع والانتقال إليه' : 'Location found');
        setTimeout(() => setSaveToast(null), 2500);
      } else {
        setMapError(
          language === 'ar'
            ? 'لم يتم العثور على نتائج. جرب اسم مدينة أو حي سعودي معروف.'
            : 'No matching location found. Try searching for a Saudi city or district.'
        );
      }
    } catch {
      setMapError(language === 'ar' ? 'حدث خطأ أثناء البحث عن الموقع' : 'Error searching for location');
    } finally {
      setIsSearching(false);
    }
  };

  // Nudge Pan Map
  const handlePan = (direction: 'up' | 'down' | 'left' | 'right') => {
    const step = 0.004 * Math.pow(2, 15 - zoom);
    setIsImageLoading(true);
    if (direction === 'up') setLat((prev) => Number((prev + step).toFixed(6)));
    if (direction === 'down') setLat((prev) => Number((prev - step).toFixed(6)));
    if (direction === 'left') setLng((prev) => Number((prev - step * 1.3).toFixed(6)));
    if (direction === 'right') setLng((prev) => Number((prev + step * 1.3).toFixed(6)));
  };

  // =========================================================================
  // INTERACTIVE POINTER / TOUCH DRAGGING SYSTEM
  // =========================================================================

  // 1. Initiate Marker Drag (Direct Drag + Long-Press Detection)
  const handleMarkerPointerDown = (e: React.PointerEvent, marker: SiteMapMarker) => {
    e.stopPropagation();
    if (clickToPinMode || isAddingMarker) return;

    // Multi-select management
    if (isMultiSelectMode) {
      if (!selectedMarkerIds.has(marker.id)) {
        setSelectedMarkerIds((prev) => new Set([...prev, marker.id]));
      }
    } else {
      setSelectedMarkerId(marker.id);
    }

    const isMultiDragging = isMultiSelectMode && (selectedMarkerIds.has(marker.id) || selectedMarkerIds.size > 1);
    const targetMarkers = isMultiDragging
      ? markers.filter((m) => selectedMarkerIds.has(m.id) || m.id === marker.id)
      : [marker];

    const initialPositions = targetMarkers.map((m) => ({
      id: m.id,
      lat: m.latitude,
      lng: m.longitude,
    }));

    // Long press tactile feedback
    longPressTimerRef.current = setTimeout(() => {
      setLongPressActiveMarkerId(marker.id);
      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(40);
        } catch {}
      }
    }, 220);

    setDraggingState({
      type: 'marker',
      targetId: marker.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      initialMarkersPos: initialPositions,
    });

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  // 2. Initiate Vector Arrow Head Drag (Rotate Angle & Stretch Distance)
  const handleVectorHeadDragStart = (e: React.PointerEvent, vector: SiteMapVector) => {
    e.stopPropagation();
    setActiveVectorId(vector.id);

    setDraggingState({
      type: 'vector_head',
      targetId: vector.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      initialMarkersPos: [],
      initialVector: { ...vector },
    });

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  // 3. Initiate Vector Start Point Drag (Anchor Relocation)
  const handleVectorStartDragStart = (e: React.PointerEvent, vector: SiteMapVector) => {
    e.stopPropagation();
    setActiveVectorId(vector.id);

    setDraggingState({
      type: 'vector_start',
      targetId: vector.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      initialMarkersPos: [],
      initialVector: { ...vector },
    });

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  // 4. Pointer Move on Map: Real-time Coordinate & Vector Updates
  const handleMapPointerMove = (e: React.PointerEvent) => {
    if (!draggingState || !mapContainerRef.current) return;

    const rect = mapContainerRef.current.getBoundingClientRect();
    const currentPixelX = e.clientX - rect.left;
    const currentPixelY = e.clientY - rect.top;

    const currentCoords = pixelToCoordinates(
      currentPixelX,
      currentPixelY,
      rect.width,
      rect.height,
      mapInfo.bbox
    );

    if (draggingState.type === 'marker') {
      const startPixelX = draggingState.startClientX - rect.left;
      const startPixelY = draggingState.startClientY - rect.top;
      const startCoords = pixelToCoordinates(
        startPixelX,
        startPixelY,
        rect.width,
        rect.height,
        mapInfo.bbox
      );

      const deltaLat = currentCoords.lat - startCoords.lat;
      const deltaLng = currentCoords.lng - startCoords.lng;

      setMarkers((prev) =>
        prev.map((m) => {
          const initial = draggingState.initialMarkersPos.find((item) => item.id === m.id);
          if (initial) {
            return {
              ...m,
              latitude: Number((initial.lat + deltaLat).toFixed(6)),
              longitude: Number((initial.lng + deltaLng).toFixed(6)),
            };
          }
          return m;
        })
      );

      const primaryMarker = markers.find((m) => m.id === draggingState.targetId);
      setActiveDragFeedback({
        type: 'marker',
        x: currentPixelX,
        y: currentPixelY,
        title: primaryMarker?.title || (language === 'ar' ? 'نقطة الموقع' : 'Site Marker'),
        lat: currentCoords.lat,
        lng: currentCoords.lng,
      });
    } else if (draggingState.type === 'vector_head') {
      const vec = vectors.find((v) => v.id === draggingState.targetId);
      if (!vec) return;

      const newBearing = calculateBearing(vec.startLat, vec.startLng, currentCoords.lat, currentCoords.lng);
      const newDistance = calculateDistanceMeters(vec.startLat, vec.startLng, currentCoords.lat, currentCoords.lng);

      setVectors((prev) =>
        prev.map((v) =>
          v.id === draggingState.targetId
            ? { ...v, endLat: currentCoords.lat, endLng: currentCoords.lng }
            : v
        )
      );

      setActiveDragFeedback({
        type: 'vector_head',
        x: currentPixelX,
        y: currentPixelY,
        title: vec.title,
        lat: currentCoords.lat,
        lng: currentCoords.lng,
        bearing: newBearing,
        distanceMeters: newDistance,
      });
    } else if (draggingState.type === 'vector_start') {
      const vec = vectors.find((v) => v.id === draggingState.targetId);
      if (!vec) return;

      const newBearing = calculateBearing(currentCoords.lat, currentCoords.lng, vec.endLat, vec.endLng);
      const newDistance = calculateDistanceMeters(currentCoords.lat, currentCoords.lng, vec.endLat, vec.endLng);

      setVectors((prev) =>
        prev.map((v) =>
          v.id === draggingState.targetId
            ? { ...v, startLat: currentCoords.lat, startLng: currentCoords.lng }
            : v
        )
      );

      setActiveDragFeedback({
        type: 'vector_start',
        x: currentPixelX,
        y: currentPixelY,
        title: vec.title,
        lat: currentCoords.lat,
        lng: currentCoords.lng,
        bearing: newBearing,
        distanceMeters: newDistance,
      });
    }
  };

  // 5. Pointer Up / Finish Drag
  const handleMapPointerUp = () => {
    if (draggingState) {
      recordHistory(markers, vectors);
      setSaveToast(
        language === 'ar'
          ? 'تم تثبيت الموضع وحفظ الإحداثيات الجديدة'
          : 'Position pinned and coordinates updated'
      );
      setTimeout(() => setSaveToast(null), 2000);
    }

    setDraggingState(null);
    setActiveDragFeedback(null);
    setLongPressActiveMarkerId(null);
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  // Wire global pointer event listeners when dragging to ensure smooth continuous drag
  useEffect(() => {
    if (!isOpen || !draggingState) return;

    const onGlobalPointerMove = (e: PointerEvent) => {
      handleMapPointerMove(e as unknown as React.PointerEvent);
    };

    const onGlobalPointerUp = () => {
      handleMapPointerUp();
    };

    window.addEventListener('pointermove', onGlobalPointerMove, { passive: false });
    window.addEventListener('pointerup', onGlobalPointerUp);
    window.addEventListener('pointercancel', onGlobalPointerUp);

    return () => {
      window.removeEventListener('pointermove', onGlobalPointerMove);
      window.removeEventListener('pointerup', onGlobalPointerUp);
      window.removeEventListener('pointercancel', onGlobalPointerUp);
    };
  }, [isOpen, draggingState, markers, vectors, mapInfo.bbox]);

  // Map Click (Pinpoint Center or Place New Marker)
  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (draggingState) return;
    if (!mapContainerRef.current) return;

    const rect = mapContainerRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const clickedCoords = pixelToCoordinates(
      clickX,
      clickY,
      rect.width,
      rect.height,
      mapInfo.bbox
    );

    if (isAddingMarker) {
      const cat = MARKER_CATEGORIES.find((c) => c.type === newMarkerType) || MARKER_CATEGORIES[0];
      const nextBarcodeNum = String(barcodeMarkers.length + 1).padStart(2, '0');
      const generatedBarcode =
        newMarkerType === 'barcode'
          ? newMarkerBarcodeCode.trim() || `MED-T2-BC-${nextBarcodeNum}`
          : newMarkerBarcodeCode.trim() || undefined;
      const newMarker: SiteMapMarker = {
        id: `marker-${Date.now()}`,
        type: newMarkerType,
        barcodeCode: generatedBarcode,
        zoneLabel: newMarkerZoneLabel.trim() || undefined,
        title:
          newMarkerTitle.trim() ||
          (generatedBarcode
            ? language === 'ar'
              ? `نقطة باركود ${generatedBarcode}`
              : `Barcode Point ${generatedBarcode}`
            : language === 'ar'
            ? cat.nameAr
            : cat.nameEn),
        notes: newMarkerNotes.trim(),
        latitude: clickedCoords.lat,
        longitude: clickedCoords.lng,
        createdAt: new Date().toISOString(),
        color: cat.badgeColor,
      };

      const updated = [...markers, newMarker];
      setMarkers(updated);
      recordHistory(updated, vectors);
      setSelectedMarkerId(newMarker.id);
      setIsAddingMarker(false);
      setNewMarkerTitle('');
      setNewMarkerBarcodeCode('');
      setNewMarkerZoneLabel('');
      setNewMarkerNotes('');
      setSaveToast(
        generatedBarcode
          ? language === 'ar'
            ? `تمت إضافة نقطة الباركود ${generatedBarcode} بنجاح`
            : `Barcode point ${generatedBarcode} pinned`
          : language === 'ar'
          ? 'تمت إضافة النقطة على الخريطة بنجاح'
          : 'Marker added successfully'
      );
      setTimeout(() => setSaveToast(null), 3000);
      return;
    }

    if (clickToPinMode) {
      setLat(clickedCoords.lat);
      setLng(clickedCoords.lng);
      setIsImageLoading(true);
      setClickToPinMode(false);
      setSaveToast(language === 'ar' ? 'تم نقل وتحديد موقع المشروع بدقة' : 'Project location updated');
      setTimeout(() => setSaveToast(null), 3000);
    }
  };

  // Add New Directional Vector
  const handleAddVector = () => {
    const preset = VECTOR_CATEGORIES.find((c) => c.type === newVectorType) || VECTOR_CATEGORIES[0];
    const dest = destinationPoint(lat, lng, newVectorLength, newVectorBearing);

    const newVec: SiteMapVector = {
      id: `vector-${Date.now()}`,
      title: newVectorTitle.trim() || (language === 'ar' ? preset.nameAr : preset.nameEn),
      type: newVectorType,
      startLat: lat,
      startLng: lng,
      endLat: dest.lat,
      endLng: dest.lng,
      color: preset.defaultColor,
    };

    const updated = [...vectors, newVec];
    setVectors(updated);
    recordHistory(markers, updated);
    setActiveVectorId(newVec.id);
    setIsAddingVector(false);
    setNewVectorTitle('');
    setSaveToast(language === 'ar' ? 'تم إنشاء وإضافة سهم المحور بنجاح' : 'Direction vector added');
    setTimeout(() => setSaveToast(null), 2500);
  };

  // Delete Marker
  const handleDeleteMarker = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const updated = markers.filter((m) => m.id !== id);
    setMarkers(updated);
    recordHistory(updated, vectors);
    if (selectedMarkerId === id) setSelectedMarkerId(null);
    if (selectedMarkerIds.has(id)) {
      setSelectedMarkerIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  // Delete Vector
  const handleDeleteVector = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const updated = vectors.filter((v) => v.id !== id);
    setVectors(updated);
    recordHistory(markers, updated);
    if (activeVectorId === id) setActiveVectorId(null);
  };

  // Jump to Marker (optional high-res zoom focus)
  const handleJumpToMarker = (marker: SiteMapMarker, targetZoom?: number) => {
    setLat(marker.latitude);
    setLng(marker.longitude);
    if (targetZoom) {
      setZoom(Math.max(8, Math.min(20, targetZoom)));
    }
    setSelectedMarkerId(marker.id);
    setIsImageLoading(true);
  };

  // Multi-Select Toggle All
  const handleToggleSelectAllMarkers = () => {
    if (selectedMarkerIds.size === markers.length) {
      setSelectedMarkerIds(new Set());
    } else {
      setSelectedMarkerIds(new Set(markers.map((m) => m.id)));
    }
  };

  // Helper: load a CORS-enabled image with timeout so map layers finish loading before capture
  const loadImageWithTimeout = (url: string, timeoutMs = 8000): Promise<HTMLImageElement | null> => {
    return new Promise((resolve) => {
      let settled = false;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(null);
        }
      }, timeoutMs);
      img.onload = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(img);
        }
      };
      img.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(null);
        }
      };
      img.src = url;
    });
  };

  // Helper: draw rounded rect on 2D canvas
  const drawRoundedRect = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ) => {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  };

  // Capture an exact pixel-synchronized composite snapshot (base map + overlay + boundary + vectors + markers/barcodes)
  const captureCompositeMapSnapshot = async (): Promise<string | undefined> => {
    try {
      const [baseImg, overlayImg] = await Promise.all([
        loadImageWithTimeout(mapInfo.baseUrl, 8500),
        mapInfo.overlayUrl ? loadImageWithTimeout(mapInfo.overlayUrl, 6000) : Promise.resolve(null),
      ]);

      if (!baseImg || baseImg.naturalWidth === 0 || baseImg.naturalHeight === 0) {
        return undefined;
      }

      const canvasW = 1280;
      const canvasH = 896; // Exact 1.4285 aspect ratio matching calculateBoundingBox
      const canvas = document.createElement('canvas');
      canvas.width = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return undefined;

      // 1. Base map layer
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.drawImage(baseImg, 0, 0, canvasW, canvasH);

      // 2. Optional overlay layer (roads/transportation on hybrid or roadmap)
      if (overlayImg && overlayImg.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = 0.92;
        ctx.drawImage(overlayImg, 0, 0, canvasW, canvasH);
        ctx.restore();
      }

      const toXY = (ptLat: number, ptLng: number) => {
        const p = coordinatesToPercent(ptLat, ptLng, mapInfo.bbox);
        return {
          x: (p.leftPercent / 100) * canvasW,
          y: (p.topPercent / 100) * canvasH,
          isVisible: p.isVisible,
        };
      };

      // 3. Site Boundary Polygon (matching SiteMapInteractiveOverlay)
      const boundaryMarkers = markers.filter((m) => m.type === 'boundary');
      const polySource = boundaryMarkers.length >= 3 ? boundaryMarkers : markers;
      if (showBoundaryPolygon && polySource.length >= 2) {
        const pts = polySource.map((m) => toXY(m.latitude, m.longitude));
        ctx.save();
        ctx.beginPath();
        pts.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        if (pts.length >= 3) {
          ctx.closePath();
          ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
          ctx.fill();
        }
        ctx.setLineDash([10, 6]);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      // 4. Directional Vectors & Structural Axes
      vectors.forEach((vec) => {
        const s = toXY(vec.startLat, vec.startLng);
        const e = toXY(vec.endLat, vec.endLng);
        const color = vec.color || '#06b6d4';
        ctx.save();
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(e.x, e.y);
        ctx.stroke();

        // Arrowhead
        const angle = Math.atan2(e.y - s.y, e.x - s.x);
        const headLen = 14;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x - headLen * Math.cos(angle - Math.PI / 6), e.y - headLen * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(e.x - headLen * Math.cos(angle + Math.PI / 6), e.y - headLen * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      // 5. Center Pinpoint Reticle
      const cx = canvasW / 2;
      const cy = canvasH / 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.92)';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      ctx.restore();

      // 6. Pinned Markers & Barcode Checkpoints
      markers.forEach((marker, idx) => {
        const pos = toXY(marker.latitude, marker.longitude);
        if (!pos.isVisible) return;

        const cat = MARKER_CATEGORIES.find((c) => c.type === marker.type) || MARKER_CATEGORIES[0];
        const badgeColor = marker.color || cat.badgeColor || '#10b981';
        const codeLabel = marker.barcodeCode || (marker.type === 'barcode' ? `BC-${String(idx + 1).padStart(2, '0')}` : '');
        const titleLabel = marker.title.length > 26 ? `${marker.title.slice(0, 25)}…` : marker.title;
        const mainText = codeLabel ? `[${codeLabel}] ${titleLabel}` : titleLabel;
        const coordText = `${marker.latitude.toFixed(5)}°N, ${marker.longitude.toFixed(5)}°E`;

        ctx.save();

        // Exact pin ground dot
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = badgeColor;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        // Pointer triangle
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y - 5);
        ctx.lineTo(pos.x - 7, pos.y - 16);
        ctx.lineTo(pos.x + 7, pos.y - 16);
        ctx.closePath();
        ctx.fillStyle = badgeColor;
        ctx.fill();

        // Measure text for badge pill
        ctx.font = 'bold 16px Cairo, Inter, system-ui, sans-serif';
        const mainMetrics = ctx.measureText(mainText);
        ctx.font = 'bold 12px monospace';
        const coordMetrics = showPinCoordsOnMap ? ctx.measureText(coordText) : { width: 0 };

        const padX = 12;
        const boxW = Math.max(mainMetrics.width, coordMetrics.width) + padX * 2;
        const boxH = showPinCoordsOnMap ? 44 : 28;
        const boxX = Math.max(8, Math.min(canvasW - boxW - 8, pos.x - boxW / 2));
        const boxY = Math.max(8, pos.y - 16 - boxH);

        // Shadow & main pill background
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 9);
        ctx.fillStyle = 'rgba(9, 13, 22, 0.90)';
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = badgeColor;
        ctx.stroke();

        // Top accent bar inside badge
        drawRoundedRect(ctx, boxX, boxY, boxW, 25, 8);
        ctx.fillStyle = badgeColor;
        ctx.fill();

        // Title + barcode text
        ctx.font = 'bold 15px Cairo, Inter, system-ui, sans-serif';
        ctx.fillStyle = '#090d16';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(mainText, boxX + boxW / 2, boxY + 13);

        // Coordinates sub-line
        if (showPinCoordsOnMap) {
          ctx.font = 'bold 12px monospace';
          ctx.fillStyle = '#a5f3fc';
          ctx.fillText(coordText, boxX + boxW / 2, boxY + 35);
        }

        ctx.restore();
      });

      // 7. Bottom Synchronized Telemetry Stamp Bar
      const barH = 38;
      ctx.save();
      ctx.fillStyle = 'rgba(9, 13, 22, 0.84)';
      ctx.fillRect(0, canvasH - barH, canvasW, barH);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, canvasH - barH);
      ctx.lineTo(canvasW, canvasH - barH);
      ctx.stroke();

      ctx.font = 'bold 15px monospace';
      ctx.fillStyle = '#67e8f9';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const modeStamp =
        viewMode === 'roadmap' || viewMode === 'standard'
          ? 'ROADMAP'
          : viewMode === 'hybrid'
          ? 'HYBRID'
          : viewMode === 'terrain'
          ? 'TERRAIN'
          : 'SATELLITE HD';
      ctx.fillText(
        `${lat.toFixed(6)}°N, ${lng.toFixed(6)}°E  |  Z${zoom}  |  ${modeStamp}  |  ${markers.length} PIN${markers.length === 1 ? '' : 'S'}`,
        16,
        canvasH - barH / 2
      );

      ctx.font = 'bold 15px Cairo, Inter, system-ui, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'right';
      const shortLoc = locationName.length > 52 ? `${locationName.slice(0, 51)}…` : locationName;
      ctx.fillText(shortLoc, canvasW - 16, canvasH - barH / 2);
      ctx.restore();

      return canvas.toDataURL('image/jpeg', 0.9);
    } catch {
      return undefined;
    }
  };

  // Apply and save back to Inspector / Report (waits for map layer & composites markers/barcodes cleanly)
  const handleApply = async () => {
    if (isApplyingSnapshot) return;
    setIsApplyingSnapshot(true);
    setSaveToast(
      language === 'ar'
        ? 'جاري تثبيت طبقة الخريطة والعلامات وإحداثيات الباركود في التقرير...'
        : 'Waiting for map layer & capturing markers/barcodes for report...'
    );

    try {
      const compositeDataUrl = await captureCompositeMapSnapshot();
      const synchronizedData: SiteMapData = {
        locationName,
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lng.toFixed(6)),
        zoom,
        elevationMeters,
        markers: markers.map((m) => ({ ...m })),
        vectors: vectors.map((v) => ({ ...v })),
        boundaryClosed: showBoundaryPolygon,
        viewMode,
        capturedMapSnapshot: mapInfo.baseUrl,
        capturedOverlayUrl: mapInfo.overlayUrl,
        capturedCompositeImage: compositeDataUrl,
        bbox: { ...mapInfo.bbox },
        highResMode,
        updatedAt: new Date().toISOString(),
      };

      if (onApplySiteLocation) {
        onApplySiteLocation(synchronizedData);
      }

      setSaveToast(
        language === 'ar'
          ? 'تم حفظ واعتماد الخريطة وإحداثيات نقاط الباركود في التقرير بنجاح'
          : 'Site map & barcode coordinates synchronized to report'
      );
      setTimeout(() => {
        setSaveToast(null);
        setIsApplyingSnapshot(false);
        onClose();
      }, 650);
    } catch {
      setIsApplyingSnapshot(false);
      setSaveToast(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-2 sm:p-4 animate-in fade-in duration-200">
      <div
        className="w-full max-w-7xl h-[92vh] max-h-[920px] bg-[#090d16] border border-cyan-500/40 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-white relative"
        dir={dir}
      >
        {/* ========================================================================= */}
        {/* TOP HEADER: Title, Modes Switcher, GPS, Close */}
        {/* ========================================================================= */}
        <div className="px-4 py-3 sm:px-6 sm:py-3.5 bg-gradient-to-r from-cyan-950/60 via-[#0c1626] to-slate-900 border-b border-cyan-500/30 flex items-center justify-between gap-3 shrink-0">
          {/* Title & Icon */}
          <div className="flex items-center gap-3">
            
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-white tracking-tight flex items-center gap-1.5">
                  <span>{language === 'ar' ? 'أداة الخريطة والموقع الجغرافي' : 'Satellite & Site Map Telemetry'}</span>
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 hidden sm:inline-block">
                  SBC Spatial Geometry Engine
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate max-w-sm sm:max-w-md">
                {locationName} • <span className="text-cyan-400 font-mono">{lat.toFixed(5)}°N, {lng.toFixed(5)}°E</span>
              </p>
            </div>
          </div>

          {/* Center: 4 Map View Modes (Updated Roadmap/Streets alongside Satellite, Hybrid, Terrain) */}
          <div className="hidden lg:flex items-center gap-1 p-1 rounded-2xl bg-slate-950/85 border border-cyan-500/35 shadow-inner">
            <button
              type="button"
              onClick={() => {
                setViewMode('satellite');
                setIsImageLoading(true);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'satellite'
                  ? 'bg-cyan-500 text-slate-950 font-black shadow-md'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
              title={language === 'ar' ? 'الأقمار الصناعية عالية الدقة' : 'High-Resolution Satellite View'}
            >
              
              <span>{language === 'ar' ? 'أقمار صناعية' : 'Satellite'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setViewMode('roadmap');
                setIsImageLoading(true);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                isRoadmapMode
                  ? 'bg-emerald-500 text-slate-950 font-black shadow-md'
                  : 'text-emerald-200 hover:text-white hover:bg-slate-800/60'
              }`}
              title={language === 'ar' ? 'خريطة الطرق والملاحة المحدّثة (Roadmap / Streets)' : 'Updated Roads & Navigation Map (Roadmap / Streets)'}
            >
              
              <span>{language === 'ar' ? 'طرق وملاحة' : 'Roadmap / Streets'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setViewMode('hybrid');
                setIsImageLoading(true);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'hybrid'
                  ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
              title={language === 'ar' ? 'دمج الأقمار الصناعية مع شبكة الطرق' : 'Satellite + Road Network Overlay'}
            >
              
              <span>{language === 'ar' ? 'مختلط' : 'Hybrid'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsKsaProjectsView(false);
                setViewMode('terrain');
                setIsImageLoading(true);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                !isKsaProjectsView && viewMode === 'terrain'
                  ? 'bg-indigo-400 text-slate-950 font-black shadow-md'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
              title={language === 'ar' ? 'خريطة التضاريس والكنتور' : 'Topographic Terrain Map'}
            >
              <span>{language === 'ar' ? 'تضاريس' : 'Terrain'}</span>
            </button>

            <button
              type="button"
              id="btn-map-ksa-overview"
              onClick={() => setIsKsaProjectsView((prev) => !prev)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                isKsaProjectsView
                  ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                  : 'text-amber-300 hover:text-white hover:bg-slate-800/60'
              }`}
              title={language === 'ar' ? 'خريطة المشاريع التفاعلية — المملكة' : 'Interactive KSA Projects Map'}
            >
              <span>{language === 'ar' ? 'خريطة المشاريع' : 'KSA Projects'}</span>
            </button>
          </div>

          {/* Top Actions: GPS, Save & Apply, Close */}
          <div className="flex items-center gap-2">
            {/* GPS Button */}
            <button
              type="button"
              onClick={handleGetGpsLocation}
              disabled={isLocatingGps}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-cyan-950 text-cyan-300 border border-cyan-500/40 text-xs font-bold transition-all cursor-pointer hover:scale-102 active:scale-95 disabled:opacity-50"
              title={language === 'ar' ? 'تحديد موقعي الفعلي عبر GPS' : 'Get current GPS location'}
            >
              
              <span className="inline">
                {isLocatingGps
                  ? language === 'ar'
                    ? 'جاري الرصد...'
                    : 'Locating...'
                  : language === 'ar'
                  ? 'تحديد عبر GPS'
                  : 'GPS'}
              </span>
            </button>

            {/* Apply & Save Button */}
            <button
              type="button"
              onClick={handleApply}
              disabled={isApplyingSnapshot}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/20 transition-all cursor-pointer hover:scale-102 active:scale-95 disabled:opacity-70 disabled:cursor-wait"
            >
              
              <span>
                {isApplyingSnapshot
                  ? language === 'ar'
                    ? 'جاري الحفظ والتزامن...'
                    : 'Syncing Map...'
                  : language === 'ar'
                  ? 'اعتماد الموقع والبيانات'
                  : 'Apply Location'}
              </span>
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-900 hover:bg-rose-950 text-slate-400 hover:text-rose-300 border border-slate-700/60 transition-all cursor-pointer"
            >
              <span className="text-base leading-none font-bold">×</span>
            </button>
          </div>
        </div>

        {/* Mobile View Mode Bar */}
        <div className="lg:hidden flex items-center justify-around p-1.5 bg-slate-950 border-b border-slate-800 text-xs shrink-0 gap-1 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => { setViewMode('satellite'); setIsImageLoading(true); }}
            className={`py-1.5 px-2.5 rounded-lg font-bold flex items-center gap-1 shrink-0 transition-all duration-150 ease-out active:scale-[0.97] ${viewMode === 'satellite' ? 'bg-cyan-500 text-slate-950 font-black' : 'text-slate-400'}`}
          >
            
            <span>{language === 'ar' ? 'أقمار صناعية' : 'Satellite'}</span>
          </button>
          <button
            type="button"
            onClick={() => { setViewMode('roadmap'); setIsImageLoading(true); }}
            className={`py-1.5 px-2.5 rounded-lg font-bold flex items-center gap-1 shrink-0 transition-all duration-150 ease-out active:scale-[0.97] ${isRoadmapMode ? 'bg-emerald-500 text-slate-950 font-black' : 'text-emerald-300'}`}
          >
            
            <span>{language === 'ar' ? 'طرق وملاحة' : 'Roadmap'}</span>
          </button>
          <button
            type="button"
            onClick={() => { setViewMode('hybrid'); setIsImageLoading(true); }}
            className={`py-1.5 px-2.5 rounded-lg font-bold flex items-center gap-1 shrink-0 transition-all duration-150 ease-out active:scale-[0.97] ${viewMode === 'hybrid' ? 'bg-amber-500 text-slate-950 font-black' : 'text-slate-400'}`}
          >
            
            <span>{language === 'ar' ? 'مختلط' : 'Hybrid'}</span>
          </button>
          <button
            type="button"
            onClick={() => { setIsKsaProjectsView(false); setViewMode('terrain'); setIsImageLoading(true); }}
            className={`py-1.5 px-2.5 rounded-lg font-bold flex items-center gap-1 shrink-0 transition-all duration-150 ease-out active:scale-[0.97] ${!isKsaProjectsView && viewMode === 'terrain' ? 'bg-indigo-400 text-slate-950 font-black' : 'text-slate-400'}`}
          >
            <span>{language === 'ar' ? 'تضاريس' : 'Terrain'}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsKsaProjectsView((prev) => !prev)}
            className={`py-1.5 px-2.5 rounded-lg font-bold flex items-center gap-1 shrink-0 transition-all duration-150 ease-out active:scale-[0.97] ${isKsaProjectsView ? 'bg-amber-500 text-slate-950 font-black' : 'text-amber-300'}`}
          >
            <span>{language === 'ar' ? 'خريطة المشاريع' : 'KSA Map'}</span>
          </button>
        </div>

        {/* Toast Notification */}
        {saveToast && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-emerald-500 text-slate-950 font-black text-xs shadow-xl flex items-center gap-2">
            
            <span>{saveToast}</span>
          </div>
        )}

        {/* Dismissible Map Error Banner */}
        {mapError && (
          <div className="mx-4 mt-2 px-3.5 py-2 rounded-xl bg-rose-950/85 border border-rose-500/50 text-rose-200 text-xs font-bold flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              
              <span>{mapError}</span>
            </div>
            <button
              type="button"
              onClick={() => setMapError(null)}
              className="p-1 text-rose-300 hover:text-white cursor-pointer"
              aria-label={language === 'ar' ? 'إغلاق' : 'Close'}
            >
              <span className="text-base leading-none font-bold">×</span>
            </button>
          </div>
        )}

        {/* ========================================================================= */}
        {/* MAIN BODY: MAP CANVAS (Left/Center) + SIDEBAR CONTROLS (Right) */}
        {/* ========================================================================= */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">

          {/* MAP CANVAS VIEWPORT */}
          <div
            className="flex-1 bg-black relative overflow-hidden flex items-center justify-center select-none"
            onPointerMove={handleMapPointerMove}
            onPointerUp={handleMapPointerUp}
            onPointerCancel={handleMapPointerUp}
          >
            {/* Top Operational Hint & Toolbar */}
            <div className="absolute top-3 inset-x-3 z-30 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
              {/* Fast On-Canvas Satellite ↔ Roadmap/Streets Quick Toggle + Undo/Redo */}
              <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
                <button
                  type="button"
                  id="map-fast-toggle-roadmap-satellite"
                  onClick={handleQuickToggleSatelliteRoadmap}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-2xl text-xs font-black shadow-xl backdrop-blur-md border transition-all cursor-pointer active:scale-95 ${
                    isRoadmapMode
                      ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 border-cyan-300'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-300'
                  }`}
                  title={
                    isRoadmapMode
                      ? language === 'ar'
                        ? 'تبديل سريع إلى الأقمار الصناعية'
                        : 'Quick switch to Satellite'
                      : language === 'ar'
                      ? 'تبديل سريع إلى خريطة الطرق والملاحة المحدّثة'
                      : 'Quick switch to Updated Roadmap / Streets'
                  }
                >
                  {isRoadmapMode ? (
                    <>
                      
                      <span>{language === 'ar' ? 'تبديل سريع: أقمار صناعية' : 'Switch: Satellite'}</span>
                    </>
                  ) : (
                    <>
                      
                      <span>{language === 'ar' ? 'تبديل سريع: طرق وملاحة' : 'Switch: Roadmap / Streets'}</span>
                    </>
                  )}
                </button>

                {/* HD High-Resolution Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    setHighResMode((prev) => !prev);
                    setIsImageLoading(true);
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-2xl text-[11px] font-black shadow-xl backdrop-blur-md border transition-all cursor-pointer ${
                    highResMode
                      ? 'bg-amber-500/95 text-slate-950 border-amber-300'
                      : 'bg-slate-950/85 text-slate-300 border-slate-700'
                  }`}
                  title={language === 'ar' ? 'تبديل دقة الخريطة العالية (1600px HD)' : 'Toggle High-Definition 1600px map tiles'}
                >
                  
                  <span>{highResMode ? 'HD 2×' : 'SD'}</span>
                </button>

                {/* Undo & Redo Floating Bar */}
                <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-950/85 border border-cyan-500/30 shadow-xl backdrop-blur-md">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={historyIndex <= 0}
                    className="flex items-center gap-1 px-2 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-slate-900 text-cyan-300 text-xs font-bold transition-all cursor-pointer"
                    title={`${language === 'ar' ? 'تراجع عن آخر تعديل' : 'Undo'} (Ctrl+Z)`}
                  >
                    
                    <span className="inline">{language === 'ar' ? 'تراجع' : 'Undo'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={historyIndex >= history.length - 1}
                    className="flex items-center gap-1 px-2 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-slate-900 text-cyan-300 text-xs font-bold transition-all cursor-pointer"
                    title={`${language === 'ar' ? 'إعادة التعديل' : 'Redo'} (Ctrl+Y)`}
                  >
                    
                    <span className="inline">{language === 'ar' ? 'إعادة' : 'Redo'}</span>
                  </button>
                </div>
              </div>

              {/* Direct Drag, Coordinates Labels & Multi-Select Status Controls */}
              <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-950/85 border border-cyan-500/30 shadow-xl backdrop-blur-md pointer-events-auto">
                <button
                  type="button"
                  id="map-toggle-leaflet-vector"
                  onClick={() => setIsLeafletMode((prev) => !prev)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isLeafletMode
                      ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                      : 'bg-slate-900 text-amber-300 hover:text-white'
                  }`}
                  title={language === 'ar' ? 'التبديل بين خريطة Leaflet التفاعلية ووضع المتجهات الهندسية' : 'Switch between Interactive Leaflet Map and Vector Overlay'}
                >
                  <span>
                    {isLeafletMode
                      ? language === 'ar'
                        ? 'خريطة Leaflet (نشط)'
                        : 'Leaflet Map (On)'
                      : language === 'ar'
                      ? 'طبقة المتجهات'
                      : 'Vector Overlay'}
                  </span>
                </button>
                {/* Toggle On-Map Barcode Coordinates Labels */}
                <button
                  type="button"
                  onClick={() => setShowPinCoordsOnMap((prev) => !prev)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    showPinCoordsOnMap
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'bg-slate-900 text-slate-300 hover:text-white'
                  }`}
                  title={language === 'ar' ? 'إظهار/إخفاء إحداثيات كل نقطة باركود على الخريطة' : 'Show/hide barcode coordinates on map'}
                >
                  
                  <span className="inline">{language === 'ar' ? 'إحداثيات الباركود' : 'Barcode Coords'}</span>
                </button>

                {/* Multi-Select Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    setIsMultiSelectMode((prev) => !prev);
                    if (isMultiSelectMode) setSelectedMarkerIds(new Set());
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isMultiSelectMode
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'bg-slate-900 text-slate-300 hover:text-white'
                  }`}
                  title={language === 'ar' ? 'تفعيل تحديد نقاط متعددة وتحريكها معاً' : 'Toggle multi-select mode'}
                >
                  
                  <span className="inline">{language === 'ar' ? 'تحديد متعدد' : 'Multi-Select'}</span>
                  {selectedMarkerIds.size > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-white text-purple-900 font-black text-[10px]">
                      {selectedMarkerIds.size}
                    </span>
                  )}
                </button>

                {/* Boundary Polygon Toggle */}
                <button
                  type="button"
                  onClick={() => setShowBoundaryPolygon((prev) => !prev)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    showBoundaryPolygon
                      ? 'bg-cyan-600 text-white shadow-md'
                      : 'bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                  title={language === 'ar' ? 'إظهار/إخفاء حدود ومساحة الموقع' : 'Toggle boundary polygon'}
                >
                  
                  <span className="inline">{language === 'ar' ? 'حدود الموقع' : 'Boundary'}</span>
                </button>

                {/* Quick Add Vector Button */}
                <button
                  type="button"
                  onClick={() => setIsAddingVector(true)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900 hover:bg-cyan-950 text-cyan-300 hover:text-cyan-200 text-xs font-bold transition-all cursor-pointer border border-cyan-500/30"
                >
                  
                  <span className="inline">{language === 'ar' ? '+ سهم' : '+ Vector'}</span>
                </button>
              </div>
            </div>

            {/* Click-to-pin hint banner */}
            {clickToPinMode && (
              <div className="absolute top-16 inset-x-4 z-40 flex items-center justify-between p-2.5 rounded-2xl bg-amber-500 text-slate-950 font-black text-xs shadow-xl border border-amber-300">
                <div className="flex items-center gap-2">
                  
                  <span>{language === 'ar' ? 'انقر على أي نقطة في الخريطة لنقل وتحديد موقع المشروع بدقة' : 'Click anywhere on the map to pin project location'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setClickToPinMode(false)}
                  className="px-2 py-0.5 rounded-lg bg-slate-950 text-amber-300 text-[10px] cursor-pointer"
                >
                  {language === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            )}

            {/* Adding marker banner */}
            {isAddingMarker && (
              <div className="absolute top-16 inset-x-4 z-40 flex items-center justify-between p-2.5 rounded-2xl bg-cyan-500 text-slate-950 font-black text-xs shadow-xl border border-cyan-300">
                <div className="flex items-center gap-2">
                  
                  <span>{language === 'ar' ? 'انقر في الخريطة لوضع العلامة الجديدة في موقعها الفعلي' : 'Click on the map to drop the marker'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddingMarker(false)}
                  className="px-2 py-0.5 rounded-lg bg-slate-950 text-cyan-300 text-[10px] cursor-pointer"
                >
                  {language === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            )}

            {/* Actual Interactive Map Container */}
            <div
              ref={mapContainerRef}
              onClick={handleMapClick}
              onPointerMove={handleMapPointerMove}
              onPointerUp={handleMapPointerUp}
              onPointerLeave={handleMapPointerUp}
              style={{ touchAction: 'none' }}
              className={`w-full h-full relative overflow-hidden group select-none ${
                clickToPinMode || isAddingMarker
                  ? 'cursor-pointer ring-2 ring-cyan-400'
                  : 'cursor-crosshair'
              }`}
            >
              {/* Interactive KSA & Projects SVG Overview Map */}
              {isKsaProjectsView && (() => {
                const ksaProjList =
                  projects.length > 0
                    ? projects
                    : SAUDI_PROJECT_LOCATIONS.map((sp) => ({
                        id: sp.id,
                        name: language === 'ar' ? sp.nameAr : sp.nameEn,
                        projectCode: sp.id.toUpperCase(),
                        companyOrEntity: language === 'ar' ? sp.regionAr : sp.regionEn,
                        location: language === 'ar' ? sp.regionAr : sp.regionEn,
                        city: language === 'ar' ? sp.regionAr : sp.regionEn,
                        latitude: sp.latitude,
                        longitude: sp.longitude,
                        progressPercent: 72,
                        contractor: '-',
                        consultant: '-',
                        inspectorName: '-',
                        permitNumber: '-',
                        stage: '-',
                        statusClassification: 'in_progress' as const,
                        complianceScore: 86,
                        inspectionsCount: 1,
                        openFindingsCount: 0,
                        resolvedFindingsCount: 0,
                        createdAt: '',
                        lastUpdated: '',
                        inspectionHistory: [],
                        rectificationLog: [],
                      }));

                const toSvgXY = (pLat: number, pLng: number) => {
                  const x = ((pLng - 34.0) / (56.0 - 34.0)) * 780 + 60;
                  const y = ((32.6 - pLat) / (32.6 - 15.8)) * 490 + 35;
                  return {
                    x: Math.max(40, Math.min(860, x)),
                    y: Math.max(30, Math.min(530, y)),
                  };
                };

                const activeSiteSvg = toSvgXY(lat, lng);
                const selectedProj =
                  ksaProjList.find((p) => p.id === selectedOverviewProjectId) || ksaProjList[0];

                const saudiCities = [
                  { name: language === 'ar' ? 'المدينة المنورة' : 'Madinah', lat: 24.47, lng: 39.61 },
                  { name: language === 'ar' ? 'الرياض' : 'Riyadh', lat: 24.71, lng: 46.67 },
                  { name: language === 'ar' ? 'جدة' : 'Jeddah', lat: 21.49, lng: 39.19 },
                  { name: language === 'ar' ? 'الدمام' : 'Dammam', lat: 26.42, lng: 50.09 },
                  { name: language === 'ar' ? 'نيوم' : 'NEOM', lat: 28.0, lng: 35.1 },
                ];

                return (
                  <div
                    id="ksa-projects-svg-map"
                    onClick={(e) => e.stopPropagation()}
                    className="absolute inset-0 z-30 bg-[#060c18] flex flex-col justify-between p-4 overflow-hidden"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                      <div>
                        <div className="text-xs sm:text-sm font-black text-amber-400">
                          {language === 'ar'
                            ? 'الخريطة الهندسية التفاعلية لمشاريع المملكة'
                            : 'Interactive KSA Engineering Projects Map'}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {language === 'ar'
                            ? 'اختر أي مشروع لتحديث الإحداثيات أو الانتقال لعرض الأقمار الصناعية'
                            : 'Select any project pin to center coordinates or jump to Satellite View'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsKsaProjectsView(false)}
                        className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs cursor-pointer"
                      >
                        {language === 'ar' ? 'عرض القمر الصناعي' : 'Open Satellite View'}
                      </button>
                    </div>

                    <div className="flex-1 min-h-0 flex items-center justify-center py-2">
                      <svg
                        viewBox="0 0 900 560"
                        className="w-full h-full max-h-[440px] rounded-2xl bg-[#070f1d] border border-cyan-500/25 shadow-inner"
                      >
                        <defs>
                          <pattern id="ksaGrid" width="45" height="45" patternUnits="userSpaceOnUse">
                            <path d="M 45 0 L 0 0 0 45" fill="none" stroke="#162238" strokeWidth="1" />
                          </pattern>
                        </defs>
                        <rect width="900" height="560" fill="url(#ksaGrid)" />

                        {/* Simplified KSA Borders Silhouette */}
                        <polygon
                          points="105,120 190,85 280,68 415,82 525,115 620,175 685,205 730,275 765,335 710,415 580,455 460,475 370,505 310,492 265,425 225,355 185,285 135,215"
                          fill="#0b182e"
                          stroke="#1e3a5f"
                          strokeWidth="2.2"
                        />

                        {/* City Reference Markers */}
                        {saudiCities.map((city) => {
                          const pt = toSvgXY(city.lat, city.lng);
                          return (
                            <g key={city.name} transform={`translate(${pt.x}, ${pt.y})`}>
                              <circle r="3" fill="#64748b" />
                              <text
                                y="14"
                                textAnchor="middle"
                                fill="#94a3b8"
                                fontSize="11"
                                fontWeight="600"
                              >
                                {city.name}
                              </text>
                            </g>
                          );
                        })}

                        {/* Active Center Crosshair */}
                        <g transform={`translate(${activeSiteSvg.x}, ${activeSiteSvg.y})`}>
                          <circle r="15" fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 3" />
                          <line x1="-10" y1="0" x2="10" y2="0" stroke="#38bdf8" strokeWidth="1.5" />
                          <line x1="0" y1="-10" x2="0" y2="10" stroke="#38bdf8" strokeWidth="1.5" />
                        </g>

                        {/* Clickable Project Pins */}
                        {ksaProjList.map((proj) => {
                          const pLat = typeof proj.latitude === 'number' ? proj.latitude : 24.55;
                          const pLng = typeof proj.longitude === 'number' ? proj.longitude : 39.7;
                          const pt = toSvgXY(pLat, pLng);
                          const isSelected = selectedProj?.id === proj.id;
                          const score = proj.complianceScore ?? 85;
                          const pinColor =
                            score >= 85 ? '#10b981' : score >= 70 ? '#e5b842' : '#f43f5e';
                          return (
                            <g
                              key={proj.id}
                              transform={`translate(${pt.x}, ${pt.y})`}
                              className="cursor-pointer"
                              onClick={() => {
                                setSelectedOverviewProjectId(proj.id);
                                setLat(pLat);
                                setLng(pLng);
                                setLocationName(proj.location || proj.name);
                                if (onSelectProject) onSelectProject(proj.id);
                              }}
                            >
                              {isSelected && (
                                <circle r="18" fill={pinColor} opacity="0.22" stroke={pinColor} strokeWidth="2" />
                              )}
                              <circle r={isSelected ? 10 : 7.5} fill={pinColor} stroke="#070b14" strokeWidth="2.5" />
                              <rect
                                x="-64"
                                y="-34"
                                width="128"
                                height="20"
                                rx="6"
                                fill="#070b14"
                                fillOpacity="0.9"
                                stroke={isSelected ? '#e5b842' : pinColor}
                                strokeWidth="1"
                              />
                              <text
                                x="0"
                                y="-20"
                                textAnchor="middle"
                                fill="#f8fafc"
                                fontSize="10.5"
                                fontWeight="bold"
                              >
                                {proj.projectCode || proj.name.slice(0, 14)} ({score}%)
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>

                    {selectedProj && (
                      <div className="bg-[#0b1222] border border-amber-500/35 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-black text-white truncate">{selectedProj.name}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {selectedProj.city || selectedProj.location} •{' '}
                            <span className="font-mono text-cyan-300">
                              {(selectedProj.latitude ?? 24.55).toFixed(4)}°N, {(selectedProj.longitude ?? 39.7).toFixed(4)}°E
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-black">
                            {selectedProj.complianceScore ?? 85}%
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const pLat = typeof selectedProj.latitude === 'number' ? selectedProj.latitude : 24.5532;
                              const pLng = typeof selectedProj.longitude === 'number' ? selectedProj.longitude : 39.7051;
                              setLat(pLat);
                              setLng(pLng);
                              setLocationName(selectedProj.location || selectedProj.name);
                              setIsKsaProjectsView(false);
                              setIsImageLoading(true);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
                          >
                            {language === 'ar' ? 'فتح الموقع على الخريطة' : 'Zoom to Project'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Interactive Leaflet Slippy Map Layer (OSM Streets + Esri World Imagery, Zero API Key) */}
              {!isKsaProjectsView && isLeafletMode && (
                <div
                  className="absolute inset-0 z-15"
                  onClick={(e) => e.stopPropagation()}
                >
                  <LeafletSiteMap
                    latitude={lat}
                    longitude={lng}
                    zoom={zoom}
                    baseLayer={isRoadmapMode ? 'streets' : 'satellite'}
                    draggablePin={true}
                    onPinMove={(nLat, nLng) => {
                      setLat(nLat);
                      setLng(nLng);
                      setGpsAccuracyMeters(undefined);
                      setSaveToast(
                        language === 'ar'
                          ? `تم تحريك الدبوس إلى ${nLat.toFixed(5)}, ${nLng.toFixed(5)}`
                          : `Pin moved to ${nLat.toFixed(5)}, ${nLng.toFixed(5)}`
                      );
                      setTimeout(() => setSaveToast(null), 2000);
                    }}
                    onZoomChange={(z) => setZoom(z)}
                    extraMarkers={markers.map((m) => ({
                      id: m.id,
                      lat: m.latitude,
                      lng: m.longitude,
                      label: m.barcodeCode ? `${m.barcodeCode} ${m.title}` : m.title,
                      color: m.color || '#38bdf8',
                    }))}
                    heightClassName="h-full"
                    primaryPinLabel={locationName.slice(0, 22)}
                    className="rounded-none border-0"
                  />
                </div>
              )}

              {/* Loading Indicator */}
              {!isKsaProjectsView && !isLeafletMode && isImageLoading && !baseMapError && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/40 backdrop-blur-xs">
                  <span className="text-xs font-bold text-cyan-200">
                    {language === 'ar' ? 'جاري تحميل طبقة الخريطة الفضائية...' : 'Loading Satellite Tile Layer...'}
                  </span>
                </div>
              )}

              {/* Base Map Image with Offline-Safe Inline SVG Grid Fallback (Vector Overlay mode) */}
              {!isLeafletMode && (
                <img
                  src={
                    baseMapError
                      ? buildOfflineMapFallbackSvg(lat, lng, zoom, viewMode)
                      : mapInfo.baseUrl
                  }
                  alt={mapInfo.provider}
                  crossOrigin="anonymous"
                  onLoad={() => setIsImageLoading(false)}
                  onError={() => {
                    setBaseMapError(true);
                    setIsImageLoading(false);
                  }}
                  className="w-full h-full object-cover select-none pointer-events-none"
                />
              )}

              {/* Hybrid Overlay Image */}
              {!isLeafletMode && mapInfo.overlayUrl && !overlayMapError && (
                <img
                  src={mapInfo.overlayUrl}
                  alt="Boundaries Overlay"
                  crossOrigin="anonymous"
                  onError={() => setOverlayMapError(true)}
                  className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none mix-blend-screen opacity-90"
                />
              )}

              {/* Center Pinpoint Reticle */}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none flex flex-col items-center">
                <div className="w-8 h-8 rounded-full border-2 border-amber-400/80 flex items-center justify-center bg-amber-400/20">
                  <div className="w-2 h-2 rounded-full bg-amber-400" />
                </div>
                <span className="text-[9px] font-black bg-slate-950/80 text-amber-300 px-1.5 py-0.2 rounded mt-1 border border-amber-400/40">
                  {language === 'ar' ? 'مركز المشروع' : 'Site Center'}
                </span>
              </div>

              {/* ========================================================================= */}
              {/* SVG INTERACTIVE OVERLAY: Boundary Lines, Direction Arrows, Handles */}
              {/* ========================================================================= */}
              <SiteMapInteractiveOverlay
                containerWidth={containerDimensions.width}
                containerHeight={containerDimensions.height}
                bbox={mapInfo.bbox}
                markers={markers}
                vectors={vectors}
                selectedMarkerIds={selectedMarkerIds}
                activeVectorId={activeVectorId}
                showBoundaryPolygon={showBoundaryPolygon}
                isDragModeEnabled={isDirectDragEnabled}
                language={language}
                onVectorHeadDragStart={handleVectorHeadDragStart}
                onVectorStartDragStart={handleVectorStartDragStart}
                onSelectVector={(id) => setActiveVectorId(id)}
                activeDragFeedback={activeDragFeedback}
              />

              {/* ========================================================================= */}
              {/* DRAGGABLE USER MARKERS OVER MAP */}
              {/* ========================================================================= */}
              {markers.map((marker) => {
                const pos = coordinatesToPercent(marker.latitude, marker.longitude, mapInfo.bbox);
                if (!pos.isVisible) return null;

                const cat = MARKER_CATEGORIES.find((c) => c.type === marker.type) || MARKER_CATEGORIES[0];
                const isSelected = selectedMarkerId === marker.id;
                const isMultiSelected = selectedMarkerIds.has(marker.id);
                const isCurrentlyDragging = draggingState?.targetId === marker.id;
                const isLongPressed = longPressActiveMarkerId === marker.id;

                return (
                  <div
                    key={marker.id}
                    onPointerDown={(e) => handleMarkerPointerDown(e, marker)}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isMultiSelectMode) {
                        setSelectedMarkerIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(marker.id)) next.delete(marker.id);
                          else next.add(marker.id);
                          return next;
                        });
                      } else {
                        setSelectedMarkerId(marker.id);
                      }
                    }}
                    style={{
                      left: `${pos.leftPercent}%`,
                      top: `${pos.topPercent}%`,
                      touchAction: 'none',
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-full z-25 group transition-transform select-none cursor-grab active:cursor-grabbing ${
                      isCurrentlyDragging
                        ? 'scale-130 z-40'
                        : isSelected || isMultiSelected
                        ? 'scale-120 z-30'
                        : 'hover:scale-115'
                    }`}
                  >
                    {/* Selection ring */}
                    {(isLongPressed || isCurrentlyDragging || isMultiSelected) && (
                      <div
                        className={`absolute -inset-2 rounded-2xl border-2 pointer-events-none ${
                          isMultiSelected ? 'border-purple-400' : 'border-cyan-400'
                        }`}
                      />
                    )}

                    {/* Pin Bubble (Enhanced for Barcode / QR Checkpoints with live coordinates) */}
                    <div className="flex flex-col items-center">
                      <div
                        style={{ backgroundColor: marker.color || cat.badgeColor }}
                        className={`px-2 py-1 rounded-xl shadow-lg border text-slate-950 font-black text-[10.5px] flex items-center gap-1 whitespace-nowrap shadow-black/70 ${
                          isMultiSelected
                            ? 'border-purple-300 ring-2 ring-purple-400'
                            : isSelected
                            ? 'border-white ring-2 ring-cyan-400'
                            : 'border-white/90'
                        }`}
                      >
                        
                        {marker.barcodeCode ? (
                          <span className="font-mono text-[10px] tracking-tight bg-slate-950/90 text-emerald-300 px-1.5 py-0.2 rounded-md">
                            {marker.barcodeCode}
                          </span>
                        ) : (
                          <span>{cat.iconText}</span>
                        )}
                        <span className="max-w-[130px] truncate">{marker.title}</span>
                        {isMultiSelected && (
                          <span className="w-2 h-2 rounded-full bg-purple-950 ml-0.5" />
                        )}
                      </div>

                      {/* Always-Visible Coordinates Tag below Pin when enabled */}
                      {showPinCoordsOnMap && (
                        <div className="mt-0.5 px-1.5 py-0.2 rounded-md bg-slate-950/90 border border-cyan-500/40 text-[9px] font-mono text-cyan-200 whitespace-nowrap shadow-md">
                          {marker.latitude.toFixed(5)}°N, {marker.longitude.toFixed(5)}°E
                        </div>
                      )}

                      {/* Pointer tip */}
                      <div
                        style={{ borderTopColor: marker.color || cat.badgeColor }}
                        className="w-0 h-0 border-x-4 border-x-transparent border-t-6 mx-auto -mt-[1px]"
                      />
                    </div>

                    {/* Enriched Popover on Selected (Includes Scannable QR, Exact Coordinates, Zone & Navigation) */}
                    {isSelected && !isCurrentlyDragging && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 p-3 rounded-2xl bg-[#090e18]/98 border border-cyan-400/80 shadow-2xl text-xs z-50 pointer-events-auto cursor-default"
                      >
                        <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-slate-800 gap-2">
                          <div className="min-w-0">
                            {marker.barcodeCode && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-black text-emerald-300 bg-emerald-950/80 border border-emerald-500/40 px-1.5 py-0.5 rounded-md mb-0.5">
                                
                                {marker.barcodeCode}
                              </span>
                            )}
                            <span className="font-black text-white block truncate text-xs">
                              {marker.title}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteMarker(marker.id, e)}
                            className="text-rose-400 hover:text-rose-300 p-1 rounded-lg hover:bg-rose-950/60 shrink-0 cursor-pointer"
                            title={language === 'ar' ? 'حذف النقطة' : 'Delete point'}
                          >
                            <span className="text-[11px] font-bold">{language === "ar" ? "حذف" : "Del"}</span>
                          </button>
                        </div>

                        <div className="flex items-start gap-2.5">
                          <div className="w-16 h-16 rounded-lg bg-white p-1 shrink-0 border border-cyan-400/50 overflow-hidden">
                            <img
                              src={
                                qrFallbackIds.has(marker.id)
                                  ? buildOfflineQrSvg(marker.barcodeCode || marker.title)
                                  : buildBarcodeQrUrl(marker)
                              }
                              alt={marker.barcodeCode || marker.title}
                              onError={() => {
                                setQrFallbackIds((prev) => {
                                  if (prev.has(marker.id)) return prev;
                                  const next = new Set(prev);
                                  next.add(marker.id);
                                  return next;
                                });
                              }}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            {marker.zoneLabel && (
                              <div className="text-[10px] text-amber-300 font-bold leading-snug">
                                 {marker.zoneLabel}
                              </div>
                            )}
                            {marker.notes && (
                              <p className="text-[10px] text-slate-300 line-clamp-2 leading-relaxed">
                                {marker.notes}
                              </p>
                            )}
                            <div className="text-[10px] text-cyan-300 font-mono bg-slate-900/90 px-2 py-1 rounded-lg border border-slate-700/80">
                              {marker.latitude.toFixed(6)}°N, {marker.longitude.toFixed(6)}°E
                            </div>
                          </div>
                        </div>

                        <div className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyCoordinates(marker.latitude, marker.longitude, marker.barcodeCode || marker.title)}
                            className="flex-1 flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 text-[10px] font-bold cursor-pointer"
                          >
                            
                            <span>{language === 'ar' ? 'نسخ الإحداثيات' : 'Copy Coords'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleJumpToMarker(marker, 19)}
                            className="flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-[10px] font-bold cursor-pointer"
                            title={language === 'ar' ? 'تكبير عالي الدقة على النقطة' : 'HD Zoom to Point'}
                          >
                            
                            <span>19×</span>
                          </button>
                          <a
                            href={buildNavigationUrl(marker.latitude, marker.longitude)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[10px] font-bold"
                            title={language === 'ar' ? 'فتح مسار الملاحة' : 'Open Navigation'}
                          >
                            
                            <span>{language === 'ar' ? 'ملاحة' : 'Go'}</span>
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* On-Map Floating Pan & High-Res Zoom Controls (Up to Zoom 20 HD) */}
            <div className="absolute bottom-4 right-4 z-20 flex flex-col gap-1.5 p-1.5 rounded-2xl bg-slate-950/85 border border-cyan-500/35 shadow-xl backdrop-blur-md">
              <button
                type="button"
                onClick={() => handlePan('up')}
                className="w-8 h-8 rounded-xl bg-slate-900 hover:bg-cyan-950 text-cyan-300 flex items-center justify-center transition-all cursor-pointer mx-auto"
                title={language === 'ar' ? 'التحريك للأعلى (شمال)' : 'Pan North'}
              >
                <span className="text-xs font-bold">N</span>
              </button>
              <div className="flex items-center gap-1.5" dir="ltr">
                <button
                  type="button"
                  onClick={() => handlePan('left')}
                  className="w-8 h-8 rounded-xl bg-slate-900 hover:bg-cyan-950 text-cyan-300 flex items-center justify-center transition-all cursor-pointer"
                  title={language === 'ar' ? 'التحريك لليسار (غرب)' : 'Pan West'}
                >
                  <span className="text-xs font-bold">W</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePan('right')}
                  className="w-8 h-8 rounded-xl bg-slate-900 hover:bg-cyan-950 text-cyan-300 flex items-center justify-center transition-all cursor-pointer"
                  title={language === 'ar' ? 'التحريك لليمين (شرق)' : 'Pan East'}
                >
                  <span className="text-xs font-bold">E</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => handlePan('down')}
                className="w-8 h-8 rounded-xl bg-slate-900 hover:bg-cyan-950 text-cyan-300 flex items-center justify-center transition-all cursor-pointer mx-auto"
                title={language === 'ar' ? 'التحريك للأسفل (جنوب)' : 'Pan South'}
              >
                <span className="text-xs font-bold">S</span>
              </button>

              <div className="w-full h-px bg-slate-800 my-0.5" />

              <button
                type="button"
                onClick={() => {
                  setZoom((prev) => Math.min(prev + 1, 20));
                  setIsImageLoading(true);
                }}
                disabled={zoom >= 20}
                className="w-full h-8 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 disabled:opacity-40 text-cyan-300 border border-cyan-500/40 flex items-center justify-center transition-all cursor-pointer"
                title={language === 'ar' ? 'تكبير عالي الدقة (حتى 20×)' : 'HD Zoom In (up to 20×)'}
              >
                <span className="text-sm leading-none font-bold">+</span>
              </button>

              {/* Quick HD Zoom Presets */}
              <div className="grid grid-cols-2 gap-1">
                {[16, 18, 19, 20].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      setZoom(lvl);
                      setIsImageLoading(true);
                    }}
                    className={`px-1.5 py-0.5 rounded-lg text-[9.5px] font-mono font-black transition-all cursor-pointer ${
                      zoom === lvl
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300'
                    }`}
                    title={language === 'ar' ? `تكبير مستوى ${lvl}` : `Zoom Level ${lvl}`}
                  >
                    {lvl}×
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setZoom((prev) => Math.max(prev - 1, 8));
                  setIsImageLoading(true);
                }}
                disabled={zoom <= 8}
                className="w-full h-8 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/35 disabled:opacity-40 text-cyan-300 border border-cyan-500/40 flex items-center justify-center transition-all cursor-pointer"
                title={language === 'ar' ? 'تصغير (Zoom Out)' : 'Zoom Out'}
              >
                <span className="text-sm leading-none font-bold">−</span>
              </button>
            </div>

            {/* Bottom Scale, Active Map Mode & Coordinates Status Bar */}
            <div className="absolute bottom-4 left-4 z-20 flex flex-wrap items-center gap-2 p-2 rounded-2xl bg-slate-950/90 border border-cyan-500/35 shadow-xl backdrop-blur-md text-[11px] text-slate-300 max-w-[75%]">
              <span
                className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
                  isRoadmapMode
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                }`}
              >
                {isRoadmapMode
                  ? language === 'ar'
                    ? 'طرق وملاحة'
                    : 'Roadmap'
                  : viewMode === 'hybrid'
                  ? language === 'ar'
                    ? 'مختلط'
                    : 'Hybrid'
                  : viewMode === 'terrain'
                  ? language === 'ar'
                    ? 'تضاريس'
                    : 'Terrain'
                  : language === 'ar'
                  ? 'أقمار صناعية'
                  : 'Satellite'}
              </span>
              <div className="flex items-center gap-1.5 font-mono text-cyan-300">
                
                <span>{lat.toFixed(5)}°N, {lng.toFixed(5)}°E</span>
              </div>
              <span className="text-slate-600 hidden sm:inline">|</span>
              <div className="flex items-center gap-1 font-mono text-amber-300 hidden sm:flex">
                
                <span>{elevationMeters}m</span>
              </div>
              <span className="text-slate-600">|</span>
              <div className="text-[10px] text-slate-300 font-mono">
                {language === 'ar' ? 'تكبير:' : 'Zoom:'}{''}
                <span className="font-black text-white">{zoom}×</span>{''}
                <span className="text-emerald-300">
                  ({highResMode ? 'HD' : 'SD'} • {mapInfo.metersPerPixel} {language === 'ar' ? 'م/بكسل' : 'm/px'})
                </span>
              </div>
            </div>

          </div>

          {/* ========================================================================= */}
          {/* SIDEBAR: Search, Coordinates, Markers, Vectors & Saudi Presets */}
          {/* ========================================================================= */}
          <div className="w-full md:w-96 bg-[#080d19] border-t md:border-t-0 md:border-r border-cyan-500/30 flex flex-col p-4 overflow-y-auto space-y-4 shrink-0">

            {/* 1. Address Search Bar */}
            <form onSubmit={handleSearch} className="relative">
              <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700/80 rounded-2xl p-1.5 focus-within:border-cyan-400 transition-all shadow-inner">
                
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    language === 'ar'
                      ? 'ابحث عن مدينة، حي، أو معلم سعودي...'
                      : 'Search Saudi city, district, landmark...'
                  }
                  className="bg-transparent flex-1 text-xs text-white placeholder-slate-500 outline-none"
                />
                <button
                  type="submit"
                  disabled={isSearching}
                  className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs transition-all cursor-pointer disabled:opacity-50"
                >
                  {isSearching ? (
                    <span>{language === 'ar' ? '...' : '...'}</span>
                  ) : (
                    <span>{language === 'ar' ? 'بحث' : 'Search'}</span>
                  )}
                </button>
              </div>
            </form>

            {/* 1b. Manual GPS Lat / Lng Editor */}
            <div className="p-3 rounded-2xl bg-slate-900/75 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                <span>{language === 'ar' ? 'الإحداثيات الجغرافية الدقيقة (يدوي)' : 'Manual Coordinates (Lat / Lng)'}</span>
                <button
                  type="button"
                  onClick={() => setIsKsaProjectsView((prev) => !prev)}
                  className="text-amber-300 hover:text-amber-200 underline cursor-pointer"
                >
                  {isKsaProjectsView
                    ? language === 'ar' ? 'عرض القمر الصناعي' : 'Satellite'
                    : language === 'ar' ? 'خريطة المشاريع' : 'KSA Map'}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  id="map-manual-lat"
                  type="number"
                  step="0.0001"
                  value={manualLatInput}
                  onChange={(e) => setManualLatInput(e.target.value)}
                  className="w-full bg-[#080d19] border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-mono text-cyan-200"
                  placeholder="Lat"
                />
                <input
                  id="map-manual-lng"
                  type="number"
                  step="0.0001"
                  value={manualLngInput}
                  onChange={(e) => setManualLngInput(e.target.value)}
                  className="w-full bg-[#080d19] border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-mono text-cyan-200"
                  placeholder="Lng"
                />
              </div>
              <button
                id="map-manual-apply"
                type="button"
                onClick={() => {
                  const parsedLat = Number(manualLatInput);
                  const parsedLng = Number(manualLngInput);
                  if (!Number.isNaN(parsedLat) && !Number.isNaN(parsedLng)) {
                    setLat(parsedLat);
                    setLng(parsedLng);
                    setGpsAccuracyMeters(undefined);
                    setIsImageLoading(true);
                    setSaveToast(
                      language === 'ar'
                        ? `تم تحديث المركز إلى ${parsedLat.toFixed(4)}, ${parsedLng.toFixed(4)}`
                        : `Centered on ${parsedLat.toFixed(4)}, ${parsedLng.toFixed(4)}`
                    );
                    setTimeout(() => setSaveToast(null), 2200);
                  }
                }}
                className="w-full py-1.5 rounded-xl bg-slate-800 hover:bg-cyan-500/20 border border-slate-700 hover:border-cyan-500/40 text-cyan-200 text-xs font-bold transition-all cursor-pointer"
              >
                {language === 'ar' ? 'انتقال إلى الإحداثيات' : 'Go to Coordinates'}
              </button>

              {/* UTM/MGRS Grid Reference & External Survey Links */}
              <div className="pt-2 border-t border-slate-800 space-y-1.5 text-[11px]">
                <div className="text-slate-400 font-bold">
                  {language === 'ar' ? 'المرجع الشبكي (Grid Reference):' : 'UTM / MGRS Grid Reference:'}
                </div>
                <div
                  dir="ltr"
                  className="font-mono text-[10.5px] text-amber-300 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 select-all"
                >
                  {latLngToUtmGridReference(lat, lng)}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <a
                    href={buildOsmUrl(lat, lng, zoom)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 font-bold text-[10px]"
                  >
                    OpenStreetMap
                  </a>
                  <a
                    href={buildGoogleMapsUrl(lat, lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 font-bold text-[10px]"
                  >
                    Google Maps
                  </a>
                  <button
                    type="button"
                    id="map-modal-survey-handoff"
                    onClick={() => setIsSurveyHandoffOpen(true)}
                    className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px] cursor-pointer"
                  >
                    {language === 'ar' ? 'تسليم مساحي' : 'Survey Handoff'}
                  </button>
                </div>
              </div>
            </div>

            {/* 2. Airport T2 Barcode Points & Coordinates Registry */}
            <div className="p-3 rounded-2xl bg-emerald-950/35 border border-emerald-500/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                  
                  <span>
                    {language === 'ar'
                      ? 'نقاط الباركود وإحداثيات المطار الثاني'
                      : 'Airport T2 Barcode Points & Coords'}
                  </span>
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shrink-0">
                  {barcodeMarkers.length}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleLoadAirportT2Barcodes}
                  className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40 text-[11px] font-bold transition-all cursor-pointer"
                >
                  
                  <span>
                    {language === 'ar' ? 'تمركز المطار الثاني (Terminal 2)' : 'Center Airport T2'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewMarkerType('barcode');
                    setIsAddingMarker(true);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black transition-all cursor-pointer shrink-0"
                >
                  {language === 'ar' ? '+ باركود' : '+ Barcode'}
                </button>
              </div>

              {barcodeMarkers.length > 0 && (
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
                  {barcodeMarkers.map((bm) => {
                    const isSel = selectedMarkerId === bm.id;
                    const distFromCenter = calculateDistanceMeters(lat, lng, bm.latitude, bm.longitude);
                    return (
                      <div
                        key={bm.id}
                        onClick={() => handleJumpToMarker(bm, Math.max(zoom, 17))}
                        className={`p-2 rounded-xl border transition-all cursor-pointer space-y-1 ${
                          isSel
                            ? 'bg-emerald-500/20 border-emerald-400 shadow-sm'
                            : 'bg-slate-950/85 hover:bg-slate-900 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-mono text-[10px] font-black text-emerald-300 bg-emerald-950 px-1.5 py-0.5 rounded border border-emerald-500/30">
                            {bm.barcodeCode || bm.id}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleJumpToMarker(bm, 19);
                              }}
                              className="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 text-[9.5px] font-bold cursor-pointer"
                              title={language === 'ar' ? 'تكبير HD 19× على النقطة' : 'HD 19× Zoom'}
                            >
                              19× HD
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyCoordinates(bm.latitude, bm.longitude, bm.barcodeCode || bm.title);
                              }}
                              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 cursor-pointer"
                              title={language === 'ar' ? 'نسخ الإحداثيات' : 'Copy coordinates'}
                            >
                              <span className="text-[11px] font-bold">{language === "ar" ? "نسخ" : "Copy"}</span>
                            </button>
                          </div>
                        </div>
                        <div className="text-[11px] font-bold text-white truncate">{bm.title}</div>
                        {bm.zoneLabel && (
                          <div className="text-[10px] text-slate-400 truncate"> {bm.zoneLabel}</div>
                        )}
                        <div className="flex items-center justify-between text-[10px] font-mono text-cyan-300 pt-0.5">
                          <span>
                            {bm.latitude.toFixed(5)}°N, {bm.longitude.toFixed(5)}°E
                          </span>
                          <span className="text-slate-400">
                            {distFromCenter} {language === 'ar' ? 'م' : 'm'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2b. Interactive Editing Guidance Banner */}
            <div className="p-2.5 rounded-2xl bg-cyan-950/40 border border-cyan-500/30 flex items-start gap-2 text-xs">
              
              <div className="space-y-0.5">
                <span className="font-bold text-cyan-200 block text-[11px]">
                  {language === 'ar' ? 'التحريك المباشر والتكبير بعجلة الماوس:' : 'Direct Drag & Mouse-Wheel HD Zoom:'}
                </span>
                <p className="text-[10px] text-slate-300 leading-relaxed">
                  {language === 'ar'
                    ? 'اسحب أي نقطة باركود أو سهم لتحديث إحداثياتها فوراً، واستخدم زر التبديل السريع للتنقل بين الأقمار الصناعية وخريطة الطرق والملاحة.'
                    : 'Drag any barcode point or vector to update coordinates live, and use the fast toggle to switch between Satellite and Roadmap / Streets.'}
                </p>
              </div>
            </div>

            {/* 3. SITE DIRECTION VECTORS & AXES (محاور واتجاهات الموقع والأسهم) */}
            <div className="p-3 rounded-2xl bg-slate-900/60 border border-cyan-500/30 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
                  
                  <span>{language === 'ar' ? 'محاور واتجاهات الموقع' : 'Site Vectors & Axes'}</span>
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  {vectors.length} {language === 'ar' ? 'محاور' : 'Axes'}
                </span>
              </div>

              {/* Add Vector Button / Form */}
              {!isAddingVector ? (
                <button
                  type="button"
                  onClick={() => setIsAddingVector(true)}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-black text-xs shadow-md shadow-cyan-600/25 transition-all cursor-pointer hover:scale-[1.01] active:scale-95"
                >
                  
                  <span>{language === 'ar' ? 'إضافة محور أو سهم اتجاه جديد' : 'Add Vector / Direction Arrow'}</span>
                </button>
              ) : (
                <div className="p-2.5 rounded-xl bg-slate-950 border border-cyan-500/40 space-y-2 text-xs">
                  <span className="text-[11px] font-black text-cyan-300 block">
                    {language === 'ar' ? 'اختر نوع المحور والاتجاه:' : 'Choose vector type:'}
                  </span>

                  <div className="grid grid-cols-1 gap-1 max-h-32 overflow-y-auto">
                    {VECTOR_CATEGORIES.map((cat) => (
                      <button
                        key={cat.type}
                        type="button"
                        onClick={() => {
                          setNewVectorType(cat.type);
                          setNewVectorLength(cat.defaultLengthMeters);
                          setNewVectorBearing(cat.defaultBearing);
                        }}
                        className={`flex items-center gap-1.5 p-1.5 rounded-lg text-[11px] font-bold text-right transition-all cursor-pointer ${
                          newVectorType === cat.type
                            ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400'
                            : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                        }`}
                      >
                        <span>{cat.iconText}</span>
                        <span className="truncate">{language === 'ar' ? cat.nameAr : cat.nameEn}</span>
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={newVectorTitle}
                    onChange={(e) => setNewVectorTitle(e.target.value)}
                    placeholder={language === 'ar' ? 'عنوان المحور (اختياري)...' : 'Vector title...'}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-cyan-400 outline-none"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">
                        {language === 'ar' ? 'الطول المبدئي (متر):' : 'Initial length (m):'}
                      </label>
                      <input
                        type="number"
                        min="5"
                        max="500"
                        value={newVectorLength}
                        onChange={(e) => setNewVectorLength(Number(e.target.value))}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-1">
                        {language === 'ar' ? 'الزاوية (درجة):' : 'Angle (deg):'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="360"
                        value={newVectorBearing}
                        onChange={(e) => setNewVectorBearing(Number(e.target.value))}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleAddVector}
                      className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
                    >
                      {language === 'ar' ? 'إنشاء المحور' : 'Create Vector'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddingVector(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
                    >
                      {language === 'ar' ? 'إلغاء' : 'Cancel'}
                    </button>
                  </div>
                </div>
              )}

              {/* Vectors List */}
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {vectors.map((vec) => {
                  const preset = VECTOR_CATEGORIES.find((c) => c.type === vec.type) || VECTOR_CATEGORIES[0];
                  const isActive = activeVectorId === vec.id;
                  const bearing = calculateBearing(vec.startLat, vec.startLng, vec.endLat, vec.endLng);
                  const distance = calculateDistanceMeters(vec.startLat, vec.startLng, vec.endLat, vec.endLng);
                  const compassDir = bearingToCompass(bearing, language);

                  return (
                    <div
                      key={vec.id}
                      onClick={() => setActiveVectorId(vec.id)}
                      className={`flex items-center justify-between p-2 rounded-xl transition-all cursor-pointer ${
                        isActive
                          ? 'bg-cyan-500/25 border border-cyan-400'
                          : 'bg-slate-950/80 hover:bg-slate-900 border border-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span>{preset.iconText}</span>
                          <span className="text-xs font-bold text-white truncate">{vec.title}</span>
                        </div>
                        <div className="text-[10px] text-cyan-300 font-mono mt-0.5">
                           {bearing}° {compassDir} • {distance} م
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleDeleteVector(vec.id, e)}
                        className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/50"
                        title={language === 'ar' ? 'حذف المحور' : 'Delete vector'}
                      >
                        <span className="text-[11px] font-bold">{language === "ar" ? "حذف" : "Del"}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4. MARKERS & CONTROL POINTS (نقاط وعلامات الموقع والتحكم) */}
            <div className="p-3 rounded-2xl bg-slate-900/60 border border-purple-500/30 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-purple-300 flex items-center gap-1.5">
                  
                  <span>{language === 'ar' ? 'نقاط وعلامات الموقع' : 'Site Markers & Points'}</span>
                </span>
                <div className="flex items-center gap-1.5">
                  {markers.length > 1 && (
                    <button
                      type="button"
                      onClick={handleToggleSelectAllMarkers}
                      className="text-[10px] text-purple-300 hover:text-purple-200 underline cursor-pointer"
                    >
                      {selectedMarkerIds.size === markers.length
                        ? language === 'ar' ? 'إلغاء التحديد' : 'Deselect'
                        : language === 'ar' ? 'تحديد الكل' : 'Select All'}
                    </button>
                  )}
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    {markers.length} {language === 'ar' ? 'نقاط' : 'Pins'}
                  </span>
                </div>
              </div>

              {/* Add Marker Form Toggle */}
              {!isAddingMarker ? (
                <button
                  type="button"
                  onClick={() => setIsAddingMarker(true)}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-black text-xs shadow-md shadow-purple-600/25 transition-all cursor-pointer hover:scale-[1.01] active:scale-95"
                >
                  
                  <span>{language === 'ar' ? 'إضافة نقطة أو علامة جديدة' : 'Add New Marker Pin'}</span>
                </button>
              ) : (
                <div className="p-2.5 rounded-xl bg-slate-950 border border-purple-500/40 space-y-2 text-xs">
                  <span className="text-[11px] font-black text-purple-300 block">
                    {language === 'ar' ? 'اختر نوع العلامة ثم انقر بالخريطة:' : 'Choose type then click map:'}
                  </span>

                  <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto p-1">
                    {MARKER_CATEGORIES.map((cat) => (
                      <button
                        key={cat.type}
                        type="button"
                        onClick={() => setNewMarkerType(cat.type)}
                        className={`flex items-center gap-1.5 p-1.5 rounded-lg text-[11px] font-bold text-right transition-all cursor-pointer ${
                          newMarkerType === cat.type
                            ? 'bg-purple-500/30 text-purple-200 border border-purple-400'
                            : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                        }`}
                      >
                        <span>{cat.iconText}</span>
                        <span className="truncate">{language === 'ar' ? cat.nameAr : cat.nameEn}</span>
                      </button>
                    ))}
                  </div>

                  {newMarkerType === 'barcode' && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={newMarkerBarcodeCode}
                        onChange={(e) => setNewMarkerBarcodeCode(e.target.value)}
                        placeholder={language === 'ar' ? 'رقم الباركود (مثل MED-T2-BC-06)' : 'Barcode ID (e.g. MED-T2-BC-06)'}
                        className="w-full bg-slate-900 border border-emerald-500/50 rounded-lg px-2 py-1.5 text-[11px] font-mono text-emerald-200 placeholder-slate-500 focus:border-emerald-400 outline-none"
                      />
                      <input
                        type="text"
                        value={newMarkerZoneLabel}
                        onChange={(e) => setNewMarkerZoneLabel(e.target.value)}
                        placeholder={language === 'ar' ? 'القطاع / البوابة...' : 'Zone / Gate...'}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-white placeholder-slate-500 focus:border-purple-400 outline-none"
                      />
                    </div>
                  )}

                  <input
                    type="text"
                    value={newMarkerTitle}
                    onChange={(e) => setNewMarkerTitle(e.target.value)}
                    placeholder={language === 'ar' ? 'عنوان النقطة (اختياري)...' : 'Marker title...'}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-purple-400 outline-none"
                  />

                  <textarea
                    value={newMarkerNotes}
                    onChange={(e) => setNewMarkerNotes(e.target.value)}
                    placeholder={language === 'ar' ? 'ملاحظات وتفاصيل إضافية...' : 'Additional notes...'}
                    rows={2}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-purple-400 outline-none resize-none"
                  />

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const cat = MARKER_CATEGORIES.find((c) => c.type === newMarkerType) || MARKER_CATEGORIES[0];
                        const nextBarcodeNum = String(barcodeMarkers.length + 1).padStart(2, '0');
                        const generatedBarcode =
                          newMarkerType === 'barcode'
                            ? newMarkerBarcodeCode.trim() || `MED-T2-BC-${nextBarcodeNum}`
                            : newMarkerBarcodeCode.trim() || undefined;
                        const newMarker: SiteMapMarker = {
                          id: `marker-${Date.now()}`,
                          type: newMarkerType,
                          barcodeCode: generatedBarcode,
                          zoneLabel: newMarkerZoneLabel.trim() || undefined,
                          title:
                            newMarkerTitle.trim() ||
                            (generatedBarcode
                              ? language === 'ar'
                                ? `نقطة باركود ${generatedBarcode}`
                                : `Barcode Point ${generatedBarcode}`
                              : language === 'ar'
                              ? cat.nameAr
                              : cat.nameEn),
                          notes: newMarkerNotes.trim(),
                          latitude: lat,
                          longitude: lng,
                          createdAt: new Date().toISOString(),
                          color: cat.badgeColor,
                        };
                        const updated = [...markers, newMarker];
                        setMarkers(updated);
                        recordHistory(updated, vectors);
                        setSelectedMarkerId(newMarker.id);
                        setIsAddingMarker(false);
                        setNewMarkerTitle('');
                        setNewMarkerBarcodeCode('');
                        setNewMarkerZoneLabel('');
                        setNewMarkerNotes('');
                        setSaveToast(
                          generatedBarcode
                            ? language === 'ar'
                              ? `تمت إضافة نقطة الباركود ${generatedBarcode} في المركز`
                              : `Barcode ${generatedBarcode} placed at center`
                            : language === 'ar'
                            ? 'تمت إضافة النقطة في مركز الخريطة'
                            : 'Marker added at center'
                        );
                        setTimeout(() => setSaveToast(null), 2500);
                      }}
                      className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
                    >
                      {language === 'ar' ? 'وضع في المركز الحالي' : 'Place at Center'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddingMarker(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs cursor-pointer"
                    >
                      {language === 'ar' ? 'إلغاء' : 'Cancel'}
                    </button>
                  </div>
                </div>
              )}

              {/* Markers List with Direct Multi-Select Checkboxes */}
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {markers.map((m) => {
                  const cat = MARKER_CATEGORIES.find((c) => c.type === m.type) || MARKER_CATEGORIES[0];
                  const isSelected = selectedMarkerId === m.id;
                  const isMulti = selectedMarkerIds.has(m.id);

                  return (
                    <div
                      key={m.id}
                      onClick={() => handleJumpToMarker(m)}
                      className={`flex items-center justify-between p-2 rounded-xl transition-all cursor-pointer ${
                        isMulti
                          ? 'bg-purple-500/30 border border-purple-400'
                          : isSelected
                          ? 'bg-cyan-500/20 border border-cyan-400'
                          : 'bg-slate-950/80 hover:bg-slate-900 border border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {/* Checkbox for group movement */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedMarkerIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(m.id)) next.delete(m.id);
                              else next.add(m.id);
                              return next;
                            });
                          }}
                          className="text-purple-400 hover:text-purple-300 p-0.5"
                        >
                          <span className="text-[11px] font-bold">CheckSquare</span>
                        </button>

                        <span className="text-sm">{cat.iconText}</span>
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-white truncate block">
                            {m.title}
                          </span>
                          <span className="text-[10px] text-cyan-300 font-mono block">
                            {m.latitude.toFixed(5)}°N, {m.longitude.toFixed(5)}°E
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => handleDeleteMarker(m.id, e)}
                          className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/50"
                          title={language === 'ar' ? 'حذف النقطة' : 'Delete marker'}
                        >
                          <span className="text-[11px] font-bold">{language === "ar" ? "حذف" : "Del"}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 5. Mega Projects & Landmark Quick Presets */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-400 block">
                {language === 'ar' ? 'معالم ومشاريع المملكة الكبرى:' : 'Saudi Megaprojects:'}
              </span>
              <div className="grid grid-cols-1 gap-1.5">
                {SAUDI_PROJECT_LOCATIONS.slice(0, 4).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPreset(p)}
                    className="flex items-center justify-between p-2 rounded-xl bg-slate-900/60 hover:bg-cyan-950/50 hover:border-cyan-500/40 border border-slate-800/80 text-xs transition-all text-right cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-slate-200 block truncate">
                        {language === 'ar' ? p.nameAr : p.nameEn}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {p.elevationMeters}m • {language === 'ar' ? p.regionAr : p.regionEn}
                      </span>
                    </div>
                    
                  </button>
                ))}
              </div>
            </div>

          </div>

        </div>

      </div>

      <SurveyHandoffModal
        isOpen={isSurveyHandoffOpen}
        onClose={() => setIsSurveyHandoffOpen(false)}
        payload={{
          id: activeProjectId || 'SITE-SURVEY-PIN',
          recordType: 'inspection',
          title: locationName,
          projectName:
            projects.find((p) => p.id === activeProjectId)?.name ||
            locationName,
          elementCategory: language === 'ar' ? 'رفع مساحي وموقع عام' : 'Site Survey & Geolocation',
          severity: 'info',
          sbcReference: 'SBC 301 / Survey Datum WGS-84',
          locationName,
          latitude: lat,
          longitude: lng,
          gpsAccuracyMeters,
          gridReference: latLngToUtmGridReference(lat, lng),
          capturedAt: new Date().toISOString(),
          elevationLevel: `${elevationMeters}m MSL`,
          correctiveAction:
            language === 'ar'
              ? `عدد النقاط المسجلة على الخريطة: ${markers.length} | عدد المحاور: ${vectors.length}`
              : `Mapped markers: ${markers.length} | Vectors: ${vectors.length}`,
        }}
      />
    </div>
  );
};
