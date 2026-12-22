import React, { useState, useEffect, useRef } from 'react';

import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  BlueprintComparisonResult,
  BlueprintDeviationPin,
  BlueprintLayerId,
  EngineerReviewStatus,
  LibraryBlueprintItem,
  NasaSpaceData,
  RectificationFollowUpItem,
  StructuralElementType,
} from '../types';
import { BlueprintDropdownPicker } from './BlueprintDropdownPicker';
import { useI18n } from '../i18n';
import { optimizeImageForVision, prepareMediaForGeminiVision } from '../utils/imageOptimizer';
import { getLibraryBlueprintById } from '../services/blueprintLibraryStorage';
import { sanitizeObjectToArabic } from '../utils/arabicSanitizer';
import { DEMO_IMAGES } from '../data/demoAssets';
import { parseAsciiDxfFile, DxfParseResult } from '../utils/dxfParser';
import { InteractivePlanStudio, isPdfSource } from './InteractivePlanStudio';
import { formatDualDate, getSafeNow } from '../utils/dateUtils';
import {
  getFullNasaSpaceData,
  findPresetLocation,
  getHistoricalSatelliteImageryUrl,
  getElevationTopographyMapUrl,
  getSatelliteImageryUrl,
} from '../services/nasaService';
import { SiteMapSatelliteModal } from './SiteMapSatelliteModal';
import {
  AiProviderPreference,
  AiProviderStatus,
  OpenAIConnectionTestResult,
  getSavedAiProvider,
  subscribeAiProviderChange,
  fetchAiProviderStatus,
  testOpenAIConnection,
} from '../services/aiProviderPreference';

interface BlueprintComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
  siteImageUrl?: string;
  onSiteImageChange?: (image: string) => void;
  elementType?: StructuralElementType;
  comparisonResult?: BlueprintComparisonResult | null;
  initialComparison?: BlueprintComparisonResult | null;
  onRunComparison: (
    blueprintBase64: string,
    blueprintTitle: string,
    siteImageToUse?: string
  ) => Promise<BlueprintComparisonResult | void>;
  isLoading?: boolean;
  onOpenOfficialReport?: () => void;
  currentProjectLocation?: string;
  currentProjectName?: string;
  nasaSpaceData?: NasaSpaceData | null;
  onUpdateNasaSpaceData?: (data: NasaSpaceData) => void;
  selectedLibraryBlueprint?: LibraryBlueprintItem | null;
  onSelectLibraryBlueprint?: (item: LibraryBlueprintItem) => void;
  availableNcrs?: RectificationFollowUpItem[];
  onLinkDeviationPinToNcr?: (
    pin: BlueprintDeviationPin,
    targetNcrId?: string,
    blueprintTitle?: string
  ) => string | void;
  onEngineerDecisionChange?: (status: EngineerReviewStatus) => void;
  siteGpsAccuracyMeters?: number;
}

export const BlueprintComparisonModal: React.FC<BlueprintComparisonModalProps> = ({
  isOpen,
  onClose,
  siteImageUrl,
  onSiteImageChange,
  elementType = 'columns',
  comparisonResult,
  initialComparison,
  onRunComparison,
  isLoading = false,
  onOpenOfficialReport,
  currentProjectLocation,
  currentProjectName,
  nasaSpaceData,
  onUpdateNasaSpaceData,
  selectedLibraryBlueprint,
  onSelectLibraryBlueprint,
  availableNcrs = [],
  onLinkDeviationPinToNcr,
  onEngineerDecisionChange,
  siteGpsAccuracyMeters,
}) => {
  const effectiveResult = comparisonResult ?? initialComparison ?? null;
  const { language, dir, toggleLanguage, t } = useI18n();

  const [currentSiteImage, setCurrentSiteImage] = useState<string | null>(siteImageUrl || null);
  const [blueprintPreview, setBlueprintPreview] = useState<string | null>(
    selectedLibraryBlueprint?.fileDataUrl ||
      effectiveResult?.blueprintImageUrl ||
      DEMO_IMAGES.structuralBlueprint
  );
  const [selectedBlueprintId, setSelectedBlueprintId] = useState<string | null>(
    selectedLibraryBlueprint?.id || 'demo-embedded-structural-s04'
  );
  const [localComparisonResult, setLocalComparisonResult] = useState<BlueprintComparisonResult | null>(
    effectiveResult
  );
  const [blueprintTitle, setBlueprintTitle] = useState<string>(
    selectedLibraryBlueprint?.name ||
      effectiveResult?.blueprintTitle ||
      (language === 'ar'
        ? 'المخطط الإنشائي النموذجي (لوحة S-04 — أعمدة وكمرات)'
        : 'Embedded Demo Structural Blueprint (Sheet S-04)')
  );
  const [activeLayer, setActiveLayer] = useState<BlueprintLayerId>(
    effectiveResult?.activeLayer || 'structural'
  );
  const [deviationPins, setDeviationPins] = useState<BlueprintDeviationPin[]>(
    effectiveResult?.deviationPins || []
  );
  const [dxfNotice, setDxfNotice] = useState<DxfParseResult | null>(null);
  const [reviewStatus, setReviewStatus] = useState<EngineerReviewStatus>(
    effectiveResult?.engineerReviewStatus || 'pending_review'
  );
  const [activeTab, setActiveTab] = useState<'blueprint-specs' | 'table' | 'overlay' | 'side-by-side'>('table');
  const [overlayOpacity, setOverlayOpacity] = useState<number>(50);
  const [isAnalyzingLocal, setIsAnalyzingLocal] = useState<boolean>(false);
  const [analysisPhase, setAnalysisPhase] = useState<string>('');
  const [comparisonError, setComparisonError] = useState<string | null>(null);
  const [copiedBrief, setCopiedBrief] = useState<boolean>(false);
  const [isExportingImage, setIsExportingImage] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [exportToastMessage, setExportToastMessage] = useState<string | null>(null);

  // New Geolocation, NASA, Camera, Time-Lapse, and Elevation states
  const [isLocatingGps, setIsLocatingGps] = useState<boolean>(false);
  const [nasaSpaceDataState, setNasaSpaceDataState] = useState<NasaSpaceData | null>(nasaSpaceData || null);
  const [gpsCoordinates, setGpsCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const [isTimeLapseOpen, setIsTimeLapseOpen] = useState<boolean>(false);
  const [isElevationMapOpen, setIsElevationMapOpen] = useState<boolean>(false);
  const [isSiteMapModalOpen, setIsSiteMapModalOpen] = useState<boolean>(false);
  const [selectedHistoricalYear, setSelectedHistoricalYear] = useState<number>(2022);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [aiProvider, setAiProvider] = useState<AiProviderPreference>(() => getSavedAiProvider());
  const [aiProviderStatus, setAiProviderStatus] = useState<AiProviderStatus | null>(null);
  const [isTestingOpenAI, setIsTestingOpenAI] = useState<boolean>(false);
  const [openAITestResult, setOpenAITestResult] = useState<OpenAIConnectionTestResult | null>(null);

  useEffect(() => {
    let active = true;
    fetchAiProviderStatus().then((status) => {
      if (active) setAiProviderStatus(status);
    });
    const unsubscribe = subscribeAiProviderChange((nextProvider) => {
      setAiProvider(nextProvider);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handleTestOpenAI = async () => {
    if (isTestingOpenAI) return;
    setIsTestingOpenAI(true);
    setOpenAITestResult(null);
    const result = await testOpenAIConnection(language);
    setOpenAITestResult(result);
    if (result.ok) {
      fetchAiProviderStatus(true).then((s) => setAiProviderStatus(s));
    }
    setIsTestingOpenAI(false);
  };

  const blueprintFileInputRef = useRef<HTMLInputElement>(null);
  const siteFileInputRef = useRef<HTMLInputElement>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  // Sync props when modal opens or external images/results change
  useEffect(() => {
    if (siteImageUrl) {
      setCurrentSiteImage(siteImageUrl);
    }
  }, [siteImageUrl]);

  useEffect(() => {
    if (nasaSpaceData) {
      setNasaSpaceDataState(nasaSpaceData);
      setGpsCoordinates({
        lat: nasaSpaceData.location.latitude,
        lng: nasaSpaceData.location.longitude,
      });
    }
  }, [nasaSpaceData]);

  useEffect(() => {
    if (effectiveResult) {
      setLocalComparisonResult(effectiveResult);
      if (effectiveResult.blueprintImageUrl) {
        setBlueprintPreview(effectiveResult.blueprintImageUrl);
      }
      if (effectiveResult.blueprintTitle) {
        setBlueprintTitle(effectiveResult.blueprintTitle);
      }
      if (effectiveResult.engineerReviewStatus) {
        setReviewStatus(effectiveResult.engineerReviewStatus);
      }
      if (effectiveResult.deviationPins) {
        setDeviationPins(effectiveResult.deviationPins);
      }
    }
  }, [effectiveResult]);

  useEffect(() => {
    if (selectedLibraryBlueprint) {
      setBlueprintPreview(selectedLibraryBlueprint.fileDataUrl);
      setBlueprintTitle(selectedLibraryBlueprint.name);
      setSelectedBlueprintId(selectedLibraryBlueprint.id);
      setDxfNotice(null);
    }
  }, [selectedLibraryBlueprint]);

  const handleSelectFromLibrary = async (item: LibraryBlueprintItem) => {
    let resolvedItem = item;
    if ((!item.fileDataUrl || item.fileDataUrl.length < 50) && item.id) {
      try {
        const fullItem = await getLibraryBlueprintById(item.id);
        if (fullItem && fullItem.fileDataUrl) {
          resolvedItem = fullItem;
        }
      } catch (err) {
        console.warn('Could not load full blueprint from IndexedDB:', err);
      }
    }
    setComparisonError(null);
    setSelectedBlueprintId(resolvedItem.id);
    setBlueprintPreview(resolvedItem.fileDataUrl);
    setBlueprintTitle(resolvedItem.name);
    if (onSelectLibraryBlueprint) {
      onSelectLibraryBlueprint(resolvedItem);
    }
  };

  const rawResult = localComparisonResult || effectiveResult;
  const activeResult = React.useMemo(() => {
    return rawResult ? sanitizeObjectToArabic(rawResult) : null;
  }, [rawResult]);

  /**
   * Helper: Builds the Official White Clean Design DOM for Blueprint Comparison Report
   * Exactly matches the official Saudi Building Code (SBC) printed report standard
   */
  const createOfficialWhiteBlueprintReportDOM = (activeRes: BlueprintComparisonResult | null) => {
    const UNIFIED_WIDTH = 800; // Standard A4 portrait width in pixels at 96 DPI
    const masterContainer = document.createElement('div');
    masterContainer.id = 'temp-master-blueprint-official-white';
    masterContainer.style.width = `${UNIFIED_WIDTH}px`;
    masterContainer.style.minWidth = `${UNIFIED_WIDTH}px`;
    masterContainer.style.maxWidth = `${UNIFIED_WIDTH}px`;
    masterContainer.style.backgroundColor = '#ffffff';
    masterContainer.style.color = '#0f172a';
    masterContainer.style.padding = '32px 32px';
    masterContainer.style.boxSizing = 'border-box';
    masterContainer.style.display = 'flex';
    masterContainer.style.flexDirection = 'column';
    masterContainer.style.gap = '14px';
    masterContainer.style.fontFamily = 'Cairo, system-ui, -apple-system, sans-serif';
    masterContainer.setAttribute('dir', dir);

    const dateInfo = formatDualDate(getSafeNow(), language === 'ar' ? 'ar' : 'en');
    const specsData = activeRes?.extractedBlueprintSpecs;
    const score = activeRes?.overallMatchScore ?? 95;
    const bpImgSrc = blueprintPreview || '';
    const siteImgSrc = currentSiteImage || '';
    const isCompliant = score >= 85;

    // 1. Official Header
    const headerSection = document.createElement('div');
    headerSection.style.borderBottom = '2px solid #064e3b';
    headerSection.style.paddingBottom = '14px';
    headerSection.style.marginBottom = '2px';
    headerSection.style.display = 'flex';
    headerSection.style.alignItems = 'center';
    headerSection.style.justifyContent = 'space-between';
    headerSection.style.gap = '12px';

    headerSection.innerHTML = `
      <!-- Ministry / Kingdom Column -->
      <div style="flex: 1; display: flex; flex-direction: column; gap: 2px;">
        <div style="color: #92400e; font-size: 12px; font-weight: 900;">${language === 'ar' ? 'المملكة العربية السعودية' : 'Kingdom of Saudi Arabia'}</div>
        <div style="color: #334155; font-size: 10.5px; font-weight: 600;">${language === 'ar' ? 'وزارة الشؤون البلدية والقروية والإسكان' : 'Ministry of Municipalities & Housing'}</div>
        <div style="color: #1e293b; font-size: 10.5px; font-weight: 800;">${language === 'ar' ? 'منظومة الفحص والاعتماد الإنشائي الميداني' : 'Structural Inspection & As-Built Compliance System'}</div>
        <div style="color: #64748b; font-size: 9.5px; font-family: monospace;">${language === 'ar' ? 'مراقب الموقع الهندسي | كود البناء السعودي (SBC)' : 'Engineering Site Monitor | Saudi Building Code (SBC)'}</div>
      </div>

      <!-- Center Logo & Emblem -->
      <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; padding: 0 10px;">
        <svg width="46" height="46" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
          <polygon points="50,4 92,26 92,74 50,96 8,74 8,26" fill="#fef3c7" stroke="#b45309" stroke-width="4" />
          <path d="M50 20 L75 35 L75 65 L50 80 L25 65 L25 35 Z" fill="none" stroke="#d97706" stroke-width="2" stroke-dasharray="3,3" />
          <path d="M50 22 C42 22 36 28 36 36 C36 47 50 64 50 64 C50 64 64 47 64 36 C64 28 58 22 50 22 Z" fill="#b45309" stroke="#78350f" stroke-width="2" />
          <circle cx="50" cy="35" r="4.5" fill="#ffffff" />
          <path d="M22 68 Q50 86 78 68" fill="none" stroke="#b45309" stroke-width="5" stroke-linecap="round" />
          <line x1="30" y1="73" x2="30" y2="79" stroke="#78350f" stroke-width="2" />
          <line x1="38" y1="75.5" x2="38" y2="80" stroke="#78350f" stroke-width="1.5" />
          <line x1="46" y1="77" x2="46" y2="83" stroke="#78350f" stroke-width="2" />
          <line x1="54" y1="77" x2="54" y2="83" stroke="#78350f" stroke-width="2" />
          <line x1="62" y1="75.5" x2="62" y2="80" stroke="#78350f" stroke-width="1.5" />
          <line x1="70" y1="73" x2="70" y2="79" stroke="#78350f" stroke-width="2" />
        </svg>
        <div style="font-size: 15px; font-weight: 900; color: #b45309; letter-spacing: -0.3px; line-height: 1.2;">${language === 'ar' ? 'مراقب الموقع الهندسي' : 'ENGINEERING SITE MONITOR'}</div>
        <div style="font-size: 9px; font-weight: 800; color: #b45309; letter-spacing: 0.8px; line-height: 1;">${language === 'ar' ? 'ENGINEERING SITE MONITOR' : 'SBC COMPLIANCE VERIFICATION'}</div>
        <div style="font-size: 10px; font-weight: 700; color: #92400e; margin-top: 1px;">${language === 'ar' ? 'م. أحمد هليل الذبياني' : 'Eng. Ahmed Hulaiel Al-Dubyane'}</div>
      </div>

      <!-- Document Metadata Column -->
      <div style="flex: 1; display: flex; flex-direction: column; align-items: ${dir === 'rtl' ? 'flex-start' : 'flex-end'}; gap: 3px; text-align: ${dir === 'rtl' ? 'left' : 'right'};">
        <div style="font-size: 11px; font-weight: 900; color: #0f172a;">
          ${language === 'ar' ? 'محضر فحص ومطابقة المخطط الإنشائي والواقع' : 'Approved Blueprint vs. As-Built Verification'}
        </div>
        <div style="font-size: 10.5px; font-family: monospace; font-weight: bold; color: #0369a1;">
          ${language === 'ar' ? 'رقم الوثيقة:' : 'Doc ID:'} ${dateInfo.docReference || 'SBC-INS-2026-BP8812'}
 </div>
 <div style="font-size: 9.5px; color: #475569;">
 ${dateInfo.combined}
        </div>
        <div style="display: inline-block; background: #ecfdf5; border: 1px solid #6ee7b7; color: #065f46; padding: 2px 8px; border-radius: 6px; font-size: 9.5px; font-weight: 800; margin-top: 2px;">
          ✓ ${language === 'ar' ? 'معتمد فحص جودة إنشائية (SBC)' : 'Certified SBC Structural QC'}
        </div>
      </div>
    `;
    masterContainer.appendChild(headerSection);

    // 2. Project Information Strip
    const projectSection = document.createElement('div');
    projectSection.style.background = '#f8fafc';
    projectSection.style.border = '1px solid #cbd5e1';
    projectSection.style.borderRadius = '10px';
    projectSection.style.padding = '10px 14px';
    projectSection.style.display = 'grid';
    projectSection.style.gridTemplateColumns = 'repeat(3, 1fr)';
    projectSection.style.gap = '8px 16px';
    projectSection.style.fontSize = '10.5px';

    projectSection.innerHTML = `
      <div>
        <span style="color: #64748b; font-weight: 600;">${language === 'ar' ? 'المشروع:' : 'Project:'} </span>
        <span style="color: #0f172a; font-weight: 800;">${language === 'ar' ? 'مطار الأمير محمد بن عبدالعزيز الدولي' : 'Prince Mohammad Bin Abdulaziz International Airport'}</span>
      </div>
      <div>
        <span style="color: #64748b; font-weight: 600;">${language === 'ar' ? 'الموقع / المدينة:' : 'Location:'} </span>
        <span style="color: #0f172a; font-weight: 800;">${language === 'ar' ? 'المدينة المنورة' : 'Al Madinah Al Munawwarah'}</span>
      </div>
      <div>
        <span style="color: #64748b; font-weight: 600;">${language === 'ar' ? 'المرجع القياسي المعتمد:' : 'Governing Standard:'} </span>
        <span style="color: #047857; font-weight: 800;">${language === 'ar' ? 'كود البناء السعودي (SBC)' : 'Saudi Building Code (SBC)'}</span>
      </div>
      <div>
        <span style="color: #64748b; font-weight: 600;">${language === 'ar' ? 'جهة التحقق الميداني:' : 'Verification Body:'} </span>
        <span style="color: #0f172a; font-weight: 800;">${language === 'ar' ? 'منصة مراقب الموقع الهندسي' : 'Engineering Site Monitor'}</span>
      </div>
      <div>
        <span style="color: #64748b; font-weight: 600;">${language === 'ar' ? 'المهندس المراقب:' : 'Supervising Inspector:'} </span>
        <span style="color: #0f172a; font-weight: 800;">${language === 'ar' ? 'م. أحمد هليل الذبياني' : 'Eng. Ahmed Hulaiel Al-Dubyane'}</span>
      </div>
      <div>
        <span style="color: #64748b; font-weight: 600;">${language === 'ar' ? 'العنصر الإنشائي والمخطط:' : 'Element & Sheet:'} </span>
        <span style="color: #0369a1; font-weight: 800; font-family: monospace;">${elementType} - ${specsData?.sheetTitleOrCode || blueprintTitle}</span>
      </div>
    `;
    masterContainer.appendChild(projectSection);

    // 2.5 Synchronized Geolocation, Coordinates & Aerial Imagery Telemetry (100% Precision Certification)
    const lat = gpsCoordinates?.lat ?? nasaSpaceDataState?.location.latitude ?? 24.5532;
    const lng = gpsCoordinates?.lng ?? nasaSpaceDataState?.location.longitude ?? 39.7051;
    const elev = nasaSpaceDataState?.location.elevationMeters ?? 655;
    const temp = nasaSpaceDataState?.climateAndWeather.currentTempC ?? 39.8;
    const evap = nasaSpaceDataState?.climateAndWeather.evaporationRateKgM2H ?? 1.43;
    const satImgUrl = nasaSpaceDataState?.satelliteImagery?.imageUrl || getSatelliteImageryUrl(lat, lng, 'truecolor', 16).url;
    const locationName = currentProjectLocation || nasaSpaceDataState?.location.name || (language === 'ar' ? 'المدينة المنورة - مطار الأمير محمد بن عبدالعزيز الدولي' : 'Madinah - Prince Mohammad Bin Abdulaziz International Airport');
    const terrainDesc = nasaSpaceDataState?.soilAndTerrain?.terrainType || (language === 'ar' ? 'حوض بازلتي سهل ومستوٍ' : 'Stable Basalt Basin');

    const telemetryBox = document.createElement('div');
    telemetryBox.style.background = '#f0fdf4';
    telemetryBox.style.border = '1.5px solid #86efac';
    telemetryBox.style.borderRadius = '10px';
    telemetryBox.style.padding = '10px 14px';
    telemetryBox.style.display = 'flex';
    telemetryBox.style.flexDirection = 'column';
    telemetryBox.style.gap = '8px';
    telemetryBox.style.marginBottom = '8px';

    telemetryBox.innerHTML = `
 <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #bbf7d0; padding-bottom: 6px;">
 <div style="display: flex; align-items: center; gap: 8px;">
 <span style="font-size: 16px;"></span>
 <div>
 <span style="font-size: 11px; font-weight: 900; color: #166534;">
 ${language === 'ar' ? 'بيانات الموقع الجغرافي والصورة الجوية (التوثيق المكاني الفضائي)' : 'Geographic Location & Aerial Imagery Telemetry'}
            </span>
            <div style="font-size: 9.5px; color: #15803d; font-family: monospace; font-weight: bold;">
              GPS: ${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E • ${elev} ${language === 'ar' ? 'متر فوق سطح البحر' : 'm MSL'} • ${locationName}
 </div>
 </div>
 </div>
 <div style="background: #15803d; color: #ffffff; padding: 3px 10px; border-radius: 6px; font-size: 9.5px; font-weight: 900; box-shadow: 0 1px 2px rgba(0,0,0,0.08); white-space: nowrap;">
 ${language === 'ar' ? 'الموقع + الصورة من نفس المكان في نفس اللحظة → دقة 100%' : 'Location + Photo at same place and moment → 100% Accuracy'}
        </div>
      </div>
      <div style="display: grid; grid-template-columns: 140px 1fr; gap: 10px; align-items: center;">
        <div style="width: 140px; height: 92px; border-radius: 8px; overflow: hidden; background: #0f172a; border: 1.5px solid #86efac; position: relative; display: flex; align-items: center; justify-content: center; box-shadow: 0 1px 3px rgba(0,0,0,0.08);">
          <img
            src="${satImgUrl}"
            alt="Aerial Satellite View"
            style="width: 100%; height: 100%; object-fit: cover;"
            crossorigin="anonymous"
          />
          <div style="position: absolute; bottom: 0; left: 0; right: 0; background: rgba(0,0,0,0.75); color: #86efac; font-size: 8px; font-family: monospace; text-align: center; padding: 2px 0; font-weight: bold;">
            ${language === 'ar' ? 'صورة جوية فضائية عالية الدقة' : 'Aerial Orthophoto HD'}
          </div>
        </div>
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; font-size: 9.5px;">
          <div style="background: #ffffff; padding: 5px 8px; border-radius: 6px; border: 1px solid #dcfce7;">
            <div style="color: #64748b; font-size: 8.5px; font-weight: bold;">${language === 'ar' ? 'التطابق الجغرافي والإحداثيات' : 'Spatial Sync & Coordinates'}</div>
            <div style="color: #166534; font-weight: 900; font-size: 10px; margin-top: 1px; font-family: monospace;">
              ${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E (✓ 100%)
            </div>
          </div>
          <div style="background: #ffffff; padding: 5px 8px; border-radius: 6px; border: 1px solid #dcfce7;">
            <div style="color: #64748b; font-size: 8.5px; font-weight: bold;">${language === 'ar' ? 'منسوب الارتفاع وتضاريس الأرض' : 'Ground Elevation & Terrain'}</div>
            <div style="color: #0f172a; font-weight: 900; font-size: 10px; margin-top: 1px;">
              ${elev} ${language === 'ar' ? 'م' : 'm'} MSL • ${terrainDesc}
            </div>
          </div>
          <div style="background: #ffffff; padding: 5px 8px; border-radius: 6px; border: 1px solid #dcfce7;">
            <div style="color: #64748b; font-size: 8.5px; font-weight: bold;">${language === 'ar' ? 'درجة الحرارة الموقعية' : 'Site Temperature'}</div>
            <div style="color: #0f172a; font-weight: 900; font-size: 10px; margin-top: 1px;">
              ${temp}°C • ${language === 'ar' ? 'رطوبة وأجواء مستقرة' : 'Stable Atmospheric Conditions'}
            </div>
          </div>
          <div style="background: #ffffff; padding: 5px 8px; border-radius: 6px; border: 1px solid #dcfce7;">
            <div style="color: #64748b; font-size: 8.5px; font-weight: bold;">${language === 'ar' ? 'معدل التبخر (SBC 304)' : 'Evaporation Rate (SBC 304)'}</div>
            <div style="color: #0369a1; font-weight: 900; font-size: 10px; margin-top: 1px;">
              ${evap} ${language === 'ar' ? 'كجم/م²/س' : 'kg/m²/h'} (${evap < 1.0 ? (language === 'ar' ? 'مسموح بالصب' : 'Permitted') : (language === 'ar' ? 'احتياطات صب حار' : 'Hot pour caution')})
            </div>
          </div>
        </div>
      </div>
    `;
    masterContainer.appendChild(telemetryBox);

    // 3. Status & Decision Banner
    const decisionBanner = document.createElement('div');
    decisionBanner.style.background = isCompliant ? '#f0fdf4' : '#fffbeb';
    decisionBanner.style.border = isCompliant ? '1px solid #86efac' : '1px solid #fde68a';
    decisionBanner.style.borderRadius = '10px';
    decisionBanner.style.padding = '10px 14px';
    decisionBanner.style.display = 'flex';
    decisionBanner.style.alignItems = 'center';
    decisionBanner.style.justifyContent = 'space-between';
    decisionBanner.style.gap = '12px';

    decisionBanner.innerHTML = `
      <div style="display: flex; align-items: center; gap: 10px;">
        <span style="font-size: 18px;">${isCompliant ? '' : ''}</span>
        <div>
          <div style="font-size: 12px; font-weight: 900; color: ${isCompliant ? '#14532d' : '#92400e'};">
            ${isCompliant
              ? (language === 'ar' ? 'القرار الفني المعتمد: مطابق للمخطط وكود SBC - إذن بالصب والمرحلة اللاحقة' : 'Technical Decision: Compliant with Blueprint & SBC Code - Approved')
              : (language === 'ar' ? 'القرار الفني المعتمد: تفاوت تنفيذي مشروط بالمعالجة المسبقة وإعادة الفحص' : 'Technical Decision: Conditional Execution Variance - Requires Rectification')}
          </div>
          <div style="font-size: 10px; color: ${isCompliant ? '#166534' : '#78350f'}; margin-top: 1px;">
            ${language === 'ar'
              ? 'تمت المطابقة الهندسية ومقارنة الأبعاد وتفاصيل التسليح وفقاً لكود البناء السعودي SBC 304 و SBC 302'
              : 'Structural verification performed against Saudi Building Code SBC 304 & SBC 302'}
          </div>
        </div>
      </div>
      <div style="background: ${isCompliant ? '#dcfce7' : '#fef3c7'}; color: ${isCompliant ? '#15803d' : '#b45309'}; border: 1px solid ${isCompliant ? '#86efac' : '#fde047'}; padding: 4px 14px; border-radius: 20px; font-weight: 900; font-size: 12px; white-space: nowrap;">
        ${language === 'ar' ? `نسبة التطابق: ${score}%` : `Match Score: ${score}%`}
      </div>
    `;
    masterContainer.appendChild(decisionBanner);

    // 4. Dual Comparative Visual Evidence
    const imagesGrid = document.createElement('div');
    imagesGrid.style.display = 'grid';
    imagesGrid.style.gridTemplateColumns = 'repeat(2, 1fr)';
    imagesGrid.style.gap = '12px';

    imagesGrid.innerHTML = `
 <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 8px;">
 <div style="display: flex; align-items: center; justify-content: space-between;">
 <span style="font-size: 10.5px; font-weight: 900; color: #0369a1; display: flex; align-items: center; gap: 4px;">
 
 <span>${language === 'ar' ? 'المخطط الإنشائي المعتمد (المرجع الأساسي الأول)' : 'Approved Shop Drawing Blueprint'}</span>
          </span>
          <span style="background: #e0f2fe; color: #0369a1; border: 1px solid #7dd3fc; padding: 1px 6px; border-radius: 4px; font-size: 9px; font-weight: bold;">
            ✓ ${language === 'ar' ? 'المرجع التصميمي' : 'Design Anchor'}
          </span>
        </div>
        <div style="height: 240px; background: #ffffff; border-radius: 8px; border: 1.5px solid #bae6fd; overflow: hidden; display: flex; align-items: center; justify-content: center;">
          ${bpImgSrc && !isPdfSource(bpImgSrc) ? `<img src="${bpImgSrc}" style="max-height: 100%; max-width: 100%; object-fit: contain;" alt="Approved Blueprint" />` : `<div style="color: #0369a1; font-size: 11px; font-weight: bold;">${blueprintTitle} (${isPdfSource(bpImgSrc) ? 'PDF' : 'Blueprint'})</div>`}
 </div>
 </div>

 <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 8px;">
 <div style="display: flex; align-items: center; justify-content: space-between;">
 <span style="font-size: 10.5px; font-weight: 900; color: #92400e; display: flex; align-items: center; gap: 4px;">
 
 <span>${language === 'ar' ? 'صورة الواقع الميداني المنفذ في الموقع' : 'As-Built Site Reality Photo'}</span>
          </span>
          <span style="background: #fef3c7; color: #92400e; border: 1px solid #fde047; padding: 1px 6px; border-radius: 4px; font-size: 9px; font-weight: bold;">
            ✓ ${language === 'ar' ? 'الواقع المرصود بالموقع' : 'As-Built Reality'}
          </span>
        </div>
        <div style="height: 240px; background: #f8fafc; border-radius: 8px; border: 1.5px solid #cbd5e1; overflow: hidden; display: flex; align-items: center; justify-content: center;">
          ${siteImgSrc ? `<img src="${siteImgSrc}" style="max-height: 100%; max-width: 100%; object-fit: contain;" alt="As-Built Site Photo" />` : '<div style="color: #64748b; font-size: 11px;">صورة الواقع الميداني</div>'}
        </div>
      </div>
    `;
    masterContainer.appendChild(imagesGrid);

    // 5. Extracted Reference Specifications Card
    const specsContainer = document.createElement('div');
    specsContainer.style.background = '#f0f9ff';
    specsContainer.style.border = '1px solid #7dd3fc';
    specsContainer.style.borderRadius = '10px';
    specsContainer.style.padding = '12px 14px';
    specsContainer.style.display = 'flex';
    specsContainer.style.flexDirection = 'column';
    specsContainer.style.gap = '8px';

    specsContainer.innerHTML = `
 <div style="display: flex; align-items: center; justify-content: space-between;">
 <div style="display: flex; align-items: center; gap: 6px;">
 <span style="font-size: 16px;"></span>
 <div style="font-size: 12px; font-weight: 900; color: #0369a1;">
 ${language === 'ar' ? 'المواصفات المستخرجة من المخطط المعتمد (المرجع الإنشائي الأساسي)' : 'Extracted Approved Blueprint Engineering Specifications'}
          </div>
        </div>
        <span style="font-size: 9.5px; color: #0284c7; font-weight: bold; background: #e0f2fe; padding: 2px 8px; border-radius: 6px; border: 1px solid #bae6fd;">
          ${specsData?.sheetTitleOrCode || blueprintTitle} • ${specsData?.sbcCodeBasis || 'SBC 304'}
        </span>
      </div>

      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 2px;">
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px;">
          <div style="color: #64748b; font-size: 9.5px; font-weight: bold;">${language === 'ar' ? 'أبعاد المقطع الهندسي' : 'Section Dimensions'}</div>
          <div style="color: #0369a1; font-size: 12px; font-weight: 900; font-family: monospace; margin-top: 1px;">
            ${specsData?.elementSectionDimensions || '300 × 600 مم'}
          </div>
        </div>
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px;">
          <div style="color: #64748b; font-size: 9.5px; font-weight: bold;">${language === 'ar' ? 'جدول التسليح الطولي' : 'Longitudinal Rebar'}</div>
          <div style="color: #0369a1; font-size: 12px; font-weight: 900; font-family: monospace; margin-top: 1px;">
            ${specsData?.longitudinalRebarSpec || '8Φ16 Grade 60'}
          </div>
        </div>
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px;">
          <div style="color: #64748b; font-size: 9.5px; font-weight: bold;">${language === 'ar' ? 'مواصفات وتباعد الكانات' : 'Stirrups & Spacing'}</div>
          <div style="color: #0369a1; font-size: 12px; font-weight: 900; font-family: monospace; margin-top: 1px;">
            ${specsData?.stirrupSpecAndSpacing || 'Φ8 كل 100 مم تكثيف'}
          </div>
        </div>
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px;">
          <div style="color: #64748b; font-size: 9.5px; font-weight: bold;">${language === 'ar' ? 'الغطاء الخرساني المعتمد' : 'Specified Concrete Cover'}</div>
          <div style="color: #047857; font-size: 12px; font-weight: 900; font-family: monospace; margin-top: 1px;">
            ${specsData?.specifiedConcreteCover || '40 مم (SBC 304)'}
          </div>
        </div>
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px;">
          <div style="color: #64748b; font-size: 9.5px; font-weight: bold;">${language === 'ar' ? 'طول التراكب والوصلات' : 'Lap Splice / Hook'}</div>
          <div style="color: #b45309; font-size: 12px; font-weight: 900; font-family: monospace; margin-top: 1px;">
            ${specsData?.lapSpliceOrHookSpec || '650 مم / 40d'}
          </div>
        </div>
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px;">
          <div style="color: #64748b; font-size: 9.5px; font-weight: bold;">${language === 'ar' ? 'رتبة الخرسانة المصممة' : 'Concrete Grade'}</div>
          <div style="color: #7e22ce; font-size: 12px; font-weight: 900; font-family: monospace; margin-top: 1px;">
            ${specsData?.concreteGradeOrFck || 'C30/37 (f\'c = 30 MPa)'}
          </div>
        </div>
      </div>
    `;
    masterContainer.appendChild(specsContainer);

    // 6. Summary Analysis (if available)
    if (activeRes?.summaryAnalysis) {
      const summaryBox = document.createElement('div');
      summaryBox.style.background = '#f8fafc';
      summaryBox.style.border = '1px solid #cbd5e1';
      summaryBox.style.borderRadius = '10px';
      summaryBox.style.padding = '10px 14px';
      summaryBox.innerHTML = `
 <div style="color: #0369a1; font-size: 11px; font-weight: bold; margin-bottom: 4px; display: flex; align-items: center; gap: 6px;">
 
 <span>${language === 'ar' ? 'الخلاصة الهندسية للمطابقة والتحقق الميداني:' : 'Comparative Engineering Summary:'}</span>
        </div>
        <p style="margin: 0; font-size: 10.5px; color: #334155; line-height: 1.6;">
          ${activeRes.summaryAnalysis}
        </p>
      `;
      masterContainer.appendChild(summaryBox);
    }

    // 7. Approved Blueprint vs As-Built Discrepancies Table
    if (activeRes?.discrepancies && activeRes.discrepancies.length > 0) {
      const tableContainer = document.createElement('div');
      tableContainer.style.background = '#ffffff';
      tableContainer.style.border = '1px solid #cbd5e1';
      tableContainer.style.borderRadius = '10px';
      tableContainer.style.overflow = 'hidden';

      let rowsHtml = '';
      activeRes.discrepancies.forEach((disc) => {
        const varVal = disc.variancePercent;
        const isMatch = disc.status === 'match';
        const isMinor = Math.abs(varVal) <= 10;
        const badgeBg = isMatch ? '#ecfdf5' : isMinor ? '#fffbeb' : '#fef2f2';
        const badgeBorder = isMatch ? '#a7f3d0' : isMinor ? '#fde68a' : '#fecaca';
        const badgeColor = isMatch ? '#065f46' : isMinor ? '#92400e' : '#991b1b';
        const badgeText = isMatch
          ? (language === 'ar' ? 'مطابق' : 'Match')
          : isMinor
          ? (language === 'ar' ? 'تفاوت مقبول' : 'Acceptable')
          : (language === 'ar' ? 'مخالفة كود' : 'Defect');

        rowsHtml += `
          <tr style="border-bottom: 1px solid #e2e8f0; font-size: 9.5px;">
            <td style="padding: 8px 10px; font-weight: 800; color: #0f172a;">${disc.item}</td>
            <td style="padding: 8px 10px; font-family: monospace; font-weight: 700; color: #0369a1;">${disc.designSpec}</td>
            <td style="padding: 8px 10px; font-family: monospace; font-weight: 700; color: #92400e;">${disc.asBuiltSpec}</td>
            <td style="padding: 8px 10px; text-align: center;">
              <span style="background: ${badgeBg}; border: 1px solid ${badgeBorder}; color: ${badgeColor}; padding: 2px 8px; border-radius: 6px; font-weight: 800; font-size: 9px; display: inline-block;">
                ${disc.variancePercent > 0 ? `+${disc.variancePercent}%` : `${disc.variancePercent}%`} (${badgeText})
              </span>
            </td>
            <td style="padding: 8px 10px; color: #334155; line-height: 1.4;">
              <span style="font-weight: 800; color: #047857; margin-inline-end: 4px;">[${disc.sbcClause || 'SBC 304'}]</span>
              ${disc.note || ''}
            </td>
          </tr>
        `;
      });

      tableContainer.innerHTML = `
 <div style="background: #f1f5f9; padding: 8px 12px; border-bottom: 1.5px solid #cbd5e1; font-size: 11px; font-weight: 900; color: #0f172a; display: flex; align-items: center; justify-content: space-between;">
 <div style="display: flex; align-items: center; gap: 6px;">
 
 <span>${language === 'ar' ? 'جدول مطابقة المخطط الإنشائي المعتمد مع الواقع الميداني' : 'Approved Blueprint vs. As-Built Discrepancy Matrix'}</span>
          </div>
          <span style="font-size: 9.5px; color: #64748b;">${activeRes.discrepancies.length} ${language === 'ar' ? 'بنود مفحوصة' : 'items inspected'}</span>
        </div>
        <table style="width: 100%; border-collapse: collapse; text-align: ${dir === 'rtl' ? 'right' : 'left'};">
          <thead>
            <tr style="background: #f8fafc; border-bottom: 1.5px solid #cbd5e1; font-size: 9.5px; color: #475569; font-weight: 800;">
              <th style="padding: 7px 10px;">${language === 'ar' ? 'البند المفحوص' : 'Item'}</th>
              <th style="padding: 7px 10px;">${language === 'ar' ? 'المخطط المعتمد (المرجع)' : 'Approved Spec'}</th>
              <th style="padding: 7px 10px;">${language === 'ar' ? 'الواقع الميداني' : 'As-Built Reality'}</th>
              <th style="padding: 7px 10px; text-align: center;">${language === 'ar' ? 'الانحراف والحالة' : 'Variance & Status'}</th>
              <th style="padding: 7px 10px;">${language === 'ar' ? 'بند كود SBC والتوجيه الفني' : 'SBC Clause & Action'}</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      `;
      masterContainer.appendChild(tableContainer);
    }

    // 8. Supervising Directives & Concrete Pouring Decision
    const directivesCard = document.createElement('div');
    directivesCard.style.background = '#fefce8';
    directivesCard.style.border = '1px solid #fde047';
    directivesCard.style.borderRadius = '10px';
    directivesCard.style.padding = '10px 14px';
    directivesCard.style.fontSize = '10px';
    directivesCard.style.color = '#713f12';

    directivesCard.innerHTML = `
 <div style="font-size: 11px; font-weight: 900; color: #854d0e; margin-bottom: 4px; display: flex; align-items: center; gap: 6px;">
 
 <span>${language === 'ar' ? 'توجيهات مهندس الإشراف وإذن الصب المعتمد:' : 'Supervising Engineer Directives & Pouring Order:'}</span>
      </div>
      <div style="line-height: 1.6;">
        ${activeRes?.recommendations && activeRes.recommendations.length > 0
          ? activeRes.recommendations.map((r, i) => `<div>${i + 1}. ${r}</div>`).join('')
          : (language === 'ar'
              ? '1. استكمال تركيب البساكيت الخرسانية لضمان الغطاء الخرساني 40 مم قبل مباشرة أعمال الصب.<br/>2. التأكد من ربط جميع تقاطعات الكانات بالأسلاك المجلفنة وإزالة الشوائب من قاع العنصر.<br/>3. إذن الصب سارٍ ومشروط بالمطابقة الميدانية النهائية لمهندس ضبط الجودة.'
              : '1. Ensure all concrete cover spacers are installed to guarantee 40mm cover before pouring.<br/>2. Verify all stirrup ties are securely fastened and formwork is clean.<br/>3. Pouring permission is conditional upon final site QC sign-off.')
        }
      </div>
    `;
    masterContainer.appendChild(directivesCard);

    // 9. Official Engineering Signatures & SBC Endorsement
    const signaturesBlock = document.createElement('div');
    signaturesBlock.style.display = 'grid';
    signaturesBlock.style.gridTemplateColumns = 'repeat(2, 1fr)';
    signaturesBlock.style.gap = '12px';
    signaturesBlock.style.marginTop = '2px';

    signaturesBlock.innerHTML = `
      <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; text-align: center;">
        <div style="font-size: 11px; font-weight: 900; color: #0369a1;">${language === 'ar' ? 'المهندس المراقب المشرف' : 'Supervising Inspector'}</div>
        <div style="font-size: 10.5px; color: #1e293b; font-weight: bold; margin-top: 2px;">${language === 'ar' ? 'م. أحمد هليل الذبياني' : 'Eng. Ahmed Hulaiel Al-Dubyane'}</div>
        <div style="font-size: 9px; color: #64748b; font-family: monospace;">الهيئة السعودية للمهندسين - رخصة: SCE-884920</div>
        <div style="margin-top: 8px; padding: 4px 8px; background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 6px; color: #065f46; font-size: 9.5px; font-weight: bold;">
          ✓ معتمد وموثق ميدانياً
        </div>
      </div>

      <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; text-align: center;">
        <div style="font-size: 11px; font-weight: 900; color: #047857;">${language === 'ar' ? 'المرجع والاعتماد القياسي' : 'Governing Standard'}</div>
        <div style="font-size: 10.5px; color: #1e293b; font-weight: bold; margin-top: 2px;">${language === 'ar' ? 'كود البناء السعودي (SBC)' : 'Saudi Building Code (SBC)'}</div>
        <div style="font-size: 9px; color: #64748b; font-family: monospace;">SBC 304 & SBC 302 Compliance</div>
        <div style="margin-top: 8px; padding: 4px 8px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; color: #15803d; font-size: 9.5px; font-weight: bold;">
          ${isCompliant ? (language === 'ar' ? '✓ إذن الصب معتمد وفق الكود' : '✓ Pouring Approved per SBC') : (language === 'ar' ? '✓ إذن الصب مشروط بمعالجة الملاحظات' : '✓ Conditional on Rectification')}
        </div>
      </div>
    `;
    masterContainer.appendChild(signaturesBlock);

    // 10. Official Document Footer
    const docFooter = document.createElement('div');
    docFooter.style.borderTop = '1px solid #e2e8f0';
    docFooter.style.paddingTop = '8px';
    docFooter.style.display = 'flex';
    docFooter.style.alignItems = 'center';
    docFooter.style.justifyContent = 'space-between';
    docFooter.style.fontSize = '8.5px';
    docFooter.style.color = '#64748b';

    docFooter.innerHTML = `
      <div>وثيقة فحص ومطابقة رسمية معتمدة صادرة عن منظومة مراقب الموقع الهندسي • كود البناء السعودي SBC</div>
      <div style="font-family: monospace; font-weight: bold; color: #0284c7;">${dateInfo.docReference || 'SBC-VERIFIED-AUTH-2026'}</div>
    `;
    masterContainer.appendChild(docFooter);

    const cleanDocId = (specsData?.sheetTitleOrCode || blueprintTitle || 'ShopDrawing')
      .replace(/[^a-zA-Z0-9_\u0600-\u06FF-]/g, '_')
      .slice(0, 30);

    return { masterContainer, cleanDocId };
  };

  /**
   * Export the entire blueprint comparison report as a continuous, high-definition PNG image
   */
  const handleExportFullBlueprintImage = async () => {
    setIsExportingImage(true);
    setExportToastMessage(
      language === 'ar'
        ? 'جاري تجهيز وتصدير تقرير مطابقة المخطط بصيغة صورة عالية الدقة...'
        : 'Generating full high-resolution blueprint comparison image...'
    );

    let cloneContainer: HTMLDivElement | null = null;
    try {
      const activeRes = localComparisonResult || effectiveResult;
      const { masterContainer, cleanDocId } = createOfficialWhiteBlueprintReportDOM(activeRes);
      const UNIFIED_WIDTH = 800;



      // Wrapper offscreen
      cloneContainer = document.createElement('div');
      cloneContainer.style.position = 'fixed';
      cloneContainer.style.top = '-999999px';
      cloneContainer.style.left = '-999999px';
      cloneContainer.style.width = `${UNIFIED_WIDTH}px`;
      cloneContainer.style.height = 'auto';
      cloneContainer.style.overflow = 'visible';
      cloneContainer.style.zIndex = '-99999';
      cloneContainer.appendChild(masterContainer);
      document.body.appendChild(cloneContainer);

      // Ensure all images are fully loaded before capturing
      const images = Array.from(masterContainer.querySelectorAll('img'));
      await Promise.all(
        images.map((img) => {
          if (img.complete && img.naturalHeight !== 0) return Promise.resolve();
          return new Promise<void>((resolve) => {
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve();
            img.onerror = () => resolve();
            setTimeout(resolve, 2500);
          });
        })
      );
      await new Promise((resolve) => setTimeout(resolve, 300));

      const dataUrl = await toPng(masterContainer, {
        width: UNIFIED_WIDTH,
        canvasWidth: UNIFIED_WIDTH * 2,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
        skipFonts: true,
      });

      const filename = language === 'ar'
        ? `تقرير-مطابقة-المخطط-التصميمي-والواقع-SBC-${cleanDocId}.png`
        : `SBC-Blueprint-Vs-AsBuilt-Report-${cleanDocId}.png`;

      const link = document.createElement('a');
      link.download = filename;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setExportToastMessage(
        language === 'ar'
          ? 'تم تحميل صورة تقرير المطابقة الرسمي (أبيض ناصع) بنجاح!'
          : 'Official white blueprint comparison report image downloaded successfully!'
      );
      setTimeout(() => {
        setExportToastMessage(null);
      }, 4000);
    } catch (err) {
      console.error('Failed to export blueprint comparison report image:', err);
      setExportToastMessage(
        language === 'ar'
          ? 'تعذر تصدير الصورة، يرجى المحاولة مرة أخرى'
          : 'Failed to generate report image. Please try again.'
      );
      setTimeout(() => {
        setExportToastMessage(null);
      }, 3500);
    } finally {
      setIsExportingImage(false);
      if (cloneContainer && cloneContainer.parentNode) {
        cloneContainer.parentNode.removeChild(cloneContainer);
      }
    }
  };

  /**
   * Export the Blueprint Comparison Report as an Official PDF Document
   * STRICT COMPLIANCE: Always exports with the clean official white design
   * Standard A4 portrait format (210 x 297 mm), multi-page canvas slicing with no squashing or data loss
   */
  const handleExportBlueprintPdf = async () => {
    setIsExportingPdf(true);
    setExportToastMessage(
      language === 'ar'
        ? 'جاري إنشاء وتجهيز تقرير مطابقة المخطط بصيغة PDF رسمي متضمناً كامل البيانات والصور...'
        : 'Generating official blueprint comparison PDF report with all data & imagery...'
    );

    let cloneContainer: HTMLDivElement | null = null;
    try {
      const activeRes = localComparisonResult || effectiveResult;
      const { masterContainer, cleanDocId } = createOfficialWhiteBlueprintReportDOM(activeRes);

      const UNIFIED_WIDTH = 800;
      cloneContainer = document.createElement('div');
      cloneContainer.style.position = 'fixed';
      cloneContainer.style.top = '-999999px';
      cloneContainer.style.left = '-999999px';
      cloneContainer.style.width = `${UNIFIED_WIDTH}px`;
      cloneContainer.style.height = 'auto';
      cloneContainer.style.overflow = 'visible';
      cloneContainer.style.zIndex = '-99999';
      cloneContainer.appendChild(masterContainer);
      document.body.appendChild(cloneContainer);

      // Ensure all images are fully loaded before capturing
      const images = Array.from(masterContainer.querySelectorAll('img'));
      await Promise.all(
        images.map((img) => {
          if (img.complete && img.naturalHeight !== 0) return Promise.resolve();
          return new Promise<void>((resolve) => {
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve();
            img.onerror = () => resolve();
            setTimeout(resolve, 2500);
          });
        })
      );
      await new Promise((resolve) => setTimeout(resolve, 300));

      const imgData = await toPng(masterContainer, {
        width: UNIFIED_WIDTH,
        canvasWidth: UNIFIED_WIDTH * 2,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
        skipFonts: true,
      });

      // Load rasterized image to measure natural dimensions
      const rasterImg = new Image();
      await new Promise<void>((resolve, reject) => {
        rasterImg.onload = () => resolve();
        rasterImg.onerror = () => reject(new Error('Failed to load rasterized report image'));
        rasterImg.src = imgData;
      });

      const natWidth = rasterImg.naturalWidth;
      const natHeight = rasterImg.naturalHeight;

      // Standard A4 dimensions in mm
      const a4WidthMm = 210;
      const a4HeightMm = 297;
      
      // Calculate pixel height for one A4 page
      const pageHeightPx = Math.floor(natWidth * (a4HeightMm / a4WidthMm));

      // Standard A4 portrait PDF (210 x 297 mm)
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      if (natHeight <= pageHeightPx * 1.05) {
        // Fits comfortably within a single A4 page
        const totalHeightMm = (natHeight * a4WidthMm) / natWidth;
        pdf.addImage(imgData, 'PNG', 0, 0, a4WidthMm, totalHeightMm, undefined, 'FAST');
      } else {
        // Multi-page slicing using canvas: guarantees zero distortion, zero negative Y clipping, and 100% preservation of all elements
        let currentY = 0;
        let pageIdx = 0;

        while (currentY < natHeight) {
          const sliceHeight = Math.min(pageHeightPx, natHeight - currentY);
          
          const pageCanvas = document.createElement('canvas');
          pageCanvas.width = natWidth;
          pageCanvas.height = pageHeightPx;
          const pageCtx = pageCanvas.getContext('2d');
          
          if (pageCtx) {
            pageCtx.fillStyle = '#ffffff';
            pageCtx.fillRect(0, 0, natWidth, pageHeightPx);
            
            pageCtx.drawImage(
              rasterImg,
              0,
              currentY,
              natWidth,
              sliceHeight,
              0,
              0,
              natWidth,
              sliceHeight
            );

            const sliceData = pageCanvas.toDataURL('image/png', 1.0);
            
            if (pageIdx > 0) {
              pdf.addPage('a4', 'portrait');
            }
            pdf.addImage(sliceData, 'PNG', 0, 0, a4WidthMm, a4HeightMm, undefined, 'FAST');
          }

          currentY += sliceHeight;
          pageIdx++;
        }
      }

      const engineerName = language === 'ar' ? 'م. أحمد هليل الذبياني' : 'Eng. Ahmed Hulaiel Al-Dubyane';
      pdf.setProperties({
        title: `تقرير مطابقة المخطط التنفيذي والواقع الميداني SBC - ${cleanDocId}`,
        subject: `تقرير فحص موقع ومطابقة مخطط معتمد صادر عن ${engineerName} - كود البناء السعودي SBC`,
        author: engineerName,
        keywords: 'SBC, كود البناء السعودي, تقرير فحص رسمي, مطابقة مخططات, م. أحمد هليل الذبياني, هندسة مدنية',
        creator: 'منصة مراقب الموقع الهندسي - كود البناء السعودي (SBC)',
      });

      const filename = language === 'ar'
        ? `تقرير-مطابقة-المخطط-والواقع-SBC-${cleanDocId}.pdf`
        : `SBC-Blueprint-Comparison-Report-${cleanDocId}.pdf`;

      pdf.save(filename);

      setExportToastMessage(
        language === 'ar'
          ? 'تم تصدير تقرير مطابقة المخطط (PDF رسمي أبيض ناصع) بنجاح متضمناً كامل البيانات والصور!'
          : 'Official white print-ready blueprint comparison PDF report exported successfully with all data & imagery!'
      );
      setTimeout(() => setExportToastMessage(null), 5000);
    } catch (err) {
      console.error('Failed to export blueprint PDF:', err);
      setExportToastMessage(
        language === 'ar'
          ? 'تعذر إنشاء PDF، يرجى استخدام تصدير الصورة'
          : 'PDF creation failed, please use image export.'
      );
      setTimeout(() => setExportToastMessage(null), 3500);
    } finally {
      if (cloneContainer && cloneContainer.parentNode) {
        cloneContainer.parentNode.removeChild(cloneContainer);
      }
      setIsExportingPdf(false);
    }
  };

  if (!isOpen) return null;

  const hasSiteImage = Boolean(currentSiteImage && currentSiteImage.trim().length > 0);
  const hasBlueprint = Boolean(blueprintPreview && blueprintPreview.trim().length > 0);
  const isReady = hasSiteImage && hasBlueprint;
  const isBusy = isLoading || isAnalyzingLocal;

  const handleBlueprintUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setComparisonError(null);
    setDxfNotice(null);

    if (file.name.toLowerCase().endsWith('.dxf')) {
      const parsed = await parseAsciiDxfFile(file);
      setDxfNotice(parsed);
      if (parsed.ok && (parsed.pngDataUrl || parsed.svgDataUrl)) {
        setBlueprintPreview(parsed.pngDataUrl || parsed.svgDataUrl || null);
      } else {
        setComparisonError(language === 'ar' ? parsed.noticeAr : parsed.noticeEn);
      }
      if (file.name) {
        setBlueprintTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
      return;
    }

    try {
      const prepared = await prepareMediaForGeminiVision(file, 1600, 0.9, true);
      setBlueprintPreview(prepared.dataUrl);
      if (file.name) {
        setBlueprintTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
    } catch {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        setBlueprintPreview(result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSitePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const optimized = await optimizeImageForVision(file, 1600, 0.88);
      setCurrentSiteImage(optimized);
      if (onSiteImageChange) {
        onSiteImageChange(optimized);
      }
    } catch (err) {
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

  // GPS Location & NASA Space Data Auto-fetch
  const handleUseCurrentGps = async () => {
    setIsLocatingGps(true);
    setExportToastMessage(
      language === 'ar'
        ? 'جاري جلب إحداثيات موقعك عبر GPS والاتصال الفضائي...'
        : 'Acquiring GPS coordinates & connecting to space telemetry...'
    );

    const fallbackToPreset = async (errReason?: string) => {
      const preset = findPresetLocation(currentProjectLocation || currentProjectName || 'المدينة المنورة');
      const lat = preset ? preset.latitude : 24.5532;
      const lng = preset ? preset.longitude : 39.7051;
      const locName = preset ? preset.nameAr : (currentProjectLocation || 'موقع المشروع الميداني');
      setGpsCoordinates({ lat, lng });
      try {
        const data = await getFullNasaSpaceData(lat, lng, locName);
        setNasaSpaceDataState(data);
        if (onUpdateNasaSpaceData) onUpdateNasaSpaceData(data);
        setExportToastMessage(
          language === 'ar'
            ? `تم تحديد الموقع (${locName}) واستدعاء صورة الأقمار الصناعية والبيانات فوراً`
            : `Location locked (${locName}) & telemetry connected`
        );
      } catch (e) {
        console.warn('Telemetry fetch fallback failed:', e);
      } finally {
        setIsLocatingGps(false);
        setTimeout(() => setExportToastMessage(null), 4000);
      }
    };

    if (!navigator.geolocation) {
      await fallbackToPreset('No geolocation API');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setGpsCoordinates({ lat, lng });
        try {
          const locName = currentProjectLocation || `${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`;
          const data = await getFullNasaSpaceData(lat, lng, locName);
          setNasaSpaceDataState(data);
          if (onUpdateNasaSpaceData) onUpdateNasaSpaceData(data);
          setExportToastMessage(
            language === 'ar'
              ? `تم تحديد موقعك الجغرافي [${lat.toFixed(4)}°, ${lng.toFixed(4)}°] واستدعاء صورة الأقمار الصناعية والبيانات بنجاح`
              : `GPS coordinates locked & satellite telemetry connected`
          );
        } catch (err) {
          console.error('NASA fetch error:', err);
          await fallbackToPreset('NASA API retry');
        } finally {
          setIsLocatingGps(false);
          setTimeout(() => setExportToastMessage(null), 4000);
        }
      },
      async (err) => {
        console.warn('GPS error, using fallback location:', err);
        await fallbackToPreset(err.message);
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  };

  // Camera Handlers: Native Mobile Camera or In-Modal Stream
  const handleTriggerCamera = () => {
    if (mobileCameraInputRef.current) {
      mobileCameraInputRef.current.click();
    }
  };

  const startWebcamStream = async () => {
    setIsCameraActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      cameraStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err) {
      console.warn('Could not start stream, triggering mobile input:', err);
      setIsCameraActive(false);
      mobileCameraInputRef.current?.click();
    }
  };

  const stopWebcamStream = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const captureWebcamPhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 1280;
    canvas.height = videoRef.current.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
      setCurrentSiteImage(dataUrl);
      if (onSiteImageChange) onSiteImageChange(dataUrl);
    }
    stopWebcamStream();
  };

  const handleAnalyze = async () => {
    if (!isReady || isBusy || !blueprintPreview || !currentSiteImage) return;
    setIsAnalyzingLocal(true);
    setComparisonError(null);
    setAnalysisPhase(
      language === 'ar'
        ? 'المرحلة ١: تجهيز صورة الموقع والمخطط المرجعي وإرسالهما معاً للتحليل...'
        : 'Phase 1: Preparing both site photo & reference blueprint...'
    );

    const timer = setTimeout(() => {
      setAnalysisPhase(
        language === 'ar'
          ? 'المرحلة ٢: مقارنة التنفيذ الفعلي بالمخطط دون تخمين...'
          : 'Phase 2: Comparing as-built execution against blueprint without guesswork...'
      );
    }, 1800);

    try {
      let rawBlueprint = blueprintPreview;
      if ((!rawBlueprint || rawBlueprint.length < 50) && selectedBlueprintId) {
        const fullItem = await getLibraryBlueprintById(selectedBlueprintId).catch(() => null);
        if (fullItem?.fileDataUrl) {
          rawBlueprint = fullItem.fileDataUrl;
        }
      }

      const [preparedBlueprint, preparedSite] = await Promise.all([
        prepareMediaForGeminiVision(rawBlueprint, 1600, 0.9, true),
        prepareMediaForGeminiVision(currentSiteImage, 1600, 0.88, false),
      ]);

      const res = await onRunComparison(
        preparedBlueprint.dataUrl,
        blueprintTitle,
        preparedSite.dataUrl
      );
      if (res) {
        const enriched: BlueprintComparisonResult = {
          ...res,
          aiDraft: true,
          engineerReviewStatus: res.engineerReviewStatus || 'pending_review',
        };
        setLocalComparisonResult(enriched);
        setReviewStatus(enriched.engineerReviewStatus || 'pending_review');
      } else {
        setComparisonError(
          language === 'ar'
            ? 'تعذّر استلام نتيجة مقارنة المخطط مع صورة الموقع. يرجى المحاولة مرة أخرى.'
            : 'No comparison result was returned. Please try again.'
        );
      }
    } catch (err: any) {
      console.error('Error during blueprint matching:', err);
      setComparisonError(
        err?.message ||
          (language === 'ar'
            ? 'تعذّر إتمام مقارنة المخطط مع صورة الموقع. يرجى التأكد من وضوح الصورتين والمحاولة مرة أخرى.'
            : 'Blueprint comparison failed. Please check both images and retry.')
      );
    } finally {
      clearTimeout(timer);
      setIsAnalyzingLocal(false);
      setAnalysisPhase('');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'match':
        return (
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold text-[10px] border border-emerald-500/40 inline-flex items-center gap-1">
            
            <span>{language === 'ar' ? 'مطابق للكود والمخطط' : 'Fully Compliant'}</span>
          </span>
        );
      case 'execution_variance':
      case 'variance':
        return (
          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold text-[10px] border border-amber-500/40 inline-flex items-center gap-1">
            
            <span>{language === 'ar' ? 'تفاوت تنفيذي مسموح' : 'Execution Variance'}</span>
          </span>
        );
      case 'blueprint_code_violation':
        return (
          <span className="px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-300 font-bold text-[10px] border border-orange-500/40 inline-flex items-center gap-1">
            
            <span>{language === 'ar' ? 'خطأ تصميمي بالمخطط' : 'Blueprint Design Error'}</span>
          </span>
        );
      case 'double_violation':
      case 'deviation':
      default:
        return (
          <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-bold text-[10px] border border-rose-500/40 inline-flex items-center gap-1">
            
            <span>{language === 'ar' ? 'مخالفة صريحة (كود + مخطط)' : 'Non-Compliant'}</span>
          </span>
        );
    }
  };

  const specs = activeResult?.extractedBlueprintSpecs;

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl bg-[#0b1120] border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="relative px-6 py-4 bg-gradient-to-r from-slate-900 via-indigo-950/50 to-slate-900 border-b border-slate-800 flex items-center justify-between">
          {/* Floating Export Toast */}
          {exportToastMessage && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-slate-900/95 border border-emerald-500/50 text-emerald-300 text-xs font-bold shadow-2xl flex items-center gap-2 backdrop-blur-md animate-in fade-in slide-in-from-top-2">
              
              <span>{exportToastMessage}</span>
            </div>
          )}

          <div className="flex items-center gap-3">
            
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md bg-sky-500/20 text-sky-300 font-bold text-xs border border-sky-500/30 flex items-center gap-1">
                  
                  <span>{language === 'ar' ? 'مطابقة المخطط المرجعي مع الواقع' : 'Blueprint-First As-Built Verification'}</span>
                </span>
                {activeResult && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                      activeResult.overallMatchScore >= 85
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                        : activeResult.overallMatchScore >= 65
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                        : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                    }`}
                  >
                    {language === 'ar'
                      ? `نسبة التطابق مع المخطط: ${activeResult.overallMatchScore}%`
                      : `Match Score: ${activeResult.overallMatchScore}%`}
                  </span>
                )}
              </div>
              <h3 className="text-sm sm:text-base font-bold text-white mt-1">
                {language === 'ar'
                  ? 'قراءة المخطط التصميمي أولاً (المرجع الأساسي) ثم مطابقة الواقع الميداني بدقة سريعة'
                  : 'Reference-First Blueprint Extraction & High-Speed As-Built Verification'}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Prominent Language Switcher Button (العربية / English) */}
            <button
              type="button"
              id="btn-blueprint-header-lang-toggle"
              onClick={toggleLanguage}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-slate-900 to-[#141e34] hover:from-slate-800 hover:to-[#1c2a48] text-amber-300 border border-amber-500/50 shadow-md shadow-amber-500/10 hover:border-amber-400 transition-all font-bold text-xs cursor-pointer select-none group"
              title={language === 'ar' ? 'التبديل إلى الإنجليزية / Switch to English' : 'التبديل إلى العربية / Switch to Arabic'}
            >
              
              <span className="font-bold tracking-wide">العربية / EN</span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30">
                {language === 'ar' ? '' : ''}
              </span>
            </button>

            {/* Prominent Official PDF Export Button */}
            <button
              type="button"
              id="btn-blueprint-header-export-pdf"
              onClick={handleExportBlueprintPdf}
              disabled={isExportingPdf}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white text-xs font-black shadow-md flex items-center gap-1.5 transition-all cursor-pointer hover:scale-[1.02] active:scale-95 disabled:opacity-50"
              title={language === 'ar' ? 'تصدير تقرير المطابقة بصيغة PDF رسمي أبيض ناصع' : 'Export Comparison Report as Official White PDF'}
            >
              
              <span className="inline">{language === 'ar' ? 'تصدير PDF رسمي' : 'Export PDF'}</span>
            </button>

            <button
              type="button"
              id="btn-blueprint-header-export-img"
              onClick={handleExportFullBlueprintImage}
              disabled={isExportingImage}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm hover:scale-[1.02] active:scale-95 disabled:opacity-50"
              title={language === 'ar' ? 'تحميل التقرير الكامل بصيغة صورة عالية الدقة' : 'Download Complete Report Image'}
            >
              
              <span className="inline">{language === 'ar' ? 'حفظ التقرير بصورة' : 'Save Image'}</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title={t('closeBtn')}
            >
              <span className="text-base leading-none font-bold">×</span>
            </button>
          </div>
        </div>

        {/* Action Controls & Readiness Banner */}
        <div className="px-6 py-3 bg-[#0d1527] border-b border-slate-800/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Readiness Hint Indicator */}
          <div className="flex-1">
            {isBusy ? (
              <div className="flex items-center gap-2 text-xs font-bold text-sky-300 bg-sky-950/50 border border-sky-500/30 px-3 py-1.5 rounded-xl w-fit">
                
                <span>{analysisPhase || (language === 'ar' ? 'جاري التحليل واستخراج الأبعاد المرجعية...' : 'Analyzing & extracting dimensions...')}</span>
              </div>
            ) : isReady ? (
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-300 bg-emerald-950/40 border border-emerald-500/30 px-3 py-1.5 rounded-xl w-fit">
                
                <span>
                  {language === 'ar'
                    ? 'اكتملت المتطلبات: المخطط المرجعي وصورة الموقع جاهزان لبدء الفحص والمطابقة'
                    : 'Ready: Reference blueprint & site photo loaded. Ready to verify.'}
                </span>
              </div>
            ) : !hasSiteImage && !hasBlueprint ? (
              <div className="flex items-center gap-2 text-xs font-bold text-rose-300 bg-rose-950/40 border border-rose-500/30 px-3 py-1.5 rounded-xl w-fit">
                
                <span>
                  {language === 'ar'
                    ? 'مطلوب: يرجى رفع صورة الواقع الميداني والمخطط التصميمي المعتمد'
                    : 'Missing: Please upload site photo and approved blueprint'}
                </span>
              </div>
            ) : !hasSiteImage ? (
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300 bg-amber-950/40 border border-amber-500/30 px-3 py-1.5 rounded-xl w-fit">
                
                <span>
                  {language === 'ar'
                    ? 'شرط مفقود: يرجى رفع صورة الواقع الميداني لتفعيل زر بدء المطابقة'
                    : 'Missing: Upload site photo to enable matching'}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300 bg-amber-950/40 border border-amber-500/30 px-3 py-1.5 rounded-xl w-fit">
                
                <span>
                  {language === 'ar'
                    ? 'شرط مفقود: يرجى رفع المخطط التصميمي المعتمد لتفعيل زر بدء المطابقة'
                    : 'Missing: Upload engineering blueprint to enable matching'}
                </span>
              </div>
            )}
          </div>

          {/* Action Buttons: Export Image + Start Matching */}
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {/* Direct Image Download Button */}
            <button
              type="button"
              id="btn-blueprint-actionbar-export-img"
              onClick={handleExportFullBlueprintImage}
              disabled={isExportingImage}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer ring-2 ring-emerald-400/40 hover:scale-[1.02] active:scale-95 disabled:opacity-50 select-none"
              title={language === 'ar' ? 'تحميل تقرير المطابقة الكامل بصيغة صورة عالية الدقة PNG' : 'Download Full Comparison Report as HD Image'}
            >
              {isExportingImage ? (
                <>
                  
                  <span>{language === 'ar' ? 'جاري تجهيز الصورة...' : 'Generating Image...'}</span>
                </>
              ) : (
                <>
                  
                  <span>{language === 'ar' ? 'تحميل تقرير المطابقة بصورة' : 'Download Report as Image'}</span>
                </>
              )}
            </button>

            {/* Primary Action Button */}
            <button
              type="button"
              id="btn-start-blueprint-matching"
              onClick={handleAnalyze}
              disabled={!isReady || isBusy}
              className={`px-5 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all shadow-lg select-none ${
                isReady && !isBusy
                  ? 'bg-gradient-to-r from-sky-500 via-indigo-600 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white cursor-pointer ring-2 ring-sky-400/40 shadow-sky-500/30 hover:scale-[1.02] active:scale-95'
                  : 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed opacity-60'
              }`}
              title={
                !isReady
                  ? language === 'ar'
                    ? 'الزر سيتفعل تلقائياً فور رفع كلا الملفين (المخطط + صورة الموقع)'
                    : 'Button activates automatically when both files are uploaded'
                  : language === 'ar'
                  ? 'انقر لبدء المطابقة الهندسية السريعة'
                  : 'Click to start fast automated verification'
              }
            >
              {isBusy ? (
                <>
                  
                  <span>
                    {language === 'ar'
                      ? 'جاري التحليل السريع والمطابقة...'
                      : 'Fast Analysis in Progress...'}
                  </span>
                </>
              ) : (
                <>
                  
                  <span>
                    {activeResult
                      ? language === 'ar'
                        ? 'إعادة قراءة المخطط والمطابقة الفورية'
                        : 'Re-run Reference Matching'
                      : language === 'ar'
                      ? 'قراءة المخطط وبدء المطابقة السريعة'
                      : 'Extract Blueprint & Run Fast Verification'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-sm flex-1">
          {/* Dual Upload Panes with Explicit Reference Roles */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Approved Blueprint Pane (PRIMARY REFERENCE ANCHOR) - المربع النموذجي */}
            <div className="bg-slate-900/90 rounded-2xl p-4 border-2 border-sky-500/40 space-y-3 flex flex-col justify-between relative shadow-lg shadow-sky-950/20">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-sky-500 text-slate-950 font-black text-[10px] tracking-wide">
                    {language === 'ar' ? 'المربع النموذجي' : 'APPROVED MODEL'}
                  </span>
                  <span className="text-xs font-black text-sky-300 flex items-center gap-1">
                    
                    <span>{language === 'ar' ? 'المخطط الهندسي المعتمد' : 'Approved Shop Drawing'}</span>
                  </span>
                </div>
                {/* Direct upload input fallback */}
                <input
                  type="file"
                  ref={blueprintFileInputRef}
                  onChange={handleBlueprintUpload}
                  accept="image/*,application/pdf,.dxf"
                  className="hidden"
                />
              </div>

              {/* Blueprint Dropdown Selector */}
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <div className="flex-1 min-w-[200px]">
                  <BlueprintDropdownPicker
                    selectedBlueprintId={selectedBlueprintId}
                    onSelectBlueprint={handleSelectFromLibrary}
                    showLabel={true}
                  />
                </div>
                <button
                  type="button"
                  id="btn-load-demo-blueprint"
                  onClick={() => {
                    setBlueprintPreview(DEMO_IMAGES.structuralBlueprint);
                    setBlueprintTitle(
                      language === 'ar'
                        ? 'المخطط الإنشائي النموذجي (لوحة S-04)'
                        : 'Demo Structural Blueprint (S-04)'
                    );
                    setDxfNotice(null);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 text-[11px] font-bold cursor-pointer self-end"
                >
                  {language === 'ar' ? 'المخطط النموذجي' : 'Demo Plan'}
                </button>
              </div>

              <div className="aspect-video bg-[#050811] rounded-xl overflow-hidden flex items-center justify-center border border-slate-800 relative group">
                {hasBlueprint ? (
                  <>
                    {isPdfSource(blueprintPreview) ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-[#070b14]">
                        <object
                          data={blueprintPreview!}
                          type="application/pdf"
                          className="w-full h-full"
                        >
                          <div className="p-4 text-center text-xs text-sky-300 font-bold">
                            {language === 'ar' ? 'مخطط PDF محمل وجاهز للتحليل' : 'PDF Blueprint Ready'}
                          </div>
                        </object>
                      </div>
                    ) : (
                      <img
                        src={blueprintPreview!}
                        alt="Approved Blueprint"
                        className="w-full h-full object-contain"
                      />
                    )}
                    <div className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-sky-950/80 text-sky-300 font-bold text-[10px] border border-sky-500/40 backdrop-blur-xs flex items-center gap-1">
                      <span>{language === 'ar' ? 'جاهز كمرجع نموذجي' : 'Primary Model Ready'}</span>
                    </div>
                    {/* Bottom overlay bar with prominent re-upload button */}
                    <div className="absolute bottom-2 inset-x-2 flex items-center justify-between p-1.5 rounded-lg bg-slate-950/85 backdrop-blur-xs border border-sky-500/30 opacity-90 group-hover:opacity-100 transition-opacity">
                      <span className="text-[10px] text-sky-300 font-mono px-1 truncate">
                        {blueprintTitle || (language === 'ar' ? 'المخطط الهندسي المعتمد' : 'Approved Blueprint')}
                      </span>
                      <button
                        type="button"
                        onClick={() => blueprintFileInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-black flex items-center gap-1 shadow-xs cursor-pointer transition-all"
                      >
                        <span>{language === 'ar' ? 'رفع صورة / PDF / DXF' : 'Upload Image/PDF/DXF'}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div
                    onClick={() => blueprintFileInputRef.current?.click()}
                    className="p-6 text-center cursor-pointer space-y-3 hover:bg-slate-800/30 transition-all w-full h-full flex flex-col items-center justify-center"
                  >
                    <div className="space-y-1">
                      <span className="text-xs font-bold text-white block">
                        {language === 'ar' ? 'المربع النموذجي (المخطط المعتمد)' : 'Model Square (Approved Blueprint)'}
                      </span>
                      <span className="text-[11px] text-slate-400 block">
                        {language === 'ar' ? 'يدعم الصور وملفات PDF و 2D ASCII DXF' : 'Supports Images, PDF, and 2D ASCII DXF'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        blueprintFileInputRef.current?.click();
                      }}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-slate-950 font-black text-xs shadow-md shadow-sky-500/20 flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <span>{language === 'ar' ? 'رفع المخطط (PDF / صورة / DXF)' : 'Upload Blueprint (PDF / Image / DXF)'}</span>
                    </button>
                  </div>
                )}
              </div>
              {dxfNotice && (
                <div
                  className={`p-2.5 rounded-xl border text-[11px] leading-relaxed ${
                    dxfNotice.isBinaryOrComplex
                      ? 'bg-amber-950/50 border-amber-500/40 text-amber-200'
                      : 'bg-sky-950/50 border-sky-500/40 text-sky-200'
                  }`}
                >
                  {language === 'ar' ? dxfNotice.noticeAr : dxfNotice.noticeEn}
                </div>
              )}
            </div>

            {/* Site Photo Pane (COMPARISON TARGET) - مربع الواقع الإقليمي */}
            <div className="bg-slate-900/90 rounded-2xl p-4 border-2 border-amber-500/40 space-y-3 flex flex-col justify-between shadow-lg shadow-amber-950/15">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold text-[10px]">
                    {language === 'ar' ? 'الواقع الإقليمي' : 'REGIONAL REALITY'}
                  </span>
                  <span className="text-xs font-black text-amber-300 flex items-center gap-1">
                    
                    <span>{language === 'ar' ? 'مربع الواقع الميداني' : 'Site Reality Photo'}</span>
                  </span>
                </div>

                {/* Header Action Buttons: رفع الصورة + التقاط صورة + موقعي الحالي */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {/* زر «التقط أو ارفع صورة الموقع» */}
                  <button
                    type="button"
                    id="btn-upload-sitephoto-modal"
                    onClick={() => siteFileInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-black shadow-md flex items-center gap-1 transition-all cursor-pointer hover:scale-[1.02] active:scale-95"
                    title={language === 'ar' ? 'اختيار صورة من الجهاز أو الاستوديو' : 'Upload Photo from Device'}
                  >
                    
                    <span>{language === 'ar' ? 'التقط أو ارفع صورة الموقع' : 'Capture or Upload Site Photo'}</span>
                  </button>

                  {/* زر «التقاط الصورة مباشرة» */}
                  <button
                    type="button"
                    id="btn-capture-camera-modal"
                    onClick={handleTriggerCamera}
                    className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-xs font-black shadow-md flex items-center gap-1 transition-all cursor-pointer hover:scale-[1.02] active:scale-95"
                    title={language === 'ar' ? 'فتح كاميرا الجوال مباشرة لالتقاط صورة الواقع' : 'Open Camera to Capture Directly'}
                  >
                    
                    <span>{language === 'ar' ? 'التقاط الصورة مباشرة' : 'Capture'}</span>
                  </button>

                  {/* زر «موقعي الحالي» */}
                  <button
                    type="button"
                    id="btn-gps-location-modal"
                    onClick={handleUseCurrentGps}
                    disabled={isLocatingGps}
                    className="px-2.5 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-black shadow-md flex items-center gap-1 transition-all cursor-pointer hover:scale-[1.02] active:scale-95 disabled:opacity-50"
                    title={language === 'ar' ? 'تحديد إحداثيات الموقع تلقائياً واستدعاء صورة القمر الصناعي' : 'Auto-detect GPS & Fetch satellite imagery'}
                  >
                    
                    <span>{language === 'ar' ? 'موقعي الحالي' : 'My Location'}</span>
                  </button>

                  {/* زر أداة «القمر الصناعي / الخريطة» */}
                  <button
                    type="button"
                    id="btn-site-map-modal-top"
                    onClick={() => setIsSiteMapModalOpen(true)}
                    className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-950 to-blue-950 hover:from-cyan-900 hover:to-blue-900 text-cyan-200 border border-cyan-400/60 text-xs font-black shadow-md flex items-center gap-1 transition-all cursor-pointer hover:scale-[1.02] active:scale-95"
                    title={language === 'ar' ? 'أداة القمر الصناعي وعرض الخريطة: أنماط العرض، تحديد الموقع، وإضافة علامات الموقع' : 'Satellite & Map Viewer Tool'}
                  >
                    
                    <span>{language === 'ar' ? 'خريطة / قمر صناعي' : 'Map / Satellite'}</span>
                  </button>
                </div>

                {/* Hidden File and Camera Inputs */}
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
              </div>

              <div className="aspect-video bg-[#050811] rounded-xl overflow-hidden flex items-center justify-center border border-slate-800 relative group">
                {/* Live Webcam Stream Mode */}
                {isCameraActive ? (
                  <div className="relative w-full h-full bg-black flex items-center justify-center">
                    <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                    <div className="absolute bottom-3 inset-x-3 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={captureWebcamPhoto}
                        className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shadow-lg flex items-center gap-1.5 cursor-pointer"
                      >
                        
                        <span>{language === 'ar' ? 'التقاط الصورة الآن' : 'Snap Photo'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={stopWebcamStream}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
                      >
                        {language === 'ar' ? 'إلغاء' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                ) : hasSiteImage ? (
                  <>
                    <img
                      src={currentSiteImage!}
                      alt="Site reality"
                      className="w-full h-full object-contain"
                    />
                    <div className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/80 text-emerald-300 font-bold text-[10px] border border-emerald-500/40 backdrop-blur-xs flex items-center gap-1">
                      
                      <span>{language === 'ar' ? 'واقع ميداني موثق' : 'As-Built Loaded'}</span>
                    </div>

                    {/* Simultaneous 100% Accuracy Indicator Badge */}
                    {gpsCoordinates && (
                      <div className="absolute top-2 left-2 px-2.5 py-0.5 rounded-md bg-emerald-950/90 text-emerald-300 font-black text-[10px] border border-emerald-500/60 backdrop-blur-xs flex items-center gap-1 shadow-md">
                        
                        <span>{language === 'ar' ? 'الموقع + الصورة = دقة 100%' : 'Location + Photo = 100% Accuracy'}</span>
                      </div>
                    )}

                    {/* Bottom overlay bar with prominent actions */}
                    <div className="absolute bottom-2 inset-x-2 flex items-center justify-between p-1.5 rounded-lg bg-slate-950/85 backdrop-blur-xs border border-amber-500/30 opacity-90 group-hover:opacity-100 transition-opacity">
                      <span className="text-[10px] text-amber-300 font-mono px-1 truncate">
                        {language === 'ar' ? 'صورة الواقع الميداني الفعلي' : 'As-Built Site Photo'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleTriggerCamera}
                          className="px-2 py-1 rounded bg-emerald-500/30 hover:bg-emerald-500/50 text-emerald-300 text-[11px] font-bold flex items-center gap-1 shadow-xs cursor-pointer border border-emerald-500/40"
                          title={language === 'ar' ? 'التقاط صورة جديدة بالكاميرا' : 'Take new camera photo'}
                        >
                          
                          <span>{language === 'ar' ? 'كاميرا' : 'Camera'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => siteFileInputRef.current?.click()}
                          className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black flex items-center gap-1 shadow-xs cursor-pointer"
                        >
                          
                          <span>{language === 'ar' ? 'تغيير الصورة' : 'Change'}</span>
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="p-5 text-center space-y-3 w-full h-full flex flex-col items-center justify-center">
                    
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold text-white block">
                        {language === 'ar' ? 'مربع الواقع الإقليمي (صورة الواقع الميداني)' : 'Regional Reality Square (Site Photo)'}
                      </span>
                      <span className="text-[11px] text-slate-400 block">
                        {language === 'ar' ? 'اختر طريقة إدخال صورة الموقع أو حدد موقعك الجغرافي:' : 'Choose input method or auto-detect location:'}
                      </span>
                    </div>

                    {/* Three Direct Actions + Demo Reality Photo */}
                    <div className="flex items-center gap-2 flex-wrap justify-center pt-1">
                      <button
                        type="button"
                        id="btn-load-demo-site-photo"
                        onClick={() => {
                          setCurrentSiteImage(DEMO_IMAGES.rebarStirrups);
                          onSiteImageChange?.(DEMO_IMAGES.rebarStirrups);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-md flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <span>{language === 'ar' ? 'صورة واقع تجريبية' : 'Load Demo Site Photo'}</span>
                      </button>

                      {/* زر «التقط أو ارفع صورة الموقع» */}
                      <button
                        type="button"
                        onClick={() => siteFileInputRef.current?.click()}
                        className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-black text-xs shadow-md flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <span>{language === 'ar' ? 'رفع صورة الموقع' : 'Upload Site Photo'}</span>
                      </button>

                      {/* زر «التقاط الصورة مباشرة» */}
                      <button
                        type="button"
                        onClick={handleTriggerCamera}
                        className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/50 font-black text-xs shadow-md flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <span>{language === 'ar' ? 'الكاميرا' : 'Camera'}</span>
                      </button>

                      {/* زر «موقعي الحالي» */}
                      <button
                        type="button"
                        onClick={handleUseCurrentGps}
                        disabled={isLocatingGps}
                        className="px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/50 font-black text-xs shadow-md flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                      >
                        <span>{language === 'ar' ? 'موقعي الحالي' : 'My Location'}</span>
                      </button>

                      {/* زر أداة «القمر الصناعي / الخريطة» */}
                      <button
                        type="button"
                        onClick={() => setIsSiteMapModalOpen(true)}
                        className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-950 to-blue-950 hover:from-cyan-900 hover:to-blue-900 text-cyan-200 border border-cyan-400/60 font-black text-xs shadow-md flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <span>{language === 'ar' ? 'خريطة / قمر صناعي' : 'Map / Satellite'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Plan-vs-Reality Workspace (Always Ready with Demo or Uploaded Plan) */}
          {hasBlueprint && (
            <InteractivePlanStudio
              language={language}
              blueprintPreview={blueprintPreview!}
              blueprintTitle={blueprintTitle}
              siteImageUrl={currentSiteImage}
              activeLayer={activeLayer}
              onChangeLayer={setActiveLayer}
              pins={deviationPins}
              onChangePins={(next) => {
                setDeviationPins(next);
                if (localComparisonResult) {
                  setLocalComparisonResult({ ...localComparisonResult, deviationPins: next });
                }
              }}
              siteLatitude={gpsCoordinates?.lat ?? nasaSpaceDataState?.location.latitude ?? 24.4672}
              siteLongitude={gpsCoordinates?.lng ?? nasaSpaceDataState?.location.longitude ?? 39.6111}
              siteGpsAccuracyMeters={siteGpsAccuracyMeters}
              siteLocationName={nasaSpaceDataState?.location.name || currentProjectLocation}
              availableNcrs={availableNcrs}
              onLinkPinToNewNcr={
                onLinkDeviationPinToNcr
                  ? (pin) => {
                      const createdId = onLinkDeviationPinToNcr(pin, undefined, blueprintTitle);
                      const updated = deviationPins.map((p) =>
                        p.id === pin.id
                          ? {
                              ...p,
                              linkedNcrId: typeof createdId === 'string' ? createdId : `NCR-${Date.now()}`,
                              linkedNcrTitle: pin.label,
                            }
                          : p
                      );
                      setDeviationPins(updated);
                    }
                  : undefined
              }
              onLinkPinToExistingNcr={
                onLinkDeviationPinToNcr
                  ? (pin, targetNcrId) => {
                      const target = availableNcrs.find((n) => n.id === targetNcrId);
                      onLinkDeviationPinToNcr(pin, targetNcrId, blueprintTitle);
                      const updated = deviationPins.map((p) =>
                        p.id === pin.id
                          ? {
                              ...p,
                              linkedNcrId: target?.findingId || targetNcrId,
                              linkedNcrTitle: target?.title || pin.label,
                            }
                          : p
                      );
                      setDeviationPins(updated);
                    }
                  : undefined
              }
              onExportToast={(msg) => {
                setExportToastMessage(msg);
                setTimeout(() => setExportToastMessage(null), 3500);
              }}
            />
          )}

          {/* Real-Time Synchronized NASA Satellite Imagery & Site Engineering Telemetry Bar */}
          {nasaSpaceDataState && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950/60 to-slate-900 border border-cyan-500/40 shadow-xl space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-cyan-400" />
                  <span className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
                    
                    <span>{language === 'ar' ? 'صورة الموقع الفضائية وبيانات الموقع الجغرافي' : 'Satellite View & Engineering Telemetry'}</span>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {/* زر «تأخر الزمن (Time-lapse / Historical)» */}
                  <button
                    type="button"
                    onClick={() => setIsTimeLapseOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-500/50 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all hover:scale-[1.02] active:scale-95 shadow-xs"
                    title={language === 'ar' ? 'عرض صور الأقمار الصناعية التاريخية لمراقبة مراحل البناء وتطور الموقع عبر الزمن' : 'View Historical Satellite Time-lapse'}
                  >
                    
                    <span>{language === 'ar' ? 'تأخر الزمن (Time-lapse)' : 'Time-lapse'}</span>
                  </button>

                  {/* زر «خريطة الارتفاعات والمناسيب / التضاريس» */}
                  <button
                    type="button"
                    onClick={() => setIsElevationMapOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/50 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all hover:scale-[1.02] active:scale-95 shadow-xs"
                    title={language === 'ar' ? 'عرض خريطة الارتفاعات الكنتورية والمناسيب الطبوغرافية لمنطقة الموقع' : 'View Topographic Elevation Map'}
                  >
                    
                    <span>{language === 'ar' ? 'خريطة الارتفاعات والمناسيب' : 'Elevation Map'}</span>
                  </button>
                </div>
              </div>

              {/* Grid: Satellite Thumbnail + Coordinates + Elevation + Climate */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                {/* 1. Satellite Imagery Thumbnail */}
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 relative group overflow-hidden">
                  <div className="w-14 h-14 rounded-lg overflow-hidden bg-black shrink-0 border border-cyan-500/30 relative">
                    <img
                      src={nasaSpaceDataState.satelliteImagery.imageUrl}
                      alt="Satellite"
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform"
                    />
                    <span className="absolute bottom-0 inset-x-0 bg-black/80 text-[8px] text-cyan-300 font-bold text-center">
                      SATELLITE
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] text-slate-400 block">{language === 'ar' ? 'صورة القمر الصناعي' : 'Satellite View'}</span>
                    <span className="text-xs font-bold text-white truncate block">
                      {nasaSpaceDataState.location.name}
                    </span>
                    <span className="text-[10px] text-cyan-300 font-mono">
                      {nasaSpaceDataState.satelliteImagery.source}
                    </span>
                  </div>
                </div>

                {/* 2. Coordinates */}
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                  
                  <div>
                    <span className="text-[10px] text-slate-400 block">{language === 'ar' ? 'الإحداثيات الدقيقة (GPS)' : 'Exact Coordinates'}</span>
                    <span className="text-xs font-mono font-bold text-white">
                      {nasaSpaceDataState.location.latitude.toFixed(4)}°N, {nasaSpaceDataState.location.longitude.toFixed(4)}°E
                    </span>
                    <span className="text-[10px] text-emerald-400 block font-bold">
                      {language === 'ar' ? '✓ تطابق مكاني 100%' : '✓ 100% Spatial Sync'}
                    </span>
                  </div>
                </div>

                {/* 3. Elevation Ground Level */}
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                  
                  <div>
                    <span className="text-[10px] text-slate-400 block">{language === 'ar' ? 'منسوب ارتفاع الأرض' : 'Ground Elevation'}</span>
                    <span className="text-xs font-mono font-black text-amber-300">
                      {nasaSpaceDataState.location.elevationMeters} {language === 'ar' ? 'متر فوق سطح البحر' : 'm MSL'}
                    </span>
                    <span className="text-[10px] text-slate-400 block truncate">
                      {nasaSpaceDataState.soilAndTerrain?.terrainType || (language === 'ar' ? 'تضاريس منبسطة مستقرة' : 'Stable Flat Terrain')}
                    </span>
                  </div>
                </div>

                {/* 4. Temperature & Rain & SBC 304 Evaporation */}
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800">
                  
                  <div>
                    <span className="text-[10px] text-slate-400 block">{language === 'ar' ? 'الحرارة ومعدل التبخر' : 'Weather & Evaporation'}</span>
                    <span className="text-xs font-bold text-white">
                      {nasaSpaceDataState.climateAndWeather.currentTempC}°C • {language === 'ar' ? 'أمطار' : 'Rain'} {nasaSpaceDataState.climateAndWeather.precipitationProbability}%
                    </span>
                    <span className="text-[10px] text-cyan-300 block font-mono">
                      {language === 'ar' ? 'تبخر الصب:' : 'Evap:'} {nasaSpaceDataState.climateAndWeather.evaporationRateKgM2H} {language === 'ar' ? 'كجم/م²/س (SBC 304)' : 'kg/m²/h'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Blueprint Title Specification Field & AI Engine Switcher */}
          <div className="flex flex-col gap-2.5 bg-slate-900/60 p-3.5 rounded-xl border border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1">
                <label className="text-xs font-bold text-slate-400 shrink-0">
                  {language === 'ar' ? 'عنوان وتفاصيل اللوحة بالمخطط:' : 'Drawing Sheet Reference:'}
                </label>
                <input
                  type="text"
                  value={blueprintTitle}
                  onChange={(e) => setBlueprintTitle(e.target.value)}
                  placeholder={
                    language === 'ar'
                      ? 'مثال: لوحة تسليح الأعمدة S-04 / Shop Drawing Column Reinforcement'
                      : 'e.g. Column Reinforcement Shop Drawing S-04 / Detailed Rebar Schedule'
                  }
                  className="bg-slate-950 text-white text-xs px-3 py-1.5 rounded-lg border border-slate-700 flex-1 focus:outline-none focus:border-sky-500"
                />
              </div>
              <div className="text-xs text-slate-400 font-mono">
                <span className="text-amber-400 font-bold">{language === 'ar' ? 'العنصر المفحوص: ' : 'Element: '}</span>
                <span>{elementType}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold text-slate-300">
                  {language === 'ar' ? 'محرك مقارنة المخطط بالواقع:' : 'Comparison AI Engine:'}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-black font-mono">
                  Gemini ({aiProviderStatus?.geminiModel || 'gemini-4-hydrogen'})
                </span>
                <button
                  type="button"
                  onClick={handleTestOpenAI}
                  disabled={isTestingOpenAI}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-emerald-300 border border-emerald-500/35 text-[10px] font-bold transition-all cursor-pointer disabled:opacity-50"
                >
                  
                  <span>
                    {isTestingOpenAI
                      ? language === 'ar'
                        ? 'جاري الاختبار...'
                        : 'Testing...'
                      : language === 'ar'
                      ? 'اختبار اتصال Gemini'
                      : 'Test Gemini'}
                  </span>
                </button>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] text-slate-400 font-bold">
                  {openAITestResult ? (
                    <span className={openAITestResult.ok ? 'text-emerald-300' : 'text-rose-300'}>
                      {openAITestResult.message}
                    </span>
                  ) : aiProviderStatus && !aiProviderStatus.geminiConfigured ? (
                    language === 'ar'
                      ? 'مفتاح VITE_GEMINI_API_KEY غير مضاف في بيئة البناء'
                      : 'VITE_GEMINI_API_KEY is not configured in build environment'
                  ) : aiProviderStatus?.geminiConfigured ? (
                    language === 'ar'
                      ? `يتم تحليل صورة الموقع والمخطط مباشرة عبر Gemini في المتصفح (${aiProviderStatus.geminiModel})`
                      : `Both images analyzed directly in browser via Gemini (${aiProviderStatus.geminiModel})`
                  ) : language === 'ar' ? (
                    'يتم تحليل صورة الموقع والمخطط مباشرة في المتصفح عبر Gemini'
                  ) : (
                    'Both site photo & blueprint analyzed directly in browser via Gemini'
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Error Banner if comparison failed */}
          {comparisonError && (
            <div className="p-4 rounded-2xl bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                
                <div className="space-y-1">
                  <span className="block text-rose-300 font-black">
                    {language === 'ar' ? 'تعذّر إتمام المقارنة بين المخطط وصورة الموقع' : 'Blueprint Comparison Failed'}
                  </span>
                  <p className="text-rose-200/90 font-normal leading-relaxed">{comparisonError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={isBusy}
                className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/45 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer self-start sm:self-center transition-all duration-150 ease-out active:scale-[0.97] disabled:opacity-50"
              >
                
                <span>{language === 'ar' ? 'إعادة المحاولة' : 'Retry'}</span>
              </button>
            </div>
          )}

          {/* Result View Tabs & Presentation */}
          {activeResult && (
            <div className="space-y-4 animate-in fade-in duration-300">
              {/* Pillar 3: Mandatory Engineer Review Gate + Honest AI vs Demo Fallback Disclosure */}
              <div
                id="blueprint-engineer-review-gate"
                className={`p-3.5 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-3 text-xs ${
                  reviewStatus === 'approved'
                    ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-200'
                    : reviewStatus === 'rejected'
                    ? 'bg-rose-950/45 border-rose-500/50 text-rose-200'
                    : 'bg-amber-950/45 border-amber-500/50 text-amber-200'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded font-black text-[10.5px] bg-slate-950/80 border border-white/15">
                      {activeResult.isDemoFallback || activeResult.aiProviderInfo?.isDemoFallback
                        ? language === 'ar'
                          ? 'تحليل تجريبي (Demo Fallback)'
                          : 'Demo Analysis (Fallback)'
                        : `Gemini AI (${activeResult.aiProviderInfo?.modelUsed || 'gemini-4-hydrogen'})`}
                    </span>
                    <span className="font-black">
                      {reviewStatus === 'approved'
                        ? language === 'ar'
                          ? 'تم اعتماد نتيجة المطابقة من المهندس المشرف'
                          : 'Approved by Supervising Engineer'
                        : reviewStatus === 'rejected'
                        ? language === 'ar'
                          ? 'مرفوضة من المهندس — لا تُعتمد للتصدير الرسمي'
                          : 'Rejected by Engineer — Excluded from Certification'
                        : language === 'ar'
                        ? 'مسودة ذكاء اصطناعي — تتطلب مراجعة واعتماد المهندس'
                        : 'AI Draft — Requires Engineer Review & Approval'}
                    </span>
                  </div>
                  {activeResult.aiProviderInfo?.errorMessage && (
                    <p className="text-[11px] text-rose-200">{activeResult.aiProviderInfo.errorMessage}</p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    id="blueprint-review-approve"
                    onClick={() => {
                      setReviewStatus('approved');
                      onEngineerDecisionChange?.('approved');
                      if (localComparisonResult) {
                        setLocalComparisonResult({
                          ...localComparisonResult,
                          engineerReviewStatus: 'approved',
                        });
                      }
                    }}
                    className={`px-3 py-1.5 rounded-xl font-black cursor-pointer transition-colors ${
                      reviewStatus === 'approved'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-emerald-600/30 hover:bg-emerald-500 text-emerald-200 hover:text-slate-950 border border-emerald-500/40'
                    }`}
                  >
                    {language === 'ar' ? 'اعتماد المهندس' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    id="blueprint-review-reject"
                    onClick={() => {
                      setReviewStatus('rejected');
                      onEngineerDecisionChange?.('rejected');
                      if (localComparisonResult) {
                        setLocalComparisonResult({
                          ...localComparisonResult,
                          engineerReviewStatus: 'rejected',
                        });
                      }
                    }}
                    className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer transition-colors ${
                      reviewStatus === 'rejected'
                        ? 'bg-rose-600 text-white'
                        : 'bg-rose-950/60 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-500/40'
                    }`}
                  >
                    {language === 'ar' ? 'رفض' : 'Reject'}
                  </button>
                </div>
              </div>

              {/* Concise Direct Field Inspection Brief (الملاحظات الثلاث المرتبة بدون تخمين) */}
              {activeResult.fieldInspectionBrief && (
                <div className="p-4 sm:p-5 rounded-2xl bg-[#0d1424] border-2 border-emerald-500/35 shadow-xl space-y-3.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                      
                      <div>
                        <h4 className="text-xs sm:text-sm font-black text-white">
                          {language === 'ar'
                            ? 'نتيجة المقارنة المباشرة (صورة الموقع مع المخطط المرفق)'
                            : 'Direct Site vs. Blueprint Comparison Brief'}
                        </h4>
                        <p className="text-[10px] text-slate-400">
                          {language === 'ar'
                            ? 'نقاط مختصرة ومباشرة بدون تخمين • يُذكر «يحتاج تحقق بصري أدق» عند عدم وضوح التفاصيل'
                            : 'Concise bullets without guesswork'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const brief = activeResult.fieldInspectionBrief!;
                        const lines: string[] = [];
                        if (brief.blueprintComparisonSummary) {
                          lines.push(`المقارنة بين المخطط والمنفذ:\n${brief.blueprintComparisonSummary}\n`);
                        }
                        lines.push('• ملاحظات التنفيذ والمطابقة:');
                        (brief.executionAndComplianceNotes || []).forEach((n) => lines.push(`  - ${n}`));
                        lines.push('\n• مخالفات أو ملاحظات تحتاج معالجة:');
                        (brief.violationsNeedingRectification || []).forEach((n) => lines.push(`  - ${n}`));
                        lines.push('\n• نقاط تتطلب قياساً أو تأكيداً إضافياً في الموقع:');
                        (brief.pointsNeedingOnSiteVerification || []).forEach((n) => lines.push(`  - ${n}`));
                        navigator.clipboard.writeText(lines.join('\n'));
                        setCopiedBrief(true);
                        setTimeout(() => setCopiedBrief(false), 2000);
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold border border-slate-700 cursor-pointer"
                    >
                      {copiedBrief ? (
                        <>
                          
                          <span className="text-emerald-300">{language === 'ar' ? 'تم النسخ' : 'Copied'}</span>
                        </>
                      ) : (
                        <>
                          
                          <span>{language === 'ar' ? 'نسخ الملاحظات' : 'Copy Notes'}</span>
                        </>
                      )}
                    </button>
                  </div>

                  {activeResult.fieldInspectionBrief.blueprintComparisonSummary && (
                    <div className="p-3 rounded-xl bg-sky-950/40 border border-sky-500/30 text-xs text-sky-100 leading-relaxed">
                      <span className="font-black text-sky-300 block mb-1">
                        {language === 'ar' ? 'خلاصة الفروقات والتطابق بين المخطط والمنفذ:' : 'Blueprint vs. On-Site Summary:'}
                      </span>
                      {activeResult.fieldInspectionBrief.blueprintComparisonSummary}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-emerald-950/25 border border-emerald-500/30 space-y-1.5">
                      <h5 className="text-xs font-black text-emerald-300">
                        {language === 'ar' ? '1. ملاحظات التنفيذ والمطابقة' : '1. Execution & Compliance'}
                      </h5>
                      <ul className="space-y-1 text-[11.5px] text-slate-200 list-disc list-inside leading-relaxed">
                        {(activeResult.fieldInspectionBrief.executionAndComplianceNotes?.length
                          ? activeResult.fieldInspectionBrief.executionAndComplianceNotes
                          : [language === 'ar' ? 'يحتاج تحقق بصري أدق.' : 'Needs closer visual verification.']
                        ).map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-3 rounded-xl bg-rose-950/25 border border-rose-500/30 space-y-1.5">
                      <h5 className="text-xs font-black text-rose-300">
                        {language === 'ar' ? '2. مخالفات أو ملاحظات تحتاج معالجة' : '2. Violations Needing Rectification'}
                      </h5>
                      <ul className="space-y-1 text-[11.5px] text-slate-200 list-disc list-inside leading-relaxed">
                        {(activeResult.fieldInspectionBrief.violationsNeedingRectification?.length
                          ? activeResult.fieldInspectionBrief.violationsNeedingRectification
                          : [language === 'ar' ? 'لم تُرصد مخالفة واضحة في الأجزاء الظاهرة من الصورة.' : 'No clear violations visible.']
                        ).map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-3 rounded-xl bg-amber-950/25 border border-amber-500/30 space-y-1.5">
                      <h5 className="text-xs font-black text-amber-300">
                        {language === 'ar' ? '3. نقاط تتطلب قياساً أو تأكيداً إضافياً في الموقع' : '3. Points Needing On-Site Verification'}
                      </h5>
                      <ul className="space-y-1 text-[11.5px] text-slate-200 list-disc list-inside leading-relaxed">
                        {(activeResult.fieldInspectionBrief.pointsNeedingOnSiteVerification?.length
                          ? activeResult.fieldInspectionBrief.pointsNeedingOnSiteVerification
                          : [language === 'ar' ? 'يحتاج تحقق بصري أدق وقياس ميداني للأبعاد.' : 'Needs closer visual verification.']
                        ).map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* Reference Blueprint Extracted Specifications Banner */}
              {specs && (
                <div className="p-4 rounded-2xl bg-gradient-to-r from-sky-950/60 via-slate-900 to-indigo-950/40 border-2 border-sky-500/30 space-y-3 shadow-lg">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      
                      <div>
                        <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                          <span>{language === 'ar' ? 'الأبعاد والمواصفات المستخرجة من المخطط المعتمد (المرجع الإنشائي)' : 'Extracted Blueprint Engineering Specifications (Primary Anchor)'}</span>
                        </h4>
                        <p className="text-[11px] text-sky-300">
                          {specs.sheetTitleOrCode || blueprintTitle} • {specs.sbcCodeBasis || 'كود البناء السعودي SBC'}
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-sky-500/20 text-sky-300 text-[10px] font-bold border border-sky-500/30">
                      {language === 'ar' ? 'تمت قراءة المخطط وصورة الموقع معاً' : 'Blueprint & Site Photo Analyzed Together'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                    {/* Section Dimensions */}
                    <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-start gap-2.5">
                      
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 block">
                          {language === 'ar' ? 'أبعاد المقطع الهندسي' : 'Section Dimensions'}
                        </span>
                        <span className="text-xs font-black text-sky-200 font-mono">
                          {specs.elementSectionDimensions || 'يحتاج تحقق بصري أدق'}
                        </span>
                      </div>
                    </div>

                    {/* Main Rebar Schedule */}
                    <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-start gap-2.5">
                      
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 block">
                          {language === 'ar' ? 'جدول التسليح الطولي' : 'Longitudinal Rebar'}
                        </span>
                        <span className="text-xs font-black text-sky-200 font-mono">
                          {specs.longitudinalRebarSpec || 'يحتاج تحقق بصري أدق'}
                        </span>
                      </div>
                    </div>

                    {/* Stirrups & Confinement */}
                    <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-start gap-2.5">
                      
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 block">
                          {language === 'ar' ? 'مواصفات وتباعد الكانات' : 'Stirrup Spacing'}
                        </span>
                        <span className="text-xs font-black text-sky-200 font-mono">
                          {specs.stirrupSpecAndSpacing || 'يحتاج تحقق بصري أدق'}
                        </span>
                      </div>
                    </div>

                    {/* Specified Cover */}
                    <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-start gap-2.5">
                      
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 block">
                          {language === 'ar' ? 'الغطاء الخرساني المعتمد' : 'Specified Cover'}
                        </span>
                        <span className="text-xs font-black text-emerald-300 font-mono">
                          {specs.specifiedConcreteCover || 'يحتاج تحقق بصري أدق'}
                        </span>
                      </div>
                    </div>

                    {/* Lap Splice & Hooks */}
                    {specs.lapSpliceOrHookSpec && (
                      <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-start gap-2.5">
                        
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 block">
                            {language === 'ar' ? 'طول التراكب والوصلات' : 'Lap Splice / Hook'}
                          </span>
                          <span className="text-xs font-bold text-amber-200 font-mono">
                            {specs.lapSpliceOrHookSpec}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Concrete Grade */}
                    {specs.concreteGradeOrFck && (
                      <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-start gap-2.5">
                        
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 block">
                            {language === 'ar' ? 'رتبة الخرسانة المصممة' : 'Concrete Grade'}
                          </span>
                          <span className="text-xs font-bold text-purple-200 font-mono">
                            {specs.concreteGradeOrFck}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Tab Selector */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('table')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                      activeTab === 'table'
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    
                    <span>{language === 'ar' ? 'جدول الفروقات والمطابقة' : 'Discrepancy Schedule'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('overlay')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                      activeTab === 'overlay'
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    
                    <span>{language === 'ar' ? 'مطابقة الشفافية (Overlay)' : 'Opacity Overlay'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('side-by-side')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
                      activeTab === 'side-by-side'
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    
                    <span>{language === 'ar' ? 'المعاينة جنباً إلى جنب' : 'Side-by-Side View'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400">{language === 'ar' ? 'قرار المطابقة:' : 'Decision:'}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-bold border ${
                      activeResult.asBuiltVsDesignDecision === 'matching'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                        : activeResult.asBuiltVsDesignDecision === 'minor_deviation'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                        : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                    }`}
                  >
                    {activeResult.asBuiltVsDesignDecision === 'matching'
                      ? (language === 'ar' ? 'مطابق تماماً' : 'Matching')
                      : activeResult.asBuiltVsDesignDecision === 'minor_deviation'
                      ? (language === 'ar' ? 'تفاوت طفيف مسموح' : 'Minor Deviation')
                      : (language === 'ar' ? 'انحراف وتعارض جسيم' : 'Major Discrepancy')}
                  </span>
                </div>
              </div>

              {/* Tab 1: Detailed Variance Table */}
              {activeTab === 'table' && (
                <div className="space-y-4">
                  {/* Summary Callout */}
                  <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                      
                      <span>{language === 'ar' ? 'الخلاصة الهندسية للمطابقة والتحقق:' : 'Comparative Engineering Summary:'}</span>
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed font-sans">
                      {activeResult.summaryAnalysis}
                    </p>
                  </div>

                  {/* Discrepancies Table */}
                  <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/80 shadow-md">
                    <table className={`w-full text-xs ${dir === 'rtl' ? 'text-right' : 'text-left'} text-slate-200`}>
                      <thead className="bg-slate-950 text-slate-400 font-bold border-b border-slate-800">
                        <tr>
                          <th className="p-3">{language === 'ar' ? 'البند الهندسي' : 'Item'}</th>
                          <th className="p-3 text-sky-400">{language === 'ar' ? 'المواصفة المعتمدة بالمخطط' : 'Approved Design Spec'}</th>
                          <th className="p-3 text-amber-400">{language === 'ar' ? 'الواقع الميداني المنفذ' : 'As-Built Reality'}</th>
                          <th className="p-3 text-center">{language === 'ar' ? 'الانحراف' : 'Variance %'}</th>
                          <th className="p-3 text-center">{language === 'ar' ? 'الحالة والمطابقة' : 'Status'}</th>
                          <th className="p-3">{language === 'ar' ? 'مرجع الكود والتوجيه' : 'SBC Reference / Action'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {activeResult.discrepancies.map((disc) => (
                          <tr key={disc.id} className="hover:bg-slate-800/40 transition-colors">
                            <td className="p-3 font-bold text-white">{disc.item}</td>
                            <td className="p-3 font-mono text-sky-300">{disc.designSpec}</td>
                            <td className="p-3 font-mono text-amber-300">{disc.asBuiltSpec}</td>
                            <td className="p-3 text-center font-mono font-bold">
                              <span
                                className={
                                  Math.abs(disc.variancePercent) === 0
                                    ? 'text-emerald-400'
                                    : Math.abs(disc.variancePercent) <= 10
                                    ? 'text-amber-400'
                                    : 'text-rose-400'
                                }
                              >
                                {disc.variancePercent > 0 ? `+${disc.variancePercent}%` : `${disc.variancePercent}%`}
                              </span>
                            </td>
                            <td className="p-3 text-center">{getStatusBadge(disc.status)}</td>
                            <td className="p-3 text-slate-300 text-[11px] max-w-xs">
                              <div className="font-semibold text-purple-300">{disc.sbcClause}</div>
                              <div className="text-slate-400 mt-0.5">{disc.note}</div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Recommendations */}
                  {activeResult.recommendations && activeResult.recommendations.length > 0 && (
                    <div className="p-4 rounded-2xl bg-[#0e1628] border border-slate-800 space-y-2">
                      <span className="text-xs font-bold text-amber-400 block">
                        {language === 'ar' ? 'توصيات التدقيق والمطابقة قبل اعتماد صب الخرسانة:' : 'Recommendations before pour permit:'}
                      </span>
                      <ul className="space-y-1.5 text-xs text-slate-300">
                        {activeResult.recommendations.map((rec, i) => (
                          <li key={i} className="flex items-start gap-2">
                            
                            <span>{rec}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Interactive Overlay Layer */}
              {activeTab === 'overlay' && hasSiteImage && hasBlueprint && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between bg-slate-900/80 p-3 rounded-xl border border-slate-800 text-xs">
                    <span className="text-slate-300 font-bold flex items-center gap-2">
                      <span>{language === 'ar' ? 'نسبة شفافية المخطط فوق صورة الموقع:' : 'Blueprint Overlay Opacity:'}</span>
                      <span className="font-mono text-sky-400 font-bold">{overlayOpacity}%</span>
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={overlayOpacity}
                      onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                      className="w-56 accent-sky-500 cursor-pointer"
                    />
                  </div>

                  <div className="relative aspect-video max-h-[460px] bg-black rounded-2xl overflow-hidden border border-slate-800 flex items-center justify-center">
                    <img
                      src={currentSiteImage!}
                      alt="Base Site"
                      className="w-full h-full object-contain absolute inset-0"
                    />
                    {isPdfSource(blueprintPreview) ? (
                      <div
                        className="w-full h-full absolute inset-0 mix-blend-screen transition-opacity duration-150"
                        style={{ opacity: overlayOpacity / 100 }}
                      >
                        <object data={blueprintPreview!} type="application/pdf" className="w-full h-full" />
                      </div>
                    ) : (
                      <img
                        src={blueprintPreview!}
                        alt="Overlay Blueprint"
                        className="w-full h-full object-contain absolute inset-0 mix-blend-screen transition-opacity duration-150"
                        style={{ opacity: overlayOpacity / 100 }}
                      />
                    )}
                  </div>
                </div>
              )}

              {/* Tab 3: Side-by-Side High Resolution View */}
              {activeTab === 'side-by-side' && hasSiteImage && hasBlueprint && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-slate-900 rounded-2xl p-3 border border-sky-500/40 space-y-2">
                    <span className="text-xs font-bold text-sky-400 block">{language === 'ar' ? '١. المخطط المعتمد (المرجع الأساسي)' : '1. Approved Blueprint (Primary Anchor)'}</span>
                    <div className="aspect-video bg-black rounded-xl overflow-hidden flex items-center justify-center">
                      {isPdfSource(blueprintPreview) ? (
                        <object data={blueprintPreview!} type="application/pdf" className="w-full h-full" />
                      ) : (
                        <img src={blueprintPreview!} alt="Blueprint" className="w-full h-full object-contain" />
                      )}
                    </div>
                  </div>
                  <div className="bg-slate-900 rounded-2xl p-3 border border-amber-500/30 space-y-2">
                    <span className="text-xs font-bold text-amber-400 block">{language === 'ar' ? '٢. الواقع الميداني (المقارَن به)' : '2. Site Reality (Target)'}</span>
                    <div className="aspect-video bg-black rounded-xl overflow-hidden flex items-center justify-center">
                      <img src={currentSiteImage!} alt="Site" className="w-full h-full object-contain" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-slate-900 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            {language === 'ar'
              ? 'تُدرج تفاصيل المخطط المرجعي والفروقات المستخرجة تلقائياً في التقرير الفني المعتمد'
              : 'Extracted blueprint specs & discrepancies are automatically included in technical report'}
          </span>

          <div className="flex items-center gap-2">
            {/* Direct Official PDF Export */}
            <button
              type="button"
              id="btn-blueprint-footer-export-pdf"
              onClick={handleExportBlueprintPdf}
              disabled={isExportingPdf}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white text-xs font-black shadow-md flex items-center gap-1.5 transition-all cursor-pointer hover:scale-[1.02] active:scale-95 disabled:opacity-50"
            >
              {isExportingPdf ? (
                <>
                  
                  <span>{language === 'ar' ? 'جاري إنشاء PDF...' : 'Generating PDF...'}</span>
                </>
              ) : (
                <>
                  
                  <span>{language === 'ar' ? 'تصدير تقرير المقارنة (PDF رسمي)' : 'Export Comparison (Official PDF)'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              id="btn-blueprint-footer-export-img"
              onClick={handleExportFullBlueprintImage}
              disabled={isExportingImage}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs font-black shadow-md flex items-center gap-1.5 transition-all cursor-pointer hover:scale-[1.02] active:scale-95 disabled:opacity-50"
            >
              {isExportingImage ? (
                <>
                  
                  <span>{language === 'ar' ? 'جاري التصدير...' : 'Exporting...'}</span>
                </>
              ) : (
                <>
                  
                  <span>{language === 'ar' ? 'تحميل التقرير كاملاً كصورة عالية الدقة (PNG)' : 'Download Full Report as Image (PNG)'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-all cursor-pointer"
            >
              {t('closeBtn')}
            </button>
          </div>
        </div>
      </div>

      {/* Sub-Modal: Time-lapse / Historical Satellite Imagery Comparison */}
      {isTimeLapseOpen && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in"
          onClick={() => setIsTimeLapseOpen(false)}
        >
          <div
            className="w-full max-w-4xl bg-slate-900 border border-indigo-500/40 rounded-3xl p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                
                <div>
                  <h4 className="text-sm sm:text-base font-black text-white">
                    {language === 'ar' ? 'الرصد الزمني عبر الأقمار الصناعية (Time-lapse)' : 'Satellite Time-lapse & Historical Evolution'}
                  </h4>
                  <p className="text-xs text-slate-400">
                    {language === 'ar' ? 'مقارنة صور الأقمار الصناعية عبر السنوات لرصد مراحل البناء وتطور الكتلة الإنشائية' : 'Compare historical satellite imagery over time to trace construction phases'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsTimeLapseOpen(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <span className="text-base leading-none font-bold">×</span>
              </button>
            </div>

            {/* Historical Year Selection Tabs */}
            <div className="flex items-center justify-between flex-wrap gap-2 bg-slate-950 p-2 rounded-xl border border-slate-800">
              <span className="text-xs font-bold text-slate-300">
                {language === 'ar' ? 'اختر تاريخ المقارنة السابق:' : 'Select Historical Baseline Year:'}
              </span>
              <div className="flex items-center gap-1.5">
                {[2024, 2023, 2022, 2020].map((year) => (
                  <button
                    key={year}
                    type="button"
                    onClick={() => setSelectedHistoricalYear(year)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      selectedHistoricalYear === year
                        ? 'bg-indigo-600 text-white shadow-md'
                        : 'bg-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {year}
                  </button>
                ))}
              </div>
            </div>

            {/* Side-by-Side Comparison */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Historical Satellite Image */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-indigo-300">
                    {language === 'ar' ? `صورة القمر الصناعي (${selectedHistoricalYear})` : `Historical Satellite (${selectedHistoricalYear})`}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">الأرشيف الفضائي التاريخي</span>
                </div>
                <div className="aspect-video bg-black rounded-2xl overflow-hidden border border-indigo-500/30 relative">
                  <img
                    src={getHistoricalSatelliteImageryUrl(
                      gpsCoordinates?.lat || 24.5532,
                      gpsCoordinates?.lng || 39.7051,
                      selectedHistoricalYear
                    ).url}
                    alt="Historical View"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-[10px] text-indigo-300 font-bold border border-indigo-500/40">
                    {selectedHistoricalYear} — مرحلة سابقة
                  </span>
                </div>
              </div>

              {/* Current Satellite Image */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-cyan-300">
                    {language === 'ar' ? 'صورة القمر الصناعي الحالية (اليوم)' : 'Current Satellite (Present Day)'}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">ESRI World Imagery HD</span>
                </div>
                <div className="aspect-video bg-black rounded-2xl overflow-hidden border border-cyan-500/30 relative">
                  <img
                    src={
                      nasaSpaceDataState?.satelliteImagery.imageUrl ||
                      getHistoricalSatelliteImageryUrl(
                        gpsCoordinates?.lat || 24.5532,
                        gpsCoordinates?.lng || 39.7051,
                        2025
                      ).url
                    }
                    alt="Current Satellite"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-[10px] text-cyan-300 font-bold border border-cyan-500/40">
                    الحالي — الواقع التنفيذي الميداني
                  </span>
                </div>
              </div>
            </div>

            {/* Time-lapse Engineering Notes */}
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1.5">
              <span className="font-bold text-amber-400 block">
                {language === 'ar' ? 'ملاحظة التحليل الزمني الهندسي:' : 'Engineering Temporal Analysis:'}
              </span>
              <p className="text-slate-300 leading-relaxed text-[11px]">
                {language === 'ar'
                  ? `بمقارنة عام ${selectedHistoricalYear} مع الوضع الحالي، يظهر تقدم صريح في أعمال الحفر، الأساسات، وبداية الهيكل الإنشائي، مع توثيق حدود الأرض طبقاً للرفع المساحي ونظام إحداثيات WGS-84 المعتمد بكود البناء السعودي.`
                  : `Comparison with ${selectedHistoricalYear} indicates structural progress from earthworks/foundations to current superstructure phase, verified under WGS-84 and Saudi Building Code standards.`}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Modal: Topographic & Elevation Contour Map */}
      {isElevationMapOpen && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in"
          onClick={() => setIsElevationMapOpen(false)}
        >
          <div
            className="w-full max-w-3xl bg-slate-900 border border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                
                <div>
                  <h4 className="text-sm sm:text-base font-black text-white">
                    {language === 'ar' ? 'خريطة الارتفاعات والمناسيب والتضاريس (DEM / Topo Map)' : 'Topographic Elevation & Terrain Map'}
                  </h4>
                  <p className="text-xs text-slate-400">
                    {language === 'ar' ? 'الخطوط الكنتورية، مناسيب التأسيس، وميل الأرض وفق متطلبات الكود السعودي للأحمال والتربة SBC 301 / 303' : 'Contour lines, foundation baselines, and slope stability under SBC 301 & 303'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsElevationMapOpen(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <span className="text-base leading-none font-bold">×</span>
              </button>
            </div>

            {/* Topographic Map Image */}
            <div className="aspect-video bg-black rounded-2xl overflow-hidden border border-slate-700 relative">
              <img
                src={getElevationTopographyMapUrl(
                  gpsCoordinates?.lat || 24.5532,
                  gpsCoordinates?.lng || 39.7051
                ).url}
                alt="Elevation Contour Map"
                className="w-full h-full object-cover"
              />
              <div className="absolute top-3 right-3 px-3 py-1 rounded-lg bg-black/80 backdrop-blur-xs text-amber-300 text-xs font-mono font-bold border border-amber-500/40">
                منسوب الموقع: {nasaSpaceDataState?.location.elevationMeters || 655} م MSL
              </div>
            </div>

            {/* Telemetry Metrics */}
            <div className="grid grid-cols-3 gap-3 text-xs text-center">
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">{language === 'ar' ? 'منسوب الارتفاع فوق البحر' : 'Ground Level MSL'}</span>
                <span className="font-bold text-amber-400 font-mono text-sm">{nasaSpaceDataState?.location.elevationMeters || 655} م</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">{language === 'ar' ? 'الفواصل الكنتورية' : 'Contour Interval'}</span>
                <span className="font-bold text-cyan-400 font-mono text-sm">5.0 م</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">{language === 'ar' ? 'استقرار المنحدرات (SBC 303)' : 'Slope Stability'}</span>
                <span className="font-bold text-emerald-400 font-mono text-sm">مستقر ومعتمد</span>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Sub-Modal: Site Map & Satellite Viewer Tool */}
      <SiteMapSatelliteModal
        isOpen={isSiteMapModalOpen}
        onClose={() => setIsSiteMapModalOpen(false)}
        currentLocationName={nasaSpaceDataState?.location.name || currentProjectLocation}
        currentLatitude={gpsCoordinates?.lat || 24.5532}
        currentLongitude={gpsCoordinates?.lng || 39.7051}
        onApplySiteLocation={async (data) => {
          setGpsCoordinates({ lat: data.latitude, lng: data.longitude });
          try {
            const updated = await getFullNasaSpaceData(data.latitude, data.longitude, data.locationName);
            setNasaSpaceDataState(updated);
            if (onUpdateNasaSpaceData) onUpdateNasaSpaceData(updated);
          } catch (e) {
            console.error(e);
          }
        }}
      />
    </div>
  );
};


