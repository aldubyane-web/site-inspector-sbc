import React, { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { Finding } from '../types';
import {
  buildBarcodeQrUrl,
  buildGoogleMapsUrl,
  buildOsmUrl,
  latLngToUtmGridReference,
} from '../services/mapService';
import { LeafletSiteMap } from './LeafletSiteMap';
import { SurveyHandoffModal } from './SurveyHandoffModal';

interface DefectMapPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  finding: Finding | null;
  siteLatitude?: number;
  siteLongitude?: number;
  siteLocationName?: string;
  siteGpsAccuracyMeters?: number;
  projectName?: string;
  onSaveFindingLocation: (findingId: string, locationData: NonNullable<Finding['mapLocation']>) => void;
}

export const DefectMapPinModal: React.FC<DefectMapPinModalProps> = ({
  isOpen,
  onClose,
  finding,
  siteLatitude = 24.4672,
  siteLongitude = 39.6111,
  siteLocationName,
  siteGpsAccuracyMeters,
  projectName,
  onSaveFindingLocation,
}) => {
  const { language, dir } = useI18n();
  const isAr = language === 'ar';

  const [axisGrid, setAxisGrid] = useState<string>(
    finding?.mapLocation?.axisGrid ||
      (isAr ? 'محور C-3 / عمود رقم 5' : 'Axis C-3 / Column #5')
  );
  const [floorLevel, setFloorLevel] = useState<string>(
    finding?.mapLocation?.floorLevel ||
      (isAr ? 'الدور الأرضي (منسوب +0.60م)' : 'Ground Floor (Level +0.60m)')
  );
  const [sectorZone, setSectorZone] = useState<string>(
    finding?.mapLocation?.sectorZone ||
      (isAr ? 'القطاع الشمالي الشرقي — واجهة التنفيذ' : 'Northeast Sector — Active Work Zone')
  );
  const [locationName, setLocationName] = useState<string>(
    finding?.mapLocation?.locationName ||
      siteLocationName ||
      (isAr ? 'موقع المشروع الميداني — المدينة المنورة' : 'Active Project Site — Madinah')
  );
  const [lat, setLat] = useState<number>(finding?.mapLocation?.latitude ?? siteLatitude);
  const [lng, setLng] = useState<number>(finding?.mapLocation?.longitude ?? siteLongitude);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | undefined>(
    finding?.mapLocation?.gpsAccuracyMeters ?? siteGpsAccuracyMeters
  );
  const [capturedAt, setCapturedAt] = useState<string>(
    finding?.mapLocation?.capturedAt || finding?.mapLocation?.pinnedAt || new Date().toISOString()
  );
  const [baseLayer, setBaseLayer] = useState<'satellite' | 'streets'>('satellite');
  const [previewZoom, setPreviewZoom] = useState<number>(17);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isHandoffOpen, setIsHandoffOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!finding) return;
    setAxisGrid(
      finding.mapLocation?.axisGrid ||
        (isAr ? 'محور C-3 / عمود رقم 5' : 'Axis C-3 / Column #5')
    );
    setFloorLevel(
      finding.mapLocation?.floorLevel ||
        (isAr ? 'الدور الأرضي (منسوب +0.60م)' : 'Ground Floor (Level +0.60m)')
    );
    setSectorZone(
      finding.mapLocation?.sectorZone ||
        (isAr ? 'القطاع الشمالي الشرقي — واجهة التنفيذ' : 'Northeast Sector — Active Work Zone')
    );
    setLocationName(
      finding.mapLocation?.locationName ||
        siteLocationName ||
        (isAr ? 'موقع المشروع الميداني — المدينة المنورة' : 'Active Project Site — Madinah')
    );
    setLat(finding.mapLocation?.latitude ?? siteLatitude);
    setLng(finding.mapLocation?.longitude ?? siteLongitude);
    setGpsAccuracy(finding.mapLocation?.gpsAccuracyMeters ?? siteGpsAccuracyMeters);
    setCapturedAt(
      finding.mapLocation?.capturedAt || finding.mapLocation?.pinnedAt || new Date().toISOString()
    );
  }, [finding, siteLatitude, siteLongitude, siteLocationName, siteGpsAccuracyMeters, isAr]);

  if (!isOpen || !finding) return null;

  const gridReference = latLngToUtmGridReference(lat, lng);
  const osmUrl = buildOsmUrl(lat, lng, previewZoom);
  const gmapsUrl = buildGoogleMapsUrl(lat, lng);
  const qrUrl = buildBarcodeQrUrl({
    id: finding.id,
    barcodeCode: `BC-${finding.id}`,
    title: finding.title,
    latitude: lat,
    longitude: lng,
  });

  const handleAcquireCurrentGps = () => {
    setLocationError(null);
    if (!navigator.geolocation) {
      setLocationError(
        isAr
          ? 'خاصية تحديد الموقع الجغرافي غير مدعومة في متصفحك — يمكنك سحب الدبوس على الخريطة أو إدخال الإحداثيات يدوياً.'
          : 'Geolocation is not supported in your browser — drag the map pin or enter coordinates manually.'
      );
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLng(Number(pos.coords.longitude.toFixed(6)));
        setGpsAccuracy(
          Number.isFinite(pos.coords.accuracy) ? Math.round(pos.coords.accuracy * 10) / 10 : undefined
        );
        setCapturedAt(new Date().toISOString());
        setIsLocating(false);
      },
      () => {
        setIsLocating(false);
        setLocationError(
          isAr
            ? 'تعذّر جلب إحداثيات GPS التلقائية. اسحب الدبوس على الخريطة أو أدخل الإحداثيات يدوياً.'
            : 'Unable to retrieve automatic GPS coordinates. Drag the pin or input coordinates manually.'
        );
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const handlePinDrag = (newLat: number, newLng: number) => {
    setLat(newLat);
    setLng(newLng);
    setGpsAccuracy(undefined); // Manual map drop does not fabricate sensor accuracy
    setCapturedAt(new Date().toISOString());
  };

  const handleSave = () => {
    const nowIso = capturedAt || new Date().toISOString();
    onSaveFindingLocation(finding.id, {
      latitude: lat,
      longitude: lng,
      axisGrid: axisGrid.trim(),
      floorLevel: floorLevel.trim(),
      sectorZone: sectorZone.trim(),
      locationName: locationName.trim(),
      gridReference,
      capturedAt: nowIso,
      pinnedAt: nowIso,
      projectName: projectName || finding.mapLocation?.projectName,
      elementCategory: finding.mapLocation?.elementCategory,
      gpsAccuracyMeters: gpsAccuracy,
      planPinInfo: finding.mapLocation?.planPinInfo,
    });
    onClose();
  };

  const floorPresets = isAr
    ? ['القواعد والرقاب', 'الدور الأرضي', 'الميزانين', 'الدور الأول', 'السطح']
    : ['Foundations', 'Ground Floor', 'Mezzanine', 'First Floor', 'Roof Level'];

  return (
    <>
      <div
        dir={dir}
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md"
        onClick={onClose}
      >
        <div
          className="bg-[#090f1d] border border-cyan-500/40 rounded-3xl max-w-3xl w-full max-h-[93vh] overflow-hidden shadow-2xl flex flex-col relative"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="p-4 sm:p-5 bg-gradient-to-r from-[#0d172c] via-[#0b2138] to-[#0d172c] border-b border-slate-800 flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  {isAr ? 'خرائط الأقمار الصناعية والتسليم المساحي' : 'Satellite Pin & Survey Handoff'}
                </span>
                <span className="text-slate-400 text-xs font-mono">{finding.id}</span>
              </div>
              <h2 className="text-base sm:text-lg font-black text-white tracking-tight">
                {isAr ? 'تحديد وإسقاط موقع الملاحظة على الخريطة التفاعلية' : 'Drop & Move Observation Pin on Map'}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-all cursor-pointer border border-slate-700"
              title={isAr ? 'إغلاق' : 'Close'}
            >
              <span className="text-base leading-none font-bold">×</span>
            </button>
          </div>

          {/* Body */}
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
            {/* Finding Info + QR */}
            <div className="p-3 rounded-2xl bg-[#0b1325] border border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-white truncate">{finding.title}</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">{finding.sbcCodeReference}</p>
              </div>
              <div className="w-11 h-11 rounded-lg bg-white p-0.5 border border-emerald-400/50 shrink-0">
                <img src={qrUrl} alt={`QR ${finding.id}`} className="w-full h-full object-contain" />
              </div>
            </div>

            {locationError && (
              <div className="p-2.5 rounded-xl bg-amber-950/60 border border-amber-500/45 text-amber-200 text-xs flex items-center justify-between gap-2">
                <span>{locationError}</span>
                <button
                  type="button"
                  onClick={() => setLocationError(null)}
                  className="text-amber-300 hover:text-white cursor-pointer font-bold"
                >
                  ×
                </button>
              </div>
            )}

            {/* Layer Toggle + GPS Button + External Links */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  id="pin-modal-layer-satellite"
                  onClick={() => setBaseLayer('satellite')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    baseLayer === 'satellite'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  {isAr ? 'أقمار صناعية (Esri Satellite)' : 'Satellite (Esri)'}
                </button>
                <button
                  type="button"
                  id="pin-modal-layer-streets"
                  onClick={() => setBaseLayer('streets')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    baseLayer === 'streets'
                      ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  {isAr ? 'خريطة الشوارع (OpenStreetMap)' : 'Streets (OSM)'}
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={handleAcquireCurrentGps}
                  disabled={isLocating}
                  className="px-3 py-1.5 rounded-xl bg-cyan-600/25 hover:bg-cyan-600/40 text-cyan-200 border border-cyan-500/40 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isLocating
                    ? isAr
                      ? 'جاري تحديد GPS...'
                      : 'Locating GPS...'
                    : isAr
                    ? 'تحديد موقعي الحالي (GPS)'
                    : 'Locate Me (GPS)'}
                </button>
                <a
                  href={osmUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-sky-300"
                >
                  OSM
                </a>
                <a
                  href={gmapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-xs font-bold text-emerald-300"
                >
                  Google Maps
                </a>
              </div>
            </div>

            {/* Interactive Leaflet Slippy Map (Draggable Pin + Click-to-Drop) */}
            <LeafletSiteMap
              latitude={lat}
              longitude={lng}
              zoom={previewZoom}
              baseLayer={baseLayer}
              draggablePin={true}
              onPinMove={handlePinDrag}
              onZoomChange={setPreviewZoom}
              heightClassName="h-[250px]"
              primaryPinLabel={finding.id}
            />

            <p className="text-[11px] text-slate-400">
              {isAr
                ? 'اسحب الدبوس البرتقالي أو انقر في أي موضع على الخريطة لإسقاط الملاحظة وتحديث المرجع الشبكي (Grid Reference) تلقائياً.'
                : 'Drag the amber pin or click anywhere on the map to drop the observation pin and recalculate Grid Reference.'}
            </p>

            {/* Manual Lat / Lng / Accuracy / Grid Reference */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-2xl bg-[#0b1325] border border-slate-800">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  {isAr ? 'خط العرض (Latitude)' : 'Latitude'}
                </label>
                <input
                  type="number"
                  step="0.000001"
                  value={lat}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v)) {
                      setLat(v);
                      setGpsAccuracy(undefined);
                    }
                  }}
                  dir="ltr"
                  className="w-full bg-[#080d19] border border-slate-700 text-white text-xs font-mono rounded-xl px-3 py-2 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  {isAr ? 'خط الطول (Longitude)' : 'Longitude'}
                </label>
                <input
                  type="number"
                  step="0.000001"
                  value={lng}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (Number.isFinite(v)) {
                      setLng(v);
                      setGpsAccuracy(undefined);
                    }
                  }}
                  dir="ltr"
                  className="w-full bg-[#080d19] border border-slate-700 text-white text-xs font-mono rounded-xl px-3 py-2 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <span className="block text-[11px] font-bold text-slate-400 mb-1">
                  {isAr ? 'دقة GPS بالمتر' : 'GPS Accuracy (m)'}
                </span>
                <div className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-emerald-300">
                  {gpsAccuracy !== undefined
                    ? `+/- ${gpsAccuracy.toFixed(1)} m`
                    : isAr
                    ? 'يدوي على الخريطة'
                    : 'Manual Map Pin'}
                </div>
              </div>
              <div className="sm:col-span-3">
                <span className="block text-[11px] font-bold text-slate-400 mb-1">
                  {isAr ? 'المرجع الشبكي للمساحة (UTM / MGRS Grid Reference)' : 'Survey Grid Reference (UTM / MGRS)'}
                </span>
                <div
                  dir="ltr"
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-amber-300 select-all"
                >
                  {gridReference}
                </div>
              </div>
            </div>

            {/* Site Name, Axis Grid, Floor, Sector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  {isAr ? 'اسم الموقع الجغرافي:' : 'Site / Location Name:'}
                </label>
                <input
                  type="text"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  className="w-full bg-[#080d19] border border-slate-700 text-white text-xs rounded-xl p-2.5 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  {isAr ? 'المحور الإنشائي / العنصر:' : 'Structural Grid / Axis:'}
                </label>
                <input
                  type="text"
                  value={axisGrid}
                  onChange={(e) => setAxisGrid(e.target.value)}
                  className="w-full bg-[#080d19] border border-slate-700 text-white text-xs rounded-xl p-2.5 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  {isAr ? 'الدور / المنسوب:' : 'Floor / Level:'}
                </label>
                <input
                  type="text"
                  value={floorLevel}
                  onChange={(e) => setFloorLevel(e.target.value)}
                  className="w-full bg-[#080d19] border border-slate-700 text-white text-xs rounded-xl p-2.5 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  {isAr ? 'القطاع والواجهة الميدانية:' : 'Sector / Facade Zone:'}
                </label>
                <input
                  type="text"
                  value={sectorZone}
                  onChange={(e) => setSectorZone(e.target.value)}
                  className="w-full bg-[#080d19] border border-slate-700 text-white text-xs rounded-xl p-2.5 focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 items-center">
              <span className="text-[11px] text-slate-400 font-bold">
                {isAr ? 'اختيار سريع للدور:' : 'Quick Floor:'}
              </span>
              {floorPresets.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setFloorLevel(lvl)}
                  className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold border border-slate-700 cursor-pointer"
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 bg-[#080d1a] border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              id="pin-modal-open-handoff"
              onClick={() => setIsHandoffOpen(true)}
              className="px-4 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-bold text-xs cursor-pointer"
            >
              {isAr ? 'تسليم مساحي (Survey Handoff)' : 'Open Survey Handoff'}
            </button>

            <button
              type="button"
              id="pin-modal-save-location"
              onClick={handleSave}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-black text-xs shadow-lg cursor-pointer"
            >
              {isAr ? 'حفظ وتثبيت الموقع' : 'Save Location'}
            </button>
          </div>
        </div>
      </div>

      <SurveyHandoffModal
        isOpen={isHandoffOpen}
        onClose={() => setIsHandoffOpen(false)}
        payload={{
          id: finding.id,
          recordType: 'finding',
          title: finding.title,
          projectName: projectName || finding.mapLocation?.projectName || (isAr ? 'المشروع الميداني النشط' : 'Active Project'),
          elementCategory: finding.mapLocation?.elementCategory || (isAr ? 'عنصر إنشائي' : 'Structural Element'),
          severity: finding.severity,
          sbcReference: finding.sbcCodeReference,
          locationName,
          latitude: lat,
          longitude: lng,
          gpsAccuracyMeters: gpsAccuracy,
          gridReference,
          capturedAt,
          axisGrid,
          floorLevel,
          correctiveAction: finding.rectificationPlan?.method,
        }}
      />
    </>
  );
};
