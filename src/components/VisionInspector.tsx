import React, { useState, useRef, useEffect } from 'react';

import {
  InspectionResult,
  SeverityLevel,
  Finding,
  SampleCase,
  StructuralElementType,
  MeasurementItem,
  CalibrationScale,
  TripleSignatures,
  BlueprintComparisonResult,
  FavoriteClauseItem,
  FavoriteObservationItem,
  SavedInspectionRecord,
  SBCFullClause,
  ProjectFile,
  RectificationFollowUpItem,
  DrawingAnnotation,
  LevelPlumbTool,
  NasaSpaceData,
  SiteMapData,
  DailySiteReport,
  InspectionChecklistItem,
  BlueprintDeviationPin,
  EngineerReviewStatus,
} from '../types';
import { getSampleCases } from '../data/sampleCases';
import { DEMO_SITE_PHOTOS } from '../data/demoAssets';
import {
  INITIAL_INSPECTIONS,
  loadDailyReports,
  saveDailyReports,
  resetAllDemoData,
  getChecklistTemplate,
  buildDemoSbcFallbackInspection,
} from '../services/platformStore';
import { getSBCFullClause, SBC_MASTER_CLAUSES, enrichInspectionResultWithAccuracyStandards, calculateComplianceScoreAndEquation } from '../data/sbcKnowledge';
import { INITIAL_PROJECT_FILES } from '../data/projectsData';
import { MeasurementToolOverlay } from './MeasurementToolOverlay';
import { SBCClauseModal } from './SBCClauseModal';
import { BlueprintComparisonModal } from './BlueprintComparisonModal';
import { NasaSpaceDataModal } from './NasaSpaceDataModal';
import { DigitalSignaturePad } from './DigitalSignaturePad';
import { FavoritesDrawer } from './FavoritesDrawer';
import { InspectionHistoryModal } from './InspectionHistoryModal';
import { ProjectFilesManager } from './ProjectFilesManager';
import { RectificationLogModal } from './RectificationLogModal';
import { ProjectsSidebar } from './ProjectsSidebar';
import { EngineeringDashboard } from './EngineeringDashboard';
import { DailyReportsModal } from './DailyReportsModal';
import { ArchitecturalHero } from './ArchitecturalHero';
import { EngineeringFeaturesModal } from './EngineeringFeaturesModal';
import { BlueprintDropdownPicker } from './BlueprintDropdownPicker';
import { UploadBlueprintModal } from './UploadBlueprintModal';
import { SiteMapSatelliteModal } from './SiteMapSatelliteModal';
import { AccessPermissionsModal } from './AccessPermissionsModal';
import { ImageToTextModal } from './ImageToTextModal';
import { SmartEngineeringAssistantModal } from './SmartEngineeringAssistantModal';
import { VoiceNotesModal } from './VoiceNotesModal';
import { EngineeringSearchModal } from './EngineeringSearchModal';
import { DefectMapPinModal } from './DefectMapPinModal';
import { SurveyHandoffModal } from './SurveyHandoffModal';
import { InspectionStatusIndicator, InspectionStatusType } from './InspectionStatusIndicator';
import { LibraryBlueprintItem, SiteMapMarker } from '../types';
import { useI18n } from '../i18n';
import { sanitizeObjectToArabic } from '../utils/arabicSanitizer';
import { latLngToUtmGridReference } from '../services/mapService';
import { SurveyHandoffPayload } from '../utils/exportUtils';
import { OfficialCorrespondenceModal } from './OfficialCorrespondenceModal';
import { safeTodayDateString, safeToISOString, parseSafeDate } from '../utils/dateUtils';
import {
  saveAllInspectionRecords,
  loadAllInspectionRecords,
  saveAllProjectFiles,
  loadAllProjectFiles,
  safeLocalStorageSet,
} from '../services/largeStorage';
import { syncInspectionRecordsToBridge } from '../bridge/inspectorBridge';
import { prepareMediaForGeminiVision } from '../utils/imageOptimizer';
import { getLibraryBlueprintById } from '../services/blueprintLibraryStorage';
import { inspectSiteImageDirect, compareBlueprintDirect } from '../services/geminiBrowserEngine';
import {
  AiProviderPreference,
  AiProviderStatus,
  OpenAIConnectionTestResult,
  getSavedAiProvider,
  subscribeAiProviderChange,
  fetchAiProviderStatus,
  testOpenAIConnection,
} from '../services/aiProviderPreference';
import {
  getFriendlyServerAiErrorMessage,
  formatEngineeringNotesViaServer,
  GeminiClientError,
} from '../services/geminiDirectClient';

interface VisionInspectorProps {
  onReportGenerated: (result: InspectionResult) => void;
  activeResult: InspectionResult | null;
  setActiveResult: (result: InspectionResult | null) => void;
  onOpenReportModal: () => void;
  isProjectsSidebarOpen?: boolean;
  setIsProjectsSidebarOpen?: (open: boolean) => void;
  onOpenFeaturesModal?: () => void;
  selectedLibraryBlueprint?: LibraryBlueprintItem | null;
  onSelectLibraryBlueprint?: (item: LibraryBlueprintItem | null) => void;
  onNavigateToLibrary?: () => void;
  onNavigateToSbc?: (query?: string) => void;
  pendingNcrPrefill?: Partial<RectificationFollowUpItem> | null;
  onClearPendingNcrPrefill?: () => void;
  onProjectsUpdated?: (projects: ProjectFile[]) => void;
}

export const VisionInspector: React.FC<VisionInspectorProps> = ({
  onReportGenerated,
  activeResult,
  setActiveResult,
  onOpenReportModal,
  isProjectsSidebarOpen,
  setIsProjectsSidebarOpen,
  onOpenFeaturesModal,
  selectedLibraryBlueprint,
  onSelectLibraryBlueprint,
  onNavigateToLibrary,
  onNavigateToSbc,
  pendingNcrPrefill,
  onClearPendingNcrPrefill,
  onProjectsUpdated,
}) => {
  const { language, dir, t } = useI18n();
  const isRuya = typeof window !== 'undefined' && window.location.hostname.includes('ruya');
  const [localSidebarOpen, setLocalSidebarOpen] = useState<boolean>(false);
  const [sidebarInitialTab, setSidebarInitialTab] = useState<'projects' | 'history' | 'create' | 'standards'>('projects');
  const [localFeaturesModalOpen, setLocalFeaturesModalOpen] = useState<boolean>(false);
  // 5 Essential Features & Access Permissions State (Engineering Site Inspector Only)
  const [isAccessModalOpen, setIsAccessModalOpen] = useState<boolean>(false);
  const [isImageToTextModalOpen, setIsImageToTextModalOpen] = useState<boolean>(false);
  const [isAssistantModalOpen, setIsAssistantModalOpen] = useState<boolean>(false);
  const [isVoiceNotesModalOpen, setIsVoiceNotesModalOpen] = useState<boolean>(false);
  const [isEngineeringSearchModalOpen, setIsEngineeringSearchModalOpen] = useState<boolean>(false);
  const [mapPinModalOpen, setMapPinModalOpen] = useState<boolean>(false);
  const [selectedMapPinFinding, setSelectedMapPinFinding] = useState<Finding | null>(null);
  const [currentBlueprintItem, setCurrentBlueprintItem] = useState<LibraryBlueprintItem | null>(
    selectedLibraryBlueprint || null
  );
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

  const inspectionInFlightRef = useRef<boolean>(false);
  const blueprintCompareInFlightRef = useRef<boolean>(false);
  const connectionTestInFlightRef = useRef<boolean>(false);
  const lastQuotaErrorAtRef = useRef<number>(0);

  const handleTestOpenAIConnection = async () => {
    if (isTestingOpenAI || connectionTestInFlightRef.current) return;
    connectionTestInFlightRef.current = true;
    setIsTestingOpenAI(true);
    setOpenAITestResult(null);
    try {
      const result = await testOpenAIConnection(language);
      setOpenAITestResult(result);
      if (result.ok) {
        fetchAiProviderStatus(true).then((s) => setAiProviderStatus(s));
      }
    } finally {
      connectionTestInFlightRef.current = false;
      setIsTestingOpenAI(false);
    }
  };

  // Status Indicator & Progress State
  const [inspectionStatus, setInspectionStatus] = useState<InspectionStatusType>(() => {
    return activeResult ? 'completed' : 'idle';
  });
  const [inspectionProgressStep, setInspectionProgressStep] = useState<number>(activeResult ? 4 : 1);
  const [inspectionCompletedAt, setInspectionCompletedAt] = useState<string | null>(() => {
    if (activeResult?.inspectedAt) {
      try {
        return new Date(activeResult.inspectedAt).toLocaleTimeString(language === 'ar' ? 'ar-SA' : 'en-US', { hour: '2-digit', minute: '2-digit' });
      } catch {
        return null;
      }
    }
    return null;
  });
  const [inspectionError, setInspectionError] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [isFormattingNotes, setIsFormattingNotes] = useState<boolean>(false);
  const [notesFormatError, setNotesFormatError] = useState<string | null>(null);
  const [copiedBrief, setCopiedBrief] = useState<boolean>(false);
  const quickBlueprintInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (selectedLibraryBlueprint) {
      setCurrentBlueprintItem(selectedLibraryBlueprint);
    }
  }, [selectedLibraryBlueprint]);

  const handleSelectBlueprintFromDropdown = async (item: LibraryBlueprintItem) => {
    let resolvedItem = item;
    if ((!item.fileDataUrl || item.fileDataUrl.length < 50) && item.id) {
      try {
        const fullItem = await getLibraryBlueprintById(item.id);
        if (fullItem && fullItem.fileDataUrl) {
          resolvedItem = fullItem;
        }
      } catch (err) {
        console.warn('Could not load full blueprint payload from IndexedDB:', err);
      }
    }
    setCurrentBlueprintItem(resolvedItem);
    if (onSelectLibraryBlueprint) {
      onSelectLibraryBlueprint(resolvedItem);
    }
  };

  const handleQuickBlueprintUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const quickItem: LibraryBlueprintItem = {
        id: `quick-bp-${Date.now()}`,
        folderId: 'quick',
        name: file.name.replace(/\.[^/.]+$/, '') || (language === 'ar' ? 'مخطط مرفق للمقارنة' : 'Attached Comparison Blueprint'),
        blueprintType: 'structural',
        blueprintTypeLabel: language === 'ar' ? 'مخطط مرفق' : 'Attached Blueprint',
        classificationMethod: 'manual',
        sheetCode: language === 'ar' ? 'مرفق مباشر' : 'Direct Upload',
        fileType: file.type === 'application/pdf' ? 'pdf' : 'image',
        fileDataUrl: dataUrl,
        thumbnailUrl: file.type.startsWith('image/') ? dataUrl : undefined,
        fileSize: file.size,
        fileName: file.name,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setCurrentBlueprintItem(quickItem);
      if (onSelectLibraryBlueprint) {
        onSelectLibraryBlueprint(quickItem);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };
  const sidebarOpen = isProjectsSidebarOpen !== undefined ? isProjectsSidebarOpen : localSidebarOpen;
  const setSidebarOpen = setIsProjectsSidebarOpen || setLocalSidebarOpen;

  const handleStartInspection = () => {
    const el = document.getElementById('inspection-workspace');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const currentSampleCases = getSampleCases(language);

  // Core Inspection State
  const [selectedImage, setSelectedImage] = useState<string | null>(currentSampleCases[0]?.imageUrl || null);
  const [selectedMimeType, setSelectedMimeType] = useState<string>('image/jpeg');
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [showBoundingBoxes, setShowBoundingBoxes] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [severityFilter, setSeverityFilter] = useState<'all' | SeverityLevel>('all');
  const [findingsViewMode, setFindingsViewMode] = useState<'table' | 'cards'>('table');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [targetElementType, setTargetElementType] = useState<StructuralElementType>('columns');
  const [cameraError, setCameraError] = useState<string | null>(null);

  // New Official Engineering Tools Modal & Overlay States
  const [isCorrespondenceModalOpen, setIsCorrespondenceModalOpen] = useState<boolean>(false);
  const [isMeasurementActive, setIsMeasurementActive] = useState<boolean>(false);
  const [isSbcModalOpen, setIsSbcModalOpen] = useState<boolean>(false);
  const [selectedSbcClause, setSelectedSbcClause] = useState<SBCFullClause | null>(null);
  const [isBlueprintModalOpen, setIsBlueprintModalOpen] = useState<boolean>(false);
  const [isBlueprintLoading, setIsBlueprintLoading] = useState<boolean>(false);
  const [isSignaturesModalOpen, setIsSignaturesModalOpen] = useState<boolean>(false);
  const [isFavoritesDrawerOpen, setIsFavoritesDrawerOpen] = useState<boolean>(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState<boolean>(false);
  const [isNasaModalOpen, setIsNasaModalOpen] = useState<boolean>(false);
  const [isSiteMapModalOpen, setIsSiteMapModalOpen] = useState<boolean>(false);
  const [savedSiteMapData, setSavedSiteMapData] = useState<SiteMapData | null>(null);
  const [isUploadBlueprintModalOpen, setIsUploadBlueprintModalOpen] = useState<boolean>(false);
  const [isProjectDetailsExpanded, setIsProjectDetailsExpanded] = useState<boolean>(true);
  const [copiedFindingId, setCopiedFindingId] = useState<string | null>(null);

  // Project Files & Rectification Follow-up Log & Daily Reports States
  const [isProjectsModalOpen, setIsProjectsModalOpen] = useState<boolean>(false);
  const [isRectificationModalOpen, setIsRectificationModalOpen] = useState<boolean>(false);
  const [ncrScopeMode, setNcrScopeMode] = useState<'active' | 'all'>('all');
  const [isDailyReportsOpen, setIsDailyReportsOpen] = useState<boolean>(false);
  const [dailyReports, setDailyReports] = useState<DailySiteReport[]>(() => loadDailyReports());
  const [siteLatitude, setSiteLatitude] = useState<number>(24.5532);
  const [siteLongitude, setSiteLongitude] = useState<number>(39.7051);
  const [siteGpsAccuracy, setSiteGpsAccuracy] = useState<number | undefined>(undefined);
  const [siteCapturedAt, setSiteCapturedAt] = useState<string>(() => new Date().toISOString());
  const [surveyHandoffPayload, setSurveyHandoffPayload] = useState<SurveyHandoffPayload | null>(null);
  const [reviewGateNotice, setReviewGateNotice] = useState<string | null>(null);
  const currentGridReference = latLngToUtmGridReference(siteLatitude, siteLongitude);
  const [inspectionChecklist, setInspectionChecklist] = useState<InspectionChecklistItem[]>(() =>
    getChecklistTemplate('columns', language)
  );
  const [isChecklistOpen, setIsChecklistOpen] = useState<boolean>(true);
  const [activeProjectId, setActiveProjectId] = useState<string>('proj-madinah-airport');
  const [projectFiles, setProjectFiles] = useState<ProjectFile[]>(() => {
    try {
      const saved = localStorage.getItem('sbc_projects_dossiers');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((p) => ({
            ...p,
            createdAt: p.createdAt ? safeToISOString(p.createdAt).split('T')[0] : safeTodayDateString(),
            lastUpdated: p.lastUpdated ? safeToISOString(p.lastUpdated).split('T')[0] : safeTodayDateString(),
            rectificationLog: Array.isArray(p.rectificationLog)
              ? p.rectificationLog.map((r: any) => ({
                  ...r,
                  createdAt: r.createdAt ? safeToISOString(r.createdAt).split('T')[0] : safeTodayDateString(),
                  verifiedAtDate: r.verifiedAtDate ? safeToISOString(r.verifiedAtDate).split('T')[0] : undefined,
                }))
              : [],
          }));
        }
      }
      return INITIAL_PROJECT_FILES;
    } catch {
      return INITIAL_PROJECT_FILES;
    }
  });

  // Quick Sample Cases Bar Visibility State (Default hidden as requested: مخفي افتراضياً)
  const [showQuickCases, setShowQuickCases] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('sbc_show_quick_cases');
      return saved === 'true'; // Default is false (مخفي افتراضياً)
    } catch {
      return false;
    }
  });

  const toggleQuickCases = () => {
    setShowQuickCases((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sbc_show_quick_cases', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // On-image Drawing Annotations and Spirit Level / Plumb Tools
  const [drawingAnnotations, setDrawingAnnotations] = useState<DrawingAnnotation[]>([]);
  const [levelPlumbTools, setLevelPlumbTools] = useState<LevelPlumbTool[]>([]);

  // Container and image dimensions for precise measurement coordinate mapping
  const [imageDimensions, setImageDimensions] = useState<{
    imageWidth: number;
    imageHeight: number;
    containerWidth: number;
    containerHeight: number;
  }>({
    imageWidth: 1280,
    imageHeight: 720,
    containerWidth: 800,
    containerHeight: 480,
  });

  // LocalStorage Persistence for Favorites & Inspection History
  const [favoriteClauses, setFavoriteClauses] = useState<FavoriteClauseItem[]>(() => {
    try {
      const saved = localStorage.getItem('sbc_inspector_fav_clauses');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((c) => ({
            ...c,
            savedAt: c.savedAt ? safeToISOString(c.savedAt).split('T')[0] : safeTodayDateString(),
          }));
        }
      }
      return [
        {
          id: 'fav-c-1',
          code: 'SBC 304',
          clauseNumber: '20.6.1.3',
          titleAr: 'الحد الأدنى للغطاء الخرساني لحديد التسليح (Concrete Cover)',
          titleEn: 'Minimum Concrete Cover for Rebar',
          officialTextAr: 'يجب ألا يقل الغطاء الخرساني عن 40 ملم للأعمدة والكمرات و75 ملم للأساسات المصبوبة على التربة.',
          officialTextEn: 'Specified concrete cover shall be at least 40 mm for columns/beams and 75 mm for earth-cast footings.',
          category: 'الخرسانة المسلحة',
          savedAt: safeTodayDateString(),
        },
        {
          id: 'fav-c-2',
          code: 'SBC 304',
          clauseNumber: '25.7.2',
          titleAr: 'تباعد وأربطة كانات الأعمدة الخرسانية (Ties Spacing)',
          titleEn: 'Column Ties & Lateral Support Spacing',
          officialTextAr: 'الحد الأقصى للتباعد بين الكانات يجب ألا يتجاوز 16 ضعف قطر السيخ الطولي أو 150 ملم في مناطق التكثيف.',
          officialTextEn: 'Maximum tie spacing shall not exceed 16 rebar diameters or 150 mm in critical confinement zones.',
          category: 'الخرسانة المسلحة',
          savedAt: safeTodayDateString(),
        }
      ];
    } catch {
      return [];
    }
  });

  const [favoriteObservations, setFavoriteObservations] = useState<FavoriteObservationItem[]>(() => {
    try {
      const saved = localStorage.getItem('sbc_inspector_fav_obs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((o) => ({
            ...o,
            savedAt: o.savedAt ? safeToISOString(o.savedAt).split('T')[0] : safeTodayDateString(),
          }));
        }
      }
      return [
        {
          id: 'fav-o-1',
          title: 'نقص في الغطاء الخرساني الواقي وظهور حديد التسليح',
          severity: 'critical',
          sbcClauseRef: 'SBC 304 - 20.6.1.3',
          recommendedMethod: 'تركيب بسكويت خرساني معتمد 40 ملم وتطبيق مونة بوليمرية R4',
          savedAt: safeTodayDateString(),
        },
        {
          id: 'fav-o-2',
          title: 'تباعد زائد في كانات الأعمدة وغياب التكثيف عند الوصلات',
          severity: 'critical',
          sbcClauseRef: 'SBC 304 - 25.7.2',
          recommendedMethod: 'إعادة توزيع الكانات بمسافات 100 ملم في الثلثين العلوي والسفلي للعمود',
          savedAt: safeTodayDateString(),
        }
      ];
    } catch {
      return [];
    }
  });

  const [historyRecords, setHistoryRecords] = useState<SavedInspectionRecord[]>(() => {
    try {
      const saved = localStorage.getItem('sbc_inspector_history');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((rec) => ({
            ...rec,
            timestamp: safeToISOString(rec.timestamp),
            dateFormatted: rec.dateFormatted ? safeToISOString(rec.dateFormatted) : safeToISOString(rec.timestamp),
            result: rec.result
              ? {
                  ...rec.result,
                  inspectedAt: safeToISOString(rec.result.inspectedAt || rec.timestamp),
                  signatures: rec.result.signatures
                    ? {
                        inspector: {
                          ...rec.result.signatures.inspector,
                          timestamp: safeToISOString(rec.result.signatures.inspector?.timestamp || rec.result.inspectedAt).split('T')[0],
                        },
                        consultant: {
                          ...rec.result.signatures.consultant,
                          timestamp: safeToISOString(rec.result.signatures.consultant?.timestamp || rec.result.inspectedAt).split('T')[0],
                        },
                        owner: {
                          ...rec.result.signatures.owner,
                          timestamp: safeToISOString(rec.result.signatures.owner?.timestamp || rec.result.inspectedAt).split('T')[0],
                        },
                      }
                    : undefined,
                }
              : rec.result,
          }));
        }
      }
      return INITIAL_INSPECTIONS;
    } catch {
      return INITIAL_INSPECTIONS;
    }
  });

  // Async synchronization with high-capacity IndexedDB Data Vault
  useEffect(() => {
    let isMounted = true;
    loadAllInspectionRecords()
      .then((records) => {
        if (isMounted && records && records.length > 0) {
          setHistoryRecords(records);
        }
      })
      .catch((err) => console.warn('DataVault history load notice:', err));

    loadAllProjectFiles()
      .then((projects) => {
        if (isMounted && projects && projects.length > 0) {
          setProjectFiles(projects);
        }
      })
      .catch((err) => console.warn('DataVault projects load notice:', err));

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    safeLocalStorageSet('sbc_inspector_fav_clauses', JSON.stringify(favoriteClauses));
  }, [favoriteClauses]);

  useEffect(() => {
    safeLocalStorageSet('sbc_inspector_fav_obs', JSON.stringify(favoriteObservations));
  }, [favoriteObservations]);

  useEffect(() => {
    saveAllInspectionRecords(historyRecords).catch((e) => {
      console.warn('DataVault history save notice:', e);
    });
  }, [historyRecords]);

  // Shared-table bridge (additive, fire-and-forget): after the local
  // save above, mirror the same records into the shared "tasks"
  // collection. The bridge never blocks or breaks this flow.
  useEffect(() => {
    void syncInspectionRecordsToBridge(historyRecords);
  }, [historyRecords]);

  useEffect(() => {
    saveAllProjectFiles(projectFiles).catch((e) => {
      console.warn('DataVault projects save notice:', e);
    });
    if (onProjectsUpdated) {
      onProjectsUpdated(projectFiles);
    }
  }, [projectFiles, onProjectsUpdated]);

  useEffect(() => {
    saveDailyReports(dailyReports);
  }, [dailyReports]);

  useEffect(() => {
    setInspectionChecklist((prev) => {
      const template = getChecklistTemplate(targetElementType, language);
      const prevMap = new Map(prev.map((item) => [item.id, item.status]));
      return template.map((item) => ({
        ...item,
        status: prevMap.get(item.id) || item.status,
      }));
    });
  }, [targetElementType, language]);

  useEffect(() => {
    if (pendingNcrPrefill) {
      setNcrScopeMode('active');
      setIsRectificationModalOpen(true);
    }
  }, [pendingNcrPrefill]);

  // Field Inspector Site Notes & Observations State (empty by default so no unrelated bias is injected into AI inspection)
  const [inspectorNotes, setInspectorNotes] = useState<string>('');

  // Field Inspector Notes Visibility Toggle (Hidden by default to keep UI clean, preserved in background)
  const [showInspectorNotes, setShowInspectorNotes] = useState<boolean>(false);

  const handleApplyTextToNotes = (newText: string) => {
    setInspectorNotes((prev) => {
      if (!prev || prev.trim() === '') return newText;
      return `${prev}\n\n${newText}`;
    });
    setNotesFormatError(null);
    setShowInspectorNotes(true);
  };

  const handleFormatInspectorNotes = async () => {
    if (!inspectorNotes.trim() || isFormattingNotes) return;
    setIsFormattingNotes(true);
    setNotesFormatError(null);
    try {
      const formatted = await formatEngineeringNotesViaServer({
        rawTranscription: inspectorNotes,
        projectContext: {
          projectName: `${projectName}${location ? ` — ${location}` : ''}`,
          element: targetElementType,
        },
        language,
      });
      if (formatted.reportReadyText || formatted.formalSummary) {
        setInspectorNotes(formatted.reportReadyText || formatted.formalSummary);
      }
    } catch (err: any) {
      setNotesFormatError(
        err instanceof GeminiClientError
          ? err.message
          : getFriendlyServerAiErrorMessage({
              serverMessage: err?.message,
              language,
            })
      );
    } finally {
      setIsFormattingNotes(false);
    }
  };

  // Helper to save defect map location
  const handleSaveFindingLocation = (
    findingId: string,
    locationData: NonNullable<Finding['mapLocation']>
  ) => {
    if (!activeResult) return;
    const enrichedLocation: NonNullable<Finding['mapLocation']> = {
      ...locationData,
      gridReference:
        locationData.gridReference ||
        latLngToUtmGridReference(
          locationData.latitude ?? siteLatitude,
          locationData.longitude ?? siteLongitude
        ),
      capturedAt: locationData.capturedAt || new Date().toISOString(),
      projectName: locationData.projectName || activeResult.projectInfo?.projectName || projectName,
      elementCategory: locationData.elementCategory || activeResult.summary?.elementCategory,
    };

    const updatedFindings = activeResult.findings.map((f) => {
      if (f.id === findingId) {
        return {
          ...f,
          mapLocation: enrichedLocation,
        };
      }
      return f;
    });

    const updatedResult: InspectionResult = {
      ...activeResult,
      findings: updatedFindings,
    };
    setActiveResult(updatedResult);
    onReportGenerated(updatedResult);
  };

  // Top Action Bar Compact Mode (Default: Compact with small icons/slim bar, expands on hover/click or toggle button)
  const [isTopBarCompact, setIsTopBarCompact] = useState<boolean>(true);

  // Defect Category Bar Visibility Toggle (Default: Hidden per user request, expandable on demand)
  const [showCategoryFilterBar, setShowCategoryFilterBar] = useState<boolean>(false);

  // Finding Add / Edit Modal State
  const [isFindingModalOpen, setIsFindingModalOpen] = useState<boolean>(false);
  const [editingFindingId, setEditingFindingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState<string>('');
  const [formSeverity, setFormSeverity] = useState<SeverityLevel>('critical');
  const [formSbcRef, setFormSbcRef] = useState<string>('SBC 304 - بند 20.6.1.3');
  const [formSbcTitle, setFormSbcTitle] = useState<string>('كود المنشآت الخرسانية');
  const [formEvidence, setFormEvidence] = useState<string>('');
  const [formRisk, setFormRisk] = useState<string>('');
  const [formRectMethod, setFormRectMethod] = useState<string>('');
  const [formRectMaterials, setFormRectMaterials] = useState<string>('مونة بوليمرية R4, دهان إيبوكسي زنكي');
  const [formRectSteps, setFormRectSteps] = useState<string>('تنظيف حديد التسليح من الصدأ\nتطبيق مادة رابطة إيبوكسية\nصب المونة غير المنكمشة');
  
  // Mandatory Accuracy Standard Form States
  const [formMeasuredValue, setFormMeasuredValue] = useState<string>('');
  const [formLimitValue, setFormLimitValue] = useState<string>('');
  const [formVarianceText, setFormVarianceText] = useState<string>('');
  const [formMeasurementSource, setFormMeasurementSource] = useState<string>('');
  const [formClauseNumber, setFormClauseNumber] = useState<string>('');
  const [formIsMandatory, setFormIsMandatory] = useState<boolean>(true);
  const [formFullClauseText, setFormFullClauseText] = useState<string>('');
  const [formTolerancesText, setFormTolerancesText] = useState<string>('');

  // Editable Project Info - Dynamic defaults according to language
  const [projectName, setProjectName] = useState<string>(
    language === 'ar' ? 'مطار الأمير محمد بن عبدالعزيز الدولي' : 'Prince Mohammad Bin Abdulaziz International Airport'
  );
  const [companyOrEntity, setCompanyOrEntity] = useState<string>(
    language === 'ar' ? 'إدارة المشاريع الإنشائية' : 'Construction Projects Directorate'
  );
  const [location, setLocation] = useState<string>(
    language === 'ar' ? 'المدينة المنورة' : 'Madinah'
  );
  const [contractor, setContractor] = useState<string>('');
  const [consultant, setConsultant] = useState<string>('');
  const [inspectorName, setInspectorName] = useState<string>(
    language === 'ar' ? 'م. أحمد هليل الذبياني — مهندس مراقب' : 'Eng. Ahmed Hulaiel Al-Dubyane — Supervising Engineer'
  );
  const [permitNumber, setPermitNumber] = useState<string>('BLD-2026-98442');
  const [isLocatingGps, setIsLocatingGps] = useState<boolean>(false);

  const handleGetGpsLocation = () => {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError(
        language === 'ar'
          ? 'خاصية تحديد الموقع الجغرافي غير مدعومة في متصفحك أو جهازك. يمكنك إدخال الموقع يدوياً.'
          : 'Geolocation is not supported by your browser. Please enter the location manually.'
      );
      return;
    }
    setIsLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 1000000) / 1000000;
        const lng = Math.round(pos.coords.longitude * 1000000) / 1000000;
        const accuracy =
          typeof pos.coords.accuracy === 'number' && Number.isFinite(pos.coords.accuracy)
            ? Math.round(pos.coords.accuracy * 10) / 10
            : undefined;
        const captured = new Date().toISOString();
        const gridRef = latLngToUtmGridReference(lat, lng);
        setSiteLatitude(lat);
        setSiteLongitude(lng);
        setSiteGpsAccuracy(accuracy);
        setSiteCapturedAt(captured);
        const autoLoc = language === 'ar'
          ? `الموقع الميداني الحالي [${lat.toFixed(5)}°N, ${lng.toFixed(5)}°E]`
          : `Current Site Location [${lat.toFixed(5)}°N, ${lng.toFixed(5)}°E]`;
        setLocation(autoLoc);
        if (activeResult) {
          const syncedResult: InspectionResult = {
            ...activeResult,
            latitude: lat,
            longitude: lng,
            gpsAccuracyMeters: accuracy,
            gridReference: gridRef,
            capturedAt: captured,
            locationName: autoLoc,
          };
          setActiveResult(syncedResult);
          onReportGenerated(syncedResult);
        }
        setGpsError(null);
        setIsLocatingGps(false);
      },
      (err) => {
        console.warn('GPS location error:', err);
        setIsLocatingGps(false);
        setGpsError(
          language === 'ar'
            ? 'تعذر قراءة إحداثيات GPS تلقائياً. يرجى السماح بالوصول للموقع أو إدخال العنوان يدوياً.'
            : 'Unable to read GPS coordinates automatically. Allow location permission or enter location manually.'
        );
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Active Project Reference & Methods
  const activeProject = projectFiles.find((p) => p.id === activeProjectId) || projectFiles[0];

  const handleSelectProject = (proj: ProjectFile) => {
    setActiveProjectId(proj.id);
    setProjectName(proj.name);
    setCompanyOrEntity(proj.owner || proj.companyOrEntity || 'إدارة المشاريع الإنشائية');
    setLocation(proj.location);
    setContractor(proj.contractor || '');
    setConsultant(proj.consultant || '');
    setInspectorName(proj.inspectorName || (language === 'ar' ? 'م. أحمد هليل الذبياني — مهندس مراقب' : 'Eng. Ahmed Hulaiel Al-Dubyane — Supervising Engineer'));
    setPermitNumber(proj.permitNumber);
    if (typeof proj.latitude === 'number') setSiteLatitude(proj.latitude);
    if (typeof proj.longitude === 'number') setSiteLongitude(proj.longitude);
  };

  const handleResetDemoData = async () => {
    const restored = await resetAllDemoData();
    setProjectFiles(restored.projects);
    setHistoryRecords(restored.inspections);
    setDailyReports(restored.dailyReports);
    if (restored.projects[0]) {
      handleSelectProject(restored.projects[0]);
    }
    setActiveResult(null);
    setSavedSiteMapData(null);
    setInspectionError(null);
    setInspectionStatus('idle');
  };

  const handleCreateProject = (newProj: ProjectFile) => {
    const updated = [newProj, ...projectFiles];
    setProjectFiles(updated);
    saveAllProjectFiles(updated).catch((e) => console.warn('Project save notice:', e));
    handleSelectProject(newProj);
  };

  const handleUpdateProject = (updatedProj: ProjectFile) => {
    const updated = projectFiles.map((p) => (p.id === updatedProj.id ? updatedProj : p));
    setProjectFiles(updated);
    saveAllProjectFiles(updated).catch((e) => console.warn('Project update notice:', e));
    if (activeProjectId === updatedProj.id) {
      setProjectName(updatedProj.name);
      setContractor(updatedProj.contractor);
      setConsultant(updatedProj.consultant);
      setLocation(updatedProj.location);
      setPermitNumber(updatedProj.permitNumber);
      if (typeof updatedProj.latitude === 'number') setSiteLatitude(updatedProj.latitude);
      if (typeof updatedProj.longitude === 'number') setSiteLongitude(updatedProj.longitude);
    }
  };

  const handleDeleteProject = (projId: string) => {
    const updated = projectFiles.filter((p) => p.id !== projId);
    setProjectFiles(updated);
    saveAllProjectFiles(updated).catch((e) => console.warn('Project delete notice:', e));
    if (activeProjectId === projId && updated.length > 0) {
      handleSelectProject(updated[0]);
    }
  };

  const handleRecallReport = (record: SavedInspectionRecord) => {
    const targetRes = record.result || record.fullResult;
    if (targetRes) {
      setActiveResult(targetRes);
      if (targetRes.checklist) setInspectionChecklist(targetRes.checklist);
    }
    if (record.imageUrl || record.thumbnailUrl || targetRes?.annotatedImageUrl || targetRes?.imageUrl) {
      setSelectedImage(record.imageUrl || record.thumbnailUrl || targetRes?.annotatedImageUrl || targetRes?.imageUrl || '');
    }
    if (targetRes?.projectInfo) {
      setProjectName(targetRes.projectInfo.projectName);
      setContractor(targetRes.projectInfo.contractor || '');
      setConsultant(targetRes.projectInfo.consultant || '');
      setLocation(targetRes.projectInfo.location || '');
      setInspectorName(targetRes.projectInfo.inspectorName || 'م. أحمد هليل الذبياني');
      setPermitNumber(targetRes.projectInfo.permitNumber || 'BLD-2026-98442');
    }
    if (record.projectId) {
      setActiveProjectId(record.projectId);
    }
    setSidebarOpen(false);
    if (targetRes) {
      onOpenReportModal();
    }
  };

  // Rectification Log handlers (support single-project or cross-project editing/deleting)
  const handleUpdateRectificationItem = (item: RectificationFollowUpItem) => {
    const targetPid = item.projectId || activeProject?.id;
    if (!targetPid) return;
    setProjectFiles((prev) =>
      prev.map((proj) => {
        if (proj.id !== targetPid) return proj;
        const currentLog = proj.rectificationLog || [];
        const updatedLog = currentLog.map((r) => (r.id === item.id ? item : r));
        return { ...proj, rectificationLog: updatedLog, lastUpdated: safeTodayDateString() };
      })
    );
  };

  const handleAddNewRectificationItem = (item: RectificationFollowUpItem) => {
    const targetPid = item.projectId || activeProject?.id;
    const targetProj = projectFiles.find((p) => p.id === targetPid) || activeProject;
    if (!targetProj) return;
    const enrichedItem: RectificationFollowUpItem = {
      ...item,
      projectId: targetProj.id,
      projectName: item.projectName || targetProj.name,
    };
    setProjectFiles((prev) =>
      prev.map((proj) =>
        proj.id === targetProj.id
          ? { ...proj, rectificationLog: [enrichedItem, ...(proj.rectificationLog || [])], lastUpdated: safeTodayDateString() }
          : proj
      )
    );
  };

  const handleDeleteRectificationItem = (itemId: string, targetProjId?: string) => {
    setProjectFiles((prev) =>
      prev.map((proj) => {
        if (targetProjId && proj.id !== targetProjId) return proj;
        const currentLog = proj.rectificationLog || [];
        if (!currentLog.some((r) => r.id === itemId)) return proj;
        return { ...proj, rectificationLog: currentLog.filter((r) => r.id !== itemId), lastUpdated: safeTodayDateString() };
      })
    );
  };

  const handleFindingReviewDecision = (
    findingId: string,
    decision: 'approved' | 'rejected',
    e?: React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    if (!activeResult) return;
    const nowIso = new Date().toISOString();
    const updatedFindings = activeResult.findings.map((f) =>
      f.id === findingId
        ? {
            ...f,
            engineerReviewStatus: decision as EngineerReviewStatus,
            reviewedBy: inspectorName,
            reviewedAt: nowIso,
          }
        : f
    );

    const hasPending = updatedFindings.some(
      (f) => f.aiDraft && (!f.engineerReviewStatus || f.engineerReviewStatus === 'pending_review')
    );
    const hasApproved = updatedFindings.some((f) => f.engineerReviewStatus === 'approved');
    const nextReportStatus: EngineerReviewStatus = hasPending
      ? 'pending_review'
      : hasApproved || updatedFindings.length === 0
      ? 'approved'
      : 'rejected';

    const updated: InspectionResult = {
      ...activeResult,
      findings: updatedFindings,
      engineerReviewStatus: nextReportStatus,
      reviewedBy: inspectorName,
      reviewedAt: nowIso,
    };
    setActiveResult(updated);
    onReportGenerated(updated);
    if (!hasPending) setReviewGateNotice(null);
  };

  const handleApproveAllFindings = () => {
    if (!activeResult) return;
    const nowIso = new Date().toISOString();
    const updatedFindings = activeResult.findings.map((f) =>
      f.engineerReviewStatus === 'rejected'
        ? f
        : {
            ...f,
            engineerReviewStatus: 'approved' as EngineerReviewStatus,
            reviewedBy: inspectorName,
            reviewedAt: nowIso,
          }
    );
    const updated: InspectionResult = {
      ...activeResult,
      findings: updatedFindings,
      engineerReviewStatus: 'approved',
      reviewedBy: inspectorName,
      reviewedAt: nowIso,
      blueprintComparison: activeResult.blueprintComparison
        ? {
            ...activeResult.blueprintComparison,
            engineerReviewStatus: 'approved',
            reviewedBy: inspectorName,
            reviewedAt: nowIso,
          }
        : undefined,
    };
    setActiveResult(updated);
    onReportGenerated(updated);
    setReviewGateNotice(null);
  };

  const handleGuardedOpenReportModal = () => {
    if (activeResult) {
      const hasPendingAiDraft =
        activeResult.engineerReviewStatus === 'pending_review' ||
        activeResult.findings.some(
          (f) => f.aiDraft && (!f.engineerReviewStatus || f.engineerReviewStatus === 'pending_review')
        );
      if (hasPendingAiDraft) {
        setReviewGateNotice(
          language === 'ar'
            ? 'مسودة الذكاء الاصطناعي تتطلب مراجعة واعتماد المهندس قبل تصدير التقرير المعتمد رسمياً. اضغط «اعتماد المهندس» أدناه للمتابعة.'
            : 'AI Draft findings require engineer review & approval before exporting the certified official report. Click "Approve Findings" below to proceed.'
        );
        return;
      }
    }
    setReviewGateNotice(null);
    onOpenReportModal();
  };

  const handleOpenSurveyHandoffForFinding = (finding: Finding, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const lat = finding.mapLocation?.latitude ?? activeResult?.latitude ?? siteLatitude;
    const lng = finding.mapLocation?.longitude ?? activeResult?.longitude ?? siteLongitude;
    const acc = finding.mapLocation?.gpsAccuracyMeters ?? activeResult?.gpsAccuracyMeters ?? siteGpsAccuracy;
    const locName =
      finding.mapLocation?.locationName ||
      activeResult?.siteMapData?.locationName ||
      location ||
      projectName;
    setSurveyHandoffPayload({
      id: finding.id,
      recordType: 'finding',
      title: finding.title,
      projectName: finding.mapLocation?.projectName || activeProject?.name || projectName,
      elementCategory:
        finding.mapLocation?.elementCategory ||
        activeResult?.summary?.elementCategory ||
        targetElementType,
      severity: finding.severity,
      sbcReference: finding.sbcCodeReference,
      locationName: locName,
      latitude: lat,
      longitude: lng,
      gpsAccuracyMeters: acc,
      gridReference: finding.mapLocation?.gridReference || latLngToUtmGridReference(lat, lng),
      capturedAt:
        finding.mapLocation?.capturedAt ||
        finding.mapLocation?.pinnedAt ||
        activeResult?.capturedAt ||
        siteCapturedAt,
      axisGrid: finding.mapLocation?.axisGrid,
      floorLevel: finding.mapLocation?.floorLevel,
      elevationLevel: finding.mapLocation?.planPinInfo?.elevationLevel,
      correctiveAction: finding.rectificationPlan?.method,
      beforeImageUrl: selectedImage || activeResult?.imageUrl || undefined,
      planPinSummary: finding.mapLocation?.planPinInfo
        ? `${finding.mapLocation.planPinInfo.blueprintTitle || 'Blueprint'} (${finding.mapLocation.planPinInfo.xPercent}%, ${finding.mapLocation.planPinInfo.yPercent}%)`
        : undefined,
      engineerReviewStatus: finding.engineerReviewStatus || 'approved',
    });
  };

  const handleOpenSurveyHandoffForInspection = () => {
    const lat = activeResult?.siteMapData?.latitude ?? activeResult?.latitude ?? siteLatitude;
    const lng = activeResult?.siteMapData?.longitude ?? activeResult?.longitude ?? siteLongitude;
    const acc = activeResult?.gpsAccuracyMeters ?? siteGpsAccuracy;
    const locName =
      activeResult?.siteMapData?.locationName ||
      activeResult?.locationName ||
      location ||
      projectName;
    setSurveyHandoffPayload({
      id: activeResult?.projectInfo?.permitNumber || permitNumber || `INSP-${Date.now().toString().slice(-4)}`,
      recordType: 'inspection',
      title:
        activeResult?.summary?.title ||
        (language === 'ar' ? 'نقطة فحص ميداني للمساحة' : 'Field Inspection Survey Point'),
      projectName: activeProject?.name || projectName,
      elementCategory: activeResult?.summary?.elementCategory || targetElementType,
      severity: (activeResult?.summary?.criticalDefectsCount ?? 0) > 0 ? 'critical' : 'medium',
      sbcReference: activeResult?.findings?.[0]?.sbcCodeReference || 'SBC 304',
      locationName: locName,
      latitude: lat,
      longitude: lng,
      gpsAccuracyMeters: acc,
      gridReference: activeResult?.gridReference || latLngToUtmGridReference(lat, lng),
      capturedAt: activeResult?.capturedAt || activeResult?.inspectedAt || siteCapturedAt,
      correctiveAction: activeResult?.summary?.executiveSummary,
      beforeImageUrl: selectedImage || activeResult?.imageUrl || undefined,
      engineerReviewStatus: activeResult?.engineerReviewStatus || 'approved',
    });
  };

  const handleLinkDeviationPinToNcr = (
    pin: BlueprintDeviationPin,
    targetNcrId?: string,
    bpTitle?: string
  ): string | void => {
    const lat = pin.latitude ?? siteLatitude;
    const lng = pin.longitude ?? siteLongitude;
    const gridRef = latLngToUtmGridReference(lat, lng);
    const planPinInfo = {
      pinId: pin.id,
      blueprintTitle: bpTitle || currentBlueprintItem?.name || (language === 'ar' ? 'مخطط إنشائي' : 'Blueprint'),
      elevationLevel: pin.elevationLevel,
      xPercent: pin.xPercent,
      yPercent: pin.yPercent,
      layer: pin.layer,
      tool: pin.tool,
    };

    if (targetNcrId) {
      setProjectFiles((prev) =>
        prev.map((proj) => ({
          ...proj,
          rectificationLog: (proj.rectificationLog || []).map((item) =>
            item.id === targetNcrId
              ? {
                  ...item,
                  latitude: item.latitude ?? lat,
                  longitude: item.longitude ?? lng,
                  gpsAccuracyMeters: item.gpsAccuracyMeters ?? siteGpsAccuracy,
                  gridReference: item.gridReference || gridRef,
                  elevationLevel: pin.elevationLevel || item.elevationLevel,
                  planPinInfo,
                }
              : item
          ),
        }))
      );
      return targetNcrId;
    }

    const d = new Date();
    d.setDate(d.getDate() + 3);
    const newId = `NCR-${Date.now().toString().slice(-4)}`;
    const newItem: RectificationFollowUpItem = {
      id: newId,
      projectId: activeProject?.id,
      projectName: activeProject?.name || projectName,
      recordType: 'ncr',
      findingId: pin.id,
      title: pin.label,
      severity: pin.severity,
      sbcCodeReference: pin.sbcClause || 'SBC 304',
      elementCategory: activeResult?.summary?.elementCategory || targetElementType,
      locationDetails: activeResult?.siteMapData?.locationName || location,
      locationName: activeResult?.siteMapData?.locationName || location,
      latitude: lat,
      longitude: lng,
      gpsAccuracyMeters: siteGpsAccuracy,
      gridReference: gridRef,
      capturedAt: pin.createdAt || new Date().toISOString(),
      elevationLevel: pin.elevationLevel,
      planPinInfo,
      engineerReviewStatus: 'approved',
      reviewedBy: inspectorName,
      reviewedAt: new Date().toISOString(),
      beforeImageUrl: selectedImage || '',
      responsibleParty: language === 'ar' ? 'المقاول الرئيسي' : 'Main Contractor',
      timeframe: language === 'ar' ? 'خلال 48 ساعة' : 'Within 48 hours',
      deadlineDate: d.toISOString().split('T')[0],
      actionMethod: pin.note || (language === 'ar' ? 'تصحيح الانحراف المرصود على المخطط ومطابقة المنفذ.' : 'Rectify plan-vs-reality deviation and verify alignment.'),
      actionSteps: [
        language === 'ar' ? 'مراجعة المنسوب والموقع على المخطط المعتمد' : 'Review elevation and grid on approved plan',
        language === 'ar' ? 'إجراء المعالجة وإعادة التسليم للمساحة' : 'Rectify work and resubmit for survey verification',
      ],
      materialsRequired: [language === 'ar' ? 'حسب المواصفات المعتمدة' : 'Per approved project specifications'],
      status: 'pending',
      priority: pin.severity === 'critical' ? 'urgent' : pin.severity === 'medium' ? 'high' : 'medium',
      createdAt: safeTodayDateString(),
    };
    handleAddNewRectificationItem(newItem);
    return newId;
  };

  const handleAddToRectificationLog = (finding: Finding, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (finding.engineerReviewStatus === 'rejected') {
      setReviewGateNotice(
        language === 'ar'
          ? `تم رفض الملاحظة (${finding.id}) ولا يمكن تحويلها إلى سجل الملاحظات / NCR الرسمي.`
          : `Finding (${finding.id}) was rejected by the engineer and cannot be converted to Obs/NCR.`
      );
      return;
    }
    if (finding.aiDraft && (!finding.engineerReviewStatus || finding.engineerReviewStatus === 'pending_review')) {
      setReviewGateNotice(
        language === 'ar'
          ? `الملاحظة (${finding.id}) مسودة ذكاء اصطناعي — يرجى الضغط على «اعتماد المهندس» أولاً قبل التحويل لسجل Obs / NCR.`
          : `Finding (${finding.id}) is an AI Draft — please approve it as supervising engineer before converting to Obs / NCR.`
      );
      return;
    }
    setReviewGateNotice(null);

    const d = new Date();
    d.setDate(d.getDate() + 3);
    const deadlineDate = d.toISOString().split('T')[0];
    const lat = finding.mapLocation?.latitude ?? activeResult?.latitude ?? siteLatitude;
    const lng = finding.mapLocation?.longitude ?? activeResult?.longitude ?? siteLongitude;
    const gridRef = finding.mapLocation?.gridReference || latLngToUtmGridReference(lat, lng);

    const newItem: RectificationFollowUpItem = {
      id: `NCR-${Date.now().toString().slice(-4)}`,
      projectId: activeProject?.id,
      projectName: activeProject?.name || projectName,
      recordType: 'ncr',
      findingId: finding.id,
      title: finding.title,
      severity: finding.severity,
      sbcCodeReference: finding.sbcCodeReference,
      clauseNumber: finding.clauseNumber,
      fullClauseText: finding.sbcClauseText || finding.fullClauseText,
      elementCategory:
        finding.mapLocation?.elementCategory ||
        activeResult?.summary?.elementCategory ||
        (language === 'ar' ? 'خرسانة مسلحة' : 'Reinforced Concrete'),
      locationDetails:
        finding.mapLocation?.locationName ||
        activeResult?.siteMapData?.locationName ||
        location,
      locationName:
        finding.mapLocation?.locationName ||
        activeResult?.siteMapData?.locationName ||
        location,
      latitude: lat,
      longitude: lng,
      gpsAccuracyMeters: finding.mapLocation?.gpsAccuracyMeters ?? siteGpsAccuracy,
      gridReference: gridRef,
      capturedAt: finding.mapLocation?.capturedAt || siteCapturedAt,
      elevationLevel: finding.mapLocation?.planPinInfo?.elevationLevel || finding.mapLocation?.floorLevel,
      planPinInfo: finding.mapLocation?.planPinInfo,
      engineerReviewStatus: 'approved',
      reviewedBy: finding.reviewedBy || inspectorName,
      reviewedAt: finding.reviewedAt || new Date().toISOString(),
      beforeImageUrl: selectedImage || '',
      responsibleParty: finding.rectificationPlan.responsibleParty || finding.responsibleParty || (language === 'ar' ? 'المقاول الرئيسي' : 'Main Contractor'),
      timeframe: finding.rectificationPlan.timeframe || finding.timeframe || (language === 'ar' ? 'خلال 72 ساعة' : 'Within 72 hours'),
      deadlineDate,
      actionMethod: finding.rectificationPlan.method,
      actionSteps: finding.rectificationPlan.steps || [],
      materialsRequired: finding.rectificationPlan.materialsRequired || [],
      status: 'pending',
      priority: (finding.priority as 'urgent' | 'high' | 'medium') || (finding.severity === 'critical' ? 'urgent' : 'high'),
      createdAt: safeTodayDateString(),
    };
    handleAddNewRectificationItem(newItem);
    setNcrScopeMode('active');
    setIsRectificationModalOpen(true);
  };

  // NASA Space Data Integration Handler
  const handleApplySpaceDataToResult = (data: NasaSpaceData) => {
    if (activeResult) {
      const updated: InspectionResult = {
        ...activeResult,
        nasaSpaceData: data,
      };
      setActiveResult(updated);
      onReportGenerated(updated);
    }
  };

  // Camera Live Stream Ref
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);

  // File Input Ref
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);

  // Quick preset observation items
  const quickPresetNotes = language === 'ar' ? [
    'رصد نقص في الغطاء الخرساني الواقي (أقل من 40 ملم)',
    'رصد تباعد زائد في كانات الأعمدة وغياب التكثيف في منطقة الوصلات',
    'وجود تعشيش وانفصال حبيبي خرساني يستوجب المعالجة بمونة غير منكمشة',
    'وجود شوائب وأتربة بقاع القوالب الخشبية تتطلب تنظيفاً بالهواء المضغوط قبل الصب',
    'عدم اكتمال أعمال العزل المائي أو فواصل التمدد الإنشائية',
    'غياب الظهر الخرساني الساند (Haunching) للبلدورات أو اختلال الميول واستواء الإسفلت (SBC 401)',
    'العنصر الإنشائي مطابق تماماً للمخططات واشتراطات كود البناء السعودي (SBC)',
  ] : [
    'Insufficient concrete cover observed (< 40mm).',
    'Excessive column stirrup spacing and lack of mandatory joint confinement.',
    'Concrete honeycombing & segregation detected requiring non-shrink repair mortar.',
    'Debris & dust detected in formwork requiring pneumatic blow-out cleaning prior to pouring.',
    'Waterproofing or expansion joint installation incomplete.',
    'Missing kerb concrete haunching or asphalt slope/smoothness deficiency (SBC 401).',
    'Structural element fully compliant with project drawings and SBC specifications.',
  ];

  // Update defaults if language switches and values match defaults
  useEffect(() => {
    if (language === 'ar') {
      if (projectName === 'Prince Mohammad Bin Abdulaziz International Airport') {
        setProjectName('مطار الأمير محمد بن عبدالعزيز الدولي');
      }
      if (companyOrEntity === 'Construction Projects Directorate') {
        setCompanyOrEntity('إدارة المشاريع الإنشائية');
      }
      if (location === 'Madinah') {
        setLocation('المدينة المنورة');
      }
      if (inspectorName.includes('Ahmed') || inspectorName.includes('Dubyane') || inspectorName.includes('الذبياني')) {
        setInspectorName('م. أحمد هليل الذبياني — مهندس مراقب');
      }
      setConsultant('');
    } else {
      if (projectName === 'مطار الأمير محمد بن عبدالعزيز الدولي') {
        setProjectName('Prince Mohammad Bin Abdulaziz International Airport');
      }
      if (companyOrEntity === 'إدارة المشاريع الإنشائية') {
        setCompanyOrEntity('Construction Projects Directorate');
      }
      if (location === 'المدينة المنورة') {
        setLocation('Madinah');
      }
      if (inspectorName.includes('الذبياني') || inspectorName.includes('أحمد') || inspectorName.includes('Dubyane')) {
        setInspectorName('Eng. Ahmed Hulaiel Al-Dubyane — Supervising Engineer');
      }
      setConsultant('');
    }
  }, [language]);

  // Sync project info & inspector notes changes with active result
  useEffect(() => {
    if (activeResult) {
      setActiveResult({
        ...activeResult,
        inspectorNotes,
        projectInfo: {
          projectName,
          companyOrEntity,
          location,
          contractor,
          consultant,
          inspectorName,
          permitNumber,
        },
      });
    }
  }, [projectName, companyOrEntity, location, contractor, consultant, inspectorName, permitNumber, inspectorNotes]);

  // Never auto-load pre-baked template reports on startup — wait for real image inspection
  useEffect(() => {
    // Clean initial state: user uploads/captures a photo or picks a sample to run live Gemini inspection
  }, []);

  // Switch to a sample photo and run live real AI vision inspection (never load pre-baked templates)
  const handleSelectSampleCase = (sample: SampleCase) => {
    setSelectedImage(sample.imageUrl);
    setSelectedMimeType('image/jpeg');
    stopCamera();
    setActiveResult(null);
    setSelectedFindingId(null);
    executeInspection(sample.imageUrl, 'image/jpeg');
  };

  // Clear / Remove the current image
  const handleClearImage = () => {
    setSelectedImage(null);
    setSelectedMimeType('image/jpeg');
    stopCamera();
    setActiveResult(null);
    setSelectedFindingId(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Ultra high-fidelity image handler preserving all micro-structural details
  const compressImage = (dataUrl: string, maxWidth = 4096, quality = 0.96): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // If image is already within high-res limits, keep native resolution without compression
        if (width <= maxWidth && height <= maxWidth && dataUrl.length < 8000000) {
          resolve(dataUrl);
          return;
        }

        if (width > maxWidth || height > maxWidth) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxWidth) / height);
            height = maxWidth;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } else {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  };

  // Core Inspection Worker: runs AI vision analysis with high accuracy (guarded against duplicate simultaneous clicks)
  const executeInspection = async (
    targetImage: string,
    targetMimeType: string = 'image/jpeg',
    categoryOverride?: string,
    notesOverride?: string
  ) => {
    if (!targetImage) return;
    if (inspectionInFlightRef.current) return;

    // Brief 3-second guard after a quota error to prevent rapid-click burst retries
    const msSinceQuota = Date.now() - lastQuotaErrorAtRef.current;
    if (lastQuotaErrorAtRef.current > 0 && msSinceQuota < 3000) {
      const waitSec = Math.ceil((3000 - msSinceQuota) / 1000);
      setInspectionStatus('failed');
      setInspectionError(
        language === 'ar'
          ? `يرجى الانتظار ${waitSec} ثوانٍ قبل إعادة المحاولة لتجنب ضغط الطلبات على Gemini API.`
          : `Please wait ${waitSec}s before retrying to avoid Gemini API rate-limit pressure.`
      );
      return;
    }

    inspectionInFlightRef.current = true;
    setIsAnalyzing(true);
    setInspectionStatus('analyzing');
    setInspectionError(null);
    setInspectionProgressStep(1);
    const usedCategory = categoryOverride || selectedCategory;
    const usedNotes = notesOverride !== undefined ? notesOverride : inspectorNotes;

    try {
      let responseData: any = null;
      let apiErrorMessage: string | null = null;

      // 1. Always prepare site photo at high clarity (up to 2048px) so Gemini reads fine cracks & surface details
      let preparedSite: { dataUrl: string; mimeType: string };
      try {
        preparedSite = await prepareMediaForGeminiVision(targetImage, 2048, 0.92, false);
      } catch (prepErr: any) {
        setInspectionStatus('failed');
        setInspectionError(
          prepErr?.message ||
            (language === 'ar'
              ? 'تعذّر تجهيز صورة الموقع للتحليل البصري. يرجى إعادة رفع الصورة بصيغة JPG أو PNG.'
              : 'Failed to prepare site photo for visual inspection.')
        );
        return;
      }

      // 2. If a blueprint is selected, ALWAYS resolve & prepare it at high clarity so BOTH images are guaranteed to be sent together
      let preparedBlueprint: { dataUrl: string; mimeType: string } | null = null;
      if (currentBlueprintItem) {
        let rawBlueprintDataUrl = currentBlueprintItem.fileDataUrl;
        if ((!rawBlueprintDataUrl || rawBlueprintDataUrl.length < 50) && currentBlueprintItem.id) {
          const fullBp = await getLibraryBlueprintById(currentBlueprintItem.id).catch(() => null);
          if (fullBp?.fileDataUrl) {
            rawBlueprintDataUrl = fullBp.fileDataUrl;
          }
        }

        if (!rawBlueprintDataUrl || rawBlueprintDataUrl.length < 50) {
          setInspectionStatus('failed');
          setInspectionError(
            language === 'ar'
              ? 'المخطط المحدد لا يحتوي على بيانات ملف صالحة. يرجى إعادة اختيار المخطط أو رفعه من جهازك للمقارنة مع صورة الموقع.'
              : 'The selected blueprint has no valid file data. Please re-select or re-upload the blueprint.'
          );
          return;
        }

        try {
          preparedBlueprint = await prepareMediaForGeminiVision(rawBlueprintDataUrl, 2048, 0.92, true);
        } catch (bpPrepErr: any) {
          setInspectionStatus('failed');
          setInspectionError(
            bpPrepErr?.message ||
              (language === 'ar'
                ? 'تعذّر تجهيز صورة المخطط المرفق للمقارنة. يرجى رفع المخطط بصيغة PNG أو JPEG أو PDF.'
                : 'Failed to prepare attached blueprint for comparison.')
          );
          return;
        }
      }

      const hasAttachedBlueprint = Boolean(preparedBlueprint);

      try {
        setInspectionProgressStep(2);
        const directResult = await inspectSiteImageDirect({
          imageBase64: preparedSite.dataUrl,
          mimeType: preparedSite.mimeType || targetMimeType,
          inspectionType: usedCategory,
          customNotes: usedNotes,
          blueprintBase64: preparedBlueprint?.dataUrl,
          blueprintMimeType: preparedBlueprint?.mimeType,
          blueprintTitle: currentBlueprintItem?.name || '',
          language,
        });
        responseData = { success: true, data: directResult };
      } catch (err: any) {
        console.warn('Direct Gemini inspection error:', err);
        if (err instanceof GeminiClientError && err.code === 'quota_exceeded') {
          lastQuotaErrorAtRef.current = Date.now();
        }
        apiErrorMessage =
          err instanceof GeminiClientError
            ? err.message
            : getFriendlyServerAiErrorMessage({
                status: err?.status,
                serverMessage: err?.message,
                language,
              });
      }

      setInspectionProgressStep(3);

      // Extract valid payload from HTTP 200 response (supports wrapped `data`, `result`, or flat JSON)
      const candidatePayload =
        responseData?.data && typeof responseData.data === 'object'
          ? responseData.data
          : responseData?.result && typeof responseData.result === 'object'
          ? responseData.result
          : responseData && typeof responseData === 'object'
          ? responseData
          : null;

      const hasValidInspectionContent = Boolean(
        candidatePayload &&
          (candidatePayload.summary ||
            candidatePayload.fieldInspectionBrief ||
            Array.isArray(candidatePayload.findings) ||
            Array.isArray(candidatePayload.detectedElements))
      );

      // Build complete InspectionResult safely if HTTP 200 returned valid partial fields
      const extractedData: InspectionResult | null = hasValidInspectionContent
        ? {
            ...candidatePayload,
            summary: {
              title:
                candidatePayload.summary?.title ||
                (language === 'ar' ? 'تقرير فحص ومراقبة موقع هندسي ميداني' : 'Site Inspection Report'),
              elementCategory:
                candidatePayload.summary?.elementCategory ||
                usedCategory ||
                (language === 'ar' ? 'عناصر موقع ميداني' : 'Site Structural & Civil Elements'),
              constructionStage:
                candidatePayload.summary?.constructionStage ||
                (language === 'ar' ? 'مرحلة التنفيذ الميداني' : 'Field Execution Stage'),
              complianceScore:
                typeof candidatePayload.summary?.complianceScore === 'number'
                  ? candidatePayload.summary.complianceScore
                  : 100,
              complianceFormula: candidatePayload.summary?.complianceFormula,
              overallStatus:
                candidatePayload.summary?.overallStatus ||
                (language === 'ar' ? 'معتمد بتحفظات معالجة' : 'Approved with Corrective Remarks'),
              criticalDefectsCount:
                typeof candidatePayload.summary?.criticalDefectsCount === 'number'
                  ? candidatePayload.summary.criticalDefectsCount
                  : 0,
              mediumDefectsCount:
                typeof candidatePayload.summary?.mediumDefectsCount === 'number'
                  ? candidatePayload.summary.mediumDefectsCount
                  : 0,
              minorDefectsCount:
                typeof candidatePayload.summary?.minorDefectsCount === 'number'
                  ? candidatePayload.summary.minorDefectsCount
                  : 0,
              executiveSummary:
                candidatePayload.summary?.executiveSummary ||
                candidatePayload.fieldInspectionBrief?.blueprintComparisonSummary ||
                (language === 'ar'
                  ? 'تمت مراجعة الصورة المرفقة وفق قواعد الفحص الميداني دون تخمين.'
                  : 'The attached site photo was reviewed strictly under field inspection rules without speculation.'),
            },
            detectedElements: Array.isArray(candidatePayload.detectedElements)
              ? candidatePayload.detectedElements
              : [],
            findings: Array.isArray(candidatePayload.findings) ? candidatePayload.findings : [],
            siteEngineeringRecommendations: Array.isArray(candidatePayload.siteEngineeringRecommendations)
              ? candidatePayload.siteEngineeringRecommendations
              : [],
            approvalDecision: candidatePayload.approvalDecision || {
              canProceed: (candidatePayload.summary?.criticalDefectsCount ?? 0) === 0,
              prerequisitesForApproval:
                (candidatePayload.summary?.criticalDefectsCount ?? 0) === 0 &&
                (candidatePayload.summary?.mediumDefectsCount ?? 0) === 0 &&
                (candidatePayload.summary?.minorDefectsCount ?? 0) === 0
                  ? language === 'ar'
                    ? 'التنفيذ سليم ومطابق — يمكن استكمال الأعمال دون معوقات.'
                    : 'Execution is sound and compliant — proceed with ongoing works.'
                  : language === 'ar'
                  ? 'معالجة الملاحظات الميدانية المرصودة واستكمال التحقق الميداني عند الحاجة.'
                  : 'Address documented field remarks and complete field verification where indicated.',
              inspectorNote: hasAttachedBlueprint
                ? language === 'ar'
                  ? 'الالتزام بالمخطط المرفق وبنود كود البناء السعودي SBC المطبقة.'
                  : 'Comply with the attached engineering blueprint and applicable Saudi Building Code (SBC) provisions.'
                : language === 'ar'
                ? 'المحافظة على جودة التنفيذ الميداني والالتزام ببنود كود البناء السعودي SBC عند انطباقها.'
                : 'Maintain field execution quality and applicable Saudi Building Code (SBC) standards.',
            },
          }
        : null;

      let usedDemoFallback = false;
      const demoFallbackPayload: InspectionResult | null = !extractedData
        ? (() => {
            usedDemoFallback = true;
            return buildDemoSbcFallbackInspection({
              elementType: targetElementType,
              imageUrl: targetImage,
              language,
              projectName,
              location,
              blueprintTitle: currentBlueprintItem?.name,
              checklist: inspectionChecklist,
              latitude: siteLatitude,
              longitude: siteLongitude,
            });
          })()
        : null;

      const resolvedInput = extractedData || demoFallbackPayload;

      if (!resolvedInput) {
        setInspectionStatus('failed');
        setInspectionError(
          apiErrorMessage ||
            (language === 'ar'
              ? 'أعاد الخادم استجابة لا تحتوي على بيانات فحص هندسي صالحة. يرجى إعادة المحاولة.'
              : 'Server response did not contain valid inspection data. Please retry.')
        );
        return;
      }

      const resolvedBlueprintComparison: BlueprintComparisonResult | undefined = hasAttachedBlueprint
        ? candidatePayload?.blueprintComparison && typeof candidatePayload.blueprintComparison === 'object'
          ? {
              ...candidatePayload.blueprintComparison,
              blueprintImageUrl:
                preparedBlueprint?.dataUrl || candidatePayload.blueprintComparison.blueprintImageUrl,
              blueprintTitle:
                currentBlueprintItem?.name ||
                candidatePayload.blueprintComparison.blueprintTitle ||
                candidatePayload.blueprintComparison.extractedBlueprintSpecs?.sheetTitleOrCode ||
                (language === 'ar' ? 'المخطط الهندسي المرفوع' : 'Uploaded Engineering Blueprint'),
            }
          : activeResult?.blueprintComparison &&
            preparedBlueprint?.dataUrl &&
            activeResult.blueprintComparison.blueprintImageUrl === preparedBlueprint.dataUrl
          ? activeResult.blueprintComparison
          : undefined
        : undefined;

      const baseResult = enrichInspectionResultWithAccuracyStandards(
        {
          ...resolvedInput,
          blueprintComparison: resolvedBlueprintComparison,
        },
        hasAttachedBlueprint,
        language
      );

      const nowIso = safeToISOString();
      const resolvedLocationName = (activeResult?.siteMapData || savedSiteMapData)?.locationName || location;
      const resolvedGridRef = latLngToUtmGridReference(siteLatitude, siteLongitude);
      const findingsWithDraftAndGeo: Finding[] = (baseResult.findings || []).map((f) => ({
        ...f,
        aiDraft: f.aiDraft !== undefined ? f.aiDraft : true,
        engineerReviewStatus: (f.engineerReviewStatus || 'pending_review') as EngineerReviewStatus,
        mapLocation: f.mapLocation
          ? {
              ...f.mapLocation,
              gridReference:
                f.mapLocation.gridReference ||
                latLngToUtmGridReference(
                  f.mapLocation.latitude ?? siteLatitude,
                  f.mapLocation.longitude ?? siteLongitude
                ),
              capturedAt: f.mapLocation.capturedAt || nowIso,
              locationName: f.mapLocation.locationName || resolvedLocationName,
              projectName: f.mapLocation.projectName || projectName,
              elementCategory: f.mapLocation.elementCategory || baseResult.summary.elementCategory,
              gpsAccuracyMeters: f.mapLocation.gpsAccuracyMeters ?? siteGpsAccuracy,
            }
          : {
              latitude: siteLatitude,
              longitude: siteLongitude,
              gpsAccuracyMeters: siteGpsAccuracy,
              locationName: resolvedLocationName,
              gridReference: resolvedGridRef,
              capturedAt: nowIso,
              projectName,
              elementCategory: baseResult.summary.elementCategory,
              pinnedAt: nowIso,
            },
      }));

      const withMeta: InspectionResult = {
        ...baseResult,
        findings: findingsWithDraftAndGeo,
        imageUrl: targetImage,
        inspectorNotes: usedNotes,
        elementType: targetElementType,
        checklist: inspectionChecklist,
        latitude: siteLatitude,
        longitude: siteLongitude,
        gpsAccuracyMeters: siteGpsAccuracy,
        gridReference: resolvedGridRef,
        capturedAt: nowIso,
        locationName: resolvedLocationName,
        isDemoFallback: usedDemoFallback,
        apiErrorMessage: usedDemoFallback ? (apiErrorMessage || undefined) : undefined,
        aiProviderInfo: !usedDemoFallback ? candidatePayload?.aiProviderInfo : undefined,
        engineerReviewStatus: 'pending_review',
        measurements: activeResult?.measurements || [],
        calibration: activeResult?.calibration || null,
        signatures: activeResult?.signatures || {
          inspector: { name: inspectorName, role: 'inspector', isSigned: true, signatureDataUrl: '', timestamp: safeTodayDateString(), licenseNumber: 'SCE-884920' },
          consultant: { name: consultant, role: 'consultant', isSigned: true, signatureDataUrl: '', timestamp: safeTodayDateString(), licenseNumber: 'CONS-40912' },
          owner: { name: companyOrEntity, role: 'owner', isSigned: true, signatureDataUrl: '', timestamp: safeTodayDateString() },
        },
        blueprintComparison: resolvedBlueprintComparison
          ? {
              ...resolvedBlueprintComparison,
              aiProviderInfo: !usedDemoFallback ? candidatePayload?.aiProviderInfo : undefined,
              isDemoFallback: usedDemoFallback,
              engineerReviewStatus: resolvedBlueprintComparison.engineerReviewStatus || 'pending_review',
            }
          : undefined,
        siteMapData: activeResult?.siteMapData || savedSiteMapData || undefined,
        nasaSpaceData: activeResult?.nasaSpaceData || undefined,
        inspectedAt: nowIso,
        projectInfo: {
          projectName,
          companyOrEntity,
          location: resolvedLocationName,
          contractor,
          consultant,
          inspectorName,
          permitNumber,
        },
      };

      const sanitizedResult = language === 'ar' ? sanitizeObjectToArabic(withMeta) : withMeta;
      setReviewGateNotice(null);

      setInspectionProgressStep(4);
      setActiveResult(sanitizedResult);
      onReportGenerated(sanitizedResult);
      if (sanitizedResult.findings && sanitizedResult.findings.length > 0) {
        setSelectedFindingId(sanitizedResult.findings[0].id);
      }

      const completedTime = new Date().toLocaleTimeString(language === 'ar' ? 'ar-SA' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setInspectionCompletedAt(completedTime);
      setInspectionStatus('completed');

      // Auto-save to inspection history records
      const newRecord: SavedInspectionRecord = {
        id: `REC-${Date.now()}`,
        projectId: activeProject?.id,
        timestamp: safeToISOString(),
        dateFormatted: withMeta.inspectedAt,
        title: withMeta.summary.title,
        projectName,
        location,
        status: withMeta.summary.overallStatus,
        overallStatus: withMeta.summary.overallStatus,
        complianceScore: withMeta.summary.complianceScore,
        criticalDefectsCount: withMeta.summary.criticalDefectsCount,
        mediumDefectsCount: withMeta.summary.mediumDefectsCount,
        minorDefectsCount: withMeta.summary.minorDefectsCount,
        criticalCount: withMeta.summary.criticalDefectsCount,
        mediumCount: withMeta.summary.mediumDefectsCount,
        minorCount: withMeta.summary.minorDefectsCount,
        elementType: targetElementType,
        thumbnailUrl: targetImage,
        imageUrl: targetImage,
        checklist: inspectionChecklist,
        latitude: siteLatitude,
        longitude: siteLongitude,
        isDemoFallback: usedDemoFallback,
        result: withMeta,
        fullResult: withMeta,
      };

      setHistoryRecords((prev) => [
        newRecord,
        ...prev.filter((r) => (r.result?.imageUrl || r.imageUrl) !== targetImage).slice(0, 30),
      ]);

      if (activeProject) {
        setProjectFiles((prev) =>
          prev.map((p) =>
            p.id === activeProject.id
              ? {
                  ...p,
                  inspectionsCount: (p.inspectionsCount || 0) + 1,
                  lastUpdated: safeTodayDateString(),
                }
              : p
          )
        );
      }
    } catch (error: any) {
      console.error('Inspection execution error:', error);
      const nowIso = safeToISOString();
      const gridRef = latLngToUtmGridReference(siteLatitude, siteLongitude);
      const fallbackRaw = buildDemoSbcFallbackInspection({
        elementType: targetElementType,
        imageUrl: targetImage,
        language,
        projectName,
        location,
        blueprintTitle: currentBlueprintItem?.name,
        checklist: inspectionChecklist,
        latitude: siteLatitude,
        longitude: siteLongitude,
      });
      const fallback: InspectionResult = {
        ...fallbackRaw,
        isDemoFallback: true,
        apiErrorMessage: error?.message || (language === 'ar' ? 'تعذر الاتصال بخادم Gemini المباشر' : 'Live Gemini server call failed'),
        gpsAccuracyMeters: siteGpsAccuracy,
        gridReference: gridRef,
        capturedAt: nowIso,
        locationName: location,
        engineerReviewStatus: 'pending_review',
        findings: (fallbackRaw.findings || []).map((f) => ({
          ...f,
          aiDraft: true,
          engineerReviewStatus: 'pending_review',
          mapLocation: f.mapLocation || {
            latitude: siteLatitude,
            longitude: siteLongitude,
            gpsAccuracyMeters: siteGpsAccuracy,
            locationName: location,
            gridReference: gridRef,
            capturedAt: nowIso,
            projectName,
            elementCategory: fallbackRaw.summary.elementCategory,
          },
        })),
      };
      setActiveResult(fallback);
      onReportGenerated(fallback);
      setInspectionProgressStep(4);
      setInspectionStatus('completed');
    } finally {
      inspectionInFlightRef.current = false;
      setIsAnalyzing(false);
    }
  };

  // Helper to open full SBC Clause Explorer Modal
  const handleOpenSbcClause = (clauseRefOrNumber: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const clause = getSBCFullClause(clauseRefOrNumber);
    if (clause) {
      setSelectedSbcClause(clause);
      setIsSbcModalOpen(true);
    }
  };

  // Toggle favorite for SBC Clause
  const handleToggleFavoriteClause = (clause: SBCFullClause) => {
    setFavoriteClauses((prev) => {
      const exists = prev.some((c) => c.clauseNumber === clause.clauseNumber);
      if (exists) {
        return prev.filter((c) => c.clauseNumber !== clause.clauseNumber);
      } else {
        const newFav: FavoriteClauseItem = {
          id: `fav-${clause.clauseNumber}-${Date.now()}`,
          code: clause.code,
          clauseNumber: clause.clauseNumber,
          titleAr: clause.clauseTitleAr,
          titleEn: clause.clauseTitleEn,
          officialTextAr: clause.officialTextAr,
          officialTextEn: clause.officialTextEn,
          category: clause.category || 'عام',
          savedAt: safeTodayDateString(),
        };
        return [newFav, ...prev];
      }
    });
  };

  // Toggle favorite for Defect Observation
  const handleToggleFavoriteFinding = (finding: Finding, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setFavoriteObservations((prev) => {
      const exists = prev.some((o) => o.title === finding.title);
      if (exists) {
        return prev.filter((o) => o.title !== finding.title);
      } else {
        const newObs: FavoriteObservationItem = {
          id: `fav-obs-${Date.now()}`,
          title: finding.title,
          severity: finding.severity,
          sbcClauseRef: finding.sbcCodeReference,
          recommendedMethod: finding.rectificationPlan.method,
          savedAt: safeTodayDateString(),
        };
        return [newObs, ...prev];
      }
    });
  };

  // 1-Click Quick Copy for Finding details
  const handleCopyFindingText = (finding: Finding, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const textToCopy =
      language === 'ar'
        ? `[ملاحظة: ${finding.id}] ${finding.title}\n• الخطورة: ${finding.severity}\n• المرجع النظامي: ${finding.sbcCodeReference} (${finding.sbcCodeTitle})\n• الوصف البصري: ${finding.visualEvidence}\n• الإجراء المطلوب: ${finding.rectificationPlan.method}\n• خطوات التصحيح:\n${finding.rectificationPlan.steps.map((s, i) => `  ${i + 1}. ${s}`).join('\n')}`
        : `[Finding: ${finding.id}] ${finding.title}\n• Severity: ${finding.severity}\n• SBC Reference: ${finding.sbcCodeReference} (${finding.sbcCodeTitle})\n• Visual Evidence: ${finding.visualEvidence}\n• Required Rectification: ${finding.rectificationPlan.method}\n• Execution Steps:\n${finding.rectificationPlan.steps.map((s, i) => `  ${i + 1}. ${s}`).join('\n')}`;
    navigator.clipboard.writeText(textToCopy);
    setCopiedFindingId(finding.id);
    setTimeout(() => setCopiedFindingId(null), 2000);
  };

  // Blueprint Comparison Runner (guarantees both site photo and blueprint are rasterized/prepared and sent together)
  const handleRunBlueprintComparison = async (
    blueprintBase64: string,
    blueprintTitle: string,
    siteImageToUse?: string
  ): Promise<BlueprintComparisonResult | void> => {
    const siteImg = siteImageToUse || selectedImage;
    if (!siteImg) {
      throw new Error(
        language === 'ar'
          ? 'يرجى إرفاق صورة الموقع الميدانية أولاً لإجراء المقارنة مع المخطط.'
          : 'Please attach a site photo first to compare with the blueprint.'
      );
    }
    if (!blueprintBase64) {
      throw new Error(
        language === 'ar'
          ? 'يرجى اختيار أو رفع صورة المخطط المعتمد أولاً.'
          : 'Please select or upload an approved blueprint first.'
      );
    }

    if (blueprintCompareInFlightRef.current) {
      return;
    }

    if (siteImageToUse && siteImageToUse !== selectedImage) {
      setSelectedImage(siteImageToUse);
    }

    blueprintCompareInFlightRef.current = true;
    setIsBlueprintLoading(true);
    try {
      const [preparedSite, preparedBlueprint] = await Promise.all([
        prepareMediaForGeminiVision(siteImg, 2048, 0.92, false),
        prepareMediaForGeminiVision(blueprintBase64, 2048, 0.92, true),
      ]);

      const comparisonResultData: BlueprintComparisonResult = await compareBlueprintDirect({
        siteImageBase64: preparedSite.dataUrl,
        siteImageMimeType: preparedSite.mimeType,
        blueprintBase64: preparedBlueprint.dataUrl,
        blueprintMimeType: preparedBlueprint.mimeType,
        blueprintTitle,
        elementType: targetElementType,
        sbcCode: selectedCategory,
        language,
      });

      if (comparisonResultData) {
        const enrichedComparison: BlueprintComparisonResult = {
          ...comparisonResultData,
          engineerReviewStatus: comparisonResultData.engineerReviewStatus || 'pending_review',
        };
        if (activeResult) {
          const updated: InspectionResult = {
            ...activeResult,
            blueprintComparison: enrichedComparison,
            fieldInspectionBrief: enrichedComparison.fieldInspectionBrief || activeResult.fieldInspectionBrief,
          };
          setActiveResult(updated);
          onReportGenerated(updated);
        }
        return enrichedComparison;
      }
    } finally {
      blueprintCompareInFlightRef.current = false;
      setIsBlueprintLoading(false);
    }
  };

  // Update Signatures
  const handleUpdateSignatures = (signatures: TripleSignatures) => {
    if (activeResult) {
      const updated: InspectionResult = {
        ...activeResult,
        signatures,
      };
      setActiveResult(updated);
      onReportGenerated(updated);
    }
  };

  // Update Measurements
  const handleUpdateMeasurements = (measurements: MeasurementItem[]) => {
    if (activeResult) {
      const updated: InspectionResult = {
        ...activeResult,
        measurements,
      };
      setActiveResult(updated);
      onReportGenerated(updated);
    }
  };

  // Update Calibration Scale
  const handleUpdateCalibration = (calibration: CalibrationScale | null) => {
    if (activeResult) {
      const updated: InspectionResult = {
        ...activeResult,
        calibration: calibration || undefined,
      };
      setActiveResult(updated);
      onReportGenerated(updated);
    }
  };

  // Load Record from History
  const handleLoadHistoryRecord = (record: SavedInspectionRecord) => {
    const resolvedResult = record.result || record.fullResult;
    setSelectedImage(record.imageUrl || record.thumbnailUrl || resolvedResult?.imageUrl || null);
    if (resolvedResult) {
      setActiveResult(resolvedResult);
      onReportGenerated(resolvedResult);
      if (resolvedResult.findings && resolvedResult.findings.length > 0) {
        setSelectedFindingId(resolvedResult.findings[0].id);
      }
      if (resolvedResult.checklist) setInspectionChecklist(resolvedResult.checklist);
    }
    if (typeof record.latitude === 'number') setSiteLatitude(record.latitude);
    if (typeof record.longitude === 'number') setSiteLongitude(record.longitude);
    if (record.projectId) {
      const proj = projectFiles.find((p) => p.id === record.projectId);
      if (proj) handleSelectProject(proj);
    }
    setInspectionStatus('completed');
    setInspectionProgressStep(4);
    setInspectionCompletedAt(record.dateFormatted || record.timestamp?.slice(0, 16) || null);
    setInspectionError(null);
    setIsHistoryModalOpen(false);
  };

  // Run Vision AI Inspection from button trigger
  const handleRunInspection = () => {
    if (selectedImage) {
      executeInspection(selectedImage, selectedMimeType);
    }
  };

  // Process raw file from upload, drop or paste
  const processImageFile = async (file: File) => {
    stopCamera();
    const mime = file.type || 'image/jpeg';
    setSelectedMimeType(mime);

    const reader = new FileReader();
    reader.onload = async (e) => {
      const rawBase64 = e.target?.result as string;
      if (!rawBase64) return;
      const optimized = await compressImage(rawBase64);
      setSelectedImage(optimized);
      setSelectedFindingId(null);
      // Auto-trigger full SBC AI Inspection immediately on new photo
      executeInspection(optimized, mime);
    };
    reader.readAsDataURL(file);
  };

  // File Upload Handler
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  // Clipboard Paste Support (Ctrl+V / Cmd+V)
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            processImageFile(file);
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [selectedCategory, inspectorNotes, language, projectName, companyOrEntity, location, contractor, consultant, inspectorName, permitNumber]);

  // Drag & Drop Handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      processImageFile(file);
    }
  };

  // Camera handling
  const startCamera = async () => {
    setCameraError(null);
    try {
      if (!navigator?.mediaDevices?.getUserMedia) {
        throw new Error(
          language === 'ar'
            ? 'متصفحك لا يدعم الوصول المباشر لكاميرا الويب.'
            : 'Your browser does not support webcam access directly.'
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1920, min: 1280 },
          height: { ideal: 1080, min: 720 },
        },
      });

      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsCameraActive(true);
    } catch (err: any) {
      console.warn('Camera stream error:', err);
      setCameraError(
        language === 'ar'
          ? 'تعذر تشغيل الكاميرا مباشرة من داخل الإطار. يمكنك استخدام زر "رفع صورة جديدة" لاختيار صورة من جهازك.'
          : 'Could not access camera inside frame. You can use "Upload New Photo" instead.'
      );
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const capturePhoto = async () => {
    if (!videoRef.current) return;

    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    const vw = video.videoWidth || 1920;
    const vh = video.videoHeight || 1080;
    canvas.width = vw;
    canvas.height = vh;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
      setSelectedImage(dataUrl);
      setSelectedMimeType('image/jpeg');
      stopCamera();
      // Auto-trigger inspection on capture
      executeInspection(dataUrl, 'image/jpeg');
    }
  };

  // Helper to recalculate scorecard and status when findings change using weighted equation
  const recalculateScoreAndStatus = (findings: Finding[]) => {
    const criticalCount = findings.filter((f) => f.severity === 'critical').length;
    const mediumCount = findings.filter((f) => f.severity === 'medium').length;
    const minorCount = findings.filter((f) => f.severity === 'minor').length;

    const formulaData = calculateComplianceScoreAndEquation(
      criticalCount,
      mediumCount,
      minorCount,
      language,
      findings
    );

    const status = language === 'en' ? formulaData.statusTextEn : formulaData.statusTextAr;

    return {
      criticalCount,
      mediumCount,
      minorCount,
      score: formulaData.score,
      status,
      complianceFormula: formulaData.formulaBreakdown,
    };
  };

  // Open modal for adding a new finding
  const handleOpenAddFinding = () => {
    setEditingFindingId(null);
    setFormTitle('');
    setFormSeverity('critical');
    setFormSbcRef(language === 'ar' ? 'كود SBC 304 - بند 20.6.1.3' : 'SBC 304 - Clause 20.6.1.3');
    setFormSbcTitle(language === 'ar' ? 'كود المنشآت الخرسانية والتسليح' : 'Concrete Structures Code');
    setFormEvidence(language === 'ar' ? 'مشاهدة ميدانية مباشرة بالموقع أثناء استلام الأعمال.' : 'Direct site observation during inspection.');
    setFormRisk(language === 'ar' ? 'تأثير إنشائي على سلامة العنصر ومقاومة الأحمال والبيئة المحيطة.' : 'Structural risk impacting durability and load bearing capacity.');
    setFormRectMethod(language === 'ar' ? 'تطبيق المعالجة الهندسية المعتمدة وفق كود SBC بإشراف المهندس المراقب.' : 'Apply approved engineering rectification method per SBC code.');
    setFormRectMaterials(language === 'ar' ? 'مونة إصلاح غير منكمشة R4, دهان إيبوكسي زنكي' : 'Fiber-reinforced R4 mortar, zinc primer');
    setFormRectSteps(language === 'ar' ? 'تنظيف ومعالجة المنطقة المتضررة\nتطبيق مواد الربط المعتمدة\nإعادة الفحص والاستلام الهندسي' : 'Clean and prep surface\nApply bonding agent\nRe-inspect and verify');
    setFormMeasuredValue(language === 'ar' ? '18 مم' : '18 mm');
    setFormLimitValue(language === 'ar' ? 'الحد الأدنى 40 مم' : 'Minimum 40 mm');
    setFormVarianceText(language === 'ar' ? 'عجز 22 مم (-55%)' : 'Deficit 22 mm (-55%)');
    setFormMeasurementSource(language === 'ar' ? 'الصورة: قياس بصري بالمعايرة الميدانية' : 'Photo: Calibrated visual measurement');
    setFormClauseNumber('20.6.1.3');
    setFormIsMandatory(true);
    setFormFullClauseText(language === 'ar' ? 'يجب ألا يقل الغطاء الخرساني المحدد لحديد التسليح غير المعرض للعوامل الجوية عن 40 ملم للأعمدة والكمرات و75 ملم للأساسات.' : 'Specified concrete cover for rebar not exposed to weather shall be at least 40 mm for columns/beams and 75 mm for footings.');
    setFormTolerancesText(language === 'ar' ? 'التفاوت المسموح لا يتجاوز ±6 ملم بشرط ألا يقل الغطاء الفعلي عن ثلثي السمك المطلوب.' : 'Permissible tolerance shall not exceed ±6 mm.');
    setIsFindingModalOpen(true);
  };

  // Open modal for editing an existing finding
  const handleOpenEditFinding = (finding: Finding, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingFindingId(finding.id);
    setFormTitle(finding.title);
    setFormSeverity(finding.severity);
    setFormSbcRef(finding.sbcCodeReference);
    setFormSbcTitle(finding.sbcCodeTitle);
    setFormEvidence(finding.visualEvidence);
    setFormRisk(finding.technicalJustification);
    setFormRectMethod(finding.rectificationPlan.method);
    setFormRectMaterials(finding.rectificationPlan.materialsRequired.join(', '));
    setFormRectSteps(finding.rectificationPlan.steps.join('\n'));
    setFormMeasuredValue(finding.measuredValue || '');
    setFormLimitValue(finding.limitValue || '');
    setFormVarianceText(finding.varianceText || '');
    setFormMeasurementSource(finding.measurementSource || '');
    setFormClauseNumber(finding.clauseNumber || '');
    setFormIsMandatory(finding.isMandatory !== undefined ? finding.isMandatory : true);
    setFormFullClauseText(finding.fullClauseText || '');
    setFormTolerancesText(finding.tolerancesText || '');
    setIsFindingModalOpen(true);
  };

  // Save new or edited finding
  const handleSaveFinding = () => {
    if (!formTitle.trim() || !activeResult) return;

    const materialsArray = formRectMaterials
      .split(/[,،\n]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const stepsArray = formRectSteps
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    let updatedFindings: Finding[] = [];

    if (editingFindingId) {
      // Edit existing finding
      updatedFindings = activeResult.findings.map((f) => {
        if (f.id === editingFindingId) {
          return {
            ...f,
            title: formTitle.trim(),
            severity: formSeverity,
            sbcCodeReference: formSbcRef.trim(),
            sbcCodeTitle: formSbcTitle.trim(),
            visualEvidence: formEvidence.trim(),
            technicalJustification: formRisk.trim(),
            measuredValue: formMeasuredValue.trim() || f.measuredValue,
            limitValue: formLimitValue.trim() || f.limitValue,
            varianceText: formVarianceText.trim() || f.varianceText,
            measurementSource: formMeasurementSource.trim() || f.measurementSource,
            clauseNumber: formClauseNumber.trim() || f.clauseNumber,
            isMandatory: formIsMandatory,
            fullClauseText: formFullClauseText.trim() || f.fullClauseText,
            tolerancesText: formTolerancesText.trim() || f.tolerancesText,
            rectificationPlan: {
              method: formRectMethod.trim(),
              materialsRequired: materialsArray.length > 0 ? materialsArray : [language === 'ar' ? 'مواد معالجة معتمدة' : 'Approved materials'],
              steps: stepsArray.length > 0 ? stepsArray : [language === 'ar' ? 'إجراء الإصلاح حسب الأصول' : 'Perform standard repair'],
            },
          };
        }
        return f;
      });
    } else {
      // Add new finding
      const newIdNumber = activeResult.findings.length + 1;
      const newFinding: Finding = {
        id: `DEF-${newIdNumber.toString().padStart(2, '0')}`,
        title: formTitle.trim(),
        severity: formSeverity,
        sbcCodeReference: formSbcRef.trim(),
        sbcCodeTitle: formSbcTitle.trim(),
        visualEvidence: formEvidence.trim(),
        technicalJustification: formRisk.trim(),
        measuredValue: formMeasuredValue.trim() || (language === 'ar' ? '18 مم' : '18 mm'),
        limitValue: formLimitValue.trim() || (language === 'ar' ? 'الحد الأدنى 40 مم' : 'Min 40 mm'),
        varianceText: formVarianceText.trim() || (language === 'ar' ? 'عجز 22 مم (-55%)' : 'Deficit 22 mm (-55%)'),
        measurementSource: formMeasurementSource.trim() || (language === 'ar' ? 'الصورة: قياس بصري بالمعايرة الميدانية' : 'Photo: Calibrated visual measurement'),
        clauseNumber: formClauseNumber.trim() || '20.6.1.3',
        isMandatory: formIsMandatory,
        fullClauseText: formFullClauseText.trim() || (language === 'ar' ? 'يجب ألا يقل الغطاء الخرساني المحدد لحديد التسليح عن 40 ملم للأعمدة والكمرات و75 ملم للأساسات.' : 'Specified concrete cover for rebar shall be at least 40 mm.'),
        tolerancesText: formTolerancesText.trim() || (language === 'ar' ? 'التفاوت المسموح لا يتجاوز ±6 ملم' : 'Tolerance shall not exceed ±6 mm'),
        rectificationPlan: {
          method: formRectMethod.trim(),
          materialsRequired: materialsArray.length > 0 ? materialsArray : [language === 'ar' ? 'مواد معالجة معتمدة' : 'Approved materials'],
          steps: stepsArray.length > 0 ? stepsArray : [language === 'ar' ? 'إجراء الإصلاح حسب الأصول' : 'Perform standard repair'],
        },
        aiDraft: false,
        engineerReviewStatus: 'approved',
        reviewedBy: inspectorName,
        reviewedAt: new Date().toISOString(),
        mapLocation: {
          latitude: siteLatitude,
          longitude: siteLongitude,
          gpsAccuracyMeters: siteGpsAccuracy,
          locationName: location,
          gridReference: currentGridReference,
          capturedAt: siteCapturedAt,
          projectName,
          elementCategory: activeResult.summary?.elementCategory || targetElementType,
        },
        boundingBox: {
          ymin: 25 + (newIdNumber * 8) % 50,
          xmin: 25 + (newIdNumber * 10) % 50,
          ymax: 55 + (newIdNumber * 8) % 40,
          xmax: 55 + (newIdNumber * 10) % 40,
        },
      };
      updatedFindings = [...activeResult.findings, newFinding];
    }

    const { criticalCount, mediumCount, minorCount, score, status, complianceFormula } = recalculateScoreAndStatus(updatedFindings);

    const updatedResult: InspectionResult = {
      ...activeResult,
      summary: {
        ...activeResult.summary,
        criticalDefectsCount: criticalCount,
        mediumDefectsCount: mediumCount,
        minorDefectsCount: minorCount,
        complianceScore: score,
        overallStatus: status,
        complianceFormula,
      },
      findings: updatedFindings,
    };

    const enriched = enrichInspectionResultWithAccuracyStandards(updatedResult, Boolean(updatedResult.blueprintComparison), language);
    setActiveResult(enriched);
    onReportGenerated(enriched);
    setIsFindingModalOpen(false);
  };

  // Delete a finding
  const handleDeleteFinding = (findingId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!activeResult) return;

    const updatedFindings = activeResult.findings.filter((f) => f.id !== findingId);
    const { criticalCount, mediumCount, minorCount, score, status, complianceFormula } = recalculateScoreAndStatus(updatedFindings);

    const updatedResult: InspectionResult = {
      ...activeResult,
      summary: {
        ...activeResult.summary,
        criticalDefectsCount: criticalCount,
        mediumDefectsCount: mediumCount,
        minorDefectsCount: minorCount,
        complianceScore: score,
        overallStatus: status,
        complianceFormula,
      },
      findings: updatedFindings,
    };

    if (selectedFindingId === findingId) {
      setSelectedFindingId(updatedFindings[0]?.id || null);
    }

    const enriched = enrichInspectionResultWithAccuracyStandards(updatedResult, Boolean(updatedResult.blueprintComparison), language);
    setActiveResult(enriched);
    onReportGenerated(enriched);
  };

  // Handle adding quick preset text to inspector notes
  const handleAddPresetToNotes = (presetText: string) => {
    setInspectorNotes((prev) => {
      if (!prev.trim()) return presetText;
      return `${prev}\n• ${presetText}`;
    });
  };

  // Severity color helpers
  const getSeverityBadge = (severity: SeverityLevel) => {
    switch (severity) {
      case 'critical':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-rose-500/20 text-rose-300 border border-rose-500/40">
            
            {t('severityCritical')}
          </span>
        );
      case 'medium':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-amber-500/20 text-amber-300 border border-amber-500/40">
            
            {t('severityMedium')}
          </span>
        );
      case 'minor':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-purple-500/20 text-purple-300 border border-purple-500/40">
            
            {t('severityMinor')}
          </span>
        );
      case 'compliant':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
            
            {t('severityCompliant')}
          </span>
        );
    }
  };

  const getSeverityBorderColor = (severity: SeverityLevel, isSelected: boolean) => {
    if (isSelected) {
      return severity === 'critical'
        ? 'border-rose-500 bg-rose-950/40 ring-2 ring-rose-500/80 shadow-lg shadow-rose-900/30'
        : severity === 'medium'
        ? 'border-amber-500 bg-amber-950/40 ring-2 ring-amber-500/80 shadow-lg shadow-amber-900/30'
        : 'border-purple-500 bg-purple-950/40 ring-2 ring-purple-500/80 shadow-lg shadow-purple-900/30';
    }
    return severity === 'critical'
      ? 'border-rose-900/50 hover:border-rose-700/80 bg-[#0e1526]'
      : severity === 'medium'
      ? 'border-amber-900/50 hover:border-amber-700/80 bg-[#0e1526]'
      : 'border-purple-900/50 hover:border-purple-700/80 bg-[#0e1526]';
  };

  const filteredFindings =
    activeResult?.findings.filter((f) => {
      const matchSeverity = severityFilter === 'all' || f.severity === severityFilter;
      const matchCategory =
        !selectedCategory ||
        selectedCategory === 'all' ||
        (f.sbcCodeReference && f.sbcCodeReference.toLowerCase().includes(selectedCategory.toLowerCase())) ||
        (f.title && f.title.toLowerCase().includes(selectedCategory.toLowerCase())) ||
        (f.sbcCodeTitle && f.sbcCodeTitle.toLowerCase().includes(selectedCategory.toLowerCase()));
      return matchSeverity && matchCategory;
    }) || [];

  return (
    <div dir={dir} className="space-y-6 pb-12">
      {/* Architectural Hero (Matching User's Provided Reference Identity & Layout) */}
      <ArchitecturalHero
        onStartInspection={handleStartInspection}
        onExploreFeatures={() => {
          if (onOpenFeaturesModal) {
            onOpenFeaturesModal();
          } else {
            setLocalFeaturesModalOpen(true);
          }
        }}
      />

      {/* Executive Engineering Operations Dashboard */}
      <EngineeringDashboard
        projects={projectFiles}
        activeProjectId={activeProjectId}
        historyRecords={historyRecords}
        dailyReports={dailyReports}
        onSelectProject={(id) => {
          const found = projectFiles.find((p) => p.id === id);
          if (found) handleSelectProject(found);
        }}
        onStartInspection={handleStartInspection}
        onOpenInspectionRecord={(rec) => {
          handleLoadHistoryRecord(rec);
          handleStartInspection();
        }}
        onOpenProjectsManager={() => setIsProjectsModalOpen(true)}
        onOpenNcrLog={(all) => {
          setNcrScopeMode(all ? 'all' : 'active');
          setIsRectificationModalOpen(true);
        }}
        onOpenDailyReports={() => setIsDailyReportsOpen(true)}
        onOpenMap={() => setIsSiteMapModalOpen(true)}
        onResetDemoData={handleResetDemoData}
      />

      {/* Quick Interactive Engineering Test Cases Bar (Hide/Show Toggleable - Default Hidden) */}
      {!showQuickCases ? (
        <div className="flex items-center justify-start px-1">
          <button
            id="btn-show-quick-cases"
            type="button"
            onClick={toggleQuickCases}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-800/90 bg-[#090f1d]/90 hover:bg-slate-800 text-slate-400 hover:text-amber-300 text-xs font-semibold transition-all cursor-pointer shadow-sm hover:border-amber-500/40 group active:scale-95"
            title={language === 'ar' ? 'انقر لإظهار شريط حالات الفحص الهندسية النموذجية' : 'Click to display standard engineering test cases bar'}
          >
            
            
            <span>{t('quickCasesLabel').replace(':', '')}</span>
            <span className="px-1.5 py-0.5 rounded-md text-[10px] bg-slate-800/90 text-amber-400 font-mono border border-slate-700/60">
              {currentSampleCases.length}
            </span>
            <span className="text-[11px] text-slate-400 group-hover:text-amber-300 flex items-center gap-1">
              
              <span>{language === 'ar' ? 'إظهار' : 'Show'}</span>
            </span>
            
          </button>
        </div>
      ) : (
        <div className="bg-[#090f1d] p-3.5 sm:p-4 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs shadow-lg transition-all animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-2">
            
            
            <span className="text-slate-300 font-bold">{t('quickCasesLabel')}</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-800 text-amber-400 font-mono border border-slate-700">
              {currentSampleCases.length} {language === 'ar' ? 'حالات' : 'cases'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {currentSampleCases.map((sample) => (
              <button
                key={sample.id}
                onClick={() => handleSelectSampleCase(sample)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  selectedImage === sample.imageUrl
                    ? 'bg-gradient-to-r from-[#e5b842] to-[#dfa938] text-slate-950 border-amber-400 shadow-md shadow-amber-500/20'
                    : 'bg-[#0f172a] text-slate-300 border-slate-700/70 hover:border-amber-500/50 hover:bg-slate-800'
                }`}
              >
                {sample.title.split('-')[0].slice(0, 32)}
              </button>
            ))}

            {/* Close / Hide Button */}
            <button
              id="btn-hide-quick-cases"
              type="button"
              onClick={toggleQuickCases}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-700/80 bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold transition-all cursor-pointer shadow-sm hover:border-slate-600 active:scale-95"
              title={language === 'ar' ? 'إغلاق وإخفاء شريط الحالات' : 'Close and hide test cases bar'}
            >
              
              <span>{language === 'ar' ? 'إخفاء' : 'Hide'}</span>
              
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 🎛️ ORGANIZED 4-GROUP ENGINEERING CONTROL CENTER (مركز العمليات والتحكم) */}
      {/* ========================================================================= */}
      <div id="inspection-workspace" className="bg-[#090e1a] rounded-3xl p-5 sm:p-6 border border-slate-800 shadow-2xl scroll-mt-24 space-y-5">
        
        {/* Workspace Top Header Bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-amber-400 font-black">
                  {language === 'ar' ? 'منظومة التفتيش والاعتماد الذكي وفق كود البناء السعودي' : 'Smart Inspection & Compliance System (SBC)'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-300 font-mono border border-emerald-500/30">
                  v2.8 المعتمدة
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-black text-white">
                {language === 'ar' ? 'مركز التحكم والعمليات الميدانية' : 'Engineering Control & Operations Center'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Sample Cases Toggle Button in Header */}
            <button
              id="btn-header-quick-cases-toggle"
              type="button"
              onClick={toggleQuickCases}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                showQuickCases
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-sm'
                  : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700'
              }`}
              title={
                showQuickCases
                  ? (language === 'ar' ? 'إخفاء شريط الحالات النموذجية' : 'Hide Sample Cases')
                  : (language === 'ar' ? 'إظهار شريط الحالات الهندسية النموذجية' : 'Show Sample Cases')
              }
            >
              
              <span>{language === 'ar' ? 'الحالات النموذجية' : 'Sample Cases'}</span>
              
            </button>

            <button
              id="btn-projects-archive-sidebar"
              onClick={() => {
                setSidebarInitialTab('projects');
                setSidebarOpen(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs transition-all shadow-md shadow-amber-500/20 cursor-pointer hover:scale-[1.02] active:scale-95"
              title={language === 'ar' ? 'فتح القائمة الجانبية لحفظ المشاريع واستدعاء أي تقرير سابق' : 'Projects & Past Reports Archive Sidebar'}
            >
              
              <span>{language === 'ar' ? 'أرشيف المشاريع' : 'Projects Archive'}</span>
              <span className="w-4 h-4 rounded-full bg-slate-950/25 text-slate-950 text-[10px] flex items-center justify-center font-black">
                {projectFiles.length}
              </span>
            </button>

            {/* قسم المعايير والكودات في القائمة الجانبية لـ مراقب الموقع الهندسي فقط — محجوب تماماً في تطبيق الرؤيا */}
            {!isRuya && (
              <button
                id="btn-sidebar-standards-codes"
                onClick={() => {
                  setSidebarInitialTab('standards');
                  setSidebarOpen(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-sky-300 border border-sky-500/40 font-bold text-xs transition-all shadow-sm cursor-pointer hover:border-sky-400 active:scale-95"
                title={language === 'ar' ? 'فتح قسم المعايير والكودات في القائمة الجانبية: الكود السعودي SBC والكود الأمريكي ومقارنة المعايير' : 'Open Standards & Codes in Sidebar'}
              >
                
                <span>{language === 'ar' ? 'المعايير والكودات' : 'Codes'}</span>
              </button>
            )}

            {/* واجهة طلب الوصول — تفعيل خياري «آلة تصوير» و«الموقع الجغرافي» ليظلا مفتوحين دائماً ✅ */}
            {!isRuya && (
              <button
                id="btn-access-permissions-modal"
                onClick={() => setIsAccessModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl bg-gradient-to-r from-emerald-950/90 to-teal-950/90 hover:bg-emerald-900 text-emerald-300 border border-emerald-500/50 font-bold text-xs transition-all duration-150 ease-out shadow-sm cursor-pointer hover:border-emerald-400 active:scale-[0.97]"
                title={language === 'ar' ? 'واجهة طلب الوصول: الكاميرا والموقع الجغرافي' : 'Access Permissions: Camera & Geolocation'}
              >
                
                <span>{language === 'ar' ? 'طلب الوصول' : 'Access'}</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsProjectDetailsExpanded(!isProjectDetailsExpanded)}
              className="flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.97]"
              title={language === 'ar' ? 'إظهار / إخفاء حقول بيانات المشروع والجهات' : 'Toggle Project Fields'}
            >
              
              <span>{isProjectDetailsExpanded ? (language === 'ar' ? 'طي البيانات' : 'Collapse Info') : (language === 'ar' ? 'بيانات المشروع' : 'Project Info')}</span>
              
            </button>

            {/* Top Bar Compact / Expanded View Toggle Button */}
            <button
              id="btn-topbar-compact-toggle"
              type="button"
              onClick={() => setIsTopBarCompact((prev) => !prev)}
              className={`flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl text-xs font-bold transition-all duration-150 ease-out cursor-pointer border shadow-sm active:scale-[0.97] ${
                isTopBarCompact
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 hover:bg-cyan-500/30'
                  : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700'
              }`}
              title={
                isTopBarCompact
                  ? (language === 'ar' ? 'توسيع الشريط وعرض الكروت التفصيلية الكاملة' : 'Expand Toolbar to full cards')
                  : (language === 'ar' ? 'ضغط الشريط وعرض الأيقونات فقط (واجهة نظيفة وأنيقة)' : 'Compact Toolbar to icons only')
              }
            >
              {isTopBarCompact ? (
                <>
                  
                  <span>{language === 'ar' ? 'توسيع الشريط' : 'Expand Toolbar'}</span>
                </>
              ) : (
                <>
                  
                  <span>{language === 'ar' ? 'شريط مضغوط' : 'Compact Bar'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* شريط الميزات الأساسية لمراقب الموقع الهندسي فقط */}
        {!isRuya && (
          <div className="rounded-2xl p-2.5 bg-gradient-to-r from-[#0d162d] via-[#101b35] to-[#0d162d] border border-amber-500/35 shadow-xl backdrop-blur-md mb-3 flex flex-wrap items-center justify-between gap-2.5 animate-in fade-in duration-300">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                
                <span>{language === 'ar' ? 'الميزات الأساسية لمراقب الموقع:' : 'Site Inspector Essential Suite:'}</span>
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                id="btn-ocr-image-to-text"
                onClick={() => setIsImageToTextModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl bg-slate-900/90 hover:bg-slate-800 text-amber-300 hover:text-amber-200 border border-amber-500/40 text-xs font-bold transition-all duration-150 ease-out cursor-pointer shadow-sm active:scale-[0.97]"
                title={language === 'ar' ? 'تحويل الصور إلى نصوص — لقراءة الجداول والملاحظات الميدانية من الصور' : 'Image to Text / OCR'}
              >
                
                <span>{language === 'ar' ? 'تحويل الصور لنصوص' : 'Image to Text'}</span>
              </button>

              <button
                type="button"
                id="btn-map-data-link"
                onClick={() => setIsSiteMapModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl bg-slate-900/90 hover:bg-slate-800 text-cyan-300 hover:text-cyan-200 border border-cyan-500/40 text-xs font-bold transition-all duration-150 ease-out cursor-pointer shadow-sm active:scale-[0.97]"
                title={language === 'ar' ? 'ربط بيانات الخرائط — لتحديد مواقع الملاحظات والعيوب بدقة في الموقع' : 'Map Data Integration'}
              >
                
                <span>{language === 'ar' ? 'ربط بيانات الخرائط' : 'Map Data'}</span>
              </button>

              <button
                type="button"
                id="btn-gemini-assistant"
                onClick={() => setIsAssistantModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl bg-gradient-to-r from-blue-600/30 to-indigo-600/30 hover:from-blue-600/50 hover:to-indigo-600/50 text-sky-200 border border-blue-500/50 text-xs font-black transition-all duration-150 ease-out cursor-pointer shadow-sm active:scale-[0.97]"
                title={language === 'ar' ? 'مساعد ذكي (Gemini) — للإجابة الفورية عن الكودات والمعايير الهندسية' : 'Gemini Engineering Assistant'}
              >
                
                <span>{language === 'ar' ? 'مساعد ذكي (Gemini)' : 'Gemini AI'}</span>
              </button>

              <button
                type="button"
                id="btn-voice-to-text"
                onClick={() => setIsVoiceNotesModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl bg-slate-900/90 hover:bg-slate-800 text-purple-300 hover:text-purple-200 border border-purple-500/40 text-xs font-bold transition-all duration-150 ease-out cursor-pointer shadow-sm active:scale-[0.97]"
                title={language === 'ar' ? 'تحويل الصوت إلى نص — لتسجيل الملاحظات الميدانية صوتياً وتحويلها لتقارير مكتوبة' : 'Voice to Text Dictation'}
              >
                
                <span>{language === 'ar' ? 'تحويل الصوت لنص' : 'Voice to Text'}</span>
              </button>

              <button
                type="button"
                id="btn-engineering-search"
                onClick={() => setIsEngineeringSearchModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl bg-slate-900/90 hover:bg-slate-800 text-emerald-300 hover:text-emerald-200 border border-emerald-500/40 text-xs font-bold transition-all duration-150 ease-out cursor-pointer shadow-sm active:scale-[0.97]"
                title={language === 'ar' ? 'البحث الهندسي — لجلب المراجع والمواصفات الفنية بسرعة' : 'Fast Engineering Search'}
              >
                
                <span>{language === 'ar' ? 'البحث الهندسي' : 'Code Search'}</span>
              </button>

              <button
                type="button"
                id="btn-access-bar"
                onClick={() => setIsAccessModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl bg-emerald-950/70 hover:bg-emerald-900 text-emerald-300 border border-emerald-500/50 text-xs font-bold transition-all duration-150 ease-out cursor-pointer shadow-sm active:scale-[0.97]"
                title={language === 'ar' ? 'واجهة طلب الوصول: الكاميرا والموقع الجغرافي' : 'Access Permissions'}
              >
                
                <span>{language === 'ar' ? 'طلب الوصول: نشط' : 'Access: Active'}</span>
              </button>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* COMPACT TOP BAR RIBBON (Default) vs EXPANDED 4 CARDS      */}
        {/* ========================================================= */}
        {isTopBarCompact ? (
          <div className="group/topbar rounded-2xl p-2.5 bg-gradient-to-r from-[#060b17] via-[#0b1424] to-[#060b17] border border-slate-800 shadow-2xl backdrop-blur-md transition-all duration-300">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              
              {/* Cluster 1: إدارة المخططات والصور (Emerald) */}
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-emerald-950/40 border border-emerald-500/30">
                <span className="w-2 h-2 rounded-full bg-emerald-400 ml-1 mr-0.5" />
                
                {/* 📂 مكتبة المخططات */}
                <button
                  type="button"
                  onClick={onNavigateToLibrary}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs font-black transition-all cursor-pointer shadow-sm active:scale-95"
                  title={language === 'ar' ? 'الانتقال إلى مكتبة المخططات الهندسية والمجلدات' : 'Open Blueprint Library & Folders'}
                >
                  
                  <span className="text-[11px] whitespace-nowrap">
                    {language === 'ar' ? 'المكتبة' : 'Library'}
                  </span>
                </button>

                {/* ⬆️ رفع مخطط جديد */}
                <button
                  type="button"
                  onClick={() => setIsUploadBlueprintModalOpen(true)}
                  className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-emerald-950 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95"
                  title={language === 'ar' ? 'رفع وتصنيف مخطط هندسي جديد بالذكاء الاصطناعي' : 'Upload New Blueprint'}
                >
                  <span className="text-[11px] font-bold">{language === "ar" ? "رفع مخطط" : "Upload"}</span>
                </button>

                {/* 📸 رفع صورة الموقع */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1 p-1.5 rounded-lg bg-slate-900/90 hover:bg-emerald-950 text-emerald-200 border border-emerald-500/30 text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95"
                  title={language === 'ar' ? 'رفع صورة من جهازك لموقع الفحص' : 'Upload Site Photo'}
                >
                  
                  <span className="inline text-[11px] whitespace-nowrap text-amber-200">
                    {language === 'ar' ? 'صورة' : 'Photo'}
                  </span>
                </button>

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  accept="image/*"
                  className="hidden"
                />

                {/* 📷 الكاميرا الميدانية */}
                {!isCameraActive ? (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-emerald-950 text-pink-400 border border-emerald-500/30 text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95"
                    title={language === 'ar' ? 'تشغيل كاميرا البث المباشر الميدانية' : 'Start Live Camera'}
                  >
                    <span className="text-[11px] font-bold">{language === "ar" ? "كاميرا" : "Camera"}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="p-1.5 rounded-lg bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-600 text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95"
                    title={language === 'ar' ? 'إيقاف الكاميرا' : 'Stop Camera'}
                  >
                    <span className="text-[11px] font-bold">{language === "ar" ? "إيقاف" : "Stop"}</span>
                  </button>
                )}

                {/* 🔄 مقارنة المخطط بالصورة */}
                <button
                  type="button"
                  onClick={() => setIsBlueprintModalOpen(true)}
                  className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-emerald-950 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95"
                  title={language === 'ar' ? 'مقارنة المخطط بالصورة ومطابقة الأبعاد' : 'Compare with Blueprint'}
                >
                  <span className="text-[11px] font-bold">{language === "ar" ? "مقارنة" : "Compare"}</span>
                </button>

                {/* حذف الصورة إن وجدت */}
                {selectedImage && (
                  <button
                    type="button"
                    onClick={handleClearImage}
                    className="p-1.5 rounded-lg bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-700/60 text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95"
                    title={language === 'ar' ? 'حذف الصورة الحالية' : 'Clear Photo'}
                  >
                    <span className="text-[11px] font-bold">{language === "ar" ? "حذف" : "Del"}</span>
                  </button>
                )}
              </div>

              {/* Cluster 2: 🟠 التحليل والمطابقة (Amber / Orange) */}
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-amber-950/40 border border-amber-500/30">
                <span className="w-2 h-2 rounded-full bg-amber-400 ml-1 mr-0.5" />

                {/* ✅ مطابقة المواصفات والبنود */}
                <button
                  type="button"
                  onClick={() => {
                    if (selectedImage) handleRunInspection();
                    else fileInputRef.current?.click();
                  }}
                  disabled={isAnalyzing}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs transition-all shadow-md shadow-amber-500/20 cursor-pointer disabled:opacity-50 active:scale-95"
                  title={language === 'ar' ? 'بدء الفحص الآلي والمطابقة الشاملة مع بنود كود البناء السعودي' : 'Run Full Automated Inspection'}
                >
                  
                  <span className="text-[11px] whitespace-nowrap">
                    {language === 'ar' ? 'فحص ومطابقة' : 'Inspect'}
                  </span>
                </button>

                {/* اختيار العنصر الإنشائي المستهدف */}
                <select
                  value={targetElementType}
                  onChange={(e) => setTargetElementType(e.target.value as StructuralElementType)}
                  className="bg-[#141009] border border-amber-500/40 text-amber-200 text-xs rounded-lg px-2 py-1.5 focus:outline-none focus:border-amber-400 font-bold cursor-pointer max-w-[130px]"
                  title={language === 'ar' ? 'فحص التسليح والمواد (نوع العنصر المستهدف)' : 'Target Element Type'}
                >
                  <option value="columns"> {t('elementColumns')}</option>
                  <option value="footings_raft"> {t('elementFootings')}</option>
                  <option value="beams"> {t('elementBeams')}</option>
                  <option value="slabs"> {t('elementSlabs')}</option>
                  <option value="shear_walls_tanks"> {t('elementShearWalls')}</option>
                  <option value="tie_beams"> {t('elementTieBeams')}</option>
                  <option value="stairs"> {t('elementStairs')}</option>
                  <option value="roads_pavements"> {t('elementRoadsPavements')}</option>
                  <option value="earthworks"> {t('elementEarthworks')}</option>
                  <option value="mep"> {t('elementMEP')}</option>
                  <option value="finishes"> {t('elementFinishes')}</option>
                  <option value="general"> {t('elementGeneral')}</option>
                </select>

                {/* 📐 قياس الأبعاد والانحرافات */}
                <button
                  type="button"
                  onClick={() => setIsMeasurementActive(!isMeasurementActive)}
                  className={`p-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer hover:scale-105 active:scale-95 ${
                    isMeasurementActive
                      ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm font-black'
                      : 'bg-[#141009] hover:bg-amber-950/60 text-amber-300 border-amber-500/30'
                  }`}
                  title={language === 'ar' ? 'تفعيل أدوات القياس والرسم وميزان الماء والشاقول' : t('measurementTool')}
                >
                  <span className="text-[11px] font-bold">{language === "ar" ? "قياس" : "Measure"}</span>
                </button>

                {/* نسبة التطابق الإجمالية */}
                {activeResult && (
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-black font-mono border ${
                      activeResult.summary.complianceScore >= 85
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : activeResult.summary.complianceScore >= 70
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                    }`}
                    title={language === 'ar' ? 'نسبة التطابق الكلية' : 'Compliance Score'}
                  >
                    {activeResult.summary.complianceScore}%
                  </span>
                )}
              </div>

              {/* Cluster 3: 🔵 بيانات وأدوات الموقع (Sky / Blue) */}
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-sky-950/40 border border-sky-500/30">
                <span className="w-2 h-2 rounded-full bg-sky-400 ml-1 mr-0.5" />

                {/* 🏢 بيانات المشاريع */}
                <button
                  type="button"
                  onClick={() => setIsProjectsModalOpen(true)}
                  className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-sky-950 text-sky-200 border border-sky-500/30 text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95"
                  title={language === 'ar' ? 'إدارة ملفات المشاريع المستقلة وبيانات الجهات' : 'Isolated Project Files Dossier'}
                >
                  <span className="text-[11px] font-bold">{language === "ar" ? "المشاريع" : "Projects"}</span>
                </button>

                {/* 📋 الكود السعودي SBC */}
                <button
                  type="button"
                  onClick={() => setIsSbcModalOpen(true)}
                  className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-sky-950 text-sky-200 border border-sky-500/30 text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95"
                  title={language === 'ar' ? 'استعراض موسوعة بنود كود البناء السعودي SBC' : 'Browse Saudi Building Code'}
                >
                  <span className="text-[11px] font-bold">{language === "ar" ? "الكود" : "SBC"}</span>
                </button>

                <button
                  type="button"
                  id="btn-site-map-tool-compact"
                  onClick={() => setIsSiteMapModalOpen(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-cyan-950 via-sky-950 to-blue-950 hover:from-cyan-900 hover:to-blue-900 text-cyan-200 border border-cyan-400/50 text-xs font-black shadow-sm transition-all duration-150 ease-out cursor-pointer active:scale-[0.97]"
                  title={language === 'ar' ? 'أداة القمر الصناعي وعرض الخريطة التفاعلية' : 'Satellite & Map Viewer Tool'}
                >
                  
                  <span className="text-[11px] whitespace-nowrap text-white font-black">
                    {language === 'ar' ? 'قمر صناعي' : 'Satellite'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleGetGpsLocation}
                  disabled={isLocatingGps}
                  className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-sky-950 text-sky-200 border border-sky-500/30 text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.97]"
                  title={language === 'ar' ? 'قراءة إحداثيات الموقع الحالي عبر GPS' : 'Detect current GPS coordinates'}
                >
                  <span className="text-[11px] font-bold">{language === "ar" ? "تحديث" : "Sync"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsNasaModalOpen(true)}
                  className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-sky-950 text-cyan-300 border border-sky-500/30 text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.97]"
                  title={language === 'ar' ? 'الصورة الجوية وبيانات الأقمار الصناعية' : 'Satellite & Aerial Imagery'}
                >
                  <span className="text-[11px] font-bold">{language === "ar" ? "جوية" : "Aerial"}</span>
                </button>

                {/* ⚙️ الإعدادات والتفضيلات */}
                <button
                  type="button"
                  onClick={onOpenFeaturesModal}
                  className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-sky-950 text-sky-300 border border-sky-500/30 text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95"
                  title={language === 'ar' ? 'ضبط إعدادات التفتيش وتفضيلات الفحص الذكي' : 'Inspection Preferences'}
                >
                  <span className="text-[11px] font-bold">{language === "ar" ? "إعدادات" : "Settings"}</span>
                </button>
              </div>

              {/* Cluster 4: 🟣 التقارير والمتابعة (Purple / Indigo) */}
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-purple-950/40 border border-purple-500/30">
                <span className="w-2 h-2 rounded-full bg-purple-400 ml-1 mr-0.5" />

                {/* تقرير PDF */}
                <button
                  type="button"
                  onClick={handleGuardedOpenReportModal}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs shadow-sm cursor-pointer hover:scale-105 active:scale-95 transition-all"
                  title={language === 'ar' ? 'توليد وتصدير التقرير الهندسي الرسمي المعتمد بصيغة PDF' : 'Generate and Export Official PDF Report'}
                >
                  
                  <span className="text-[11px] whitespace-nowrap">
                    {language === 'ar' ? 'تقرير PDF' : 'PDF Report'}
                  </span>
                </button>

                {/* 📜 سجل المتابعة والتصحيح */}
                <button
                  type="button"
                  onClick={() => setIsRectificationModalOpen(true)}
                  className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-purple-950 text-purple-200 border border-purple-500/30 text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95"
                  title={language === 'ar' ? 'سجل متابعة الملاحظات قبل وبعد التصحيح والتجاوب الميداني' : 'Rectification Tracking Log'}
                >
                  <span className="text-[11px] font-bold">{language === "ar" ? "متابعة" : "Track"}</span>
                </button>

                {/* ⭐ المفضلات */}
                <button
                  type="button"
                  onClick={() => setIsFavoritesDrawerOpen(true)}
                  className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-purple-950 text-purple-200 border border-purple-500/30 text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95 relative"
                  title={language === 'ar' ? 'قائمة البنود والملاحظات المفضلة والمحفوظة للمرجع السريع' : t('favorites')}
                >
                  <span className="text-[11px] font-bold">{language === "ar" ? "حفظ" : "Fav"}</span>
                  {(favoriteClauses.length > 0 || favoriteObservations.length > 0) && (
                    <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-500 text-slate-950 text-[9px] font-black flex items-center justify-center">
                      {favoriteClauses.length + favoriteObservations.length}
                    </span>
                  )}
                </button>

                {/* ✍️ التوقيع الثلاثي */}
                <button
                  type="button"
                  onClick={() => setIsSignaturesModalOpen(true)}
                  className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-purple-950 text-purple-200 border border-purple-500/30 text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95"
                  title={language === 'ar' ? 'التوقيع الرقمي الثلاثي (المفتش، المقاول، الاستشاري)' : t('digitalSignatures')}
                >
                  <span className="text-[11px] font-bold">{language === "ar" ? "التوقيع" : "Sign"}</span>
                </button>

                {/* 🕒 الأرشيف */}
                <button
                  type="button"
                  onClick={() => setIsHistoryModalOpen(true)}
                  className="p-1.5 rounded-lg bg-slate-900/90 hover:bg-purple-950 text-purple-300 border border-purple-500/30 text-xs font-bold transition-all cursor-pointer hover:scale-105 active:scale-95"
                  title={language === 'ar' ? 'سجل العمليات والفحوصات السابقة' : t('historyLog')}
                >
                  <span className="text-[11px] font-bold">{language === "ar" ? "الأرشيف" : "Log"}</span>
                </button>
              </div>

            </div>
          </div>
        ) : (
          /* The 4 Distinct Visual Action Groups (Full Expanded Cards View) */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 animate-in fade-in duration-200">
          
          {/* ========================================================= */}
          {/* 🟢 المجموعة الأولى — إدارة المخططات والصور (Green / Emerald) */}
          {/* ========================================================= */}
          <div className="rounded-2xl p-4 bg-gradient-to-b from-emerald-950/40 via-[#0b161e] to-slate-950/80 border border-emerald-500/30 flex flex-col justify-between shadow-lg hover:border-emerald-500/50 transition-all space-y-3">
            <div>
              {/* Group Title & Header */}
              <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-emerald-500/20">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50" />
                  <h3 className="text-xs sm:text-sm font-black text-emerald-300">
                    {language === 'ar' ? 'إدارة المخططات والصور' : 'Blueprints & Site Photos'}
                  </h3>
                </div>
                <span className="text-[10px] text-emerald-400/80 font-bold">
                  {language === 'ar' ? 'الملفات والمجلدات' : 'Files & Folders'}
                </span>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onNavigateToLibrary}
                  className="w-full flex items-center justify-between px-3 py-2 min-h-[38px] rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs transition-all duration-150 ease-out shadow-md shadow-emerald-500/25 cursor-pointer active:scale-[0.98]"
                  title={language === 'ar' ? 'الانتقال إلى مكتبة المخططات الهندسية والمجلدات والمحفوظات' : 'Open Blueprint Library & Folders'}
                >
                  <div className="flex items-center gap-2">
                    
                    <span>{language === 'ar' ? 'مكتبة المخططات' : 'Blueprint Library'}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-slate-950/20 text-slate-950 text-[10px] font-bold">
                    {language === 'ar' ? 'المجلدات والمحفوظات' : 'Folders & Archive'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsUploadBlueprintModalOpen(true)}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-emerald-950/70 hover:bg-emerald-900/90 text-emerald-200 border border-emerald-500/40 text-xs font-bold transition-all duration-150 ease-out shadow-sm cursor-pointer active:scale-[0.98]"
                  title={language === 'ar' ? 'رفع وتصنيف مخطط هندسي جديد عبر الذكاء الاصطناعي' : 'Upload and classify new blueprint'}
                >
                  
                  <span>{language === 'ar' ? 'رفع مخطط جديد' : 'Upload New Blueprint'}</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 min-h-[38px] rounded-xl bg-slate-900/90 hover:bg-emerald-950 text-emerald-200 border border-emerald-500/30 text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.98]"
                    title={language === 'ar' ? 'رفع صورة من جهازك لموقع الفحص' : 'Upload photo from device'}
                  >
                    
                    <span>{language === 'ar' ? 'رفع صورة الموقع' : 'Site Photo'}</span>
                  </button>

                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    accept="image/*"
                    className="hidden"
                  />

                  {!isCameraActive ? (
                    <button
                      type="button"
                      onClick={startCamera}
                      className="px-2.5 py-1.5 min-h-[38px] rounded-xl bg-emerald-950/60 hover:bg-emerald-900 text-emerald-300 border border-emerald-500/40 text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.97]"
                      title={language === 'ar' ? 'تشغيل كاميرا البث المباشر الميدانية' : 'Start live camera'}
                    >
                      <span className="text-[11px] font-bold">{language === "ar" ? "كاميرا" : "Camera"}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="px-2.5 py-1.5 min-h-[38px] rounded-xl bg-rose-950 hover:bg-rose-900 text-rose-200 border border-rose-600 text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.97]"
                      title={language === 'ar' ? 'إيقاف الكاميرا' : 'Stop camera'}
                    >
                      <span className="text-[11px] font-bold">{language === "ar" ? "إيقاف" : "Stop"}</span>
                    </button>
                  )}

                  {selectedImage && (
                    <button
                      type="button"
                      onClick={handleClearImage}
                      className="px-2 py-1.5 min-h-[38px] rounded-xl bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-700/60 text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.97]"
                      title={language === 'ar' ? 'حذف الصورة الحالية' : 'Clear photo'}
                    >
                      <span className="text-[11px] font-bold">{language === "ar" ? "حذف" : "Del"}</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setIsBlueprintModalOpen(true)}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-slate-900/90 hover:bg-emerald-950 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.98]"
                  title={language === 'ar' ? 'مطابقة ومقارنة تفاصيل المخطط مع صورة الموقع' : 'Compare blueprint with site image'}
                >
                  
                  <span>{language === 'ar' ? 'مقارنة المخطط بالصورة' : 'Compare with Blueprint'}</span>
                </button>
              </div>
            </div>

            {/* Approved Blueprint Picker Component (مكتبة المخططات + إرفاق مخطط مباشر للمقارنة) */}
            <div className="pt-2.5 border-t border-emerald-500/20 bg-slate-950/60 rounded-xl p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                  <span>{language === 'ar' ? 'المخطط المرفق للمقارنة (اختياري):' : 'Attached Blueprint (Optional):'}</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={quickBlueprintInputRef}
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handleQuickBlueprintUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => quickBlueprintInputRef.current?.click()}
                    className="text-[10px] px-2 py-0.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 font-bold cursor-pointer transition-all"
                  >
                    {language === 'ar' ? '+ إرفاق صورة مخطط' : '+ Attach Blueprint'}
                  </button>
                  {currentBlueprintItem && (
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentBlueprintItem(null);
                        if (onSelectLibraryBlueprint) onSelectLibraryBlueprint(null as any);
                      }}
                      className="text-[10px] px-1.5 py-0.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 font-bold cursor-pointer"
                      title={language === 'ar' ? 'إزالة المخطط المرفق' : 'Clear blueprint'}
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
              {currentBlueprintItem && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] bg-emerald-950/50 border border-emerald-500/30 rounded-lg px-2 py-1 text-emerald-200">
                    <span className="truncate font-bold"> {currentBlueprintItem.name}</span>
                    <span className="text-emerald-400 font-mono shrink-0">
                      {currentBlueprintItem.sheetCode || (language === 'ar' ? 'مرفق' : 'Attached')}
                    </span>
                  </div>
                  <div className="text-[10px] font-bold text-sky-300 bg-sky-950/40 border border-sky-500/30 rounded-lg px-2 py-1 flex items-center gap-1.5">
                    
                    <span>
                      {language === 'ar'
                        ? 'سيتم إرسال صورة الموقع + المخطط معاً للمقارنة تلقائياً عند الفحص'
                        : 'Both site photo & blueprint will be sent together on inspection'}
                    </span>
                  </div>
                </div>
              )}
              <BlueprintDropdownPicker
                selectedBlueprintId={currentBlueprintItem?.id || null}
                onSelectBlueprint={handleSelectBlueprintFromDropdown}
                showLabel={false}
              />
            </div>
          </div>

          {/* ========================================================= */}
          {/* 🟠 المجموعة الثانية — التحليل والمطابقة (Orange / Amber)   */}
          {/* ========================================================= */}
          <div className="rounded-2xl p-4 bg-gradient-to-b from-amber-950/40 via-[#18130a] to-slate-950/80 border border-amber-500/30 flex flex-col justify-between shadow-lg hover:border-amber-500/50 transition-all space-y-3">
            <div>
              {/* Group Title & Header */}
              <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-amber-500/20">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-sm shadow-amber-400/50" />
                  <h3 className="text-xs sm:text-sm font-black text-amber-300">
                    {language === 'ar' ? 'التحليل والمطابقة' : 'Analysis & Compliance'}
                  </h3>
                </div>
                <span className="text-[10px] text-amber-400/80 font-bold">
                  {language === 'ar' ? 'الفحص والمقارنة' : 'Inspection & Tests'}
                </span>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    if (selectedImage) {
                      handleRunInspection();
                    } else {
                      fileInputRef.current?.click();
                    }
                  }}
                  disabled={isAnalyzing}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 min-h-[40px] rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-400 hover:to-orange-400 disabled:opacity-50 text-slate-950 font-black text-xs shadow-md shadow-amber-500/25 cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
                  title={language === 'ar' ? 'بدء الفحص الآلي والمطابقة الشاملة مع بنود كود البناء السعودي' : 'Run Full Automated Inspection'}
                >
                  {isAnalyzing ? (
                    <>
                      
                      <span>{language === 'ar' ? 'جاري الفحص والمطابقة...' : 'Analyzing Inspection...'}</span>
                    </>
                  ) : (
                    <>
                      
                      <span>{language === 'ar' ? 'مطابقة المواصفات والبنود' : 'Match Specs & SBC'}</span>
                    </>
                  )}
                </button>

                <div className="space-y-1">
                  <label className="text-[10px] text-amber-300/80 block font-bold">
                    {language === 'ar' ? 'فحص التسليح والمواد (نوع العنصر):' : 'Target Element:'}
                  </label>
                  <select
                    value={targetElementType}
                    onChange={(e) => setTargetElementType(e.target.value as StructuralElementType)}
                    className="w-full bg-[#141009] border border-amber-500/40 text-amber-200 rounded-xl px-2.5 py-1.5 min-h-[38px] focus:border-amber-400 focus:outline-none font-bold text-xs cursor-pointer"
                  >
                    <option value="columns">{t('elementColumns')}</option>
                    <option value="footings_raft">{t('elementFootings')}</option>
                    <option value="beams">{t('elementBeams')}</option>
                    <option value="slabs">{t('elementSlabs')}</option>
                    <option value="shear_walls_tanks">{t('elementShearWalls')}</option>
                    <option value="tie_beams">{t('elementTieBeams')}</option>
                    <option value="stairs">{t('elementStairs')}</option>
                    <option value="roads_pavements">{t('elementRoadsPavements')}</option>
                    <option value="earthworks">{t('elementEarthworks')}</option>
                    <option value="mep">{t('elementMEP')}</option>
                    <option value="finishes">{t('elementFinishes')}</option>
                    <option value="general">{t('elementGeneral')}</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setIsMeasurementActive(!isMeasurementActive)}
                  className={`w-full flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl text-xs font-bold border transition-all duration-150 ease-out cursor-pointer active:scale-[0.98] ${
                    isMeasurementActive
                      ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md shadow-amber-500/30 font-black'
                      : 'bg-[#141009] hover:bg-amber-950/60 text-amber-200 border-amber-500/30'
                  }`}
                  title={language === 'ar' ? 'تفعيل أدوات القياس والرسم وميزان الماء والشاقول' : t('measurementTool')}
                >
                  
                  <span>{language === 'ar' ? 'قياس الأبعاد والانحرافات' : 'Dimensions & Deviations'}</span>
                  {isMeasurementActive && (
                    <span className="w-2 h-2 rounded-full bg-slate-950 inline-block" />
                  )}
                </button>

                {/* محرك التحليل البصري المباشر في المتصفح (Gemini فقط) */}
                <div className="bg-slate-950/70 border border-emerald-500/25 rounded-xl p-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold text-amber-300 flex items-center gap-1">
                      
                      <span>{language === 'ar' ? 'محرك التحليل البصري:' : 'Vision AI Engine:'}</span>
                    </span>
                    <span
                      className={`text-[9px] font-bold font-mono px-1.5 py-0.5 rounded border ${
                        aiProviderStatus?.geminiConfigured
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                      }`}
                    >
                      {aiProviderStatus?.geminiConfigured
                        ? `Gemini (${aiProviderStatus.geminiModel})`
                        : language === 'ar'
                        ? 'VITE_GEMINI_API_KEY مفقود'
                        : 'VITE Key Needed'}
                    </span>
                  </div>

                  {aiProviderStatus?.geminiConfigured ? (
                    <p className="text-[9.5px] text-emerald-300/90 flex items-center gap-1">
                      
                      <span>
                        {language === 'ar'
                          ? 'تحليل Gemini المباشر مفعّل داخل المتصفح (امتثال ديناميكي)'
                          : 'Direct browser Gemini visual inspection active (dynamic scoring)'}
                      </span>
                    </p>
                  ) : (
                    <p className="text-[9.5px] leading-snug text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-lg px-2 py-1">
                      {language === 'ar'
                        ? 'أضف مفتاح VITE_GEMINI_API_KEY في ملف .env أو GitHub Actions Secrets لتفعيل الفحص البصري المباشر.'
                        : 'Set VITE_GEMINI_API_KEY in .env or GitHub Actions Secrets to enable live browser inspection.'}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={handleTestOpenAIConnection}
                    disabled={isTestingOpenAI}
                    className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 text-[10px] font-black transition-all duration-150 ease-out cursor-pointer disabled:opacity-50 active:scale-[0.98]"
                  >
                    
                    <span>
                      {isTestingOpenAI
                        ? language === 'ar'
                          ? 'جاري اختبار الاتصال...'
                          : 'Testing Connection...'
                        : language === 'ar'
                        ? 'اختبار اتصال محرك التحليل'
                        : 'Test Vision AI Connection'}
                    </span>
                  </button>

                  {openAITestResult && (
                    <p
                      className={`text-[9.5px] leading-snug rounded-lg px-2 py-1 border ${
                        openAITestResult.ok
                          ? 'bg-emerald-950/50 text-emerald-200 border-emerald-500/40'
                          : 'bg-rose-950/50 text-rose-200 border-rose-500/40'
                      }`}
                    >
                      {openAITestResult.message}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* 4. نسبة التطابق الكلية */}
            <div className="pt-2.5 border-t border-amber-500/20 bg-slate-950/60 rounded-xl p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  
                  <span>{language === 'ar' ? 'نسبة التطابق الكلية:' : 'Total Match Rate:'}</span>
                </span>
                {activeResult ? (
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-black font-mono ${
                    activeResult.summary.complianceScore >= 85
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : activeResult.summary.complianceScore >= 70
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  }`}>
                    {activeResult.summary.complianceScore}%
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400 font-bold">
                    {language === 'ar' ? 'جاهز للفحص' : 'Ready'}
                  </span>
                )}
              </div>
              {activeResult && (
                <div className="mt-1 text-[10px] text-slate-400 flex items-center justify-between">
                  <span>
                    {activeResult.findings.length}{''}
                    {language === 'ar' ? 'ملاحظة مكتشفة' : 'Findings'}
                  </span>
                  <span className="text-amber-400 font-mono">
                    {activeResult.findings[0]?.sbcCodeReference || 'SBC 304'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* ========================================================= */}
          {/* 🔵 المجموعة الثالثة — بيانات وأدوات الموقع (Blue / Sky)      */}
          {/* ========================================================= */}
          <div className="rounded-2xl p-4 bg-gradient-to-b from-sky-950/40 via-[#0a1424] to-slate-950/80 border border-sky-500/30 flex flex-col justify-between shadow-lg hover:border-sky-500/50 transition-all space-y-3">
            <div>
              {/* Group Title & Header */}
              <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-sky-500/20">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-400 shadow-sm shadow-sky-400/50" />
                  <h3 className="text-xs sm:text-sm font-black text-sky-300">
                    {language === 'ar' ? 'بيانات وأدوات الموقع' : 'Site Data & Tools'}
                  </h3>
                </div>
                <span className="text-[10px] text-sky-400/80 font-bold">
                  {language === 'ar' ? 'الموقع والمعايير' : 'Site & Standards'}
                </span>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setIsProjectsModalOpen(true)}
                  className="w-full flex items-center justify-between px-3 py-2 min-h-[38px] rounded-xl bg-sky-950/70 hover:bg-sky-900/90 text-sky-200 border border-sky-500/40 text-xs font-bold transition-all duration-150 ease-out shadow-sm cursor-pointer active:scale-[0.98]"
                  title={language === 'ar' ? 'إدارة ملفات المشاريع المستقلة وبيانات الجهات' : 'Isolated Project Files Dossier'}
                >
                  <div className="flex items-center gap-1.5">
                    
                    <span>{language === 'ar' ? 'بيانات المشروع والجهات' : 'Project Dossiers'}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-300 text-[10px] font-bold">
                    {projectFiles.length} {language === 'ar' ? 'مشاريع' : 'Projects'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsSbcModalOpen(true)}
                  className="w-full flex items-center justify-between px-3 py-2 min-h-[38px] rounded-xl bg-slate-900/90 hover:bg-sky-950 text-sky-200 border border-sky-500/30 text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.98]"
                  title={language === 'ar' ? 'استعراض موسوعة بنود كود البناء السعودي SBC' : 'Browse Saudi Building Code'}
                >
                  <div className="flex items-center gap-1.5">
                    
                    <span>{language === 'ar' ? 'الكود السعودي المعتمد' : 'Saudi Building Code'}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-mono">
                    SBC
                  </span>
                </button>

                <button
                  type="button"
                  id="btn-site-map-tool"
                  onClick={() => setIsSiteMapModalOpen(true)}
                  className="w-full flex items-center justify-between px-3 py-2.5 min-h-[40px] rounded-xl bg-gradient-to-r from-cyan-950 via-sky-950 to-blue-950 hover:from-cyan-900 hover:to-blue-900 text-cyan-200 border-2 border-cyan-400/60 hover:border-cyan-300 text-xs font-black shadow-md shadow-cyan-950/50 transition-all duration-150 ease-out cursor-pointer active:scale-[0.98] group"
                  title={language === 'ar' ? 'أداة القمر الصناعي وعرض الخريطة: 4 أنماط عرض، تحديد الموقع بدقة، وإضافة علامات ونقاط الموقع' : 'Satellite & Map Viewer Tool'}
                >
                  <div className="flex items-center gap-2">
                    
                    <span className="tracking-tight text-white font-black">{language === 'ar' ? 'خريطة / قمر صناعي' : 'Map / Satellite'}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300 text-[10px] font-bold border border-cyan-400/40">
                      {language === 'ar' ? '4 أنماط عرض' : '4 Modes'}
                    </span>
                  </div>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleGetGpsLocation}
                    disabled={isLocatingGps}
                    className="flex-1 flex items-center justify-center gap-1 px-2 py-2 min-h-[38px] rounded-xl bg-sky-950/60 hover:bg-sky-900 text-sky-200 border border-sky-500/40 text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.97]"
                    title={language === 'ar' ? 'قراءة إحداثيات الموقع الحالي عبر GPS' : 'Detect current GPS coordinates'}
                  >
                    
                    <span>{language === 'ar' ? 'موقعي GPS' : 'My GPS'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsNasaModalOpen(true)}
                    className="flex items-center justify-center gap-1 px-2.5 py-2 min-h-[38px] rounded-xl bg-gradient-to-r from-blue-950 to-indigo-950 hover:from-blue-900 hover:to-indigo-900 text-cyan-200 border border-cyan-500/40 text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.97]"
                    title={language === 'ar' ? 'الصورة الجوية وبيانات الأقمار الصناعية' : 'Satellite & Aerial Imagery'}
                  >
                    
                    <span>{language === 'ar' ? 'بيانات الأقمار' : 'Satellite Data'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onOpenFeaturesModal}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-slate-900/90 hover:bg-sky-950 text-sky-300 border border-sky-500/30 text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.98]"
                  title={language === 'ar' ? 'ضبط إعدادات التفتيش وتفضيلات الفحص الذكي' : 'Inspection Preferences'}
                >
                  
                  <span>{language === 'ar' ? 'إعدادات وحفظ تفضيلاتك' : 'Preferences & Settings'}</span>
                </button>
              </div>
            </div>

            <div className="pt-2.5 border-t border-sky-500/20 bg-slate-950/60 rounded-xl p-2.5 text-[11px] text-slate-300 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate max-w-[180px]">{location || (language === 'ar' ? 'المدينة المنورة، المملكة' : 'Madinah, KSA')}</span>
                <span className="text-[10px] text-sky-400 font-mono">
                  {siteLatitude.toFixed(4)}°, {siteLongitude.toFixed(4)}°
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-amber-300/90">
                <span className="truncate">{currentGridReference}</span>
                <span>{siteGpsAccuracy !== undefined ? `+/- ${siteGpsAccuracy.toFixed(1)}m` : (language === 'ar' ? 'يدوي' : 'Manual')}</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl p-4 bg-gradient-to-b from-purple-950/40 via-[#140b20] to-slate-950/80 border border-purple-500/30 flex flex-col justify-between shadow-lg hover:border-purple-500/50 transition-all space-y-3">
            <div>
              <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-purple-500/20">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-400 shadow-sm shadow-purple-400/50" />
                  <h3 className="text-xs sm:text-sm font-black text-purple-300">
                    {language === 'ar' ? 'التقارير والمتابعة' : 'Reports & Tracking'}
                  </h3>
                </div>
                <span className="text-[10px] text-purple-400/80 font-bold">
                  {language === 'ar' ? 'التصدير والاعتماد' : 'Export & Logs'}
                </span>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleGuardedOpenReportModal}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 min-h-[40px] rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs shadow-md shadow-purple-600/25 cursor-pointer active:scale-[0.98] transition-all duration-150 ease-out"
                  title={language === 'ar' ? 'توليد وتصدير التقرير الهندسي الرسمي المعتمد بصيغة PDF وطباعة عالية الدقة' : 'Generate and Export Official PDF Report'}
                >
                  
                  <span>{language === 'ar' ? 'إنشاء وتصدير التقرير PDF' : 'Generate Official PDF Report'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsRectificationModalOpen(true)}
                  className="w-full flex items-center justify-between px-3 py-2 min-h-[38px] rounded-xl bg-purple-950/70 hover:bg-purple-900/90 text-purple-200 border border-purple-500/40 text-xs font-bold transition-all duration-150 ease-out shadow-sm cursor-pointer active:scale-[0.98]"
                  title={language === 'ar' ? 'سجل متابعة الملاحظات قبل وبعد التصحيح والتجاوب الميداني' : 'Rectification Tracking Log'}
                >
                  <div className="flex items-center gap-1.5">
                    
                    <span>{language === 'ar' ? 'سجل المتابعة والتصحيح' : 'Rectification Log'}</span>
                  </div>
                  {activeProject?.rectificationLog && activeProject.rectificationLog.length > 0 ? (
                    <span className="w-4 h-4 rounded-full bg-emerald-500/40 text-emerald-200 text-[10px] flex items-center justify-center font-bold">
                      {activeProject.rectificationLog.length}
                    </span>
                  ) : (
                    <span className="text-[10px] text-purple-400">{language === 'ar' ? 'متاح' : 'Open'}</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setIsFavoritesDrawerOpen(true)}
                  className="w-full flex items-center justify-between px-3 py-2 min-h-[38px] rounded-xl bg-slate-900/90 hover:bg-purple-950 text-purple-200 border border-purple-500/30 text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.98]"
                  title={language === 'ar' ? 'قائمة البنود والملاحظات المفضلة والمحفوظة للمرجع السريع' : t('favorites')}
                >
                  <div className="flex items-center gap-1.5">
                    
                    <span>{language === 'ar' ? 'المفضلات والمراجع السريعة' : 'Favorites & References'}</span>
                  </div>
                  {(favoriteClauses.length > 0 || favoriteObservations.length > 0) ? (
                    <span className="w-4 h-4 rounded-full bg-amber-500/30 text-amber-300 text-[10px] flex items-center justify-center font-bold">
                      {favoriteClauses.length + favoriteObservations.length}
                    </span>
                  ) : (
                    <span className="text-[10px] text-purple-400">0</span>
                  )}
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsSignaturesModalOpen(true)}
                    className="flex-1 flex items-center justify-center gap-1 px-2.5 py-1.5 min-h-[38px] rounded-xl bg-purple-950/60 hover:bg-purple-900 text-purple-200 border border-purple-500/40 text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.97]"
                    title={language === 'ar' ? 'التوقيع الرقمي الثلاثي (المفتش، المقاول، الاستشاري)' : t('digitalSignatures')}
                  >
                    
                    <span>{language === 'ar' ? 'التوقيع الثلاثي' : 'Signatures'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsHistoryModalOpen(true)}
                    className="flex items-center justify-center gap-1 px-2.5 py-1.5 min-h-[38px] rounded-xl bg-slate-900/90 hover:bg-purple-950 text-purple-300 border border-purple-500/30 text-xs font-bold transition-all duration-150 ease-out cursor-pointer active:scale-[0.97]"
                    title={language === 'ar' ? 'سجل العمليات والفحوصات السابقة' : t('historyLog')}
                  >
                    
                    <span>{language === 'ar' ? 'الأرشيف' : 'History'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Export Advice */}
            <div className="pt-2.5 border-t border-purple-500/20 bg-slate-950/60 rounded-xl p-2.5 text-[11px] text-purple-300 flex items-center justify-between">
              <span>{language === 'ar' ? 'اعتماد التقرير الثلاثي' : 'Tri-Party Sign-off'}</span>
              <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                
                <span>{language === 'ar' ? 'جاهز للطباعة' : 'Print Ready'}</span>
              </span>
            </div>
          </div>

        </div>
        )}

        {/* Collapsible Project Metadata Inputs Details */}
        {isProjectDetailsExpanded && (
          <div className="pt-4 border-t border-slate-800/90">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                
                <span>{language === 'ar' ? 'بيانات المشروع والجهات الرسمية المسجلة بالتقرير:' : 'Official Registered Project Details:'}</span>
              </span>
              <span className="text-[10px] text-slate-500">
                {language === 'ar' ? 'تنعكس هذه البيانات تلقائياً على صفحة غلاف التقرير والمخططات' : 'Included automatically on report cover and stamps'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 text-xs">
              <div>
                <label className="text-[10px] text-slate-400 block mb-1 font-bold">{t('companyEntity')}</label>
                <input
                  type="text"
                  value={companyOrEntity}
                  onChange={(e) => setCompanyOrEntity(e.target.value)}
                  className="w-full bg-[#111a2e] border border-slate-700 text-white rounded-lg px-2.5 py-1.5 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-1 font-bold">{t('projectName')}</label>
                <select
                  value={activeProjectId}
                  onChange={(e) => {
                    const found = projectFiles.find((p) => p.id === e.target.value);
                    if (found) handleSelectProject(found);
                  }}
                  className="w-full bg-[#111a2e] border border-amber-500/40 text-amber-200 rounded-lg px-2.5 py-1.5 focus:border-amber-400 focus:outline-none font-bold"
                >
                  {projectFiles.map((proj) => (
                    <option key={proj.id} value={proj.id}>
                      {proj.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-1 font-bold">{t('projectLocation')}</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={language === 'ar' ? 'الموقع الجغرافي للمشروع' : 'Project Location'}
                  className="w-full bg-[#111a2e] border border-slate-700 text-white rounded-lg px-2.5 py-1.5 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-1 font-bold">Lat / Lng</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    step="0.0001"
                    value={siteLatitude}
                    onChange={(e) => setSiteLatitude(Number(e.target.value))}
                    aria-label="Site Latitude"
                    className="w-1/2 bg-[#111a2e] border border-slate-700 text-cyan-300 rounded-lg px-1.5 py-1.5 font-mono text-[11px] focus:border-amber-400 focus:outline-none"
                  />
                  <input
                    type="number"
                    step="0.0001"
                    value={siteLongitude}
                    onChange={(e) => setSiteLongitude(Number(e.target.value))}
                    aria-label="Site Longitude"
                    className="w-1/2 bg-[#111a2e] border border-slate-700 text-cyan-300 rounded-lg px-1.5 py-1.5 font-mono text-[11px] focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-1 font-bold">{t('inspectorName')}</label>
                <input
                  type="text"
                  value={inspectorName}
                  onChange={(e) => setInspectorName(e.target.value)}
                  className="w-full bg-[#111a2e] border border-slate-700 text-white rounded-lg px-2.5 py-1.5 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-1 font-bold">{t('contractorName')}</label>
                <input
                  type="text"
                  value={contractor}
                  onChange={(e) => setContractor(e.target.value)}
                  className="w-full bg-[#111a2e] border border-slate-700 text-white rounded-lg px-2.5 py-1.5 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-1 font-bold">{t('permitNumber')}</label>
                <input
                  type="text"
                  value={permitNumber}
                  onChange={(e) => setPermitNumber(e.target.value)}
                  className="w-full bg-[#111a2e] border border-slate-700 text-white rounded-lg px-2.5 py-1.5 focus:border-amber-400 focus:outline-none font-mono"
                />
              </div>
            </div>
          </div>
        )}

      </div>

      {gpsError && (
        <div className="p-3 rounded-2xl bg-amber-950/50 border border-amber-500/45 text-amber-200 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            
            <span>{gpsError}</span>
          </div>
          <button
            type="button"
            onClick={() => setGpsError(null)}
            className="p-1 rounded-lg hover:bg-amber-500/20 text-amber-300 cursor-pointer shrink-0"
            title={language === 'ar' ? 'إغلاق التنبيه' : 'Dismiss'}
          >
            <span className="text-base leading-none font-bold">×</span>
          </button>
        </div>
      )}

      {/* مؤشر حالة وتقدم عملية الفحص مع قائمة بسجل الفحوصات السابقة */}
      <InspectionStatusIndicator
        status={inspectionStatus}
        progressStep={inspectionProgressStep}
        completedAt={inspectionCompletedAt}
        errorMessage={inspectionError}
        activeResult={activeResult}
        historyRecords={historyRecords}
        onRunInspection={() => {
          if (selectedImage) handleRunInspection();
          else fileInputRef.current?.click();
        }}
        onRetryInspection={() => {
          if (selectedImage) handleRunInspection();
          else fileInputRef.current?.click();
        }}
        onLoadHistoryRecord={handleLoadHistoryRecord}
        onDeleteHistoryRecord={(id) => {
          setHistoryRecords((prev) => prev.filter((r) => r.id !== id));
        }}
        onOpenFullHistoryModal={() => setIsHistoryModalOpen(true)}
        onOpenReportModal={handleGuardedOpenReportModal}
        targetElementType={targetElementType}
      />

      {/* Main Grid: Left Column Viewport & Inspector Notes, Right Column Findings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Image Canvas & Tools + Inspector Field Notes */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#0d1424] rounded-3xl border border-slate-800 overflow-hidden shadow-2xl flex flex-col">
            {/* Viewport Control Header */}
            <div className="bg-[#090e1a] px-5 py-3 border-b border-slate-800 flex items-center justify-between gap-2 flex-wrap text-xs">
              <div className="flex items-center gap-2 text-white font-bold">
                
                <span>{t('visionViewportTitle')}</span>
              </div>

              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 cursor-pointer text-slate-300 hover:text-white">
                  <input
                    type="checkbox"
                    checked={showBoundingBoxes}
                    onChange={(e) => setShowBoundingBoxes(e.target.checked)}
                    className="rounded bg-slate-800 border-slate-700 text-amber-500 focus:ring-amber-400"
                  />
                  <span>{t('boxesLabel')}</span>
                </label>

                <label className="flex items-center gap-1.5 cursor-pointer text-slate-300 hover:text-white">
                  <input
                    type="checkbox"
                    checked={showLabels}
                    onChange={(e) => setShowLabels(e.target.checked)}
                    className="rounded bg-slate-800 border-slate-700 text-amber-500 focus:ring-amber-400"
                  />
                  <span>{t('sbcClausesLabel')}</span>
                </label>

                <div className="flex items-center gap-1 bg-slate-900 rounded-lg p-0.5 border border-slate-800">
                  <button
                    onClick={() => setZoomLevel((z) => Math.max(1, z - 0.2))}
                    className="p-1 hover:bg-slate-800 text-slate-300 rounded"
                    title="Zoom Out"
                  >
                    <span className="text-sm leading-none font-bold">−</span>
                  </button>
                  <span className="px-1 text-[11px] font-mono text-slate-400">{Math.round(zoomLevel * 100)}%</span>
                  <button
                    onClick={() => setZoomLevel((z) => Math.min(2.5, z + 0.2))}
                    className="p-1 hover:bg-slate-800 text-slate-300 rounded"
                    title="Zoom In"
                  >
                    <span className="text-sm leading-none font-bold">+</span>
                  </button>
                  <button
                    onClick={() => setZoomLevel(1)}
                    className="px-1.5 py-0.5 text-[10px] text-amber-400 hover:bg-slate-800 rounded font-bold"
                  >
                    {t('resetZoom')}
                  </button>
                </div>
              </div>
            </div>

            {/* Viewport Display Area */}
            <div
              ref={imageContainerRef}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`relative w-full min-h-[380px] bg-[#050811] flex items-center justify-center overflow-hidden select-none transition-all ${
                isDragOver ? 'ring-4 ring-amber-400 ring-inset bg-amber-950/20' : ''
              }`}
            >
              {isDragOver && (
                <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm z-30 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-amber-400 m-4 rounded-2xl pointer-events-none">
                  
                  <p className="text-white font-bold text-sm sm:text-base">
                    {language === 'ar' ? 'أفلت صورة الموقع لبدء الفحص الفوري وفق الكود السعودي' : 'Drop site photo to inspect against SBC'}
                  </p>
                </div>
              )}

              {isAnalyzing && (
                <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-[2px] z-20 flex flex-col items-center justify-center gap-4 pointer-events-none">
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_15px_#22d3ee]" />
                  
                  <div className="text-center px-4 max-w-md">
                    <span className="text-[11px] text-amber-400 font-bold tracking-wider uppercase block mb-1">
                      {language === 'ar' ? 'محرك الرؤية الحاسوبية للكود السعودي' : 'SBC Vision AI Engine'}
                    </span>
                    <h3 className="text-sm sm:text-base font-black text-white">
                      {language === 'ar' ? 'جاري قراءة تفاصيل الصورة الهندسية ومطابقتها مع الكود السعودي...' : 'Reading image & verifying compliance with Saudi Building Code...'}
                    </h3>
                  </div>
                </div>
              )}

              {isCameraActive ? (
                <div className="relative w-full h-full flex flex-col items-center justify-center p-4">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="max-h-[460px] w-auto rounded-2xl border-2 border-purple-500/50 shadow-2xl object-cover"
                  />
                  <div className="absolute bottom-6 flex items-center gap-3">
                    <button
                      onClick={capturePhoto}
                      className="px-6 py-2.5 rounded-full bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 text-white font-black text-sm shadow-xl flex items-center gap-2 hover:scale-105 transition-all"
                    >
                      
                      <span>{language === 'ar' ? 'التقاط الصورة للمعاينة' : 'Capture Inspection Photo'}</span>
                    </button>
                    <button
                      onClick={stopCamera}
                      className="px-4 py-2.5 rounded-full bg-rose-950 text-rose-200 border border-rose-700 font-bold text-sm hover:bg-rose-900"
                    >
                      {t('cancelBtn')}
                    </button>
                  </div>
                </div>
              ) : selectedImage ? (
                <div className="relative w-full h-full flex items-center justify-center p-2">
                  <div
                    className="relative inline-block transition-transform duration-200"
                    style={{ transform: `scale(${zoomLevel})` }}
                  >
                    <img
                      src={selectedImage}
                      alt="Inspection target"
                      className="max-h-[480px] w-auto object-contain block mx-auto rounded-xl shadow-lg"
                      crossOrigin="anonymous"
                    />

                    {/* Measurement, Spirit Level, Plumb & Drawing Overlay directly over image */}
                    {isMeasurementActive && (
                      <MeasurementToolOverlay
                        imageUrl={selectedImage}
                        isActive={isMeasurementActive}
                        onClose={() => setIsMeasurementActive(false)}
                        measurements={activeResult?.measurements || []}
                        onMeasurementsChange={handleUpdateMeasurements}
                        initialCalibration={activeResult?.calibration || undefined}
                        onCalibrationChange={handleUpdateCalibration}
                        annotations={drawingAnnotations}
                        onUpdateAnnotations={setDrawingAnnotations}
                        levelTools={levelPlumbTools}
                        onUpdateLevelTools={setLevelPlumbTools}
                      />
                    )}

                    {/* Bounding Box Annotations with Solid Badges (shown when not in measurement mode) */}
                    {showBoundingBoxes && !isMeasurementActive &&
                        activeResult?.findings.map((finding, idx) => {
                          const { ymin, xmin, ymax, xmax } = finding.boundingBox;
                          const isSelected = selectedFindingId === finding.id;
                          const isCritical = finding.severity === 'critical';
                          const isMedium = finding.severity === 'medium';

                          const boxBorder = isCritical
                            ? isSelected
                              ? 'border-rose-500 bg-rose-500/30 ring-2 ring-white shadow-lg'
                              : 'border-rose-500/80 bg-rose-500/20'
                            : isMedium
                            ? isSelected
                              ? 'border-amber-400 bg-amber-400/30 ring-2 ring-white shadow-lg'
                              : 'border-amber-400/80 bg-amber-400/20'
                            : isSelected
                            ? 'border-purple-400 bg-purple-400/30 ring-2 ring-white shadow-lg'
                            : 'border-purple-400/80 bg-purple-400/20';

                          const pinBg = isCritical ? 'bg-rose-600 text-white' : isMedium ? 'bg-amber-500 text-slate-950' : 'bg-purple-600 text-white';

                          return (
                            <div
                              key={finding.id}
                              onClick={() => setSelectedFindingId(finding.id)}
                              style={{
                                top: `${ymin}%`,
                                left: `${xmin}%`,
                                width: `${Math.max(10, xmax - xmin)}%`,
                                height: `${Math.max(8, ymax - ymin)}%`,
                              }}
                              className={`absolute border-[3px] rounded cursor-pointer transition-all ${boxBorder}`}
                            >
                              {/* Top Pin Badge */}
                              <div
                                className={`absolute -top-3 -right-3 ${pinBg} w-6 h-6 rounded-full flex items-center justify-center font-black text-[10px] shadow-md border-2 border-white`}
                              >
                                {finding.id.replace('DEF-', '').replace(/^0+/, '') || idx + 1}
                              </div>

                              {/* Label Pill */}
                              {showLabels && (
                                <div className="absolute -bottom-6 right-0 bg-slate-950/90 backdrop-blur-md text-white px-2 py-0.5 rounded text-[10px] whitespace-nowrap border border-slate-700 shadow font-mono flex items-center gap-1">
                                  <span className="font-bold">{finding.sbcCodeReference.split('-')[0]}</span>
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      isCritical ? 'bg-rose-500' : isMedium ? 'bg-amber-400' : 'bg-purple-400'
                                    }`}
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  </div>
                ) : (
                <div className="text-center text-slate-400 py-16 px-6 max-w-md mx-auto space-y-4">
                  
                  <div>
                    <h4 className="text-base font-bold text-white mb-1">
                      {language === 'ar' ? 'تمت إزالة الصورة / لا توجد صورة محددة' : 'No Photo Selected / Cleared'}
                    </h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {language === 'ar'
                        ? 'ارفع صورة جديدة من موقع العمل أو التقط مباشرة من الكاميرا لبدء الفحص والمطابقة مع كود البناء السعودي.'
                        : 'Upload a site photo or capture via camera to inspect compliance with the Saudi Building Code.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-bold text-xs flex items-center gap-1.5 shadow cursor-pointer"
                    >
                      
                      <span>{t('uploadPhotoBtn')}</span>
                    </button>
                    <button
                      onClick={startCamera}
                      className="px-4 py-2 rounded-xl bg-[#141e33] hover:bg-[#1c2944] text-slate-200 border border-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      
                      <span>{t('cameraCaptureBtn')}</span>
                    </button>
                    <button
                      onClick={() => setIsNasaModalOpen(true)}
                      className="px-4 py-2 min-h-[38px] rounded-xl bg-gradient-to-r from-blue-900 via-indigo-900 to-blue-800 hover:from-blue-800 hover:to-indigo-800 text-blue-200 border border-blue-500/50 hover:border-blue-400 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-blue-950/40 cursor-pointer transition-all duration-150 ease-out active:scale-[0.97]"
                    >
                      
                      <span>{language === 'ar' ? 'بيانات الموقع والصورة الجوية' : 'Location & Aerial Data'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Run Analysis Trigger Bar */}
            <div className="bg-[#080d19] p-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <span className="text-xs text-slate-400 font-bold">{t('codeCategorySelectLabel')}:</span>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="bg-[#0f172a] border border-slate-700 text-white text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-amber-400"
                >
                  <option value="all">{t('allCodesOption')}</option>
                  <option value="SBC 304">SBC 304 - {language === 'ar' ? 'الخرسانة والتسليح' : 'Concrete & Rebar'}</option>
                  <option value="SBC 801">SBC 801 - {language === 'ar' ? 'السلامة ومكافحة الحريق' : 'Fire Safety'}</option>
                  <option value="SBC 601">SBC 601 - {language === 'ar' ? 'كفاءة الطاقة والعزل' : 'Energy & Insulation'}</option>
                  <option value="SBC 305">SBC 305 - {language === 'ar' ? 'المباني الطوبية' : 'Masonry'}</option>
                  <option value="SBC 303">SBC 303 - {language === 'ar' ? 'التربة والأساسات' : 'Soil & Foundations'}</option>
                </select>

                <button
                  type="button"
                  id="btn-toggle-defect-categories-filter"
                  onClick={() => setShowCategoryFilterBar((prev) => !prev)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                    showCategoryFilterBar
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-sm'
                      : selectedCategory !== 'all'
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                  title={language === 'ar' ? 'إظهار / إخفاء شريط تصنيفات العيوب والملاحظات الهندسية' : 'Toggle Defect Categories Bar'}
                >
                  
                  <span>{showCategoryFilterBar ? (language === 'ar' ? 'إخفاء التصنيفات' : 'Hide Categories') : (language === 'ar' ? 'شريط التصنيفات' : 'Categories Bar')}</span>
                  
                </button>
              </div>

              <button
                id="btn-run-analysis"
                onClick={handleRunInspection}
                disabled={isAnalyzing || !selectedImage}
                className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-amber-500 via-orange-500 to-pink-500 hover:from-amber-400 hover:to-pink-400 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-orange-500/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
              >
                {isAnalyzing ? (
                  <span>{t('analyzingProgress')}</span>
                ) : (
                  <span>{t('runAnalysisBtn')}</span>
                )}
              </button>
            </div>

            {/* Quick Demo Site Photos Selector Strip */}
            <div className="bg-[#060a14] px-4 py-3 border-t border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-black text-amber-300">
                  {language === 'ar' ? 'صور موقع ميدانية تجريبية سريعة (بدون إنترنت):' : 'Quick Demo Site Photos (Offline Ready):'}
                </span>
                <span className="text-slate-500 font-mono text-[10px]">
                  {siteLatitude.toFixed(4)}°N, {siteLongitude.toFixed(4)}°E
                </span>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {DEMO_SITE_PHOTOS.map((photo) => {
                  const active = selectedImage === photo.url;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => {
                        setSelectedImage(photo.url);
                        setSelectedMimeType('image/jpeg');
                        setSelectedFindingId(null);
                      }}
                      className={`shrink-0 flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs transition-all cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-black'
                          : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <img
                        src={photo.url}
                        alt={language === 'ar' ? photo.labelAr : photo.labelEn}
                        className="w-8 h-8 rounded-lg object-cover border border-slate-700"
                      />
                      <span className="text-[11px] whitespace-nowrap">
                        {language === 'ar' ? photo.labelAr : photo.labelEn}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive SBC Field Inspection Checklist */}
            <div className="bg-[#090e1a] border-t border-slate-800/80 px-4 py-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setIsChecklistOpen((prev) => !prev)}
                  className="text-xs font-black text-emerald-300 flex items-center gap-2 cursor-pointer"
                >
                  <span>{language === 'ar' ? 'قائمة الفحص الميداني المعتمدة (SBC Checklist)' : 'Interactive SBC Field Checklist'}</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 text-[10px] font-mono">
                    {inspectionChecklist.filter((c) => c.status === 'pass').length}/{inspectionChecklist.length}
                  </span>
                </button>
                <span className="text-[10px] text-slate-400 font-mono">
                  {isChecklistOpen ? (language === 'ar' ? 'طي القائمة' : 'Collapse') : (language === 'ar' ? 'عرض البنود' : 'Expand')}
                </span>
              </div>

              {isChecklistOpen && (
                <div className="grid grid-cols-1 gap-1.5 max-h-56 overflow-y-auto pr-1">
                  {inspectionChecklist.map((chk) => (
                    <div
                      key={chk.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950/75 border border-slate-800 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-200 leading-snug">{chk.label}</div>
                        <span className="text-[10px] font-mono text-amber-300">{chk.codeRef}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {(['pass', 'fail', 'na'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() =>
                              setInspectionChecklist((prev) =>
                                prev.map((it) => (it.id === chk.id ? { ...it, status: st } : it))
                              )
                            }
                            className={`px-2 py-1 rounded-lg text-[10px] font-black border transition-all cursor-pointer ${
                              chk.status === st
                                ? st === 'pass'
                                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                  : st === 'fail'
                                  ? 'bg-rose-500 text-white border-rose-400'
                                  : 'bg-slate-600 text-white border-slate-500'
                                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                            }`}
                          >
                            {st === 'pass'
                              ? language === 'ar' ? 'مطابق' : 'Pass'
                              : st === 'fail'
                              ? language === 'ar' ? 'مخالف' : 'Fail'
                              : language === 'ar' ? 'لا ينطبق' : 'N/A'}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Field Inspector Notes & Site Observations Collapsible Card */}
          <div className="bg-[#0d1424] rounded-3xl border border-amber-500/30 shadow-xl overflow-hidden transition-all duration-200">
            {/* Header with Title, Saved Status Badge, and Show/Hide Toggle Button */}
            <div
              onClick={() => setShowInspectorNotes((prev) => !prev)}
              className="p-4 sm:p-5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-800/30 select-none transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-amber-300 font-bold text-sm">
                      {t('inspectorNotesTitle')}
                    </span>
                    {inspectorNotes.trim().length > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                        
                        <span>{language === 'ar' ? 'الملاحظات محفوظة بالتقرير' : 'Notes Saved in Report'}</span>
                      </span>
                    )}
                  </div>
                  {!showInspectorNotes && (
                    <p className="text-[11px] text-slate-400 truncate mt-0.5 max-w-xs sm:max-w-md md:max-w-lg">
                      {inspectorNotes.trim()
                        ? `«${inspectorNotes.trim().slice(0, 85)}...»`
                        : (language === 'ar' ? 'انقر لإظهار وكتابة الملاحظات الميدانية' : 'Click to view/edit field inspector observations')}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[10px] text-amber-400/80 bg-amber-400/10 px-2.5 py-1 rounded-full border border-amber-400/20 font-bold hidden md:inline-block">
                  {language === 'ar' ? 'مزامنة فورية مع التقرير' : 'Real-time Report Sync'}
                </span>

                {/* Show/Hide Toggle Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowInspectorNotes((prev) => !prev);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer shadow-sm ${
                    showInspectorNotes
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                      : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40'
                  }`}
                  title={
                    showInspectorNotes
                      ? (language === 'ar' ? 'إخفاء قائمة الملاحظات من الشاشة' : 'Hide notes from view')
                      : (language === 'ar' ? 'إظهار وتعديل الملاحظات الميدانية' : 'Show inspector notes')
                  }
                >
                  {showInspectorNotes ? (
                    <>
                      
                      <span>{language === 'ar' ? 'إخفاء الملاحظات' : 'Hide Notes'}</span>
                      
                    </>
                  ) : (
                    <>
                      
                      <span>{language === 'ar' ? 'إظهار الملاحظات' : 'Show Notes'}</span>
                      
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Collapsible Content: Expands on Demand */}
            {showInspectorNotes && (
              <div className="px-5 pb-5 pt-1 space-y-3 border-t border-slate-800/80 animate-in fade-in slide-in-from-top-1 duration-200">
                <div className="flex items-center justify-between gap-2 pt-1">
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {t('inspectorNotesHint')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowInspectorNotes(false)}
                    className="text-[11px] text-amber-400/80 hover:text-amber-300 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span>{language === 'ar' ? 'إغلاق وإخفاء' : 'Close and Hide'}</span>
                    
                  </button>
                </div>

                <div className="relative">
                  <textarea
                    value={inspectorNotes}
                    onChange={(e) => {
                      setInspectorNotes(e.target.value);
                      if (notesFormatError) setNotesFormatError(null);
                    }}
                    placeholder={t('inspectorNotesPlaceholder')}
                    rows={4}
                    className="w-full bg-[#080d19] border border-slate-700 text-slate-100 text-xs rounded-2xl p-3.5 pb-14 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400 leading-relaxed font-sans"
                  />

                  {!isRuya && (
                    <div className="absolute left-2.5 bottom-2.5 flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={handleFormatInspectorNotes}
                        disabled={isFormattingNotes || !inspectorNotes.trim()}
                        className="flex items-center gap-1 px-2.5 py-1 min-h-[30px] rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 text-emerald-300 border border-emerald-500/45 text-[11px] font-bold transition-all duration-150 ease-out cursor-pointer shadow-sm disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.97]"
                        title={language === 'ar' ? 'صياغة وتنسيق الملاحظات الميدانية هندسياً باستخدام Gemini' : 'Format engineering notes with Gemini'}
                      >
                        
                        <span>
                          {isFormattingNotes
                            ? language === 'ar'
                              ? 'جاري التنسيق...'
                              : 'Formatting...'
                            : language === 'ar'
                            ? 'صياغة وتنسيق بـ Gemini'
                            : 'Format with Gemini'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsVoiceNotesModalOpen(true)}
                        className="flex items-center gap-1 px-2.5 py-1 min-h-[30px] rounded-lg bg-purple-600/30 hover:bg-purple-600/50 text-purple-300 border border-purple-500/40 text-[11px] font-bold transition-all duration-150 ease-out cursor-pointer shadow-sm active:scale-[0.97]"
                        title={language === 'ar' ? 'تسجيل صوتي مباشر للملاحظات الميدانية وتحويلها لتقرير' : 'Voice Dictation'}
                      >
                        
                        <span>{language === 'ar' ? 'تسجيل صوتي' : 'Voice Memo'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsImageToTextModalOpen(true)}
                        className="flex items-center gap-1 px-2.5 py-1 min-h-[30px] rounded-lg bg-amber-500/20 hover:bg-amber-500/40 text-amber-300 border border-amber-500/40 text-[11px] font-bold transition-all duration-150 ease-out cursor-pointer shadow-sm active:scale-[0.97]"
                        title={language === 'ar' ? 'قراءة وتفريغ الجداول والملاحظات من الصور' : 'Image to Text / OCR'}
                      >
                        
                        <span>{language === 'ar' ? 'قراءة جدول (OCR)' : 'Table OCR'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsAssistantModalOpen(true)}
                        className="flex items-center gap-1 px-2.5 py-1 min-h-[30px] rounded-lg bg-blue-600/25 hover:bg-blue-600/40 text-blue-300 border border-blue-500/40 text-[11px] font-bold transition-all duration-150 ease-out cursor-pointer shadow-sm active:scale-[0.97]"
                        title={language === 'ar' ? 'استشارة المساعد الذكي عن كود البناء السعودي' : 'Ask AI Assistant'}
                      >
                        
                        <span>{language === 'ar' ? 'استشارة الكود' : 'Ask Code AI'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {notesFormatError && (
                  <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      
                      <span>{notesFormatError}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={handleFormatInspectorNotes}
                        className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/40 font-bold text-[11px] cursor-pointer"
                      >
                        {language === 'ar' ? 'إعادة المحاولة' : 'Retry'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotesFormatError(null)}
                        className="p-1 rounded-lg hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                      >
                        <span className="text-base leading-none font-bold">×</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Quick Preset Observations Bar */}
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] text-slate-400 font-bold block">{t('quickPresetsLabel')}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {quickPresetNotes.map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleAddPresetToNotes(preset)}
                        className="px-2.5 py-1 rounded-lg bg-[#121a2d] hover:bg-slate-800 text-slate-300 hover:text-amber-300 border border-slate-700 text-[11px] font-medium transition-all text-right flex items-center gap-1 cursor-pointer"
                      >
                        
                        <span>{preset}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Detected Elements Table */}
          {activeResult && activeResult.detectedElements && (
            <div className="bg-[#0d1424] rounded-3xl p-5 border border-slate-800 shadow-xl">
              <div className="flex items-center gap-2 mb-3 text-white font-bold text-sm">
                
                <span>{t('detectedElementsTitle')}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="bg-slate-900/90 text-slate-300 border-b border-slate-800">
                      <th className="py-2.5 px-3 font-bold">{t('tableElement')}</th>
                      <th className="py-2.5 px-3 font-bold">{t('tableDimensions')}</th>
                      <th className="py-2.5 px-3 font-bold">{t('tableCondition')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-slate-300">
                    {activeResult.detectedElements.map((el, i) => (
                      <tr key={i} className="hover:bg-slate-800/50">
                        <td className="py-2.5 px-3 font-semibold text-white">{el.name}</td>
                        <td className="py-2.5 px-3 font-mono text-amber-300">{el.dimensionsEstimated}</td>
                        <td className="py-2.5 px-3">{el.condition}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Compliance Scorecard & Findings List */}
        <div className="lg:col-span-5 space-y-4">
          {activeResult ? (
            <>
              {/* Executive Scorecard */}
              <div className="bg-[#0d1424] rounded-3xl p-5 border border-slate-800 shadow-xl">
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] text-amber-400 font-bold">
                      {activeResult.summary.elementCategory} | {activeResult.summary.constructionStage}
                    </span>
                    {activeResult.isDemoFallback && (
                      <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-black">
                        {t('demoFallbackBadge')}
                      </span>
                    )}
                  </div>
                    <h2 className="text-base font-black text-white mt-0.5">
                      {activeResult.summary.title}
                    </h2>
                  </div>

                  <div className="text-center bg-[#090e1a] border border-slate-800 rounded-2xl p-2.5 min-w-[90px] shadow-inner">
                    <div
                      className={`text-2xl font-black ${
                        activeResult.summary.complianceScore >= 80
                          ? 'text-emerald-400'
                          : activeResult.summary.complianceScore >= 50
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {activeResult.summary.complianceScore}%
                    </div>
                    <span className="text-[10px] text-slate-400 font-bold block">{t('complianceIndex')}</span>
                  </div>
                </div>

                {/* Status Decision Banner */}
                <div
                  className={`p-3 rounded-2xl border flex items-center justify-between text-xs font-bold mb-3 ${
                    activeResult.summary.overallStatus.includes('مرفوض') || activeResult.summary.overallStatus.toLowerCase().includes('reject')
                      ? 'bg-rose-950/60 border-rose-700/60 text-rose-200'
                      : activeResult.summary.overallStatus.includes('تحفظات') || activeResult.summary.overallStatus.toLowerCase().includes('conditional')
                      ? 'bg-amber-950/60 border-amber-700/60 text-amber-200'
                      : 'bg-emerald-950/60 border-emerald-700/60 text-emerald-200'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span>{t('officialDecisionTitle')}: {activeResult.summary.overallStatus}</span>
                  </div>
                </div>

                {/* Honest Provider Status & Mandatory Engineer Review Gate */}
                {(() => {
                  const pendingCount = (activeResult.findings || []).filter(
                    (f) => f.aiDraft && (!f.engineerReviewStatus || f.engineerReviewStatus === 'pending_review')
                  ).length;
                  const rejectedCount = (activeResult.findings || []).filter(
                    (f) => f.engineerReviewStatus === 'rejected'
                  ).length;
                  const needsEngineerApproval =
                    activeResult.engineerReviewStatus === 'pending_review' || pendingCount > 0;
                  return (
                    <div className="space-y-2 mb-3">
                      <div
                        className={`p-3 rounded-2xl border text-xs space-y-2 ${
                          activeResult.isDemoFallback
                            ? 'bg-amber-950/40 border-amber-600/60 text-amber-200'
                            : needsEngineerApproval
                            ? 'bg-sky-950/40 border-sky-500/50 text-sky-100'
                            : 'bg-emerald-950/40 border-emerald-600/50 text-emerald-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
                                activeResult.isDemoFallback
                                  ? 'bg-amber-500/20 text-amber-200 border-amber-500/50'
                                  : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                              }`}
                            >
                              {activeResult.isDemoFallback
                                ? language === 'ar'
                                  ? 'تحليل تجريبي (Demo Fallback)'
                                  : 'Demo Analysis (Fallback)'
                                : language === 'ar'
                                ? `تحليل Gemini مباشر${activeResult.aiProviderInfo?.modelUsed ? ` — ${activeResult.aiProviderInfo.modelUsed}` : ''}`
                                : `Live Gemini${activeResult.aiProviderInfo?.modelUsed ? ` — ${activeResult.aiProviderInfo.modelUsed}` : ''}`}
                            </span>

                            <span
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
                                needsEngineerApproval
                                  ? 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                                  : 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40'
                              }`}
                            >
                              {needsEngineerApproval
                                ? language === 'ar'
                                  ? 'مسودة ذكاء اصطناعي — تتطلب مراجعة واعتماد المهندس'
                                  : 'AI Draft — Requires Engineer Review & Approval'
                                : language === 'ar'
                                ? 'معتمد من المهندس المراقب'
                                : 'Approved by Engineer'}
                            </span>
                            {rejectedCount > 0 && (
                              <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-rose-500/20 text-rose-200 border border-rose-500/40">
                                {language === 'ar' ? `مرفوض: ${rejectedCount}` : `Rejected: ${rejectedCount}`}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap">
                            {needsEngineerApproval && (
                              <button
                                id="btn-approve-all-findings"
                                type="button"
                                onClick={handleApproveAllFindings}
                                className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] shadow-sm transition-all cursor-pointer"
                              >
                                {language === 'ar' ? 'اعتماد المهندس للنتائج' : 'Approve Findings'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={handleOpenSurveyHandoffForInspection}
                              className="px-2.5 py-1.5 rounded-xl bg-cyan-950/80 hover:bg-cyan-900 text-cyan-200 border border-cyan-500/40 font-bold text-[11px] transition-all cursor-pointer"
                            >
                              {language === 'ar' ? 'تسليم مساحي' : 'Survey Handoff'}
                            </button>
                          </div>
                        </div>

                        {activeResult.isDemoFallback && activeResult.apiErrorMessage && (
                          <div className="text-[11px] bg-slate-950/70 px-2.5 py-1.5 rounded-xl border border-amber-500/30 text-amber-200">
                            {language === 'ar'
                              ? `سبب التعثر من خادم Gemini: ${activeResult.apiErrorMessage}`
                              : `Gemini server reason: ${activeResult.apiErrorMessage}`}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-mono text-slate-300 border-t border-white/10 pt-1.5">
                          <span>GPS: {(activeResult.latitude ?? siteLatitude).toFixed(5)}°, {(activeResult.longitude ?? siteLongitude).toFixed(5)}°</span>
                          <span>Grid: {activeResult.gridReference || currentGridReference}</span>
                          <span>
                            {language === 'ar' ? 'الدقة:' : 'Accuracy:'}{' '}
                            {(activeResult.gpsAccuracyMeters ?? siteGpsAccuracy) !== undefined
                              ? `+/- ${(activeResult.gpsAccuracyMeters ?? siteGpsAccuracy)!.toFixed(1)}m`
                              : language === 'ar' ? 'تحديد يدوي' : 'Manual'}
                          </span>
                        </div>
                      </div>

                      {reviewGateNotice && (
                        <div className="p-2.5 rounded-xl bg-rose-950/80 border border-rose-500/60 text-rose-200 text-xs font-bold flex items-center justify-between gap-2 flex-wrap">
                          <span>{reviewGateNotice}</span>
                          <button
                            type="button"
                            onClick={handleApproveAllFindings}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] cursor-pointer"
                          >
                            {language === 'ar' ? 'اعتماد الآن' : 'Approve Now'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Direct Action Hub */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                  <button
                    onClick={handleGuardedOpenReportModal}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black text-xs shadow-md transition-all cursor-pointer"
                  >
                    
                    <span>{language === 'ar' ? 'حفظ التقرير بصورة' : 'Save as Image'}</span>
                  </button>
                  <button
                    onClick={() => setIsCorrespondenceModalOpen(true)}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-black text-xs shadow-md transition-all cursor-pointer hover:scale-105 active:scale-95"
                    title={language === 'ar' ? 'أنشئ مراسلة محلية: تحويل نتائج الفحص والصورة تلقائياً إلى لغة مراسلات عصرية ومؤدبة وجاهزة للإرسال للإدارة والمقاول' : 'Create Site Memo: Convert findings & photo into modern polite memo ready for dispatch'}
                  >
                    
                    <span>{language === 'ar' ? 'أنشئ مراسلة محلية' : 'Create Site Memo'}</span>
                  </button>
                  <button
                    onClick={() => setIsBlueprintModalOpen(true)}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#141e33] hover:bg-slate-800 text-amber-300 border border-amber-500/40 font-bold text-xs transition-all cursor-pointer"
                  >
                    
                    <span>{language === 'ar' ? 'مطابقة المخطط' : 'Blueprint Match'}</span>
                  </button>
                  <button
                    onClick={() => setIsSignaturesModalOpen(true)}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#141e33] hover:bg-slate-800 text-purple-300 border border-purple-500/40 font-bold text-xs transition-all cursor-pointer"
                  >
                    
                    <span>{language === 'ar' ? 'التوقيع الثلاثي' : 'Tri-Signatures'}</span>
                  </button>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed bg-[#090e1a] p-3 rounded-xl border border-slate-800 mb-3">
                  {activeResult.summary.executiveSummary}
                </p>

                {/* Compliance Formula & Weighted Deduction Equation (Rule 4) */}
                <div className="bg-[#090e1a] p-3 rounded-2xl border border-indigo-900/50 mb-4 text-xs space-y-1.5 shadow-inner">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-bold text-indigo-300 flex items-center gap-1.5 text-[11px]">
                      
                      <span>{t('complianceFormulaTitle')}</span>
                    </span>
                    <span className="font-mono text-[11px] font-black px-2.5 py-0.5 rounded-lg bg-indigo-950 text-indigo-200 border border-indigo-700/60">
                      {typeof activeResult.summary.complianceFormula === 'object'
                        ? activeResult.summary.complianceFormula.formula
                        : activeResult.summary.complianceFormula ||
                          (language === 'ar'
                            ? `100% − ${100 - activeResult.summary.complianceScore}% (احتساب ديناميكي من الملاحظات الفعلية) = ${activeResult.summary.complianceScore}%`
                            : `100% − ${100 - activeResult.summary.complianceScore}% (Dynamic score from observed findings) = ${activeResult.summary.complianceScore}%`)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono border-t border-slate-800/80 pt-1">
                    <span>
                      {language === 'ar'
                        ? 'احتساب ديناميكي من أثر كل ملاحظة فعلية بالصورة (بسيط 2–9% | متوسط 10–22% | حرج 23–45%)'
                        : 'Dynamic per-finding impact (Minor 2–9% | Medium 10–22% | Critical 23–45%)'}
                    </span>
                    <span className="text-amber-400 font-bold">
                      {language === 'ar' ? `إجمالي الخصم: -${100 - activeResult.summary.complianceScore}%` : `Total Penalty: -${100 - activeResult.summary.complianceScore}%`}
                    </span>
                  </div>
                </div>

                {/* Findings Count Chips */}
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <button
                    onClick={() => setSeverityFilter('critical')}
                    className={`p-2.5 rounded-xl border transition-all ${
                      severityFilter === 'critical'
                        ? 'bg-rose-950 border-rose-500 font-bold text-rose-200 ring-1 ring-rose-400'
                        : 'bg-[#121a2c] border-slate-800 text-rose-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className="block text-lg font-black text-rose-400">
                      {activeResult.summary.criticalDefectsCount}
                    </span>
                    <span className="text-[11px]">{t('criticalCountLabel')}</span>
                  </button>

                  <button
                    onClick={() => setSeverityFilter('medium')}
                    className={`p-2.5 rounded-xl border transition-all ${
                      severityFilter === 'medium'
                        ? 'bg-amber-950 border-amber-500 font-bold text-amber-200 ring-1 ring-amber-400'
                        : 'bg-[#121a2c] border-slate-800 text-amber-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className="block text-lg font-black text-amber-400">
                      {activeResult.summary.mediumDefectsCount}
                    </span>
                    <span className="text-[11px]">{t('mediumCountLabel')}</span>
                  </button>

                  <button
                    onClick={() => setSeverityFilter('minor')}
                    className={`p-2.5 rounded-xl border transition-all ${
                      severityFilter === 'minor'
                        ? 'bg-purple-950 border-purple-500 font-bold text-purple-200 ring-1 ring-purple-400'
                        : 'bg-[#121a2c] border-slate-800 text-purple-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className="block text-lg font-black text-purple-400">
                      {activeResult.summary.minorDefectsCount}
                    </span>
                    <span className="text-[11px]">{t('minorCountLabel')}</span>
                  </button>
                </div>

                {severityFilter !== 'all' && (
                  <button
                    onClick={() => setSeverityFilter('all')}
                    className="w-full text-center text-xs text-amber-400 hover:underline mt-2 font-bold"
                  >
                    {language === 'ar'
                      ? `إلغاء التصفية وعرض كافة الملاحظات (${activeResult.findings.length})`
                      : `Clear filter and show all findings (${activeResult.findings.length})`}
                  </button>
                )}
              </div>

              {/* Structured Concise Field Inspection Brief (الملاحظات الميدانية المباشرة بدون تخمين) */}
              {(() => {
                const brief = activeResult.fieldInspectionBrief || {
                  executionAndComplianceNotes: (activeResult.detectedElements || []).map(
                    (el) => `${el.name}: ${el.condition} (${el.dimensionsEstimated})`
                  ),
                  violationsNeedingRectification: (activeResult.findings || [])
                    .filter((f) => f.severity !== 'compliant')
                    .map((f) => `${f.title} — ${f.sbcCodeReference}`),
                  pointsNeedingOnSiteVerification: [
                    ...(activeResult.siteEngineeringRecommendations || []),
                    language === 'ar'
                      ? 'التأكد من القياسات الفعلية والأبعاد في الموقع بأدوات القياس المعايرة — يحتاج تحقق بصري أدق عند الزوايا أو الإضاءة المحدودة.'
                      : 'Verify actual dimensions and spacing on site using calibrated measuring tools — needs closer visual verification where angles or lighting are limited.',
                  ],
                  hasAttachedBlueprint: Boolean(activeResult.blueprintComparison || currentBlueprintItem),
                };

                const copyBriefText = () => {
                  const lines: string[] = [];
                  if (brief.pathGeometryType) {
                    lines.push(
                      language === 'ar'
                        ? `نوع المسار الهندسي الظاهر: ${brief.pathGeometryType}\n`
                        : `Identified Path Geometry: ${brief.pathGeometryType}\n`
                    );
                  }
                  if (brief.blueprintComparisonSummary) {
                    lines.push(
                      language === 'ar'
                        ? `مقارنة المخطط بالمنفذ:\n${brief.blueprintComparisonSummary}\n`
                        : `Blueprint vs. As-Built Comparison:\n${brief.blueprintComparisonSummary}\n`
                    );
                  }
                  lines.push(language === 'ar' ? '• ملاحظات التنفيذ والمطابقة:' : '• Execution & Compliance Notes:');
                  (brief.executionAndComplianceNotes || []).forEach((item) => lines.push(`  - ${item}`));
                  lines.push(
                    language === 'ar'
                      ? '\n• مخالفات أو ملاحظات تحتاج معالجة:'
                      : '\n• Violations or Items Requiring Rectification:'
                  );
                  (brief.violationsNeedingRectification || []).forEach((item) => lines.push(`  - ${item}`));
                  lines.push(
                    language === 'ar'
                      ? '\n• نقاط تتطلب قياساً أو تأكيداً إضافياً في الموقع:'
                      : '\n• Points Requiring Field Verification or Measurement:'
                  );
                  (brief.pointsNeedingOnSiteVerification || []).forEach((item) => lines.push(`  - ${item}`));
                  navigator.clipboard.writeText(lines.join('\n'));
                  setCopiedBrief(true);
                  setTimeout(() => setCopiedBrief(false), 2000);
                };

                return (
                  <div className="bg-[#0d1424] rounded-3xl p-4 sm:p-5 border border-sky-500/35 shadow-xl space-y-3.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap border-b border-slate-800 pb-3">
                      <div className="flex items-center gap-2">
                        
                        <div>
                          <h3 className="text-xs sm:text-sm font-black text-white">
                            {language === 'ar' ? 'ملخص المراقبة الميدانية المباشر' : 'Direct Field Inspection Brief'}
                          </h3>
                          <p className="text-[10px] text-slate-400">
                            {language === 'ar'
                              ? 'تقييم موضوعي دون تهويل • يميّز بين المسار المستقيم والمنحني (القوس) ويذكر «يتطلب تحققاً ميدانياً» عند عدم وضوح التفاصيل'
                              : 'Objective inspection without exaggeration • distinguishes straight vs. curved paths'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {brief.pathGeometryType && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-200 border border-indigo-500/35">
                            {language === 'ar' ? `نوع المسار: ${brief.pathGeometryType}` : `Geometry: ${brief.pathGeometryType}`}
                          </span>
                        )}
                        {brief.hasAttachedBlueprint && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                            {language === 'ar' ? 'تم تحليل صورة الموقع + المخطط معاً' : 'Site Photo + Blueprint Compared'}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={copyBriefText}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold border border-slate-700 cursor-pointer transition-all"
                        >
                          {copiedBrief ? (
                            <>
                              
                              <span className="text-emerald-300">{language === 'ar' ? 'تم النسخ' : 'Copied'}</span>
                            </>
                          ) : (
                            <>
                              
                              <span>{language === 'ar' ? 'نسخ الملخص' : 'Copy Brief'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {brief.blueprintComparisonSummary && (
                      <div className="p-3 rounded-2xl bg-sky-950/35 border border-sky-500/30 text-xs text-sky-100 leading-relaxed">
                        <span className="font-black text-sky-300 block mb-1">
                          {brief.hasAttachedBlueprint
                            ? language === 'ar'
                              ? 'المقارنة بين المخطط والمنفذ في الموقع:'
                              : 'Blueprint vs. On-Site Execution:'
                            : language === 'ar'
                            ? 'نطاق التقييم الميداني:'
                            : 'Field Inspection Scope:'}
                        </span>
                        {brief.blueprintComparisonSummary}
                      </div>
                    )}

                    {/* 1. ملاحظات التنفيذ والمطابقة */}
                    <div className="p-3 rounded-2xl bg-emerald-950/20 border border-emerald-500/25 space-y-1.5">
                      <h4 className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                        
                        <span>{language === 'ar' ? '1. ملاحظات التنفيذ والمطابقة' : '1. Execution & Compliance Notes'}</span>
                      </h4>
                      <ul className="space-y-1 text-xs text-slate-200 list-disc list-inside leading-relaxed">
                        {(brief.executionAndComplianceNotes && brief.executionAndComplianceNotes.length > 0
                          ? brief.executionAndComplianceNotes
                          : [language === 'ar' ? 'يحتاج تحقق بصري أدق لتأكيد تفاصيل التنفيذ.' : 'Needs closer visual verification.']
                        ).map((note, idx) => (
                          <li key={idx}>{note}</li>
                        ))}
                      </ul>
                    </div>

                    {/* 2. مخالفات أو ملاحظات تحتاج معالجة */}
                    <div className="p-3 rounded-2xl bg-rose-950/25 border border-rose-500/30 space-y-1.5">
                      <h4 className="text-xs font-black text-rose-300 flex items-center gap-1.5">
                        
                        <span>{language === 'ar' ? '2. مخالفات أو ملاحظات تحتاج معالجة' : '2. Violations Needing Rectification'}</span>
                      </h4>
                      <ul className="space-y-1 text-xs text-rose-100/95 list-disc list-inside leading-relaxed">
                        {(brief.violationsNeedingRectification && brief.violationsNeedingRectification.length > 0
                          ? brief.violationsNeedingRectification
                          : [language === 'ar' ? 'لم تُرصد مخالفات واضحة بصرياً في الزاوية المصوّرة.' : 'No clear visual violations detected from this angle.']
                        ).map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>

                    {/* 3. نقاط تتطلب قياساً أو تأكيداً إضافياً في الموقع */}
                    <div className="p-3 rounded-2xl bg-amber-950/25 border border-amber-500/30 space-y-1.5">
                      <h4 className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                        
                        <span>{language === 'ar' ? '3. نقاط تتطلب قياساً أو تأكيداً إضافياً في الموقع' : '3. Points Requiring On-Site Verification'}</span>
                      </h4>
                      <ul className="space-y-1.5 text-xs text-amber-100/95 list-disc list-inside leading-relaxed">
                        {(brief.pointsNeedingOnSiteVerification && brief.pointsNeedingOnSiteVerification.length > 0
                          ? brief.pointsNeedingOnSiteVerification
                          : [language === 'ar' ? 'يحتاج تحقق بصري أدق وقياس ميداني مباشر للتفاصيل الدقيقة.' : 'Needs closer visual verification and direct site measurement.']
                        ).map((point, idx) => (
                          <li key={idx}>
                            {point}
                            {point.includes('يحتاج تحقق بصري أدق') && (
                              <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[10px] font-black text-amber-200">
                                تحقق بصري أدق
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                );
              })()}

              {/* Audit Workflow Guide Banner */}
              <div className="bg-gradient-to-r from-slate-900 via-[#0d1424] to-[#121c32] p-3.5 rounded-2xl border border-amber-500/30 text-xs shadow-lg space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 text-amber-300 font-black">
                    
                    <span>{t('auditWorkflowTitle')}</span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono">
                    {language === 'ar' ? 'نظام التحقق الميداني المعتمد' : 'Verified Field Audit System'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-300">
                  <div className="bg-[#151f34]/80 p-2 rounded-xl border border-slate-800 flex items-start gap-1.5">
                    <span className="w-4 h-4 rounded-full bg-amber-500/20 text-amber-300 font-mono font-bold flex items-center justify-center text-[10px] shrink-0">1</span>
                    <span>{t('auditStep1')}</span>
                  </div>
                  <div className="bg-[#151f34]/80 p-2 rounded-xl border border-slate-800 flex items-start gap-1.5">
                    <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-300 font-mono font-bold flex items-center justify-center text-[10px] shrink-0">2</span>
                    <span>{t('auditStep2')}</span>
                  </div>
                  <div className="bg-[#151f34]/80 p-2 rounded-xl border border-slate-800 flex items-start gap-1.5">
                    <span className="w-4 h-4 rounded-full bg-blue-500/20 text-blue-300 font-mono font-bold flex items-center justify-center text-[10px] shrink-0">3</span>
                    <span>{t('auditStep3')}</span>
                  </div>
                  <div className="bg-[#151f34]/80 p-2 rounded-xl border border-slate-800 flex items-start gap-1.5">
                    <span className="w-4 h-4 rounded-full bg-purple-500/20 text-purple-300 font-mono font-bold flex items-center justify-center text-[10px] shrink-0">4</span>
                    <span>{t('auditStep4')}</span>
                  </div>
                </div>
              </div>

              {/* Detailed Findings List & Add Finding Action */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h3 className="font-black text-sm text-white">
                      {t('findingsSectionTitle')} ({filteredFindings.length}):
                    </h3>

                    {/* View Switcher: Table vs Cards */}
                    <div className="inline-flex rounded-xl bg-slate-900 p-0.5 border border-slate-800 text-xs">
                      <button
                        onClick={() => setFindingsViewMode('table')}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold transition-all ${
                          findingsViewMode === 'table'
                            ? 'bg-amber-500 text-slate-950 shadow-sm'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                        title={t('viewModeTable')}
                      >
                        
                        <span className="inline">{t('viewModeTable')}</span>
                      </button>
                      <button
                        onClick={() => setFindingsViewMode('cards')}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold transition-all ${
                          findingsViewMode === 'cards'
                            ? 'bg-amber-500 text-slate-950 shadow-sm'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                        title={t('viewModeBoxes')}
                      >
                        
                        <span className="inline">{t('viewModeBoxes')}</span>
                      </button>
                    </div>

                    {/* Category Filter Bar Toggle Button */}
                    <button
                      type="button"
                      id="btn-findings-category-filter-toggle"
                      onClick={() => setShowCategoryFilterBar((prev) => !prev)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                        showCategoryFilterBar
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-sm'
                          : selectedCategory !== 'all'
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                          : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
                      }`}
                      title={language === 'ar' ? 'إظهار / إخفاء شريط تصنيفات العيوب والملاحظات' : 'Toggle Defect Categories Filter Bar'}
                    >
                      
                      <span>{language === 'ar' ? 'تصنيفات العيوب' : 'Defect Categories'}</span>
                      {selectedCategory !== 'all' && (
                        <span className="px-1.5 py-0.2 rounded-md bg-amber-500 text-slate-950 text-[10px] font-mono font-black">
                          {selectedCategory}
                        </span>
                      )}
                      
                    </button>
                  </div>

                  {/* Add New Finding Button */}
                  <button
                    onClick={handleOpenAddFinding}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-black shadow-md transition-all cursor-pointer"
                  >
                    
                    <span>{t('addNewFindingBtn')}</span>
                  </button>
                </div>

                {/* Collapsible Defect Categories & Saudi Building Code Filter Bar */}
                {showCategoryFilterBar && (
                  <div className="bg-[#090f1e] p-3 rounded-2xl border border-amber-500/30 flex flex-col gap-2.5 animate-in fade-in slide-in-from-top-1 duration-200 shadow-xl">
                    <div className="flex items-center justify-between text-xs flex-wrap gap-2">
                      <span className="font-black text-amber-300 flex items-center gap-1.5">
                        
                        <span>{language === 'ar' ? 'تصفية الملاحظات وفق تصنيفات كود البناء السعودي (SBC):' : 'Filter Findings by SBC Category:'}</span>
                      </span>
                      {selectedCategory !== 'all' && (
                        <button
                          type="button"
                          onClick={() => setSelectedCategory('all')}
                          className="text-[11px] text-amber-400 hover:underline font-bold cursor-pointer"
                        >
                          {language === 'ar' ? 'إلغاء التصفية (عرض كافة الملاحظات)' : 'Clear Filter (Show All)'}
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {[
                        { id: 'all', label: language === 'ar' ? 'كافة التصنيفات' : 'All Categories', icon: '' },
                        { id: 'SBC 304', label: 'SBC 304 - ' + (language === 'ar' ? 'الخرسانة والتسليح' : 'Concrete & Rebar'), icon: '' },
                        { id: 'SBC 801', label: 'SBC 801 - ' + (language === 'ar' ? 'السلامة ومكافحة الحريق' : 'Fire Safety'), icon: '' },
                        { id: 'SBC 601', label: 'SBC 601 - ' + (language === 'ar' ? 'كفاءة الطاقة والعزل' : 'Energy & Insulation'), icon: '' },
                        { id: 'SBC 305', label: 'SBC 305 - ' + (language === 'ar' ? 'المباني الطوبية' : 'Masonry'), icon: '' },
                        { id: 'SBC 303', label: 'SBC 303 - ' + (language === 'ar' ? 'التربة والأساسات' : 'Soil & Foundations'), icon: '' },
                        { id: 'MEP', label: 'MEP - ' + (language === 'ar' ? 'الكهروميكانيك والسباكة' : 'Electromechanical'), icon: '' },
                        { id: 'finishes', label: language === 'ar' ? 'التشطيبات والعوازل' : 'Finishes & Insulation', icon: '' },
                      ].map((cat) => {
                        const count =
                          cat.id === 'all'
                            ? activeResult?.findings.length || 0
                            : activeResult?.findings.filter(
                                (f) =>
                                  (f.sbcCodeReference && f.sbcCodeReference.toLowerCase().includes(cat.id.toLowerCase())) ||
                                  (f.title && f.title.toLowerCase().includes(cat.id.toLowerCase())) ||
                                  (f.sbcCodeTitle && f.sbcCodeTitle.toLowerCase().includes(cat.id.toLowerCase()))
                              ).length || 0;

                        const isSelected = selectedCategory === cat.id;

                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSelectedCategory(cat.id)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                              isSelected
                                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 border-amber-400 shadow-md font-black'
                                : 'bg-slate-900/90 hover:bg-slate-800 text-slate-300 border-slate-700/80 hover:text-white'
                            }`}
                          >
                            <span>{cat.icon}</span>
                            <span>{cat.label}</span>
                            <span
                              className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                                isSelected ? 'bg-slate-950/30 text-slate-950 font-black' : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {filteredFindings.length === 0 ? (
                  <div className="p-6 text-center text-slate-400 bg-[#0d1424] rounded-2xl border border-slate-800 text-xs space-y-2">
                    <p>{language === 'ar' ? 'لا توجد ملاحظات تطابق معيار التصفية المختار.' : 'No findings matching filter.'}</p>
                    <button
                      onClick={handleOpenAddFinding}
                      className="text-amber-400 font-bold hover:underline"
                    >
                      {t('addNewFindingBtn')}
                    </button>
                  </div>
                ) : findingsViewMode === 'table' ? (
                  /* ========================================================= */
                  /* DECOUPLED AUDIT TABLE VIEW (Clean row-by-row columns)     */
                  /* ========================================================= */
                  <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0d1424] shadow-xl">
                    <table className="w-full text-start text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#121c32] text-slate-300 border-b border-slate-700/80">
                          <th className="py-2.5 px-3 text-start font-black text-amber-300 w-24 shrink-0">
                            {t('boxRegionLabel')}
                          </th>
                          <th className="py-2.5 px-3 text-start font-black text-slate-200 min-w-[200px]">
                            {t('defectDescLabel')}
                          </th>
                          <th className="py-2.5 px-3 text-start font-black text-amber-400 min-w-[140px]">
                            {t('sbcClauseLabel')}
                          </th>
                          <th className="py-2.5 px-3 text-start font-black text-slate-200 w-24">
                            {t('severityLabel')}
                          </th>
                          <th className="py-2.5 px-3 text-start font-black text-emerald-300 min-w-[180px]">
                            {t('requiredActionLabel')}
                          </th>
                          <th className="py-2.5 px-3 text-center font-black text-slate-400 w-20">
                            {t('actionsLabel')}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {filteredFindings.map((finding) => {
                          const isSelected = selectedFindingId === finding.id;
                          return (
                            <tr
                              key={finding.id}
                              onClick={() => setSelectedFindingId(finding.id)}
                              className={`transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-amber-500/15 ring-1 ring-amber-500/50'
                                  : 'hover:bg-slate-800/40'
                              }`}
                            >
                              {/* Box / Location */}
                              <td className="py-3 px-3 align-top">
                                <div className="flex flex-col gap-1 items-start">
                                  <span className="font-mono font-black text-xs px-2 py-0.5 rounded bg-slate-900 text-amber-300 border border-slate-700">
                                    {finding.id}
                                  </span>
                                  <span className="font-mono text-[9px] text-slate-500">
                                    [{finding.boundingBox.ymin}%, {finding.boundingBox.xmin}%]
                                  </span>
                                </div>
                              </td>

                              {/* Defect Description (Inside Box Only) + Accuracy Matrix */}
                              <td className="py-3 px-3 align-top space-y-1.5">
                                <div className="flex items-center flex-wrap gap-1.5">
                                  <div className="font-bold text-white text-xs leading-snug">
                                    {finding.title}
                                  </div>
                                  {typeof finding.impactPoints === 'number' && finding.impactPoints > 0 && finding.severity !== 'compliant' && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-950/70 border border-rose-700/60 text-rose-300 font-mono text-[9.5px] font-bold">
                                      -{finding.impactPoints}%
                                    </span>
                                  )}
                                  {finding.verificationStatus && (
                                    <span
                                      className={`px-1.5 py-0.5 rounded border text-[9.5px] font-bold ${
                                        finding.verificationStatus === 'matches_blueprint' || finding.verificationStatus === 'compliant_field_execution'
                                          ? 'bg-emerald-950/70 border-emerald-700/60 text-emerald-300'
                                          : finding.verificationStatus === 'deviates_from_blueprint'
                                          ? 'bg-rose-950/70 border-rose-700/60 text-rose-300'
                                          : finding.verificationStatus === 'requires_field_verification'
                                          ? 'bg-amber-950/70 border-amber-700/60 text-amber-300'
                                          : 'bg-sky-950/70 border-sky-700/60 text-sky-300'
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
                                </div>
                                <div className="text-slate-300 text-[11px] leading-relaxed">
                                  {finding.visualEvidence}
                                </div>

                                {/* Precision Measurement & Discrepancy Matrix (5-Column Layout) */}
                                {(finding.measuredValue || finding.limitValue || finding.varianceText) && (() => {
                                  const percentMatch = (finding.varianceText || '').match(/([+-]?\d+(?:\.\d+)?%)/);
                                  const percent = percentMatch ? percentMatch[1] : (finding.severity === 'critical' ? '-40%' : finding.severity === 'medium' ? '-25%' : '-10%');
                                  let diff = (finding.varianceText || '').replace(/\s*\([+-]?\d+(?:\.\d+)?%[^)]*\)/g, '').trim();
                                  if (!diff) diff = finding.varianceText || (language === 'ar' ? 'انحراف' : 'Deviation');
                                  const statusText = finding.severity === 'critical'
                                    ? (language === 'ar' ? 'مخالف (حرج)' : 'Critical')
                                    : finding.severity === 'medium'
                                    ? (language === 'ar' ? 'غير مطابق' : 'Non-compliant')
                                    : (language === 'ar' ? 'ملاحظة' : 'Minor note');

                                  return (
                                    <div className="bg-[#080d19] rounded-xl border border-slate-800 overflow-hidden text-[10px]">
                                      <div className="bg-slate-900/90 px-2 py-1 font-bold text-slate-300 text-[9.5px] flex items-center justify-between border-b border-slate-800 flex-wrap gap-1">
                                        <span className="flex items-center gap-1 font-sans text-amber-300">
                                          
                                          <span>{language === 'ar' ? 'جدول مقارنة القياس والحد المطلوب:' : 'Measurement Comparison Matrix:'}</span>
                                        </span>
                                        <span className="text-[8.5px] font-mono text-amber-300 bg-amber-950/80 px-1.5 py-0.5 rounded border border-amber-800/80 font-bold">
                                          {language === 'ar' ? 'مقاس من الصورة — تقريبي' : 'Image-derived approx'}
                                        </span>
                                      </div>
                                      <div className="grid grid-cols-5 divide-x divide-slate-800 font-mono text-center p-1.5 gap-1 bg-[#050b14]">
                                        <div className="p-1 rounded bg-blue-950/40 border border-blue-900/40">
                                          <span className="text-[7.5px] text-blue-300 block font-sans">{language === 'ar' ? 'الفعلي' : 'Actual'}</span>
                                          <span className="font-bold text-blue-200 text-[9.5px] block mt-0.5">{finding.measuredValue || '—'}</span>
                                        </div>
                                        <div className="p-1 rounded bg-slate-900/80 border border-slate-800">
                                          <span className="text-[7.5px] text-slate-400 block font-sans">{language === 'ar' ? 'المطلوب' : 'Required'}</span>
                                          <span className="font-bold text-slate-200 text-[9.5px] block mt-0.5">{finding.limitValue || '—'}</span>
                                        </div>
                                        <div className="p-1 rounded bg-rose-950/40 border border-rose-900/40">
                                          <span className="text-[7.5px] text-rose-300 block font-sans">{language === 'ar' ? 'الفرق' : 'Diff'}</span>
                                          <span className="font-bold text-rose-200 text-[9.5px] block mt-0.5">{diff}</span>
                                        </div>
                                        <div className="p-1 rounded bg-amber-950/40 border border-amber-900/40">
                                          <span className="text-[7.5px] text-amber-300 block font-sans">{language === 'ar' ? 'النسبة' : 'Variance'}</span>
                                          <span className="font-bold text-amber-200 text-[9.5px] block mt-0.5">{percent}</span>
                                        </div>
                                        <div className="p-1 rounded bg-rose-950/80 border border-rose-800/80">
                                          <span className="text-[7.5px] text-rose-300 block font-sans font-bold">{language === 'ar' ? 'الحالة' : 'Status'}</span>
                                          <span className="font-bold text-rose-200 text-[8.5px] block mt-0.5">{statusText}</span>
                                        </div>
                                      </div>
                                      {finding.measurementSource && (
                                        <div className="px-2 py-0.5 bg-slate-900/70 text-[8.5px] text-slate-400 font-mono border-t border-slate-800/80 flex items-center justify-between">
                                          <span> {t('measurementSourceLabel')}: <strong className="text-amber-300">{finding.measurementSource}</strong></span>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })()}
                              </td>

                              {/* SBC Code Clause & Mandatory Status (Rule 3) */}
                              <td className="py-3 px-3 align-top space-y-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenSbcClause(finding.sbcCodeReference);
                                  }}
                                  className="group text-start font-mono font-bold text-amber-400 text-xs hover:text-amber-300 flex items-center gap-1 hover:underline cursor-pointer"
                                  title={language === 'ar' ? 'انقر لعرض النص الكامل وتفسير البند الهندسي' : 'Click to inspect full SBC clause'}
                                >
                                  <span>{finding.sbcCodeReference}</span>
                                  
                                </button>
                                <div className="text-slate-400 text-[10px] truncate max-w-[160px]">
                                  {finding.sbcCodeTitle}
                                </div>
                                <div className="flex items-center gap-1">
                                  <span
                                    className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                      finding.isMandatory !== false
                                        ? 'bg-rose-950 text-rose-300 border border-rose-800/60'
                                        : 'bg-blue-950 text-blue-300 border border-blue-800/60'
                                    }`}
                                  >
                                    {finding.isMandatory !== false ? t('mandatoryClauseLabel') : t('recommendationClauseLabel')}
                                  </span>
                                  {finding.clauseNumber && (
                                    <span className="font-mono text-[9px] text-slate-500">
                                      {t('clauseNumberLabel')}: {finding.clauseNumber}
                                    </span>
                                  )}
                                </div>
                                {finding.sbcClauseText && (
                                  <div className="mt-1.5 text-[9px] text-slate-300 bg-slate-950/80 p-2 rounded-lg border border-slate-700/80 leading-relaxed font-sans">
                                    <span className="text-emerald-300 font-bold block mb-0.5">
                                       {language === 'ar' ? 'نص مادة الكود السعودي:' : 'SBC Statutory Provision:'}
                                    </span>
                                    {finding.sbcClauseText}
                                  </div>
                                )}
                              </td>

                              {/* Severity */}
                              <td className="py-3 px-3 align-top">
                                {getSeverityBadge(finding.severity)}
                              </td>

                              {/* Required Action */}
                              <td className="py-3 px-3 align-top space-y-1.5 text-slate-300 text-[11px]">
                                <div className="font-semibold text-emerald-300">
                                  {finding.rectificationPlan.method}
                                </div>

                                {/* Responsible Party & Timeframe Badges */}
                                <div className="flex flex-wrap items-center gap-1 text-[9.5px]">
                                  <span className="px-1.5 py-0.5 rounded bg-blue-950/70 border border-blue-800 text-blue-300 font-medium">
                                     {language === 'ar' ? 'المسؤول:' : 'Resp:'} {finding.rectificationPlan.responsibleParty || finding.responsibleParty || (language === 'ar' ? 'مقاول الهيكل الإنشائي' : 'General Contractor')}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-800 text-amber-300 font-medium">
                                     {language === 'ar' ? 'المهلة:' : 'Time:'} {finding.rectificationPlan.timeframe || finding.timeframe || (language === 'ar' ? 'خلال 48 ساعة قبل الصب' : 'Within 48h')}
                                  </span>
                                </div>

                                {isSelected && finding.rectificationPlan.steps.length > 0 && (
                                  <ul className="list-disc list-inside text-[10px] text-slate-400 space-y-0.5 mt-1">
                                    {finding.rectificationPlan.steps.map((st, sIdx) => (
                                      <li key={sIdx}>{st}</li>
                                    ))}
                                  </ul>
                                )}
                              </td>

                                  {/* Action Buttons */}
                                  <td className="py-3 px-3 align-top text-center">
                                    <div className="flex items-center justify-center gap-1 flex-wrap">
                                      {finding.aiDraft && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={(e) => handleFindingReviewDecision(finding.id, 'approved', e)}
                                            className={`px-2 py-1 rounded-lg border text-[10.5px] font-black transition-all cursor-pointer ${
                                              finding.engineerReviewStatus === 'approved'
                                                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                                : 'bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border-emerald-700/70'
                                            }`}
                                          >
                                            {language === 'ar' ? 'اعتماد' : 'Approve'}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={(e) => handleFindingReviewDecision(finding.id, 'rejected', e)}
                                            className={`px-2 py-1 rounded-lg border text-[10.5px] font-black transition-all cursor-pointer ${
                                              finding.engineerReviewStatus === 'rejected'
                                                ? 'bg-rose-500 text-white border-rose-400'
                                                : 'bg-rose-950/70 hover:bg-rose-900 text-rose-300 border-rose-700/70'
                                            }`}
                                          >
                                            {language === 'ar' ? 'رفض' : 'Reject'}
                                          </button>
                                        </>
                                      )}
                                      {/* ربط الخريطة للملاحظة والتسليم المساحي */}
                                      {!isRuya && (
                                        <>
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setSelectedMapPinFinding(finding);
                                              setMapPinModalOpen(true);
                                            }}
                                            className="p-1.5 rounded-lg bg-cyan-950/70 hover:bg-cyan-900 text-cyan-300 border border-cyan-700/70 transition-all cursor-pointer"
                                            title={language === 'ar' ? 'تحديد موقع العيب على خريطة الموقع' : 'Pin Defect on Site Map'}
                                          >
                                            <span className="text-[11px] font-bold">{language === "ar" ? "الخريطة" : "Map"}</span>
                                          </button>
                                          <button
                                            type="button"
                                            onClick={(e) => handleOpenSurveyHandoffForFinding(finding, e)}
                                            className="px-2 py-1.5 rounded-lg bg-amber-950/70 hover:bg-amber-900 text-amber-300 border border-amber-700/70 transition-all cursor-pointer whitespace-nowrap"
                                            title={language === 'ar' ? 'إصدار بطاقة تسليم مساحي لهذه الملاحظة' : 'Open Survey Handoff Sheet'}
                                          >
                                            <span className="text-[10.5px] font-black">{language === 'ar' ? 'تسليم مساحي' : 'Survey'}</span>
                                          </button>
                                        </>
                                      )}
                                      <button
                                        onClick={(e) => handleAddToRectificationLog(finding, e)}
                                        className="px-2 py-1.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-700/70 transition-all cursor-pointer whitespace-nowrap"
                                        title={language === 'ar' ? 'تحويل الملاحظة فوراً إلى سجل NCR ومتابعة التصحيح' : 'Convert directly to Obs / NCR Log'}
                                      >
                                        <span className="text-[10.5px] font-black">{t('convertToNcr')}</span>
                                      </button>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleCopyFindingText(finding);
                                        }}
                                        className={`p-1.5 rounded-lg border transition-all ${
                                          copiedFindingId === finding.id
                                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                            : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                                        }`}
                                        title={t('copyFinding')}
                                      >
                                        <span className="text-xs font-bold">✓</span>
                                      </button>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleToggleFavoriteFinding(finding);
                                        }}
                                        className={`p-1.5 rounded-lg border transition-all ${
                                          favoriteObservations.some((fav) => fav.title === finding.title)
                                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                            : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                                        }`}
                                        title={t('saveToFavorites')}
                                      >
                                        <span className="text-[11px] font-bold">{language === "ar" ? "حفظ" : "Fav"}</span>
                                      </button>
                                      <button
                                        onClick={(e) => handleOpenEditFinding(finding, e)}
                                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-amber-500/20 text-slate-300 hover:text-amber-400 border border-slate-700 transition-all"
                                        title={t('editFindingBtn')}
                                      >
                                        <span className="text-[11px] font-bold">{language === "ar" ? "تعديل" : "Edit"}</span>
                                      </button>
                                      <button
                                        onClick={(e) => handleDeleteFinding(finding.id, e)}
                                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-400 border border-slate-700 transition-all"
                                        title={t('deleteFindingBtn')}
                                      >
                                        <span className="text-[11px] font-bold">{language === "ar" ? "حذف" : "Del"}</span>
                                      </button>
                                    </div>
                                  </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  /* ========================================================= */
                  /* DECOUPLED CARDS VIEW                                      */
                  /* ========================================================= */
                  filteredFindings.map((finding) => {
                    const isSelected = selectedFindingId === finding.id;
                    const isFav = favoriteObservations.some((fav) => fav.title === finding.title);
                    return (
                      <div
                        key={finding.id}
                        onClick={() => setSelectedFindingId(finding.id)}
                        className={`rounded-2xl p-4 border transition-all cursor-pointer ${getSeverityBorderColor(
                          finding.severity,
                          isSelected
                        )}`}
                      >
                        {/* Line 1: Header (Box ID + Title + Severity + Copy/Star/Edit/Delete) */}
                        <div className="flex items-start justify-between gap-2 mb-2.5 pb-2 border-b border-slate-800/80">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-black bg-slate-900 px-2.5 py-0.5 rounded text-amber-300 border border-slate-700">
                              {finding.id}
                            </span>
                            <h4 className="font-bold text-white text-sm leading-snug">
                              {finding.title}
                            </h4>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                            {typeof finding.impactPoints === 'number' && finding.impactPoints > 0 && finding.severity !== 'compliant' && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-950/70 border border-rose-700/60 text-rose-300 font-mono text-[10px] font-bold">
                                -{finding.impactPoints}%
                              </span>
                            )}
                            {finding.verificationStatus && (
                              <span
                                className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                                  finding.verificationStatus === 'matches_blueprint' || finding.verificationStatus === 'compliant_field_execution'
                                    ? 'bg-emerald-950/70 border-emerald-700/60 text-emerald-300'
                                    : finding.verificationStatus === 'deviates_from_blueprint'
                                    ? 'bg-rose-950/70 border-rose-700/60 text-rose-300'
                                    : finding.verificationStatus === 'requires_field_verification'
                                    ? 'bg-amber-950/70 border-amber-700/60 text-amber-300'
                                    : 'bg-sky-950/70 border-sky-700/60 text-sky-300'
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
                            {getSeverityBadge(finding.severity)}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyFindingText(finding);
                              }}
                              className={`p-1 rounded-lg border transition-all ${
                                copiedFindingId === finding.id
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                  : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700'
                              }`}
                              title={t('copyFinding')}
                            >
                              <span className="text-xs font-bold">✓</span>
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleFavoriteFinding(finding);
                              }}
                              className={`p-1 rounded-lg border transition-all ${
                                isFav
                                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                  : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700'
                              }`}
                              title={t('saveToFavorites')}
                            >
                              <span className="text-[11px] font-bold">{language === "ar" ? "حفظ" : "Fav"}</span>
                            </button>
                            {finding.aiDraft && (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) => handleFindingReviewDecision(finding.id, 'approved', e)}
                                  className={`px-2 py-1 rounded-lg border text-[10.5px] font-black transition-all cursor-pointer ${
                                    finding.engineerReviewStatus === 'approved'
                                      ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                      : 'bg-emerald-950/85 hover:bg-emerald-900 text-emerald-300 border-emerald-700/70'
                                  }`}
                                >
                                  {language === 'ar' ? 'اعتماد' : 'Approve'}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleFindingReviewDecision(finding.id, 'rejected', e)}
                                  className={`px-2 py-1 rounded-lg border text-[10.5px] font-black transition-all cursor-pointer ${
                                    finding.engineerReviewStatus === 'rejected'
                                      ? 'bg-rose-500 text-white border-rose-400'
                                      : 'bg-rose-950/75 hover:bg-rose-900 text-rose-300 border-rose-700/70'
                                  }`}
                                >
                                  {language === 'ar' ? 'رفض' : 'Reject'}
                                </button>
                              </>
                            )}
                            <button
                              onClick={(e) => handleAddToRectificationLog(finding, e)}
                              className="px-2 py-1 rounded-lg bg-emerald-950/85 hover:bg-emerald-900 text-emerald-300 border border-emerald-700/70 transition-all cursor-pointer"
                              title={language === 'ar' ? 'تحويل الملاحظة فوراً إلى سجل NCR ومتابعة التصحيح' : 'Convert directly to Obs / NCR Log'}
                            >
                              <span className="text-[10.5px] font-black">{t('convertToNcr')}</span>
                            </button>
                            {!isRuya && (
                              <>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedMapPinFinding(finding);
                                    setMapPinModalOpen(true);
                                  }}
                                  className="p-1 rounded-lg bg-cyan-950/80 hover:bg-cyan-900 text-cyan-300 border border-cyan-700/60 transition-all cursor-pointer"
                                  title={language === 'ar' ? 'تحديد موقع العيب على خريطة الموقع' : 'Pin on Map'}
                                >
                                  <span className="text-[11px] font-bold">{language === "ar" ? "الخريطة" : "Map"}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenSurveyHandoffForFinding(finding, e)}
                                  className="px-2 py-1 rounded-lg bg-amber-950/80 hover:bg-amber-900 text-amber-300 border border-amber-700/60 transition-all cursor-pointer"
                                  title={language === 'ar' ? 'تسليم مساحي' : 'Survey Handoff'}
                                >
                                  <span className="text-[10.5px] font-bold">{language === 'ar' ? 'تسليم مساحي' : 'Survey'}</span>
                                </button>
                              </>
                            )}
                            <button
                              onClick={(e) => handleOpenEditFinding(finding, e)}
                              className="p-1 rounded-lg bg-slate-800/80 hover:bg-amber-500/20 text-slate-300 hover:text-amber-400 border border-slate-700 transition-all"
                              title={t('editFindingBtn')}
                            >
                              <span className="text-[11px] font-bold">{language === "ar" ? "تعديل" : "Edit"}</span>
                            </button>
                            <button
                              onClick={(e) => handleDeleteFinding(finding.id, e)}
                              className="p-1 rounded-lg bg-slate-800/80 hover:bg-rose-500/20 text-slate-300 hover:text-rose-400 border border-slate-700 transition-all"
                              title={t('deleteFindingBtn')}
                            >
                              <span className="text-[11px] font-bold">{language === "ar" ? "حذف" : "Del"}</span>
                            </button>
                          </div>
                        </div>

                        {/* بيانات الموقع الجغرافي والمحور المرتبط بالعيب */}
                        {finding.mapLocation && (
                          <div className="flex flex-wrap items-center gap-2 bg-[#091524] text-cyan-300 px-3 py-1.5 rounded-xl text-[11px] font-bold border border-cyan-500/30 mb-2">
                            <span>{finding.mapLocation.axisGrid ? `المحور: ${finding.mapLocation.axisGrid}` : (finding.mapLocation.locationName || location)}</span>
                            {finding.mapLocation.floorLevel && (
                              <>
                                <span className="text-slate-500">•</span>
                                <span>{finding.mapLocation.floorLevel}</span>
                              </>
                            )}
                            {finding.mapLocation.latitude !== undefined && (
                              <span className="text-slate-300 font-mono text-[10px]">
                                ({finding.mapLocation.latitude.toFixed(5)}°, {finding.mapLocation.longitude?.toFixed(5)}°)
                              </span>
                            )}
                            {finding.mapLocation.gridReference && (
                              <span className="text-amber-300 font-mono text-[10px]">
                                {finding.mapLocation.gridReference}
                              </span>
                            )}
                            {finding.mapLocation.gpsAccuracyMeters !== undefined && (
                              <span className="text-emerald-300 font-mono text-[10px]">
                                +/- {finding.mapLocation.gpsAccuracyMeters.toFixed(1)}m
                              </span>
                            )}
                          </div>
                        )}

                        {/* Line 2: SBC Code Reference Clause with Modal Trigger & Mandatory Badge */}
                        <div className="flex items-center justify-between gap-2 bg-[#090f1d] text-amber-300 px-3 py-2 rounded-xl text-xs font-bold border border-slate-800 mb-2">
                          <div className="flex items-center gap-2 overflow-hidden flex-wrap">
                            
                            <span className="font-bold text-amber-400 shrink-0">{finding.sbcCodeReference}</span>
                            <span className="text-slate-400 text-[11px] truncate">({finding.sbcCodeTitle})</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-black ${
                                finding.isMandatory !== false
                                  ? 'bg-rose-950 text-rose-300 border border-rose-800/60'
                                  : 'bg-blue-950 text-blue-300 border border-blue-800/60'
                              }`}
                            >
                              {finding.isMandatory !== false ? t('mandatoryClauseLabel') : t('recommendationClauseLabel')}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenSbcClause(finding.sbcCodeReference);
                            }}
                            className="px-2 py-0.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[10px] font-bold flex items-center gap-1 shrink-0 transition-all cursor-pointer"
                          >
                            
                            <span>{language === 'ar' ? 'عرض نص الكود' : 'View Code'}</span>
                          </button>
                        </div>

                        {/* Line 2.5: Precision Discrepancy Matrix (5-Column Layout) */}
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
                            <div className="bg-[#080d19] rounded-xl border border-slate-800/90 mb-2.5 overflow-hidden text-xs">
                              <div className="bg-slate-900/90 px-2.5 py-1.5 font-bold text-slate-300 text-xs flex items-center justify-between border-b border-slate-800 flex-wrap gap-1.5">
                                <span className="flex items-center gap-1 font-sans text-amber-300">
                                  
                                  <span>{language === 'ar' ? 'جدول مقارنة القياس والحد المطلوب:' : 'Measurement Comparison Matrix:'}</span>
                                </span>
                                <span className="text-[10px] font-mono text-amber-300 bg-amber-950/80 px-2 py-0.5 rounded border border-amber-800/80 font-bold">
                                  {language === 'ar' ? 'تحليل بصري مباشر (Gemini)' : 'Direct Visual Analysis (Gemini)'}
                                </span>
                              </div>
                              <div className="grid grid-cols-5 divide-x divide-slate-800 font-mono text-center p-2 gap-1.5 bg-[#050b14]">
                                <div className="p-1.5 rounded bg-blue-950/40 border border-blue-900/40">
                                  <span className="text-[9px] text-blue-300 block font-sans">{language === 'ar' ? 'الفعلي' : 'Actual'}</span>
                                  <span className="font-bold text-blue-200 text-xs block mt-0.5">{finding.measuredValue || '—'}</span>
                                </div>
                                <div className="p-1.5 rounded bg-slate-900/80 border border-slate-800">
                                  <span className="text-[9px] text-slate-400 block font-sans">{language === 'ar' ? 'المطلوب' : 'Required'}</span>
                                  <span className="font-bold text-slate-200 text-xs block mt-0.5">{finding.limitValue || '—'}</span>
                                </div>
                                <div className="p-1.5 rounded bg-rose-950/40 border border-rose-900/40">
                                  <span className="text-[9px] text-rose-300 block font-sans">{language === 'ar' ? 'الفرق' : 'Diff'}</span>
                                  <span className="font-bold text-rose-200 text-xs block mt-0.5">{diff}</span>
                                </div>
                                <div className="p-1.5 rounded bg-amber-950/40 border border-amber-900/40">
                                  <span className="text-[9px] text-amber-300 block font-sans">{language === 'ar' ? 'الأثر' : 'Impact'}</span>
                                  <span className="font-bold text-amber-200 text-xs block mt-0.5">{percent}</span>
                                </div>
                                <div
                                  className={`p-1.5 rounded border ${
                                    finding.severity === 'compliant'
                                      ? 'bg-emerald-950/70 border-emerald-700/80'
                                      : 'bg-rose-950/80 border-rose-800/80'
                                  }`}
                                >
                                  <span
                                    className={`text-[9px] block font-sans font-bold ${
                                      finding.severity === 'compliant' ? 'text-emerald-300' : 'text-rose-300'
                                    }`}
                                  >
                                    {language === 'ar' ? 'الحالة' : 'Status'}
                                  </span>
                                  <span
                                    className={`font-bold text-[10px] block mt-0.5 ${
                                      finding.severity === 'compliant' ? 'text-emerald-200' : 'text-rose-200'
                                    }`}
                                  >
                                    {statusText}
                                  </span>
                                </div>
                              </div>
                              {finding.measurementSource && (
                                <div className="px-2.5 py-1 bg-slate-900/70 text-[10px] text-slate-400 font-mono border-t border-slate-800/80 flex items-center justify-between">
                                  <span> {t('measurementSourceLabel')}: <strong className="text-amber-300">{finding.measurementSource}</strong></span>
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Line 3: Comprehensive Defect / Visual Observation Details */}
                        <div className="bg-[#0b1220] p-2.5 rounded-xl border border-slate-800/80 mb-2 text-xs space-y-1.5">
                          <div>
                            <strong className="text-amber-400 block mb-0.5 text-[11px]">
                              {language === 'ar' ? 'وصف العيب والملاحظة الهندسية التفصيلية:' : 'Detailed Defect & Visual Observation:'}
                            </strong>
                            <p className="text-slate-200 leading-relaxed">{finding.visualEvidence}</p>
                          </div>
                          {finding.technicalJustification && (
                            <div className="pt-1.5 border-t border-slate-800/70">
                              <strong className="text-rose-300 block mb-0.5 text-[11px]">
                                {language === 'ar' ? 'الأثر الهندسي وحالة العيب:' : 'Engineering Impact & Condition:'}
                              </strong>
                              <p className="text-slate-300 leading-relaxed">{finding.technicalJustification}</p>
                            </div>
                          )}
                        </div>

                        {/* Line 4: Required Action Summary */}
                        <div className="bg-emerald-950/25 p-2.5 rounded-xl border border-emerald-900/40 text-xs">
                          <strong className="text-emerald-400 block mb-0.5 text-[11px]">
                            {language === 'ar' ? 'الإجراء المطلوب المعتمد:' : 'Required Action Plan:'}
                          </strong>
                          <p className="text-slate-200 font-semibold leading-relaxed">{finding.rectificationPlan.method}</p>
                        </div>

                        {/* Expanded Section */}
                        {isSelected && (
                          <div className="mt-3 pt-3 border-t border-slate-800 space-y-3 text-xs animate-fadeIn">
                            {/* Full SBC Clause Text & Tolerances (Rule 3) */}
                            {finding.fullClauseText && (
                              <div className="bg-[#090e1a] p-3 rounded-xl border border-amber-500/30 text-amber-100 space-y-1.5">
                                <span className="font-bold text-amber-300 flex items-center gap-1.5 text-[11px]">
                                  
                                  {t('fullClauseTextLabel')} ({finding.sbcCodeReference})
                                </span>
                                <p className="leading-relaxed text-slate-300 text-[11px] bg-slate-950/60 p-2 rounded-lg border border-slate-800">
                                  {finding.fullClauseText}
                                </p>
                                {finding.tolerancesText && (
                                  <div className="text-[10px] text-amber-400/90 font-mono">
                                     {t('tolerancesLabel')}: <span className="text-slate-200">{finding.tolerancesText}</span>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Technical Justification & Selection Basis */}
                            {finding.reasonForCodeSelection && (
                              <div className="bg-emerald-950/40 p-3 rounded-xl border border-emerald-800/60 text-emerald-200 space-y-1">
                                <span className="font-bold text-emerald-300 flex items-center gap-1.5 text-[11px]">
                                  
                                  {language === 'ar' ? 'سبب اختيار وتطبيق هذا البند من الكود:' : 'Basis for SBC Code Selection:'}
                                </span>
                                <p className="leading-relaxed text-slate-300 text-[11px]">{finding.reasonForCodeSelection}</p>
                              </div>
                            )}

                            {/* Technical Justification */}
                            <div className="bg-rose-950/40 p-3 rounded-xl border border-rose-900/60 text-rose-200">
                              <span className="font-bold text-rose-300 flex items-center gap-1.5 mb-1">
                                
                                {t('technicalJustificationTitle')}
                              </span>
                              <p className="leading-relaxed text-slate-300">{finding.technicalJustification}</p>
                            </div>

                            {/* Rectification Method Statement & Steps */}
                            <div className="bg-[#090e1a] p-3 rounded-xl border border-slate-800 text-slate-200">
                              <div className="mb-2">
                                <span className="text-slate-400 text-[11px] block font-bold">
                                  {t('materialsRequiredTitle')}
                                </span>
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {finding.rectificationPlan.materialsRequired.map((mat, idx) => (
                                    <span
                                      key={idx}
                                      className="bg-[#12192c] px-2 py-0.5 rounded border border-slate-700 text-[11px] text-slate-300 font-semibold"
                                    >
                                      {mat}
                                    </span>
                                  ))}
                                </div>
                              </div>

                              <div>
                                <span className="text-slate-400 text-[11px] block font-bold mb-1">
                                  {t('actionStepsTitle')}
                                </span>
                                <ol className="list-decimal list-inside space-y-1 text-slate-300 text-[11px] leading-relaxed">
                                  {finding.rectificationPlan.steps.map((step, idx) => (
                                    <li key={idx}>{step}</li>
                                  ))}
                                </ol>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Matched Elements Section (العناصر المطابقة) */}
              {activeResult.detectedElements && activeResult.detectedElements.length > 0 && (
                <div className="bg-[#0d1424] text-white rounded-3xl p-5 border border-slate-800 shadow-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-black text-sm text-emerald-400 flex items-center gap-2">
                      
                      <span>{language === 'ar' ? 'العناصر المطابقة والمفحوصة بالموقع (Matched Elements)' : 'Matched & Inspected Site Elements'}</span>
                    </h4>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                      {activeResult.detectedElements.length} {language === 'ar' ? 'عناصر' : 'items'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeResult.detectedElements.map((el, eIdx) => (
                      <div
                        key={eIdx}
                        className="bg-[#121c32] p-3 rounded-2xl border border-emerald-800/40 space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-100">{el.name}</span>
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                            {language === 'ar' ? 'مطابق / تحت المعاينة' : 'Inspected'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-300 font-mono">
                           {language === 'ar' ? 'الأبعاد والتقدير:' : 'Dimensions:'} <span className="text-amber-300">{el.dimensionsEstimated}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                           {language === 'ar' ? 'الحالة الإنشائية:' : 'Condition:'} <span className="text-slate-200">{el.condition}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Site Engineering Directives & Approval */}
              <div className="bg-[#0d1424] text-white rounded-3xl p-5 border border-slate-800 shadow-xl space-y-4">
                <div>
                  <h4 className="font-black text-sm text-amber-400 flex items-center gap-2 mb-2">
                    
                    {t('supervisingDirectivesTitle')}
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-300 list-disc list-inside leading-relaxed">
                    {activeResult.siteEngineeringRecommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ul>
                </div>

                {activeResult.summary.criticalDefectsCount > 0 && (
                  <div className="p-3 bg-rose-950/80 border-2 border-rose-500/80 rounded-2xl text-rose-200 flex items-start gap-2.5">
                    
                    <div className="space-y-0.5 text-xs">
                      <span className="font-black text-rose-300 block text-xs">
                        {language === 'ar' ? 'قرار إيقاف العمل الإلزامي (Mandatory Stop Work Decision):' : 'Mandatory Stop Work Decision:'}
                      </span>
                      <p className="text-[11px] text-rose-200 leading-relaxed">
                        {language === 'ar'
                          ? `نظراً لوجود (${activeResult.summary.criticalDefectsCount}) مخالفات حرجة بكود البناء السعودي (SBC)، يُلزم النظام بإيقاف الأعمال فوراً في هذا الجزء، وحظر صب الخرسانة أو تغطية الأعمال حتى استكمال خطة المعالجة وإعادة الفحص الهندسي واعتماده رسمياً.`
                          : `Due to (${activeResult.summary.criticalDefectsCount}) critical SBC code violations, works are immediately halted. No concrete pouring or covering allowed until full rectification and formal re-inspection.`}
                      </p>
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-400 block">
                      {t('prerequisitesApproval')}
                    </span>
                    <span
                      className={`text-sm font-black ${
                        activeResult.approvalDecision.canProceed && activeResult.summary.criticalDefectsCount === 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {activeResult.approvalDecision.canProceed && activeResult.summary.criticalDefectsCount === 0
                        ? t('approvedToProceed')
                        : t('haltedPendingRectification')}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={handleGuardedOpenReportModal}
                      className="px-3.5 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs font-black rounded-xl shadow-lg transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                      
                      <span>{language === 'ar' ? 'حفظ التقرير بصورة' : 'Save Report as Image'}</span>
                    </button>

                    {/* SMART BUTTON: أنشئ مراسلة محلية */}
                    <button
                      id="btn-create-correspondence-result"
                      onClick={() => setIsCorrespondenceModalOpen(true)}
                      className="px-4 py-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-black rounded-xl shadow-xl shadow-blue-500/25 transition-all hover:scale-105 active:scale-95 flex items-center gap-1.5 cursor-pointer"
                      title={language === 'ar' ? 'أنشئ مراسلة محلية: تحويل نتائج الفحص والصورة تلقائياً إلى لغة مراسلات عصرية ومؤدبة وجاهزة للإرسال للإدارة أو المقاول' : 'Create Site Memo: Convert inspection results & photo into modern polite memo ready for dispatch'}
                    >
                      
                      <span>{language === 'ar' ? 'أنشئ مراسلة محلية' : 'Create Site Memo'}</span>
                    </button>

                    <button
                      id="btn-open-report-modal"
                      onClick={handleGuardedOpenReportModal}
                      className="px-3.5 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-black rounded-xl shadow-lg transition-all flex items-center gap-1.5 cursor-pointer hover:scale-105 active:scale-95"
                      title={language === 'ar' ? 'تحميل التقرير الهندسي الرسمي المعتمد بصيغة PDF' : 'Download Certified Official Report PDF'}
                    >
                      
                      <span>{language === 'ar' ? 'تحميل التقرير (PDF)' : 'Download Report (PDF)'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-[#0d1424] rounded-3xl p-8 border border-slate-800 text-center text-slate-400 shadow-xl">
              
              <h3 className="font-bold text-white text-sm mb-1">
                {t('awaitingVisualInspectionTitle')}
              </h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                {t('awaitingVisualInspectionDesc')}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Finding Modal */}
      {isFindingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div
            dir={dir}
            className="bg-[#0e1628] border border-slate-700 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col p-6 space-y-4 text-slate-100"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                
                <div>
                  <h3 className="text-base font-bold text-white">
                    {editingFindingId ? t('editFindingBtn') : t('addNewFindingBtn')}
                  </h3>
                  <span className="text-xs text-slate-400 font-mono">
                    {editingFindingId ? editingFindingId : language === 'ar' ? 'ملاحظة جديدة' : 'New Finding'}
                  </span>
                </div>
              </div>

              <button
                onClick={() => setIsFindingModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white"
              >
                <span className="text-base leading-none font-bold">×</span>
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">{t('findingTitleLabel')}</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={language === 'ar' ? 'مثال: نقص الغطاء الخرساني للحديد أو تباعد الكانات...' : 'e.g. Concrete cover deficiency or excessive tie spacing...'}
                  className="w-full bg-[#080d19] border border-slate-700 text-white rounded-xl px-3 py-2.5 focus:border-amber-400 focus:outline-none text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{t('findingSeverityLabel')}</label>
                  <select
                    value={formSeverity}
                    onChange={(e) => setFormSeverity(e.target.value as SeverityLevel)}
                    className="w-full bg-[#080d19] border border-slate-700 text-white rounded-xl px-3 py-2.5 focus:border-amber-400 focus:outline-none text-xs font-bold"
                  >
                    <option value="critical"> {t('severityCritical')}</option>
                    <option value="medium"> {t('severityMedium')}</option>
                    <option value="minor"> {t('severityMinor')}</option>
                    <option value="compliant"> {t('severityCompliant')}</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">{t('findingSbcRefLabel')}</label>
                  <input
                    type="text"
                    value={formSbcRef}
                    onChange={(e) => setFormSbcRef(e.target.value)}
                    placeholder="SBC 304 - بند 20.6.1.3"
                    className="w-full bg-[#080d19] border border-slate-700 text-white rounded-xl px-3 py-2.5 focus:border-amber-400 focus:outline-none text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">{t('findingSbcTitleLabel')}</label>
                <input
                  type="text"
                  value={formSbcTitle}
                  onChange={(e) => setFormSbcTitle(e.target.value)}
                  placeholder={language === 'ar' ? 'كود المنشآت الخرسانية - متطلبات الغطاء والحماية' : 'Concrete Structures Code - Rebar Protection'}
                  className="w-full bg-[#080d19] border border-slate-700 text-white rounded-xl px-3 py-2.5 focus:border-amber-400 focus:outline-none text-xs"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">{t('findingEvidenceLabel')}</label>
                <textarea
                  value={formEvidence}
                  onChange={(e) => setFormEvidence(e.target.value)}
                  rows={2}
                  placeholder={language === 'ar' ? 'التوصيف البصري الدقيق للمشاهدة...' : 'Visual observation details...'}
                  className="w-full bg-[#080d19] border border-slate-700 text-white rounded-xl p-2.5 focus:border-amber-400 focus:outline-none text-xs leading-relaxed"
                />
              </div>

              {/* Accuracy Standards Section (Rules 1, 2, 3) */}
              <div className="bg-[#090e1a] p-3.5 rounded-2xl border border-indigo-900/40 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-indigo-300 flex items-center gap-1.5 text-xs">
                    
                    <span>{language === 'ar' ? 'معايير الدقة والقياس الرقمي المُلزمة' : 'Mandatory Accuracy & Numerical Standards'}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="text-[11px] text-slate-300 flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formIsMandatory}
                        onChange={(e) => setFormIsMandatory(e.target.checked)}
                        className="rounded border-slate-700 text-amber-500 focus:ring-amber-400"
                      />
                      <span className="font-bold">{t('mandatoryClauseLabel')}</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-slate-400 text-[11px] font-bold block mb-1">{t('measuredValueLabel')}</label>
                    <input
                      type="text"
                      value={formMeasuredValue}
                      onChange={(e) => setFormMeasuredValue(e.target.value)}
                      placeholder={language === 'ar' ? '18 مم' : '18 mm'}
                      className="w-full bg-[#080d19] border border-slate-700 text-blue-300 rounded-xl px-2.5 py-2 text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 text-[11px] font-bold block mb-1">{t('limitValueLabel')}</label>
                    <input
                      type="text"
                      value={formLimitValue}
                      onChange={(e) => setFormLimitValue(e.target.value)}
                      placeholder={language === 'ar' ? 'الحد الأدنى 40 مم' : 'Min 40 mm'}
                      className="w-full bg-[#080d19] border border-slate-700 text-slate-200 rounded-xl px-2.5 py-2 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 text-[11px] font-bold block mb-1">{t('varianceLabel')}</label>
                    <input
                      type="text"
                      value={formVarianceText}
                      onChange={(e) => setFormVarianceText(e.target.value)}
                      placeholder={language === 'ar' ? 'عجز 22 مم (-55%)' : 'Deficit 22 mm (-55%)'}
                      className="w-full bg-[#080d19] border border-slate-700 text-rose-300 rounded-xl px-2.5 py-2 text-xs font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-slate-400 text-[11px] font-bold block mb-1">{t('measurementSourceLabel')}</label>
                    <input
                      type="text"
                      value={formMeasurementSource}
                      onChange={(e) => setFormMeasurementSource(e.target.value)}
                      placeholder={language === 'ar' ? 'الصورة: قياس بصري بالمعايرة' : 'Photo: Calibrated visual measurement'}
                      className="w-full bg-[#080d19] border border-slate-700 text-amber-300 rounded-xl px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 text-[11px] font-bold block mb-1">{t('clauseNumberLabel')}</label>
                    <input
                      type="text"
                      value={formClauseNumber}
                      onChange={(e) => setFormClauseNumber(e.target.value)}
                      placeholder="20.6.1.3"
                      className="w-full bg-[#080d19] border border-slate-700 text-white rounded-xl px-2.5 py-2 text-xs font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-slate-400 text-[11px] font-bold block mb-1">{t('fullClauseTextLabel')}</label>
                  <textarea
                    value={formFullClauseText}
                    onChange={(e) => setFormFullClauseText(e.target.value)}
                    rows={2}
                    placeholder={language === 'ar' ? 'النص الكامل والمعتمد للبند في كود البناء السعودي...' : 'Full official SBC clause text...'}
                    className="w-full bg-[#080d19] border border-slate-700 text-slate-200 rounded-xl p-2 text-xs leading-relaxed"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">{t('findingRiskLabel')}</label>
                <textarea
                  value={formRisk}
                  onChange={(e) => setFormRisk(e.target.value)}
                  rows={2}
                  placeholder={language === 'ar' ? 'التفسير الفني للمخاطر الإنشائية على المدى البعيد...' : 'Structural risk and technical justification...'}
                  className="w-full bg-[#080d19] border border-slate-700 text-white rounded-xl p-2.5 focus:border-amber-400 focus:outline-none text-xs leading-relaxed"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">{t('findingRectMethodLabel')}</label>
                <input
                  type="text"
                  value={formRectMethod}
                  onChange={(e) => setFormRectMethod(e.target.value)}
                  placeholder={language === 'ar' ? 'طريقة الإصلاح والمعالجة المعتمدة...' : 'Approved rectification method...'}
                  className="w-full bg-[#080d19] border border-slate-700 text-white rounded-xl px-3 py-2.5 focus:border-amber-400 focus:outline-none text-xs font-semibold"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">{t('findingRectMaterialsLabel')}</label>
                <input
                  type="text"
                  value={formRectMaterials}
                  onChange={(e) => setFormRectMaterials(e.target.value)}
                  placeholder={language === 'ar' ? 'مونة بوليمرية R4, دهان إيبوكسي زنكي, بسكويت خرساني' : 'Polymer mortar R4, zinc primer, rebar chairs'}
                  className="w-full bg-[#080d19] border border-slate-700 text-white rounded-xl px-3 py-2.5 focus:border-amber-400 focus:outline-none text-xs"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">{t('findingRectStepsLabel')}</label>
                <textarea
                  value={formRectSteps}
                  onChange={(e) => setFormRectSteps(e.target.value)}
                  rows={3}
                  placeholder={language === 'ar' ? 'الخطوة الأولى\nالخطوة الثانية\nالخطوة الثالثة' : 'Step 1\nStep 2\nStep 3'}
                  className="w-full bg-[#080d19] border border-slate-700 text-white rounded-xl p-2.5 focus:border-amber-400 focus:outline-none text-xs leading-relaxed font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                onClick={() => setIsFindingModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
              >
                {t('cancelBtn')}
              </button>
              <button
                onClick={handleSaveFinding}
                disabled={!formTitle.trim()}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs shadow-lg disabled:opacity-50 flex items-center gap-1.5"
              >
                
                <span>{t('saveFindingBtn')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Blueprint Modal (Direct from Group 1) */}
      <UploadBlueprintModal
        isOpen={isUploadBlueprintModalOpen}
        onClose={() => setIsUploadBlueprintModalOpen(false)}
        onBlueprintSaved={(savedItem) => {
          handleSelectBlueprintFromDropdown(savedItem);
          setIsUploadBlueprintModalOpen(false);
        }}
      />

      {/* Saudi Building Code Comprehensive Clause Modal */}
      <SBCClauseModal
        isOpen={isSbcModalOpen}
        onClose={() => setIsSbcModalOpen(false)}
        clause={selectedSbcClause}
        onToggleFavorite={handleToggleFavoriteClause}
        isFavorite={Boolean(selectedSbcClause && favoriteClauses.some((f) => f.code === selectedSbcClause.code))}
      />

      {/* Blueprint Comparison & Overlay Verification Modal */}
      <BlueprintComparisonModal
        isOpen={isBlueprintModalOpen}
        onClose={() => setIsBlueprintModalOpen(false)}
        siteImageUrl={selectedImage}
        onSiteImageChange={(img) => setSelectedImage(img)}
        elementType={targetElementType}
        isLoading={isBlueprintLoading}
        comparisonResult={activeResult?.blueprintComparison || null}
        initialComparison={activeResult?.blueprintComparison || null}
        onRunComparison={handleRunBlueprintComparison}
        onOpenOfficialReport={() => {
          setIsBlueprintModalOpen(false);
          handleGuardedOpenReportModal();
        }}
        currentProjectLocation={location || activeProject?.location}
        currentProjectName={projectName || activeProject?.name}
        nasaSpaceData={activeResult?.nasaSpaceData || null}
        onUpdateNasaSpaceData={(data) => handleApplySpaceDataToResult(data)}
        selectedLibraryBlueprint={currentBlueprintItem}
        onSelectLibraryBlueprint={handleSelectBlueprintFromDropdown}
        availableNcrs={activeProject?.rectificationLog || []}
        onLinkDeviationPinToNcr={handleLinkDeviationPinToNcr}
        siteGpsAccuracyMeters={siteGpsAccuracy}
        onEngineerDecisionChange={(status) => {
          if (!activeResult?.blueprintComparison) return;
          const nowIso = new Date().toISOString();
          const updated: InspectionResult = {
            ...activeResult,
            blueprintComparison: {
              ...activeResult.blueprintComparison,
              engineerReviewStatus: status,
              reviewedBy: inspectorName,
              reviewedAt: nowIso,
            },
          };
          setActiveResult(updated);
          onReportGenerated(updated);
        }}
      />

      {/* Digital Tri-Party Signatures Modal */}
      <DigitalSignaturePad
        isOpen={isSignaturesModalOpen}
        onClose={() => setIsSignaturesModalOpen(false)}
        signatures={activeResult?.signatures}
        onSignaturesUpdate={handleUpdateSignatures}
        inspectorDefaultName={inspectorName}
        contractorDefaultName={contractor}
        consultantDefaultName={consultant}
      />

      {/* Favorites and Bookmarked Clauses/Observations Drawer */}
      <FavoritesDrawer
        isOpen={isFavoritesDrawerOpen}
        onClose={() => setIsFavoritesDrawerOpen(false)}
        favoriteClauses={favoriteClauses}
        favoriteObservations={favoriteObservations}
        onRemoveClauseFavorite={handleToggleFavoriteClause}
        onRemoveObservationFavorite={handleToggleFavoriteFinding}
        onSelectClause={(clauseNumber) => {
          handleOpenSbcClause(clauseNumber);
        }}
      />

      {/* Inspection History & Archival Records Modal */}
      <InspectionHistoryModal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        records={historyRecords}
        onSelectRecord={handleLoadHistoryRecord}
        onDeleteRecord={(id) => {
          setHistoryRecords((prev) => prev.filter((r) => r.id !== id));
        }}
      />

      {/* Isolated Project Files Dossiers Modal */}
      <ProjectFilesManager
        isOpen={isProjectsModalOpen}
        onClose={() => setIsProjectsModalOpen(false)}
        projects={projectFiles}
        activeProjectId={activeProjectId}
        onSelectProject={(id) => {
          const found = projectFiles.find((p) => p.id === id);
          if (found) handleSelectProject(found);
        }}
        onCreateProject={handleCreateProject}
        onUpdateProject={handleUpdateProject}
        onDeleteProject={handleDeleteProject}
        onOpenRectificationLog={(id) => {
          const found = projectFiles.find((p) => p.id === id);
          if (found) handleSelectProject(found);
          setIsProjectsModalOpen(false);
          setNcrScopeMode('active');
          setIsRectificationModalOpen(true);
        }}
        onOpenDailyReports={(id) => {
          const found = projectFiles.find((p) => p.id === id);
          if (found) handleSelectProject(found);
          setIsProjectsModalOpen(false);
          setIsDailyReportsOpen(true);
        }}
        onOpenProjectOnMap={(proj) => {
          handleSelectProject(proj);
          setIsProjectsModalOpen(false);
          setIsSiteMapModalOpen(true);
        }}
      />

      {/* Rectification Tracking & NCR Log Modal */}
      <RectificationLogModal
        isOpen={isRectificationModalOpen}
        onClose={() => {
          setIsRectificationModalOpen(false);
          if (onClearPendingNcrPrefill) onClearPendingNcrPrefill();
        }}
        projectName={activeProject?.name || projectName}
        projectCode={activeProject?.projectCode || activeProject?.code || permitNumber}
        projectId={activeProject?.id}
        contractor={activeProject?.contractor || contractor}
        consultant={activeProject?.consultant || consultant}
        inspectorName={activeProject?.inspectorName || inspectorName}
        items={
          ncrScopeMode === 'all'
            ? projectFiles.flatMap((p) =>
                (p.rectificationLog || []).map((item) => ({
                  ...item,
                  projectId: item.projectId || p.id,
                  projectName: item.projectName || p.name,
                }))
              )
            : activeProject?.rectificationLog || []
        }
        projects={projectFiles}
        scopeMode={ncrScopeMode}
        onChangeScopeMode={setNcrScopeMode}
        onUpdateItem={handleUpdateRectificationItem}
        onAddNewItem={handleAddNewRectificationItem}
        onDeleteItem={handleDeleteRectificationItem}
        initialCreatePrefill={pendingNcrPrefill || null}
        onClearCreatePrefill={onClearPendingNcrPrefill}
      />

      {/* Daily Site Supervision Reports Modal */}
      <DailyReportsModal
        isOpen={isDailyReportsOpen}
        onClose={() => setIsDailyReportsOpen(false)}
        projects={projectFiles}
        activeProjectId={activeProjectId}
        reports={dailyReports}
        onSaveReports={setDailyReports}
        defaultInspectorName={inspectorName}
      />

      {/* Third Requirement: Unified Projects & Past Reports Sidebar */}
      <ProjectsSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        projects={projectFiles}
        activeProjectId={activeProjectId}
        onSelectProject={(id) => {
          const found = projectFiles.find((p) => p.id === id);
          if (found) handleSelectProject(found);
        }}
        onCreateProject={handleCreateProject}
        onUpdateProject={handleUpdateProject}
        onDeleteProject={handleDeleteProject}
        allHistoryRecords={historyRecords}
        onRecallReport={handleRecallReport}
        onDeleteReportRecord={(id) => {
          setHistoryRecords((prev) => prev.filter((r) => r.id !== id));
        }}
        initialTab={sidebarInitialTab}
        onNavigateToSbcExplorer={onNavigateToSbc}
      />

      {/* Engineering Features Modal */}
      <EngineeringFeaturesModal
        isOpen={localFeaturesModalOpen}
        onClose={() => setLocalFeaturesModalOpen(false)}
        onStartInspection={() => {
          setLocalFeaturesModalOpen(false);
          handleStartInspection();
        }}
      />

      {/* Official Engineering Correspondence Modal */}
      <OfficialCorrespondenceModal
        isOpen={isCorrespondenceModalOpen}
        onClose={() => setIsCorrespondenceModalOpen(false)}
        result={activeResult}
        language={language}
      />

      {/* NASA Satellite & Space Data Integration Modal */}
      <NasaSpaceDataModal
        isOpen={isNasaModalOpen}
        onClose={() => setIsNasaModalOpen(false)}
        activeResult={activeResult}
        onApplySpaceDataToResult={handleApplySpaceDataToResult}
        siteImageUrl={selectedImage}
        onSiteImageChange={(img) => setSelectedImage(img)}
        blueprintImageUrl={activeResult?.blueprintComparison?.blueprintImageUrl || null}
        onBlueprintImageChange={(img) => {
          if (activeResult) {
            const updated: InspectionResult = {
              ...activeResult,
              blueprintComparison: activeResult.blueprintComparison
                ? { ...activeResult.blueprintComparison, blueprintImageUrl: img }
                : {
                    blueprintImageUrl: img,
                    blueprintTitle: 'المخطط الهندسي التنفيذي المعتمد',
                    overallMatchScore: 98,
                    summaryAnalysis: 'تم إدراج المخطط التنفيذي بنجاح وجاهز للمطابقة الفضائية والميدانية.',
                    asBuiltVsDesignDecision: 'matching',
                    discrepancies: [],
                    recommendations: ['متابعة أعمال الفحص والمطابقة مع التوثيق الميداني والفضائي.'],
                  },
            };
            setActiveResult(updated);
            onReportGenerated(updated);
          }
        }}
        currentProjectLocation={location || activeProject?.location}
        currentProjectName={projectName || activeProject?.name}
      />

      {/* Site Map & Satellite Viewer Tool Modal (أداة القمر الصناعي / عرض الخريطة) */}
      <SiteMapSatelliteModal
        isOpen={isSiteMapModalOpen}
        onClose={() => setIsSiteMapModalOpen(false)}
        projects={projectFiles}
        activeProjectId={activeProjectId}
        onSelectProject={(id) => {
          const found = projectFiles.find((p) => p.id === id);
          if (found) handleSelectProject(found);
        }}
        currentLocationName={
          activeResult?.siteMapData?.locationName ||
          savedSiteMapData?.locationName ||
          location ||
          activeProject?.location ||
          projectName
        }
        currentLatitude={
          activeResult?.siteMapData?.latitude ??
          savedSiteMapData?.latitude ??
          activeResult?.nasaSpaceData?.location.latitude ??
          siteLatitude
        }
        currentLongitude={
          activeResult?.siteMapData?.longitude ??
          savedSiteMapData?.longitude ??
          activeResult?.nasaSpaceData?.location.longitude ??
          siteLongitude
        }
        initialZoom={activeResult?.siteMapData?.zoom ?? savedSiteMapData?.zoom ?? 16}
        initialViewMode={activeResult?.siteMapData?.viewMode ?? savedSiteMapData?.viewMode ?? 'satellite'}
        initialElevationMeters={
          activeResult?.siteMapData?.elevationMeters ??
          savedSiteMapData?.elevationMeters ??
          activeResult?.nasaSpaceData?.location.elevationMeters ??
          655
        }
        initialBoundaryClosed={
          activeResult?.siteMapData?.boundaryClosed ?? savedSiteMapData?.boundaryClosed ?? true
        }
        initialMarkers={activeResult?.siteMapData?.markers ?? savedSiteMapData?.markers}
        initialVectors={activeResult?.siteMapData?.vectors ?? savedSiteMapData?.vectors}
        onApplySiteLocation={(data) => {
          setSavedSiteMapData(data);
          setSiteLatitude(data.latitude);
          setSiteLongitude(data.longitude);
          if (data.locationName) {
            setLocation(data.locationName);
          }
          if (activeResult) {
            const syncedNasaSpaceData = activeResult.nasaSpaceData
              ? {
                  ...activeResult.nasaSpaceData,
                  location: {
                    ...activeResult.nasaSpaceData.location,
                    name: data.locationName || activeResult.nasaSpaceData.location.name,
                    latitude: data.latitude,
                    longitude: data.longitude,
                    elevationMeters:
                      data.elevationMeters ?? activeResult.nasaSpaceData.location.elevationMeters,
                  },
                  satelliteImagery: {
                    ...activeResult.nasaSpaceData.satelliteImagery,
                    imageUrl:
                      data.capturedCompositeImage ||
                      data.capturedMapSnapshot ||
                      activeResult.nasaSpaceData.satelliteImagery?.imageUrl,
                    captureDate: (data.updatedAt || new Date().toISOString()).split('T')[0],
                  },
                }
              : undefined;

            const updated: InspectionResult = {
              ...activeResult,
              siteMapData: data,
              latitude: data.latitude,
              longitude: data.longitude,
              ...(syncedNasaSpaceData ? { nasaSpaceData: syncedNasaSpaceData } : {}),
              projectInfo: activeResult.projectInfo
                ? {
                    ...activeResult.projectInfo,
                    location: data.locationName || activeResult.projectInfo.location,
                    latitude: data.latitude,
                    longitude: data.longitude,
                  }
                : activeResult.projectInfo,
            };
            setActiveResult(updated);
            onReportGenerated(updated);
          }
        }}
      />

      {/* ========================================================================= */}
      {/* 🌟 MODALS FOR 5 ESSENTIAL FEATURES & ACCESS PERMISSIONS (SITE MONITOR)    */}
      {/* ========================================================================= */}
      {!isRuya && (
        <>
          {/* 1. واجهة طلب الوصول — تفعيل خياري «آلة تصوير» و«الموقع الجغرافي» ليظلا مفتوحين دائماً ✅ */}
          <AccessPermissionsModal
            isOpen={isAccessModalOpen}
            onClose={() => setIsAccessModalOpen(false)}
            onLaunchCamera={() => {
              setIsAccessModalOpen(false);
              startCamera();
            }}
            onAcquireGps={() => {
              setIsAccessModalOpen(false);
              handleGetGpsLocation();
            }}
          />

          {/* 2. 📸 تحويل الصور إلى نصوص — لقراءة الجداول والملاحظات الميدانية من الصور */}
          <ImageToTextModal
            isOpen={isImageToTextModalOpen}
            onClose={() => setIsImageToTextModalOpen(false)}
            currentSiteImage={selectedImage}
            onApplyNotesToReport={handleApplyTextToNotes}
          />

          {/* 3. 🤖 مساعد ذكي (Gemini) — للإجابة الفورية عن الكودات والمعايير الهندسية */}
          <SmartEngineeringAssistantModal
            isOpen={isAssistantModalOpen}
            onClose={() => setIsAssistantModalOpen(false)}
            projectName={projectName || activeProject?.name}
            activeElement={targetElementType}
            onInsertIntoNotes={handleApplyTextToNotes}
          />

          {/* 4. 🎤 تحويل الصوت إلى نص — لتسجيل الملاحظات الميدانية بصوتي وتحويلها لتقارير مكتوبة */}
          <VoiceNotesModal
            isOpen={isVoiceNotesModalOpen}
            onClose={() => setIsVoiceNotesModalOpen(false)}
            onApplyVoiceNote={handleApplyTextToNotes}
          />

          {/* 5. 🔍 البحث الهندسي — لجلب المراجع والمواصفات الفنية بسرعة */}
          <EngineeringSearchModal
            isOpen={isEngineeringSearchModalOpen}
            onClose={() => setIsEngineeringSearchModalOpen(false)}
            onInsertClauseIntoNotes={handleApplyTextToNotes}
            onOpenClauseDetail={(clause) => {
              setSelectedSbcClause(clause);
              setIsSbcModalOpen(true);
            }}
          />

          {/* 6. ربط بيانات الخرائط — لتحديد مواقع الملاحظات والعيوب بدقة في الموقع */}
          <DefectMapPinModal
            isOpen={mapPinModalOpen}
            onClose={() => {
              setMapPinModalOpen(false);
              setSelectedMapPinFinding(null);
            }}
            finding={selectedMapPinFinding}
            siteLatitude={activeResult?.siteMapData?.latitude ?? activeResult?.latitude ?? siteLatitude}
            siteLongitude={activeResult?.siteMapData?.longitude ?? activeResult?.longitude ?? siteLongitude}
            siteLocationName={activeResult?.siteMapData?.locationName || location}
            siteGpsAccuracyMeters={siteGpsAccuracy}
            projectName={activeProject?.name || projectName}
            onSaveFindingLocation={handleSaveFindingLocation}
          />
        </>
      )}

      {/* Survey Team Handoff Modal */}
      <SurveyHandoffModal
        isOpen={Boolean(surveyHandoffPayload)}
        onClose={() => setSurveyHandoffPayload(null)}
        payload={surveyHandoffPayload}
      />
    </div>
  );
};
