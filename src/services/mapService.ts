import { MapViewMode, SiteMapMarker, SiteMapVector } from '../types';
import { SAUDI_PROJECT_LOCATIONS, LocationPreset } from './nasaService';

export interface MapBoundingBox {
  north: number;
  south: number;
  east: number;
  west: number;
  width: number;
  height: number;
}

/**
 * Calculates geographic bounding box for ESRI export given center lat/lng and zoom (8..20)
 * Supports HD high-resolution export (1600x1120) for razor-sharp street & terminal zoom.
 */
export function calculateBoundingBox(
  lat: number,
  lng: number,
  zoom: number,
  aspectRatio: number = 1.4285,
  highRes: boolean = true
): MapBoundingBox {
  // Zoom 15 gives approximately ~1.5km coverage; Zoom 20 gives ultra-detailed ~45m terminal/road view
  const baseDelta = 0.012;
  const clampedZoom = Math.max(8, Math.min(20, zoom));
  const scale = Math.pow(2, 15 - clampedZoom);
  const deltaLat = baseDelta * scale;
  const deltaLng = deltaLat * aspectRatio;

  return {
    north: lat + deltaLat,
    south: lat - deltaLat,
    east: lng + deltaLng,
    west: lng - deltaLng,
    width: highRes ? 1600 : 1000,
    height: highRes ? 1120 : 700,
  };
}

/**
 * Estimates ground resolution in meters per pixel for the current bounding box
 */
export function getScaleMetersPerPixel(bbox: MapBoundingBox): number {
  const latMid = (bbox.north + bbox.south) / 2;
  const widthMeters = calculateDistanceMeters(latMid, bbox.west, latMid, bbox.east);
  if (bbox.width <= 0) return 1;
  return Math.max(0.05, Math.round((widthMeters / bbox.width) * 100) / 100);
}

/**
 * Returns high-resolution image URLs for the requested MapViewMode
 */
export function getMapUrlsForMode(
  lat: number,
  lng: number,
  zoom: number,
  mode: MapViewMode,
  highRes: boolean = true
): {
  baseUrl: string;
  overlayUrl?: string;
  provider: string;
  providerEn: string;
  descriptionAr: string;
  descriptionEn: string;
  bbox: MapBoundingBox;
  metersPerPixel: number;
} {
  const bbox = calculateBoundingBox(lat, lng, zoom, 1.4285, highRes);
  const bboxParam = `${bbox.west.toFixed(6)},${bbox.south.toFixed(6)},${bbox.east.toFixed(6)},${bbox.north.toFixed(6)}`;
  const dpiParam = highRes ? '&dpi=192' : '&dpi=96';
  const metersPerPixel = getScaleMetersPerPixel(bbox);

  switch (mode) {
    case 'roadmap':
    case 'standard':
      return {
        baseUrl: `https://services.arcgisonline.com/arcgis/rest/services/World_Street_Map/MapServer/export?bbox=${bboxParam}&bboxSR=4326&imageSR=4326&size=${bbox.width},${bbox.height}${dpiParam}&format=png32&f=image`,
        overlayUrl: `https://services.arcgisonline.com/arcgis/rest/services/Reference/World_Transportation/MapServer/export?bbox=${bboxParam}&bboxSR=4326&imageSR=4326&size=${bbox.width},${bbox.height}${dpiParam}&format=png32&transparent=true&f=image`,
        provider: 'خريطة الطرق والملاحة المحدّثة (Roadmap / Streets HD)',
        providerEn: 'Updated Roads & Navigation Map (Roadmap / Streets HD)',
        descriptionAr: 'خريطة طرق وملاحة محدّثة عالية الدقة توضح شبكة الشوارع، المداخل، الجسور، مسارات المطار والمعالم الحضرية.',
        descriptionEn: 'Updated high-definition roadmap & street navigation layer displaying roads, airport access routes, bridges, and landmarks.',
        bbox,
        metersPerPixel,
      };

    case 'terrain':
      return {
        baseUrl: `https://services.arcgisonline.com/arcgis/rest/services/World_Topo_Map/MapServer/export?bbox=${bboxParam}&bboxSR=4326&imageSR=4326&size=${bbox.width},${bbox.height}${dpiParam}&format=jpg&f=image`,
        provider: 'خريطة التضاريس والكنتور (Terrain Topo HD)',
        providerEn: 'Topographic Terrain & Contours (HD)',
        descriptionAr: 'خريطة طبوغرافية توضح التضاريس، خطوط الكنتور والمناسيب، التدرجات الجبلية والأودية وطبيعة التربة.',
        descriptionEn: 'Topographic contour map illustrating terrain elevations, contours, slope relief and natural hydrology.',
        bbox,
        metersPerPixel,
      };

    case 'hybrid':
      return {
        baseUrl: `https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/export?bbox=${bboxParam}&bboxSR=4326&imageSR=4326&size=${bbox.width},${bbox.height}${dpiParam}&format=jpg&f=image`,
        overlayUrl: `https://services.arcgisonline.com/arcgis/rest/services/Reference/World_Transportation/MapServer/export?bbox=${bboxParam}&bboxSR=4326&imageSR=4326&size=${bbox.width},${bbox.height}${dpiParam}&format=png32&transparent=true&f=image`,
        provider: 'عرض مختلط (أقمار صناعية + شبكة الطرق والملاحة)',
        providerEn: 'Hybrid View (HD Satellite + Roads & Navigation Overlay)',
        descriptionAr: 'دمج طبقات الأقمار الصناعية عالية الدقة مع شبكة الطرق والشوارع والمحاور الملاحية المحدّثة.',
        descriptionEn: 'High-resolution satellite imagery overlaid with updated road networks, highways, and street labels.',
        bbox,
        metersPerPixel,
      };

    case 'satellite':
    default:
      return {
        baseUrl: `https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/export?bbox=${bboxParam}&bboxSR=4326&imageSR=4326&size=${bbox.width},${bbox.height}${dpiParam}&format=jpg&f=image`,
        provider: 'الأقمار الصناعية عالية الدقة (Satellite HD)',
        providerEn: 'High-Resolution Satellite Imagery (HD)',
        descriptionAr: 'تصوير فضائي واقعي عالي الدقة يوضح المنشآت، صالات ومدرجات المطار، وحالة الموقع والمباني المجاورة بدقة.',
        descriptionEn: 'True-color high-resolution aerial & space satellite imagery showing terminals, runways, and real-time site layout.',
        bbox,
        metersPerPixel,
      };
  }
}

/**
 * Converts mouse click position on map container into geographic latitude and longitude
 */
export function pixelToCoordinates(
  clickX: number,
  clickY: number,
  containerWidth: number,
  containerHeight: number,
  bbox: MapBoundingBox
): { lat: number; lng: number } {
  if (containerWidth <= 0 || containerHeight <= 0) {
    return { lat: (bbox.north + bbox.south) / 2, lng: (bbox.east + bbox.west) / 2 };
  }

  const fractionX = Math.max(0, Math.min(1, clickX / containerWidth));
  const fractionY = Math.max(0, Math.min(1, clickY / containerHeight));

  const lng = bbox.west + fractionX * (bbox.east - bbox.west);
  const lat = bbox.north - fractionY * (bbox.north - bbox.south);

  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };
}

/**
 * Converts geographic coordinates to percentage position inside map container (0% - 100%)
 */
export function coordinatesToPercent(
  lat: number,
  lng: number,
  bbox: MapBoundingBox
): { leftPercent: number; topPercent: number; isVisible: boolean } {
  const lngSpan = bbox.east - bbox.west;
  const latSpan = bbox.north - bbox.south;

  if (lngSpan <= 0 || latSpan <= 0) {
    return { leftPercent: 50, topPercent: 50, isVisible: true };
  }

  const leftPercent = ((lng - bbox.west) / lngSpan) * 100;
  const topPercent = ((bbox.north - lat) / latSpan) * 100;

  const isVisible = leftPercent >= 0 && leftPercent <= 100 && topPercent >= 0 && topPercent <= 100;

  return {
    leftPercent: Math.max(0, Math.min(100, leftPercent)),
    topPercent: Math.max(0, Math.min(100, topPercent)),
    isVisible,
  };
}

/**
 * Category metadata for site markers
 */
export const MARKER_CATEGORIES: {
  type: SiteMapMarker['type'];
  nameAr: string;
  nameEn: string;
  iconText: string;
  badgeColor: string;
  bgRgba: string;
  borderColor: string;
}[] = [
  {
    type: 'barcode',
    nameAr: 'نقطة باركود / QR ميدانية',
    nameEn: 'Barcode / QR Checkpoint',
    iconText: 'QR',
    badgeColor: '#10b981',
    bgRgba: 'rgba(16, 185, 129, 0.25)',
    borderColor: '#10b981',
  },
  {
    type: 'inspection',
    nameAr: 'نقطة الفحص الرئيسية',
    nameEn: 'Primary Inspection Point',
    iconText: 'IN',
    badgeColor: '#f59e0b',
    bgRgba: 'rgba(245, 158, 11, 0.25)',
    borderColor: '#f59e0b',
  },
  {
    type: 'defect',
    nameAr: 'ملاحظة / عيب إنشائي',
    nameEn: 'Defect / Finding Note',
    iconText: 'DF',
    badgeColor: '#ef4444',
    bgRgba: 'rgba(239, 68, 68, 0.25)',
    borderColor: '#ef4444',
  },
  {
    type: 'boundary',
    nameAr: 'حدود المشروع والزاوية',
    nameEn: 'Site Boundary / Corner',
    iconText: 'BD',
    badgeColor: '#3b82f6',
    bgRgba: 'rgba(59, 130, 246, 0.25)',
    borderColor: '#3b82f6',
  },
  {
    type: 'entrance',
    nameAr: 'البوابة / المدخل الرئيسي',
    nameEn: 'Main Entrance / Gate',
    iconText: 'GT',
    badgeColor: '#10b981',
    bgRgba: 'rgba(16, 185, 129, 0.25)',
    borderColor: '#10b981',
  },
  {
    type: 'core_sample',
    nameAr: 'نقطة أخذ عينات الخرسانة',
    nameEn: 'Core / Concrete Sample',
    iconText: 'CS',
    badgeColor: '#a855f7',
    bgRgba: 'rgba(168, 85, 247, 0.25)',
    borderColor: '#a855f7',
  },
  {
    type: 'utility',
    nameAr: 'خدمات وبنية تحتية MEP',
    nameEn: 'MEP / Utilities & Trench',
    iconText: 'UT',
    badgeColor: '#06b6d4',
    bgRgba: 'rgba(6, 182, 212, 0.25)',
    borderColor: '#06b6d4',
  },
  {
    type: 'custom',
    nameAr: 'علامة مخصصة للمشروع',
    nameEn: 'Custom Site Marker',
    iconText: 'PT',
    badgeColor: '#e2e8f0',
    bgRgba: 'rgba(226, 232, 240, 0.2)',
    borderColor: '#94a3b8',
  },
];

/**
 * Category metadata for site directional vectors & axes
 */
export interface VectorPreset {
  type: SiteMapVector['type'];
  nameAr: string;
  nameEn: string;
  iconText: string;
  defaultColor: string;
  descriptionAr: string;
  defaultLengthMeters: number;
  defaultBearing: number;
}

export const VECTOR_CATEGORIES: VectorPreset[] = [
  {
    type: 'axis',
    nameAr: 'محور البناء والتوجيه الإنشائي',
    nameEn: 'Structural Building Axis',
    iconText: 'AX',
    defaultColor: '#06b6d4',
    descriptionAr: 'المحور التوجيهي الرئيسي للبناء ومحاذاة القواعد والأعمدة',
    defaultLengthMeters: 45,
    defaultBearing: 45,
  },
  {
    type: 'direction',
    nameAr: 'سهم اتجاه الشمال / الواجهة الرئيسية',
    nameEn: 'North / Main Facade Orientation',
    iconText: 'N',
    defaultColor: '#38bdf8',
    descriptionAr: 'توجيه الواجهة والشمال الجغرافي وحركة الشمس والرياح',
    defaultLengthMeters: 35,
    defaultBearing: 0,
  },
  {
    type: 'setback',
    nameAr: 'خط الارتداد ونطاق الحرم النظامي',
    nameEn: 'Regulatory Setback Line',
    iconText: 'SB',
    defaultColor: '#f59e0b',
    descriptionAr: 'خط الارتداد النظامي عن حد الملكية والشارع المجاور',
    defaultLengthMeters: 28,
    defaultBearing: 90,
  },
  {
    type: 'slope',
    nameAr: 'مسار الميل وانحدار تصريف السيول',
    nameEn: 'Slope Relief & Storm Drainage',
    iconText: 'SL',
    defaultColor: '#a855f7',
    descriptionAr: 'اتجاه ميول الأرض الطبيعية وتصريف المياه السطحية',
    defaultLengthMeters: 40,
    defaultBearing: 135,
  },
  {
    type: 'custom',
    nameAr: 'متجه / سهم مخصص للموقع',
    nameEn: 'Custom Directional Vector',
    iconText: 'VC',
    defaultColor: '#10b981',
    descriptionAr: 'مسافة واتجاه مخصص يربط بين معالم أو نقاط داخل المشروع',
    defaultLengthMeters: 30,
    defaultBearing: 270,
  },
];

/**
 * Haversine formula to compute distance in meters between two coordinates
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Computes forward azimuth/bearing in degrees (0 - 360) from point 1 to point 2
 */
export function calculateBearing(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  const θ = Math.atan2(y, x);
  return Math.round(((θ * 180) / Math.PI + 360) % 360);
}

/**
 * Converts degrees (0-360) to 8-point Arabic or English compass direction
 */
export function bearingToCompass(deg: number, lang: 'ar' | 'en' = 'ar'): string {
  const directionsAr = ['شمال N', 'شمال شرقي NE', 'شرق E', 'جنوب شرقي SE', 'جنوب S', 'جنوب غربي SW', 'غرب W', 'شمال غربي NW'];
  const directionsEn = ['North N', 'Northeast NE', 'East E', 'Southeast SE', 'South S', 'Southwest SW', 'West W', 'Northwest NW'];
  const idx = Math.round(deg / 45) % 8;
  return lang === 'ar' ? directionsAr[idx] : directionsEn[idx];
}

/**
 * Computes destination coordinates given origin, distance in meters, and bearing in degrees
 */
export function destinationPoint(
  lat: number,
  lon: number,
  distanceMeters: number,
  bearingDeg: number
): { lat: number; lng: number } {
  const R = 6371000;
  const δ = distanceMeters / R;
  const θ = (bearingDeg * Math.PI) / 180;
  const φ1 = (lat * Math.PI) / 180;
  const λ1 = (lon * Math.PI) / 180;

  const sinφ2 = Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ);
  const φ2 = Math.asin(sinφ2);
  const y = Math.sin(θ) * Math.sin(δ) * Math.cos(φ1);
  const x = Math.cos(δ) - Math.sin(φ1) * sinφ2;
  const λ2 = λ1 + Math.atan2(y, x);

  return {
    lat: Number(((φ2 * 180) / Math.PI).toFixed(6)),
    lng: Number((((λ2 * 180) / Math.PI + 540) % 360 - 180).toFixed(6)),
  };
}

/**
 * Computes polygon perimeter in meters
 */
export function calculatePolygonPerimeter(points: { latitude: number; longitude: number }[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const next = (i + 1) % points.length;
    total += calculateDistanceMeters(
      points[i].latitude,
      points[i].longitude,
      points[next].latitude,
      points[next].longitude
    );
  }
  return Math.round(total * 10) / 10;
}

/**
 * Computes enclosed polygon area in square meters (m²)
 */
export function calculatePolygonArea(points: { latitude: number; longitude: number }[]): number {
  if (points.length < 3) return 0;
  const avgLat = points.reduce((acc, p) => acc + p.latitude, 0) / points.length;
  const latToMeters = 111320;
  const lonToMeters = 111320 * Math.cos((avgLat * Math.PI) / 180);

  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    const xi = points[i].longitude * lonToMeters;
    const yi = points[i].latitude * latToMeters;
    const xj = points[j].longitude * lonToMeters;
    const yj = points[j].latitude * latToMeters;
    area += xi * yj - xj * yi;
  }
  return Math.round(Math.abs(area / 2));
}

/**
 * Calibrated Airport Phase 2 / Terminal 2 Barcode & QR Checkpoints
 * Prince Mohammad Bin Abdulaziz International Airport (Madinah)
 */
export function getAirportT2BarcodeMarkers(language: 'ar' | 'en' = 'ar'): SiteMapMarker[] {
  const now = new Date().toISOString();
  const isAr = language === 'ar';
  return [
    {
      id: 'bc-airport-t2-01',
      type: 'barcode',
      barcodeCode: 'MED-T2-BC-01',
      title: isAr ? 'صالة المطار الثاني الرئيسية (Terminal 2)' : 'Airport Terminal 2 Main Concourse',
      zoneLabel: isAr ? 'الصالة الرئيسية — محور A-1' : 'Main Terminal Hall — Axis A-1',
      notes: isAr
        ? 'نقطة باركود مرجعية لفحص الأعمدة والكمرات الإنشائية وبوابات الصالة الجديدة.'
        : 'Primary barcode checkpoint for Terminal 2 structural columns, beams, and concourse gates.',
      latitude: 24.5532,
      longitude: 39.7051,
      createdAt: now,
      color: '#10b981',
    },
    {
      id: 'bc-airport-t2-02',
      type: 'barcode',
      barcodeCode: 'MED-T2-BC-02',
      title: isAr ? 'مدخل وجسر الطرق — المطار الثاني' : 'Terminal 2 Access Road & Viaduct',
      zoneLabel: isAr ? 'جسر الوصول والطريق الرئيسي — القطاع الشرقي' : 'Access Bridge & Main Road — East Sector',
      notes: isAr
        ? 'نقطة باركود متابعة أعمال الإسفلت، الأرصفة، واللوحات الإرشادية على مدخل المطار الثاني.'
        : 'Barcode checkpoint for asphalt pavement, curbstones, and signage along Terminal 2 access road.',
      latitude: 24.5546,
      longitude: 39.7082,
      createdAt: now,
      color: '#06b6d4',
    },
    {
      id: 'bc-airport-t2-03',
      type: 'barcode',
      barcodeCode: 'MED-T2-BC-03',
      title: isAr ? 'ساحة وقوف الطائرات والممر الموازي' : 'Apron Stand & Parallel Taxiway',
      zoneLabel: isAr ? 'ساحة الطائرات — قطاع المدرج الغربي' : 'Airfield Apron — West Runway Sector',
      notes: isAr
        ? 'نقطة باركود فحص البلاطات الخرسانية الثقيلة وفواصل التمدد بساحة المطار الثاني.'
        : 'Barcode checkpoint for heavy-duty concrete apron slabs and expansion joints.',
      latitude: 24.5521,
      longitude: 39.7014,
      createdAt: now,
      color: '#f59e0b',
    },
    {
      id: 'bc-airport-t2-04',
      type: 'barcode',
      barcodeCode: 'MED-T2-BC-04',
      title: isAr ? 'بوابة الخدمات ومحطة البنية التحتية' : 'North Service Gate & MEP Utility Corridor',
      zoneLabel: isAr ? 'البوابة الشمالية — ممر الخدمات MEP' : 'North Service Gate — MEP Corridor',
      notes: isAr
        ? 'نقطة باركود استلام تمديدات الكهرباء والمياه ومناهل تصريف السيول.'
        : 'Barcode checkpoint for electrical ducts, water mains, and storm drainage manholes.',
      latitude: 24.5561,
      longitude: 39.7043,
      createdAt: now,
      color: '#a855f7',
    },
    {
      id: 'bc-airport-t2-05',
      type: 'barcode',
      barcodeCode: 'MED-T2-BC-05',
      title: isAr ? 'مواقف المطار الثاني والطريق الدائري' : 'Terminal 2 Parking & Perimeter Road',
      zoneLabel: isAr ? 'ساحة المواقف — الطريق الجنوبي' : 'Parking Plaza — South Perimeter Road',
      notes: isAr
        ? 'نقطة باركود فحص أعمال الرصف والميول والإنارة المحيطية.'
        : 'Barcode checkpoint for paving slopes, drainage, and perimeter lighting works.',
      latitude: 24.5504,
      longitude: 39.7068,
      createdAt: now,
      color: '#38bdf8',
    },
  ];
}

/**
 * Generates a scannable QR/Barcode URL encoding the checkpoint ID and GPS coordinates
 */
export function buildBarcodeQrUrl(
  marker: Pick<SiteMapMarker, 'barcodeCode' | 'id' | 'title' | 'latitude' | 'longitude'>
): string {
  const code = marker.barcodeCode || marker.id.toUpperCase();
  const payload = `${code} | ${marker.latitude.toFixed(6)},${marker.longitude.toFixed(6)} | https://www.google.com/maps?q=${marker.latitude.toFixed(6)},${marker.longitude.toFixed(6)}`;
  return `https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=4&data=${encodeURIComponent(payload)}`;
}

/**
 * Generates a direct external navigation URL for coordinates (Google Maps, keyless)
 */
export function buildNavigationUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

/**
 * Generates a direct Google Maps pin URL (keyless external link)
 */
export function buildGoogleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

/**
 * Generates a direct OpenStreetMap pin URL (keyless external link)
 */
export function buildOsmUrl(lat: number, lng: number, zoom: number = 17): string {
  return `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=${zoom}/${lat.toFixed(6)}/${lng.toFixed(6)}`;
}

/**
 * Converts WGS84 Latitude/Longitude into an engineering UTM / MGRS Grid Reference string
 * (e.g. "37Q DA 6985 1621 | UTM 37N 569850E 2716210N")
 */
export function latLngToUtmGridReference(lat: number, lng: number): string {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return '-';
  const clampedLat = Math.max(-80, Math.min(84, lat));
  const zoneNumber = Math.floor((lng + 180) / 6) + 1;
  const latRad = (clampedLat * Math.PI) / 180;
  const lonRad = (lng * Math.PI) / 180;
  const lonOrigin = ((zoneNumber - 1) * 6 - 180 + 3) * (Math.PI / 180);

  const a = 6378137.0;
  const eccSquared = 0.00669438;
  const eccPrimeSquared = eccSquared / (1 - eccSquared);
  const k0 = 0.9996;

  const N = a / Math.sqrt(1 - eccSquared * Math.sin(latRad) * Math.sin(latRad));
  const T = Math.tan(latRad) * Math.tan(latRad);
  const C = eccPrimeSquared * Math.cos(latRad) * Math.cos(latRad);
  const A = Math.cos(latRad) * (lonRad - lonOrigin);

  const M =
    a *
    ((1 - eccSquared / 4 - (3 * eccSquared * eccSquared) / 64 - (5 * Math.pow(eccSquared, 3)) / 256) * latRad -
      ((3 * eccSquared) / 8 + (3 * eccSquared * eccSquared) / 32 + (45 * Math.pow(eccSquared, 3)) / 1024) *
        Math.sin(2 * latRad) +
      ((15 * eccSquared * eccSquared) / 256 + (45 * Math.pow(eccSquared, 3)) / 1024) * Math.sin(4 * latRad) -
      ((35 * Math.pow(eccSquared, 3)) / 3072) * Math.sin(6 * latRad));

  const easting = Math.round(
    k0 *
      N *
      (A +
        ((1 - T + C) * Math.pow(A, 3)) / 6 +
        ((5 - 18 * T + T * T + 72 * C - 58 * eccPrimeSquared) * Math.pow(A, 5)) / 120) +
      500000.0
  );

  let northing =
    k0 *
    (M +
      N *
        Math.tan(latRad) *
        ((A * A) / 2 +
          ((5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4)) / 24 +
          ((61 - 58 * T + T * T + 600 * C - 330 * eccPrimeSquared) * Math.pow(A, 6)) / 720));
  if (clampedLat < 0) {
    northing += 10000000.0;
  }
  const roundedNorthing = Math.round(northing);

  // Latitude band letter (MGRS/UTM)
  const bands = 'CDEFGHJKLMNPQRSTUVWXX';
  const bandIdx = Math.max(0, Math.min(bands.length - 1, Math.floor((clampedLat + 80) / 8)));
  const bandLetter = bands[bandIdx];

  // 100km MGRS square ID
  const setParm = ((zoneNumber - 1) % 6) + 1;
  const colOrigin = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ'][(setParm - 1) % 3];
  const rowOrigin = setParm % 2 === 1 ? 'ABCDEFGHJKLMNPQRSTUV' : 'FGHJKLMNPQRSTUVABCDE';
  const colIdx = Math.max(0, Math.min(7, Math.floor(easting / 100000) - 1));
  const rowIdx = Math.floor(roundedNorthing / 100000) % 20;
  const sqId = `${colOrigin[colIdx] || 'A'}${rowOrigin[rowIdx] || 'A'}`;

  const e100k = String(Math.floor((easting % 100000) / 10)).padStart(4, '0');
  const n100k = String(Math.floor((roundedNorthing % 100000) / 10)).padStart(4, '0');
  const hemi = clampedLat >= 0 ? 'N' : 'S';

  return `${zoneNumber}${bandLetter} ${sqId} ${e100k} ${n100k} (UTM ${zoneNumber}${hemi} ${easting}E ${roundedNorthing}N)`;
}


