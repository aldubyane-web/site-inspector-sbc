export type SeverityLevel = 'critical' | 'medium' | 'minor' | 'compliant';

export type EngineerReviewStatus = 'pending_review' | 'approved' | 'rejected';

export interface AiProviderMetadata {
  providerUsed: string;
  modelUsed: string;
  usedFallbackModel?: boolean;
  isDemoFallback?: boolean;
  errorMessage?: string;
}

export type BlueprintLayerId = 'architectural' | 'structural' | 'electrical' | 'mechanical';

export interface BlueprintDeviationPin {
  id: string;
  xPercent: number;
  yPercent: number;
  shape: 'pin' | 'arrow' | 'circle' | 'rect' | 'measure';
  label: string;
  elevationLevel?: string;
  note?: string;
  layerId: BlueprintLayerId;
  layer?: BlueprintLayerId;
  tool?: string;
  severity?: SeverityLevel;
  sbcClause?: string;
  measureP2?: { xPercent: number; yPercent: number };
  distanceLabel?: string;
  linkedNcrId?: string;
  linkedNcrTitle?: string;
  gpsLat?: number;
  gpsLng?: number;
  latitude?: number;
  longitude?: number;
  gpsAccuracyMeters?: number;
  gridReference?: string;
  locationName?: string;
  createdAt: string;
}

export type StructuralElementType =
  | 'columns'
  | 'footings'
  | 'footings_raft'
  | 'beams'
  | 'slabs'
  | 'shear_walls'
  | 'shear_walls_tanks'
  | 'tie_beams'
  | 'water_tanks'
  | 'stairs'
  | 'excavation_shoring'
  | 'earthworks'
  | 'mep_sleeves'
  | 'mep'
  | 'finishing_insulation'
  | 'finishes'
  | 'roads_pavements'
  | 'general';

export interface BoundingBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export interface RectificationPlan {
  method: string;
  materialsRequired: string[];
  steps: string[];
  responsibleParty?: string; // الجهة المسؤولة (المقاول الرئيسي، مقاول الباطن، حداد التسليح، نجار القوالب)
  timeframe?: string; // الإطار الزمني للتصحيح (خلال 24 ساعة، قبل الصب، خلال 3 أيام)
  priority?: 'urgent' | 'high' | 'medium';
}

export interface Finding {
  id: string;
  title: string;
  severity: SeverityLevel;
  sbcCodeReference: string;
  sbcCodeTitle: string;
  visualEvidence: string;
  technicalJustification: string;
  rectificationPlan: RectificationPlan;
  boundingBox: BoundingBox;
  impactPoints?: number; // نقاط الخصم الديناميكية الفعلية لهذه الملاحظة (0 للمطابق، 2-9 بسيط، 10-22 متوسط، 23-45 حرج)
  verificationStatus?:
    | 'confirmed_defect'
    | 'matches_blueprint'
    | 'deviates_from_blueprint'
    | 'requires_field_verification'
    | 'compliant_field_execution';

  // Comprehensive Accuracy Standards Fields (معايير الدقة الشاملة)
  measuredValue?: string; // القيمة المرصودة / المقاسة (مثل "18 مم" أو "240 مم")
  limitValue?: string; // الحد النظامي المسموح بكود SBC (مثل "الحد الأدنى 40 مم")
  varianceText?: string; // نسبة أو مقدار التفاوت / العجز (مثل "عجز 22 مم (-55%)")
  measurementSource?: string; // مصدر الرقم (الصورة: معايرة بصرية / المخطط: لوحة S-04 / الكود: SBC 304)
  clauseNumber?: string; // رقم البند الدقيق (مثل "البند 20.6.1.3")
  isMandatory?: boolean; // هل البند إلزامي نظاماً أم توصية استرشادية
  fullClauseText?: string; // النص الرسمي الكامل لبند الكود السعودي
  sbcClauseText?: string; // نص مادة الكود التفصيلي
  highlightedClauseText?: string; // النص المعني بالمخالفة مع التمييز
  tolerancesText?: string; // التفاوتات المسموحة نظاماً بالكود
  reasonForCodeSelection?: string; // سبب وتبرير اختيار وتطبيق هذا البند الهندسي تحديداً
  
  // Responsibility & Timeframe Direct Fields (المسؤول والزمن)
  responsibleParty?: string; // المقاول الرئيسي / مقاول حدادة التسليح / مهندس الموقع
  timeframe?: string; // خلال 24 ساعة (قبل الصب) / 48 ساعة
  priority?: 'urgent' | 'high' | 'medium';
  
  // Follow-up & Rectification Audit Trail (سجل المتابعة قبل وبعد)
  rectificationStatus?: 'pending' | 'in_progress' | 'rectified' | 'verified' | 'closed' | 'approved';
  rectifiedImageUrl?: string;
  rectificationDate?: string;
  rectificationNotes?: string;

  // Dual-mode Inspection (وضع الفحص وفق الكود والمخططات)
  inspectionMode?: 'code_only' | 'code_and_blueprint';
  blueprintDesignValue?: string; // القيمة المعتمدة في المخطط التنفيذي
  blueprintComparisonCategory?:
    | 'match' // 1. مطابقة تامة (الموقع يطابق المخطط والكود)
    | 'execution_variance' // 2. تفاوت تنفيذي (يخالف المخطط لكن ضمن حدود الكود)
    | 'blueprint_code_violation' // 3. خطأ تصميمي بالمخطط (الموقع يطابق المخطط والمخطط يخالف الكود)
    | 'double_violation'; // 4. مخالفة مزدوجة (الموقع يخالف المخطط والكود معاً)

  // ربط بيانات الخريطة والموقع الجغرافي للعيب (Map Data Integration & Survey Handoff)
  mapLocation?: {
    latitude?: number;
    longitude?: number;
    axisGrid?: string; // المحور الإنشائي مثل: المحور A-3 أو محور C-5
    floorLevel?: string; // الدور أو المنسوب مثل: القواعد / الدور الأرضي / الأول / السطح
    sectorZone?: string; // القطاع مثل: الواجهة الشرقية / زاوية المبنى الشمالية الغربية
    gpsAccuracyMeters?: number;
    locationName?: string;
    gridReference?: string;
    capturedAt?: string;
    projectName?: string;
    elementCategory?: string;
    pinnedAt?: string;
    planPinInfo?: {
      xPercent: number;
      yPercent: number;
      layerId?: BlueprintLayerId;
      elevationLevel?: string;
      blueprintTitle?: string;
    };
  };

  // Engineer review & AI draft gating
  aiDraft?: boolean;
  engineerReviewStatus?: EngineerReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
}

export interface DetectedElement {
  name: string;
  dimensionsEstimated: string;
  condition: string;
}

export interface ComplianceFormulaBreakdown {
  formula: string; // "الامتثال = 100% - [(العيوب الحرجة × 40%) + (العيوب المتوسطة × 35%) + (العيوب البسيطة × 25%)]"
  criticalWeight: number; // 40%
  mediumWeight: number; // 35%
  minorWeight: number; // 25%
  criticalDeduction: number;
  mediumDeduction: number;
  minorDeduction: number;
  calculatedScore: number;
  statusDecision: string;
  plainTextExplanation?: string; // الشرح النصي المبسط لطريقة احتساب النسبة بدون معادلات رياضية معقدة
}

export interface InspectionSummary {
  title: string;
  elementCategory: string;
  constructionStage: string;
  complianceScore: number;
  overallStatus: string;
  criticalDefectsCount: number;
  mediumDefectsCount: number;
  minorDefectsCount: number;
  executiveSummary: string;
  complianceFormula?: ComplianceFormulaBreakdown;
  inspectionMode?: 'code_only' | 'code_and_blueprint';
}

export interface ApprovalDecision {
  canProceed: boolean;
  prerequisitesForApproval: string;
  inspectorNote: string;
}

export interface MeasurementPoint {
  x: number; // percentage 0-100 of image width
  y: number; // percentage 0-100 of image height
}

export interface MeasurementItem {
  id: string;
  p1: MeasurementPoint;
  p2: MeasurementPoint;
  pixelDistance: number;
  realDistance: number; // in current unit
  unit: 'mm' | 'cm' | 'm';
  label: string;
  targetCategory?: string; // e.g. "cover", "spacing", "crack_width", "rebar_dia", "custom"
  sbcRequirementText?: string;
  isCompliant?: boolean;
  complianceWarning?: string;
  color?: string;
}

export interface CalibrationScale {
  p1: MeasurementPoint;
  p2: MeasurementPoint;
  pixelDistance: number;
  realDistance: number;
  unit: 'mm' | 'cm' | 'm';
  referenceName: string;
  pixelsPerMm: number;
  isSet: boolean;
}

export interface ExtractedBlueprintSpecs {
  sheetTitleOrCode?: string;
  elementSectionDimensions?: string; // e.g. "300 × 600 مم"
  longitudinalRebarSpec?: string; // e.g. "8Φ16 (تسليح طولي رئيسي)"
  stirrupSpecAndSpacing?: string; // e.g. "كانات Φ8 كل 100 مم في منطقة التكثيف و 150 مم في الوسط"
  specifiedConcreteCover?: string; // e.g. "40 مم (SBC 304 - 20.6.1.3)"
  lapSpliceOrHookSpec?: string; // e.g. "تراكب وصلات لا يقل عن 50d (800 مم) وقفل 135°"
  concreteGradeOrFck?: string; // e.g. "C30/37 (f'c = 30 MPa)"
  sbcCodeBasis?: string; // e.g. "SBC 304 / SBC 302"
  keyBlueprintNotes?: string[];
}

export interface BlueprintDiscrepancy {
  id: string;
  item: string; // e.g. "تباعد الكانات", "عدد الأسياخ العلوية", "سمك الغطاء الخرساني"
  designSpec: string; // e.g. "150 مم (@ 15 سم)"
  asBuiltSpec: string; // e.g. "200-220 مم"
  variancePercent: number; // e.g. +33.3%
  status: 'match' | 'execution_variance' | 'blueprint_code_violation' | 'double_violation' | 'variance' | 'deviation';
  sbcClause: string;
  measurementSource?: string;
  note: string;
}

export interface FieldInspectionBrief {
  pathGeometryType?: string;                  // نوع المسار الهندسي: مسار مستقيم / مسار منحني أو قوس / زاوية التقاء / لا ينطبق
  executionAndComplianceNotes: string[];      // ملاحظات التنفيذ والمطابقة
  violationsNeedingRectification: string[];   // مخالفات أو ملاحظات تحتاج معالجة
  pointsNeedingOnSiteVerification: string[];  // نقاط تتطلب قياساً أو تأكيداً إضافياً في الموقع
  blueprintComparisonSummary?: string;        // ملخص الفروقات أو التطابق بين المخطط والمنفذ في الموقع
  hasAttachedBlueprint?: boolean;
}

export interface BlueprintComparisonResult {
  blueprintImageUrl?: string;
  blueprintTitle?: string;
  overallMatchScore: number; // 0-100
  extractedBlueprintSpecs?: ExtractedBlueprintSpecs;
  blueprintSpecs?: ExtractedBlueprintSpecs;
  discrepancies: BlueprintDiscrepancy[];
  summaryAnalysis: string;
  asBuiltVsDesignDecision: 'matching' | 'minor_deviation' | 'major_discrepancy';
  recommendations: string[];
  fieldInspectionBrief?: FieldInspectionBrief;
  activeLayer?: BlueprintLayerId;
  deviationPins?: BlueprintDeviationPin[];
  aiDraft?: boolean;
  engineerReviewStatus?: EngineerReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  aiProviderInfo?: AiProviderMetadata;
  isDemoFallback?: boolean;
}

/**
 * Blueprint Library folder definition (categorization by project or engineering type)
 */
export interface LibraryBlueprintFolder {
  id: string;
  name: string;
  categoryType: 'project' | 'type' | 'custom';
  color: string;
  icon?: string;
  description?: string;
  createdAt: string;
}

/**
 * Bill of Quantities (BOQ / جدول الكميات) item extracted from blueprints with full manual editability
 */
export interface BOQItem {
  id: string;
  itemNumber: string; // e.g. "1.1", "1.2"
  description: string; // e.g. "توريد وتركيب بلدورات خرسانية مسبقة الصنع مقاس 15×30×50 سم"
  unit: string; // e.g. "م.ط", "م²", "م³", "عدد", "طن", "نقطة"
  quantity: number; // e.g. 450
  unitPrice?: number; // e.g. 65 (SAR)
  totalPrice?: number; // e.g. 29250 (SAR)
  sbcCode?: string; // e.g. "SBC 401"
  notes?: string;
}

/**
 * Single blueprint document stored permanently in the Blueprint Library
 */
export interface LibraryBlueprintItem {
  id: string;
  folderId: string;
  name: string; // e.g. "مخطط أرصفة وبردورات طريق سلطانة"
  blueprintType: 'sidewalks' | 'electrical' | 'water_sewage' | 'roads' | 'structural' | 'architectural' | 'mep' | 'other';
  blueprintTypeLabel: string; // e.g. "مخطط أرصفة" | "مخطط كهرباء" | "مخطط مياه ومناهل" | "مخطط طرق"
  classificationMethod: 'ai_auto' | 'manual'; // Option 1: AI auto-read or Option 2: Manual
  detectedType?: string;
  confidenceScore?: number; // 0-100
  sheetCode?: string; // e.g. "C-102", "S-04", "E-201"
  sbcCodeBasis?: string; // e.g. "SBC 401", "SBC 304", "SBC 701"
  fileType: 'image' | 'pdf' | 'dxf';
  fileDataUrl: string; // Base64 data URL
  thumbnailUrl?: string;
  fileSize: number; // in bytes
  fileName: string;
  createdAt: string;
  updatedAt: string;
  projectName?: string;
  notes?: string;
  detectedElements?: string[]; // e.g. ["بردورات", "انترلوك", "مناهل", "حديد تسليح"]
  keySpecs?: ExtractedBlueprintSpecs;
  billOfQuantities?: BOQItem[]; // Auto-populated BOQ with editable items
}

/**
 * Result from AI blueprint scanner and classification
 */
export interface BlueprintClassificationResult {
  suggestedName: string;
  blueprintType: 'sidewalks' | 'electrical' | 'water_sewage' | 'roads' | 'structural' | 'architectural' | 'mep' | 'other';
  blueprintTypeLabel: string;
  sheetCode?: string;
  sbcCodeBasis?: string;
  confidence: number;
  detectedElements: string[];
  summary: string;
  billOfQuantities?: BOQItem[]; // Auto-populated BOQ with editable items
}

export interface DigitalSignatureParty {
  role?: string;
  name: string;
  title?: string;
  licenseNumber?: string; // e.g. SCE رقم الاعتماد المهني
  organization?: string;
  timestamp?: string;
  signatureDataUrl?: string; // Base64 png of the drawn signature
  notes?: string;
  isSigned: boolean;
}

export interface TripleSignatures {
  inspector: DigitalSignatureParty;
  consultant: DigitalSignatureParty;
  owner: DigitalSignatureParty;
}

export interface ProjectInfo {
  projectName: string;
  projectCode?: string;
  companyOrEntity?: string;
  location: string;
  contractor: string;
  consultant: string;
  inspectorName: string;
  permitNumber: string;
  sceLicenseNumber?: string;
  consultantLicenseNumber?: string;
  inspectionDate?: string;
  latitude?: number;
  longitude?: number;
  gpsAccuracyMeters?: number;
}

export interface NasaSpaceData {
  location: {
    name: string;
    latitude: number;
    longitude: number;
    country?: string;
    region?: string;
    elevationMeters: number; // NASA SRTM
    slopePercentage?: number;
  };
  satelliteImagery: {
    imageUrl: string;
    source: string; // e.g. "NASA GIBS / Landsat-8 / Sentinel-2 / ESRI World Imagery"
    captureDate: string;
    resolution: string;
    layersAvailable: string[];
    selectedLayer: string;
    zoomLevel: number;
    boundingBox?: {
      north: number;
      south: number;
      east: number;
      west: number;
    };
  };
  historicalComparison?: {
    historicalImageUrl: string;
    historicalDate: string;
    currentImageUrl: string;
    currentDate: string;
    changeSummaryAr: string;
    changeSummaryEn: string;
    surfaceChangeDetected: boolean;
  };
  elevationMap?: {
    mapUrl: string;
    minElevationMeters: number;
    maxElevationMeters: number;
    contourIntervalMeters: number;
    terrainSummaryAr: string;
    terrainSummaryEn: string;
  };
  climateAndWeather: {
    source: string; // "NASA POWER (Prediction Of Worldwide Energy Resources) / Satellite Meteorology"
    currentTempC: number;
    maxTempC: number;
    minTempC: number;
    relativeHumidity: number; // %
    windSpeedKmh: number; // km/h
    windGustKmh: number;
    precipitationMm: number; // mm
    precipitationProbability: number; // %
    solarRadiationWm2?: number; // W/m^2
    evaporationRateKgM2H?: number; // Calculated per ACI 305R / SBC 304
    suitableForConcreting: boolean;
    concretingAdvisory: string;
    suitableForCranes: boolean;
    cranesAdvisory: string;
    suitableForExcavation: boolean;
    excavationAdvisory: string;
  };
  soilAndTerrain: {
    source: string; // "NASA SRTM 30m Global DEM & SMAP Soil Moisture"
    elevationMeters: number;
    terrainType: string;
    surfaceSoilMoisturePercentage: number; // % (0-100)
    rootZoneSoilMoisturePercentage: number; // %
    soilStabilityRisk: 'low' | 'moderate' | 'high';
    differentialSettlementRisk: 'low' | 'moderate' | 'high';
    advisories: string[];
  };
  engineeringAlerts: {
    id: string;
    type: 'critical' | 'warning' | 'info';
    icon: string;
    title: string;
    description: string;
    sbcCodeRef: string;
    recommendation: string;
  }[];
  lastFetchedAt: string;
  isIncludedInReport?: boolean;
}

export type MapViewMode = 'roadmap' | 'standard' | 'satellite' | 'terrain' | 'hybrid';

export interface SiteMapVector {
  id: string;
  title: string;
  type: 'axis' | 'direction' | 'setback' | 'slope' | 'custom';
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  color?: string;
  notes?: string;
}

export interface SiteMapMarker {
  id: string;
  type: 'barcode' | 'inspection' | 'defect' | 'boundary' | 'entrance' | 'core_sample' | 'utility' | 'custom';
  title: string;
  notes?: string;
  barcodeCode?: string;
  zoneLabel?: string;
  latitude: number;
  longitude: number;
  createdAt: string;
  color?: string;
  headingDeg?: number;
  vectorLengthMeters?: number;
  showVector?: boolean;
}

export interface SiteMapBoundingBox {
  north: number;
  south: number;
  east: number;
  west: number;
  width: number;
  height: number;
}

export interface SiteMapData {
  latitude: number;
  longitude: number;
  zoom?: number;
  viewMode: MapViewMode;
  locationName: string;
  elevationMeters?: number;
  markers: SiteMapMarker[];
  vectors?: SiteMapVector[];
  boundaryClosed?: boolean;
  capturedMapSnapshot?: string;
  capturedOverlayUrl?: string;
  capturedCompositeImage?: string;
  bbox?: SiteMapBoundingBox;
  highResMode?: boolean;
  updatedAt?: string;
}

export interface InspectionChecklistItem {
  id: string;
  label: string;
  codeRef: string;
  status: 'pass' | 'fail' | 'na';
  note?: string;
}

export interface DailySiteReport {
  id: string;
  projectId: string;
  projectName: string;
  date: string;
  weatherCondition: string;
  temperatureC: number;
  windKmh: number;
  manpowerTotal: number;
  manpowerBreakdown: string;
  equipmentOnSite: string;
  executedWorks: string;
  fieldNotes: string;
  inspectorName: string;
  createdAt: string;
}

export interface InspectionResult {
  summary: InspectionSummary;
  detectedElements: DetectedElement[];
  findings: Finding[];
  siteEngineeringRecommendations: string[];
  approvalDecision: ApprovalDecision;
  fieldInspectionBrief?: FieldInspectionBrief;
  imageUrl?: string;
  annotatedImageUrl?: string;
  inspectedAt?: string;
  inspectorNotes?: string;
  elementType?: StructuralElementType;
  measurements?: MeasurementItem[];
  calibration?: CalibrationScale;
  blueprintComparison?: BlueprintComparisonResult;
  signatures?: TripleSignatures;
  projectInfo?: ProjectInfo;
  nasaSpaceData?: NasaSpaceData;
  siteMapData?: SiteMapData;
  checklist?: InspectionChecklistItem[];
  latitude?: number;
  longitude?: number;
  gpsAccuracyMeters?: number;
  locationName?: string;
  gridReference?: string;
  capturedAt?: string;
  projectName?: string;
  aiDraft?: boolean;
  engineerReviewStatus?: EngineerReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  aiProviderInfo?: AiProviderMetadata;
  isDemoFallback?: boolean;
  apiErrorMessage?: string;
}

export interface SBCFullClause {
  code: string; // e.g. "SBC 304"
  codeNameAr: string;
  codeNameEn: string;
  chapter: string;
  clauseNumber: string; // e.g. "البند 20.6.1.3"
  clauseTitleAr: string;
  clauseTitleEn: string;
  isMandatory: boolean; // true = إلزامي نظاماً, false = توصية استرشادية
  officialTextAr: string;
  officialTextEn: string;
  highlightedKeyTextAr: string;
  highlightedKeyTextEn?: string;
  tolerancesAr: string;
  tolerancesEn?: string;
  applicableElements: StructuralElementType[];
  commonViolations: string[];
  rectificationGuidance: string;
  category: string;
}

export interface SBCCodeChapter {
  code: string;
  nameAr: string;
  nameEn: string;
  icon: string;
  description: string;
  primaryClauses: {
    number: string;
    title: string;
    requirement: string;
    tolerance: string;
    commonDefects: string[];
    riskLevel: SeverityLevel;
    isMandatory?: boolean;
  }[];
}

export interface FavoriteClauseItem {
  id: string;
  code: string;
  clauseNumber: string;
  clauseTitle?: string;
  titleAr?: string;
  titleEn?: string;
  officialTextAr?: string;
  officialTextEn?: string;
  isMandatory?: boolean;
  summaryText?: string;
  category?: string;
  savedAt: string;
}

export interface FavoriteObservationItem {
  id: string;
  title: string;
  severity: SeverityLevel;
  sbcCodeReference?: string;
  sbcClauseRef?: string;
  rectificationMethod?: string;
  recommendedMethod?: string;
  materials?: string[];
  savedAt: string;
}

export interface SavedInspectionRecord {
  id: string;
  projectId?: string;
  /** Bridge: when the inspector picked a shared-catalog location, the
      inspection is filed in the shared table under this barcode
      (task_id), so a barcode scan updates THIS record's progress. */
  bridgeTaskId?: string;
  title: string;
  projectName: string;
  location: string;
  elementType?: StructuralElementType;
  elementCategoryLabel?: string;
  complianceScore: number;
  overallStatus?: string;
  status?: string;
  criticalCount?: number;
  criticalDefectsCount?: number;
  mediumCount?: number;
  mediumDefectsCount?: number;
  minorCount?: number;
  minorDefectsCount?: number;
  timestamp: string;
  dateFormatted?: string;
  thumbnailUrl?: string;
  imageUrl?: string;
  fullResult?: InspectionResult;
  result?: InspectionResult;
  checklist?: InspectionChecklistItem[];
  latitude?: number;
  longitude?: number;
  gpsAccuracyMeters?: number;
  locationName?: string;
  gridReference?: string;
  capturedAt?: string;
  engineerReviewStatus?: EngineerReviewStatus;
  isDemoFallback?: boolean;
}

export interface SampleCase {
  id: string;
  title: string;
  category: string;
  stage: string;
  imageUrl: string;
  description: string;
  expectedDefects: string[];
  precomputedResult: InspectionResult;
}

export interface DrawingAnnotation {
  id: string;
  type: 'arrow' | 'rect' | 'circle' | 'line' | 'text';
  startX: number; // % 0-100
  startY: number; // % 0-100
  endX: number; // % 0-100
  endY: number; // % 0-100
  color: string;
  text?: string;
  label?: string;
}

export interface LevelPlumbTool {
  id: string;
  type: 'horizontal_level' | 'vertical_plumb';
  p1: MeasurementPoint;
  p2: MeasurementPoint;
  measuredAngleDeg: number; // deviation from 0 (horizontal) or 90 (vertical)
  deviationMmPerM: number;
  sbcAllowedToleranceDeg: number;
  isWithinTolerance: boolean;
  statusMessage: string;
}

export type RectificationStatus = 'pending' | 'in_progress' | 'rectified' | 'verified' | 'closed' | 'approved';

export interface RectificationFollowUpItem {
  id: string;
  projectId?: string;
  projectName?: string;
  findingId: string;
  recordType?: 'observation' | 'ncr';
  title: string;
  severity: SeverityLevel;
  sbcCodeReference: string;
  clauseNumber?: string;
  fullClauseText?: string;
  elementCategory: string;
  locationDetails?: string;
  beforeImageUrl: string;
  afterImageUrl?: string;
  responsibleParty: string; // الجهة المسؤولة
  timeframe: string; // الإطار الزمني للتصحيح
  deadlineDate?: string;
  priority: 'urgent' | 'high' | 'medium';
  actionMethod: string;
  actionSteps: string[];
  materialsRequired: string[];
  status: RectificationStatus;
  statusNotes?: string;
  rectificationNotes?: string;
  verifiedByInspector?: string;
  verifiedAtDate?: string;
  createdAt: string;
  latitude?: number;
  longitude?: number;
  gpsAccuracyMeters?: number;
  locationName?: string;
  gridReference?: string;
  capturedAt?: string;
  elevationLevel?: string;
  engineerReviewStatus?: EngineerReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  planPinInfo?: {
    xPercent: number;
    yPercent: number;
    layerId?: BlueprintLayerId;
    elevationLevel?: string;
    blueprintTitle?: string;
    distanceLabel?: string;
  };
}

export interface ProjectFile {
  id: string;
  name: string;
  projectCode: string;
  code?: string; // اختصار / مرادف لكود المشروع
  companyOrEntity: string;
  owner?: string; // مرادف للمالك أو الجهة المطورة
  location: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  progressPercent?: number;
  contractor: string;
  consultant: string;
  inspectorName: string;
  permitNumber: string;
  stage: string;
  statusClassification: 'fully_compliant' | 'conditional' | 'critical_hold' | 'in_progress';
  complianceScore: number; // 0-100%
  activeBlueprintUrl?: string;
  activeBlueprintTitle?: string;
  inspectionsCount: number;
  openFindingsCount: number;
  resolvedFindingsCount: number;
  createdAt: string;
  lastUpdated: string;
  inspectionHistory: SavedInspectionRecord[];
  rectificationLog: RectificationFollowUpItem[];
}

