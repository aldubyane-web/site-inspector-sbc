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
import { DEMO_IMAGES } from '../data/demoAssets';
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

export const INITIAL_INSPECTIONS: SavedInspectionRecord[] = [
  {
    id: 'insp-seed-1',
    projectId: 'proj-madinah-airport',
    title: 'فحص تعشيش وغطاء خرساني — أعمدة المحور B-4 (الصالة الثانية)',
    projectName: 'مشروع تطوير الصالة الثانية - مطار الأمير محمد بن عبدالعزيز الدولي',
    location: 'المدينة المنورة - طريق المطار، الصالة رقم 2',
    elementType: 'columns',
    elementCategoryLabel: 'أعمدة خرسانية مسلحة',
    complianceScore: 68,
    overallStatus: 'معتمد بملاحظات ومتابعة تصحيحية',
    criticalCount: 1,
    criticalDefectsCount: 1,
    mediumCount: 1,
    mediumDefectsCount: 1,
    minorCount: 0,
    minorDefectsCount: 0,
    timestamp: new Date(Date.now() - 86400000 * 1).toISOString(),
    dateFormatted: isoDaysOffset(-1),
    thumbnailUrl: DEMO_IMAGES.concreteHoneycomb,
    imageUrl: DEMO_IMAGES.concreteHoneycomb,
    latitude: 24.5532,
    longitude: 39.7051,
    isDemoFallback: false,
    checklist: getChecklistTemplate('columns', 'ar'),
    fullResult: enrichInspectionResultWithAccuracyStandards(
      {
        summary: {
          title: 'فحص تعشيش وغطاء خرساني — أعمدة المحور B-4 (الصالة الثانية)',
          elementCategory: 'أعمدة خرسانية مسلحة (SBC 304)',
          constructionStage: 'مرحلة ما بعد فك الشدات الخشبية',
          complianceScore: 68,
          overallStatus: 'يتطلب معالجة هندسية ومراقبة قبل التحميل',
          criticalDefectsCount: 1,
          mediumDefectsCount: 1,
          minorDefectsCount: 0,
          executiveSummary:
            'رُصد تعشيش موضعي وانخفاض في سماكة الغطاء الخرساني عند قاعدة العمود B-4، وتم فتح سجل NCR #01-DEF للمعالجة بمونة إصلاح بوليمرية غير منكمشة فئة R4.',
        },
        detectedElements: [
          { name: 'عمود خرساني مسلح C1', dimensionsEstimated: '350 × 700 مم', condition: 'تعشيش موضعي بالثلث السفلي' },
          { name: 'كانات عرضية', dimensionsEstimated: 'قطر 10 مم', condition: 'مكشوفة جزئياً عند قاعدة العمود' },
        ],
        findings: [
          {
            id: 'DEF-01',
            title: 'تعشيش خرساني ونقص في الغطاء الخرساني الواقي أسفل العمود',
            severity: 'critical',
            sbcCodeReference: 'SBC 304 — البند 26.5.3',
            sbcCodeTitle: 'معالجة التعشيش والفجوات الخرسانية',
            visualEvidence: 'فجوات ركامية واضحة على ارتفاع 35 سم أسفل العمود مع ظهور جزء من الكانات.',
            technicalJustification: 'يقلل من حماية الحديد ضد الرطوبة والأملاح ويؤثر على انتقال الأحمال عند الرقبة.',
            rectificationPlan: {
              method: 'تكسير الخرسانة الضعيفة والترميم بمونة غير منكمشة فئة R4 بعد دهان الحديد بالإيبوكسي الزنكي.',
              materialsRequired: ['مونة إصلاح فئة R4', 'برايمر إيبوكسي زنكي', 'مادة ربط إيبوكسية'],
              steps: ['نقر الأجزاء المفككة حتى عمق 20 مم خلف الحديد.', 'تنظيف الأسياخ وطلاؤها.', 'تطبيق المونة ومراقبة المعالجة.'],
            },
            boundingBox: { ymin: 42, xmin: 28, ymax: 82, xmax: 70 },
          },
          {
            id: 'DEF-02',
            title: 'أثر بقايا نشارة خشب بمستوى الفاصل الإنشائي للصب',
            severity: 'medium',
            sbcCodeReference: 'SBC 304 — البند 26.5.2',
            sbcCodeTitle: 'نظافة القوالب الخشبية وفواصل الصب',
            visualEvidence: 'شوائب عضوية دقيقة عالقة عند حافة الفاصل الخرساني.',
            technicalJustification: 'وجود الشوائب يمنع الترابط المتجانس بين طبقات الصب المتتالية.',
            rectificationPlan: {
              method: 'تنظيف الفاصل بضاغط الهواء والماء عالي الضغط قبل استكمال الأعمال.',
              materialsRequired: ['ضاغط هواء', 'مادة ربط إيبوكسية عند الفاصل'],
              steps: ['كشط الأجزاء السائبة.', 'التنظيف الهوائي.', 'الاعتماد الميداني.'],
            },
            boundingBox: { ymin: 22, xmin: 40, ymax: 40, xmax: 65 },
          },
        ],
        siteEngineeringRecommendations: [
          'مراقبة دقة استخدام الهزاز الميكانيكي في جميع الأعمدة المتبقية.',
          'التأكد من تثبيت البسكويت الخرساني بمسافات منتظمة كل 80 سم.',
        ],
        approvalDecision: {
          canProceed: false,
          prerequisitesForApproval: 'إنهاء معالجة التعشيش وفحص المطرقة الارتدادية واعتماد الاستشاري.',
          inspectorNote: 'تم رصد الملاحظة وتوجيه المقاول المباشر للمعالجة.',
        },
        imageUrl: DEMO_IMAGES.concreteHoneycomb,
        latitude: 24.5532,
        longitude: 39.7051,
      },
      false,
      'ar'
    ),
  },
  {
    id: 'insp-seed-2',
    projectId: 'proj-madinah-quba',
    title: 'فحص أعمال الأرصفة والبلدورات وميول تصريف الأمطار — محور قباء',
    projectName: 'محور قباء الحضري وتحسين المشهد الحضري (SBC 401)',
    location: 'المدينة المنورة - جادة قباء، القطاع الشمالي',
    elementType: 'roads_pavements',
    elementCategoryLabel: 'الأرصفة وطبقات الطرق',
    complianceScore: 81,
    overallStatus: 'مقبول مع معالجة موضعية للميول',
    criticalCount: 0,
    criticalDefectsCount: 0,
    mediumCount: 1,
    mediumDefectsCount: 1,
    minorCount: 1,
    minorDefectsCount: 1,
    timestamp: new Date(Date.now() - 86400000 * 2).toISOString(),
    dateFormatted: isoDaysOffset(-2),
    thumbnailUrl: DEMO_IMAGES.rectifiedConcrete,
    imageUrl: DEMO_IMAGES.rectifiedConcrete,
    latitude: 24.4488,
    longitude: 39.6143,
    checklist: getChecklistTemplate('roads_pavements', 'ar'),
    fullResult: enrichInspectionResultWithAccuracyStandards(
      {
        summary: {
          title: 'فحص أعمال الأرصفة والبلدورات وميول تصريف الأمطار — محور قباء',
          elementCategory: 'الأرصفة وطبقات الطرق (SBC 401)',
          constructionStage: 'استلام الطبقة السطحية والبلدورات',
          complianceScore: 81,
          overallStatus: 'معتمد مع تعديل موضعي لميل الحوض',
          criticalDefectsCount: 0,
          mediumDefectsCount: 1,
          minorDefectsCount: 1,
          executiveSummary: 'الظهر الخرساني الساند مطابق بنسبة عالية مع رصد تفاوت بسيط في ميل تصريف حوض البلدورة عند التقاطع B2.',
        },
        detectedElements: [
          { name: 'خط بلدورات خرسانية C30', dimensionsEstimated: '15 × 30 × 50 سم', condition: 'سليم ومثبت بالظهر الساند' },
        ],
        findings: [
          {
            id: 'DEF-01',
            title: 'انحراف طفيف في ميل الصرف الطولي بمحاذاة البلدورة (0.3%)',
            severity: 'medium',
            sbcCodeReference: 'SBC 401 — البند 401.5.3',
            sbcCodeTitle: 'معايير الاستواء والمناسيب والميول لتصريف السيول',
            visualEvidence: 'هبوط 6 مم بمجرى المياه قبل مصيدة الأمطار بنحو 2 متر.',
            technicalJustification: 'يوصى ألا يقل الميل الطولي عن 0.5% لتفادي ركود المياه.',
            rectificationPlan: {
              method: 'تعديل منسوب القمع وتفريز الطبقة السطحية موضعياً بامتداد 3 أمتار.',
              materialsRequired: ['خلطة إسفلتية ساخنة', 'Tack Coat RC-70'],
              steps: ['تفريز المنطقة الموضعية.', 'الدمك وضبط الميل نحو المصيدة.'],
            },
            boundingBox: { ymin: 55, xmin: 20, ymax: 85, xmax: 60 },
          },
        ],
        siteEngineeringRecommendations: ['إجراء فحص بالقدة 3 أمتار للمقاطع النهائية قبل التسليم الابتدائي.'],
        approvalDecision: {
          canProceed: true,
          prerequisitesForApproval: 'تصحيح المقطع الموضعي عند تقاطع B2 خلال 48 ساعة.',
          inspectorNote: 'جودة التنفيذ العامة مرتفعة ومتوافقة مع مواصفات الأمانة.',
        },
        imageUrl: DEMO_IMAGES.rectifiedConcrete,
        latitude: 24.4488,
        longitude: 39.6143,
      },
      false,
      'ar'
    ),
  },
  {
    id: 'insp-seed-3',
    projectId: 'proj-riyadh-horizon',
    title: 'استلام شبكة حديد التسليح وتكثيف الكانات — برج الأفق',
    projectName: 'مشروع برج الأفق السكني والتجاري',
    location: 'الرياض - حي النرجس / طريق الملك سلمان',
    elementType: 'columns',
    elementCategoryLabel: 'أعمدة وحدادة تسليح',
    complianceScore: 94,
    overallStatus: 'معتمد مطابق للكود السعودي',
    criticalCount: 0,
    criticalDefectsCount: 0,
    mediumCount: 0,
    mediumDefectsCount: 0,
    minorCount: 1,
    minorDefectsCount: 1,
    timestamp: new Date(Date.now() - 86400000 * 3).toISOString(),
    dateFormatted: isoDaysOffset(-3),
    thumbnailUrl: DEMO_IMAGES.rebarStirrups,
    imageUrl: DEMO_IMAGES.rebarStirrups,
    latitude: 24.8421,
    longitude: 46.6395,
    checklist: getChecklistTemplate('columns', 'ar'),
    fullResult: enrichInspectionResultWithAccuracyStandards(
      {
        summary: {
          title: 'استلام شبكة حديد التسليح وتكثيف الكانات — برج الأفق',
          elementCategory: 'أعمدة خرسانية مسلحة (SBC 304)',
          constructionStage: 'فحص الحدادة قبل التقفيل والصب',
          complianceScore: 94,
          overallStatus: 'معتمد - التنفيذ سليم ومطابق',
          criticalDefectsCount: 0,
          mediumDefectsCount: 0,
          minorDefectsCount: 1,
          executiveSummary: 'أقفاص الحديد وتوزيع الكانات في مناطق التكثيف وأقفال 135 درجة مطابقة لمخطط S-04 وكود SBC 304.',
        },
        detectedElements: [
          { name: 'قفص تسليح عمود إنشائي', dimensionsEstimated: '800 × 400 مم', condition: 'مطابق للمواصفات' },
        ],
        findings: [
          {
            id: 'DEF-01',
            title: 'ملاحظة تنظيمية: استبدال سلك ربط مفكوك في كانة وسطية واحدة',
            severity: 'minor',
            sbcCodeReference: 'SBC 304 — البند 25.7.2',
            sbcCodeTitle: 'تثبيت أقفال وأربطة الكانات',
            visualEvidence: 'ارتخاء سلك تربيط واحد في منطقة المنتصف.',
            technicalJustification: 'تشديد الرباط يضمن ثبات القفص أثناء ضخ الخرسانة.',
            rectificationPlan: {
              method: 'إعادة شد سلك التربيط مباشرة قبل إغلاق النجارة.',
              materialsRequired: ['سلك ربط مجلفن'],
              steps: ['ربط الكانة بسلك مزدوج.'],
            },
            boundingBox: { ymin: 35, xmin: 42, ymax: 55, xmax: 62 },
          },
        ],
        siteEngineeringRecommendations: ['إصدار إذن الصب مباشرة بعد تشديد السلك المشار إليه.'],
        approvalDecision: {
          canProceed: true,
          prerequisitesForApproval: 'مكتمل — جاهز لإغلاق الشدة الخشبية والصب.',
          inspectorNote: 'أداء مميز من فريق الحدادة.',
        },
        imageUrl: DEMO_IMAGES.rebarStirrups,
        latitude: 24.8421,
        longitude: 46.6395,
      },
      false,
      'ar'
    ),
  },
  {
    id: 'insp-seed-4',
    projectId: 'proj-jeddah-logistics',
    title: 'فحص لفائف العزل المائي للأساسات والميدات — مستودعات جدة',
    projectName: 'مجمع مستودعات الخدمات اللوجستية المركزية',
    location: 'جدة - المدينة الصناعية الثالثة',
    elementType: 'footings',
    elementCategoryLabel: 'عزل مائي وأساسات',
    complianceScore: 58,
    overallStatus: 'مرفوض - إيقاف الردم حتى الإصلاح',
    criticalCount: 1,
    criticalDefectsCount: 1,
    mediumCount: 0,
    mediumDefectsCount: 0,
    minorCount: 1,
    minorDefectsCount: 1,
    timestamp: new Date(Date.now() - 86400000 * 1).toISOString(),
    dateFormatted: isoDaysOffset(-1),
    thumbnailUrl: DEMO_IMAGES.waterproofingFoundation,
    imageUrl: DEMO_IMAGES.waterproofingFoundation,
    latitude: 21.2584,
    longitude: 39.2127,
    checklist: getChecklistTemplate('footings', 'ar'),
    fullResult: enrichInspectionResultWithAccuracyStandards(
      {
        summary: {
          title: 'فحص لفائف العزل المائي للأساسات والميدات — مستودعات جدة',
          elementCategory: 'الأساسات والعزل المائي (SBC 303)',
          constructionStage: 'أعمال العزل المائي قبل الردم',
          complianceScore: 58,
          overallStatus: 'مرفوض - إيقاف الردم حتى معالجة العزل',
          criticalDefectsCount: 1,
          mediumDefectsCount: 0,
          minorDefectsCount: 1,
          executiveSummary: 'تم رصد ثقوب وتمزق موضعي في لفائف البيتومين المانعة للرطوبة بالجهة الجنوبية مع نقص ألواح الحماية قبل الردم.',
        },
        detectedElements: [
          { name: 'طبقة لفائف بيتومين 4 مم', dimensionsEstimated: 'الميدة الجنوبية', condition: 'تمزق موضعي يتطلب ترقيعاً' },
        ],
        findings: [
          {
            id: 'DEF-01',
            title: 'تمزق وثقوب بلفائف العزل البيتوميني مع عدم تركيب ألواح الحماية',
            severity: 'critical',
            sbcCodeReference: 'SBC 303 — البند 5.2.3',
            sbcCodeTitle: 'عزل وحماية الأساسات الملامسة للتربة',
            visualEvidence: 'قطع بعرض 12 سم عند زاوية الميدة قبل الردم.',
            technicalJustification: 'تسرّب الرطوبة والأملاح يهدد حديد الأساسات بالصدأ في التربة الساحلية المالحة بجدة.',
            rectificationPlan: {
              method: 'تطبيق رقعة بيتومين بطول تداخل 15 سم من كل جهة وتركيب ألواح الحماية.',
              materialsRequired: ['لفائف بيتومين 4 مم', 'ألواح حماية البولي إيثيلين'],
              steps: ['تنظيف الموضع.', 'لصق الرقعة باللهب.', 'تركيب ألواح الحماية كاملة.'],
            },
            boundingBox: { ymin: 48, xmin: 34, ymax: 78, xmax: 68 },
          },
        ],
        siteEngineeringRecommendations: ['منع معدات الردم من الاقتراب قبل اعتماد استمارة استلام العزل المائي.'],
        approvalDecision: {
          canProceed: false,
          prerequisitesForApproval: 'معالجة الثقوب وتغطية كامل الواجهة بألواح الحماية.',
          inspectorNote: 'أولوية قصوى بسبب ارتفاع نسبة الملوحة والرطوبة الجوفية.',
        },
        imageUrl: DEMO_IMAGES.waterproofingFoundation,
        latitude: 21.2584,
        longitude: 39.2127,
      },
      false,
      'ar'
    ),
  },
];

export const INITIAL_DAILY_REPORTS: DailySiteReport[] = [
  {
    id: 'dr-seed-1',
    projectId: 'proj-madinah-airport',
    projectName: 'مشروع تطوير الصالة الثانية - مطار الأمير محمد بن عبدالعزيز الدولي',
    date: isoDaysOffset(0),
    weatherCondition: 'مشمس وجاف',
    temperatureC: 37,
    windKmh: 16,
    manpowerTotal: 44,
    manpowerBreakdown: '16 حداد، 12 نجار، 10 عمال صب، 4 مهندسين ومراقبين، 2 سلامة',
    equipmentOnSite: 'مضخة خرسانة 42 م، رافعة برجية، هزازان كهربائيان، ضاغط هواء',
    executedWorks: 'استكمال تقفيل قوالب الأعمدة للمحاور C1-C6 ومعالجة تعشيش العمود B-4 وتركيب البسكويت 40 مم.',
    fieldNotes: 'تم التأكيد على فحص درجة حرارة الخرسانة بحيث لا تتجاوز 32 درجة مئوية وقت الصب المسائي.',
    inspectorName: 'م. أحمد هليل الذبياني',
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
  {
    id: 'dr-seed-2',
    projectId: 'proj-madinah-quba',
    projectName: 'محور قباء الحضري وتحسين المشهد الحضري (SBC 401)',
    date: isoDaysOffset(-1),
    weatherCondition: 'صافي مع رياح خفيفة',
    temperatureC: 35,
    windKmh: 12,
    manpowerTotal: 28,
    manpowerBreakdown: '8 فنيي رصف وإنترلوك، 6 سائقين ومشغلي معدات، 11 عامل طرق، 3 مراقبين',
    equipmentOnSite: 'مدحلة حديدية، فينشر أسفلت، منشار قص خرسانة ماسي، شاحنة مياه',
    executedWorks: 'صب الظهر الخرساني الساند لـ 140 م.ط من البلدورات وقص فواصل التمدد كل 12 متراً.',
    fieldNotes: 'يجري تصحيح ميل المصيدة عند تقاطع B2 واعتماد القدة 3 أمتار غداً صباحاً.',
    inspectorName: 'م. أحمد هليل الذبياني',
    createdAt: new Date(Date.now() - 86400000 * 1).toISOString(),
  },
  {
    id: 'dr-seed-3',
    projectId: 'proj-riyadh-horizon',
    projectName: 'مشروع برج الأفق السكني والتجاري',
    date: isoDaysOffset(-1),
    weatherCondition: 'معتدل',
    temperatureC: 31,
    windKmh: 18,
    manpowerTotal: 58,
    manpowerBreakdown: '22 حداد تسليح، 18 نجار، 12 عامل خرسانة، 6 كادر هندسي وإشراف',
    equipmentOnSite: 'رافعتان برجيتان، مضخة ثابتة، 3 هزازات ميكانيكية',
    executedWorks: 'اعتماد تسليح قطاع اللبشة الشمالي وصب 240 م3 من الخرسانة C40 مع أخذ 12 مكعب اختبار.',
    fieldNotes: 'بدء الرش المائي والكيورينج بالخيش المبلل لمدة 7 أيام متواصلة وفق SBC 304.',
    inspectorName: 'م. أحمد هليل الذبياني',
    createdAt: new Date(Date.now() - 86400000 * 1.2).toISOString(),
  },
  {
    id: 'dr-seed-4',
    projectId: 'proj-jeddah-logistics',
    projectName: 'مجمع مستودعات الخدمات اللوجستية المركزية',
    date: isoDaysOffset(-2),
    weatherCondition: 'رطب نسبياً (ساحلي)',
    temperatureC: 34,
    windKmh: 22,
    manpowerTotal: 32,
    manpowerBreakdown: '10 فنيي عزل، 12 عامل تربة وردم، 7 حدادين، 3 إشراف',
    equipmentOnSite: 'بوكلين، مدحلة تربة 12 طن، معدات لحام لفائف البيتومين',
    executedWorks: 'تركيب لفائف العزل البيتوميني للميدة الغربية وإيقاف الردم في الواجهة الجنوبية لحين معالجة NCR-21.',
    fieldNotes: 'تم تسليم المقاول إشعار إيقاف الردم لحين تركيب ألواح الحماية المعتمدة.',
    inspectorName: 'م. أحمد هليل الذبياني',
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
];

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
