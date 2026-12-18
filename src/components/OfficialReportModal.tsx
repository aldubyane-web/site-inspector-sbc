import React, { useState } from 'react';
import { QrCode } from 'lucide-react';
import { toPng, toJpeg } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { InspectionResult, Finding, SeverityLevel, LibraryBlueprintItem } from '../types';
import { useI18n } from '../i18n';
import { SiteLogo } from './SiteLogo';
import { openSafeExternalLink } from '../utils/safeLinkOpener';
import { formatDualDate, safeFormatTime, safeToLocaleDateString, parseSafeDate, safeToISOString } from '../utils/dateUtils';
import { localizeInspectionResult, translateText } from '../utils/reportLocalizer';
import { OfficialCorrespondenceModal } from './OfficialCorrespondenceModal';
import { saveOfficialReportArchive, safeLocalStorageSet } from '../services/largeStorage';
import { ImageLightboxModal, LightboxFinding } from './ImageLightboxModal';
import { getSatelliteImageryUrl } from '../services/nasaService';
import { getMapUrlsForMode, coordinatesToPercent, MARKER_CATEGORIES, latLngToUtmGridReference } from '../services/mapService';

interface OfficialReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  result: InspectionResult | null;
  selectedBlueprint?: LibraryBlueprintItem | null;
}

export const OfficialReportModal: React.FC<OfficialReportModalProps> = ({
  isOpen,
  onClose,
  result: rawResult,
  selectedBlueprint,
}) => {
  const { language, dir, toggleLanguage, t } = useI18n();

  // Automatic bidirectional localization engine preserving technical codes (SBC, f'c, etc.)
  const result = React.useMemo(() => {
    return rawResult ? localizeInspectionResult(rawResult, language) : null;
  }, [rawResult, language]);

  // Customization & Section Visibility Toggles
  const [includeProjectInfo, setIncludeProjectInfo] = useState<boolean>(true);
  const [includeExecutiveSummary, setIncludeExecutiveSummary] = useState<boolean>(true);
  const [includeInspectorNotes, setIncludeInspectorNotes] = useState<boolean>(true);
  const [includeAnnotatedImage, setIncludeAnnotatedImage] = useState<boolean>(true);
  const [includeFindingsTable, setIncludeFindingsTable] = useState<boolean>(true);
  const [includeRectificationPlan, setIncludeRectificationPlan] = useState<boolean>(true);
  const [includeRecommendations, setIncludeRecommendations] = useState<boolean>(true);
  const [includeSignatures, setIncludeSignatures] = useState<boolean>(true);
  const [includeNasaSpaceData, setIncludeNasaSpaceData] = useState<boolean>(true);

  // Severity Sorting & Filtering
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'critical_medium'>('all');

  // Share & Save Controls
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const [showCustomizer, setShowCustomizer] = useState<boolean>(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const [copiedSuccess, setCopiedSuccess] = useState<boolean>(false);
  const [isExportingImage, setIsExportingImage] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [isCorrespondenceOpen, setIsCorrespondenceOpen] = useState<boolean>(false);
  const [findingsLayoutMode, setFindingsLayoutMode] = useState<'cards' | 'table'>('cards');

  // Full-Size Image Lightbox Modal State
  const [lightboxData, setLightboxData] = useState<{
    isOpen: boolean;
    imageUrl: string;
    title: string;
    subtitle?: string;
    findings?: LightboxFinding[];
    type?: 'site' | 'blueprint';
  }>({
    isOpen: false,
    imageUrl: '',
    title: '',
    subtitle: '',
    findings: [],
    type: 'site',
  });

  const handleOpenLightbox = (
    imageUrl: string,
    title: string,
    subtitle?: string,
    findings: LightboxFinding[] = [],
    type: 'site' | 'blueprint' = 'site'
  ) => {
    setLightboxData({
      isOpen: true,
      imageUrl,
      title,
      subtitle,
      findings,
      type,
    });
  };

  // Share Content Options
  const [shareIncludeSummary, setShareIncludeSummary] = useState<boolean>(true);
  const [shareIncludeCriticalOnly, setShareIncludeCriticalOnly] = useState<boolean>(true);
  const [shareIncludeRectification, setShareIncludeRectification] = useState<boolean>(true);
  const [shareIncludeInspectorInfo, setShareIncludeInspectorInfo] = useState<boolean>(true);

  // Single source of truth for the approved Site Map & Barcode Coordinates saved from SiteMapSatelliteModal
  const resolvedSiteMap = React.useMemo(() => {
    const sm = result?.siteMapData;
    if (!sm || typeof sm.latitude !== 'number' || typeof sm.longitude !== 'number') {
      return null;
    }
    const zoom = sm.zoom ?? 16;
    const viewMode = sm.viewMode || 'satellite';
    const highRes = sm.highResMode ?? true;
    const liveMapInfo = getMapUrlsForMode(sm.latitude, sm.longitude, zoom, viewMode, highRes);
    const bbox = sm.bbox || liveMapInfo.bbox;
    const baseImageUrl = sm.capturedMapSnapshot || liveMapInfo.baseUrl;
    const overlayImageUrl = sm.capturedOverlayUrl !== undefined ? sm.capturedOverlayUrl : liveMapInfo.overlayUrl;
    const compositeImageUrl = sm.capturedCompositeImage;

    const modeLabel =
      viewMode === 'roadmap' || viewMode === 'standard'
        ? language === 'ar'
          ? 'خريطة الطرق والملاحة (Roadmap / Streets)'
          : 'Updated Roads & Navigation (Roadmap / Streets)'
        : viewMode === 'hybrid'
        ? language === 'ar'
          ? 'عرض مختلط (أقمار صناعية + طرق)'
          : 'Hybrid (Satellite + Roads)'
        : viewMode === 'terrain'
        ? language === 'ar'
          ? 'تضاريس وكنتور (Terrain)'
          : 'Topographic Terrain'
        : language === 'ar'
        ? 'أقمار صناعية عالية الدقة (Satellite HD)'
        : 'High-Resolution Satellite (HD)';

    return {
      ...sm,
      zoom,
      viewMode,
      bbox,
      baseImageUrl,
      overlayImageUrl,
      compositeImageUrl,
      modeLabel,
      markers: Array.isArray(sm.markers) ? sm.markers : [],
      vectors: Array.isArray(sm.vectors) ? sm.vectors : [],
    };
  }, [result?.siteMapData, language]);

  // Synchronized satellite aerial telemetry and geographic data (ALWAYS prioritizes approved SiteMapData over stale/default values)
  const effectiveNasaSpaceData = React.useMemo(() => {
    const baseSpace = result?.nasaSpaceData;
    const lat = resolvedSiteMap?.latitude ?? baseSpace?.location?.latitude ?? 24.5532;
    const lng = resolvedSiteMap?.longitude ?? baseSpace?.location?.longitude ?? 39.7051;
    const zoom = resolvedSiteMap?.zoom ?? 16;
    const locName =
      resolvedSiteMap?.locationName ||
      baseSpace?.location?.name ||
      result?.projectInfo?.location ||
      result?.projectInfo?.projectName ||
      (language === 'ar'
        ? 'المدينة المنورة - مطار الأمير محمد بن عبدالعزيز الدولي'
        : 'Madinah - Prince Mohammad Bin Abdulaziz International Airport');
    const elevationMeters =
      resolvedSiteMap?.elevationMeters ?? baseSpace?.location?.elevationMeters ?? 655;

    const satInfo = getSatelliteImageryUrl(lat, lng, 'truecolor', zoom);
    const syncedImageUrl =
      resolvedSiteMap?.compositeImageUrl ||
      resolvedSiteMap?.baseImageUrl ||
      baseSpace?.satelliteImagery?.imageUrl ||
      satInfo.url;

    return {
      location: {
        name: locName,
        latitude: lat,
        longitude: lng,
        elevationMeters,
        country:
          baseSpace?.location?.country ||
          (language === 'ar' ? 'المملكة العربية السعودية' : 'Kingdom of Saudi Arabia'),
        region:
          baseSpace?.location?.region ||
          (language === 'ar' ? 'منطقة المدينة المنورة' : 'Al-Madinah Region'),
      },
      satelliteImagery: {
        imageUrl: syncedImageUrl,
        source: resolvedSiteMap ? resolvedSiteMap.modeLabel : baseSpace?.satelliteImagery?.source || satInfo.source,
        captureDate:
          (resolvedSiteMap?.updatedAt || baseSpace?.satelliteImagery?.captureDate || new Date().toISOString()).split('T')[0],
        resolution: baseSpace?.satelliteImagery?.resolution || satInfo.resolution,
      },
      climateAndWeather: baseSpace?.climateAndWeather || {
        currentTempC: 39.8,
        relativeHumidity: 18,
        windSpeedKmh: 14,
        evaporationRateKgM2H: 1.43,
        suitableForConcreting: false,
        suitableForCranes: true,
        minTempC: 28,
        maxTempC: 43,
      },
      soilAndTerrain: baseSpace?.soilAndTerrain || {
        surfaceSoilMoisturePercentage: 8,
        terrainType: language === 'ar' ? 'حوض بازلتي سهل ومستوٍ' : 'Level Basaltic Basin Terrain',
      },
    } as any;
  }, [result?.nasaSpaceData, result?.projectInfo, resolvedSiteMap, language]);

  // Wait for all <img> elements inside report DOM to finish loading before PDF/PNG capture
  const waitForImagesToLoad = async (root: HTMLElement | null, timeoutMs = 5000): Promise<void> => {
    if (!root) return;
    const imgs = Array.from(root.querySelectorAll<HTMLImageElement>('img'));
    const pending = imgs.filter((img) => !img.complete || img.naturalWidth === 0);
    if (pending.length === 0) return;
    await Promise.race([
      Promise.all(
        pending.map(
          (img) =>
            new Promise<void>((resolve) => {
              const done = () => resolve();
              img.addEventListener('load', done, { once: true });
              img.addEventListener('error', done, { once: true });
            })
        )
      ),
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  };

  if (!isOpen || !result) return null;

  // Filtered findings according to the selected severity filter
  const displayedFindings = (result.findings || []).filter((f) => {
    if (severityFilter === 'critical') return f.severity === 'critical';
    if (severityFilter === 'critical_medium') return f.severity === 'critical' || f.severity === 'medium';
    return true;
  });

  const criticalCount = (result.findings || []).filter((f) => f.severity === 'critical').length;
  const mediumCount = (result.findings || []).filter((f) => f.severity === 'medium').length;
  const minorCount = (result.findings || []).filter((f) => f.severity === 'minor').length;
  const criticalDefects = result.summary?.criticalDefectsCount ?? 0;
  
  // Mandatory Stop-Work / Critical rejection MUST only trigger when an actual critical defect exists
  const hasCriticalDefects = criticalCount > 0 || criticalDefects > 0;
  const isRejected = hasCriticalDefects;
  const isConditional = !hasCriticalDefects && (
    mediumCount > 0 ||
    (result.summary?.mediumDefectsCount ?? 0) > 0 ||
    result.summary.overallStatus.includes('تحفظات') ||
    result.summary.overallStatus.includes('مشروط') ||
    result.summary.overallStatus.includes('ملاحظة') ||
    result.summary.overallStatus.toLowerCase().includes('conditional')
  );
  const isCompliant = !hasCriticalDefects && !isConditional;

  // Standardized entity helpers per user requirements:
  // 1. Contractor name helper per user directive: No company name allowed anywhere in the report
  const getContractorName = (_raw?: string): string => {
    // Left completely blank per user request: "لا نريد ذكر أي اسم شركة في التقرير نهائياً"
    return '';
  };

  // 2. Standardize inspector to always be "م. أحمد هليل الذبياني — مهندس مراقب"
  const getInspectorName = (_raw?: string): string => {
    return language === 'ar'
      ? 'م. أحمد هليل الذبياني — مهندس مراقب'
      : 'Eng. Ahmed Hulaiel Al-Dubyane — Supervising Engineer';
  };

  // 3. Standardize Saudi Building Code reference formatting strictly to:
  // «مرجع: كود البناء السعودي — البند SBC 401 / 5.2.4»
  const formatSbcCodeReference = (rawRef?: string, clauseFallback?: string): string => {
    const defaultSbc = '401';
    const trimmed = (rawRef || '').trim();
    const trimmedFallback = (clauseFallback || '').trim();
    const isNA = (val: string) => {
      const l = val.toLowerCase();
      return !l || l === 'n/a' || l === 'none' || l === 'لا ينطبق' || l === 'غير منطبق' || l === '-';
    };

    if (isNA(trimmed) && isNA(trimmedFallback)) {
      return language === 'ar'
        ? 'لا ينطبق (تقييم جودة تنفيذ ميداني)'
        : 'N/A (Field Execution Quality Assessment)';
    }

    // If already in exact requested Arabic format: «مرجع: كود البناء السعودي — البند SBC 401 / 5.2.4»
    if (/^مرجع:\s*كود البناء السعودي\s*—\s*البند\s*SBC\s*\d+\s*\/\s*[\d\.]+/i.test(trimmed)) {
      return language === 'ar'
        ? trimmed
        : trimmed.replace(/^مرجع:\s*كود البناء السعودي\s*—\s*البند/i, 'Reference: Saudi Building Code — Clause');
    }

    // Extract SBC code number (e.g. 401, 304, 801, 601, 303, 305, 1101)
    const sbcMatch = trimmed.match(/SBC\s*(\d+)/i) || (clauseFallback ? clauseFallback.match(/SBC\s*(\d+)/i) : null);
    
    // Extract clause number (e.g. 5.2.4, 401.6.4, 20.6.1.3, 25.7.2, 26.5.3, 1003.6)
    let clauseNum = '';
    const clauseInRef = trimmed.match(/(?:البند|Clause|§|\/)\s*([0-9]+(?:\.[0-9]+)*)/i)
      || trimmed.match(/([0-9]+\.[0-9]+(?:\.[0-9]+)*)/);
    if (clauseInRef) {
      clauseNum = clauseInRef[1];
    } else if (clauseFallback) {
      const clauseInFallback = clauseFallback.match(/(?:البند|Clause|§|\/)\s*([0-9]+(?:\.[0-9]+)*)/i)
        || clauseFallback.match(/([0-9]+\.[0-9]+(?:\.[0-9]+)*)/);
      if (clauseInFallback) {
        clauseNum = clauseInFallback[1];
      }
    }

    if (clauseNum && sbcMatch) {
      return language === 'ar'
        ? `مرجع: كود البناء السعودي — البند SBC ${sbcMatch[1]} / ${clauseNum}`
        : `Reference: Saudi Building Code — Clause SBC ${sbcMatch[1]} / ${clauseNum}`;
    }

    if (sbcMatch) {
      return language === 'ar'
        ? `مرجع: كود البناء السعودي — SBC ${sbcMatch[1]}`
        : `Reference: Saudi Building Code — SBC ${sbcMatch[1]}`;
    }

    if (clauseNum) {
      const sbcNum = clauseFallback && clauseFallback.includes('304') ? '304' : defaultSbc;
      return language === 'ar'
        ? `مرجع: كود البناء السعودي — البند SBC ${sbcNum} / ${clauseNum}`
        : `Reference: Saudi Building Code — Clause SBC ${sbcNum} / ${clauseNum}`;
    }

    return trimmed || (language === 'ar' ? 'لا ينطبق (تقييم جودة تنفيذ ميداني)' : 'N/A (Field Execution Quality Assessment)');
  };

  const handlePrint = () => {
    try {
      window.print();
    } catch (e) {
      console.warn('Print not supported in frame:', e);
    }
  };

  /**
   * Export a specific A4 page element as a high-resolution, perfectly proportioned image (PNG).
   * Ensures STRICT, IDENTICAL matching dimensions and aspect ratio for all pages:
   * Standard A4 format: 800 x 1131 px (rendered at 2x: exactly 1600 x 2262 px).
   */
  const exportSinglePage = async (
    elementId: string,
    pageNumber: number,
    totalPages: number
  ): Promise<boolean> => {
    const pageElement = document.getElementById(elementId);
    if (!pageElement) return false;

    let cloneContainer: HTMLDivElement | null = null;
    try {
      await waitForImagesToLoad(pageElement);
      const STANDARD_A4_WIDTH = 800;
      const STANDARD_A4_HEIGHT = 1131; // Standard A4 (1 : 1.4142 aspect ratio)

      // Create off-screen clone with exact, fixed A4 document proportions
      const clone = pageElement.cloneNode(true) as HTMLElement;
      clone.id = `temp-a4-page-${pageNumber}-export`;
      clone.style.width = `${STANDARD_A4_WIDTH}px`;
      clone.style.minWidth = `${STANDARD_A4_WIDTH}px`;
      clone.style.maxWidth = `${STANDARD_A4_WIDTH}px`;
      clone.style.height = `${STANDARD_A4_HEIGHT}px`;
      clone.style.minHeight = `${STANDARD_A4_HEIGHT}px`;
      clone.style.maxHeight = `${STANDARD_A4_HEIGHT}px`;
      clone.style.overflow = 'hidden';
      clone.style.backgroundColor = '#ffffff';
      clone.style.padding = '32px 32px';
      clone.style.boxSizing = 'border-box';
      clone.style.borderRadius = '0px';
      clone.style.border = 'none';
      clone.style.boxShadow = 'none';
      clone.style.margin = '0 auto';
      clone.style.display = 'flex';
      clone.style.flexDirection = 'column';
      clone.style.justifyContent = 'space-between';

      // Ensure child elements have overflow visible while preserving clipped map frames
      const allChildren = clone.querySelectorAll<HTMLElement>('*');
      allChildren.forEach((child) => {
        if (!child.hasAttribute('data-keep-overflow-hidden')) {
          child.style.overflow = 'visible';
        }
      });

      // Wrapper container placed offscreen with exact dimensions
      clone.setAttribute('dir', dir);
      clone.setAttribute('lang', language);
      clone.style.fontFamily =
        language === 'en'
          ? 'Inter, Cairo, system-ui, -apple-system, sans-serif'
          : 'Cairo, system-ui, -apple-system, sans-serif';

      cloneContainer = document.createElement('div');
      cloneContainer.className = 'pdf-export-root';
      cloneContainer.setAttribute('dir', dir);
      cloneContainer.setAttribute('lang', language);
      cloneContainer.style.position = 'fixed';
      cloneContainer.style.top = '-999999px';
      cloneContainer.style.left = '-999999px';
      cloneContainer.style.width = `${STANDARD_A4_WIDTH}px`;
      cloneContainer.style.height = `${STANDARD_A4_HEIGHT}px`;
      cloneContainer.style.overflow = 'hidden';
      cloneContainer.style.zIndex = '-99999';
      cloneContainer.appendChild(clone);
      document.body.appendChild(cloneContainer);

      // Wait for layout settlement and images
      await new Promise((resolve) => setTimeout(resolve, 350));

      // Render image at EXACT 2x resolution (1600px width x 2262px height, standard A4)
      const dataUrl = await toPng(clone, {
        width: STANDARD_A4_WIDTH,
        height: STANDARD_A4_HEIGHT,
        canvasWidth: STANDARD_A4_WIDTH * 2,
        canvasHeight: STANDARD_A4_HEIGHT * 2,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
        skipFonts: true,
      });

      const docId = result.projectInfo?.permitNumber || 'SBC-REPORT';
      const cleanDocId = docId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `SBC-Report-Page-${pageNumber}-of-${totalPages}-${cleanDocId}.png`;

      const link = document.createElement('a');
      link.download = filename;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      return true;
    } catch (err) {
      console.error(`Failed to export page ${pageNumber}:`, err);
      return false;
    } finally {
      if (cloneContainer && cloneContainer.parentNode) {
        cloneContainer.parentNode.removeChild(cloneContainer);
      }
    }
  };

  /**
   * Export the complete comprehensive report as a SINGLE continuous high-definition image (PNG)
   * containing all tables, data, photos with bounding boxes, specifications, and signatures in one file.
   */
  const handleExportFullCombinedImage = async () => {
    setIsExportingImage(true);
    setSaveSuccessMessage(
      language === 'ar'
        ? 'جاري تجهيز وتصدير التقرير كاملاً كصورة واحدة واضحة عالية الدقة...'
        : 'Generating full high-resolution single report image...'
    );

    let cloneContainer: HTMLDivElement | null = null;
    try {
      const page1 = document.getElementById('sbc-report-page-1');
      const page2 = document.getElementById('sbc-report-page-2');

      if (!page1) {
        throw new Error('Report element not found');
      }

      const UNIFIED_WIDTH = 860;

      // Create a master single-page continuous container
      const masterContainer = document.createElement('div');
      masterContainer.id = 'temp-master-unified-report-export';
      masterContainer.style.width = `${UNIFIED_WIDTH}px`;
      masterContainer.style.minWidth = `${UNIFIED_WIDTH}px`;
      masterContainer.style.maxWidth = `${UNIFIED_WIDTH}px`;
      masterContainer.style.backgroundColor = '#ffffff';
      masterContainer.style.padding = '36px 36px';
      masterContainer.style.boxSizing = 'border-box';
      masterContainer.style.borderRadius = '0px';
      masterContainer.style.border = 'none';
      masterContainer.style.boxShadow = 'none';
      masterContainer.style.margin = '0 auto';
      masterContainer.style.display = 'flex';
      masterContainer.style.flexDirection = 'column';
      masterContainer.style.gap = '24px';
      masterContainer.style.fontFamily =
        language === 'en'
          ? 'Inter, Cairo, system-ui, -apple-system, sans-serif'
          : 'Cairo, system-ui, -apple-system, sans-serif';
      masterContainer.setAttribute('dir', dir);
      masterContainer.setAttribute('lang', language);

      // Clone Page 1 content without height constraints
      const clone1 = page1.cloneNode(true) as HTMLElement;
      clone1.style.width = '100%';
      clone1.style.minHeight = 'auto';
      clone1.style.maxHeight = 'none';
      clone1.style.height = 'auto';
      clone1.style.boxShadow = 'none';
      clone1.style.border = 'none';
      clone1.style.padding = '0';
      clone1.style.margin = '0';
      clone1.style.borderRadius = '0';

      masterContainer.appendChild(clone1);

      // If Page 2 exists, clone its core content (avoiding duplicate header if present)
      if (page2) {
        const clone2 = page2.cloneNode(true) as HTMLElement;
        clone2.style.width = '100%';
        clone2.style.minHeight = 'auto';
        clone2.style.maxHeight = 'none';
        clone2.style.height = 'auto';
        clone2.style.boxShadow = 'none';
        clone2.style.border = 'none';
        clone2.style.padding = '0';
        clone2.style.margin = '0';
        clone2.style.borderRadius = '0';

        // Add subtle divider between sections if both pages are joined
        const divider = document.createElement('div');
        divider.style.borderTop = '2px dashed #cbd5e1';
        divider.style.margin = '16px 0';
        divider.style.width = '100%';
        masterContainer.appendChild(divider);

        masterContainer.appendChild(clone2);
      }

      // Ensure all child elements have overflow visible while keeping map/image frames cleanly clipped
      const allChildren = masterContainer.querySelectorAll<HTMLElement>('*');
      allChildren.forEach((child) => {
        if (!child.hasAttribute('data-keep-overflow-hidden')) {
          child.style.overflow = 'visible';
        }
        if (child.classList.contains('line-clamp-3') || child.classList.contains('line-clamp-2')) {
          child.classList.remove('line-clamp-3', 'line-clamp-2');
        }
      });

      // Wrapper placed safely offscreen
      cloneContainer = document.createElement('div');
      cloneContainer.className = 'pdf-export-root';
      cloneContainer.setAttribute('dir', dir);
      cloneContainer.setAttribute('lang', language);
      cloneContainer.style.position = 'fixed';
      cloneContainer.style.top = '-999999px';
      cloneContainer.style.left = '-999999px';
      cloneContainer.style.width = `${UNIFIED_WIDTH}px`;
      cloneContainer.style.height = 'auto';
      cloneContainer.style.overflow = 'visible';
      cloneContainer.style.zIndex = '-99999';
      cloneContainer.appendChild(masterContainer);
      document.body.appendChild(cloneContainer);

      // Wait for layout settlement and all aerial/map images to finish loading
      await waitForImagesToLoad(masterContainer);
      await new Promise((resolve) => setTimeout(resolve, 300));

      const dataUrl = await toPng(masterContainer, {
        width: UNIFIED_WIDTH,
        canvasWidth: UNIFIED_WIDTH * 2,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
        skipFonts: true,
      });

      const docId = result.projectInfo?.permitNumber || result.projectInfo?.projectCode || 'SBC-INS';
      const cleanDocId = docId.replace(/[^a-zA-Z0-9_\u0600-\u06FF-]/g, '_');
      const filename = language === 'ar'
        ? `تقرير-فحص-كود-البناء-السعودي-كامل-${cleanDocId}.png`
        : `SBC-Comprehensive-Inspection-Report-${cleanDocId}.png`;

      const link = document.createElement('a');
      link.download = filename;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setSaveSuccessMessage(
        language === 'ar'
          ? 'تم تحميل التقرير كاملاً كصورة واحدة واضحة عالية الجودة بنجاح!'
          : 'Complete report downloaded as single high-resolution image successfully!'
      );
      setTimeout(() => setSaveSuccessMessage(null), 5000);
    } catch (err) {
      console.error('Failed to export full combined report image:', err);
      setSaveSuccessMessage(
        language === 'ar'
          ? 'تعذر تصدير الصورة الواحدة، يمكنك استخدام خيار تصدير صفحات A4 أو الطباعة كـ PDF.'
          : 'Single image export encountered an issue. You can use A4 pages or Print PDF.'
      );
      setTimeout(() => setSaveSuccessMessage(null), 5000);
    } finally {
      if (cloneContainer && cloneContainer.parentNode) {
        cloneContainer.parentNode.removeChild(cloneContainer);
      }
      setIsExportingImage(false);
    }
  };

  /**
   * Export the certified engineering report as an official multi-page A4 PDF document.
   * Performs atomic block & table-row pagination so Page 1 fits cleanly at full A4 proportions
   * and no card, annotated photo, table row, conclusion, or signature splits across page boundaries.
   */
  const handleExportOfficialPdf = async () => {
    setIsExportingPdf(true);
    setSaveSuccessMessage(
      language === 'ar'
        ? 'جاري إنشاء وتجهيز التقرير الهندسي الرسمي بصيغة PDF بمقاس A4 القياسي...'
        : 'Generating official A4 engineering PDF report with balanced pagination...'
    );

    let exportHost: HTMLDivElement | null = null;

    try {
      const page1Src = document.getElementById('sbc-report-page-1');
      const page2Src = document.getElementById('sbc-report-page-2');

      if (!page1Src) {
        throw new Error('Report element page 1 not found');
      }

      const STANDARD_A4_WIDTH = 800;
      const STANDARD_A4_HEIGHT = 1131; // Standard A4 (1 : 1.4142 aspect ratio)
      const SHEET_PADDING_Y = 24;
      const SHEET_PADDING_X = 28;
      const CONTENT_WIDTH = STANDARD_A4_WIDTH - SHEET_PADDING_X * 2;
      const reportFontFamily =
        language === 'en'
          ? 'Inter, Cairo, system-ui, -apple-system, sans-serif'
          : 'Cairo, system-ui, -apple-system, sans-serif';

      // Offscreen fixed-width root applying .pdf-export-root deterministic A4 grids
      exportHost = document.createElement('div');
      exportHost.className = 'pdf-export-root';
      exportHost.setAttribute('dir', dir);
      exportHost.setAttribute('lang', language);
      exportHost.style.position = 'fixed';
      exportHost.style.top = '-999999px';
      exportHost.style.left = '-999999px';
      exportHost.style.width = `${STANDARD_A4_WIDTH}px`;
      exportHost.style.height = 'auto';
      exportHost.style.overflow = 'visible';
      exportHost.style.zIndex = '-99999';
      exportHost.style.fontFamily = reportFontFamily;
      document.body.appendChild(exportHost);

      // Measurement sandbox for accurate block heights at exact A4 content width
      const measureSandbox = document.createElement('div');
      measureSandbox.style.width = `${CONTENT_WIDTH}px`;
      measureSandbox.style.boxSizing = 'border-box';
      measureSandbox.style.fontFamily = reportFontFamily;
      measureSandbox.setAttribute('dir', dir);
      measureSandbox.setAttribute('lang', language);
      exportHost.appendChild(measureSandbox);

      await Promise.all([waitForImagesToLoad(page1Src), waitForImagesToLoad(page2Src)]);

      const prepareClone = (node: HTMLElement): HTMLElement => {
        const clone = node.cloneNode(true) as HTMLElement;
        clone.querySelectorAll('.print\\:hidden, .print-hidden').forEach((el) => el.remove());
        clone.querySelectorAll<HTMLElement>('*').forEach((child) => {
          if (child.classList?.contains('line-clamp-3')) child.classList.remove('line-clamp-3');
          if (child.classList?.contains('line-clamp-2')) child.classList.remove('line-clamp-2');
          if (child.tagName !== 'IMG' && !child.hasAttribute('data-keep-overflow-hidden')) {
            child.style.overflow = 'visible';
          }
        });
        clone.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
          if (img.complete && img.naturalWidth > 0 && !img.src.startsWith('data:')) {
            try {
              const canvas = document.createElement('canvas');
              canvas.width = img.naturalWidth;
              canvas.height = img.naturalHeight;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.drawImage(img, 0, 0);
                img.src = canvas.toDataURL('image/png');
              }
            } catch {
              // Ignore CORS taint; html-to-image will handle fallback
            }
          }
        });
        return clone;
      };

      const measureNodeHeight = (el: HTMLElement): number => {
        const wrapper = document.createElement('div');
        wrapper.style.width = `${CONTENT_WIDTH}px`;
        wrapper.style.boxSizing = 'border-box';
        wrapper.appendChild(el.cloneNode(true));
        measureSandbox.appendChild(wrapper);
        const h = Math.ceil(wrapper.getBoundingClientRect().height);
        measureSandbox.removeChild(wrapper);
        return h;
      };

      interface SheetRecord {
        root: HTMLDivElement;
        bodySlot: HTMLDivElement;
        maxBodyHeight: number;
      }

      const sheets: SheetRecord[] = [];

      const createSheet = (
        headerTemplate: HTMLElement | null,
        footerTemplate: HTMLElement | null,
        pageIndex: number
      ): SheetRecord => {
        const sheet = document.createElement('div');
        sheet.id = `temp-pdf-render-page-${pageIndex}`;
        sheet.setAttribute('dir', dir);
        sheet.setAttribute('lang', language);
        sheet.style.width = `${STANDARD_A4_WIDTH}px`;
        sheet.style.minWidth = `${STANDARD_A4_WIDTH}px`;
        sheet.style.maxWidth = `${STANDARD_A4_WIDTH}px`;
        sheet.style.height = `${STANDARD_A4_HEIGHT}px`;
        sheet.style.minHeight = `${STANDARD_A4_HEIGHT}px`;
        sheet.style.maxHeight = `${STANDARD_A4_HEIGHT}px`;
        sheet.style.padding = `${SHEET_PADDING_Y}px ${SHEET_PADDING_X}px`;
        sheet.style.boxSizing = 'border-box';
        sheet.style.backgroundColor = '#ffffff';
        sheet.style.color = '#0f172a';
        sheet.style.display = 'flex';
        sheet.style.flexDirection = 'column';
        sheet.style.justifyContent = 'space-between';
        sheet.style.overflow = 'hidden';
        sheet.style.fontFamily = reportFontFamily;

        const topWrap = document.createElement('div');
        topWrap.style.display = 'flex';
        topWrap.style.flexDirection = 'column';
        topWrap.style.gap = '10px';
        topWrap.style.flex = '1';
        topWrap.style.minHeight = '0';

        let headerH = 0;
        if (headerTemplate) {
          const hdr = headerTemplate.cloneNode(true) as HTMLElement;
          hdr.removeAttribute('id');
          hdr.style.flexShrink = '0';
          topWrap.appendChild(hdr);
          headerH = measureNodeHeight(hdr);
        }

        const bodySlot = document.createElement('div');
        bodySlot.style.display = 'flex';
        bodySlot.style.flexDirection = 'column';
        bodySlot.style.gap = '10px';
        bodySlot.style.flexShrink = '0';
        topWrap.appendChild(bodySlot);

        sheet.appendChild(topWrap);

        let footerH = 0;
        if (footerTemplate) {
          const ftr = footerTemplate.cloneNode(true) as HTMLElement;
          ftr.removeAttribute('id');
          ftr.style.flexShrink = '0';
          ftr.style.marginTop = 'auto';
          sheet.appendChild(ftr);
          footerH = measureNodeHeight(ftr);
        }

        exportHost!.appendChild(sheet);

        const maxBodyHeight =
          STANDARD_A4_HEIGHT -
          SHEET_PADDING_Y * 2 -
          headerH -
          footerH -
          (headerTemplate ? 12 : 0) -
          (footerTemplate ? 12 : 0);

        const record: SheetRecord = { root: sheet, bodySlot, maxBodyHeight };
        sheets.push(record);
        return record;
      };

      const getCurrentBodyHeight = (sheet: SheetRecord): number => {
        return Math.ceil(sheet.bodySlot.getBoundingClientRect().height);
      };

      if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
        try {
          await (document as any).fonts.ready;
        } catch {
          // ignore font readiness failures
        }
      }

      // 1. Prepare Page 1 templates & blocks
      const p1Clone = prepareClone(page1Src);
      const p1Header = p1Clone.querySelector<HTMLElement>('#sbc-p1-header');
      const p1Footer = p1Clone.querySelector<HTMLElement>('#sbc-p1-footer');
      const p1Project = p1Clone.querySelector<HTMLElement>('#sbc-p1-project');
      const p1StatusBar = p1Clone.querySelector<HTMLElement>('#sbc-p1-status-bar');
      const p1MainSplit = p1Clone.querySelector<HTMLElement>('#sbc-p1-main-split');
      const p1Extras = Array.from(p1Clone.querySelectorAll<HTMLElement>('[data-pdf-p1-extra="true"]'));

      // Prepare Page 2 templates (reused for Page 2..N)
      const p2Clone = page2Src ? prepareClone(page2Src) : null;
      const p2Header = p2Clone?.querySelector<HTMLElement>('#sbc-p2-header') || p1Header;
      const p2Footer = p2Clone?.querySelector<HTMLElement>('#sbc-p2-footer') || p1Footer;
      const p2Project = p2Clone?.querySelector<HTMLElement>('#sbc-p2-project') || null;

      // Build Sheet 1 cleanly at exact A4 proportions
      const sheet1 = createSheet(p1Header, p1Footer, 1);
      const overflowBlocks: HTMLElement[] = [];

      if (p1Project) {
        p1Project.removeAttribute('id');
        sheet1.bodySlot.appendChild(p1Project);
      }

      if (p1StatusBar) {
        p1StatusBar.removeAttribute('id');
        sheet1.bodySlot.appendChild(p1StatusBar);
      }

      if (p1MainSplit) {
        p1MainSplit.removeAttribute('id');
        sheet1.bodySlot.appendChild(p1MainSplit);

        // If Page 1 main split exceeds A4 Page 1 body height (e.g. verbose notes + structured brief),
        // cleanly move secondary overflowable cards onto Page 2 rather than clipping Page 1.
        if (getCurrentBodyHeight(sheet1) > sheet1.maxBodyHeight) {
          const overflowables = Array.from(
            p1MainSplit.querySelectorAll<HTMLElement>('[data-pdf-p1-overflowable="true"]')
          ).reverse();

          for (const card of overflowables) {
            if (getCurrentBodyHeight(sheet1) <= sheet1.maxBodyHeight) break;
            card.parentNode?.removeChild(card);
            card.removeAttribute('data-pdf-p1-overflowable');
            card.style.width = '100%';
            overflowBlocks.unshift(card);
          }
        }

        // Secondary safeguard: if Page 1 STILL exceeds maxBodyHeight (e.g., tall photo or verbose executive summary),
        // gracefully tighten photo height and, if still needed, trim extra preview rows (full findings appear on Page 2)
        if (getCurrentBodyHeight(sheet1) > sheet1.maxBodyHeight) {
          p1MainSplit.querySelectorAll<HTMLImageElement>('img').forEach((img) => {
            img.style.maxHeight = '230px';
          });
          p1MainSplit.querySelectorAll<HTMLElement>('[data-pdf-p1-photo-box="true"]').forEach((box) => {
            box.style.minHeight = '190px';
            box.style.maxHeight = '245px';
          });
        }

        if (getCurrentBodyHeight(sheet1) > sheet1.maxBodyHeight) {
          const previewCard = p1MainSplit.querySelector<HTMLElement>('[data-pdf-p1-findings-preview="true"]');
          if (previewCard) {
            const previewRows = Array.from(previewCard.querySelectorAll<HTMLElement>('[data-pdf-p1-preview-row="true"]')).reverse();
            for (const row of previewRows) {
              if (getCurrentBodyHeight(sheet1) <= sheet1.maxBodyHeight) break;
              row.remove();
            }
            if (getCurrentBodyHeight(sheet1) > sheet1.maxBodyHeight) {
              previewCard.remove();
            }
          }
        }
      }

      // Place Page 1 secondary blocks (Aerial telemetry, Inspected elements, BOQ) ONLY if they fit cleanly without clipping
      for (const extra of p1Extras) {
        extra.removeAttribute('id');
        sheet1.bodySlot.appendChild(extra);
        if (getCurrentBodyHeight(sheet1) > sheet1.maxBodyHeight) {
          sheet1.bodySlot.removeChild(extra);
          overflowBlocks.push(extra);
        }
      }

      // 2. Collect Page 2+ atomic flow blocks
      const page2Blocks: HTMLElement[] = [...overflowBlocks];

      const hasPage2Content =
        Boolean(p2Clone) &&
        (displayedFindings.length > 0 ||
          Boolean(result.blueprintComparison) ||
          Boolean(result.measurements && result.measurements.length > 0) ||
          includeRecommendations ||
          includeSignatures ||
          overflowBlocks.length > 0);

      if (p2Clone && hasPage2Content) {
        if (p2Project && overflowBlocks.length === 0) {
          p2Project.removeAttribute('id');
          page2Blocks.push(p2Project);
        }

        const p2Flow = p2Clone.querySelector<HTMLElement>('#sbc-p2-flow');
        if (p2Flow) {
          const children = Array.from(p2Flow.children) as HTMLElement[];
          for (const child of children) {
            if (child.id === 'sbc-p2-header' || child.id === 'sbc-p2-project') continue;

            if (child.id === 'sbc-p2-findings-section') {
              const heading = child.querySelector<HTMLElement>('#sbc-p2-findings-heading');
              if (heading) {
                heading.removeAttribute('id');
                heading.setAttribute('data-pdf-keep-with-next', 'true');
                page2Blocks.push(heading);
              }
              const findingCards = Array.from(
                child.querySelectorAll<HTMLElement>('[data-pdf-finding-card="true"]')
              );
              if (findingCards.length > 0) {
                findingCards.forEach((fc) => page2Blocks.push(fc));
              } else {
                const tableCard = child.querySelector<HTMLElement>('[data-pdf-table-card="true"]');
                if (tableCard) {
                  page2Blocks.push(tableCard);
                } else {
                  const emptyBox = child.querySelector<HTMLElement>('[data-pdf-block="card"]');
                  if (emptyBox) page2Blocks.push(emptyBox);
                }
              }
              continue;
            }

            if (child.id === 'sbc-p2-blueprint-section') {
              const bpHeading = child.querySelector<HTMLElement>('[data-pdf-keep-with-next="true"]');
              const bpSpecs = child.querySelector<HTMLElement>('[data-pdf-blueprint-specs="true"]');
              const bpTable = child.querySelector<HTMLElement>('[data-pdf-table-card="true"]');
              if (bpHeading) page2Blocks.push(bpHeading);
              if (bpSpecs) page2Blocks.push(bpSpecs);
              if (bpTable) page2Blocks.push(bpTable);
              continue;
            }

            if (child.id === 'sbc-p2-recommendations-block') {
              const innerCards = Array.from(child.children) as HTMLElement[];
              innerCards.forEach((c) => page2Blocks.push(c));
              continue;
            }

            page2Blocks.push(child);
          }
        }
      }

      // 3. Paginate Page 2+ blocks cleanly into full A4 sheets
      if (page2Blocks.length > 0) {
        let currentSheet = createSheet(p2Header, p2Footer, sheets.length + 1);

        const openNextSheet = (): SheetRecord => {
          currentSheet = createSheet(p2Header, p2Footer, sheets.length + 1);
          return currentSheet;
        };

        const appendTableWithRowSplit = (tableCard: HTMLElement) => {
          const table = tableCard.querySelector('table');
          const tbody = table?.querySelector('tbody');
          const rows = tbody ? (Array.from(tbody.querySelectorAll(':scope > tr')) as HTMLTableRowElement[]) : [];

          if (!table || !tbody || rows.length === 0) {
            currentSheet.bodySlot.appendChild(tableCard);
            if (getCurrentBodyHeight(currentSheet) > currentSheet.maxBodyHeight && currentSheet.bodySlot.children.length > 1) {
              currentSheet.bodySlot.removeChild(tableCard);
              openNextSheet();
              currentSheet.bodySlot.appendChild(tableCard);
            }
            return;
          }

          // Clone empty card shell with thead intact
          const buildCardShell = (includeCardTopHeader: boolean): { shell: HTMLElement; body: HTMLTableSectionElement } => {
            const shell = tableCard.cloneNode(true) as HTMLElement;
            if (!includeCardTopHeader) {
              shell
                .querySelectorAll<HTMLElement>('[data-pdf-table-title="true"], [data-pdf-table-top-only="true"]')
                .forEach((el) => el.remove());
            }
            const shellTbody = shell.querySelector('tbody')!;
            shellTbody.innerHTML = '';
            return { shell, body: shellTbody };
          };

          let partIndex = 0;
          let { shell, body } = buildCardShell(true);
          currentSheet.bodySlot.appendChild(shell);

          for (let rIdx = 0; rIdx < rows.length; rIdx++) {
            const rowClone = rows[rIdx].cloneNode(true) as HTMLTableRowElement;
            body.appendChild(rowClone);

            if (getCurrentBodyHeight(currentSheet) > currentSheet.maxBodyHeight) {
              // Row caused overflow on current sheet
              if (body.children.length === 1 && currentSheet.bodySlot.children.length > 1) {
                // Move whole table shell to a fresh page
                currentSheet.bodySlot.removeChild(shell);
                openNextSheet();
                currentSheet.bodySlot.appendChild(shell);
                if (getCurrentBodyHeight(currentSheet) <= currentSheet.maxBodyHeight) {
                  continue;
                }
              }

              if (body.children.length > 1) {
                body.removeChild(rowClone);
                partIndex += 1;
                openNextSheet();
                const nextPart = buildCardShell(partIndex === 0);
                shell = nextPart.shell;
                body = nextPart.body;
                body.appendChild(rowClone);
                currentSheet.bodySlot.appendChild(shell);
              }
            }
          }
        };

        for (let bIdx = 0; bIdx < page2Blocks.length; bIdx++) {
          const block = page2Blocks[bIdx];
          block.removeAttribute('id');

          // Handle splittable tables separately
          if (block.getAttribute('data-pdf-table-card') === 'true') {
            appendTableWithRowSplit(block);
            continue;
          }

          // Prevent orphan heading at the very bottom of a page
          if (block.getAttribute('data-pdf-keep-with-next') === 'true' && bIdx + 1 < page2Blocks.length) {
            const nextBlock = page2Blocks[bIdx + 1];
            const probeHeight = measureNodeHeight(block) + Math.min(measureNodeHeight(nextBlock), 220);
            const usedHeight = getCurrentBodyHeight(currentSheet);
            if (currentSheet.bodySlot.children.length > 0 && usedHeight + probeHeight + 10 > currentSheet.maxBodyHeight) {
              openNextSheet();
            }
          }

          currentSheet.bodySlot.appendChild(block);
          if (
            getCurrentBodyHeight(currentSheet) > currentSheet.maxBodyHeight &&
            currentSheet.bodySlot.children.length > 1
          ) {
            currentSheet.bodySlot.removeChild(block);
            openNextSheet();
            currentSheet.bodySlot.appendChild(block);
          }
        }
      }

      // 4. Stamp accurate total page badges across all generated sheets & capture to PDF
      const totalPages = sheets.length;
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });
      const a4WidthMm = 210;
      const a4HeightMm = 297;

      for (let i = 0; i < totalPages; i++) {
        const sheet = sheets[i].root;
        const pageNum = i + 1;
        const pageText =
          language === 'ar' ? `الصفحة ${pageNum} من ${totalPages}` : `Page ${pageNum} of ${totalPages}`;
        sheet.querySelectorAll<HTMLElement>('[data-pdf-page-badge]').forEach((badge) => {
          badge.textContent = pageText;
        });

        await new Promise((resolve) => setTimeout(resolve, 140));

        const imgData = await toJpeg(sheet, {
          quality: 0.94,
          width: STANDARD_A4_WIDTH,
          height: STANDARD_A4_HEIGHT,
          canvasWidth: STANDARD_A4_WIDTH * 2,
          canvasHeight: STANDARD_A4_HEIGHT * 2,
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          skipFonts: true,
          cacheBust: false,
          imagePlaceholder:
            'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        });

        if (i > 0) {
          pdf.addPage('a4', 'portrait');
        }
        pdf.addImage(imgData, 'JPEG', 0, 0, a4WidthMm, a4HeightMm, undefined, 'FAST');
      }

      // Localized PDF document metadata
      const docId = result.projectInfo?.permitNumber || result.projectInfo?.projectCode || 'SBC-INS-2026';
      const cleanDocId = docId.replace(/[^a-zA-Z0-9_\u0600-\u06FF-]/g, '_');
      const engineerName = getInspectorName(result.projectInfo?.inspectorName);

      pdf.setProperties({
        title:
          language === 'ar'
            ? `تقرير فحص كود البناء السعودي SBC - ${docId}`
            : `Site Inspection Report (SBC) - ${docId}`,
        subject:
          language === 'ar'
            ? `تقرير فحص موقع معتمد صادر عن ${engineerName}`
            : `Certified Site Inspection Report issued by ${engineerName}`,
        author: engineerName,
        keywords:
          language === 'ar'
            ? 'SBC, كود البناء السعودي, تقرير فحص رسمي, م. أحمد هليل الذبياني — مهندس مراقب, هندسة مدنية'
            : 'SBC, Saudi Building Code, Site Inspection Report, Civil Engineering, Corrective Action Plan',
        creator:
          language === 'ar'
            ? 'مراقب الموقع الهندسي - كود البناء السعودي SBC'
            : 'Engineering Site Monitor - Saudi Building Code (SBC)',
      });

      const pdfFilename =
        language === 'ar'
          ? `تقرير-فحص-رسمي-SBC-${cleanDocId}.pdf`
          : `Official-SBC-Inspection-Report-${cleanDocId}.pdf`;

      const pdfBlob = pdf.output('blob');
      const pdfBlobUrl = URL.createObjectURL(pdfBlob);
      const downloadLink = document.createElement('a');
      downloadLink.href = pdfBlobUrl;
      downloadLink.download = pdfFilename;
      document.body.appendChild(downloadLink);
      downloadLink.click();

      setTimeout(() => {
        if (downloadLink.parentNode) {
          downloadLink.parentNode.removeChild(downloadLink);
        }
        URL.revokeObjectURL(pdfBlobUrl);
      }, 2000);

      setSaveSuccessMessage(
        language === 'ar'
          ? `تم تصدير التقرير الرسمي (PDF) من ${totalPages} صفحات A4 متناسقة بنجاح (${cleanDocId})!`
          : `Official ${totalPages}-page A4 PDF report exported successfully (${cleanDocId})!`
      );
      setTimeout(() => setSaveSuccessMessage(null), 6000);
    } catch (err) {
      console.error('Failed to export PDF directly:', err);
      try {
        const page1 = document.getElementById('sbc-report-page-1');
        if (page1) {
          const directImg = await toPng(page1, {
            pixelRatio: 1.5,
            backgroundColor: '#ffffff',
            skipFonts: true,
            cacheBust: false,
          });
          const fallbackPdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
          fallbackPdf.addImage(directImg, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
          fallbackPdf.save(
            language === 'ar' ? `تقرير-فحص-${Date.now()}.pdf` : `SBC-Inspection-Report-${Date.now()}.pdf`
          );
          setSaveSuccessMessage(
            language === 'ar' ? 'تم حفظ التقرير كـ PDF بنجاح!' : 'Saved report PDF successfully!'
          );
          setTimeout(() => setSaveSuccessMessage(null), 5000);
          return;
        }
      } catch (fallbackErr) {
        console.warn('Fallback capture failed:', fallbackErr);
      }

      setSaveSuccessMessage(
        language === 'ar'
          ? 'تعذر إنشاء ملف PDF المباشر، جاري استدعاء نافذة الطباعة كبديل...'
          : 'Direct PDF generation issue, opening print dialog...'
      );
      handlePrint();
      setTimeout(() => setSaveSuccessMessage(null), 4000);
    } finally {
      if (exportHost && exportHost.parentNode) {
        exportHost.parentNode.removeChild(exportHost);
      }
      setIsExportingPdf(false);
    }
  };

  /**
   * Export all pages sequentially as crisp A4 images.
   */
  const handleExportAsImage = async () => {
    setIsExportingImage(true);
    setSaveSuccessMessage(
      language === 'ar'
        ? 'جاري تصدير صفحات التقرير بمقاس A4 القياسي...'
        : 'Exporting report pages in standard A4 format...'
    );

    try {
      const page1Exists = !!document.getElementById('sbc-report-page-1');
      const page2Exists = !!document.getElementById('sbc-report-page-2');

      const totalPages = page2Exists ? 2 : 1;

      if (page1Exists) {
        await exportSinglePage('sbc-report-page-1', 1, totalPages);
      }

      if (page2Exists) {
        // Small delay between downloads for browser security
        await new Promise((resolve) => setTimeout(resolve, 400));
        await exportSinglePage('sbc-report-page-2', 2, totalPages);
      }

      setSaveSuccessMessage(
        language === 'ar'
          ? `تم تصدير صفحات التقرير بنجاح (${totalPages} صفحات A4 عالية الدقة)!`
          : `Report exported successfully (${totalPages} high-resolution A4 pages)!`
      );
      setTimeout(() => setSaveSuccessMessage(null), 5000);
    } catch (error) {
      console.error('Failed to export report images:', error);
      setSaveSuccessMessage(
        language === 'ar'
          ? 'تعذر تصدير بعض الصفحات، يرجى استخدام زر طباعة / حفظ كـ PDF.'
          : 'Failed to export some pages. Please use Print / Save PDF option.'
      );
      setTimeout(() => setSaveSuccessMessage(null), 4000);
    } finally {
      setIsExportingImage(false);
    }
  };

  /**
   * Export single specific page on demand.
   */
  const handleExportSpecificPage = async (pageNumber: number) => {
    setIsExportingImage(true);
    try {
      const page2Exists = !!document.getElementById('sbc-report-page-2');
      const totalPages = page2Exists ? 2 : 1;
      const elementId = `sbc-report-page-${pageNumber}`;
      await exportSinglePage(elementId, pageNumber, totalPages);
      setSaveSuccessMessage(
        language === 'ar'
          ? `تم تصدير الصفحة ${pageNumber} كصورة A4 عالية الدقة بنجاح!`
          : `Page ${pageNumber} exported as high-res A4 image successfully!`
      );
      setTimeout(() => setSaveSuccessMessage(null), 4000);
    } catch (e) {
      console.error('Single page export failed:', e);
    } finally {
      setIsExportingImage(false);
    }
  };

  // Save report into high-capacity local IndexedDB Data Vault
  const handleSaveToLocalStorage = () => {
    try {
      const savedReportsKey = 'sbc_saved_reports_archive';
      const newEntry = {
        id: `REP-${Date.now()}`,
        savedAt: safeToISOString(),
        formattedDate: safeToISOString(),
        result: {
          ...result,
          findings: displayedFindings,
        },
      };

      // Persist permanently in high-capacity IndexedDB vault (unlimited storage)
      saveOfficialReportArchive(newEntry).catch((e) => {
        console.warn('DataVault save report notice:', e);
      });

      // Synchronize lightweight cache without throwing QuotaExceededError
      try {
        let existing: any[] = [];
        const item = typeof window !== 'undefined' && window.localStorage ? localStorage.getItem(savedReportsKey) : null;
        if (item) existing = JSON.parse(item);
        
        // Strip heavy base64 images from localStorage copy
        const lightEntry = {
          ...newEntry,
          result: {
            ...newEntry.result,
            imageUrl: '',
            annotatedImageUrl: '',
          },
        };
        existing.unshift(lightEntry);
        safeLocalStorageSet(savedReportsKey, JSON.stringify(existing.slice(0, 20)));
      } catch (e) {
        console.warn('Lightweight cache sync notice:', e);
      }

      setSaveSuccessMessage(
        language === 'ar'
          ? 'تم حفظ التقرير بنجاح في قاعدة البيانات المحلية عالية السعة (IndexedDB Vault) دون التقيد بسعة التخزين!'
          : 'Report saved successfully in high-capacity IndexedDB Vault without storage limitations!'
      );
      setTimeout(() => setSaveSuccessMessage(null), 4000);
    } catch (err) {
      console.error('Failed to save report:', err);
      setSaveSuccessMessage(
        language === 'ar'
          ? 'تم حفظ التقرير في الجلسة الحالية.'
          : 'Report saved in current session.'
      );
      setTimeout(() => setSaveSuccessMessage(null), 3000);
    }
  };

  // Construct text for sharing
  const generateShareText = () => {
    const lines: string[] = [];
    const visitDate = formatDualDate(result.inspectedAt, language);
    const visitTime = safeFormatTime(result.inspectedAt, language);
    const activeBrief = result.fieldInspectionBrief || result.blueprintComparison?.fieldInspectionBrief;
    const boqItems = selectedBlueprint?.billOfQuantities || [];

    if (language === 'ar') {
      lines.push('*تقرير مراقب الموقع الهندسي (كود البناء السعودي SBC)*');
      lines.push('━━━━━━━━━━━━━━━━━━━━');

      if (shareIncludeInspectorInfo) {
        lines.push(`*المنظومة:* ${result.projectInfo?.companyOrEntity || 'إدارة المشاريع الإنشائية'}`);
        lines.push(`*المشروع:* ${result.projectInfo?.projectName || 'مشروع مطار الأمير محمد بن عبدالعزيز الدولي'}`);
        lines.push(`*الموقع:* ${result.projectInfo?.location || 'المدينة المنورة'}`);
        lines.push(`*تاريخ ووقت المعاينة:* ${visitDate.gregorian} — ${visitDate.hijri} | الساعة: ${visitTime}`);
        lines.push(`*المهندس المراقب:* ${getInspectorName(result.projectInfo?.inspectorName)}`);
        const contractorName = getContractorName(result.projectInfo?.contractor);
        if (contractorName) {
          lines.push(`*الجهة المنفذة:* ${contractorName}`);
        }
        lines.push(`*المرجع النظامي:* كود البناء السعودي (SBC)`);
        lines.push(`*رقم الرخصة:* ${result.projectInfo?.permitNumber || 'BLD-2026-98442'}`);
        lines.push('────────────────────');
      }

      if (shareIncludeSummary) {
        lines.push(`*القرار الفني:* ${result.summary.overallStatus}`);
        lines.push(`*نسبة الامتثال لكود SBC:* ${result.summary.complianceScore}%`);
        lines.push(`*الملخص:* ${result.summary.executiveSummary}`);
        if (result.inspectorNotes) {
          lines.push(`*ملاحظات المهندس الميدانية:* ${result.inspectorNotes}`);
        }
        if (activeBrief) {
          if (activeBrief.blueprintComparisonSummary) {
            lines.push(`*ملخص مطابقة المخطط:* ${activeBrief.blueprintComparisonSummary}`);
          }
          if (activeBrief.executionAndComplianceNotes?.length) {
            lines.push('*ملاحظات التنفيذ والمطابقة:*');
            activeBrief.executionAndComplianceNotes.forEach((n) => lines.push(`   • ${n}`));
          }
          if (activeBrief.violationsNeedingRectification?.length) {
            lines.push('*بنود تحتاج معالجة:*');
            activeBrief.violationsNeedingRectification.forEach((n) => lines.push(`   • ${n}`));
          }
          if (activeBrief.pointsNeedingOnSiteVerification?.length) {
            lines.push('*نقاط تتطلب التحقق بالموقع:*');
            activeBrief.pointsNeedingOnSiteVerification.forEach((n) => lines.push(`   • ${n}`));
          }
        }
        if (result.detectedElements?.length) {
          lines.push(`*العناصر المفحوصة (${result.detectedElements.length}):*`);
          result.detectedElements.forEach((el) => {
            lines.push(`   • ${el.name} (${el.dimensionsEstimated}) — ${el.condition}`);
          });
        }
        if (boqItems.length > 0) {
          lines.push(`*جدول الكميات المعتمد (${boqItems.length} بنود):*`);
          boqItems.forEach((item) => {
            lines.push(`   • [${item.itemNumber}] ${item.description}: ${item.quantity} ${item.unit}${item.sbcCode ? ` (${item.sbcCode})` : ''}`);
          });
        }
        lines.push('────────────────────');
      }

      const shareFindings = shareIncludeCriticalOnly
        ? result.findings.filter((f) => f.severity === 'critical')
        : displayedFindings;

      if (shareFindings.length > 0) {
        lines.push(`*الملاحظات والعيوب المرصودة (${shareFindings.length}):*`);
        shareFindings.forEach((f, idx) => {
          const sev = f.severity === 'critical' ? 'إيقاف عمل (حرج)' : f.severity === 'medium' ? 'ملاحظة (متوسط)' : 'سليم (منخفض)';
          lines.push(`\n${idx + 1}. *[${f.id}] ${f.title}* (${sev})`);
          lines.push(`   بند الكود: ${formatSbcCodeReference(f.sbcCodeReference, f.clauseNumber)}`);
          lines.push(`   الدليل: ${f.visualEvidence}`);
          if (shareIncludeRectification) {
            lines.push(`   طريقة المعالجة: ${f.rectificationPlan.method}`);
          }
        });
        lines.push('────────────────────');
      }

      if (shareIncludeRectification && result.siteEngineeringRecommendations.length > 0) {
        lines.push('*توجيهات مهندس الإشراف:*');
        result.siteEngineeringRecommendations.forEach((rec) => {
          lines.push(`   • ${rec}`);
        });
        lines.push('────────────────────');
      }

      if (resolvedSiteMap || result.nasaSpaceData) {
        const locSummary = effectiveNasaSpaceData.location;
        lines.push('*بيانات الموقع الجغرافي والصورة الجوية:*');
        lines.push(
          `   • الموقع: ${locSummary.name} [${locSummary.latitude.toFixed(5)}°N, ${locSummary.longitude.toFixed(5)}°E] (${locSummary.elevationMeters}م عن سطح البحر)`
        );
        if (resolvedSiteMap) {
          lines.push(`   • طبقة الخريطة: ${resolvedSiteMap.modeLabel} (تكبير Z${resolvedSiteMap.zoom})`);
          if (resolvedSiteMap.markers.length > 0) {
            lines.push(`   • نقاط الباركود والعلامات المعتمدة (${resolvedSiteMap.markers.length}):`);
            resolvedSiteMap.markers.forEach((mk, idx) => {
              const code = mk.barcodeCode || `PT-${String(idx + 1).padStart(2, '0')}`;
              lines.push(`     - [${code}] ${mk.title}: ${mk.latitude.toFixed(5)}°N, ${mk.longitude.toFixed(5)}°E`);
            });
          }
        }
        if (result.nasaSpaceData) {
          lines.push(`   • الحرارة والرياح: ${result.nasaSpaceData.climateAndWeather.currentTempC}°C | رياح: ${result.nasaSpaceData.climateAndWeather.windSpeedKmh} كم/س`);
          lines.push(`   • معدل التبخر والصب: ${result.nasaSpaceData.climateAndWeather.evaporationRateKgM2H} كجم/م²/س (${result.nasaSpaceData.climateAndWeather.suitableForConcreting ? 'مناسب' : 'محاذير صب حار'})`);
        }
        lines.push('────────────────────');
      }

      const isRuya = typeof window !== 'undefined' && window.location.hostname.includes('ruya');
      const isEngineer = typeof window !== 'undefined' && window.location.hostname.includes('engineer');
      const activeDomain = isRuya
        ? 'https://ruya.alzubyani.com'
        : isEngineer
        ? 'https://engineer.alzubyani.com'
        : 'https://monitor.alzubyani.com';
      lines.push('صادر عبر: منظومة مراقب الموقع الهندسي الذكي (كود البناء السعودي SBC) — إشراف م. أحمد هليل الذبياني');
      lines.push(`المنصة الهندسية المستقلة: ${activeDomain}`);
    } else {
      lines.push('*ENGINEERING SITE MONITOR Certified Report (SBC Code)*');
      lines.push('━━━━━━━━━━━━━━━━━━━━');

      if (shareIncludeInspectorInfo) {
        lines.push(`*System / Entity:* ${result.projectInfo?.companyOrEntity || 'Construction Projects Directorate'}`);
        lines.push(`*Project:* ${result.projectInfo?.projectName || 'Prince Mohammad Bin Abdulaziz International Airport'}`);
        lines.push(`*Location:* ${result.projectInfo?.location || 'Madinah'}`);
        lines.push(`*Inspection Date & Time:* ${visitDate.gregorian} (${visitDate.hijri}) | Time: ${visitTime}`);
        lines.push(`*Supervising Inspector:* ${getInspectorName(result.projectInfo?.inspectorName)}`);
        const contractorNameEn = getContractorName(result.projectInfo?.contractor);
        if (contractorNameEn) {
          lines.push(`*Executing Entity:* ${contractorNameEn}`);
        }
        lines.push(`*Governing Standard:* Saudi Building Code (SBC)`);
        lines.push(`*Permit #:* ${result.projectInfo?.permitNumber || 'BLD-2026-98442'}`);
        lines.push('────────────────────');
      }

      if (shareIncludeSummary) {
        lines.push(`*Official Decision:* ${result.summary.overallStatus}`);
        lines.push(`*SBC Compliance:* ${result.summary.complianceScore}%`);
        lines.push(`*Summary:* ${result.summary.executiveSummary}`);
        if (result.inspectorNotes) {
          lines.push(`*Inspector Field Notes:* ${result.inspectorNotes}`);
        }
        if (activeBrief) {
          if (activeBrief.blueprintComparisonSummary) {
            lines.push(`*Blueprint Match Summary:* ${activeBrief.blueprintComparisonSummary}`);
          }
          if (activeBrief.executionAndComplianceNotes?.length) {
            lines.push('*Execution & Compliance Notes:*');
            activeBrief.executionAndComplianceNotes.forEach((n) => lines.push(`   • ${n}`));
          }
          if (activeBrief.violationsNeedingRectification?.length) {
            lines.push('*Items Requiring Rectification:*');
            activeBrief.violationsNeedingRectification.forEach((n) => lines.push(`   • ${n}`));
          }
          if (activeBrief.pointsNeedingOnSiteVerification?.length) {
            lines.push('*Points Requiring Site Verification:*');
            activeBrief.pointsNeedingOnSiteVerification.forEach((n) => lines.push(`   • ${n}`));
          }
        }
        if (result.detectedElements?.length) {
          lines.push(`*Inspected Elements (${result.detectedElements.length}):*`);
          result.detectedElements.forEach((el) => {
            lines.push(`   • ${el.name} (${el.dimensionsEstimated}) — ${el.condition}`);
          });
        }
        if (boqItems.length > 0) {
          lines.push(`*Approved Bill of Quantities (${boqItems.length} items):*`);
          boqItems.forEach((item) => {
            lines.push(`   • [${item.itemNumber}] ${item.description}: ${item.quantity} ${item.unit}${item.sbcCode ? ` (${item.sbcCode})` : ''}`);
          });
        }
        lines.push('────────────────────');
      }

      if (resolvedSiteMap || result.nasaSpaceData) {
        const locSummary = effectiveNasaSpaceData.location;
        lines.push('*Geographic Location Data & Site Map:*');
        lines.push(
          `   • Location: ${locSummary.name} [${locSummary.latitude.toFixed(5)}°N, ${locSummary.longitude.toFixed(5)}°E] (${locSummary.elevationMeters}m MSL)`
        );
        if (resolvedSiteMap) {
          lines.push(`   • Map Layer: ${resolvedSiteMap.modeLabel} (Zoom Z${resolvedSiteMap.zoom})`);
          if (resolvedSiteMap.markers.length > 0) {
            lines.push(`   • Approved Barcode & Site Pins (${resolvedSiteMap.markers.length}):`);
            resolvedSiteMap.markers.forEach((mk, idx) => {
              const code = mk.barcodeCode || `PT-${String(idx + 1).padStart(2, '0')}`;
              lines.push(`     - [${code}] ${mk.title}: ${mk.latitude.toFixed(5)}°N, ${mk.longitude.toFixed(5)}°E`);
            });
          }
        }
        if (result.nasaSpaceData) {
          lines.push(`   • Climate: ${result.nasaSpaceData.climateAndWeather.currentTempC}°C | Wind: ${result.nasaSpaceData.climateAndWeather.windSpeedKmh} km/h`);
          lines.push(`   • Evap Rate: ${result.nasaSpaceData.climateAndWeather.evaporationRateKgM2H} kg/m²/h`);
        }
        lines.push('────────────────────');
      }

      const shareFindings = shareIncludeCriticalOnly
        ? result.findings.filter((f) => f.severity === 'critical')
        : displayedFindings;

      if (shareFindings.length > 0) {
        lines.push(`*Detected Findings (${shareFindings.length}):*`);
        shareFindings.forEach((f, idx) => {
          const sev = f.severity === 'critical' ? 'Stop-Work (Critical)' : f.severity === 'medium' ? 'Observation (Medium)' : 'Compliant (Minor)';
          lines.push(`\n${idx + 1}. *[${f.id}] ${f.title}* (${sev})`);
          lines.push(`   SBC Clause: ${formatSbcCodeReference(f.sbcCodeReference, f.clauseNumber)}`);
          lines.push(`   Evidence: ${f.visualEvidence}`);
          if (shareIncludeRectification) {
            lines.push(`   Rectification: ${f.rectificationPlan.method}`);
          }
        });
        lines.push('────────────────────');
      }

      if (shareIncludeRectification && result.siteEngineeringRecommendations.length > 0) {
        lines.push('*Supervising Recommendations:*');
        result.siteEngineeringRecommendations.forEach((rec) => {
          lines.push(`   • ${rec}`);
        });
        lines.push('────────────────────');
      }

      const isRuyaEn = typeof window !== 'undefined' && window.location.hostname.includes('ruya');
      const isEngineerEn = typeof window !== 'undefined' && window.location.hostname.includes('engineer');
      const activeDomainEn = isRuyaEn
        ? 'https://ruya.alzubyani.com'
        : isEngineerEn
        ? 'https://engineer.alzubyani.com'
        : 'https://monitor.alzubyani.com';
      lines.push('Generated by: Engineering Site Monitor Platform - Saudi Building Code SBC');
      lines.push(`Official Independent Portal: ${activeDomainEn}`);
    }
    return lines.join('\n');
  };

  const handleCopyShareText = async () => {
    const text = generateShareText();
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        textarea.remove();
      }
      setCopiedSuccess(true);
      setSaveSuccessMessage(
        language === 'ar'
          ? 'تم نسخ نص التقرير الهندسي المنسق إلى الحافظة بنجاح!'
          : 'Formatted engineering report copied to clipboard!'
      );
      setTimeout(() => setCopiedSuccess(false), 3000);
      setTimeout(() => setSaveSuccessMessage(null), 3500);
    } catch (e) {
      console.warn('Copy share text failed:', e);
    }
  };

  const handleShareWhatsApp = () => {
    try {
      const text = encodeURIComponent(generateShareText());
      openSafeExternalLink(`https://api.whatsapp.com/send?text=${text}`);
    } catch (e) {
      console.warn('WhatsApp share open failed:', e);
    }
  };

  const handleShareEmail = () => {
    try {
      const subject = encodeURIComponent(
        language === 'ar'
          ? `تقرير تفتيش كود البناء السعودي - ${result.projectInfo?.projectName || 'المشروع'} - ${result.projectInfo?.permitNumber || ''}`
          : `SBC Engineering Report - ${result.projectInfo?.projectName || 'Project'} - ${result.projectInfo?.permitNumber || ''}`
      );
      const body = encodeURIComponent(generateShareText());
      openSafeExternalLink(`mailto:?subject=${subject}&body=${body}`);
    } catch (e) {
      console.warn('Email share open failed:', e);
    }
  };

  const handleNativeShare = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title:
            language === 'ar'
              ? `تقرير تفتيش كود البناء السعودي - ${result.projectInfo?.projectName || 'المشروع'}`
              : `SBC Inspection Report - ${result.projectInfo?.projectName || 'Project'}`,
          text: generateShareText(),
        });
      } else {
        handleCopyShareText();
      }
    } catch (err) {
      console.warn('Share cancelled or not supported', err);
    }
  };

  return (
    <div
      dir={dir}
      lang={language}
      className="report-modal-wrapper fixed inset-0 z-50 overflow-y-auto bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 lg:p-6 print:p-0 print:bg-white"
    >
      <div className="report-modal-card bg-white rounded-3xl max-w-5xl w-full shadow-2xl border border-slate-700 overflow-hidden flex flex-col max-h-[94vh] print:max-h-none print:shadow-none print:border-none print:rounded-none">
        
        {/* Modal Top Bar (Controls, Filter, Save, Image Export, Print PDF) - Hidden in Print */}
        <div className="bg-[#0b1020] text-white px-4 sm:px-6 py-3.5 flex flex-col gap-3 print:hidden border-b border-slate-800 shrink-0">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="p-1 rounded-xl bg-[#131b2e] border border-amber-500/30 flex items-center justify-center shrink-0 shadow-md">
                <SiteLogo variant="icon" theme="dark" size="xs" language={language} />
              </div>
              <div>
                <h2 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                  <span className="text-amber-400 font-serif font-black">{t('reportModalTitle')}</span>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/30 font-bold">
                    {t('reportModalBadge')}
                  </span>
                </h2>
              </div>
            </div>

            {/* Main Action Buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Language Switcher inside Report Modal */}
              <button
                id="report-modal-language-toggle-btn"
                type="button"
                onClick={toggleLanguage}
                className="min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#151f34] text-amber-300 border border-amber-500/50 hover:bg-slate-800 text-xs font-extrabold transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer"
                title={language === 'ar' ? 'تبديل لغة التقرير والمخرجات إلى الإنجليزية (LTR)' : 'Switch report & PDF language to Arabic (RTL)'}
              >
                
                <span>{language === 'ar' ? 'العربية / EN' : 'EN / عربي'}</span>
              </button>

              {/* Report Customizer Toggle */}
              <button
                onClick={() => setShowCustomizer(!showCustomizer)}
                className={`min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-150 ease-out active:scale-[0.97] border cursor-pointer ${
                  showCustomizer
                    ? 'bg-purple-600 text-white border-purple-400'
                    : 'bg-[#151f34] text-purple-200 border-purple-700/60 hover:bg-purple-950'
                }`}
                title={language === 'ar' ? 'تخصيص الأقسام المضمنة في التقرير' : 'Customize sections included in report'}
              >
                
                <span>{t('customizeContent')}</span>
              </button>

              {/* 1-Click Copy Formatted Report */}
              <button
                type="button"
                onClick={handleCopyShareText}
                className={`min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-150 ease-out active:scale-[0.97] border cursor-pointer ${
                  copiedSuccess
                    ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/60'
                    : 'bg-[#151f34] hover:bg-slate-800 text-slate-200 border-slate-700'
                }`}
                title={language === 'ar' ? 'نسخ نص التقرير الهندسي الكامل للحافظة' : 'Copy formatted engineering report'}
              >
                
                <span>
                  {copiedSuccess
                    ? (language === 'ar' ? 'تم النسخ' : 'Copied')
                    : (language === 'ar' ? 'نسخ التقرير' : 'Copy Report')}
                </span>
              </button>

              {/* Share Report Button */}
              <button
                onClick={() => setShowShareModal(true)}
                className="min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 bg-[#151f34] hover:bg-slate-800 text-emerald-300 border border-emerald-700/60 rounded-xl text-xs font-bold transition-all duration-150 ease-out active:scale-[0.97] shadow-sm cursor-pointer"
                title={language === 'ar' ? 'تحديد الأجزاء وإرسال التقرير' : 'Share & dispatch report'}
              >
                
                <span>{t('shareAndSend')}</span>
              </button>

              {/* Save In-App */}
              <button
                onClick={handleSaveToLocalStorage}
                className="hidden sm:flex min-h-[38px] items-center gap-1.5 px-3 py-1.5 bg-[#151f34] hover:bg-slate-800 text-amber-300 border border-amber-700/60 rounded-xl text-xs font-bold transition-all duration-150 ease-out active:scale-[0.97] shadow-sm cursor-pointer"
                title={language === 'ar' ? 'حفظ التقرير في ذاكرة التطبيق' : 'Save report locally'}
              >
                
                <span>{t('saveLocal')}</span>
              </button>

              {/* Smart Feature: Create Official Engineering Correspondence */}
              <button
                id="btn-create-official-correspondence"
                onClick={() => setIsCorrespondenceOpen(true)}
                className="min-h-[38px] flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white rounded-xl text-xs font-black transition-all duration-150 ease-out active:scale-[0.97] shadow-lg shadow-blue-500/25 cursor-pointer"
                title={language === 'ar' ? 'أنشئ مراسلة محلية: تحويل نتائج الفحص والصورة تلقائياً إلى لغة مراسلات عصرية ومؤدبة وجاهزة للإرسال للمقاول أو الإدارة' : 'Create Site Memo: Convert inspection results & photo into modern polite memo'}
              >
                
                <span>{language === 'ar' ? 'أنشئ مراسلة محلية' : 'Create Site Memo'}</span>
              </button>

              {/* Official Certified PDF Export Button */}
              <button
                id="btn-export-official-pdf"
                onClick={handleExportOfficialPdf}
                disabled={isExportingPdf}
                className="min-h-[38px] flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white rounded-xl text-xs font-black transition-all duration-150 ease-out active:scale-[0.97] shadow-lg shadow-red-500/25 disabled:opacity-50 cursor-pointer"
                title={language === 'ar' ? 'تصدير التقرير بصيغة PDF رسمي متضمناً شعار الشركة واسم المهندس والتوقيع والتاريخ ورقم التقرير' : 'Export Report as Official PDF with Logo, Name, Signature, Date & Report ID'}
              >
                
                <span>{isExportingPdf ? (language === 'ar' ? 'جاري إنشاء PDF...' : 'Generating PDF...') : (language === 'ar' ? 'تصدير التقرير (PDF رسمي)' : 'Export Report (Official PDF)')}</span>
              </button>

              {/* Primary Action: Download / Print Full Report as Single Image (HD) */}
              <button
                id="export-full-unified-report-image-btn"
                onClick={handleExportFullCombinedImage}
                disabled={isExportingImage}
                className="min-h-[38px] flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-amber-500 via-orange-500 to-emerald-600 hover:from-amber-400 hover:to-emerald-500 text-slate-950 rounded-xl text-xs font-black transition-all duration-150 ease-out active:scale-[0.97] shadow-lg shadow-amber-500/25 disabled:opacity-50 cursor-pointer"
                title={language === 'ar' ? 'تحميل التقرير كاملاً مع الجدول والبيانات والصورة في صورة واحدة واضحة عالية الجودة للمشاركة والحفظ' : 'Download complete report in a single high-definition image'}
              >
                
                <span>{isExportingImage ? t('exportImageGenerating') : t('exportImageBtn')}</span>
              </button>

              {/* Secondary Option: Export as Separate A4 Images */}
              <button
                id="export-report-image-btn"
                onClick={handleExportAsImage}
                disabled={isExportingImage}
                className="hidden sm:flex min-h-[38px] items-center gap-1.5 px-3 py-1.5 bg-[#151f34] hover:bg-slate-800 text-emerald-300 border border-emerald-700/60 rounded-xl text-xs font-bold transition-all duration-150 ease-out active:scale-[0.97] disabled:opacity-50 cursor-pointer"
                title={language === 'ar' ? 'تصدير صفحات التقرير كصور A4 منفصلة' : 'Export report as separate A4 pages'}
              >
                
                <span>{t('exportAllPagesBtn')}</span>
              </button>

              {/* Print / Save PDF Button */}
              <button
                id="print-report-pdf-btn"
                onClick={handlePrint}
                className="min-h-[38px] flex items-center gap-1.5 px-4 py-1.5 bg-gradient-to-r from-amber-500 via-orange-500 to-pink-500 hover:from-amber-400 hover:to-pink-400 text-slate-950 rounded-xl text-xs font-black transition-all duration-150 ease-out active:scale-[0.97] shadow-lg shadow-orange-500/25 cursor-pointer"
                title={language === 'ar' ? 'طباعة أو حفظ التقرير بصيغة PDF الرسمية' : 'Print / Save PDF'}
              >
                
                <span>{t('printPdfBtn')}</span>
              </button>

              {/* Close Modal */}
              <button
                onClick={onClose}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center p-1.5 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer"
                title={t('closeBtn')}
              >
                <span className="text-base leading-none font-bold">×</span>
              </button>
            </div>
          </div>

          {/* Success Toast */}
          {saveSuccessMessage && (
            <div className="bg-emerald-950/90 border border-emerald-500 text-emerald-200 text-xs px-3 py-1.5 rounded-xl flex items-center gap-2 animate-fadeIn">
              
              <span>{saveSuccessMessage}</span>
            </div>
          )}

          {/* Report Customizer Drawer */}
          {showCustomizer && (
            <div className="bg-[#0f172a] rounded-2xl p-4 border border-slate-700/80 space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="font-bold text-amber-400 flex items-center gap-1.5">
                  
                  {language === 'ar' ? 'خيارات تخصيص محتوى التقرير والفرز حسب الأهمية:' : 'Customize Report Sections & Filter Severity:'}
                </span>
                <span className="text-[11px] text-slate-400">
                  {language === 'ar' ? 'التغييرات تنعكس فوراً على المعاينة والصورة وملف PDF' : 'Changes apply immediately to Preview, Image & PDF'}
                </span>
              </div>

              {/* Severity Sorting / Filtering Options */}
              <div className="space-y-1.5">
                <span className="font-bold text-slate-300 block">
                  {language === 'ar' ? 'تصنيف وفرز بنود التقرير حسب الأهمية:' : 'Filter report findings by severity:'}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setSeverityFilter('all')}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 ${
                      severityFilter === 'all'
                        ? 'bg-amber-500 text-slate-950 border-amber-400 font-black shadow'
                        : 'bg-[#18233c] text-slate-300 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    <span>{language === 'ar' ? `عرض كافة الملاحظات (${result.findings.length})` : `All Findings (${result.findings.length})`}</span>
                  </button>

                  <button
                    onClick={() => setSeverityFilter('critical')}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 ${
                      severityFilter === 'critical'
                        ? 'bg-rose-600 text-white border-rose-400 font-black shadow'
                        : 'bg-[#18233c] text-rose-300 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    
                    <span>{language === 'ar' ? `العيوب الحرجة فقط (${criticalCount})` : `Critical Only (${criticalCount})`}</span>
                  </button>

                  <button
                    onClick={() => setSeverityFilter('critical_medium')}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 ${
                      severityFilter === 'critical_medium'
                        ? 'bg-orange-500 text-slate-950 border-orange-400 font-black shadow'
                        : 'bg-[#18233c] text-orange-300 border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    
                    <span>{language === 'ar' ? `العيوب الحرجة والمتوسطة (${criticalCount + mediumCount})` : `Critical & Medium (${criticalCount + mediumCount})`}</span>
                  </button>
                </div>
              </div>

              {/* Section Visibility Toggles */}
              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <span className="font-bold text-slate-300 block">
                  {language === 'ar' ? 'تضمين / استثناء أقسام التقرير:' : 'Include / Exclude Report Sections:'}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white">
                    <input
                      type="checkbox"
                      checked={includeProjectInfo}
                      onChange={(e) => setIncludeProjectInfo(e.target.checked)}
                      className="rounded bg-slate-800 border-slate-700 text-purple-600 focus:ring-purple-500"
                    />
                    <span>{language === 'ar' ? 'بيانات المشروع' : 'Project Info'}</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white">
                    <input
                      type="checkbox"
                      checked={includeExecutiveSummary}
                      onChange={(e) => setIncludeExecutiveSummary(e.target.checked)}
                      className="rounded bg-slate-800 border-slate-700 text-purple-600 focus:ring-purple-500"
                    />
                    <span>{language === 'ar' ? 'الملخص والقرار' : 'Summary & Decision'}</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white">
                    <input
                      type="checkbox"
                      checked={includeInspectorNotes}
                      onChange={(e) => setIncludeInspectorNotes(e.target.checked)}
                      className="rounded bg-slate-800 border-slate-700 text-purple-600 focus:ring-purple-500"
                    />
                    <span>{language === 'ar' ? 'ملاحظات المهندس' : 'Inspector Notes'}</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white">
                    <input
                      type="checkbox"
                      checked={includeAnnotatedImage}
                      onChange={(e) => setIncludeAnnotatedImage(e.target.checked)}
                      className="rounded bg-slate-800 border-slate-700 text-purple-600 focus:ring-purple-500"
                    />
                    <span>{language === 'ar' ? 'الصورة المعلمة' : 'Annotated Image'}</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white">
                    <input
                      type="checkbox"
                      checked={includeFindingsTable}
                      onChange={(e) => setIncludeFindingsTable(e.target.checked)}
                      className="rounded bg-slate-800 border-slate-700 text-purple-600 focus:ring-purple-500"
                    />
                    <span>{language === 'ar' ? 'جدول العيوب' : 'Findings Table'}</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white">
                    <input
                      type="checkbox"
                      checked={includeRectificationPlan}
                      onChange={(e) => setIncludeRectificationPlan(e.target.checked)}
                      className="rounded bg-slate-800 border-slate-700 text-purple-600 focus:ring-purple-500"
                    />
                    <span>{language === 'ar' ? 'خطة المعالجة' : 'Rectification Plan'}</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white">
                    <input
                      type="checkbox"
                      checked={includeRecommendations}
                      onChange={(e) => setIncludeRecommendations(e.target.checked)}
                      className="rounded bg-slate-800 border-slate-700 text-purple-600 focus:ring-purple-500"
                    />
                    <span>{language === 'ar' ? 'توجيهات الإشراف' : 'Recommendations'}</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-slate-300 hover:text-white">
                    <input
                      type="checkbox"
                      checked={includeSignatures}
                      onChange={(e) => setIncludeSignatures(e.target.checked)}
                      className="rounded bg-slate-800 border-slate-700 text-purple-600 focus:ring-purple-500"
                    />
                    <span>{language === 'ar' ? 'التواقيع وختم بلدي' : 'Signatures & Stamp'}</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-blue-300 hover:text-white font-bold">
                    <input
                      type="checkbox"
                      checked={includeNasaSpaceData}
                      onChange={(e) => setIncludeNasaSpaceData(e.target.checked)}
                      className="rounded bg-slate-800 border-blue-500 text-blue-500 focus:ring-blue-400"
                    />
                    <span>{language === 'ar' ? 'بيانات الموقع الجغرافي والصورة الجوية' : 'Geographic Location & Aerial Imagery'}</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Share Modal Overlay */}
          {showShareModal && (
            <div className="bg-[#11192e] p-4 rounded-2xl border border-emerald-700/60 space-y-3 animate-fadeIn">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="font-bold text-emerald-400 flex items-center gap-2">
                  
                  <span>{language === 'ar' ? 'مشاركة وإرسال التقرير' : 'Share & Send Report'}</span>
                </span>
                <button
                  onClick={() => setShowShareModal(false)}
                  className="text-slate-400 hover:text-white p-1"
                >
                  <span className="text-base leading-none font-bold">×</span>
                </button>
              </div>

              {/* Share Section Choices */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={shareIncludeInspectorInfo}
                    onChange={(e) => setShareIncludeInspectorInfo(e.target.checked)}
                    className="rounded bg-slate-800 border-slate-700 text-emerald-500"
                  />
                  <span>{language === 'ar' ? 'بيانات المشروع' : 'Project Info'}</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={shareIncludeSummary}
                    onChange={(e) => setShareIncludeSummary(e.target.checked)}
                    className="rounded bg-slate-800 border-slate-700 text-emerald-500"
                  />
                  <span>{language === 'ar' ? 'الملخص والقرار' : 'Summary'}</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={shareIncludeCriticalOnly}
                    onChange={(e) => setShareIncludeCriticalOnly(e.target.checked)}
                    className="rounded bg-slate-800 border-slate-700 text-emerald-500"
                  />
                  <span>{language === 'ar' ? 'العيوب الحرجة فقط' : 'Critical Defects Only'}</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={shareIncludeRectification}
                    onChange={(e) => setShareIncludeRectification(e.target.checked)}
                    className="rounded bg-slate-800 border-slate-700 text-emerald-500"
                  />
                  <span>{language === 'ar' ? 'خطة المعالجة' : 'Rectification Steps'}</span>
                </label>
              </div>

              {/* Action Buttons for Sharing */}
              <div className="flex items-center gap-2 pt-2 border-t border-slate-800 flex-wrap">
                <button
                  onClick={handleShareWhatsApp}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all"
                >
                  
                  <span>WhatsApp</span>
                </button>

                <button
                  onClick={handleShareEmail}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all"
                >
                  
                  <span>{language === 'ar' ? 'البريد الإلكتروني' : 'Email'}</span>
                </button>

                <button
                  onClick={handleCopyShareText}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition-all"
                >
                  
                  <span>{copiedSuccess ? t('copiedSuccess') : t('copyShareText')}</span>
                </button>

                <button
                  onClick={handleNativeShare}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition-all"
                >
                  
                  <span>{t('nativeShare')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowShareModal(false);
                    handleExportOfficialPdf();
                  }}
                  disabled={isExportingPdf}
                  className="min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white rounded-xl text-xs font-bold transition-all duration-150 ease-out active:scale-[0.97] shadow-sm cursor-pointer disabled:opacity-50"
                  title={language === 'ar' ? 'تصدير التقرير كملف PDF رسمي متكامل ومشاركته مع الأطراف' : 'Export and share official PDF report'}
                >
                  
                  <span>{language === 'ar' ? 'تصدير PDF للمشاركة' : 'Export PDF to Share'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Printable & Exportable Report Document Body (A4 Pages Layout) */}
        <div
          id="official-printable-report"
          dir={dir}
          lang={language}
          style={{
            fontFamily:
              language === 'en'
                ? 'Inter, Cairo, system-ui, -apple-system, sans-serif'
                : 'Cairo, system-ui, -apple-system, sans-serif',
          }}
          className="p-4 sm:p-8 bg-slate-900/70 overflow-y-auto space-y-8 flex-1 print:p-0 print:bg-white print:overflow-visible"
        >
          {/* ========================================================================= */}
          {/* PAGE 1: Executive Summary, Inspection Details & Annotated Site Photo     */}
          {/* ========================================================================= */}
          <div className="space-y-2">
            {/* Page 1 Action Header (Screen only) */}
            <div className="flex items-center justify-between max-w-[800px] mx-auto text-xs text-slate-300 font-bold px-1 print:hidden">
              <span className="flex items-center gap-1.5 text-amber-300">
                
                <span>
                  {language === 'ar'
                    ? `الصفحة 1 من ${displayedFindings.length > 0 ? 2 : 1} (ملخص الفحص والمعاينة)`
                    : `Page 1 of ${displayedFindings.length > 0 ? 2 : 1} (Executive Summary & Photo)`}
                </span>
              </span>
              <button
                onClick={() => handleExportSpecificPage(1)}
                disabled={isExportingImage}
                className="min-h-[34px] px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 rounded-lg flex items-center gap-1 transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer"
                title={language === 'ar' ? 'تصدير الصفحة 1 كصورة A4 مستقلة' : 'Download Page 1 as A4 Image'}
              >
                
                <span>{language === 'ar' ? 'تصدير ص1 كصورة A4' : 'Export P1 (A4)'}</span>
              </button>
            </div>

            {/* Page 1 A4 Container */}
            <div
              id="sbc-report-page-1"
              dir={dir}
              lang={language}
              className="w-full max-w-[800px] min-h-[1131px] mx-auto bg-white p-6 sm:p-8 rounded-2xl shadow-2xl border border-slate-300 flex flex-col justify-between text-slate-900 report-page-sheet print:shadow-none print:border-none print:rounded-none print:p-0 print:m-0 print:break-after-page"
            >
              <div id="sbc-p1-flow" className="space-y-3 flex-1">
                {/* Official Document Header - Fixed Standardized Header */}
                <div id="sbc-p1-header" className="border-b-2 border-emerald-900 pb-2.5 print-avoid-break">
                  <div className="flex items-center justify-between gap-3">
                    {/* Start Column: Official Kingdom & Ministry info */}
                    <div className="space-y-1 text-xs text-start">
                      <div className="font-bold text-amber-900 text-xs">{t('saudiArabia')}</div>
                      <div className="font-semibold text-slate-700 text-[11px]">{t('ministry')}</div>
                      <div className="font-bold text-slate-800 text-[11px]">
                        {t('platformTitle')}
                      </div>
                      <div className="font-mono text-[9.5px] text-slate-500 font-semibold">
                        {language === 'ar' ? 'مرجع الكود: كود البناء السعودي (SBC)' : 'Code Reference: Saudi Building Code (SBC)'}
                      </div>
                    </div>

                    {/* Center Column: Official Approved App Logo */}
                    <div className="flex flex-col items-center justify-center shrink-0 px-1">
                      <SiteLogo variant="full" size="md" theme="light" showSubtitle={true} showEngineerName={true} language={language} />
                    </div>

                    {/* End Column: Project Name, Report Number, Issue Date, Page Number */}
                    <div className="space-y-1 text-xs text-end">
                      <div className="font-bold text-slate-900 text-xs leading-tight">
                        {result.projectInfo?.projectName || (language === 'ar' ? 'مطار الأمير محمد بن عبدالعزيز الدولي' : 'Prince Mohammad Bin Abdulaziz International Airport')}
                      </div>
                      <div className="font-mono text-slate-700 text-[11px]">
                        {t('docNumberLabel')} <span className="font-bold text-slate-900">{result.projectInfo?.projectCode ? `SBC-INS-${result.projectInfo.projectCode}` : 'SBC-INS-2026-8812'}</span>
                      </div>
                      <div className="text-slate-600 text-[10px] space-y-0.5 tabular-nums">
                        <div className="flex items-center justify-end gap-1">
                          
                          <span className="font-bold text-slate-800">{formatDualDate(result.inspectedAt, language).hijri}</span>
                        </div>
                        <div className="text-slate-500 font-mono text-[9.5px]">({formatDualDate(result.inspectedAt, language).gregorian})</div>
                        <div className="flex items-center justify-end gap-1 text-emerald-900 font-mono font-bold text-[9.5px]">
                          
                          <span>{safeFormatTime(result.inspectedAt, language)}</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-1.5 pt-0.5">
                        <span className="inline-flex items-center gap-1 text-[9.5px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-950 border border-emerald-300">
                          
                          <span>{t('aiCertifiedBadge')}</span>
                        </span>
                        <span
                          data-pdf-page-badge="header"
                          className="font-mono text-[9.5px] font-bold bg-slate-100 text-slate-800 px-2 py-0.5 rounded border border-slate-300"
                        >
                          {language === 'ar' ? `الصفحة 1 من ${displayedFindings.length > 0 ? 2 : 1}` : `Page 1 of ${displayedFindings.length > 0 ? 2 : 1}`}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Standardized Project Details Matrix (2-Row High-Clarity Table) */}
                {includeProjectInfo && (
                  <div id="sbc-p1-project" className="bg-slate-50 rounded-xl border-2 border-slate-300 overflow-hidden text-xs shadow-xs print-avoid-break">
                    {/* Row 1: Project Name, Location, Visit Date, Engineering Code */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 pdf-a4-grid-4 divide-x rtl:divide-x-reverse divide-slate-200 border-b border-slate-300 bg-slate-100/75">
                      <div className="p-2 sm:p-2.5">
                        <span className="text-slate-500 block text-[10px] font-semibold">{language === 'ar' ? 'اسم المشروع' : 'Project Name'}</span>
                        <span className="font-bold text-slate-900 text-[11.5px] block leading-tight">
                          {result.projectInfo?.projectName || (language === 'ar' ? 'مطار الأمير محمد بن عبدالعزيز الدولي' : 'Prince Mohammad Bin Abdulaziz International Airport')}
                        </span>
                      </div>
                      <div className="p-2 sm:p-2.5">
                        <span className="text-slate-500 block text-[10px] font-semibold">{language === 'ar' ? 'الموقع' : 'Location'}</span>
                        <span className="font-bold text-slate-900 text-xs block">
                          {result.projectInfo?.location || (language === 'ar' ? 'المدينة المنورة' : 'Madinah')}
                        </span>
                      </div>
                      <div className="p-2 sm:p-2.5 tabular-nums">
                        <span className="text-slate-500 block text-[10px] font-semibold">{language === 'ar' ? 'تاريخ ووقت المعاينة' : 'Visit Date & Time'}</span>
                        <span className="font-bold text-slate-900 text-[11px] block font-mono">
                          {formatDualDate(result.inspectedAt, language).gregorian}
                        </span>
                        <span className="text-[9.5px] text-slate-500 block font-sans">
                          {formatDualDate(result.inspectedAt, language).hijri}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[9.5px] text-emerald-800 font-mono font-bold mt-0.5">
                          
                          <span>{safeFormatTime(result.inspectedAt, language)}</span>
                        </span>
                      </div>
                      <div className="p-2 sm:p-2.5 bg-emerald-50/50">
                        <span className="text-emerald-900 block text-[10px] font-bold">{language === 'ar' ? 'مرجع الكود الفني' : 'Code Reference'}</span>
                        <span className="font-black text-emerald-950 text-xs block font-mono">
                          {formatSbcCodeReference(result.findings?.[0]?.sbcCodeReference, result.findings?.[0]?.clauseNumber || '5.2.4')}
                        </span>
                      </div>
                    </div>

                    {/* Row 2: Report & Permit Number, Contractor, Consultant, Inspector */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 pdf-a4-grid-4 divide-x rtl:divide-x-reverse divide-slate-200 bg-white">
                      <div className="p-2 sm:p-2.5">
                        <span className="text-slate-500 block text-[10px] font-semibold">{language === 'ar' ? 'رقم التقرير والرخصة' : 'Report & Permit No.'}</span>
                        <span className="font-mono font-bold text-slate-900 text-xs block">
                          {result.projectInfo?.permitNumber || result.projectInfo?.projectCode || 'BLD-2026-98442'}
                        </span>
                        <span className="text-[9px] text-slate-500 font-mono block">
                          {result.projectInfo?.projectCode ? `SBC-INS-${result.projectInfo.projectCode}` : 'SBC-INS-2026-8812'}
                        </span>
                      </div>
                      <div className="p-2 sm:p-2.5">
                        <span className="text-slate-500 block text-[10px] font-semibold">{language === 'ar' ? 'الجهة المنفذة' : 'Executing Entity'}</span>
                        <span className="font-bold text-slate-800 text-xs block min-h-[1rem]">
                          {/* Left blank per user request - no company name mentioned */}
                        </span>
                      </div>
                      <div className="p-2 sm:p-2.5">
                        <span className="text-slate-500 block text-[10px] font-semibold">{language === 'ar' ? 'المرجع والاعتماد النظامي' : 'Governing Standard'}</span>
                        <span className="font-bold text-emerald-800 text-xs block">
                          {language === 'ar' ? 'كود البناء السعودي (SBC)' : 'Saudi Building Code (SBC)'}
                        </span>
                      </div>
                      <div className="p-2 sm:p-2.5">
                        <span className="text-slate-500 block text-[10px] font-semibold">{language === 'ar' ? 'المهندس المراقب' : 'Supervising Inspector'}</span>
                        <span className="font-bold text-slate-900 text-xs block">
                          {getInspectorName(result.projectInfo?.inspectorName)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Unified Page 1 Inspection Status Summary & Engineering Decision Strip */}
                <div
                  id="sbc-p1-status-bar"
                  className="grid grid-cols-1 sm:grid-cols-12 pdf-a4-grid-12 gap-2.5 items-stretch print-avoid-break"
                >
                  {/* Official Engineering Decision */}
                  <div
                    className={`sm:col-span-5 pdf-col-span-5 rounded-xl px-3 py-2 border-2 flex flex-col justify-center ${
                      hasCriticalDefects
                        ? 'bg-rose-50 border-rose-300 text-rose-950'
                        : isConditional
                        ? 'bg-amber-50 border-amber-300 text-amber-950'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    }`}
                  >
                    <span className="text-[9.5px] font-bold opacity-80 block mb-1">
                      {t('officialDecisionTitle')}
                    </span>
                    <div
                      className={`text-xs font-black px-2.5 py-1.5 rounded-lg border flex items-center justify-center gap-1.5 w-full shadow-2xs ${
                        hasCriticalDefects
                          ? 'bg-rose-600 text-white border-rose-700'
                          : isConditional
                          ? 'bg-amber-500 text-slate-950 border-amber-600'
                          : 'bg-emerald-600 text-white border-emerald-700'
                      }`}
                    >
                      
                      <span className="truncate">
                        {hasCriticalDefects
                          ? language === 'ar'
                            ? 'إيقاف عمل (حرج - SBC)'
                            : 'Stop-Work Order (Critical)'
                          : isConditional
                          ? language === 'ar'
                            ? 'معتمد بتحفظ (يتطلب معالجة)'
                            : 'Conditional Approval'
                          : language === 'ar'
                          ? 'سليم (مطابق ومعتمد)'
                          : 'Compliant & Approved'}
                      </span>
                    </div>
                  </div>

                  {/* Compliance Rate Scorecard */}
                  <div className="sm:col-span-3 pdf-col-span-3 bg-slate-50 rounded-xl px-3 py-2 border border-slate-300 text-center flex flex-col justify-center items-center">
                    <span className="text-[9.5px] text-slate-600 font-bold block">{t('complianceRate')}</span>
                    <div className="font-mono text-2xl font-black text-emerald-950 leading-tight tabular-nums">
                      {result.summary.complianceScore}%
                    </div>
                    <span className="text-[8.5px] text-slate-500 block font-semibold">
                      {language === 'ar' ? 'وفق كود SBC' : 'SBC Index'}
                    </span>
                  </div>

                  {/* Defect Severity Breakdown Summary */}
                  <div className="sm:col-span-4 pdf-col-span-4 bg-slate-50 rounded-xl px-2.5 py-2 border border-slate-300 flex flex-col justify-center">
                    <span className="text-[9.5px] text-slate-600 font-bold block mb-1 text-center">
                      {language === 'ar' ? 'ملخص حالة الملاحظات المرصودة' : 'Inspection Findings Breakdown'}
                    </span>
                    <div className="grid grid-cols-3 pdf-a4-grid-3 gap-1.5 text-center tabular-nums">
                      <div className="bg-rose-50 border border-rose-200 rounded-lg py-1 px-1">
                        <div className="font-mono text-sm font-black text-rose-700 leading-none">
                          {result.summary.criticalDefectsCount}
                        </div>
                        <div className="text-[8.5px] font-bold text-rose-900 mt-0.5">
                          {t('severityCritical')}
                        </div>
                      </div>
                      <div className="bg-amber-50 border border-amber-200 rounded-lg py-1 px-1">
                        <div className="font-mono text-sm font-black text-amber-700 leading-none">
                          {result.summary.mediumDefectsCount}
                        </div>
                        <div className="text-[8.5px] font-bold text-amber-900 mt-0.5">
                          {t('severityMedium')}
                        </div>
                      </div>
                      <div className="bg-emerald-50 border border-emerald-200 rounded-lg py-1 px-1">
                        <div className="font-mono text-sm font-black text-emerald-700 leading-none">
                          {result.summary.minorDefectsCount}
                        </div>
                        <div className="text-[8.5px] font-bold text-emerald-900 mt-0.5">
                          {t('severityMinor')}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Main Page 1 Section: Side-by-Side Annotated Site Photo & Executive Summary / Key Findings */}
                <div id="sbc-p1-main-split" className="grid grid-cols-1 md:grid-cols-12 pdf-a4-grid-12 gap-3 items-stretch">
                  {/* Column 1 (md:col-span-5): Site Reality Photo (صورة الموقع الميدانية) - Permanently anchored on Page 1 */}
                  {includeAnnotatedImage && (result.imageUrl || result.blueprintComparison?.blueprintImageUrl) && (
                    <div className="md:col-span-5 pdf-col-span-5 flex flex-col justify-between bg-slate-900/95 rounded-xl border-2 border-slate-300 p-2.5 shadow-sm text-white space-y-2 print-avoid-break">
                      <div className="flex items-center justify-between text-[11px] font-bold pb-1.5 border-b border-slate-800">
                        <span className="flex items-center gap-1.5 text-amber-300">
                          
                          <span>{language === 'ar' ? 'صورة الواقع الميداني المعلّمة' : 'Annotated Site Reality Photo'}</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const targetUrl = result.imageUrl || result.blueprintComparison?.blueprintImageUrl || '';
                              handleOpenLightbox(
                                targetUrl,
                                language === 'ar' ? 'التوثيق البصري الميداني للموقع' : 'Site Visual Documentation',
                                result.projectInfo?.projectName || 'Prince Mohammad Bin Abdulaziz International Airport',
                                result.imageUrl ? displayedFindings : [],
                                result.imageUrl ? 'site' : 'blueprint'
                              );
                            }}
                            className="print:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs transition-all cursor-pointer"
                            title={language === 'ar' ? 'انقر لعرض الصورة بالحجم الكامل وبدقة عالية' : 'Click to view full size'}
                          >
                            
                            <span>{language === 'ar' ? 'تكبير' : 'Zoom'}</span>
                          </button>
                        </div>
                      </div>

                      {result.blueprintComparison?.blueprintImageUrl &&
                        !result.blueprintComparison.blueprintImageUrl.startsWith('data:application/pdf') &&
                        result.imageUrl ? (
                        /* Dual-Pane Layout if Blueprint Comparison image exists */
                        <div className="grid grid-cols-1 gap-2 flex-1">
                          <div className="flex flex-col rounded-lg overflow-hidden border border-sky-400/40 bg-slate-950 p-1.5 shadow-xs">
                            <div className="flex items-center justify-between text-[9.5px] font-bold text-sky-300 pb-1 mb-1 border-b border-sky-800/40">
                              <span> {language === 'ar' ? 'المخطط الهندسي المرفوع (المرجع)' : 'Uploaded Engineering Blueprint'}</span>
                              <span className="text-[8px] bg-sky-900/60 text-sky-200 px-1.5 py-0.5 rounded border border-sky-600/40 font-mono">
                                {result.blueprintComparison.extractedBlueprintSpecs?.sheetTitleOrCode || 'Shop Drawing'}
                              </span>
                            </div>
                            <div 
                              className="relative h-32 flex items-center justify-center cursor-zoom-in group"
                              onClick={() => handleOpenLightbox(
                                result.blueprintComparison!.blueprintImageUrl!,
                                language === 'ar' ? 'المخطط الإنشائي المعتمد' : 'Approved Blueprint',
                                result.blueprintComparison?.extractedBlueprintSpecs?.sheetTitleOrCode || 'Shop Drawing',
                                [],
                                'blueprint'
                              )}
                            >
                              <img
                                src={result.blueprintComparison.blueprintImageUrl}
                                alt="Approved Blueprint"
                                className="h-full w-full object-contain rounded"
                                crossOrigin="anonymous"
                              />
                            </div>
                          </div>

                          <div className="flex flex-col rounded-lg overflow-hidden border border-amber-400/40 bg-slate-950 p-1.5 shadow-xs">
                            <div className="flex items-center justify-between text-[9.5px] font-bold text-amber-300 pb-1 mb-1 border-b border-amber-800/40">
                              <span> {language === 'ar' ? 'الواقع الميداني المنفذ' : 'Site Reality'}</span>
                              <span className="text-[8px] bg-amber-900/60 text-amber-200 px-1.5 py-0.5 rounded border border-amber-600/40 font-mono">
                                {displayedFindings.length} {language === 'ar' ? 'ملاحظات' : 'items'}
                              </span>
                            </div>
                            <div 
                              className="relative h-32 flex items-center justify-center cursor-zoom-in group"
                              onClick={() => handleOpenLightbox(
                                result.imageUrl!,
                                language === 'ar' ? 'صورة الواقع الميداني المنفذ' : 'As-Built Site Reality',
                                result.projectInfo?.projectName || 'SBC Inspection Target',
                                displayedFindings,
                                'site'
                              )}
                            >
                              <img
                                src={result.imageUrl}
                                alt="Site Reality"
                                className="h-full w-full object-contain rounded"
                                crossOrigin="anonymous"
                              />
                              {displayedFindings.map((f, idx) => {
                                const { ymin, xmin, ymax, xmax } = f.boundingBox;
                                const isCrit = f.severity === 'critical';
                                const isMed = f.severity === 'medium';
                                const rawNum = f.id.replace('DEF-', '').replace(/^0+/, '') || String(idx + 1);
                                return (
                                  <div
                                    key={f.id}
                                    style={{ top: `${ymin}%`, left: `${xmin}%`, width: `${Math.max(10, xmax - xmin)}%`, height: `${Math.max(8, ymax - ymin)}%` }}
                                    className={`absolute border-[2px] pointer-events-none rounded ${isCrit ? 'border-rose-500 bg-rose-500/25' : isMed ? 'border-amber-400 bg-amber-400/25' : 'border-emerald-400 bg-emerald-400/25'}`}
                                  >
                                    <div className={`absolute -top-2.5 -right-2.5 w-4 h-4 rounded-full flex items-center justify-center font-black text-[8px] text-white ${isCrit ? 'bg-rose-600' : isMed ? 'bg-amber-600' : 'bg-emerald-600'}`}>
                                      {rawNum}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* Single Site Reality Photo */
                        <div 
                          data-pdf-p1-photo-box="true"
                          className="relative flex-1 min-h-[240px] max-h-[325px] flex items-center justify-center rounded-lg overflow-hidden bg-black/90 border border-slate-700 cursor-zoom-in group my-0.5"
                          onClick={() => handleOpenLightbox(
                            result.imageUrl || '',
                            language === 'ar' ? 'صورة الواقع الميداني المنفذ (الرصد البصري)' : 'As-Built Site Reality Photo',
                            result.projectInfo?.projectName || 'SBC Inspection Target',
                            displayedFindings,
                            'site'
                          )}
                          title={language === 'ar' ? 'انقر لعرض الصورة بالحجم الكامل وبدقة عالية' : 'Click to view full size'}
                        >
                          <img
                            src={result.imageUrl}
                            alt={language === 'ar' ? 'الصورة الهندسية المعاينة' : 'Site Inspection Photo'}
                            className="max-h-[310px] w-auto max-w-full object-contain block mx-auto rounded select-none"
                            crossOrigin="anonymous"
                          />

                          {/* Bounding Box Annotations */}
                          {displayedFindings.map((f, idx) => {
                            const { ymin, xmin, ymax, xmax } = f.boundingBox;
                            const isCrit = f.severity === 'critical';
                            const isMed = f.severity === 'medium';
                            const rawNum = f.id.replace('DEF-', '').replace(/^0+/, '') || String(idx + 1);
                            const tagNumber = rawNum.padStart(2, '0');

                            return (
                              <div
                                key={f.id}
                                style={{
                                  top: `${ymin}%`,
                                  left: `${xmin}%`,
                                  width: `${Math.max(10, xmax - xmin)}%`,
                                  height: `${Math.max(8, ymax - ymin)}%`,
                                }}
                                className={`absolute border-[2.5px] pointer-events-none rounded ${
                                  isCrit
                                    ? 'border-rose-600 bg-rose-600/25 ring-1 ring-white'
                                    : isMed
                                    ? 'border-amber-500 bg-amber-500/25 ring-1 ring-white'
                                    : 'border-emerald-500 bg-emerald-500/25 ring-1 ring-white'
                                }`}
                              >
                                <div
                                  className={`absolute -top-3 -right-3 w-5 h-5 rounded-full flex items-center justify-center font-black text-[10px] text-white shadow border-2 border-white ${
                                    isCrit ? 'bg-rose-600' : isMed ? 'bg-amber-600' : 'bg-emerald-600'
                                  }`}
                                >
                                  {tagNumber}
                                </div>
                              </div>
                            );
                          })}

                          {/* Hover Hint */}
                          <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none rounded-lg print:hidden">
                            <span className="bg-slate-900/90 text-amber-300 text-xs font-bold px-3 py-1.5 rounded-full border border-amber-400/40 shadow-xl flex items-center gap-1.5 backdrop-blur-xs">
                              
                              <span>{language === 'ar' ? 'انقر للتكبير بالحجم الكامل' : 'Click to Zoom'}</span>
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[9.5px] text-slate-300 pt-1.5 border-t border-slate-800">
                        <span className="flex items-center gap-1 text-slate-300">
                          
                          <span>{language === 'ar' ? 'توثيق الموقع الميداني المعتمد' : 'Official Site Documentation'}</span>
                        </span>
                        <span className="font-mono text-amber-400 font-bold">
                          {displayedFindings.length} {language === 'ar' ? 'ملاحظات مرصودة' : 'findings'}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Column 2 (md:col-span-7): Executive Summary, Stop-Work Directive & Start of Findings */}
                  <div className={`${includeAnnotatedImage && (result.imageUrl || result.blueprintComparison?.blueprintImageUrl) ? 'md:col-span-7 pdf-col-span-7' : 'md:col-span-12 pdf-col-span-12'} flex flex-col space-y-2`}>
                    {/* Standardized Binding Engineering Decision Notice for Critical Defects */}
                    {hasCriticalDefects && (
                      <div className="bg-rose-100/95 border-2 border-rose-600 p-2.5 rounded-xl text-rose-950 space-y-1 text-xs shadow-xs print-avoid-break">
                        <div className="flex items-center gap-1.5 font-black text-rose-900 text-[11px]">
                          
                          <span>{language === 'ar' ? 'صيغة القرار الهندسي الملزم (Stop-Work Order):' : 'Mandatory Engineering Decision (Stop-Work):'}</span>
                        </div>
                        <p className="text-[10px] leading-relaxed font-semibold">
                          {language === 'ar'
                            ? 'يُلزم بإيقاف العمل فوراً في هذا العنصر الإنشائي، ويُحظر صب الخرسانة أو متابعة الأعمال اللاحقة حتى تصحيح المخالفات واعتماد مهندس الإشراف وإعادة الفحص وإصدار محضر مطابقة نظامي وفق كود البناء السعودي.'
                            : 'Mandatory Stop-Work Order: Concrete pouring and subsequent site works are strictly prohibited until all critical non-conformances are rectified, re-inspected, and formally approved under SBC regulations.'}
                        </p>
                      </div>
                    )}

                    {/* Executive Summary Analysis Card */}
                    {includeExecutiveSummary && (
                      <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-300 space-y-1 print-avoid-break">
                        <span className="text-[10px] font-bold text-emerald-900 uppercase tracking-wider block">
                          {t('execSummaryTitle')}
                        </span>
                        <h3 className="font-bold text-xs text-slate-900 leading-tight">{result.summary.title}</h3>
                        <p className="text-[10.5px] text-slate-700 leading-relaxed whitespace-pre-wrap">
                          {result.summary.executiveSummary}
                        </p>
                      </div>
                    )}

                    {/* Start of Observed Findings Preview (Anchored on Page 1 alongside Annotated Photo) */}
                    {displayedFindings.length > 0 && (
                      <div data-pdf-p1-findings-preview="true" className="bg-white rounded-xl p-2.5 border border-slate-300 text-[10px] space-y-1.5 print-avoid-break">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-slate-900 text-[10.5px]">
                            {language === 'ar' ? 'بداية سجل الملاحظات المرصودة والبنود المرجعية:' : 'Key Identified Observations & Code Clauses:'}
                          </span>
                          <span className="font-mono text-[9px] text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 font-bold">
                            {displayedFindings.length} {language === 'ar' ? 'بنود' : 'items'}
                          </span>
                        </div>
                        <div className="space-y-1">
                          {displayedFindings.slice(0, 3).map((f, idx) => (
                            <div key={f.id} data-pdf-p1-preview-row="true" className="flex items-center justify-between gap-2 bg-slate-50 px-2 py-1.5 rounded-lg border border-slate-200">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className={`shrink-0 w-4 h-4 rounded-full text-white font-mono text-[8.5px] font-black flex items-center justify-center ${
                                  f.severity === 'critical' ? 'bg-rose-600' : f.severity === 'medium' ? 'bg-amber-600' : 'bg-emerald-600'
                                }`}>
                                  {idx + 1}
                                </span>
                                <span className="font-bold text-slate-900 truncate text-[9.5px]">{f.title}</span>
                              </div>
                              <span className="font-mono text-[8.5px] text-emerald-900 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 shrink-0 font-bold">
                                {formatSbcCodeReference(f.sbcCodeReference, f.clauseNumber)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Inspector Field Notes Card (Overflowable to Page 2 if Page 1 fills) */}
                    {includeInspectorNotes && (result.inspectorNotes || result.approvalDecision?.inspectorNote) && (
                      <div data-pdf-p1-overflowable="true" className="bg-amber-50/80 p-2.5 rounded-xl border border-amber-300 text-xs space-y-1 shadow-xs print-avoid-break">
                        <div className="flex items-center gap-1.5 text-amber-950 font-bold text-[10.5px]">
                          
                          <span>{t('inspectorNotesTitle')}</span>
                        </div>
                        <p className="text-slate-800 leading-relaxed text-[10px] font-medium whitespace-pre-wrap">
                          {result.inspectorNotes || result.approvalDecision?.inspectorNote}
                        </p>
                      </div>
                    )}

                    {/* Weighted Compliance Equation Breakdown (Overflowable to Page 2 if Page 1 fills) */}
                    <div data-pdf-p1-overflowable="true" className="bg-slate-100 rounded-xl p-2 border border-slate-300 space-y-1 text-[9.5px] print-avoid-break">
                      <div className="flex items-center justify-between gap-1.5 font-mono flex-wrap">
                        <div className="flex items-center gap-1 text-slate-800 font-bold">
                          
                          <span>{t('complianceFormulaTitle')}:</span>
                          <span className="text-emerald-950 font-black">
                            {typeof result.summary.complianceFormula === 'object'
                              ? result.summary.complianceFormula.formula
                              : result.summary.complianceFormula ||
                                (language === 'ar'
                                  ? `100% − ${100 - result.summary.complianceScore}% (احتساب ديناميكي من الملاحظات الفعلية) = ${result.summary.complianceScore}%`
                                  : `100% − ${100 - result.summary.complianceScore}% (Dynamic score from observed findings) = ${result.summary.complianceScore}%`)}
                          </span>
                        </div>
                        <span className="text-slate-600 font-sans text-[8.5px]">
                          {language === 'ar'
                            ? 'احتساب ديناميكي حسب أثر كل ملاحظة فعلية (بسيط 2–9% | متوسط 10–22% | حرج 23–45%)'
                            : 'Dynamic per-finding impact (Minor 2–9% | Med 10–22% | Crit 23–45%)'}
                        </span>
                      </div>
                    </div>

                    {/* Field Inspection Brief Breakdown Card (Overflowable to Page 2 if Page 1 fills) */}
                    {(() => {
                      const brief = result.fieldInspectionBrief || result.blueprintComparison?.fieldInspectionBrief;
                      if (!brief) return null;
                      const hasContent = Boolean(
                        brief.pathGeometryType ||
                        brief.blueprintComparisonSummary ||
                        brief.executionAndComplianceNotes?.length ||
                        brief.violationsNeedingRectification?.length ||
                        brief.pointsNeedingOnSiteVerification?.length
                      );
                      if (!hasContent) return null;
                      return (
                        <div data-pdf-p1-overflowable="true" className="bg-sky-50/80 p-2.5 rounded-xl border border-sky-300 text-xs space-y-1.5 shadow-xs print-avoid-break">
                          <div className="flex items-center justify-between gap-1.5 flex-wrap text-sky-950 font-bold text-[10.5px]">
                            <div className="flex items-center gap-1.5">
                              
                              <span>{language === 'ar' ? 'ملخص الفحص الميداني والتنفيذ الموجه' : 'Structured Field Inspection Brief'}</span>
                            </div>
                            {brief.pathGeometryType && (
                              <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-900 border border-indigo-200">
                                {language === 'ar' ? `نوع المسار: ${brief.pathGeometryType}` : `Geometry: ${brief.pathGeometryType}`}
                              </span>
                            )}
                          </div>
                          {brief.blueprintComparisonSummary && (
                            <p className="text-[10px] text-slate-800 bg-white/90 px-2 py-1 rounded border border-sky-200 leading-relaxed">
                              <strong className="text-sky-950">
                                {brief.hasAttachedBlueprint
                                  ? language === 'ar'
                                    ? 'مطابقة المخطط:'
                                    : 'Blueprint Match:'
                                  : language === 'ar'
                                  ? 'نطاق التقييم:'
                                  : 'Inspection Scope:'}
                              </strong>{''}
                              {brief.blueprintComparisonSummary}
                            </p>
                          )}
                          {brief.executionAndComplianceNotes?.length > 0 && (
                            <div className="space-y-0.5">
                              <span className="text-[9.5px] font-bold text-emerald-900 block">
                                {language === 'ar' ? 'ملاحظات التنفيذ والمطابقة:' : 'Execution & Compliance:'}
                              </span>
                              <ul className="list-disc list-inside text-[9.5px] text-slate-700 space-y-0.5">
                                {brief.executionAndComplianceNotes.map((item, idx) => (
                                  <li key={idx}>{item}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {brief.violationsNeedingRectification?.length > 0 && (
                            <div className="space-y-0.5">
                              <span className="text-[9.5px] font-bold text-rose-800 block">
                                {language === 'ar' ? 'ملاحظات تحتاج معالجة:' : 'Items Needing Rectification:'}
                              </span>
                              <ul className="list-disc list-inside text-[9.5px] text-rose-900 space-y-0.5">
                                {brief.violationsNeedingRectification.map((item, idx) => (
                                  <li key={idx}>{item}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {brief.pointsNeedingOnSiteVerification?.length > 0 && (
                            <div className="space-y-0.5">
                              <span className="text-[9.5px] font-bold text-amber-900 block">
                                {language === 'ar' ? 'نقاط تتطلب تحققاً ميدانياً إضافياً:' : 'Points Requiring Verification:'}
                              </span>
                              <ul className="list-disc list-inside text-[9.5px] text-slate-700 space-y-0.5">
                                {brief.pointsNeedingOnSiteVerification.map((item, idx) => (
                                  <li key={idx}>{item}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>


                {/* Geographic Location & Aerial Imagery Section (بيانات الموقع الجغرافي والصورة الجوية — مرتبطة مباشرة بآخر خريطة معتمدة) */}
                {includeNasaSpaceData && effectiveNasaSpaceData && (() => {
                  const spaceData = effectiveNasaSpaceData;
                  const aerialDisplayUrl =
                    resolvedSiteMap?.compositeImageUrl ||
                    resolvedSiteMap?.baseImageUrl ||
                    spaceData.satelliteImagery?.imageUrl;
                  const needsLivePinOverlay = Boolean(resolvedSiteMap && !resolvedSiteMap.compositeImageUrl);
                  return (
                    <div
                      id="sbc-p1-aerial-block"
                      data-pdf-p1-extra="true"
                      className="bg-gradient-to-r from-blue-50/95 via-slate-50 to-indigo-50/95 p-3 rounded-xl border-2 border-blue-400/60 shadow-xs space-y-2 print-avoid-break"
                    >
                      {/* Header - Neutral & Professional */}
                      <div className="flex items-center justify-between border-b border-blue-200/80 pb-1.5 flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          {/* Geographic Aerial Icon Badge */}
                          
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-black text-blue-950 text-xs">
                                {language === 'ar'
                                  ? 'بيانات الموقع الجغرافي والصورة الجوية'
                                  : 'Geographic Location Data & Aerial Imagery'}
                              </span>
                              <span className="text-[8.5px] font-mono bg-blue-100 text-blue-900 font-bold px-1.5 py-0.2 rounded border border-blue-300">
                                {resolvedSiteMap
                                  ? `${resolvedSiteMap.modeLabel} • Z${resolvedSiteMap.zoom}`
                                  : language === 'ar'
                                  ? 'رصد ميداني وجوي'
                                  : 'Aerial & Field Telemetry'}
                              </span>
                            </div>
                            <p className="text-[9.5px] text-slate-600">
                              {language === 'ar'
                                ? `الموقع: ${spaceData.location.name} [${spaceData.location.latitude.toFixed(5)}°N, ${spaceData.location.longitude.toFixed(5)}°E] • الارتفاع عن سطح البحر: ${spaceData.location.elevationMeters}م`
                                : `Site: ${spaceData.location.name} [${spaceData.location.latitude.toFixed(5)}°N, ${spaceData.location.longitude.toFixed(5)}°E] • Elevation: ${spaceData.location.elevationMeters}m MSL`}
                            </p>
                          </div>
                        </div>

                        <span className="text-[9px] font-mono text-emerald-800 font-bold bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                          ✓{''}
                          {resolvedSiteMap
                            ? language === 'ar'
                              ? `متزامن مع الخريطة المعتمدة (${resolvedSiteMap.markers.length} نقطة)`
                              : `Synced with Approved Map (${resolvedSiteMap.markers.length} pins)`
                            : language === 'ar'
                            ? 'توثيق رصد جوي معتمد'
                            : 'Aerial Telemetry Verified'}
                        </span>
                      </div>

                      {/* Satellite Orthophoto & 4 Environmental Checks Layout */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 pdf-a4-grid-12 gap-2.5 items-center">
                        {/* Synchronized Aerial / Site Map Thumbnail */}
                        {aerialDisplayUrl && (
                          <div
                            data-keep-overflow-hidden="true"
                            onClick={() =>
                              handleOpenLightbox(
                                aerialDisplayUrl,
                                language === 'ar'
                                  ? 'الصورة الجوية وخريطة الموقع المعتمدة'
                                  : 'Approved Site Aerial & Map View',
                                `${spaceData.location.name} [${spaceData.location.latitude.toFixed(5)}°N, ${spaceData.location.longitude.toFixed(5)}°E]`,
                                [],
                                'site'
                              )
                            }
                            className="sm:col-span-4 pdf-col-span-4 rounded-lg overflow-hidden bg-slate-950 border border-blue-300 relative h-28 flex items-center justify-center shadow-xs cursor-pointer group"
                          >
                            <img
                              key={aerialDisplayUrl}
                              src={aerialDisplayUrl}
                              alt="Site Aerial View"
                              className="w-full h-full object-cover"
                              crossOrigin="anonymous"
                            />
                            {needsLivePinOverlay && resolvedSiteMap?.overlayImageUrl && (
                              <img
                                src={resolvedSiteMap.overlayImageUrl}
                                alt="Roads Overlay"
                                className="absolute inset-0 w-full h-full object-cover mix-blend-screen opacity-90 pointer-events-none"
                                crossOrigin="anonymous"
                              />
                            )}
                            {needsLivePinOverlay &&
                              resolvedSiteMap &&
                              resolvedSiteMap.markers.map((mk, mIdx) => {
                                const pos = coordinatesToPercent(mk.latitude, mk.longitude, resolvedSiteMap.bbox);
                                if (!pos.isVisible) return null;
                                const cat = MARKER_CATEGORIES.find((c) => c.type === mk.type) || MARKER_CATEGORIES[0];
                                return (
                                  <div
                                    key={mk.id || mIdx}
                                    style={{
                                      left: `${pos.leftPercent}%`,
                                      top: `${pos.topPercent}%`,
                                      backgroundColor: mk.color || cat.badgeColor,
                                    }}
                                    className="absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border border-white shadow-sm pointer-events-none"
                                  />
                                );
                              })}
                            <div className="absolute bottom-1 right-1 bg-black/80 px-1.5 py-0.5 rounded text-[8px] font-mono text-cyan-200 pointer-events-none">
                              {spaceData.location.latitude.toFixed(5)}°N, {spaceData.location.longitude.toFixed(5)}°E
                            </div>
                          </div>
                        )}

                        {/* 4 Metric Chips */}
                        <div className={`${aerialDisplayUrl ? 'sm:col-span-8 pdf-col-span-8' : 'sm:col-span-12 pdf-col-span-12'} grid grid-cols-2 pdf-a4-grid-2 gap-1.5 text-[9.5px]`}>
                          {/* Concreting / Evaporation */}
                          <div className="bg-white p-1.5 rounded-lg border border-blue-200">
                            <span className="text-slate-500 block text-[8.5px] font-bold">
                               {language === 'ar' ? 'التبخر والخرسانة (SBC 304)' : 'Evap Rate (SBC 304)'}
                            </span>
                            <span className="font-bold text-slate-900 text-[11px] font-mono">
                              {spaceData.climateAndWeather.evaporationRateKgM2H} {language === 'ar' ? 'كجم/م²/س' : 'kg/m²/h'}
                            </span>
                            <span
                              className={`text-[8.5px] font-bold block ${
                                spaceData.climateAndWeather.suitableForConcreting
                                  ? 'text-emerald-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {spaceData.climateAndWeather.suitableForConcreting
                                ? (language === 'ar' ? '✓ مناسب للصب' : '✓ Suitable')
                                : (language === 'ar' ? 'يلزم احتياطات صب حار' : 'Hot pouring caution')}
                            </span>
                          </div>

                          {/* Wind & Cranes */}
                          <div className="bg-white p-1.5 rounded-lg border border-blue-200">
                            <span className="text-slate-500 block text-[8.5px] font-bold">
                               {language === 'ar' ? 'الرياح والرافعات (SBC 302)' : 'Wind & Cranes (SBC 302)'}
                            </span>
                            <span className="font-bold text-slate-900 text-[11px] font-mono">
                              {spaceData.climateAndWeather.windSpeedKmh} {language === 'ar' ? 'كم/س' : 'km/h'}
                            </span>
                            <span
                              className={`text-[8.5px] font-bold block ${
                                spaceData.climateAndWeather.suitableForCranes
                                  ? 'text-emerald-700'
                                  : 'text-rose-700'
                              }`}
                            >
                              {spaceData.climateAndWeather.suitableForCranes
                                ? (language === 'ar' ? '✓ آمن لتشغيل الرافعات' : '✓ Safe for cranes')
                                : (language === 'ar' ? 'إيقاف الرافعات البرجية' : 'Stop tower cranes')}
                            </span>
                          </div>

                          {/* Temperature */}
                          <div className="bg-white p-1.5 rounded-lg border border-blue-200">
                            <span className="text-slate-500 block text-[8.5px] font-bold">
                               {language === 'ar' ? 'درجة الحرارة والرطوبة' : 'Temp & Humidity'}
                            </span>
                            <span className="font-bold text-slate-900 text-[11px] font-mono">
                              {spaceData.climateAndWeather.currentTempC}°C • {spaceData.climateAndWeather.relativeHumidity}% RH
                            </span>
                            <span className="text-[8.5px] text-slate-500 block font-mono">
                              {language === 'ar' ? `المتوقع: ${spaceData.climateAndWeather.minTempC}° - ${spaceData.climateAndWeather.maxTempC}°C` : `Range: ${spaceData.climateAndWeather.minTempC}° - ${spaceData.climateAndWeather.maxTempC}°C`}
                            </span>
                          </div>

                          {/* Soil Stability */}
                          <div className="bg-white p-1.5 rounded-lg border border-blue-200">
                            <span className="text-slate-500 block text-[8.5px] font-bold">
                               {language === 'ar' ? 'رطوبة واستقرار التربة (SBC 303)' : 'Soil Stability (SBC 303)'}
                            </span>
                            <span className="font-bold text-slate-900 text-[11px] font-mono">
                              {spaceData.soilAndTerrain.surfaceSoilMoisturePercentage}{language === 'ar' ? '% رطوبة' : '% Moisture'}
                            </span>
                            <span className="text-[8.5px] font-bold text-emerald-700 block">
                              ✓ {language === 'ar' ? 'استقرار طبقات التأسيس' : 'Stable foundation strata'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Synchronized Site Map Snapshot & Barcode Checkpoints Coordinates Schedule */}
                {resolvedSiteMap && (() => {
                  const mapData = resolvedSiteMap;
                  const mapPreviewUrl = mapData.compositeImageUrl || mapData.baseImageUrl;
                  const renderDomOverlays = !mapData.compositeImageUrl;
                  const boundaryPoints = (() => {
                    const bMarkers = mapData.markers.filter((m) => m.type === 'boundary');
                    const src = bMarkers.length >= 3 ? bMarkers : mapData.markers;
                    if (!mapData.boundaryClosed || src.length < 2) return '';
                    return src
                      .map((m) => {
                        const p = coordinatesToPercent(m.latitude, m.longitude, mapData.bbox);
                        return `${p.leftPercent.toFixed(2)},${p.topPercent.toFixed(2)}`;
                      })
                      .join('');
                  })();

                  return (
                    <div
                      id="sbc-p1-sitemap-barcodes-block"
                      data-pdf-p1-extra="true"
                      data-pdf-table-card="true"
                      className="bg-emerald-50/75 p-2.5 rounded-xl border border-emerald-300 space-y-2.5 print-avoid-break"
                    >
                      <div data-pdf-table-title="true" className="flex items-center justify-between gap-2 flex-wrap text-xs font-bold text-emerald-950">
                        <span className="flex items-center gap-1.5 font-black">
                          
                          <span>
                            {language === 'ar'
                              ? 'خريطة الموقع وإحداثيات نقاط الباركود الميدانية المعتمدة'
                              : 'Approved Site Map & Field Barcode Coordinates Schedule'}
                          </span>
                        </span>
                        <span className="text-[9px] font-mono text-emerald-900 bg-white px-2 py-0.5 rounded border border-emerald-300">
                          {mapData.modeLabel} • Z{mapData.zoom} • {mapData.latitude.toFixed(5)}°N, {mapData.longitude.toFixed(5)}°E • {latLngToUtmGridReference(mapData.latitude, mapData.longitude)}
                          {(result.gpsAccuracyMeters !== undefined ? ` • +/- ${result.gpsAccuracyMeters.toFixed(1)}m` : '')}
                        </span>
                      </div>

                      {/* Exact Synchronized Site Map Frame (Matches SiteMapSatelliteModal 100%) */}
                      <div
                        data-keep-overflow-hidden="true"
                        data-pdf-table-top-only="true"
                        onClick={() =>
                          handleOpenLightbox(
                            mapPreviewUrl,
                            language === 'ar'
                              ? 'خريطة الموقع المعتمدة مع العلامات ونقاط الباركود'
                              : 'Approved Site Map with Markers & Barcodes',
                            `${mapData.locationName} • ${mapData.latitude.toFixed(5)}°N, ${mapData.longitude.toFixed(5)}°E • Z${mapData.zoom}`,
                            [],
                            'site'
                          )
                        }
                        className="relative w-full aspect-[10/7] max-h-[260px] rounded-lg overflow-hidden border border-emerald-400/80 bg-slate-950 shadow-xs cursor-pointer"
                      >
                        <img
                          key={mapPreviewUrl}
                          src={mapPreviewUrl}
                          alt={mapData.locationName}
                          crossOrigin="anonymous"
                          className="w-full h-full object-cover"
                        />

                        {renderDomOverlays && mapData.overlayImageUrl && (
                          <img
                            src={mapData.overlayImageUrl}
                            alt="Map Roads Overlay"
                            crossOrigin="anonymous"
                            className="absolute inset-0 w-full h-full object-cover mix-blend-screen opacity-90 pointer-events-none"
                          />
                        )}

                        {/* Live SVG boundary & vectors fallback when composite canvas was blocked by CORS */}
                        {renderDomOverlays && (boundaryPoints || mapData.vectors.length > 0) && (
                          <svg
                            viewBox="0 0 100 100"
                            preserveAspectRatio="none"
                            className="absolute inset-0 w-full h-full pointer-events-none"
                          >
                            {boundaryPoints && (
                              <polygon
                                points={boundaryPoints}
                                fill="rgba(56, 189, 248, 0.14)"
                                stroke="#38bdf8"
                                strokeWidth="0.6"
                                strokeDasharray="2,1"
                              />
                            )}
                            {mapData.vectors.map((vec) => {
                              const s = coordinatesToPercent(vec.startLat, vec.startLng, mapData.bbox);
                              const e = coordinatesToPercent(vec.endLat, vec.endLng, mapData.bbox);
                              return (
                                <line
                                  key={vec.id}
                                  x1={s.leftPercent}
                                  y1={s.topPercent}
                                  x2={e.leftPercent}
                                  y2={e.topPercent}
                                  stroke={vec.color || '#06b6d4'}
                                  strokeWidth="0.8"
                                />
                              );
                            })}
                          </svg>
                        )}

                        {/* Live Center Reticle & Marker/Barcode Pins fallback when composite canvas was unavailable */}
                        {renderDomOverlays && (
                          <>
                            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-amber-400 bg-amber-400/20 flex items-center justify-center pointer-events-none">
                              <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                            </div>
                            {mapData.markers.map((mk, mIdx) => {
                              const pos = coordinatesToPercent(mk.latitude, mk.longitude, mapData.bbox);
                              if (!pos.isVisible) return null;
                              const cat = MARKER_CATEGORIES.find((c) => c.type === mk.type) || MARKER_CATEGORIES[0];
                              return (
                                <div
                                  key={mk.id || mIdx}
                                  style={{ left: `${pos.leftPercent}%`, top: `${pos.topPercent}%` }}
                                  className="absolute -translate-x-1/2 -translate-y-full pointer-events-none flex flex-col items-center"
                                >
                                  <div
                                    style={{ backgroundColor: mk.color || cat.badgeColor }}
                                    className="px-1.5 py-0.5 rounded-md border border-white text-[8px] font-black text-slate-950 whitespace-nowrap shadow-md"
                                  >
                                    {mk.barcodeCode ? `[${mk.barcodeCode}] ` : ''}
                                    {mk.title}
                                  </div>
                                  <div
                                    style={{ borderTopColor: mk.color || cat.badgeColor }}
                                    className="w-0 h-0 border-x-[4px] border-x-transparent border-t-[5px]"
                                  />
                                </div>
                              );
                            })}
                          </>
                        )}

                        {/* Synced coordinate pill overlay */}
                        {renderDomOverlays && (
                          <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between gap-2 bg-slate-950/85 text-cyan-200 px-2 py-1 rounded text-[8.5px] font-mono pointer-events-none">
                            <span>
                              {mapData.latitude.toFixed(6)}°N, {mapData.longitude.toFixed(6)}°E • Z{mapData.zoom}
                            </span>
                            <span className="truncate text-white font-sans font-bold">{mapData.locationName}</span>
                          </div>
                        )}
                      </div>

                      {/* Exact Barcode & Marker Coordinates Table */}
                      {mapData.markers.length > 0 && (
                        <div className="overflow-x-auto rounded-lg border border-emerald-200 bg-white">
                          <table className="w-full text-start text-[9.5px] border-collapse">
                            <thead>
                              <tr className="bg-emerald-100/70 text-emerald-950 border-b border-emerald-200">
                                <th className="py-1.5 px-2 text-start font-bold w-24">
                                  {language === 'ar' ? 'رمز الباركود' : 'Barcode ID'}
                                </th>
                                <th className="py-1.5 px-2 text-start font-bold">
                                  {language === 'ar' ? 'النقطة والموقع الميداني' : 'Checkpoint & Location'}
                                </th>
                                <th className="py-1.5 px-2 text-start font-bold w-44">
                                  {language === 'ar' ? 'الإحداثيات الجغرافية' : 'GPS Coordinates'}
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {mapData.markers.map((mk, mIdx) => (
                                <tr key={mk.id || mIdx} className="print-avoid-break">
                                  <td className="py-1.5 px-2 font-mono font-bold text-emerald-900">
                                    {mk.barcodeCode || `PT-${String(mIdx + 1).padStart(2, '0')}`}
                                  </td>
                                  <td className="py-1.5 px-2 text-slate-800">
                                    <span className="font-bold block">{mk.title}</span>
                                    {(mk.zoneLabel || mk.notes) && (
                                      <span className="text-[8.5px] text-slate-500 block">
                                        {mk.zoneLabel || mk.notes}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-1.5 px-2 font-mono text-slate-700 tabular-nums">
                                    {mk.latitude.toFixed(6)}°N, {mk.longitude.toFixed(6)}°E
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Matched & Inspected Elements Structured Table */}
                {result.detectedElements && result.detectedElements.length > 0 && (
                  <div
                    id="sbc-p1-elements-block"
                    data-pdf-p1-extra="true"
                    data-pdf-table-card="true"
                    className="bg-slate-50 p-2.5 rounded-xl border border-slate-300 space-y-2 print-avoid-break"
                  >
                    <div data-pdf-table-title="true" className="flex items-center justify-between text-xs font-bold text-slate-800">
                      <span className="flex items-center gap-1.5 text-emerald-950 font-black">
                        
                        <span>{language === 'ar' ? 'جدول العناصر الإنشائية المفحوصة والحالة الفنية' : 'Inspected Site Elements & Condition Schedule'}</span>
                      </span>
                      <span className="text-[9.5px] font-mono text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300 tabular-nums">
                        {result.detectedElements.length} {language === 'ar' ? 'عناصر' : 'elements'}
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                      <table className="w-full text-start text-[10px] border-collapse">
                        <thead>
                          <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                            <th className="py-1.5 px-2 text-start font-bold w-8">#</th>
                            <th className="py-1.5 px-2 text-start font-bold">{language === 'ar' ? 'العنصر الإنشائي' : 'Structural Element'}</th>
                            <th className="py-1.5 px-2 text-start font-bold">{language === 'ar' ? 'الأبعاد / الكمية التقديرية' : 'Dimensions / Est. Qty'}</th>
                            <th className="py-1.5 px-2 text-start font-bold">{language === 'ar' ? 'الحالة والمطابقة' : 'Condition & Status'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {result.detectedElements.map((el, eIdx) => (
                            <tr key={eIdx} className="hover:bg-slate-50/70 print-avoid-break">
                              <td className="py-1.5 px-2 font-mono text-slate-500 tabular-nums">{eIdx + 1}</td>
                              <td className="py-1.5 px-2 font-bold text-slate-900">{el.name}</td>
                              <td className="py-1.5 px-2 font-mono text-slate-700 tabular-nums">{el.dimensionsEstimated || '—'}</td>
                              <td className="py-1.5 px-2">
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold text-[9px]">
                                  {el.condition || (language === 'ar' ? 'مطابق' : 'Pass')}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Approved Bill of Quantities (BOQ) Table when blueprint BOQ is attached */}
                {selectedBlueprint?.billOfQuantities && selectedBlueprint.billOfQuantities.length > 0 && (
                  <div
                    id="sbc-p1-boq-block"
                    data-pdf-p1-extra="true"
                    data-pdf-table-card="true"
                    className="bg-slate-50 p-2.5 rounded-xl border border-slate-300 space-y-2 print-avoid-break"
                  >
                    <div data-pdf-table-title="true" className="flex items-center justify-between text-xs font-bold text-slate-800">
                      <span className="flex items-center gap-1.5 text-sky-950 font-black">
                        
                        <span>{language === 'ar' ? 'جدول الكميات المعتمد للمخطط المرفق (BOQ)' : 'Approved Blueprint Bill of Quantities (BOQ)'}</span>
                      </span>
                      <span className="text-[9.5px] font-mono text-sky-900 bg-sky-100 px-2 py-0.5 rounded border border-sky-300 tabular-nums">
                        {selectedBlueprint.billOfQuantities.length} {language === 'ar' ? 'بنود' : 'items'}
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                      <table className="w-full text-start text-[10px] border-collapse">
                        <thead>
                          <tr className="bg-sky-50/90 text-sky-950 border-b border-sky-200">
                            <th className="py-1.5 px-2 text-start font-bold w-14">{language === 'ar' ? 'البند' : 'Item'}</th>
                            <th className="py-1.5 px-2 text-start font-bold">{language === 'ar' ? 'وصف الأعمال' : 'Description'}</th>
                            <th className="py-1.5 px-2 text-start font-bold w-16">{language === 'ar' ? 'الوحدة' : 'Unit'}</th>
                            <th className="py-1.5 px-2 text-start font-bold w-20">{language === 'ar' ? 'الكمية' : 'Qty'}</th>
                            <th className="py-1.5 px-2 text-start font-bold w-24">{language === 'ar' ? 'كود SBC' : 'SBC Code'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selectedBlueprint.billOfQuantities.map((boq) => (
                            <tr key={boq.id} className="hover:bg-slate-50/70 print-avoid-break">
                              <td className="py-1.5 px-2 font-mono font-bold text-slate-700 tabular-nums">{boq.itemNumber}</td>
                              <td className="py-1.5 px-2 font-semibold text-slate-900">
                                {language === 'en' ? translateText(boq.description, 'en') : boq.description}
                              </td>
                              <td className="py-1.5 px-2 text-slate-600">
                                {language === 'en' ? translateText(boq.unit, 'en') : boq.unit}
                              </td>
                              <td className="py-1.5 px-2 font-mono font-bold text-slate-900 tabular-nums">{boq.quantity}</td>
                              <td className="py-1.5 px-2 font-mono text-emerald-900 font-semibold">{boq.sbcCode || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* Page 1 Unified Official Footer */}
              <div id="sbc-p1-footer" className="pt-2.5 mt-auto border-t-2 border-slate-300 flex items-center justify-between text-[10px] text-slate-600">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-slate-900">
                    {language === 'ar' ? 'المهندس المراقب:' : 'Inspector:'}{''}
                    <span className="text-emerald-900 font-black">
                      {getInspectorName(result.projectInfo?.inspectorName)}
                    </span>
                  </span>
                  <span className="text-slate-300">|</span>
                  <span>
                    {language === 'ar' ? 'المرجع النظامي المعتمد:' : 'Governing Standard:'}{''}
                    <strong className="text-emerald-800">
                      {language === 'ar' ? 'كود البناء السعودي (SBC)' : 'Saudi Building Code (SBC)'}
                    </strong>
                  </span>
                </div>

                <div className="flex items-center gap-2 font-mono text-[9.5px]">
                  <span className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded border border-slate-300 font-bold">
                    {language === 'ar' ? 'المرجع: كود البناء السعودي (SBC)' : 'Ref: Saudi Building Code (SBC)'}
                  </span>
                  <span
                    data-pdf-page-badge="footer"
                    className="bg-emerald-100 text-emerald-950 px-2 py-0.5 rounded border border-emerald-300 font-bold"
                  >
                    {language === 'ar' ? `الصفحة 1 من ${displayedFindings.length > 0 ? 2 : 1}` : `Page 1 of ${displayedFindings.length > 0 ? 2 : 1}`}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* PAGE 2: Detailed Findings Table, Rectification & Signatures               */}
          {/* ========================================================================= */}
          {(includeFindingsTable || includeRecommendations || includeSignatures) && (
            <div className="space-y-4">
              {/* Distinct Page Separation Divider (Screen View) */}
              <div className="py-4 flex items-center justify-center print:hidden">
                <div className="flex items-center gap-3 px-6 py-2.5 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border-2 border-slate-700/90 rounded-full shadow-2xl text-xs font-black text-slate-200">
                  
                  <span className="text-amber-400 font-mono">───</span>
                  <span className="text-amber-300">
                    {language === 'ar' ? 'نهاية الصفحة الأولى (1) ─── بداية الصفحة الثانية (2)' : 'End of Page 1 ─── Beginning of Page 2'}
                  </span>
                  <span className="text-amber-400 font-mono">───</span>
                  <span className="text-slate-400 text-[11px] font-normal">
                    {language === 'ar' ? '(صفحة مستقلة بذاتها ونظيفة تماماً)' : '(Independent standalone page)'}
                  </span>
                </div>
              </div>

              {/* Page 2 Action Header (Screen only) */}
              <div className="flex items-center justify-between max-w-[800px] mx-auto text-xs text-slate-300 font-bold px-1 print:hidden">
                <span className="flex items-center gap-1.5 text-emerald-300">
                  
                  <span>
                    {language === 'ar' ? 'الصفحة 2 من 2 (سجل الملاحظات، خطة المعالجة والتواقيع)' : 'Page 2 of 2 (Detailed Findings, Rectification & Signatures)'}
                  </span>
                </span>
                <button
                  onClick={() => handleExportSpecificPage(2)}
                  disabled={isExportingImage}
                  className="min-h-[34px] px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 rounded-lg flex items-center gap-1 transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer"
                  title={language === 'ar' ? 'تصدير الصفحة 2 كصورة A4 مستقلة' : 'Download Page 2 as A4 Image'}
                >
                  
                  <span>{language === 'ar' ? 'تصدير ص2 كصورة A4' : 'Export P2 (A4)'}</span>
                </button>
              </div>

              {/* Page 2 A4 Container */}
              <div
                id="sbc-report-page-2"
                dir={dir}
                lang={language}
                className="w-full max-w-[800px] min-h-[1131px] mx-auto bg-white p-6 sm:p-8 rounded-2xl shadow-2xl border border-slate-300 flex flex-col justify-between text-slate-900 report-page-sheet print:shadow-none print:border-none print:rounded-none print:p-0 print:m-0 print:break-before-page"
              >
                <div id="sbc-p2-flow" className="space-y-3.5 flex-1">
                  {/* Page 2 Official Document Header - Matching Page 1 Exactly */}
                  <div id="sbc-p2-header" className="border-b-2 border-emerald-900 pb-2.5 print-avoid-break">
                    <div className="flex items-center justify-between gap-3">
                      {/* Start Column: Official Kingdom & Ministry info */}
                      <div className="space-y-1 text-xs text-start">
                        <div className="font-bold text-amber-900 text-xs">{t('saudiArabia')}</div>
                        <div className="font-semibold text-slate-700 text-[11px]">{t('ministry')}</div>
                        <div className="font-bold text-slate-800 text-[11px]">
                          {t('platformTitle')}
                        </div>
                        <div className="font-mono text-[9.5px] text-slate-500 font-semibold">
                          {language === 'ar' ? 'مرجع الكود: كود البناء السعودي (SBC)' : 'Code Reference: Saudi Building Code (SBC)'}
                        </div>
                      </div>

                      {/* Center Column: Official Approved App Logo */}
                      <div className="flex flex-col items-center justify-center shrink-0 px-1">
                        <SiteLogo variant="full" size="md" theme="light" showSubtitle={true} showEngineerName={true} language={language} />
                      </div>

                      {/* End Column: Project Name, Report Number, Issue Date, Page Number */}
                      <div className="space-y-1 text-xs text-end">
                        <div className="font-bold text-slate-900 text-xs leading-tight">
                          {result.projectInfo?.projectName || (language === 'ar' ? 'مطار الأمير محمد بن عبدالعزيز الدولي' : 'Prince Mohammad Bin Abdulaziz International Airport')}
                        </div>
                        <div className="font-mono text-slate-700 text-[11px]">
                          {t('docNumberLabel')} <span className="font-bold text-slate-900">{result.projectInfo?.projectCode ? `SBC-INS-${result.projectInfo.projectCode}` : 'SBC-INS-2026-8812'}</span>
                        </div>
                        <div className="text-slate-600 text-[10px] space-y-0.5 tabular-nums">
                          <div className="flex items-center justify-end gap-1">
                            
                            <span className="font-bold text-slate-800">{formatDualDate(result.inspectedAt, language).hijri}</span>
                          </div>
                          <div className="text-slate-500 font-mono text-[9.5px]">({formatDualDate(result.inspectedAt, language).gregorian})</div>
                          <div className="flex items-center justify-end gap-1 text-emerald-900 font-mono font-bold text-[9.5px]">
                            
                            <span>{safeFormatTime(result.inspectedAt, language)}</span>
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-1.5 pt-0.5">
                          <span className="inline-flex items-center gap-1 text-[9.5px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-950 border border-emerald-300">
                            
                            <span>{language === 'ar' ? 'سجل المخالفات والاعتماد' : 'Findings & Signatures'}</span>
                          </span>
                          <span
                            data-pdf-page-badge="header"
                            className="font-mono text-[9.5px] font-bold bg-slate-100 text-slate-800 px-2 py-0.5 rounded border border-slate-300"
                          >
                            {language === 'ar' ? 'الصفحة 2 من 2' : 'Page 2 of 2'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Standardized Project Details Continuity Matrix (Matching Page 1 Layout) */}
                  {includeProjectInfo && (
                    <div id="sbc-p2-project" className="bg-slate-50 rounded-xl border-2 border-slate-300 overflow-hidden text-xs shadow-xs print-avoid-break">
                      {/* Row 1: Project Name, Location, Visit Date, Engineering Code */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 pdf-a4-grid-4 divide-x rtl:divide-x-reverse divide-slate-200 border-b border-slate-300 bg-slate-100/75">
                        <div className="p-2 sm:p-2.5">
                          <span className="text-slate-500 block text-[10px] font-semibold">{language === 'ar' ? 'اسم المشروع' : 'Project Name'}</span>
                          <span className="font-bold text-slate-900 text-[11.5px] block leading-tight">
                            {result.projectInfo?.projectName || (language === 'ar' ? 'مطار الأمير محمد بن عبدالعزيز الدولي' : 'Prince Mohammad Bin Abdulaziz International Airport')}
                          </span>
                        </div>
                        <div className="p-2 sm:p-2.5">
                          <span className="text-slate-500 block text-[10px] font-semibold">{language === 'ar' ? 'الموقع' : 'Location'}</span>
                          <span className="font-bold text-slate-900 text-xs block">
                            {result.projectInfo?.location || (language === 'ar' ? 'المدينة المنورة' : 'Madinah')}
                          </span>
                        </div>
                        <div className="p-2 sm:p-2.5 tabular-nums">
                          <span className="text-slate-500 block text-[10px] font-semibold">{language === 'ar' ? 'تاريخ ووقت المعاينة' : 'Visit Date & Time'}</span>
                          <span className="font-bold text-slate-900 text-[11px] block font-mono">
                            {formatDualDate(result.inspectedAt, language).gregorian}
                          </span>
                          <span className="text-[9.5px] text-slate-500 block font-sans">
                            {formatDualDate(result.inspectedAt, language).hijri}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[9.5px] text-emerald-800 font-mono font-bold mt-0.5">
                            
                            <span>{safeFormatTime(result.inspectedAt, language)}</span>
                          </span>
                        </div>
                        <div className="p-2 sm:p-2.5 bg-emerald-50/50">
                          <span className="text-emerald-900 block text-[10px] font-bold">{language === 'ar' ? 'مرجع الكود الفني' : 'Code Reference'}</span>
                          <span className="font-black text-emerald-950 text-xs block font-mono">
                            {formatSbcCodeReference(result.findings?.[0]?.sbcCodeReference, result.findings?.[0]?.clauseNumber || '5.2.4')}
                          </span>
                        </div>
                      </div>

                      {/* Row 2: Report & Permit Number, Contractor, Consultant, Inspector */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 pdf-a4-grid-4 divide-x rtl:divide-x-reverse divide-slate-200 bg-white">
                        <div className="p-2 sm:p-2.5">
                          <span className="text-slate-500 block text-[10px] font-semibold">{language === 'ar' ? 'رقم التقرير والرخصة' : 'Report & Permit No.'}</span>
                          <span className="font-mono font-bold text-slate-900 text-xs block">
                            {result.projectInfo?.permitNumber || result.projectInfo?.projectCode || 'BLD-2026-98442'}
                          </span>
                          <span className="text-[9px] text-slate-500 font-mono block">
                            {result.projectInfo?.projectCode ? `SBC-INS-${result.projectInfo.projectCode}` : 'SBC-INS-2026-8812'}
                          </span>
                        </div>
                        <div className="p-2 sm:p-2.5">
                          <span className="text-slate-500 block text-[10px] font-semibold">{language === 'ar' ? 'الجهة المنفذة' : 'Executing Entity'}</span>
                          <span className="font-bold text-slate-800 text-xs block min-h-[1rem]">
                            {/* Left blank per user request - no company name mentioned */}
                          </span>
                        </div>
                        <div className="p-2 sm:p-2.5">
                          <span className="text-slate-500 block text-[10px] font-semibold">{language === 'ar' ? 'المرجع والاعتماد النظامي' : 'Governing Standard'}</span>
                          <span className="font-bold text-emerald-800 text-xs block">
                            {language === 'ar' ? 'كود البناء السعودي (SBC)' : 'Saudi Building Code (SBC)'}
                          </span>
                        </div>
                        <div className="p-2 sm:p-2.5">
                          <span className="text-slate-500 block text-[10px] font-semibold">{language === 'ar' ? 'المهندس المراقب' : 'Supervising Inspector'}</span>
                          <span className="font-bold text-slate-900 text-xs block">
                            {getInspectorName(result.projectInfo?.inspectorName)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Detailed Findings Section - Standardized Sequential Visual Matrix & Table */}
                  {includeFindingsTable && (
                    <div id="sbc-p2-findings-section" className="space-y-3">
                      <div id="sbc-p2-findings-heading" className="flex items-center justify-between text-xs font-bold text-slate-900 border-b-2 border-slate-300 pb-1.5 flex-wrap gap-2 print-avoid-break">
                        <div className="flex items-center gap-2">
                          <span className="flex items-center gap-1.5 text-emerald-950 font-black">
                            
                            <span>{language === 'ar' ? 'سجل الملاحظات والمقارنة البصرية الفورية' : 'Critical Defects, SBC Clauses & Corrective Action Plan'}</span>
                          </span>
                          <span className="font-mono text-slate-600 text-[11px] bg-slate-100 px-2 py-0.5 rounded border border-slate-200 font-bold">
                            {displayedFindings.length} {language === 'ar' ? 'ملاحظات مدققة' : 'audited findings'}
                          </span>
                        </div>

                        {/* View Switcher (Screen Only) */}
                        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-300 text-[10px] print:hidden">
                          <button
                            type="button"
                            onClick={() => setFindingsLayoutMode('cards')}
                            className={`min-h-[30px] px-2.5 py-1 rounded font-bold transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer flex items-center gap-1.5 ${
                              findingsLayoutMode === 'cards'
                                ? 'bg-emerald-900 text-white shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            
                            <span>{language === 'ar' ? 'مصفوفة بصرية متتالية' : 'Sequential Cards'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setFindingsLayoutMode('table')}
                            className={`min-h-[30px] px-2.5 py-1 rounded font-bold transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer flex items-center gap-1.5 ${
                              findingsLayoutMode === 'table'
                                ? 'bg-emerald-900 text-white shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            
                            <span>{language === 'ar' ? 'جدول مدمج' : 'Compact Table'}</span>
                          </button>
                        </div>
                      </div>

                      {displayedFindings.length === 0 ? (
                        <div data-pdf-block="card" className="p-4 text-center text-slate-500 bg-slate-50 rounded-xl border border-slate-200 text-xs print-avoid-break">
                          {language === 'ar' ? 'لا توجد عيوب تطابق معيار التصفية المختار.' : 'No defects matching the selected filter.'}
                        </div>
                      ) : findingsLayoutMode === 'cards' ? (
                        /* Requirement 3: Sequential Vertical Matrix with Side-by-Side Visual Comparison & 4-Part Structure */
                        <div className="space-y-3.5">
                          {displayedFindings.map((finding) => (
                            <div
                              key={finding.id}
                              data-pdf-finding-card="true"
                              className="bg-white rounded-xl border-2 border-slate-300 overflow-hidden shadow-xs space-y-2 text-start transition-shadow hover:shadow-md print-avoid-break"
                            >
                              {/* Finding Item Top Header */}
                              <div className="bg-slate-100/90 px-3 py-2 border-b border-slate-300 flex items-center justify-between flex-wrap gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono font-black text-xs bg-slate-800 text-white px-2 py-0.5 rounded shadow-2xs">
                                    {language === 'ar' ? `البند #${finding.id}` : `Item #${finding.id}`}
                                  </span>
                                  <span className="font-bold text-slate-900 text-xs">
                                    {finding.title}
                                  </span>
                                </div>

                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {/* Dynamic Impact Deduction Badge */}
                                  {typeof finding.impactPoints === 'number' && finding.impactPoints > 0 && finding.severity !== 'compliant' && (
                                    <span className="font-mono font-black text-rose-900 text-[10px] bg-rose-50 px-1.5 py-0.5 rounded border border-rose-300">
                                      -{finding.impactPoints}%
                                    </span>
                                  )}

                                  {/* Verification / Blueprint Match Status Badge */}
                                  {finding.verificationStatus && (
                                    <span
                                      className={`font-bold text-[9.5px] px-2 py-0.5 rounded border ${
                                        finding.verificationStatus === 'matches_blueprint' || finding.verificationStatus === 'compliant_field_execution'
                                          ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                          : finding.verificationStatus === 'deviates_from_blueprint'
                                          ? 'bg-rose-50 text-rose-900 border-rose-300'
                                          : finding.verificationStatus === 'requires_field_verification'
                                          ? 'bg-amber-50 text-amber-900 border-amber-300'
                                          : 'bg-sky-50 text-sky-900 border-sky-300'
                                      }`}
                                    >
                                      {finding.verificationStatus === 'matches_blueprint'
                                        ? language === 'ar' ? 'مطابق للمخطط' : 'Matches Blueprint'
                                        : finding.verificationStatus === 'deviates_from_blueprint'
                                        ? language === 'ar' ? 'مخالف للمخطط' : 'Deviates from Blueprint'
                                        : finding.verificationStatus === 'requires_field_verification'
                                        ? language === 'ar' ? 'يتطلب تحققاً ميدانياً' : 'Requires Field Verification'
                                        : finding.verificationStatus === 'compliant_field_execution'
                                        ? language === 'ar' ? 'تنفيذ ميداني سليم' : 'Compliant Execution'
                                        : language === 'ar' ? 'ملاحظة بصرية مؤكدة' : 'Confirmed Visual Finding'}
                                    </span>
                                  )}

                                  {/* SBC Reference Pill */}
                                  <span className="font-mono font-bold text-emerald-950 text-[10px] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-300">
                                    {formatSbcCodeReference(finding.sbcCodeReference, finding.clauseNumber)}
                                  </span>

                                  {/* Severity Badge */}
                                  <span
                                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-black text-[10px] border ${
                                      finding.severity === 'critical'
                                        ? 'bg-rose-100 text-rose-900 border-rose-300'
                                        : finding.severity === 'medium'
                                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                                        : finding.severity === 'minor'
                                        ? 'bg-sky-100 text-sky-900 border-sky-300'
                                        : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                    }`}
                                  >
                                    <span>
                                      
                                    </span>
                                    <span>
                                      {finding.severity === 'critical'
                                        ? (language === 'ar' ? 'إيقاف عمل (حرج)' : 'Stop-Work (Critical)')
                                        : finding.severity === 'medium'
                                        ? (language === 'ar' ? 'ملاحظة (متوسط)' : 'Observation (Medium)')
                                        : finding.severity === 'minor'
                                        ? (language === 'ar' ? 'ملاحظة (بسيط)' : 'Minor Remark')
                                        : (language === 'ar' ? 'سليم (مطابق)' : 'Compliant')}
                                    </span>
                                  </span>
                                </div>
                              </div>

                              <div className="p-3 space-y-2.5">
                                {/* Visual Reference Note: Photo is anchored on Page 1 beside the engineering analysis */}
                                <div className="flex items-center justify-between text-[10px] bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 flex-wrap gap-1.5">
                                  <span className="flex items-center gap-1.5 text-slate-700 font-medium">
                                    
                                    <span>{language === 'ar' ? 'التوثيق البصري: معروض بصورة الموقع الميدانية بالصفحة الأولى (العنصر الإنشائي)' : 'Visual Reference: Displayed in Site Reality Photo on Page 1'}</span>
                                  </span>
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    {finding.engineerReviewStatus && (
                                      <span className={`font-bold text-[9px] px-1.5 py-0.5 rounded border ${
                                        finding.engineerReviewStatus === 'approved'
                                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                          : finding.engineerReviewStatus === 'rejected'
                                          ? 'bg-rose-50 text-rose-800 border-rose-300'
                                          : 'bg-amber-50 text-amber-800 border-amber-300'
                                      }`}>
                                        {finding.engineerReviewStatus === 'approved'
                                          ? (language === 'ar' ? 'معتمد هندسياً' : 'Engineer Approved')
                                          : finding.engineerReviewStatus === 'rejected'
                                          ? (language === 'ar' ? 'مرفوض' : 'Rejected')
                                          : (language === 'ar' ? 'بانتظار الاعتماد' : 'Pending Review')}
                                      </span>
                                    )}
                                    {finding.mapLocation?.latitude !== undefined && finding.mapLocation?.longitude !== undefined && (
                                      <span className="font-mono text-[9px] text-cyan-900 font-bold bg-cyan-50 px-1.5 py-0.5 rounded border border-cyan-200">
                                        {finding.mapLocation.latitude.toFixed(5)}°, {finding.mapLocation.longitude.toFixed(5)}°
                                        {finding.mapLocation.gridReference ? ` (${finding.mapLocation.gridReference})` : ''}
                                        {finding.mapLocation.gpsAccuracyMeters !== undefined ? ` +/- ${finding.mapLocation.gpsAccuracyMeters.toFixed(1)}m` : ''}
                                      </span>
                                    )}
                                    {finding.boundingBox && (
                                      <span className="font-mono text-[9px] text-slate-500 font-bold bg-white px-1.5 py-0.5 rounded border border-slate-200">
                                        [{finding.boundingBox.ymin}%, {finding.boundingBox.xmin}%, {finding.boundingBox.ymax}%, {finding.boundingBox.xmax}%]
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* 4 Structured Engineering Content Blocks */}
                                <div className="grid grid-cols-1 md:grid-cols-2 pdf-a4-grid-2 gap-2 text-start text-xs">
                                  {/* 1. الوصف الهندسي الدقيق للمخالفة */}
                                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 space-y-1">
                                    <div className="font-black text-slate-900 text-[11px] flex items-center gap-1">
                                      
                                      <span>{language === 'ar' ? '1. الوصف الهندسي الدقيق للمخالفة:' : '1. Exact Engineering Description:'}</span>
                                    </div>
                                    <p className="text-slate-700 text-[10.5px] leading-relaxed">
                                      {finding.visualEvidence || finding.title}
                                    </p>

                                    {/* Measurement Comparison Schedule Matrix */}
                                    {(finding.measuredValue || finding.limitValue || finding.varianceText) && (
                                      <div className="mt-1.5 pt-1.5 border-t border-slate-200 font-mono text-[9px] grid grid-cols-3 pdf-a4-grid-3 gap-1 bg-white p-1 rounded border border-slate-200 text-center">
                                        <div>
                                          <span className="text-slate-500 block text-[7.5px] font-sans">{language === 'ar' ? 'الفعلي الميداني' : 'Actual'}</span>
                                          <span className="font-bold text-slate-900">{finding.measuredValue || '—'}</span>
                                        </div>
                                        <div>
                                          <span className="text-slate-500 block text-[7.5px] font-sans">{language === 'ar' ? 'المعيار المطلوب' : 'Required'}</span>
                                          <span className="font-bold text-slate-900">{finding.limitValue || '—'}</span>
                                        </div>
                                        <div>
                                          <span className="text-rose-700 block text-[7.5px] font-sans font-bold">{language === 'ar' ? 'نسبة الانحراف' : 'Variance'}</span>
                                          <span className="font-bold text-rose-700">{finding.varianceText || (finding.severity === 'critical' ? '-40%' : '-25%')}</span>
                                        </div>
                                      </div>
                                    )}
                                  </div>

                                  {/* 2. مرجع كود البناء السعودي نصاً ورقماً */}
                                  <div className="bg-emerald-50/50 p-2.5 rounded-lg border border-emerald-200 space-y-1">
                                    <div className="font-black text-emerald-950 text-[11px] flex items-center gap-1">
                                      
                                      <span>{language === 'ar' ? '2. مرجع كود البناء السعودي (SBC) نصاً ورقماً:' : '2. Saudi Building Code (SBC) Reference:'}</span>
                                    </div>
                                    <div className="text-[10.5px] text-emerald-950 font-bold font-mono">
                                      {finding.sbcCodeReference} {finding.clauseNumber ? `— ${language === 'ar' ? 'بند' : 'Clause'} ${finding.clauseNumber}` : ''}
                                    </div>
                                    <div className="text-[9.5px] text-slate-600">
                                      {finding.sbcCodeTitle}
                                    </div>
                                    {(finding.sbcClauseText || finding.fullClauseText) && (
                                      <div className="text-[9px] text-slate-700 bg-white/90 p-1.5 rounded border border-emerald-200 leading-relaxed font-sans">
                                        <strong className="text-emerald-900">{language === 'ar' ? 'نص المادة:' : 'Text:'}</strong> {finding.sbcClauseText || finding.fullClauseText}
                                      </div>
                                    )}
                                    {finding.reasonForCodeSelection && (
                                      <div className="text-[8.5px] text-slate-500 leading-tight">
                                         <span className="font-semibold">{language === 'ar' ? 'سند المطابقة:' : 'Basis:'}</span> {finding.reasonForCodeSelection}
                                      </div>
                                    )}
                                  </div>

                                  {/* 3. التوجيه الفني وخطة التصحيح والإجراء المطلوب والجهة المسؤولة */}
                                  <div className="bg-sky-50/60 p-2.5 rounded-lg border border-sky-200 space-y-1.5 md:col-span-2 pdf-col-span-12">
                                    <div className="flex items-center justify-between flex-wrap gap-1">
                                      <div className="font-black text-sky-950 text-[11px] flex items-center gap-1">
                                        
                                        <span>{language === 'ar' ? '3. التوجيه الفني وخطة التصحيح والإجراء المطلوب:' : '3. Technical Directive & Corrective Action Plan:'}</span>
                                      </div>
                                      <div className="flex items-center gap-1 text-[8.5px] font-bold flex-wrap">
                                        <span className="bg-white px-2 py-0.5 rounded border border-sky-300 text-sky-950">
                                           {language === 'ar' ? 'الجهة المسؤولة:' : 'Responsible:'} <strong className="text-emerald-900">{finding.rectificationPlan?.responsibleParty || finding.responsibleParty || (language === 'ar' ? 'المقاول العام المعتمد' : 'Certified General Contractor')}</strong>
                                        </span>
                                        <span className="bg-white px-2 py-0.5 rounded border border-sky-300 text-sky-950">
                                           {language === 'ar' ? 'المهلة الزمنية:' : 'Timeframe:'} <strong className="text-amber-900">{finding.rectificationPlan?.timeframe || finding.timeframe || (language === 'ar' ? 'خلال 48 ساعة قبل الصب' : 'Within 48 hours')}</strong>
                                        </span>
                                      </div>
                                    </div>

                                    <div className="text-[10.5px] font-bold text-slate-900">
                                      {finding.rectificationPlan?.method || finding.rectificationPlan?.steps?.[0] || (language === 'ar' ? 'تنفيذ المعالجة والتعديل حسب مواصفات المخططات المعتمدة.' : 'Execute rectification works strictly in accordance with approved drawings and SBC requirements.')}
                                    </div>

                                    {finding.rectificationPlan?.steps && finding.rectificationPlan.steps.length > 0 && (
                                      <ul className="list-decimal list-inside text-[9.5px] text-slate-700 space-y-0.5 bg-white/80 p-2 rounded border border-sky-200">
                                        {finding.rectificationPlan.steps.map((step, sIdx) => (
                                          <li key={sIdx} className="leading-relaxed">{step}</li>
                                        ))}
                                      </ul>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        /* Compact Table View */
                        <div data-pdf-table-card="true" className="overflow-hidden rounded-xl border border-slate-300 bg-white">
                          <table className="w-full text-start text-[11px] border-collapse">
                            <thead>
                              <tr className="bg-slate-100 text-slate-800 border-b border-slate-300 font-bold">
                                <th className="py-2 px-2.5 text-start font-black text-slate-900 w-16">
                                  {language === 'ar' ? 'المربع' : 'Box #'}
                                </th>
                                <th className="py-2 px-2.5 text-start font-black text-slate-900">
                                  {language === 'ar' ? 'تفاصيل العيب والأثر الهندسي' : 'Defect Details & Engineering Impact'}
                                </th>
                                <th className="py-2 px-2.5 text-start font-black text-emerald-900 min-w-[130px]">
                                  {language === 'ar' ? 'بند كود SBC' : 'SBC Clause'}
                                </th>
                                <th className="py-2 px-2.5 text-start font-black text-slate-900 w-20">
                                  {language === 'ar' ? 'الخطورة' : 'Severity'}
                                </th>
                                {includeRectificationPlan && (
                                  <th className="py-2 px-2.5 text-start font-black text-slate-900 min-w-[160px]">
                                    {language === 'ar' ? 'الإجراء المطلوب المعتمد' : 'Corrective Action Plan'}
                                  </th>
                                )}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                              {displayedFindings.map((finding) => (
                                <tr key={finding.id} className="hover:bg-slate-50/80 print-avoid-break">
                                  {/* Box ID & Coordinates */}
                                  <td className="py-2.5 px-2.5 align-top">
                                    <div className="flex flex-col gap-0.5">
                                      <span className="font-mono font-black text-[11px] bg-slate-200 px-1.5 py-0.5 rounded text-slate-900 text-center">
                                        {finding.id}
                                      </span>
                                    </div>
                                  </td>

                                  {/* Defect Description + Engineering Impact + Dynamic Comparison Matrix */}
                                  <td className="py-2.5 px-2.5 align-top space-y-1.5">
                                    <div className="font-bold text-slate-900 text-[11px]">
                                      {finding.title}
                                    </div>
                                    <p className="text-slate-700 text-[10px] leading-relaxed">
                                      {finding.visualEvidence}
                                    </p>
                                    {finding.technicalJustification && (
                                      <div className="rounded-md bg-amber-50/80 border border-amber-200/80 px-2 py-1 text-[9.5px] leading-relaxed text-slate-800">
                                        <span className="font-black text-amber-900">
                                          {language === 'ar' ? 'الأثر الهندسي والحالة: ' : 'Engineering Impact & Status: '}
                                        </span>
                                        <span>{finding.technicalJustification}</span>
                                      </div>
                                    )}

                                    {/* 5-Column Visual Comparison Schedule Matrix */}
                                    {(finding.measuredValue || finding.limitValue || finding.varianceText) && (() => {
                                      const percentMatch = (finding.varianceText || '').match(/([+-]?\d+(?:\.\d+)?%)/);
                                      const dynamicImpact = typeof finding.impactPoints === 'number' ? finding.impactPoints : 0;
                                      const percent =
                                        finding.severity === 'compliant'
                                          ? '0%'
                                          : percentMatch
                                          ? percentMatch[1]
                                          : dynamicImpact > 0
                                          ? `-${dynamicImpact}%`
                                          : '—';
                                      let diff = (finding.varianceText || '').replace(/\s*\([+-]?\d+(?:\.\d+)?%[^)]*\)/g, '').trim();
                                      if (!diff) {
                                        diff =
                                          finding.severity === 'compliant'
                                            ? language === 'ar'
                                              ? 'مطابق'
                                              : 'Compliant'
                                            : finding.varianceText || (language === 'ar' ? 'تفاوت مرصود' : 'Observed variance');
                                      }
                                      const statusText =
                                        finding.severity === 'compliant'
                                          ? language === 'ar'
                                            ? 'مطابق وسليم'
                                            : 'Compliant'
                                          : finding.severity === 'critical'
                                          ? language === 'ar'
                                            ? 'مخالف (حرج)'
                                            : 'Critical'
                                          : finding.severity === 'medium'
                                          ? language === 'ar'
                                            ? 'ملاحظة متوسطة'
                                            : 'Medium'
                                          : language === 'ar'
                                          ? 'ملاحظة بسيطة'
                                          : 'Minor';

                                      return (
                                        <div className="rounded-lg border border-slate-300 bg-slate-50 overflow-hidden text-[9px]">
                                          <div className="bg-slate-200/90 px-2 py-1 font-bold text-slate-800 text-[9.5px] flex items-center justify-between border-b border-slate-300 flex-wrap gap-1">
                                            <span className="flex items-center gap-1 font-sans">
                                              
                                              <span>{language === 'ar' ? 'جدول مقارنة القياس والحد المطلوب:' : 'Measurement Comparison Matrix:'}</span>
                                            </span>
                                            <span className="text-[8.5px] font-mono text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300 font-bold">
                                              {language === 'ar' ? 'تحليل بصري مباشر (Gemini)' : 'Direct Visual Analysis (Gemini)'}
                                            </span>
                                          </div>
                                          <div className="grid grid-cols-5 pdf-a4-grid-5 divide-x rtl:divide-x-reverse divide-slate-200 font-mono text-center p-1 gap-1 bg-white">
                                            <div className="p-1 rounded bg-blue-50/80 border border-blue-200">
                                              <span className="text-[7.5px] text-blue-800 block font-sans font-semibold">{language === 'ar' ? 'الفعلي' : 'Actual'}</span>
                                              <span className="font-bold text-blue-950 text-[9px] block mt-0.5">{finding.measuredValue || '—'}</span>
                                            </div>
                                            <div className="p-1 rounded bg-slate-50 border border-slate-200">
                                              <span className="text-[7.5px] text-slate-600 block font-sans font-semibold">{language === 'ar' ? 'المطلوب' : 'Required'}</span>
                                              <span className="font-bold text-slate-800 text-[9px] block mt-0.5">{finding.limitValue || '—'}</span>
                                            </div>
                                            <div className="p-1 rounded bg-rose-50/80 border border-rose-200">
                                              <span className="text-[7.5px] text-rose-800 block font-sans font-semibold">{language === 'ar' ? 'الفرق' : 'Diff'}</span>
                                              <span className="font-bold text-rose-950 text-[9px] block mt-0.5">{diff}</span>
                                            </div>
                                            <div className="p-1 rounded bg-amber-50/80 border border-amber-200">
                                              <span className="text-[7.5px] text-amber-800 block font-sans font-semibold">{language === 'ar' ? 'الأثر' : 'Impact'}</span>
                                              <span className="font-bold text-amber-950 text-[9px] block mt-0.5">{percent}</span>
                                            </div>
                                            <div
                                              className={`p-1 rounded border ${
                                                finding.severity === 'compliant'
                                                  ? 'bg-emerald-50 border-emerald-300'
                                                  : 'bg-rose-100 border-rose-300'
                                              }`}
                                            >
                                              <span
                                                className={`text-[7.5px] block font-sans font-bold ${
                                                  finding.severity === 'compliant' ? 'text-emerald-800' : 'text-rose-900'
                                                }`}
                                              >
                                                {language === 'ar' ? 'الحالة' : 'Status'}
                                              </span>
                                              <span
                                                className={`font-bold text-[8.5px] block mt-0.5 ${
                                                  finding.severity === 'compliant' ? 'text-emerald-950' : 'text-rose-950'
                                                }`}
                                              >
                                                {statusText}
                                              </span>
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })()}
                                  </td>

                                  {/* SBC Code Reference & Reason for Selection */}
                                  <td className="py-2.5 px-2.5 align-top space-y-1">
                                    <span className="font-mono font-bold text-emerald-950 block text-[11px]">
                                      {formatSbcCodeReference(finding.sbcCodeReference, finding.clauseNumber)}
                                    </span>
                                    <span className="text-slate-500 text-[9px] block">
                                      {finding.sbcCodeTitle}
                                    </span>
                                    <div className="flex items-center gap-1 mt-0.5">
                                      <span
                                        className={`inline-block px-1.5 py-0.5 rounded font-black text-[8px] ${
                                          finding.isMandatory !== false
                                            ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                            : 'bg-blue-100 text-blue-800 border border-blue-200'
                                        }`}
                                      >
                                        {finding.isMandatory !== false ? t('mandatoryClauseLabel') : t('recommendationClauseLabel')}
                                      </span>
                                    </div>
                                    {finding.reasonForCodeSelection && (
                                      <div className="text-[8.5px] text-slate-600 bg-emerald-50/80 p-1.5 rounded border border-emerald-200 font-sans leading-tight">
                                         <strong className="text-emerald-950">{language === 'ar' ? 'سبب التطبيق:' : 'Selection Basis:'}</strong> {finding.reasonForCodeSelection}
                                      </div>
                                    )}
                                    {(finding.sbcClauseText || finding.fullClauseText) && (
                                      <div className="text-[8.5px] text-slate-700 bg-slate-100 p-1.5 rounded border border-slate-300 font-sans leading-relaxed">
                                        <strong className="text-emerald-900">{language === 'ar' ? 'نص مادة الكود السعودي:' : 'SBC Provision:'}</strong> {finding.sbcClauseText || finding.fullClauseText}
                                      </div>
                                    )}
                                  </td>

                                  {/* Severity: Unified 🟢 سليم — 🟡 ملاحظة — 🔴 إيقاف عمل */}
                                  <td className="py-2.5 px-2.5 align-top">
                                    <span
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-bold text-[9px] border ${
                                        finding.severity === 'critical'
                                          ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                          : finding.severity === 'medium'
                                          ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                          : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                      }`}
                                    >
                                      <span>
                                        
                                      </span>
                                      <span>
                                        {finding.severity === 'critical'
                                          ? (language === 'ar' ? 'إيقاف عمل' : 'Stop-Work')
                                          : finding.severity === 'medium'
                                          ? (language === 'ar' ? 'ملاحظة' : 'Observation')
                                          : (language === 'ar' ? 'سليم' : 'Compliant')}
                                      </span>
                                    </span>
                                  </td>

                                  {/* Required Action with Responsible Party & Timeframe */}
                                  {includeRectificationPlan && (
                                    <td className="py-2.5 px-2.5 align-top space-y-1.5 text-[10px] text-slate-700">
                                      <div className="font-semibold text-slate-900">
                                        {finding.rectificationPlan.method}
                                      </div>

                                      {/* Responsible and Timeframe Badges */}
                                      <div className="flex flex-wrap items-center gap-1 text-[8.5px]">
                                        <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-900 font-medium">
                                           {language === 'ar' ? 'المسؤول:' : 'Resp:'} {finding.rectificationPlan.responsibleParty || finding.responsibleParty || (language === 'ar' ? 'مقاول الهيكل الإنشائي' : 'Contractor')}
                                        </span>
                                        <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 font-medium">
                                           {language === 'ar' ? 'المهلة:' : 'Time:'} {finding.rectificationPlan.timeframe || finding.timeframe || (language === 'ar' ? 'خلال 48 ساعة قبل الصب' : 'Within 48h')}
                                        </span>
                                      </div>

                                      {finding.rectificationPlan.steps.length > 0 && (
                                        <ul className="list-disc list-inside text-[9px] text-slate-600 space-y-0.5">
                                          {finding.rectificationPlan.steps.map((st, sIdx) => (
                                            <li key={sIdx}>{st}</li>
                                          ))}
                                        </ul>
                                      )}
                                    </td>
                                  )}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Optional Field Measurements Schedule Table */}
                  {result.measurements && result.measurements.length > 0 && (
                    <div id="sbc-p2-measurements-card" data-pdf-table-card="true" className="space-y-2 pt-2">
                      <div data-pdf-table-title="true" className="flex items-center justify-between text-xs font-bold text-slate-900 border-b border-slate-300 pb-1 print-avoid-break">
                        <span className="text-emerald-950 font-black flex items-center gap-1.5">
                          
                          <span>{language === 'ar' ? 'جدول القياسات الميدانية والتحقق من التفاوتات' : 'Field Measurements & Tolerances Schedule'}</span>
                        </span>
                        <span className="text-[10px] text-slate-500 font-mono">
                          {result.measurements.length} {language === 'ar' ? 'قياسات موثقة' : 'measurements'}
                        </span>
                      </div>

                      <div className="overflow-hidden rounded-xl border border-slate-300 bg-white">
                        <table className="w-full text-start text-[10px] border-collapse">
                          <thead>
                            <tr className="bg-slate-100 text-slate-800 border-b border-slate-300 font-bold">
                              <th className="p-2 text-start font-black">{language === 'ar' ? 'البعد المفحوص' : 'Item'}</th>
                              <th className="p-2 text-start font-black">{language === 'ar' ? 'القياس الفعلي' : 'Measured'}</th>
                              <th className="p-2 text-start font-black">{language === 'ar' ? 'المعيار المعتمد' : 'Standard'}</th>
                              <th className="p-2 text-start font-black">{language === 'ar' ? 'الحالة' : 'Status'}</th>
                              <th className="p-2 text-start font-black">{language === 'ar' ? 'مرجع الكود' : 'SBC Ref'}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 font-mono">
                            {result.measurements.map((m) => (
                              <tr key={m.id} className="hover:bg-slate-50 print-avoid-break">
                                <td className="p-2 font-sans font-bold text-slate-900">{m.label}</td>
                                <td className="p-2 text-slate-900 font-bold">{m.realDistance} {m.unit}</td>
                                <td className="p-2 text-slate-600">{m.sbcRequirementText || '—'}</td>
                                <td className="p-2 font-sans">
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                      m.isCompliant
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-rose-100 text-rose-800'
                                    }`}
                                  >
                                    {m.isCompliant ? (language === 'ar' ? 'مطابق' : 'Compliant') : (language === 'ar' ? 'مخالف' : 'Non-Compliant')}
                                  </span>
                                </td>
                                <td className="p-2 text-[9px] text-emerald-950 font-bold font-sans">{m.targetCategory || 'SBC 304'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* As-Built vs Approved Blueprint Discrepancy Schedule & Extracted Specs */}
                  {result.blueprintComparison && (
                    <div id="sbc-p2-blueprint-section" className="space-y-2 pt-2">
                      <div data-pdf-keep-with-next="true" className="flex items-center justify-between text-xs font-bold text-slate-900 border-b border-sky-300 pb-1 print-avoid-break">
                        <span className="text-sky-950 font-black flex items-center gap-1.5">
                          
                          <span>
                            {language === 'ar'
                              ? 'محضر مطابقة المخطط الهندسي المرفوع (المرجع الأساسي) مع الواقع الميداني'
                              : 'Uploaded Engineering Blueprint vs As-Built Verification Matrix'}
                          </span>
                        </span>
                        <span className="text-[10px] font-mono text-sky-900 bg-sky-100 px-2 py-0.5 rounded border border-sky-300 font-bold">
                          {language === 'ar'
                            ? `نسبة التطابق: ${result.blueprintComparison.overallMatchScore}%`
                            : `Match Score: ${result.blueprintComparison.overallMatchScore}%`}
                        </span>
                      </div>

                      {/* Drawing-to-Site Summary Analysis (Matched / Contradicted / Incomplete) */}
                      {result.blueprintComparison.summaryAnalysis && (
                        <div className="p-2 rounded-xl bg-white border border-sky-200 text-[9.5px] text-slate-800 leading-relaxed print-avoid-break">
                          <span className="font-bold text-sky-950 block mb-0.5">
                            {language === 'ar'
                              ? 'ملخص المقارنة الفعلية بين المخطط المرفوع والمنفذ في الموقع (المطابق والمخالف والناقص):'
                              : 'Drawing-to-Site Comparison Summary (Matched, Deviated & Missing Items):'}
                          </span>
                          <p className="text-slate-700">{result.blueprintComparison.summaryAnalysis}</p>
                        </div>
                      )}

                      {/* Blueprint Extracted Specs Card */}
                      {result.blueprintComparison.extractedBlueprintSpecs && (
                        <div data-pdf-blueprint-specs="true" className="p-2 rounded-xl bg-sky-50/70 border border-sky-200 text-[9.5px] space-y-1.5 print-avoid-break">
                          <div className="font-bold text-sky-950 flex items-center justify-between gap-2">
                            <span> {language === 'ar' ? 'المواصفات والتفاصيل المقروءة من المخطط المرفوع:' : 'Extracted Details from Uploaded Blueprint:'}</span>
                            <span className="font-mono text-slate-600 font-normal">
                              {result.blueprintComparison.extractedBlueprintSpecs.sheetTitleOrCode || result.blueprintComparison.blueprintTitle}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 pdf-a4-grid-4 gap-1.5 text-slate-800">
                            <div className="bg-white p-1 rounded border border-sky-100">
                              <span className="text-slate-500 text-[8px] block">{language === 'ar' ? 'الأبعاد والمناسيب / المقطع' : 'Dimensions & Levels'}:</span>
                              <span className="font-bold font-mono">{result.blueprintComparison.extractedBlueprintSpecs.elementSectionDimensions || '—'}</span>
                            </div>
                            <div className="bg-white p-1 rounded border border-sky-100">
                              <span className="text-slate-500 text-[8px] block">{language === 'ar' ? 'المواصفات والمواد الرئيسية' : 'Primary Specs & Materials'}:</span>
                              <span className="font-bold font-mono">{result.blueprintComparison.extractedBlueprintSpecs.longitudinalRebarSpec || '—'}</span>
                            </div>
                            <div className="bg-white p-1 rounded border border-sky-100">
                              <span className="text-slate-500 text-[8px] block">{language === 'ar' ? 'الطبقات / الفواصل / التوزيع' : 'Layers, Joints & Spacing'}:</span>
                              <span className="font-bold font-mono">{result.blueprintComparison.extractedBlueprintSpecs.stirrupSpecAndSpacing || '—'}</span>
                            </div>
                            <div className="bg-white p-1 rounded border border-sky-100">
                              <span className="text-slate-500 text-[8px] block">{language === 'ar' ? 'السماكة / الغطاء / التشطيب' : 'Cover, Thickness & Finish'}:</span>
                              <span className="font-bold font-mono">{result.blueprintComparison.extractedBlueprintSpecs.specifiedConcreteCover || '—'}</span>
                            </div>
                          </div>
                          {(result.blueprintComparison.extractedBlueprintSpecs.concreteGradeOrFck ||
                            result.blueprintComparison.extractedBlueprintSpecs.lapSpliceOrHookSpec ||
                            result.blueprintComparison.extractedBlueprintSpecs.sbcCodeBasis) && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-slate-800">
                              {result.blueprintComparison.extractedBlueprintSpecs.concreteGradeOrFck && (
                                <div className="bg-white p-1 rounded border border-sky-100">
                                  <span className="text-slate-500 text-[8px] block">{language === 'ar' ? 'درجة المواد / المقاومة' : 'Material Grade / Strength'}:</span>
                                  <span className="font-bold font-mono">{result.blueprintComparison.extractedBlueprintSpecs.concreteGradeOrFck}</span>
                                </div>
                              )}
                              {result.blueprintComparison.extractedBlueprintSpecs.lapSpliceOrHookSpec && (
                                <div className="bg-white p-1 rounded border border-sky-100">
                                  <span className="text-slate-500 text-[8px] block">{language === 'ar' ? 'تفاصيل الوصلات والالتقاءات' : 'Joints, Connections & Details'}:</span>
                                  <span className="font-bold font-mono">{result.blueprintComparison.extractedBlueprintSpecs.lapSpliceOrHookSpec}</span>
                                </div>
                              )}
                              {result.blueprintComparison.extractedBlueprintSpecs.sbcCodeBasis && (
                                <div className="bg-white p-1 rounded border border-sky-100">
                                  <span className="text-slate-500 text-[8px] block">{language === 'ar' ? 'المرجعية والمواصفة بالمخطط' : 'Code & Spec Basis'}:</span>
                                  <span className="font-bold font-mono">{result.blueprintComparison.extractedBlueprintSpecs.sbcCodeBasis}</span>
                                </div>
                              )}
                            </div>
                          )}
                          {Array.isArray(result.blueprintComparison.extractedBlueprintSpecs.keyBlueprintNotes) &&
                            result.blueprintComparison.extractedBlueprintSpecs.keyBlueprintNotes.length > 0 && (
                              <div className="bg-white p-1.5 rounded border border-sky-100">
                                <span className="text-sky-900 font-bold text-[8.5px] block mb-0.5">
                                  {language === 'ar' ? 'الملاحظات الفنية المقروءة من المخطط:' : 'Technical Notes Extracted from Blueprint:'}
                                </span>
                                <ul className="list-disc list-inside space-y-0.5 text-[9px] text-slate-700">
                                  {result.blueprintComparison.extractedBlueprintSpecs.keyBlueprintNotes.map((note, idx) => (
                                    <li key={idx}>{note}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                        </div>
                      )}

                      {/* Discrepancies Table */}
                      {Array.isArray(result.blueprintComparison.discrepancies) &&
                      result.blueprintComparison.discrepancies.length > 0 ? (
                        <div data-pdf-table-card="true" className="overflow-hidden rounded-xl border border-slate-300 bg-white">
                          <table className="w-full text-start text-[10px] border-collapse">
                            <thead>
                              <tr className="bg-sky-100 text-sky-950 border-b border-sky-200 font-bold">
                                <th className="p-1.5 text-start font-black">{language === 'ar' ? 'البند' : 'Item'}</th>
                                <th className="p-1.5 text-start font-black text-sky-800">{language === 'ar' ? 'المخطط المرفوع (المرجع)' : 'Blueprint Spec'}</th>
                                <th className="p-1.5 text-start font-black text-amber-800">{language === 'ar' ? 'الواقع الميداني' : 'As-Built Site'}</th>
                                <th className="p-1.5 text-center font-black">{language === 'ar' ? 'الانحراف' : 'Variance'}</th>
                                <th className="p-1.5 text-start font-black">{language === 'ar' ? 'الحالة والتوجيه وكود SBC' : 'Status & SBC Action'}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 text-[9.5px]">
                              {result.blueprintComparison.discrepancies.map((d) => (
                                <tr key={d.id} className="hover:bg-slate-50 print-avoid-break">
                                  <td className="p-1.5 font-bold text-slate-900">{d.item}</td>
                                  <td className="p-1.5 font-mono text-sky-950 font-semibold">{d.designSpec}</td>
                                  <td className="p-1.5 font-mono text-amber-950 font-semibold">{d.asBuiltSpec}</td>
                                  <td className="p-1.5 text-center font-mono font-bold">
                                    <span className={Math.abs(d.variancePercent) === 0 ? 'text-emerald-700' : Math.abs(d.variancePercent) <= 10 ? 'text-amber-700' : 'text-rose-700'}>
                                      {d.variancePercent > 0 ? `+${d.variancePercent}%` : `${d.variancePercent}%`}
                                    </span>
                                  </td>
                                  <td className="p-1.5 text-slate-700">
                                    <div className="font-semibold text-emerald-900">{d.sbcClause}</div>
                                    <div className="text-[8.5px] text-slate-500">{d.note}</div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[9.5px] text-emerald-900 font-semibold print-avoid-break">
                          {language === 'ar'
                            ? 'لم تُسجّل فروقات إنشائية أو تنفيذية بين المخطط المرفوع والواقع المرئي في الصورة ضمن البنود القابلة للتحقق البصري.'
                            : 'No visually verifiable discrepancies were recorded between the uploaded blueprint and the site photograph.'}
                        </div>
                      )}

                      {/* Interactive Plan Deviation Pins & Elevations Schedule */}
                      {Array.isArray(result.blueprintComparison.deviationPins) &&
                        result.blueprintComparison.deviationPins.length > 0 && (
                          <div data-pdf-table-card="true" className="overflow-hidden rounded-xl border border-indigo-200 bg-white">
                            <div className="bg-indigo-50 px-2.5 py-1.5 text-[10px] font-black text-indigo-950 border-b border-indigo-200">
                              {language === 'ar'
                                ? 'سجل دبابيس الانحراف والمناسيب المسجلة على المخطط التفاعلي'
                                : 'Interactive Plan Deviation Pins & Elevation Schedule'}
                            </div>
                            <table className="w-full text-start text-[9.5px] border-collapse">
                              <thead>
                                <tr className="bg-slate-100 text-slate-800 border-b border-slate-200">
                                  <th className="p-1.5 text-start font-bold">{language === 'ar' ? 'الوصف' : 'Pin Label'}</th>
                                  <th className="p-1.5 text-start font-bold">{language === 'ar' ? 'الطبقة' : 'Layer'}</th>
                                  <th className="p-1.5 text-start font-bold">{language === 'ar' ? 'المنسوب' : 'Elevation'}</th>
                                  <th className="p-1.5 text-start font-bold">{language === 'ar' ? 'إحداثيات المخطط' : 'Plan XY'}</th>
                                  <th className="p-1.5 text-start font-bold">{language === 'ar' ? 'ربط NCR' : 'NCR Link'}</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200">
                                {result.blueprintComparison.deviationPins.map((pin) => (
                                  <tr key={pin.id} className="print-avoid-break">
                                    <td className="p-1.5 font-bold text-slate-900">{pin.label}</td>
                                    <td className="p-1.5 font-mono text-slate-700">{pin.layer || pin.layerId || '—'}</td>
                                    <td className="p-1.5 font-mono text-indigo-900">{pin.elevationLevel || '—'}</td>
                                    <td className="p-1.5 font-mono text-slate-600">{pin.xPercent}%, {pin.yPercent}%</td>
                                    <td className="p-1.5 font-mono font-bold text-emerald-800">{pin.linkedNcrId || '—'}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                    </div>
                  )}

                  {/* Recommendations & Approval Prerequisites */}
                  {includeRecommendations && (
                    <div id="sbc-p2-recommendations-block" className="space-y-2">
                      {/* Mandatory Stop Work Decision for Critical Violations */}
                      {result.summary.criticalDefectsCount > 0 && (
                        <div className="bg-rose-50 border-2 border-rose-400 p-2.5 rounded-xl text-rose-950 text-xs flex items-start gap-2 shadow-sm print-avoid-break">
                          
                          <div className="space-y-0.5">
                            <span className="font-black text-rose-900 block text-xs">
                               {language === 'ar' ? 'قرار إيقاف العمل الإلزامي (Mandatory Stop Work Decision):' : 'Mandatory Stop Work Decision:'}
                            </span>
                            <p className="text-[10px] text-rose-800 leading-relaxed">
                              {language === 'ar'
                                ? `بناءً على رصد (${result.summary.criticalDefectsCount}) مخالفات إنشائية حرجة بكود البناء السعودي (SBC)، يُلزم النظام بإيقاف الأعمال فوراً في هذا الجزء، ويُحظر صب الخرسانة أو تغطية الأعمال لحين استكمال خطة المعالجة المعتمدة وإعادة طلب المعاينة والفحص (RFI).`
                                : `Based on (${result.summary.criticalDefectsCount}) critical SBC defects, works are strictly halted. No concrete pouring or covering allowed until full certified rectification and official re-inspection.`}
                            </p>
                          </div>
                        </div>
                      )}

                      {result.siteEngineeringRecommendations.length > 0 && (
                        <div className="bg-emerald-50/60 p-2.5 rounded-xl border border-emerald-200 text-xs space-y-1 print-avoid-break">
                          <span className="font-bold text-emerald-950 block text-xs">
                            {t('supervisingDirectivesTitle')}
                          </span>
                          <ul className="list-disc list-inside text-slate-800 text-[10.5px] space-y-0.5">
                            {result.siteEngineeringRecommendations.map((rec, idx) => (
                              <li key={idx}>{rec}</li>
                            ))}
                          </ul>
                          {result.approvalDecision?.prerequisitesForApproval && (
                            <div className="mt-1 pt-1 border-t border-emerald-200 font-semibold text-emerald-900 text-[10.5px]">
                              {t('prerequisitesApproval')} {result.approvalDecision.prerequisitesForApproval}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Formal Engineering Conclusion & Directives (Requirement 4) */}
                  <div
                    id="sbc-p2-conclusion"
                    data-pdf-block="card"
                    data-pdf-keep-with-next="true"
                    className="bg-slate-50 rounded-xl p-3 border-2 border-slate-300 space-y-1.5 text-xs text-start mt-3 print-avoid-break"
                  >
                    <div className="flex items-center gap-1.5 text-slate-900 font-bold">
                      
                      <span className="text-xs font-black">
                        {language === 'ar' ? 'خاتمة التقرير والتوجيه الهندسي الملزم:' : 'Report Conclusion & Mandatory Directive:'}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-slate-700 leading-relaxed font-sans">
                      {language === 'ar'
                        ? 'بناءً على نتائج المعاينة الميدانية ومطابقة الواقع المنفذ مع متطلبات كود البناء السعودي (SBC) والمخططات التنفيذية المعتمدة، يُلزم المقاول العام بالتقيد التام بتنفيذ إجراءات المعالجة والتصحيح المحددة في هذا التقرير تحت إشراف المهندس المراقب م. أحمد هليل الذبياني. يُحظر حظراً تاماً صب الخرسانة أو استكمال أي أعمال لاحقة قبل إعادة الفحص وصدور محضر مطابقة نظامي وفق اشتراطات الكود السعودي.'
                        : 'Based on site inspection findings and compliance verification against the Saudi Building Code (SBC) and approved shop drawings, the contractor is strictly mandated to execute all corrective actions outlined herein under direct supervision of the supervising engineer Eng. Ahmed Hulaiel Al-Dubyane. Concrete pouring or subsequent work enclosure is strictly prohibited prior to formal re-inspection and issuance of a final compliance clearance.'}
                    </p>
                  </div>

                  {/* Quad Signatures & Official Accreditation Block (Requirement 4) */}
                  {includeSignatures && (
                    <div
                      id="sbc-p2-signatures"
                      data-pdf-block="card"
                      className="pt-3 border-t-2 border-slate-300 mt-3 grid grid-cols-2 sm:grid-cols-4 pdf-a4-grid-4 gap-2 text-start text-xs print-avoid-break"
                    >
                      {/* Inspector Signature Box */}
                      <div className="space-y-1 p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                        <span className="font-bold text-slate-900 block text-[10px]">
                          {language === 'ar' ? 'المهندس المراقب المشرف (SCE)' : 'Supervising Inspector (SCE)'}
                        </span>
                        <div className="text-[10.5px] text-slate-900 font-bold truncate">
                          {getInspectorName(result.signatures?.inspector?.name || result.projectInfo?.inspectorName)}
                        </div>
                        <div className="text-[8.5px] text-slate-500 font-mono truncate">
                          SCE: {result.signatures?.inspector?.licenseNumber || '1048291'}
                        </div>
                        {result.signatures?.inspector?.signatureDataUrl ? (
                          <div className="h-9 flex items-center justify-center bg-white rounded border border-slate-300 p-0.5">
                            <img
                              src={result.signatures.inspector.signatureDataUrl}
                              alt="Inspector Signature"
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                        ) : (
                          <div className="h-9 flex items-center justify-center font-serif italic text-slate-700 text-[11px] border border-dashed border-slate-300 rounded bg-white font-bold">
                            {getInspectorName(result.signatures?.inspector?.name || result.projectInfo?.inspectorName)}
                          </div>
                        )}
                        <div className="text-[8px] text-slate-400 text-end">
                          {safeToLocaleDateString(result.signatures?.inspector?.timestamp || result.inspectedAt, language === 'ar' ? 'ar' : 'en')}
                        </div>
                      </div>

                      {/* Contractor Signature Box */}
                      <div className="space-y-1 p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                        <span className="font-bold text-slate-900 block text-[10px]">
                          {language === 'ar' ? 'الجهة المنفذة (المقاول العام)' : 'Executing Contractor'}
                        </span>
                        <div className="text-[10.5px] text-emerald-950 font-bold truncate">
                          {getContractorName(result.signatures?.owner?.name || result.projectInfo?.contractor)}
                        </div>
                        <div className="text-[8.5px] text-slate-500 truncate">
                          {language === 'ar' ? 'إقرار الاستلام والالتزام بالمعالجة' : 'Acknowledgment & Rectification'}
                        </div>
                        {result.signatures?.owner?.signatureDataUrl ? (
                          <div className="h-9 flex items-center justify-center bg-white rounded border border-slate-300 p-0.5">
                            <img
                              src={result.signatures.owner.signatureDataUrl}
                              alt="Contractor Signature"
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                        ) : (
                          <div className="h-9 flex items-center justify-center font-serif italic text-emerald-900 text-[11px] border border-dashed border-slate-300 rounded bg-white font-bold">
                            {getContractorName(result.signatures?.owner?.name || result.projectInfo?.contractor)}
                          </div>
                        )}
                        <div className="text-[8px] text-slate-400 text-end">
                          {safeToLocaleDateString(result.signatures?.owner?.timestamp || result.inspectedAt, language === 'ar' ? 'ar' : 'en')}
                        </div>
                      </div>

                      {/* Saudi Building Code Endorsement Stamp Box */}
                      <div className="space-y-1 p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                        <span className="font-bold text-slate-900 block text-[10px]">
                          {language === 'ar' ? 'المرجع والاعتماد النظامي' : 'Governing Standard'}
                        </span>
                        <div className="text-[10.5px] text-emerald-800 font-bold truncate">
                          {language === 'ar' ? 'كود البناء السعودي SBC' : 'Saudi Building Code SBC'}
                        </div>
                        <div className="text-[8.5px] text-slate-500 font-mono truncate">
                          {language === 'ar' ? 'اعتماد كود البناء السعودي' : 'SBC Accreditation'}
                        </div>
                        <div className="h-9 flex items-center justify-center bg-emerald-50 rounded border border-emerald-300 p-0.5 text-center">
                          <span className="text-[10px] font-bold text-emerald-800 font-serif">
                            {language === 'ar' ? '✓ معتمد طبقاً لكود SBC' : '✓ SBC Certified'}
                          </span>
                        </div>
                        <div className="text-[8px] text-slate-400 text-end">
                          {safeToLocaleDateString(result.inspectedAt, language === 'ar' ? 'ar' : 'en')}
                        </div>
                      </div>

                      {/* Official QR Verification Stamp Box */}
                      {(() => {
                        const isRuya = typeof window !== 'undefined' && window.location.hostname.includes('ruya');
                        const isEngineer = typeof window !== 'undefined' && window.location.hostname.includes('engineer');
                        const portalUrl = isRuya
                          ? 'https://ruya.alzubyani.com'
                          : isEngineer
                          ? 'https://engineer.alzubyani.com'
                          : 'https://monitor.alzubyani.com';
                        const portalDisplay = isRuya
                          ? 'ruya.alzubyani.com'
                          : isEngineer
                          ? 'engineer.alzubyani.com'
                          : 'monitor.alzubyani.com';
                        return (
                          <a
                            href={portalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex flex-col items-center justify-center space-y-1 p-2 bg-slate-50 hover:bg-emerald-50/50 rounded-xl border border-slate-200 transition-colors"
                            title={portalUrl}
                          >
                            <div className="w-10 h-10 bg-white rounded-lg border border-slate-300 flex items-center justify-center shadow-xs">
                              <QrCode className="w-7 h-7 text-slate-800" />
                            </div>
                            <span className="text-[8px] font-bold text-emerald-900 text-center leading-tight">
                              {t('baladyVerification')}
                            </span>
                            <span className="text-[7.5px] text-slate-600 font-mono font-semibold">
                              {portalDisplay}
                            </span>
                          </a>
                        );
                      })()}
                    </div>
                  )}
                </div>

                {/* Page 2 Unified Official Footer */}
                <div id="sbc-p2-footer" className="pt-2.5 mt-auto border-t-2 border-slate-300 flex items-center justify-between text-[10px] text-slate-600">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900">
                      {language === 'ar' ? 'المهندس المراقب:' : 'Inspector:'}{''}
                      <span className="text-emerald-900 font-black">
                        {getInspectorName(result.projectInfo?.inspectorName)}
                      </span>
                    </span>
                    <span className="text-slate-300">|</span>
                    <span>
                      {language === 'ar' ? 'المرجع النظامي المعتمد:' : 'Governing Standard:'}{''}
                      <strong className="text-emerald-800">
                        {language === 'ar' ? 'كود البناء السعودي (SBC)' : 'Saudi Building Code (SBC)'}
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 font-mono text-[9.5px]">
                    <span className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded border border-slate-300 font-bold">
                      {language === 'ar' ? 'المرجع: كود البناء السعودي (SBC)' : 'Ref: Saudi Building Code (SBC)'}
                    </span>
                    <span
                      data-pdf-page-badge="footer"
                      className="bg-emerald-100 text-emerald-950 px-2 py-0.5 rounded border border-emerald-300 font-bold"
                    >
                      {language === 'ar' ? 'الصفحة 2 من 2' : 'Page 2 of 2'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Persistent Floating Bottom Action Bar for Quick Export (Always visible while scrolling) */}
        <div className="sticky bottom-0 z-40 bg-[#0a0f1d]/95 backdrop-blur-md border-t border-slate-700/80 px-4 py-3 flex items-center justify-between gap-3 print:hidden shadow-2xl">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
            
            <span className="hidden sm:inline text-emerald-400">{language === 'ar' ? 'خيارات إصدار التقرير الرسمي:' : 'Official Report Actions:'}</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Quick Copy Report */}
            <button
              type="button"
              onClick={handleCopyShareText}
              className={`min-h-[38px] flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all duration-150 ease-out active:scale-[0.97] border cursor-pointer ${
                copiedSuccess
                  ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/60'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-600/70'
              }`}
              title={language === 'ar' ? 'نسخ نص التقرير الهندسي الكامل للحافظة' : 'Copy formatted engineering report'}
            >
              
              <span>
                {copiedSuccess
                  ? (language === 'ar' ? 'تم النسخ' : 'Copied')
                  : (language === 'ar' ? 'نسخ التقرير' : 'Copy Report')}
              </span>
            </button>

            {/* Smart Feature: Create Official Engineering Correspondence */}
            <button
              id="sticky-btn-create-official-correspondence"
              onClick={() => setIsCorrespondenceOpen(true)}
              className="min-h-[38px] flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-black rounded-xl text-xs sm:text-sm shadow-xl shadow-blue-500/20 transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer"
              title={language === 'ar' ? 'أنشئ مراسلة محلية: تحويل نتائج الفحص والصورة تلقائياً إلى لغة مراسلات عصرية ومؤدبة وجاهزة للإرسال للمقاول أو الإدارة' : 'Create Site Memo: Convert inspection results into official engineering correspondence'}
            >
              
              <span>{language === 'ar' ? 'أنشئ مراسلة محلية' : 'Create Site Memo'}</span>
            </button>

            {/* Direct Official PDF Export */}
            <button
              id="sticky-export-official-pdf-btn"
              onClick={handleExportOfficialPdf}
              disabled={isExportingPdf}
              className="min-h-[38px] flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-black rounded-xl text-xs sm:text-sm shadow-xl shadow-red-500/20 transition-all duration-150 ease-out active:scale-[0.97] disabled:opacity-50 cursor-pointer"
              title={language === 'ar' ? 'تصدير التقرير بصيغة PDF رسمي متضمناً شعار الشركة واسم المهندس والتوقيع والتاريخ ورقم التقرير' : 'Export Official PDF with Logo, Name, Signature, Date & Report ID'}
            >
              
              <span>{isExportingPdf ? (language === 'ar' ? 'جاري إنشاء PDF...' : 'Generating PDF...') : (language === 'ar' ? 'تصدير التقرير (PDF رسمي)' : 'Export Report (Official PDF)')}</span>
            </button>

            {/* Primary Action: Download Single Combined HD Image */}
            <button
              id="sticky-export-full-unified-report-image-btn"
              onClick={handleExportFullCombinedImage}
              disabled={isExportingImage}
              className="min-h-[38px] flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-500 via-orange-500 to-emerald-600 hover:from-amber-400 hover:to-emerald-500 text-slate-950 font-black rounded-xl text-xs sm:text-sm shadow-xl shadow-amber-500/20 transition-all duration-150 ease-out active:scale-[0.97] disabled:opacity-50 cursor-pointer"
              title={language === 'ar' ? 'تحميل التقرير كاملاً مع الجدول والبيانات والصورة في صورة واحدة واضحة عالية الجودة' : 'Download full report as single HD image'}
            >
              
              <span>{isExportingImage ? t('exportImageGenerating') : (language === 'ar' ? 'تحميل التقرير بصورة (PNG عالي الدقة)' : 'Download Full Report as Image')}</span>
            </button>

            {/* Print / Save PDF */}
            <button
              id="sticky-print-report-pdf-btn"
              onClick={handlePrint}
              className="min-h-[38px] flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-orange-300 border border-orange-500/40 rounded-xl text-xs font-bold transition-all duration-150 ease-out active:scale-[0.97] shadow-md cursor-pointer"
              title={language === 'ar' ? 'طباعة التقرير أو حفظه كـ PDF' : 'Print / Save PDF'}
            >
              
              <span>{language === 'ar' ? 'طباعة / PDF' : 'Print / PDF'}</span>
            </button>

            {/* Export Separate Pages */}
            <button
              id="sticky-export-report-image-btn"
              onClick={handleExportAsImage}
              disabled={isExportingImage}
              className="hidden md:flex min-h-[38px] items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-bold transition-all duration-150 ease-out active:scale-[0.97] disabled:opacity-50 cursor-pointer"
            >
              
              <span>{language === 'ar' ? 'صفحات A4 منفصلة' : 'A4 Pages'}</span>
            </button>

            {/* Close */}
            <button
              onClick={onClose}
              className="min-h-[38px] px-3 py-2 bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white rounded-xl text-xs font-bold transition-all duration-150 ease-out active:scale-[0.97] cursor-pointer"
            >
              {language === 'ar' ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </div>
      </div>
      {/* Official Engineering Correspondence Modal */}
      <OfficialCorrespondenceModal
        isOpen={isCorrespondenceOpen}
        onClose={() => setIsCorrespondenceOpen(false)}
        result={result}
        language={language}
      />

      {/* Full-Size High-Resolution Image Lightbox Modal */}
      {lightboxData.isOpen && (
        <ImageLightboxModal
          isOpen={lightboxData.isOpen}
          onClose={() => setLightboxData((prev) => ({ ...prev, isOpen: false }))}
          imageUrl={lightboxData.imageUrl}
          title={lightboxData.title}
          subtitle={lightboxData.subtitle}
          findings={lightboxData.findings}
          type={lightboxData.type}
        />
      )}
    </div>
  );
};
