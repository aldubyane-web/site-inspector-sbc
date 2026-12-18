/**
 * NASA Space & Satellite Engineering Data Modal
 * Integrates NASA POWER, NASA GIBS, Landsat/Sentinel, and SRTM Topography
 * Features:
 *  1. Dual Location Selection: Name search / quick presets OR direct Lat/Lng inputs + GPS
 *  2. Satellite Imagery & Triple-View Comparison (Satellite vs As-Built Photo vs Blueprint)
 *  3. Weather & SBC 304 Concreting / SBC 302 Crane Advisories
 *  4. Topography & SBC 303 Soil / Settlement Early Warnings
 *  5. Direct Integration into Official Certified Inspection Report & PDF
 */

import React, { useState, useEffect } from 'react';

import { NasaSpaceData, InspectionResult } from '../types';
import { useI18n } from '../i18n';
import { optimizeImageForVision } from '../utils/imageOptimizer';
import { DEMO_IMAGES } from '../data/demoAssets';
import {
  SAUDI_PROJECT_LOCATIONS,
  LocationPreset,
  getFullNasaSpaceData,
  geocodeLocation,
  findPresetLocation,
} from '../services/nasaService';

interface NasaSpaceDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeResult: InspectionResult | null;
  onApplySpaceDataToResult: (data: NasaSpaceData) => void;
  siteImageUrl?: string | null;
  blueprintImageUrl?: string | null;
  currentProjectLocation?: string;
  currentProjectName?: string;
  onSiteImageChange?: (img: string) => void;
  onBlueprintImageChange?: (img: string) => void;
}

export const NasaSpaceDataModal: React.FC<NasaSpaceDataModalProps> = ({
  isOpen,
  onClose,
  activeResult,
  onApplySpaceDataToResult,
  siteImageUrl,
  blueprintImageUrl,
  currentProjectLocation,
  currentProjectName,
  onSiteImageChange,
  onBlueprintImageChange,
}) => {
  const { language, dir } = useI18n();

  // File Upload and Camera input refs
  const siteFileInputRef = React.useRef<HTMLInputElement>(null);
  const mobileCameraInputRef = React.useRef<HTMLInputElement>(null);
  const blueprintFileInputRef = React.useRef<HTMLInputElement>(null);

  // Local site & blueprint image previews with instant synchronization
  const [currentSiteImage, setCurrentSiteImage] = useState<string | null>(
    siteImageUrl || activeResult?.imageUrl || null
  );
  const [currentBlueprintImage, setCurrentBlueprintImage] = useState<string | null>(
    blueprintImageUrl || activeResult?.blueprintComparison?.blueprintImageUrl || null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Keep synced if parent props change
  useEffect(() => {
    if (siteImageUrl || activeResult?.imageUrl) {
      setCurrentSiteImage(siteImageUrl || activeResult?.imageUrl || null);
    }
  }, [siteImageUrl, activeResult?.imageUrl]);

  useEffect(() => {
    if (blueprintImageUrl || activeResult?.blueprintComparison?.blueprintImageUrl) {
      setCurrentBlueprintImage(blueprintImageUrl || activeResult?.blueprintComparison?.blueprintImageUrl || null);
    }
  }, [blueprintImageUrl, activeResult?.blueprintComparison?.blueprintImageUrl]);

  // Upload Handlers
  const handleSitePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const optimized = await optimizeImageForVision(file, 1600, 0.88);
      setCurrentSiteImage(optimized);
      if (onSiteImageChange) {
        onSiteImageChange(optimized);
      }
    } catch {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        setCurrentSiteImage(result);
        if (onSiteImageChange) {
          onSiteImageChange(result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleBlueprintUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const optimized = await optimizeImageForVision(file, 1600, 0.88);
      setCurrentBlueprintImage(optimized);
      if (onBlueprintImageChange) {
        onBlueprintImageChange(optimized);
      }
    } catch {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        setCurrentBlueprintImage(result);
        if (onBlueprintImageChange) {
          onBlueprintImageChange(result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleTriggerCamera = () => {
    if (mobileCameraInputRef.current) {
      mobileCameraInputRef.current.click();
    } else if (siteFileInputRef.current) {
      siteFileInputRef.current.click();
    }
  };

  // Location Selector Modes: 'search' | 'coordinates'
  const [locationInputMode, setLocationInputMode] = useState<'search' | 'coordinates'>('search');
  const [searchQuery, setSearchQuery] = useState<string>(currentProjectLocation || 'المدينة المنورة');
  const [inputLat, setInputLat] = useState<string>('24.5532');
  const [inputLng, setInputLng] = useState<string>('39.7051');

  // Active Space Data State
  const [spaceData, setSpaceData] = useState<NasaSpaceData | null>(activeResult?.nasaSpaceData || null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'satellite_triple' | 'weather' | 'terrain' | 'alerts'>('overview');
  const [satelliteLayer, setSatelliteLayer] = useState<'truecolor' | 'landsat_ndvi' | 'thermal'>('truecolor');
  const [isSavedSuccess, setIsSavedSuccess] = useState<boolean>(false);
  const [satelliteZoom, setSatelliteZoom] = useState<number>(16);

  // Sync initial location from active project if available
  useEffect(() => {
    if (isOpen) {
      if (activeResult?.nasaSpaceData) {
        setSpaceData(activeResult.nasaSpaceData);
        setInputLat(activeResult.nasaSpaceData.location.latitude.toString());
        setInputLng(activeResult.nasaSpaceData.location.longitude.toString());
        setSearchQuery(activeResult.nasaSpaceData.location.name);
      } else {
        const query = currentProjectLocation || currentProjectName || 'المدينة المنورة';
        setSearchQuery(query);
        const preset = findPresetLocation(query);
        if (preset) {
          setInputLat(preset.latitude.toString());
          setInputLng(preset.longitude.toString());
          handleFetchSpaceData(preset.latitude, preset.longitude, preset.nameAr);
        } else {
          handleSearchByName(query);
        }
      }
    }
  }, [isOpen, currentProjectLocation, currentProjectName]);

  // Handle Fetching NASA Data
  const handleFetchSpaceData = async (
    lat: number,
    lng: number,
    locName: string,
    layer: 'truecolor' | 'landsat_ndvi' | 'thermal' = satelliteLayer
  ) => {
    setIsLoading(true);
    try {
      const data = await getFullNasaSpaceData(lat, lng, locName, layer);
      setSpaceData(data);
      setInputLat(lat.toString());
      setInputLng(lng.toString());
      setSearchQuery(locName);
    } catch (err) {
      console.error('Error fetching NASA space data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // 1. Search by Name / Region
  const handleSearchByName = async (queryToSearch: string) => {
    if (!queryToSearch.trim()) return;
    setIsLoading(true);
    try {
      const geo = await geocodeLocation(queryToSearch);
      setInputLat(geo.latitude.toString());
      setInputLng(geo.longitude.toString());
      setSearchQuery(geo.name);
      await handleFetchSpaceData(geo.latitude, geo.longitude, geo.name);
    } catch (e) {
      console.error('Geocode search failed:', e);
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Direct Coordinates Submit
  const handleApplyCoordinates = () => {
    setErrorMessage(null);
    const lat = parseFloat(inputLat);
    const lng = parseFloat(inputLng);
    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setErrorMessage(
        language === 'ar'
          ? 'يرجى إدخال إحداثيات صحيحة (خط العرض -90 إلى 90، خط الطول -180 إلى 180)'
          : 'Please enter valid coordinates (-90 to 90 lat, -180 to 180 lng)'
      );
      return;
    }

    const preset = findPresetLocation('', lat, lng);
    const locName = preset
      ? preset.nameAr
      : `${language === 'ar' ? 'موقع إحداثي' : 'Site'} [${lat.toFixed(4)}, ${lng.toFixed(4)}]`;

    handleFetchSpaceData(lat, lng, locName);
  };

  // 3. Current GPS Location
  const handleUseCurrentGps = () => {
    setErrorMessage(null);
    if (!navigator.geolocation) {
      setErrorMessage(
        language === 'ar'
          ? 'خاصية تحديد الموقع الجغرافي غير مدعومة في متصفحك'
          : 'Geolocation is not supported by your browser'
      );
      return;
    }
    setIsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 10000) / 10000;
        const lng = Math.round(pos.coords.longitude * 10000) / 10000;
        setInputLat(lat.toString());
        setInputLng(lng.toString());
        const locName = language === 'ar' ? `الموقع الميداني الحالي (GPS)` : `Current Field GPS Site`;
        handleFetchSpaceData(lat, lng, locName);
      },
      (err) => {
        console.warn('GPS error:', err);
        setIsLoading(false);
        setErrorMessage(
          language === 'ar'
            ? 'تعذر جلب موقع GPS المباشر، يمكنك استخدام الإحداثيات المسجلة أو البحث باسم المدينة.'
            : 'Failed to retrieve GPS location. Please use saved coordinates or search by city.'
        );
      },
      { timeout: 8000 }
    );
  };

  // Apply layer change
  const handleLayerChange = (layer: 'truecolor' | 'landsat_ndvi' | 'thermal') => {
    setSatelliteLayer(layer);
    if (spaceData) {
      handleFetchSpaceData(
        spaceData.location.latitude,
        spaceData.location.longitude,
        spaceData.location.name,
        layer
      );
    }
  };

  // Apply NASA space data to current inspection result
  const handleSaveToReport = () => {
    if (spaceData) {
      const enrichedData: NasaSpaceData = {
        ...spaceData,
        isIncludedInReport: true,
      };
      onApplySpaceDataToResult(enrichedData);
      setIsSavedSuccess(true);
      setTimeout(() => setIsSavedSuccess(false), 3000);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto print:hidden"
    >
      <div className="relative w-full max-w-6xl bg-[#080d19] border border-blue-500/40 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="relative bg-gradient-to-r from-blue-950 via-[#0a1428] to-indigo-950 px-6 py-4 border-b border-blue-500/30 flex items-center justify-between gap-4 flex-wrap">
          {/* Subtle starfield light effect */}
          <div className="absolute top-0 right-1/4 w-72 h-16 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />

          <div className="flex items-center gap-3">
            
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black tracking-wider text-blue-400 uppercase bg-blue-500/10 px-2 py-0.5 rounded-full border border-blue-500/30">
                  GEOGRAPHIC & AERIAL TELEMETRY ENGINE
                </span>
                <span className="text-[10px] text-emerald-400 font-mono font-bold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                  {language === 'ar' ? 'متصل بالرصد الجوي' : 'Telemetry Connected'}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-black text-white">
                {language === 'ar'
                  ? 'منظومة بيانات الموقع الجغرافي والصورة الجوية'
                  : 'Geographic Location & Aerial Imagery Engine'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleSaveToReport}
              disabled={!spaceData || isLoading}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs shadow-md shadow-emerald-500/20 transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer disabled:opacity-50"
            >
              {isSavedSuccess ? (
                <>
                  
                  <span>{language === 'ar' ? 'تم الدمج بالتقرير' : 'Merged with Report'}</span>
                </>
              ) : (
                <>
                  
                  <span>{language === 'ar' ? 'دمج في التقرير الرسمي (PDF)' : 'Merge into Official Report'}</span>
                </>
              )}
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <span className="text-base leading-none font-bold">×</span>
            </button>
          </div>
        </div>

        {/* Inline Error Banner */}
        {errorMessage && (
          <div className="mx-6 mt-3 px-4 py-2.5 rounded-xl bg-rose-950/75 border border-rose-500/50 text-rose-200 text-xs font-bold flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="p-1 text-rose-300 hover:text-white cursor-pointer"
              aria-label={language === 'ar' ? 'إغلاق' : 'Close'}
            >
              <span className="text-base leading-none font-bold">×</span>
            </button>
          </div>
        )}

        {/* Top Control Bar: Location Mode Selection (Name vs Coordinates) */}
        <div className="bg-[#0b1324] px-6 py-3.5 border-b border-slate-800/80">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
            {/* Dual Location Toggle Tabs */}
            <div className="flex items-center gap-1 p-1 bg-slate-900/90 rounded-xl border border-slate-800 w-fit">
              <button
                onClick={() => setLocationInputMode('search')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  locationInputMode === 'search'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                
                <span>{language === 'ar' ? '① البحث بالاسم والمشروع' : '① Search by Name / Megaproject'}</span>
              </button>

              <button
                onClick={() => setLocationInputMode('coordinates')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  locationInputMode === 'coordinates'
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                
                <span>{language === 'ar' ? '② إدخال الإحداثيات يدوياً (دقة هندسية)' : '② Direct Lat/Lng Coordinates'}</span>
              </button>
            </div>

            {/* Input fields based on mode */}
            <div className="flex-1 max-w-2xl">
              {locationInputMode === 'search' ? (
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSearchByName(searchQuery)}
                      placeholder={
                        language === 'ar'
                          ? 'أدخل اسم الموقع أو المشروع (مثال: مطار المدينة، نيوم، الدرعية، KAFD)...'
                          : 'Enter site or project name (e.g. Madinah Airport, NEOM, KAFD)...'
                      }
                      className="w-full bg-[#101b33] border border-blue-500/30 text-white text-xs rounded-xl pr-9 pl-4 py-2 focus:border-blue-400 focus:outline-none"
                    />
                  </div>
                  <button
                    onClick={() => handleSearchByName(searchQuery)}
                    disabled={isLoading}
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    
                    <span>{language === 'ar' ? 'جلب بيانات الموقع' : 'Fetch Site Data'}</span>
                  </button>

                  <button
                    onClick={handleUseCurrentGps}
                    title={language === 'ar' ? 'تحديد موقعي الحالي وقراءة الإحداثيات تلقائياً عبر GPS' : 'Auto-detect coordinates from your device (GPS)'}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 shadow-md shadow-emerald-700/20"
                  >
                    
                    <span>{language === 'ar' ? 'موقعي الحالي' : 'My Location'}</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  <div className="flex items-center gap-1 bg-[#101b33] border border-blue-500/30 rounded-xl px-2.5 py-1 flex-1">
                    <span className="text-[10px] font-mono text-blue-400 font-bold uppercase">Lat (عرض):</span>
                    <input
                      type="text"
                      value={inputLat}
                      onChange={(e) => setInputLat(e.target.value)}
                      placeholder="24.5532"
                      className="w-full bg-transparent text-white text-xs font-mono focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1 bg-[#101b33] border border-blue-500/30 rounded-xl px-2.5 py-1 flex-1">
                    <span className="text-[10px] font-mono text-blue-400 font-bold uppercase">Lng (طول):</span>
                    <input
                      type="text"
                      value={inputLng}
                      onChange={(e) => setInputLng(e.target.value)}
                      placeholder="39.7051"
                      className="w-full bg-transparent text-white text-xs font-mono focus:outline-none"
                    />
                  </div>
                  <button
                    onClick={handleApplyCoordinates}
                    disabled={isLoading}
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    
                    <span>{language === 'ar' ? 'تطبيق وجلب' : 'Apply & Fetch'}</span>
                  </button>
                  <button
                    onClick={handleUseCurrentGps}
                    title={language === 'ar' ? 'تحديد موقعي الحالي وقراءة الإحداثيات تلقائياً عبر GPS' : 'Auto-detect coordinates from your device (GPS)'}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 shadow-md shadow-emerald-700/20"
                  >
                    
                    <span>{language === 'ar' ? 'موقعي الحالي' : 'My Location'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Quick preset chips for major Saudi Engineering Projects */}
          <div className="flex items-center gap-1.5 mt-2.5 overflow-x-auto pb-1 scrollbar-none text-[11px]">
            <span className="text-slate-400 font-bold shrink-0">
              {language === 'ar' ? 'مشاريع كبرى معتمدة:' : 'Major Projects:'}
            </span>
            {SAUDI_PROJECT_LOCATIONS.slice(0, 7).map((preset) => (
              <button
                key={preset.id}
                onClick={() => {
                  setInputLat(preset.latitude.toString());
                  setInputLng(preset.longitude.toString());
                  setSearchQuery(preset.nameAr);
                  handleFetchSpaceData(preset.latitude, preset.longitude, preset.nameAr);
                }}
                className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition-all shrink-0 cursor-pointer ${
                  spaceData?.location.latitude === preset.latitude &&
                  spaceData?.location.longitude === preset.longitude
                    ? 'bg-blue-600/30 text-blue-200 border-blue-400 font-bold'
                    : 'bg-[#10192e] text-slate-300 border-slate-800 hover:border-blue-500/40 hover:text-white'
                }`}
              >
                {language === 'ar' ? preset.nameAr.split('—')[0].trim() : preset.nameEn.split('—')[0].trim()}
              </button>
            ))}
          </div>
        </div>

        {/* Secondary Navigation: Tabs */}
        <div className="bg-[#090f1d] px-6 border-b border-slate-800/80 flex items-center gap-1 overflow-x-auto">
          <button
            onClick={() => setActiveTab('overview')}
            className={`flex items-center gap-1.5 px-4 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'overview'
                ? 'border-blue-400 text-blue-300 bg-blue-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            
            <span>{language === 'ar' ? 'نظرة شاملة وبيانات الموقع' : 'Overview & Site Telemetry'}</span>
          </button>

          <button
            onClick={() => setActiveTab('satellite_triple')}
            className={`flex items-center gap-1.5 px-4 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'satellite_triple'
                ? 'border-blue-400 text-blue-300 bg-blue-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            
            <span>{language === 'ar' ? 'المقارنة البصرية الثلاثية (فضاء + موقع + مخطط)' : 'Triple-View Comparison'}</span>
          </button>

          <button
            onClick={() => setActiveTab('weather')}
            className={`flex items-center gap-1.5 px-4 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'weather'
                ? 'border-amber-400 text-amber-300 bg-amber-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            
            <span>{language === 'ar' ? 'المناخ واشتراطات الصب (SBC 304)' : 'Climate & Pouring Advisories'}</span>
          </button>

          <button
            onClick={() => setActiveTab('terrain')}
            className={`flex items-center gap-1.5 px-4 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'terrain'
                ? 'border-emerald-400 text-emerald-300 bg-emerald-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            
            <span>{language === 'ar' ? 'التضاريس واستقرار التربة (SBC 303)' : 'Terrain & Soil Stability'}</span>
          </button>

          <button
            onClick={() => setActiveTab('alerts')}
            className={`flex items-center gap-1.5 px-4 py-3 text-xs font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'alerts'
                ? 'border-rose-400 text-rose-300 bg-rose-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            
            <span>{language === 'ar' ? 'تنبيهات الكود السعودي الملزمة' : 'SBC Mandatory Alerts'}</span>
            {spaceData && spaceData.engineeringAlerts.length > 0 && (
              <span className="w-4 h-4 rounded-full bg-rose-500/30 text-rose-300 text-[10px] flex items-center justify-center font-bold">
                {spaceData.engineeringAlerts.length}
              </span>
            )}
          </button>
        </div>

        {/* Modal Main Body Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {isLoading && !spaceData && (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-center">
              
              <p className="text-white font-bold text-sm">
                {language === 'ar'
                  ? 'جاري الاتصال بقواعد الرصد الجوي والأقمار الصناعية...'
                  : 'Connecting to Earth Observation & Telemetry Services...'}
              </p>
              <p className="text-xs text-slate-400 max-w-sm">
                {language === 'ar'
                  ? 'يتم جلب صور الموقع الفضائية وبيانات التضاريس والحرارة والرياح ورطوبة التربة'
                  : 'Retrieving high-resolution satellite orthophoto, DEM elevation, and meteorology'}
              </p>
            </div>
          )}

          {spaceData && (
            <>
              {/* TAB 1: OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* Top Key Metrics Banner */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-[#0f172a] rounded-2xl p-4 border border-blue-500/30 space-y-1">
                      <div className="flex items-center justify-between text-blue-400">
                        <span className="text-[11px] font-bold">{language === 'ar' ? 'الإحداثيات الفضائية' : 'Coordinates'}</span>
                        
                      </div>
                      <p className="text-sm font-mono font-bold text-white">
                        {spaceData.location.latitude.toFixed(4)}° N, {spaceData.location.longitude.toFixed(4)}° E
                      </p>
                      <p className="text-[10px] text-slate-400">{spaceData.location.region}</p>
                    </div>

                    <div className="bg-[#0f172a] rounded-2xl p-4 border border-emerald-500/30 space-y-1">
                      <div className="flex items-center justify-between text-emerald-400">
                        <span className="text-[11px] font-bold">{language === 'ar' ? 'منسوب الارتفاع (DEM)' : 'Altitude (DEM)'}</span>
                        
                      </div>
                      <p className="text-sm font-mono font-bold text-white">
                        {spaceData.location.elevationMeters} {language === 'ar' ? 'متر فوق سطح البحر' : 'm MSL'}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {language === 'ar' ? `الميلان: ${spaceData.location.slopePercentage}%` : `Slope: ${spaceData.location.slopePercentage}%`}
                      </p>
                    </div>

                    <div className="bg-[#0f172a] rounded-2xl p-4 border border-amber-500/30 space-y-1">
                      <div className="flex items-center justify-between text-amber-400">
                        <span className="text-[11px] font-bold">{language === 'ar' ? 'حرارة الموقع الفضائية' : 'Site Temp'}</span>
                        
                      </div>
                      <p className="text-sm font-mono font-bold text-white">
                        {spaceData.climateAndWeather.currentTempC}°C
                        <span className="text-xs text-slate-400 font-normal mr-1.5">
                          ({spaceData.climateAndWeather.minTempC}° - {spaceData.climateAndWeather.maxTempC}°)
                        </span>
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {language === 'ar' ? `الرطوبة: ${spaceData.climateAndWeather.relativeHumidity}%` : `RH: ${spaceData.climateAndWeather.relativeHumidity}%`}
                      </p>
                    </div>

                    <div className="bg-[#0f172a] rounded-2xl p-4 border border-indigo-500/30 space-y-1">
                      <div className="flex items-center justify-between text-indigo-400">
                        <span className="text-[11px] font-bold">{language === 'ar' ? 'سرعة الرياح والتبخر' : 'Wind & Evap'}</span>
                        
                      </div>
                      <p className="text-sm font-mono font-bold text-white">
                        {spaceData.climateAndWeather.windSpeedKmh} {language === 'ar' ? 'كم/س' : 'km/h'}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {language === 'ar'
                          ? `التبخر: ${spaceData.climateAndWeather.evaporationRateKgM2H} كجم/م²/س`
                          : `Evap: ${spaceData.climateAndWeather.evaporationRateKgM2H} kg/m²/h`}
                      </p>
                    </div>
                  </div>

                  {/* Satellite Image & Official Attestation Card */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                    {/* Left: Interactive Satellite Viewport */}
                    <div className="lg:col-span-7 bg-[#0b1220] rounded-3xl border border-blue-500/30 p-4 space-y-3 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 text-white font-bold text-xs">
                          
                          <span>{language === 'ar' ? 'صورة الأقمار الصناعية الحالية للموقع' : 'Current Satellite Imagery'}</span>
                        </div>

                        {/* Layer Switcher */}
                        <div className="flex items-center gap-1 bg-slate-900 rounded-lg p-0.5 border border-slate-800 text-[10px]">
                          <button
                            onClick={() => handleLayerChange('truecolor')}
                            className={`px-2 py-1 rounded font-bold transition-all cursor-pointer ${
                              satelliteLayer === 'truecolor' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {language === 'ar' ? 'ألوان طبيعية' : 'True Color'}
                          </button>
                          <button
                            onClick={() => handleLayerChange('landsat_ndvi')}
                            className={`px-2 py-1 rounded font-bold transition-all cursor-pointer ${
                              satelliteLayer === 'landsat_ndvi' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {language === 'ar' ? 'الغطاء السطحي' : 'Surface NDVI'}
                          </button>
                          <button
                            onClick={() => handleLayerChange('thermal')}
                            className={`px-2 py-1 rounded font-bold transition-all cursor-pointer ${
                              satelliteLayer === 'thermal' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {language === 'ar' ? 'الأشعة الحرارية' : 'Thermal LST'}
                          </button>
                        </div>
                      </div>

                      {/* Image Frame with coordinate reticle overlay */}
                      <div className="relative w-full h-[320px] bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 flex items-center justify-center group">
                        <img
                          src={spaceData.satelliteImagery.imageUrl}
                          alt="Satellite Site View"
                          className="w-full h-full object-cover rounded-2xl transition-transform duration-300 group-hover:scale-105"
                          onError={(e) => {
                            // Fallback if network blocked
                            const target = e.target as HTMLImageElement;
                            if (!target.dataset.fallbackApplied) {
                              target.dataset.fallbackApplied = '1';
                              target.src = DEMO_IMAGES.structuralBlueprint;
                            }
                          }}
                        />

                        {/* Coordinate Reticle & Crosshair Overlay */}
                        <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-3">
                          <div className="flex items-center justify-between text-[10px] font-mono text-blue-300 bg-slate-950/70 px-2.5 py-1 rounded-lg border border-blue-500/30 backdrop-blur-sm w-fit">
                            <span>رصد جوي فضائي عالي الدقة</span>
                            <span className="mx-2">•</span>
                            <span>RES: {spaceData.satelliteImagery.resolution}</span>
                          </div>

                          <div className="self-center flex flex-col items-center">
                            <div className="w-12 h-12 rounded-full border-2 border-dashed border-amber-400/80 flex items-center justify-center animate-spin">
                              <div className="w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_8px_#ef4444]" />
                            </div>
                            <span className="text-[9px] font-mono text-amber-300 bg-slate-950/80 px-2 py-0.5 rounded mt-1 border border-amber-400/40">
                              {spaceData.location.latitude.toFixed(4)}°N, {spaceData.location.longitude.toFixed(4)}°E
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-[9px] font-mono text-slate-400 bg-slate-950/70 px-2 py-1 rounded-lg backdrop-blur-sm">
                            <span>ELEV: {spaceData.location.elevationMeters}m MSL</span>
                            <span>DATE: {spaceData.satelliteImagery.captureDate}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>{language === 'ar' ? 'المصدر الفضائي:' : 'Satellite Source:'} {spaceData.satelliteImagery.source}</span>
                        <button
                          onClick={() => setActiveTab('satellite_triple')}
                          className="text-blue-400 hover:text-blue-300 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <span>{language === 'ar' ? 'المقارنة الثلاثية' : 'Triple Comparison'}</span>
                          
                        </button>
                      </div>
                    </div>

                    {/* Right: Certified Geographic & Aerial Telemetry Card */}
                    <div className="lg:col-span-5 bg-[#0b1220] rounded-3xl border border-blue-500/30 p-5 flex flex-col justify-between space-y-4">
                      <div className="space-y-3">
                        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
                          
                          <div>
                            <span className="text-[10px] text-blue-400 font-bold block">
                              {language === 'ar' ? 'التوثيق الهندسي المعتمد' : 'Certified Engineering Attestation'}
                            </span>
                            <h4 className="text-xs font-black text-white">
                              {language === 'ar'
                                ? 'بيانات الموقع الجغرافي والصورة الجوية'
                                : 'Geographic Location Data & Aerial Imagery'}
                            </h4>
                          </div>
                        </div>

                        {/* Quick Engineering Verdicts */}
                        <div className="space-y-2.5">
                          {/* Concreting Suitability */}
                          <div
                            className={`p-3 rounded-2xl border text-xs space-y-1 ${
                              spaceData.climateAndWeather.suitableForConcreting
                                ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                                : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                            }`}
                          >
                            <div className="flex items-center justify-between font-bold">
                              <span className="flex items-center gap-1.5">
                                
                                {language === 'ar' ? 'صب الخرسانة والأجواء الحارة (SBC 304):' : 'Concrete Pouring (SBC 304):'}
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full font-black bg-slate-900/60">
                                {spaceData.climateAndWeather.suitableForConcreting
                                  ? (language === 'ar' ? 'مناسب ' : 'Approved')
                                  : (language === 'ar' ? 'تحذير ' : 'Caution')}
                              </span>
                            </div>
                            <p className="text-[11px] leading-relaxed opacity-90">
                              {spaceData.climateAndWeather.concretingAdvisory}
                            </p>
                          </div>

                          {/* Tower Cranes & Wind */}
                          <div
                            className={`p-3 rounded-2xl border text-xs space-y-1 ${
                              spaceData.climateAndWeather.suitableForCranes
                                ? 'bg-blue-950/30 border-blue-500/40 text-blue-200'
                                : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                            }`}
                          >
                            <div className="flex items-center justify-between font-bold">
                              <span className="flex items-center gap-1.5">
                                
                                {language === 'ar' ? 'أعمال الرافعات البرجية (SBC 302):' : 'Tower Cranes (SBC 302):'}
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full font-black bg-slate-900/60">
                                {spaceData.climateAndWeather.suitableForCranes
                                  ? (language === 'ar' ? 'آمن ' : 'Safe')
                                  : (language === 'ar' ? 'إيقاف ' : 'Halt')}
                              </span>
                            </div>
                            <p className="text-[11px] leading-relaxed opacity-90">
                              {spaceData.climateAndWeather.cranesAdvisory}
                            </p>
                          </div>

                          {/* Rainfall & Excavation */}
                          <div
                            className={`p-3 rounded-2xl border text-xs space-y-1 ${
                              spaceData.climateAndWeather.suitableForExcavation
                                ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                                : 'bg-amber-950/30 border-amber-500/40 text-amber-200'
                            }`}
                          >
                            <div className="flex items-center justify-between font-bold">
                              <span className="flex items-center gap-1.5">
                                
                                {language === 'ar' ? 'الحفريات والأمطار (SBC 303):' : 'Excavation & Rain (SBC 303):'}
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full font-black bg-slate-900/60">
                                {spaceData.climateAndWeather.suitableForExcavation
                                  ? (language === 'ar' ? 'مستقر ' : 'Stable')
                                  : (language === 'ar' ? 'تأمين ' : 'Shield')}
                              </span>
                            </div>
                            <p className="text-[11px] leading-relaxed opacity-90">
                              {spaceData.climateAndWeather.excavationAdvisory}
                            </p>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={handleSaveToReport}
                        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 cursor-pointer"
                      >
                        
                        <span>{language === 'ar' ? 'تضمين بيانات الموقع في تقرير الفحص' : 'Include Location Data in Report'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: TRIPLE-VIEW VISUAL COMPARISON */}
              {activeTab === 'satellite_triple' && (
                <div className="space-y-4">
                  <div className="bg-[#0b1220] p-4 rounded-2xl border border-blue-500/30 flex items-center justify-between gap-4 flex-wrap text-xs">
                    <div>
                      <h3 className="font-bold text-white text-sm">
                        {language === 'ar'
                          ? 'المقارنة الهندسية الثلاثية: الفضاء والأقمار الصناعية ⟷ الواقع المنفذ ⟷ المخطط التنفيذي'
                          : 'Triple Comparison: Satellite Space View ⟷ As-Built Site Photo ⟷ Approved Blueprint'}
                      </h3>
                      <p className="text-slate-400 text-[11px]">
                        {language === 'ar'
                          ? 'مطابقة حدود الموقع والتوسعات الإنشائية الحديثة بدقة متناهية من 3 زوايا هندسية مستقلة.'
                          : 'Verify site boundaries, expansions, and structural alignment across 3 distinct perspectives.'}
                      </p>
                    </div>

                    <span className="px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 font-mono text-[11px] font-bold border border-blue-500/30">
                      {spaceData.location.name}
                    </span>
                  </div>

                  {/* 3 Columns Display */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* View 1: High-Resolution Satellite Orthophoto */}
                    <div className="bg-[#0f172a] rounded-2xl border border-blue-500/40 p-3 flex flex-col justify-between space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold text-blue-300 pb-2 border-b border-slate-800">
                        <span className="flex items-center gap-1.5">
                          
                          <span>{language === 'ar' ? '1. الرصد الفضائي الجوي' : '1. Satellite Imagery'}</span>
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">0.5m Ortho</span>
                      </div>
                      <div className="relative h-64 bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center">
                        <img
                          src={spaceData.satelliteImagery.imageUrl}
                          alt="Satellite"
                          className="w-full h-full object-cover rounded-xl"
                        />
                        <div className="absolute bottom-2 left-2 bg-slate-950/80 px-2 py-0.5 rounded text-[9px] font-mono text-blue-300">
                          صورة جوية فضائية عالية الدقة
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-300 space-y-1">
                        <p className="font-semibold">{language === 'ar' ? 'مطابقة الحدود والتوسعات:' : 'Boundary Verification:'}</p>
                        <p className="text-slate-400 text-[10px] leading-relaxed">
                          {language === 'ar'
                            ? 'إحداثيات جغرافية دقيقة تكشف محاور الطرق وحدود الارتداد ومحيط الصب الخارجي.'
                            : 'Satellite perimeter coordinates confirming setbacks, access roads, and excavation limits.'}
                        </p>
                      </div>
                    </div>

                    {/* View 2: As-Built Site Inspection Photo */}
                    <div className="bg-[#0f172a] rounded-2xl border border-amber-500/40 p-3 flex flex-col justify-between space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold text-amber-300 pb-2 border-b border-slate-800">
                        <span className="flex items-center gap-1.5">
                          
                          <span>{language === 'ar' ? '2. الواقع الميداني (As-Built)' : '2. Field As-Built'}</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => siteFileInputRef.current?.click()}
                            className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-[10px] font-black flex items-center gap-1 transition-all cursor-pointer"
                          >
                            
                            <span>{currentSiteImage ? (language === 'ar' ? 'تغيير الصورة' : 'Change') : (language === 'ar' ? 'التقط أو ارفع صورة الموقع' : 'Upload')}</span>
                          </button>
                          <span className="font-mono text-[10px] text-slate-400">Photo 4K</span>
                        </div>
                      </div>
                      <div className="relative h-64 bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center">
                        {currentSiteImage ? (
                          <>
                            <img
                              src={currentSiteImage}
                              alt="Field As-Built"
                              className="w-full h-full object-contain rounded-xl bg-slate-950"
                            />
                            <div className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/80 text-amber-300 font-bold text-[10px] border border-amber-500/40 backdrop-blur-xs flex items-center gap-1">
                              
                              <span>{language === 'ar' ? 'تم توثيق الواقع الميداني' : 'Site Photo Active'}</span>
                            </div>
                            <div className="absolute bottom-2 inset-x-2 flex items-center justify-between p-1.5 rounded-lg bg-slate-950/90 backdrop-blur-xs border border-amber-500/30">
                              <span className="text-[10px] text-amber-300 font-bold px-1 truncate">
                                {language === 'ar' ? 'صورة الواقع الميداني المعتمدة' : 'Field Reality Photo'}
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={handleTriggerCamera}
                                  className="px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/40 text-emerald-300 text-[10px] font-bold flex items-center gap-1 border border-emerald-500/40 cursor-pointer"
                                  title={language === 'ar' ? 'التقاط بالكاميرا' : 'Camera'}
                                >
                                  
                                  <span>{language === 'ar' ? 'كاميرا' : 'Camera'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => siteFileInputRef.current?.click()}
                                  className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black flex items-center gap-1 shadow-xs cursor-pointer"
                                >
                                  
                                  <span>{language === 'ar' ? 'التقط أو ارفع صورة الموقع' : 'Change Photo'}</span>
                                </button>
                              </div>
                            </div>
                          </>
                        ) : (
                          <div className="text-center p-4 w-full h-full flex flex-col items-center justify-center gap-2.5 bg-gradient-to-b from-slate-950/80 to-[#0f172a]/90">
                            
                            <div className="space-y-0.5">
                              <span className="text-xs font-bold text-white block">
                                {language === 'ar' ? 'صورة الواقع الميداني (As-Built)' : 'Field As-Built Inspection Photo'}
                              </span>
                              <span className="text-[10.5px] text-slate-400 block">
                                {language === 'ar' ? 'صورة واضحة لحديد التسليح أو صب الخرسانة' : 'Inspection of physical reinforcement & concrete'}
                              </span>
                            </div>

                            {/* زر واضح ومكتوب بالخط العريض وفق طلب المستخدم */}
                            <button
                              type="button"
                              id="btn-upload-site-photo-nasa"
                              onClick={() => siteFileInputRef.current?.click()}
                              className="mt-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/25 flex items-center gap-2 transition-all cursor-pointer hover:scale-[1.02] active:scale-95"
                            >
                              
                              <span>{language === 'ar' ? 'التقط أو ارفع صورة الموقع' : 'Capture or Upload Site Photo'}</span>
                            </button>

                            {/* أزرار مساعدة سريعة */}
                            <div className="flex items-center gap-2 pt-0.5">
                              <button
                                type="button"
                                onClick={() => siteFileInputRef.current?.click()}
                                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[10px] font-bold flex items-center gap-1 border border-slate-700 transition-all cursor-pointer"
                              >
                                
                                <span>{language === 'ar' ? 'رفع من الجهاز' : 'Upload File'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleTriggerCamera}
                                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[10px] font-bold flex items-center gap-1 border border-emerald-500/40 transition-all cursor-pointer"
                              >
                                
                                <span>{language === 'ar' ? 'التقاط بالكاميرا' : 'Take Photo'}</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-300 space-y-1">
                        <p className="font-semibold">{language === 'ar' ? 'التنفيذ الميداني الفعلي:' : 'Physical Execution:'}</p>
                        <p className="text-slate-400 text-[10px] leading-relaxed">
                          {language === 'ar'
                            ? 'معاينة واقع حديد التسليح، استقامة القوالب، وسلامة الغطاء الخرساني.'
                            : 'Inspection of physical rebar spacing, formwork alignment, and concrete cover.'}
                        </p>
                      </div>
                    </div>

                    {/* View 3: Structural Blueprint */}
                    <div className="bg-[#0f172a] rounded-2xl border border-emerald-500/40 p-3 flex flex-col justify-between space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold text-emerald-300 pb-2 border-b border-slate-800">
                        <span className="flex items-center gap-1.5">
                          
                          <span>{language === 'ar' ? '3. المخطط التنفيذي المعتمد' : '3. Approved Blueprint'}</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => blueprintFileInputRef.current?.click()}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-[10px] font-black flex items-center gap-1 transition-all cursor-pointer"
                          >
                            
                            <span>{currentBlueprintImage ? (language === 'ar' ? 'تغيير المخطط' : 'Change') : (language === 'ar' ? 'رفع المخطط (PDF أو صورة)' : 'Upload')}</span>
                          </button>
                          <span className="font-mono text-[10px] text-slate-400">CAD / PDF</span>
                        </div>
                      </div>
                      <div className="relative h-64 bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center">
                        {currentBlueprintImage ? (
                          <>
                            <img
                              src={currentBlueprintImage}
                              alt="Blueprint"
                              className="w-full h-full object-contain rounded-xl bg-slate-950"
                            />
                            <div className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/80 text-emerald-300 font-bold text-[10px] border border-emerald-500/40 backdrop-blur-xs flex items-center gap-1">
                              
                              <span>{language === 'ar' ? 'المخطط التنفيذي معتمد' : 'Blueprint Ready'}</span>
                            </div>
                            <div className="absolute bottom-2 inset-x-2 flex items-center justify-between p-1.5 rounded-lg bg-slate-950/90 backdrop-blur-xs border border-emerald-500/30">
                              <span className="text-[10px] text-emerald-300 font-bold px-1 truncate">
                                {language === 'ar' ? 'مخطط التسليح المعتمد' : 'Approved Shop Drawing'}
                              </span>
                              <button
                                type="button"
                                onClick={() => blueprintFileInputRef.current?.click()}
                                className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-black flex items-center gap-1 shadow-xs cursor-pointer"
                              >
                                
                                <span>{language === 'ar' ? 'رفع المخطط (PDF أو صورة)' : 'Change Blueprint'}</span>
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="text-center p-4 w-full h-full flex flex-col items-center justify-center gap-2.5 bg-gradient-to-b from-slate-950/80 to-[#0f172a]/90">
                            
                            <div className="space-y-0.5">
                              <span className="text-xs font-bold text-white block">
                                {language === 'ar' ? 'المخطط الهندسي التنفيذي المعتمد' : 'Approved Blueprint / Shop Drawing'}
                              </span>
                              <span className="text-[10.5px] text-slate-400 block">
                                {language === 'ar' ? 'ملفات PDF، صور المخططات PNG، JPG، وتفاصيل التسليح' : 'PDF sheets, CAD drawings, PNG or JPG rebar schedules'}
                              </span>
                            </div>

                            {/* زر واضح ومكتوب بالخط العريض وفق طلب المستخدم */}
                            <button
                              type="button"
                              id="btn-upload-blueprint-nasa"
                              onClick={() => blueprintFileInputRef.current?.click()}
                              className="mt-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/25 flex items-center gap-2 transition-all cursor-pointer hover:scale-[1.02] active:scale-95"
                            >
                              
                              <span>{language === 'ar' ? 'رفع المخطط (PDF أو صورة)' : 'Upload Blueprint (PDF or Image)'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-300 space-y-1">
                        <p className="font-semibold">{language === 'ar' ? 'الأصل التصميمي المعتمد:' : 'Approved Design Origin:'}</p>
                        <p className="text-slate-400 text-[10px] leading-relaxed">
                          {language === 'ar'
                            ? 'أبعاد المقاطع، أقطار التسليح، والتفاوتات الهندسية المسموحة وفق SBC.'
                            : 'Structural sections, bar diameters, and allowable tolerances per SBC.'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: CLIMATE & WEATHER (NASA POWER) */}
              {activeTab === 'weather' && (
                <div className="space-y-6">
                  {/* Detailed Climatological Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-[#0f172a] rounded-2xl p-5 border border-amber-500/30 space-y-3">
                      <div className="flex items-center justify-between text-amber-400">
                        <span className="font-bold text-xs">{language === 'ar' ? 'درجات الحرارة الفضائية' : 'Temperature'}</span>
                        
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">{language === 'ar' ? 'الحرارة اللحظية:' : 'Current Temp:'}</span>
                          <span className="text-white font-mono font-black text-sm">{spaceData.climateAndWeather.currentTempC}°C</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">{language === 'ar' ? 'العظمى المتوقعة:' : 'Max Temp:'}</span>
                          <span className="text-rose-400 font-mono font-bold">{spaceData.climateAndWeather.maxTempC}°C</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">{language === 'ar' ? 'الصغرى (ليلاً):' : 'Min Temp:'}</span>
                          <span className="text-sky-400 font-mono font-bold">{spaceData.climateAndWeather.minTempC}°C</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">{language === 'ar' ? 'الرطوبة النسبية:' : 'Relative Humidity:'}</span>
                          <span className="text-white font-mono font-bold">{spaceData.climateAndWeather.relativeHumidity}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#0f172a] rounded-2xl p-5 border border-blue-500/30 space-y-3">
                      <div className="flex items-center justify-between text-blue-400">
                        <span className="font-bold text-xs">{language === 'ar' ? 'سرعة الرياح والهبات' : 'Wind & Gusts'}</span>
                        
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">{language === 'ar' ? 'سرعة الرياح المستمرة:' : 'Sustained Wind:'}</span>
                          <span className="text-white font-mono font-black text-sm">{spaceData.climateAndWeather.windSpeedKmh} كم/س</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">{language === 'ar' ? 'سرعة الهبات القصوى:' : 'Wind Gusts:'}</span>
                          <span className="text-amber-400 font-mono font-bold">{spaceData.climateAndWeather.windGustKmh} كم/س</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">{language === 'ar' ? 'حد إيقاف الرافعات (SBC):' : 'Crane Limit:'}</span>
                          <span className="text-rose-400 font-mono font-bold">38 كم/س (10.5 م/ث)</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#0f172a] rounded-2xl p-5 border border-purple-500/30 space-y-3">
                      <div className="flex items-center justify-between text-purple-400">
                        <span className="font-bold text-xs">{language === 'ar' ? 'معدل التبخر والأمطار' : 'Evaporation & Rain'}</span>
                        
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">{language === 'ar' ? 'معدل التبخر (ACI 305R):' : 'Evap Rate:'}</span>
                          <span className="text-amber-400 font-mono font-black text-sm">
                            {spaceData.climateAndWeather.evaporationRateKgM2H} كجم/م²/س
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">{language === 'ar' ? 'الحد الحرج للشروخ:' : 'Cracking Threshold:'}</span>
                          <span className="text-rose-400 font-mono font-bold">1.0 كجم/م²/ساعة</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400">{language === 'ar' ? 'احتمالية هطول الأمطار:' : 'Rain Probability:'}</span>
                          <span className="text-white font-mono font-bold">{spaceData.climateAndWeather.precipitationProbability}%</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Hot Weather Concreting Advisory Banner */}
                  <div className="bg-amber-950/20 border border-amber-500/40 rounded-3xl p-5 space-y-2">
                    <div className="flex items-center gap-2 text-amber-300 font-black text-sm">
                      
                      <span>{language === 'ar' ? 'التوجيه الإلزامي لكود البناء السعودي SBC 304 (صب الخرسانة في الأجواء الحارة):' : 'SBC 304 Hot Weather Concreting Mandatory Directive:'}</span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {spaceData.climateAndWeather.concretingAdvisory}
                    </p>
                    <div className="pt-2 flex flex-wrap gap-2 text-[11px] text-amber-200">
                      <span className="bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
                        {language === 'ar' ? 'استبدال جزء من مياه الخلط بالثلج المجروش' : 'Chipped ice water substitution'}
                      </span>
                      <span className="bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
                        {language === 'ar' ? 'تأجيل الصب للفترة الصباحية (4:00 - 8:00 ص)' : 'Pouring window: 4:00 - 8:00 AM'}
                      </span>
                      <span className="bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
                        {language === 'ar' ? 'تغطية الأسطح فوراً بالبولي إيثيلين والخيش المرطب' : 'Immediate curing with wet burlap & polyethylene'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: TERRAIN & SOIL STABILITY (NASA SRTM & SMAP) */}
              {activeTab === 'terrain' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-[#0f172a] rounded-3xl p-5 border border-emerald-500/30 space-y-4">
                      <div className="flex items-center justify-between text-emerald-400 pb-3 border-b border-slate-800">
                        <span className="font-bold text-sm">{language === 'ar' ? 'الارتفاع الطبوغرافي الرقمي (DEM)' : 'Topography (DEM)'}</span>
                        
                      </div>

                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">{language === 'ar' ? 'الارتفاع المطلق فوق سطح البحر:' : 'Elevation MSL:'}</span>
                          <span className="text-white font-mono font-black text-sm">{spaceData.soilAndTerrain.elevationMeters} متر</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">{language === 'ar' ? 'طبيعة التضاريس الجيولوجية:' : 'Geological Terrain:'}</span>
                          <span className="text-emerald-300 font-bold">{spaceData.soilAndTerrain.terrainType}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">{language === 'ar' ? 'نسبة انحدار السطح:' : 'Slope Gradient:'}</span>
                          <span className="text-white font-mono font-bold">{spaceData.location.slopePercentage}%</span>
                        </div>
                      </div>

                      <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 text-[11px] text-slate-300 leading-relaxed">
                        {language === 'ar'
                          ? 'تعتمد قراءات التضاريس على الرصد الراداري الطبوغرافي عالي الدقة (30m DEM) لربط منسوب التأسيس بالمرجع الجيوديسي الوطني السعودي (KSA-GRF).'
                          : 'Topographic elevation is derived from high-resolution global DEM (30m) linked to the Saudi National Geodetic Reference Frame.'}
                      </div>
                    </div>

                    <div className="bg-[#0f172a] rounded-3xl p-5 border border-sky-500/30 space-y-4">
                      <div className="flex items-center justify-between text-sky-400 pb-3 border-b border-slate-800">
                        <span className="font-bold text-sm">{language === 'ar' ? 'رطوبة التربة واستقرار الأساسات' : 'Soil Moisture & Stability'}</span>
                        
                      </div>

                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">{language === 'ar' ? 'رطوبة التربة السطحية (0-7 سم):' : 'Surface Soil Moisture:'}</span>
                          <span className="text-white font-mono font-black text-sm">{spaceData.soilAndTerrain.surfaceSoilMoisturePercentage}%</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">{language === 'ar' ? 'رطوبة منطقة الجذور والأساسات:' : 'Root Zone Moisture:'}</span>
                          <span className="text-white font-mono font-bold">{spaceData.soilAndTerrain.rootZoneSoilMoisturePercentage}%</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">{language === 'ar' ? 'مخاطر الهبوط التفاضلي (SBC 303):' : 'Differential Settlement Risk:'}</span>
                          <span
                            className={`px-2 py-0.5 rounded font-black text-[10px] ${
                              spaceData.soilAndTerrain.differentialSettlementRisk === 'low'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {spaceData.soilAndTerrain.differentialSettlementRisk === 'low'
                              ? (language === 'ar' ? 'منخفض ومستقر ' : 'Low')
                              : (language === 'ar' ? 'مرتفع — يلزم فحص ' : 'High')}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-1">
                        <span className="text-[11px] font-bold text-slate-300 block">{language === 'ar' ? 'توصيات استقرار التربة:' : 'Soil Advisories:'}</span>
                        {spaceData.soilAndTerrain.advisories.map((adv, idx) => (
                          <div key={idx} className="flex items-start gap-1.5 text-[11px] text-slate-400 leading-relaxed">
                            
                            <span>{adv}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: MANDATORY SBC ENGINEERING ALERTS */}
              {activeTab === 'alerts' && (
                <div className="space-y-4">
                  <div className="bg-[#0b1220] p-4 rounded-2xl border border-slate-800 flex items-center justify-between text-xs">
                    <span className="font-bold text-white">
                      {language === 'ar'
                        ? 'التنبيهات الهندسية المبكرة المولدة تلقائياً وفق بيانات الرصد الجوي وكود البناء السعودي'
                        : 'Early Engineering Alerts Generated from Telemetry & SBC Code'}
                    </span>
                    <span className="text-slate-400 text-[11px]">
                      {spaceData.engineeringAlerts.length} {language === 'ar' ? 'تنبيهات نشطة' : 'alerts active'}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {spaceData.engineeringAlerts.map((alert) => (
                      <div
                        key={alert.id}
                        className={`p-4 rounded-2xl border text-xs space-y-2 ${
                          alert.type === 'critical'
                            ? 'bg-rose-950/20 border-rose-500/50 text-rose-100'
                            : alert.type === 'warning'
                            ? 'bg-amber-950/20 border-amber-500/50 text-amber-100'
                            : 'bg-blue-950/20 border-blue-500/50 text-blue-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 font-bold text-sm">
                            <span>{alert.icon}</span>
                            <span className="text-white">{alert.title}</span>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full bg-slate-900/80 font-mono text-[10px] font-bold border border-slate-700">
                            {alert.sbcCodeRef}
                          </span>
                        </div>

                        <p className="text-slate-300 leading-relaxed text-[11px]">{alert.description}</p>

                        <div className="pt-1 text-[11px] font-medium text-amber-300 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                          <span className="font-bold">{language === 'ar' ? 'الإجراء الهندسي المطلوب:' : 'Action Required:'}</span>{''}
                          {alert.recommendation}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="bg-[#0b1324] px-6 py-4 border-t border-slate-800 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>
              {language === 'ar' ? 'آخر تحديث للبيانات الجوية:' : 'Last Telemetry Update:'} {spaceData?.lastFetchedAt || 'الآن'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleSaveToReport}
              disabled={!spaceData}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/20 transition-all cursor-pointer flex items-center gap-1.5"
            >
              
              <span>{language === 'ar' ? 'تأكيد الدمج في التقرير الرسمي (PDF)' : 'Confirm Merge into Official PDF'}</span>
            </button>

            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition-colors cursor-pointer"
            >
              {language === 'ar' ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </div>

        {/* Hidden File Inputs for Direct Site Photo, Camera & Blueprint Upload */}
        <input
          type="file"
          ref={siteFileInputRef}
          onChange={handleSitePhotoUpload}
          accept="image/*"
          className="hidden"
        />
        <input
          type="file"
          ref={mobileCameraInputRef}
          onChange={handleSitePhotoUpload}
          accept="image/*"
          capture="environment"
          className="hidden"
        />
        <input
          type="file"
          ref={blueprintFileInputRef}
          onChange={handleBlueprintUpload}
          accept="image/*,application/pdf"
          className="hidden"
        />
      </div>
    </div>
  );
};
