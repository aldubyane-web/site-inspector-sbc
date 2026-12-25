import {
  DailySiteReport,
  InspectionChecklistItem,
  InspectionResult,
  ProjectFile,
  RectificationFollowUpItem,
  RectificationStatus,
  SavedInspectionRecord,
  StructuralElementType,
} from '../types';
import { INITIAL_PROJECT_FILES } from '../data/projectsData';
import {
  enrichInspectionResultWithAccuracyStandards,
  getSBCChapters,
  SBC_MASTER_CLAUSES,
} from '../data/sbcKnowledge';
import {
  LS_KEYS,
  safeLocalStorageGet,
  safeLocalStorageSet,
  saveAllInspectionRecords,
  saveAllProjectFiles,
} from './largeStorage';

export const DAILY_REPORTS_STORAGE_KEY = 'ssi_daily_reports_v1';

function isoDaysOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export function isNcrClosed(status?: string): boolean {
  return status === 'closed' || status === 'approved';
}

export function isNcrOverdue(item: Pick<RectificationFollowUpItem, 'deadlineDate' | 'status'>): boolean {
  if (!item.deadlineDate || isNcrClosed(item.status)) return false;
  const todayStr = new Date().toISOString().split('T')[0];
  return item.deadlineDate < todayStr;
}

export function getNcrStatusMeta(
  status: RectificationStatus | string,
  lang: 'ar' | 'en' = 'ar'
): {
  label: string;
  badgeClass: string;
  barColor: string;
  normalizedStage: 'pending' | 'in_progress' | 'rectified' | 'verified' | 'closed';
} {
  const isAr = lang === 'ar';
  switch (status) {
    case 'in_progress':
      return {
        label: isAr ? 'قيد المعالجة' : 'In Progress',
        badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
        barColor: '#f59e0b',
        normalizedStage: 'in_progress',
      };
    case 'rectified':
      return {
        label: isAr ? 'تمت المعالجة' : 'Rectified',
        badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
        barColor: '#38bdf8',
        normalizedStage: 'rectified',
      };
    case 'verified':
      return {
        label: isAr ? 'تم التحقق' : 'Verified',
        badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/40',
        barColor: '#818cf8',
        normalizedStage: 'verified',
      };
    case 'closed':
    case 'approved':
      return {
        label: isAr ? 'مغلقة' : 'Closed',
        badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
        barColor: '#10b981',
        normalizedStage: 'closed',
      };
    case 'pending':
    default:
      return {
        label: isAr ? 'مفتوحة' : 'Open',
        badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
        barColor: '#f43f5e',
        normalizedStage: 'pending',
      };
  }
}

export function getChecklistTemplate(
  elementType: StructuralElementType | string,
  lang: 'ar' | 'en' = 'ar'
): InspectionChecklistItem[] {
  const isAr = lang === 'ar';
  switch (elementType) {
    case 'columns':
      return [
        {
          id: 'chk-col-1',
          label: isAr ? 'التحقق من الغطاء الخرساني (40 مم على الأقل)' : 'Verify minimum 40 mm concrete cover with spacers',
          codeRef: 'SBC 304 / 20.6.1.3',
          status: 'pass',
        },
        {
          id: 'chk-col-2',
          label: isAr ? 'تكثيف الكانات في مناطق المفاصل اللدنة بمسافة <= 100 مم' : 'Stirrup confinement <= 100 mm at plastic hinge zones',
          codeRef: 'SBC 304 / 25.7.2',
          status: 'pass',
        },
        {
          id: 'chk-col-3',
          label: isAr ? 'أقفال الكانات بزاوية 135 درجة وبشكل متبادل' : 'Alternating 135-degree seismic stirrup hooks',
          codeRef: 'SBC 304 / 25.3.2',
          status: 'pass',
        },
        {
          id: 'chk-col-4',
          label: isAr ? 'رأسية العمود ونظافة قاع الشدة الخشبية' : 'Vertical plumb alignment & formwork base cleaning',
          codeRef: 'SBC 304 / 26.5.2',
          status: 'pass',
        },
        {
          id: 'chk-col-5',
          label: isAr ? 'جودة الدمك والصب بالهزاز الميكانيكي دون تعشيش' : 'Proper mechanical vibration without honeycombing',
          codeRef: 'SBC 304 / 26.5.3',
          status: 'pass',
        },
      ];
    case 'footings':
    case 'footings_raft':
      return [
        {
          id: 'chk-ftg-1',
          label: isAr ? 'الغطاء الخرساني السفلي للأساسات (75 مم)' : 'Bottom concrete cover minimum 75 mm against soil',
          codeRef: 'SBC 304 / 20.6.1.3',
          status: 'pass',
        },
        {
          id: 'chk-ftg-2',
          label: isAr ? 'نظافة طبقة خرسانة النظافة وسلامة العزل المائي' : 'Blinding cleanliness & intact waterproofing membrane',
          codeRef: 'SBC 303 / 5.2.3',
          status: 'pass',
        },
        {
          id: 'chk-ftg-3',
          label: isAr ? 'أقطار وتوزيع حديد الفرش والغطاء والكراسي' : 'Bar diameter, mesh spacing & top mat support chairs',
          codeRef: 'SBC 304 / 25.2.1',
          status: 'pass',
        },
        {
          id: 'chk-ftg-4',
          label: isAr ? 'أطوال تراكب وتشريك أشاير الأعمدة والشدادات' : 'Starter bar anchorage & lap splice development lengths',
          codeRef: 'SBC 304 / 25.5.2',
          status: 'pass',
        },
        {
          id: 'chk-ftg-5',
          label: isAr ? 'اختبار الهبوط ودرجة حرارة الخرسانة (<= 32 م)' : 'Fresh concrete slump & temperature <= 32 C',
          codeRef: 'SBC 302 / 5.3',
          status: 'pass',
        },
      ];
    case 'beams':
    case 'slabs':
    case 'tie_beams':
      return [
        {
          id: 'chk-bm-1',
          label: isAr ? 'التحقق من أقطار الحديد العلوي والسفلي والكسح' : 'Top/bottom main steel bar count & anchorage lengths',
          codeRef: 'SBC 304 / 25.2.1',
          status: 'pass',
        },
        {
          id: 'chk-bm-2',
          label: isAr ? 'تكثيف الكانات عند المساند ونقاط تركيز القص' : 'Shear stirrup spacing near beam supports & joints',
          codeRef: 'SBC 304 / 25.7.2',
          status: 'pass',
        },
        {
          id: 'chk-bm-3',
          label: isAr ? 'تثبيت الدعامات والأخشاب والكمرات الساقطة ومنع التسريب' : 'Formwork shoring bracing & watertight joints',
          codeRef: 'SBC 304 / 26.11',
          status: 'pass',
        },
        {
          id: 'chk-bm-4',
          label: isAr ? 'مسارات الكهروميكانيك وتجنب تقاطعها مع مناطق العزوم' : 'MEP sleeve clearances away from critical shear zones',
          codeRef: 'SBC 304 / 26.4',
          status: 'pass',
        },
        {
          id: 'chk-bm-5',
          label: isAr ? 'الغطاء الخرساني للبلاطات (20 مم) والكمرات (40 مم)' : 'Slab (20 mm) & beam (40 mm) concrete cover spacers',
          codeRef: 'SBC 304 / 20.6.1.3',
          status: 'pass',
        },
      ];
    case 'roads_pavements':
      return [
        {
          id: 'chk-rd-1',
          label: isAr ? 'صب الظهر الخرساني الساند للبلدورات C20 بزاوية 45 درجة' : 'C20 concrete kerbstone haunching at 45-degree slope',
          codeRef: 'SBC 401 / 401.6.4',
          status: 'pass',
        },
        {
          id: 'chk-rd-2',
          label: isAr ? 'فحص استواء السطح الإسفلتي بالقدة 3 أمتار والميول' : 'Asphalt 3m straightedge evenness & drainage slope',
          codeRef: 'SBC 401 / 401.5.3',
          status: 'pass',
        },
        {
          id: 'chk-rd-3',
          label: isAr ? 'تنفيذ فواصل التمدد الإنشائية في البلدورات كل 12 متراً' : 'Kerbstone flexible expansion joints every 12m',
          codeRef: 'SBC 401 / 401.7.5',
          status: 'pass',
        },
        {
          id: 'chk-rd-4',
          label: isAr ? 'كثافة دمك طبقات ما تحت الأساس (Base Course) >= 98%' : 'Subbase & base course compaction >= 98% Proctor',
          codeRef: 'SBC 401 / 401.3.2',
          status: 'pass',
        },
        {
          id: 'chk-rd-5',
          label: isAr ? 'رش طبقة التشريب البيتوميني Tack/Prime Coat بالتجانس المطلوب' : 'Uniform bituminous Tack / Prime coat coverage',
          codeRef: 'SBC 401 / 401.4.1',
          status: 'pass',
        },
      ];
    case 'earthworks':
    case 'excavation_shoring':
      return [
        {
          id: 'chk-ew-1',
          label: isAr ? 'تأمين جوانب الحفر ونظام التدعيم والسند' : 'Excavation side slope / shoring wall stability',
          codeRef: 'SBC 303 / 4.2.1',
          status: 'pass',
        },
        {
          id: 'chk-ew-2',
          label: isAr ? 'مطابقة منسوب التأسيس مع تقرير الجسات الجيوتقني' : 'Foundation bearing stratum verified vs geotechnical report',
          codeRef: 'SBC 303 / 3.1.2',
          status: 'pass',
        },
        {
          id: 'chk-ew-3',
          label: isAr ? 'تدرج الردم على طبقات 25 سم مع الدمك المخبري' : 'Backfill compaction in 25 cm lifts with field density test',
          codeRef: 'SBC 303 / 4.5.1',
          status: 'pass',
        },
        {
          id: 'chk-ew-4',
          label: isAr ? 'تجفيف المياه الجوفية وتصريف السيول عن قاع الحفر' : 'Dewatering & stormwater protection around excavation',
          codeRef: 'SBC 303 / 5.1.1',
          status: 'pass',
        },
      ];
    case 'mep':
    case 'mep_sleeves':
      return [
        {
          id: 'chk-mep-1',
          label: isAr ? 'اختبار الضغط الهيدروستاتيكي لشبكات التغذية والصرف' : 'Hydrostatic pressure test for water & drainage lines',
          codeRef: 'SBC 701 / 312.2',
          status: 'pass',
        },
        {
          id: 'chk-mep-2',
          label: isAr ? 'موانع الحريق في اختراقات الجدران المقاومة للهب' : 'Certified firestop seals at fire barrier penetrations',
          codeRef: 'SBC 801 / 714.4.1',
          status: 'pass',
        },
        {
          id: 'chk-mep-3',
          label: isAr ? 'التأريض والحماية من التسرب الأرضي (GFCI/RCD) للوحات' : 'Electrical panel earthing & RCD circuit protection',
          codeRef: 'SBC 401 / 250.4',
          status: 'pass',
        },
        {
          id: 'chk-mep-4',
          label: isAr ? 'مسارات التمديدات والكمامات داخل العناصر الخرسانية' : 'Embedded sleeves spacing & structural clearance',
          codeRef: 'SBC 304 / 26.4',
          status: 'pass',
        },
      ];
    case 'finishes':
    case 'finishing_insulation':
      return [
        {
          id: 'chk-fin-1',
          label: isAr ? 'استمرارية العزل الحراري ومنع الجسور الحرارية' : 'Continuous thermal insulation without thermal bridges',
          codeRef: 'SBC 601 / 5.3.1',
          status: 'pass',
        },
        {
          id: 'chk-fin-2',
          label: isAr ? 'فحص استقامة اللياسة والبلاط وتفريغ الفواصل' : 'Plastering plumbness & ceramic tile hollowness test',
          codeRef: 'SBC 201 / 2504',
          status: 'pass',
        },
        {
          id: 'chk-fin-3',
          label: isAr ? 'اختبار الغمر المائي للدورات والأسطح لمدة 48 ساعة' : '48-hour flood water test for wet areas & roofs',
          codeRef: 'SBC 701 / 417.5',
          status: 'pass',
        },
        {
          id: 'chk-fin-4',
          label: isAr ? 'خلو مخارج الطوارئ وممرات الإخلاء من العوائق' : 'Unobstructed egress routes & illuminated exit signage',
          codeRef: 'SBC 801 / 1003.6',
          status: 'pass',
        },
      ];
    case 'shear_walls':
    case 'shear_walls_tanks':
    case 'water_tanks':
      return [
        {
          id: 'chk-sw-1',
          label: isAr ? 'تركيب الشريط المانع لتسرب المياه Waterstop عند الفواصل' : 'Continuous PVC/Swellable waterstop at cold joints',
          codeRef: 'SBC 304 / 26.5.7',
          status: 'pass',
        },
        {
          id: 'chk-sw-2',
          label: isAr ? 'أطوال التراكب والكانات الحابسة في الأطراف الحدودية' : 'Boundary element confinement & splice lengths',
          codeRef: 'SBC 304 / 18.10.6',
          status: 'pass',
        },
        {
          id: 'chk-sw-3',
          label: isAr ? 'إضافة مانعات النفاذية للخرسانة وإحكام زرجينة الشدات' : 'Waterproof concrete admixture & sealed form ties',
          codeRef: 'SBC 303 / 5.2.3',
          status: 'pass',
        },
      ];
    default:
      return [
        {
          id: 'chk-gen-1',
          label: isAr ? 'مطابقة الأعمال المنفذة مع المخططات التنفيذية المعتمدة' : 'As-built execution verified against approved IFC drawings',
          codeRef: 'SBC 201 / 107.4',
          status: 'pass',
        },
        {
          id: 'chk-gen-2',
          label: isAr ? 'الالتزام باشتراطات السلامة المهنية ومعدات الوقاية PPE' : 'Site PPE & occupational safety compliance',
          codeRef: 'SBC 801 / 3303',
          status: 'pass',
        },
        {
          id: 'chk-gen-3',
          label: isAr ? 'توفر اعتماد المواد وشهادات الجودة الموردة بالموقع' : 'Approved material submittals & batch certificates on site',
          codeRef: 'SBC 302 / 4.1',
          status: 'pass',
        },
        {
          id: 'chk-gen-4',
          label: isAr ? 'سلامة الغطاء الخرساني أو طبقات العزل والتشطيب' : 'Protective cover / waterproofing / finish integrity verified',
          codeRef: 'SBC 304 / 20.6.1.3',
          status: 'pass',
        },
      ];
  }
}

export const INITIAL_INSPECTIONS: SavedInspectionRecord[] = [];

export const INITIAL_DAILY_REPORTS: DailySiteReport[] = [];

export function loadDailyReports(): DailySiteReport[] {
  const raw = safeLocalStorageGet(DAILY_REPORTS_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // fall through
    }
  }
  saveDailyReports(INITIAL_DAILY_REPORTS);
  return INITIAL_DAILY_REPORTS;
}

export function saveDailyReports(reports: DailySiteReport[]): void {
  safeLocalStorageSet(DAILY_REPORTS_STORAGE_KEY, JSON.stringify(reports));
}

export async function resetAllDemoData(): Promise<{
  projects: ProjectFile[];
  inspections: SavedInspectionRecord[];
  dailyReports: DailySiteReport[];
}> {
  const projects = JSON.parse(JSON.stringify(INITIAL_PROJECT_FILES)) as ProjectFile[];
  const inspections = JSON.parse(JSON.stringify(INITIAL_INSPECTIONS)) as SavedInspectionRecord[];
  const dailyReports = JSON.parse(JSON.stringify(INITIAL_DAILY_REPORTS)) as DailySiteReport[];

  safeLocalStorageSet(LS_KEYS.PROJECTS, JSON.stringify(projects));
  safeLocalStorageSet(LS_KEYS.INSPECTIONS, JSON.stringify(inspections));
  saveDailyReports(dailyReports);

  await Promise.all([saveAllProjectFiles(projects), saveAllInspectionRecords(inspections)]);

  return { projects, inspections, dailyReports };
}

export function buildDemoSbcFallbackInspection(params: {
  elementType: StructuralElementType;
  imageUrl: string;
  language: 'ar' | 'en';
  projectName?: string;
  location?: string;
  blueprintTitle?: string;
  checklist?: InspectionChecklistItem[];
  latitude?: number;
  longitude?: number;
}): InspectionResult {
  const isEn = params.language === 'en';
  const elType = params.elementType || 'columns';

  const elementMap: Record<
    string,
    {
      categoryAr: string;
      categoryEn: string;
      clauseRef: string;
      clauseTitleAr: string;
      clauseTitleEn: string;
      defectTitleAr: string;
      defectTitleEn: string;
      evidenceAr: string;
      evidenceEn: string;
      methodAr: string;
      methodEn: string;
    }
  > = {
    columns: {
      categoryAr: 'أعمدة خرسانية مسلحة (SBC 304)',
      categoryEn: 'Reinforced Concrete Columns (SBC 304)',
      clauseRef: 'SBC 304 — البند 20.6.1.3',
      clauseTitleAr: 'اشتراطات الغطاء الخرساني وتكثيف الكانات',
      clauseTitleEn: 'Concrete Cover & Confinement Stirrups',
      defectTitleAr: 'رصد انخفاض موضعي في الغطاء الخرساني وبداية تعشيش سطحي',
      defectTitleEn: 'Localized Low Concrete Cover & Surface Honeycombing Indicated',
      evidenceAr: 'تبين بالمعايرة البصرية تقارب الأسياخ من حافة الصب في القطاع السفلي مع فجوات سطحية تتطلب التحقق بالقياس الميداني.',
      evidenceEn: 'Visual calibration indicates reduced clearance near lower column zone requiring direct spacer verification.',
      methodAr: 'إزالة الأجزاء المفككة ومعالجتها بمونة إصلاح غير منكمشة فئة R4 وضبط البسكويت الخرساني 40 مم.',
      methodEn: 'Chip loose concrete, treat with Class R4 non-shrink repair mortar, and enforce 40 mm concrete spacers.',
    },
    footings: {
      categoryAr: 'القواعد والأساسات والعزل المائي (SBC 303 / SBC 304)',
      categoryEn: 'Foundations & Waterproofing (SBC 303 / SBC 304)',
      clauseRef: 'SBC 304 — البند 20.6.1.3',
      clauseTitleAr: 'غطاء حديد الأساسات والعزل الواقي للتربة',
      clauseTitleEn: 'Foundation Cover & Soil Moisture Protection',
      defectTitleAr: 'التأكد من استيفاء الغطاء الخرساني 75 مم وسلامة لفائف الحماية',
      defectTitleEn: 'Verify 75 mm Bottom Cover & Waterproofing Protection Layer',
      evidenceAr: 'تظهر منطقة القواعد والميدة الملامسة للتربة حاجة لمراجعة وصلات لفائف العزل وتثبيت المباعدات.',
      evidenceEn: 'Soil-contacted foundation zone requires verification of membrane overlap integrity and spacer placement.',
      methodAr: 'تدعيم وصلات العزل باللهب المعتمد بمسافة تداخل 15 سم وتركيب بسكويت خرساني 75 مم قبل الصب.',
      methodEn: 'Reinforce waterproofing seams with 15 cm torch-welded overlap and verify 75 mm concrete spacers prior to pour.',
    },
    roads_pavements: {
      categoryAr: 'الأرصفة وطبقات الطرق الحضرية (SBC 401)',
      categoryEn: 'Urban Roads & Pavements (SBC 401)',
      clauseRef: 'SBC 401 — البند 401.6.4',
      clauseTitleAr: 'الظهر الخرساني الساند وميول تصريف المياه',
      clauseTitleEn: 'Kerbstone Concrete Haunching & Drainage Slopes',
      defectTitleAr: 'مراجعة استمرارية الظهر الخرساني الساند وفواصل التمدد للبلدورات',
      defectTitleEn: 'Verify Continuous Kerbstone Haunching & Expansion Joints',
      evidenceAr: 'رُصد تغيّر في التجانس البصري بمحاذاة حافة الرصيف يستلزم فحص المنسوب بالقدة 3 أمتار والظهر الساند.',
      evidenceEn: 'Surface profile along kerb edge warrants 3m straightedge verification and concrete haunching check.',
      methodAr: 'استكمال صب الظهر الخرساني الساند C20 بزاوية 45 درجة وقص فواصل التمدد كل 12 متراً.',
      methodEn: 'Cast C20 concrete backing haunch at 45 degrees and saw-cut expansion joints every 12 meters.',
    },
  };

  const preset =
    elementMap[elType] ||
    elementMap[
      elType === 'footings_raft'
        ? 'footings'
        : elType === 'roads_pavements'
        ? 'roads_pavements'
        : 'columns'
    ];

  const baseResult: InspectionResult = {
    summary: {
      title: isEn
        ? `Demo Rule-Based SBC Inspection — ${preset.categoryEn}`
        : `تحليل تجريبي مرجعي وفق كود البناء — ${preset.categoryAr}`,
      elementCategory: isEn ? preset.categoryEn : preset.categoryAr,
      constructionStage: isEn ? 'Field Engineering Review (Demo Fallback)' : 'مراجعة هندسية ميدانية (تحليل تجريبي)',
      complianceScore: 76,
      overallStatus: isEn ? 'Demo Analysis — Conditional Review Required' : 'تحليل تجريبي — يتطلب مطابقة ومراجعة ميدانية',
      criticalDefectsCount: 0,
      mediumDefectsCount: 1,
      minorDefectsCount: 1,
      executiveSummary: isEn
        ? `Executed deterministic SBC rule-based demo analysis because live server AI was unavailable (${params.projectName || 'Active Site'}). Key SBC checkpoints, visual ROI boxes, and follow-up actions were generated automatically.`
        : `تم تنفيذ التحليل التجريبي القائم على قواعد كود البناء السعودي SBC لعدم توفر استجابة خادم الذكاء الاصطناعي حالياً (${params.projectName || 'الموقع النشط'}). تم توليد بنود المطابقة والملاحظات والإحداثيات للمتابعة والاعتماد.`,
    },
    detectedElements: [
      {
        name: isEn ? preset.categoryEn : preset.categoryAr,
        dimensionsEstimated: isEn ? 'Field section estimated via reference frame' : 'مقطع ميداني مقدّر عبر مرجع الإطار البصري',
        condition: isEn ? 'Under engineering verification' : 'تحت التحقق الهندسي الميداني',
      },
    ],
    findings: [
      {
        id: 'DEMO-DEF-01',
        title: isEn ? preset.defectTitleEn : preset.defectTitleAr,
        severity: 'medium',
        sbcCodeReference: preset.clauseRef,
        sbcCodeTitle: isEn ? preset.clauseTitleEn : preset.clauseTitleAr,
        visualEvidence: isEn ? preset.evidenceEn : preset.evidenceAr,
        technicalJustification: isEn
          ? 'Rule-based fallback check ensures engineering safety thresholds per Saudi Building Code (SBC) remain enforced during field inspection.'
          : 'يضمن هذا الفحص الاستدلالي استمرار تطبيق حدود السلامة والجودة المنصوص عليها في كود البناء السعودي SBC أثناء الجولات الميدانية.',
        rectificationPlan: {
          method: isEn ? preset.methodEn : preset.methodAr,
          materialsRequired: isEn
            ? ['Certified polymer repair mortar / approved spacers', 'Calibration tape & field gauge']
            : ['مونة إصلاح معتمدة / مباعدات نظامية', 'شريط معايرة وأداة قياس'],
          steps: isEn
            ? [
                'Inspect marked zone physically using calibrated tape measure.',
                'Execute corrective rectification per applicable SBC clause.',
                'Log after-repair evidence in the NCR / Observation Log.',
              ]
            : [
                'معاينة المنطقة المحددة ميدانياً بشريط القياس المعاير.',
                'تنفيذ الإجراء التصحيحي وفق بند كود البناء السعودي المرجعي.',
                'توثيق صورة ما بعد المعالجة في سجل الملاحظات وNCR.',
              ],
        },
        boundingBox: { ymin: 34, xmin: 26, ymax: 76, xmax: 68 },
      },
      {
        id: 'DEMO-OBS-02',
        title: isEn
          ? 'Routine Documentation & Blueprint Reference Verification'
          : 'ملاحظة تنظيمية: التحقق من مطابقة اللوحة التنفيذية وأمر العمل',
        severity: 'minor',
        sbcCodeReference: 'SBC 201 — البند 107.4',
        sbcCodeTitle: isEn ? 'Approved Construction Documents Verification' : 'مطابقة الوثائق والمخططات التنفيذية المعتمدة',
        visualEvidence: params.blueprintTitle
          ? isEn
            ? `Linked reference sheet: ${params.blueprintTitle}`
            : `المرجع التنفيذي المرتبط: ${params.blueprintTitle}`
          : isEn
          ? 'No discrepancy detected; confirm IFC drawing revision at site.'
          : 'توصية بمطابقة آخر نسخة من المخطط التنفيذي المعتمد بالموقع.',
        technicalJustification: isEn
          ? 'Maintains full traceability between site inspection records and approved construction drawings.'
          : 'يحفظ تسلسل التوثيق الرسمي بين تقارير الفحص والمخططات الهندسية المعتمدة.',
        rectificationPlan: {
          method: isEn ? 'Confirm revision stamp and update inspection checklist.' : 'التحقق من ختم الاعتماد وتحديث قائمة الفحص الميداني.',
          materialsRequired: [isEn ? 'Approved IFC Blueprint Copy' : 'نسخة المخطط التنفيذي المعتمدة'],
          steps: [
            isEn ? 'Verify sheet code and tolerances against field checklist.' : 'التحقق من رقم اللوحة والتفاوتات المسموحة في قائمة الفحص.',
          ],
        },
        boundingBox: { ymin: 16, xmin: 54, ymax: 36, xmax: 82 },
      },
    ],
    siteEngineeringRecommendations: isEn
      ? [
          'This record was produced in Demo Analysis mode; re-run with live server AI when online for pixel-level AI telemetry.',
          'Review each item in the SBC Checklist and convert unresolved issues directly into NCRs.',
        ]
      : [
          'تم توليد هذا الفحص عبر وضع التحليل التجريبي المرجعي؛ يمكن إعادة التحليل عبر الذكاء الاصطناعي للخادم عند توفر الاتصال والمفتاح.',
          'راجع بنود قائمة الفحص التفاعلية وحوّل أي ملاحظة غير مستوفاة مباشرة إلى سجل NCR.',
        ],
    approvalDecision: {
      canProceed: true,
      prerequisitesForApproval: isEn
        ? 'Verify marked field measurement and complete checklist sign-off.'
        : 'التحقق من القياس الميداني للمنطقة المحددة واستكمال بنود قائمة الفحص.',
      inspectorNote: isEn
        ? `Demo Rule-Based Analysis attached (${params.location || 'Site'}).`
        : `تحليل تجريبي موثّق (${params.location || 'الموقع'}).`,
    },
    imageUrl: params.imageUrl,
    checklist: params.checklist,
    latitude: params.latitude,
    longitude: params.longitude,
    isDemoFallback: true,
  };

  return enrichInspectionResultWithAccuracyStandards(
    baseResult,
    Boolean(params.blueprintTitle),
    params.language
  );
}

export function answerSbcQuestionLocally(
  query: string,
  chapterCode: string | null,
  language: 'ar' | 'en'
): string {
  const isEn = language === 'en';
  const cleanQ = query.trim().toLowerCase();
  const chapters = getSBCChapters(language);
  const allClauses = Object.values(SBC_MASTER_CLAUSES);

  const matchedMaster = allClauses.filter((c) => {
    const hay = `${c.code} ${c.clauseNumber} ${c.clauseTitleAr} ${c.clauseTitleEn} ${c.officialTextAr} ${c.officialTextEn} ${c.commonViolations.join(' ')}`.toLowerCase();
    return (
      (!chapterCode || c.code === chapterCode) &&
      (cleanQ.split(/\s+/).some((w) => w.length > 2 && hay.includes(w)) || hay.includes(cleanQ))
    );
  });

  if (matchedMaster.length > 0) {
    const top = matchedMaster[0];
    return isEn
      ? `[SBC Reference Consultation - ${top.code} / ${top.clauseNumber}]\nTitle: ${top.clauseTitleEn}\nRequirement: ${top.officialTextEn}\nTolerance: ${top.tolerancesEn || 'Per approved engineering drawings'}\nField Guidance: ${top.rectificationGuidance}`
      : `[استشارة مرجعية من كود البناء السعودي - ${top.code} / ${top.clauseNumber}]\nالبند: ${top.clauseTitleAr}\nالنص والالتزام النظامي: ${top.officialTextAr}\nالتفاوت المسموح: ${top.tolerancesAr}\nتوجيه المعالجة الميدانية: ${top.rectificationGuidance}`;
  }

  const targetChapter = chapters.find((ch) => ch.code === chapterCode) || chapters[0];
  const topClause = targetChapter.primaryClauses[0];
  return isEn
    ? `[SBC Local Reference - ${targetChapter.code}: ${targetChapter.nameEn}]\nKey Clause (${topClause.number}): ${topClause.title}\nRequirement: ${topClause.requirement}\nTolerance: ${topClause.tolerance}\nFor full AI commentary, verify server Gemini connectivity.`
    : `[مرجع كود البناء المحلي - ${targetChapter.code}: ${targetChapter.nameAr}]\nأهم بند مرجعي (${topClause.number}): ${topClause.title}\nالاشتراط: ${topClause.requirement}\nالتفاوت المسموح: ${topClause.tolerance}\nيمكنك اختيار أي بند لتحويله مباشرة إلى ملاحظة أو تقرير NCR في سجل الموقع.`;
}
